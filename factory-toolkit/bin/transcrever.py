#!/usr/bin/env python3
"""Transcreve um vídeo pelo áudio (faster-whisper local) e audita o que ficou incerto.

Uso:
    python bin/transcrever.py [--saida DIR] [--modelo small] [--idioma pt]
        [--termos "a, b"] [--processos N] [--parte-segundos 240] [--cookies ARQUIVO]
        -- <URL ou arquivo>

--cookies (vídeo privado): arquivo comum, chmod 600, fora de repositório git. O yt-dlp regrava o
arquivo que recebe, então recebe uma cópia temporária, apagada depois do download; o original é só
lido para copiar. Com ele, do que o yt-dlp disse só sai a última linha ERROR:, já limpa.

Grava em <saida>/<id>/ transcricao.{json,md}, meta.json e auditoria.{json,md}.
A última linha do stdout é PASTA=<caminho>. Falha: ERRO=<CODIGO> <mensagem> no stderr.
Uma transcrição por vez na máquina (ERRO=OCUPADO) e só com 5.000 MB de memória disponível.
Usa no máximo 4 linhas de trabalho no total e roda em prioridade baixa (nice 10).
"""
import argparse
import bisect
import errno
import fcntl
import hashlib
import json
import multiprocessing
import os
import re
import resource
import shutil
import signal
import stat
import subprocess
import sys
import tempfile
import time
import unicodedata
import wave
from concurrent.futures import FIRST_COMPLETED, ProcessPoolExecutor, wait
from concurrent.futures.process import BrokenProcessPool
from pathlib import Path

# o numpy calcula o espectro com OpenBLAS, que abre uma linha por núcleo: antes do import
os.environ["OPENBLAS_NUM_THREADS"] = "1"

import numpy as np

TAXA = 16000
TETO_MB = 2300  # soma dos processos; um só, de modelo maior, pode passar
CUSTO_MB = {"tiny": 400, "base": 500, "small": 1150, "medium": 3250}  # medido por processo
MINIMO_MB = 5000  # disponível para começar
FOLGA_MB = 500
MAX_LINHAS = 4  # processos x cpu_threads, para o computador continuar usável
NICE = 10
PREFIXO_COPIA = "transcrever-cookies-"  # pasta da cópia dos cookies

_modelo = None  # modelo carregado, um por processo filho
_trava = None  # arquivo travado: fica aberto até o processo morrer
_cookies: str | None = None  # conferido; na hora do download vira o caminho da cópia
_original: str | None = None  # arquivo do dono, quando _cookies já é a cópia
_copia: tuple[str, object] | None = None  # pasta da cópia e o tratador de SIGTERM anterior


class Erro(Exception):
    def __init__(self, codigo: str, mensagem: str) -> None:
        super().__init__(codigo, mensagem)  # os dois em args: o pool precisa serializar
        self.codigo, self.mensagem = codigo, mensagem


class Argumentos(argparse.ArgumentParser):
    def error(self, message: str):
        raise Erro("USO", f"argumentos inválidos: {message}")


def positivo(valor: str) -> int:
    n = int(valor)
    if n < 1:
        raise argparse.ArgumentTypeError("precisa ser 1 ou mais")
    return n


def ler_argumentos(argv: list[str] | None = None) -> argparse.Namespace:
    p = Argumentos(description="Transcreve vídeo pelo áudio e audita o resultado.")
    p.add_argument("--saida", default="~/.local/share/transcricoes")
    p.add_argument("--modelo", default="small")
    p.add_argument("--idioma")
    p.add_argument("--termos", default="")
    p.add_argument("--processos", type=positivo)
    p.add_argument("--parte-segundos", type=positivo, default=240)
    p.add_argument("--cookies")
    p.add_argument("alvo")
    return p.parse_args(argv)


# --- arquivos -----------------------------------------------------------------

def gravar(caminho: Path, texto: str) -> None:
    """Grava em temporário e renomeia: nunca deixa arquivo pela metade."""
    fd, tmp = tempfile.mkstemp(dir=caminho.parent, prefix=".tmp-")
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as f:
            f.write(texto)
        os.replace(tmp, caminho)
    finally:
        if os.path.exists(tmp):
            os.unlink(tmp)


def gravar_json(caminho: Path, dado: object) -> None:
    gravar(caminho, json.dumps(dado, ensure_ascii=False, indent=1))


def ler_json(caminho: Path):
    return json.loads(caminho.read_text(encoding="utf-8"))


def ler_amostras(caminho: Path, inicio: int, fim: int) -> np.ndarray:
    with wave.open(str(caminho), "rb") as w:
        w.setpos(min(inicio, w.getnframes()))
        dados = w.readframes(max(0, fim - inicio))
    return np.frombuffer(dados, dtype="<i2").astype(np.float32) / 32768.0


# --- memória e disco ----------------------------------------------------------

def memoria_disponivel() -> int:
    if valor := os.environ.get("TRANSCREVER_MEM_MB"):
        return int(valor)
    with open("/proc/meminfo") as f:
        for linha in f:
            if linha.startswith("MemAvailable:"):
                return int(linha.split()[1]) // 1024
    raise Erro("SEM_MEMORIA", "não deu para medir a memória disponível")


def travar_maquina() -> None:
    """Uma transcrição por vez: o sistema solta a trava quando o processo morre."""
    global _trava
    caminho = Path(os.environ.get("TRANSCREVER_TRAVA")
                   or "~/.local/share/transcricoes/.trava").expanduser()
    caminho.parent.mkdir(parents=True, exist_ok=True)
    _trava = open(caminho, "a")  # "a" não altera o conteúdo; o arquivo nunca é apagado
    try:
        fcntl.flock(_trava, fcntl.LOCK_EX | fcntl.LOCK_NB)
    except BlockingIOError as e:
        raise Erro("OCUPADO", "já há outra transcrição rodando nesta máquina; "
                              "espere ela terminar") from e


def planejar_processos(modelo: str, pedido: int | None) -> tuple[int, int]:
    """Devolve (processos, threads por processo) dentro dos tetos de memória e de linhas."""
    linhas = min(MAX_LINHAS, os.cpu_count() or 1)
    custo = CUSTO_MB.get(modelo)
    if custo is None:
        raise Erro("SEM_MEMORIA", f"o modelo {modelo} passa do teto de {TETO_MB} MB")
    if (livre := memoria_disponivel()) < MINIMO_MB:
        raise Erro("SEM_MEMORIA", f"memória insuficiente: {livre} MB disponíveis, "
                                  f"precisa de {MINIMO_MB} MB")
    n = min(pedido or linhas, linhas, max(1, TETO_MB // custo))
    return n, linhas // n


def conferir_disco(saida: Path, duracao: float = 0) -> None:
    if valor := os.environ.get("TRANSCREVER_DISCO_MB"):
        livre = float(valor)
    else:
        base = next(p for p in (saida, *saida.parents) if p.exists())
        livre = shutil.disk_usage(base).free / 2**20
    exigido = 200 + 0.06 * duracao
    if livre < exigido:
        raise Erro("SEM_DISCO", f"disco insuficiente: {livre:.0f} MB livres, "
                                f"precisa de {exigido:.0f} MB")


# --- yt-dlp e ffmpeg ----------------------------------------------------------

def conferir_cookies(arquivo: str) -> str:
    """Só stat: o conteúdo é a sessão logada da pessoa; abrir, só em copiar_cookies."""
    caminho = Path(arquivo).expanduser()
    try:
        modo = os.lstat(caminho if arquivo else "").st_mode
    except (OSError, ValueError) as e:
        raise Erro("LOGIN", "o arquivo de cookies não existe ou não pode ser acessado") from e
    if stat.S_ISLNK(modo):
        raise Erro("LOGIN", "o arquivo de cookies não pode ser link simbólico")
    if not stat.S_ISREG(modo):
        raise Erro("LOGIN", "o arquivo de cookies precisa ser um arquivo comum")
    if modo & 0o077:
        raise Erro("LOGIN", "o arquivo de cookies está aberto a outros usuários; use chmod 600")
    real = caminho.resolve()
    if any((p / ".git").exists() for p in real.parents):
        raise Erro("LOGIN", "o arquivo de cookies não pode ficar dentro de um repositório git")
    return str(real)


def copiar_cookies(original: str) -> str:
    """O yt-dlp regrava o que recebe: entrega uma cópia 600 em pasta 700 só desta rodada."""
    global _copia
    # SIGTERM vira saída normal: o yt-dlp em curso é morto e o finally apaga a pasta
    antes = signal.signal(signal.SIGTERM, lambda numero, _: sys.exit(128 + numero))
    pasta = Path(tempfile.mkdtemp(prefix=PREFIXO_COPIA)).resolve()
    _copia = (str(pasta), antes)
    if any((p / ".git").exists() for p in (pasta, *pasta.parents)):
        raise Erro("LOGIN", "a pasta temporária está dentro de um repositório git; ajuste TMPDIR")
    copia = pasta / "cookies.txt"
    try:
        with open(original, "rb") as origem, open(
                copia, "xb", opener=lambda c, f: os.open(c, f, 0o600)) as destino:
            shutil.copyfileobj(origem, destino)
    except PermissionError as e:
        raise Erro("LOGIN", "o arquivo de cookies não pode ser lido") from e
    return str(copia)


def apagar_copia() -> None:
    global _copia
    if _copia:
        shutil.rmtree(_copia[0], ignore_errors=True)
        signal.signal(signal.SIGTERM, _copia[1])
        _copia = None


def apagar_sobras() -> None:
    """Morte à força deixa a cópia no disco. Só chamar com a trava: não há rodada viva."""
    for pasta in Path(tempfile.gettempdir()).glob(PREFIXO_COPIA + "*"):
        try:
            s = pasta.lstat()  # link simbólico não passa por diretório
            if (stat.S_ISDIR(s.st_mode) and s.st_uid == os.geteuid()
                    and stat.S_IMODE(s.st_mode) == 0o700
                    and set(os.listdir(pasta)) <= {"cookies.txt"}):
                shutil.rmtree(pasta, ignore_errors=True)
        except OSError:
            pass  # sobra que não dá para conferir fica; a rodada segue


def achar_ytdlp() -> str:
    vizinho = Path(sys.executable).parent / "yt-dlp"
    exe = (os.environ.get("TRANSCREVER_YTDLP") or shutil.which("yt-dlp")
           or (str(vizinho) if vizinho.exists() else None))
    if not exe:
        raise Erro("FALTA_FERRAMENTA", "yt-dlp não encontrado")
    return exe


def linha_limpa(linhas: list[str]) -> str:
    """Última linha ERROR: sem o que possa ser segredo; vazio se não der para mostrar."""
    linha = next((x for x in reversed(linhas) if x.startswith("ERROR:")), "")
    if "\t" in linha or re.search(r"[^\s=]=[^\s=]", linha):  # linha de arquivo de cookies
        return ""
    for caminho in (_cookies, _original):
        if caminho:
            linha = linha.replace(caminho, " ")
    fica = []
    for palavra in linha[len("ERROR:"):].split():
        nucleo = palavra.strip("\"'`()[]{}<>.,:;!?")
        comum = re.fullmatch(r"[A-Za-z][a-z]*(-[a-z]+)*", nucleo) and len(nucleo) <= 24
        if (re.search(r"[/\\@]|www\.", palavra)  # URL, e-mail, caminho
                or (len(nucleo) >= 16 and not comum)
                # ponytail: letra com número em 8+ é tratada como token; leva junto id de vídeo
                or (len(nucleo) >= 8 and re.search(r"\d", nucleo) and re.search(r"[^\W\d_]", nucleo))):
            continue
        fica.append(palavra)
    return f"ERROR: {' '.join(fica)}"[:200] if fica else ""


def erro_do_ytdlp(stderr: str, com_cookies: bool = False) -> Erro:
    linhas = [x for x in stderr.splitlines() if x.strip()]
    texto = "\n".join(x for x in linhas if x.startswith("ERROR")) or stderr
    if "No space left" in stderr:
        return Erro("SEM_DISCO", "disco cheio durante o download")
    baixo = texto.lower().replace("\u2019", "'")
    # bloqueio vem antes: as frases dele também dizem "sign in" e "video unavailable"
    if any(m in baixo for m in ("http error 429", "http error 403", "not a bot", "rate-limit",
                                "try again later", "captcha")):
        return Erro("BLOQUEADO", "o site bloqueou o pedido; espere um tempo antes de tentar de novo")
    # o aviso de cookie vencido não vem em linha ERROR: procura no stderr inteiro
    if com_cookies and (
            any(m in baixo for m in ("sign in", "private video", "video is private"))
            or any(m in stderr.lower() for m in (
                "cookies are no longer valid", "invalid netscape", "netscape format",
                "failed to load cookies", "cookieloaderror"))):
        return Erro("LOGIN", "login vencido ou recusado")
    if any(m in baixo for m in (
            "video unavailable", "video is unavailable", "video is not available",
            "video has been removed", "no longer available", "private video", "video is private",
            "members", "sign in", "age-restricted", "registered users",
            "video available in your country", "geo restriction")):
        return Erro("INDISPONIVEL", "vídeo privado, removido, restrito ou que exige login")
    if "Unsupported URL" in texto or "not a valid URL" in texto:
        return Erro("LINK_INVALIDO", "o yt-dlp não reconhece este link")
    if com_cookies:  # o yt-dlp pode imprimir linhas do arquivo de cookies
        return Erro("FALHA_DOWNLOAD", linha_limpa(linhas)
                    or "o yt-dlp falhou (detalhe omitido por causa dos cookies)")
    return Erro("FALHA_DOWNLOAD", linhas[-1] if linhas else "o yt-dlp falhou sem mensagem")


def ytdlp(url: str, *opcoes: str) -> str:
    login = ["--cookies", _cookies] if _cookies else []
    comando = [achar_ytdlp(), "--js-runtimes", "node", "--no-playlist", *login, *opcoes, "--", url]
    try:
        r = subprocess.run(comando, capture_output=True, text=True, errors="replace")
    except (FileNotFoundError, PermissionError) as e:
        raise Erro("FALTA_FERRAMENTA", f"não deu para executar o yt-dlp: {e}") from e
    if r.returncode != 0:
        raise erro_do_ytdlp(r.stderr, bool(_cookies))
    return r.stdout


def modelo_de_saida(pasta: Path, nome: str) -> str:
    return str(pasta).replace("%", "%%") + os.sep + nome  # % é marcador no yt-dlp


def converter(origem: Path, destino: Path) -> None:
    tmp = destino.parent / f".tmp-{os.getpid()}.wav"
    comando = ["ffmpeg", "-nostdin", "-v", "error", "-y", "-protocol_whitelist", "file,crypto",
               "-i", f"file:{origem}", "-vn", "-ac", "1", "-ar", str(TAXA),
               "-c:a", "pcm_s16le", "-f", "wav", f"file:{tmp}"]
    try:
        try:
            r = subprocess.run(comando, capture_output=True, text=True, errors="replace")
        except FileNotFoundError as e:
            raise Erro("FALTA_FERRAMENTA", "ffmpeg não encontrado") from e
        if "No space left" in r.stderr:
            raise Erro("SEM_DISCO", "disco cheio ao converter o áudio")
        if r.returncode != 0:
            raise Erro("ARQUIVO_INVALIDO", "o ffmpeg não conseguiu ler o áudio")
        with wave.open(str(tmp), "rb") as w:
            if w.getnframes() == 0:
                raise Erro("ARQUIVO_INVALIDO", "o arquivo não tem áudio")
        os.replace(tmp, destino)
    finally:
        if tmp.exists():
            tmp.unlink()


def baixar_audio(url: str, pasta: Path) -> Path:
    ytdlp(url, "-f", "bestaudio/best", "-o", modelo_de_saida(pasta, "fonte.%(ext)s"))
    fontes = [p for p in pasta.glob("fonte.*") if p.suffix not in (".part", ".ytdl")]
    if not fontes:
        raise Erro("FALHA_DOWNLOAD", "o yt-dlp não gravou o áudio")
    return max(fontes, key=lambda p: p.stat().st_ctime)


def baixar_legenda(url: str, pasta: Path, info: dict, idioma: str) -> tuple[str, list[dict]]:
    """Segunda transcrição, só para comparar: falha aqui não derruba o resto."""
    automaticas = info.get("automatic_captions") or {}
    if idioma in (info.get("subtitles") or {}):
        lang = idioma
    else:
        lang = next((x for x in (f"{idioma}-orig", idioma) if x in automaticas), None)
    if lang is None:
        return "nao_ha", []
    try:
        ytdlp(url, "--skip-download", "--write-subs", "--write-auto-subs", "--sub-langs", lang,
              "--sub-format", "json3", "-o", modelo_de_saida(pasta, "legenda"))
        legenda = []
        for ev in ler_json(pasta / f"legenda.{lang}.json3")["events"]:
            texto = " ".join("".join(s.get("utf8", "") for s in ev.get("segs") or []).split())
            if texto:
                s = ev.get("tStartMs", 0) / 1000
                legenda.append({"s": s, "e": s + ev.get("dDurationMs", 0) / 1000, "t": texto})
    except Erro as e:
        if e.codigo == "SEM_DISCO":
            raise
        return "erro", []
    except (OSError, ValueError, KeyError, TypeError, AttributeError) as e:
        if getattr(e, "errno", None) == errno.ENOSPC:
            raise
        return "erro", []
    gravar_json(pasta / "legenda.json", legenda)
    return lang, legenda


# --- transcrição --------------------------------------------------------------

def carregar_modelo(nome: str, threads: int):
    try:
        from faster_whisper import WhisperModel
    except ImportError as e:
        raise Erro("FALTA_FERRAMENTA", f"faster_whisper não está instalado: {e}") from e
    try:
        return WhisperModel(nome, device="cpu", compute_type="int8", cpu_threads=threads,
                            local_files_only=True)
    except (OSError, ValueError) as e:
        if getattr(e, "errno", None) in (errno.ENOSPC, errno.ENOMEM):
            raise
        raise Erro("MODELO_AUSENTE", f"modelo {nome} não está neste computador") from e


def para_dicts(segmentos, base: float) -> list[dict]:
    return [{"s": round(base + x.start, 3), "e": round(base + x.end, 3), "t": x.text.strip(),
             "lp": x.avg_logprob, "nsp": x.no_speech_prob, "cr": x.compression_ratio}
            for x in segmentos]


def transcrever_parte(wav: Path, destino: Path, inicio: int, fim: int, modelo: str,
                      idioma: str, termos: str, threads: int) -> tuple[int, int]:
    """Roda no processo filho; grava a parte e devolve (pid, pico de memória em KB)."""
    global _modelo
    if _modelo is None:
        base = carregar_modelo(modelo, threads)
        from faster_whisper import BatchedInferencePipeline
        _modelo = BatchedInferencePipeline(base)
    segmentos, _ = _modelo.transcribe(
        ler_amostras(wav, inicio, fim), language=idioma, beam_size=1, batch_size=4,
        vad_filter=True, hotwords=termos or None)
    gravar_json(destino, para_dicts(segmentos, inicio / TAXA))
    return os.getpid(), resource.getrusage(resource.RUSAGE_SELF).ru_maxrss


def calcular_cortes(wav: Path, total: int, parte_s: int) -> list[int]:
    """Limites das partes em amostras, cada corte no ponto mais silencioso perto do alvo."""
    parte = parte_s * TAXA
    janela = int(min(8, parte_s / 4) * TAXA)
    bloco = TAXA // 20  # 50 ms
    cortes, alvo = [0], parte
    while total - alvo >= 0.4 * parte:
        ini = alvo - janela
        x = ler_amostras(wav, ini, alvo + janela)
        n = len(x) // bloco
        energia = np.square(x[: n * bloco]).reshape(n, bloco).mean(axis=1)
        centros = ini + np.arange(n) * bloco + bloco // 2
        # empate de energia: fica o mais perto do alvo
        melhor = np.lexsort((np.abs(centros - alvo), energia))[0]
        cortes.append(int(centros[melhor]))
        alvo += parte
    return [*cortes, total]


def rodar_partes(tarefas: list[tuple], processos: int) -> int:
    """Roda as partes pendentes; devolve a soma dos picos de memória dos filhos (KB)."""
    picos: dict[int, int] = {}
    if not tarefas:
        return 0
    contexto = multiprocessing.get_context("spawn")
    fila = iter(tarefas)
    with ProcessPoolExecutor(max_workers=processos, mp_context=contexto) as pool:
        # só entrega o que cabe agora: depois de uma falha nada novo começa
        rodando = {pool.submit(transcrever_parte, *t) for _, t in zip(range(processos), fila)}
        while rodando:
            prontas, rodando = wait(rodando, return_when=FIRST_COMPLETED)
            for futuro in prontas:
                pid, pico = futuro.result()
                picos[pid] = max(pico, picos.get(pid, 0))
                if (proxima := next(fila, None)) is not None:
                    rodando.add(pool.submit(transcrever_parte, *proxima))
    return sum(picos.values())


# --- trechos suspeitos --------------------------------------------------------

def normalizar(texto: str) -> str:
    decomposto = unicodedata.normalize("NFKD", texto)
    return "".join(c for c in decomposto if not unicodedata.combining(c)).casefold()


def palavras(texto: str) -> list[str]:
    return re.findall(r"\w+", normalizar(texto))


def confianca_baixa(s: dict) -> bool:
    return s["lp"] < -1.0 or s["cr"] > 2.4


def repetidos(segmentos: list[dict]) -> set[int]:
    """Índices dos segmentos com uma sequência de 4+ palavras dita 3+ vezes seguidas."""
    todas, dono = [], []
    for i, s in enumerate(segmentos):
        for p in palavras(s["t"]):
            todas.append(p)
            dono.append(i)
    achados: set[int] = set()
    for n in range(4, min(len(todas) // 3, 100) + 1):
        corrida = 0
        for k in range(len(todas) - n):
            corrida = corrida + 1 if todas[k] == todas[k + n] else 0
            if corrida >= 2 * n:  # período n cobrindo 3 repetições
                achados.update(dono[k - corrida + 1 : k + n + 1])
    return achados


def motivos(segmentos: list[dict]) -> dict[int, str]:
    repete = repetidos(segmentos)
    achados = {}
    for i, s in enumerate(segmentos):
        duracao = s["e"] - s["s"]
        if confianca_baixa(s):
            achados[i] = "baixa_confianca"
        elif duracao >= 10 and len(palavras(s["t"])) < 0.5 * duracao:
            achados[i] = "poucas_palavras"
        elif i in repete:
            achados[i] = "repeticao"
    return achados


def agrupar(segmentos: list[dict], suspeitos: dict[int, str]) -> list[dict]:
    prioridade = ["baixa_confianca", "poucas_palavras", "repeticao"]
    trechos: list[dict] = []
    for i, motivo in sorted(suspeitos.items()):
        s = segmentos[i]
        ultimo = trechos[-1] if trechos else None
        if ultimo and s["s"] - ultimo["fim"] <= 1:
            ultimo["ate"] = i
            ultimo["fim"] = max(ultimo["fim"], s["e"])
            ultimo["motivo"] = min(ultimo["motivo"], motivo, key=prioridade.index)
        else:
            trechos.append({"de": i, "ate": i, "inicio": s["s"], "fim": s["e"], "motivo": motivo})
    return trechos


def cabe_o_medium() -> bool:
    valor = os.environ.get("TRANSCREVER_MEM_MEDIUM_MB")
    livre = int(valor) if valor else memoria_disponivel()
    return livre - FOLGA_MB >= CUSTO_MB["medium"]


def aceitavel(novos: list[dict], antes: str, duracao: float) -> bool:
    """O conjunto refeito tem de dar conta do trecho inteiro, não só de cada segmento."""
    ditas = len(palavras(" ".join(s["t"] for s in novos)))
    return (bool(novos) and not motivos(novos)
            and not (duracao >= 10 and ditas < 0.5 * duracao)
            and ditas >= len(palavras(antes)))


def refazer(segmentos: list[dict], wav: Path, pasta_partes: Path, idioma: str,
            termos: str) -> tuple[list[dict], list[dict], list[dict]]:
    """Refaz cada trecho suspeito com o medium. Devolve (segmentos, refeitos, não resolvidos)."""
    modelo, sem_medium = None, False
    saida: list[dict] = []
    refeitos: list[dict] = []
    abertos: list[dict] = []
    feito_ate = 0
    for t in agrupar(segmentos, motivos(segmentos)):
        originais = segmentos[t["de"] : t["ate"] + 1]
        antes = " ".join(s["t"] for s in originais)
        arquivo = pasta_partes / f"r2-{round(t['inicio'] * 1000)}-{round(t['fim'] * 1000)}.json"
        duracao = t["fim"] - t["inicio"]
        novos = []
        if arquivo.exists():
            novos = ler_json(arquivo)
        elif not sem_medium:
            if modelo is None:
                if not cabe_o_medium():
                    sem_medium = True
                else:
                    try:
                        modelo = carregar_modelo("medium", min(MAX_LINHAS, os.cpu_count() or 1))
                    except Erro as e:
                        if e.codigo != "MODELO_AUSENTE":
                            raise
                        sem_medium = True
            if modelo is not None:
                audio = ler_amostras(wav, round(t["inicio"] * TAXA), round(t["fim"] * TAXA))
                for _ in range(2):  # recusado, tenta só mais uma vez
                    gerados, _info = modelo.transcribe(audio, language=idioma,
                                                       hotwords=termos or None,
                                                       condition_on_previous_text=False)
                    novos = para_dicts(gerados, t["inicio"])
                    if aceitavel([s for s in novos if s["t"]], antes, duracao):
                        break
                gravar_json(arquivo, novos)
        novos = [s for s in novos if s["t"]]
        saida += segmentos[feito_ate : t["de"]]
        feito_ate = t["ate"] + 1
        base = {"inicio": t["inicio"], "fim": t["fim"], "motivo": t["motivo"]}
        if aceitavel(novos, antes, duracao):
            saida += novos
            refeitos.append({**base, "antes": antes, "depois": " ".join(s["t"] for s in novos)})
        else:
            saida += [{**s, "incerto": True} for s in originais]
            abertos.append({**base, "t": antes})
    saida += segmentos[feito_ate:]
    return sorted(saida, key=lambda s: s["s"]), refeitos, abertos


# --- auditoria ----------------------------------------------------------------

def lacunas(segmentos: list[dict], wav: Path, duracao: float) -> list[dict]:
    achadas, coberto = [], 0.0
    for s in [*segmentos, {"s": duracao, "e": duracao}]:
        if s["s"] - coberto > 10:
            x = ler_amostras(wav, int(coberto * TAXA), int(s["s"] * TAXA))
            rms = float(np.sqrt(np.mean(np.square(x, dtype=np.float64)))) if len(x) else 0.0
            achadas.append({"inicio": coberto, "fim": s["s"],
                            "segundos": round(s["s"] - coberto, 3), "tem_som": rms > 0.01})
        coberto = max(coberto, s["e"])
    return achadas


def numero_canonico(numero: str) -> str:
    return re.sub(r"[.,](?=\d{3}(?!\d))", "", numero).replace(",", ".")


def itens(segmentos: list[dict]) -> list[dict]:
    """Por segmento: números, nomes próprios e todas as palavras, já normalizados."""
    saida, abre_frase = [], True
    for s in segmentos:
        texto = re.sub(r"\[[^\]]*\]", " ", s["t"])  # marcações como [Música]
        achados = [("numero", m.group(), numero_canonico(m.group()))
                   for m in re.finditer(r"\d+(?:[.,]\d+)*", texto)]
        for m in re.finditer(r"[^\W\d_]+|[.!?…]", texto):
            p = m.group()
            if p in ".!?…":
                abre_frase = True
                continue
            if len(p) >= 3 and p[0].isupper() and not abre_frase:
                achados.append(("nome", p, normalizar(p)))
            abre_frase = False
        saida.append({
            **s, "achados": achados, "palavras": set(palavras(texto)),
            "numeros": {c for tipo, _, c in achados if tipo == "numero"},
        })
    return saida


def divergencias(audio: list[dict], legenda: list[dict]) -> list[dict]:
    if not legenda:
        return []
    lados = {"audio": itens(audio), "legenda": itens(sorted(legenda, key=lambda s: s["s"]))}
    saida = []
    for onde, outro in (("audio", "legenda"), ("legenda", "audio")):
        alvo = lados[outro]
        inicios = [s["s"] for s in alvo]
        maior = max((s["e"] - s["s"] for s in alvo), default=0)
        for s in lados[onde]:
            if not s["achados"]:
                continue
            de = bisect.bisect_left(inicios, s["s"] - 15 - maior)
            ate = bisect.bisect_right(inicios, s["e"] + 15)
            perto = [x for x in alvo[de:ate] if x["e"] >= s["s"] - 15]
            for tipo, valor, canonico in s["achados"]:
                campo = "numeros" if tipo == "numero" else "palavras"
                if any(canonico in x[campo] for x in perto):
                    continue
                textos = {onde: s["t"], outro: " ".join(x["t"] for x in perto)}
                saida.append({"tipo": tipo, "valor": valor, "onde": onde, "inicio": s["s"],
                              "trecho_audio": textos["audio"],
                              "trecho_legenda": textos["legenda"]})
    return sorted(saida, key=lambda d: d["inicio"])


def marca(segundos: float) -> str:
    s = int(segundos)
    return f"{s // 3600:02d}:{s // 60 % 60:02d}:{s % 60:02d}"


def auditoria_md(a: dict) -> str:
    def secao(titulo: str, linhas: list[str]) -> list[str]:
        return [f"## {titulo}", "", *(linhas or ["Nada encontrado."]), ""]

    md = ["# Auditoria da transcrição", ""]
    if not a["segunda_transcricao"]:
        md += ["Não houve segunda transcrição (legenda): números e nomes não foram comparados.", ""]
    md += ["Número escrito por extenso não é comparado. Negação e frase de sentido contrário "
           "(ex.: \"disponível\" no lugar de \"indisponível\") também não: confira na legenda.", ""]
    md += secao("Lacunas", [
        f"- {marca(x['inicio'])} a {marca(x['fim'])}: {x['segundos']:.0f} s sem texto, "
        f"{'com' if x['tem_som'] else 'sem'} som" for x in a["lacunas"]])
    md += secao("Baixa confiança", [
        f"- {marca(x['s'])} a {marca(x['e'])}: {x['t']}" for x in a["baixa_confianca"]])
    md += secao("Divergências entre áudio e legenda", [
        f"- {marca(x['inicio'])} {x['tipo']} \"{x['valor']}\" só em: {x['onde']}. "
        f"Áudio: {x['trecho_audio']!r}. Legenda: {x['trecho_legenda']!r}."
        for x in a["divergencias"]])
    md += secao("Trechos refeitos", [
        f"- {marca(x['inicio'])} a {marca(x['fim'])} ({x['motivo']}): "
        f"antes {x['antes']!r}, depois {x['depois']!r}" for x in a["refeitos"]])
    md += secao("Trechos não resolvidos", [
        f"- {marca(x['inicio'])} a {marca(x['fim'])} ({x['motivo']}): {x['t']}"
        for x in a["nao_resolvidos"]])
    return "\n".join(md)


# --- fluxo principal ----------------------------------------------------------

def executar(args: argparse.Namespace) -> Path:
    global _cookies, _original
    comeco = time.monotonic()
    saida = Path(args.saida).expanduser().resolve()
    if any((p / ".git").exists() for p in (saida, *saida.parents)):
        raise Erro("DENTRO_DO_REPO", "a saída não pode ficar dentro de um repositório git")

    alvo = args.alvo
    eh_url = "://" in alvo
    if eh_url and not alvo.lower().startswith(("http://", "https://")):
        raise Erro("LINK_INVALIDO", "só links http ou https")
    if not eh_url and not os.path.isfile(alvo):
        raise Erro("ARQUIVO_INVALIDO", "o arquivo não existe")
    if args.cookies is not None:
        _cookies = conferir_cookies(args.cookies)

    travar_maquina()
    apagar_sobras()
    processos, threads = planejar_processos(args.modelo, args.processos)
    conferir_disco(saida)

    info: dict = {}
    if eh_url:
        if _cookies:
            _original, _cookies = _cookies, copiar_cookies(_cookies)
        try:
            info = json.loads(ytdlp(alvo, "-J"))
            ident = re.sub(r"[^A-Za-z0-9_-]", "_", str(info["id"]))
        except (ValueError, KeyError, TypeError) as e:
            raise Erro("FALHA_DOWNLOAD", "o yt-dlp não devolveu metadados válidos") from e
        if not ident:
            raise Erro("FALHA_DOWNLOAD", "o vídeo veio sem id")
        conferir_disco(saida, info.get("duration") or 0)
    else:
        with open(alvo, "rb") as f:
            ident = "arq-" + hashlib.file_digest(f, "sha256").hexdigest()[:16]
    idioma = args.idioma or str(info.get("language") or "")[:2] or "pt"

    pasta = saida / ident
    pasta.mkdir(parents=True, exist_ok=True)
    wav = pasta / "audio.wav"
    if not wav.exists():
        converter(baixar_audio(alvo, pasta) if eh_url else Path(alvo).resolve(), wav)
    with wave.open(str(wav), "rb") as w:
        total = w.getnframes()
    duracao = total / TAXA
    if not eh_url:
        conferir_disco(saida, duracao)

    estado_legenda, legenda = (
        baixar_legenda(alvo, pasta, info, idioma) if eh_url else ("nao_ha", []))
    apagar_copia()  # último uso do yt-dlp: a sessão não fica no disco durante a transcrição

    lista_termos = [t.strip() for t in args.termos.split(",") if t.strip()]
    termos = ", ".join(lista_termos)
    cortes = calcular_cortes(wav, total, args.parte_segundos)
    chave = hashlib.sha256(
        json.dumps([args.modelo, idioma, termos, cortes]).encode()).hexdigest()[:16]
    pasta_partes = pasta / "partes" / chave
    pasta_partes.mkdir(parents=True, exist_ok=True)
    partes = [pasta_partes / f"p{i:03d}.json" for i in range(len(cortes) - 1)]
    pendentes = [(wav, arq, cortes[i], cortes[i + 1], args.modelo, idioma, termos, threads)
                 for i, arq in enumerate(partes) if not arq.exists()]
    try:
        pico_filhos = rodar_partes(pendentes, processos)
        pico_antes = resource.getrusage(resource.RUSAGE_SELF).ru_maxrss
        segmentos = sorted((s for p in partes for s in ler_json(p)), key=lambda s: s["s"])
        # o pool já terminou: os dois modelos nunca ficam juntos na memória
        segmentos, refeitos, abertos = refazer(segmentos, wav, pasta_partes, idioma, termos)
    except (MemoryError, BrokenProcessPool) as e:
        raise Erro("SEM_MEMORIA", "faltou memória; as partes prontas foram mantidas") from e

    segmentos = [s for s in segmentos if s["t"]]
    if not any(not (s["nsp"] > 0.6 and s["lp"] < -1.0) for s in segmentos):
        raise Erro("SEM_FALA", "não há fala reconhecível no áudio")

    limpos = [{k: s[k] for k in ("s", "e", "t", "lp", "nsp", "cr")} for s in segmentos]
    auditoria = {
        "segunda_transcricao": bool(legenda),
        "lacunas": lacunas(limpos, wav, duracao),
        "baixa_confianca": [s for s in limpos if confianca_baixa(s)],
        "divergencias": divergencias(limpos, legenda),
        "refeitos": refeitos,
        "nao_resolvidos": abertos,
    }
    pico = max(pico_antes + pico_filhos, resource.getrusage(resource.RUSAGE_SELF).ru_maxrss,
               resource.getrusage(resource.RUSAGE_CHILDREN).ru_maxrss)
    meta = {
        "id": ident,
        "titulo": info.get("title") if eh_url else Path(alvo).name,
        "canal": info.get("uploader") or info.get("channel"),
        "data": info.get("upload_date"),
        "url": (info.get("webpage_url") or alvo) if eh_url else None,
        "duracao": duracao,
        "modelo": args.modelo,
        "idioma": idioma,
        "termos": lista_termos,
        "processos": processos,
        "legenda": estado_legenda,
        "tempo_s": round(time.monotonic() - comeco, 1),
        "pico_memoria_mb": pico // 1024,
    }
    gravar_json(pasta / "meta.json", meta)
    gravar_json(pasta / "auditoria.json", auditoria)
    gravar(pasta / "auditoria.md", auditoria_md(auditoria))
    # a transcrição vai por último: só existe se o resto deu certo
    gravar_json(pasta / "transcricao.json", {"segmentos": limpos})
    gravar(pasta / "transcricao.md", "".join(
        f"[{marca(s['s'])}] {s['t']}{' [INCERTO]' if s.get('incerto') else ''}\n"
        for s in segmentos))
    return pasta


def main() -> int:
    os.nice(max(0, NICE - os.nice(0)))  # filhos, ffmpeg e yt-dlp herdam
    try:
        pasta = executar(ler_argumentos())
    except Erro as e:
        print(f"ERRO={e.codigo} {e.mensagem}", file=sys.stderr)
        return 1
    except MemoryError:
        print("ERRO=SEM_MEMORIA faltou memória", file=sys.stderr)
        return 1
    except OSError as e:
        codigo = "SEM_DISCO" if e.errno == errno.ENOSPC else "FALHA_INTERNA"
        detalhe = e.strerror or (type(e).__name__ if _cookies else e)
        print(f"ERRO={codigo} {detalhe}", file=sys.stderr)
        return 1
    except Exception as e:  # borda do programa: toda falha sai com código
        detalhe = "" if _cookies else f": {e}"
        print(f"ERRO=FALHA_INTERNA {type(e).__name__}{detalhe}", file=sys.stderr)
        return 1
    finally:
        apagar_copia()
    print(f"PASTA={pasta}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
