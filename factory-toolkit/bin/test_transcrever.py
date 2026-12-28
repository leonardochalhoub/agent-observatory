#!/usr/bin/env python3
"""Contrato de bin/transcrever.py, sem rede: yt-dlp e faster_whisper falsos, ffmpeg real."""
import importlib.util
import json
import os
import shutil
import signal
import struct
import subprocess
import sys
import tempfile
import textwrap
import time
import unittest
import wave
from pathlib import Path
from unittest import mock

SCRIPT = Path(__file__).resolve().parent / "transcrever.py"

# Cada chamada anota uma linha em FAKE_LOG e devolve os segmentos de FAKE_SEGMENTOS.
FAKE_WHISPER = '''
import json, os
from types import SimpleNamespace as N

class WhisperModel:
    def __init__(self, nome="", *a, **k):
        self.nome = nome
        with open(os.environ["FAKE_LOG"] + ".carga", "a") as f:
            f.write(json.dumps({"threads": k.get("cpu_threads"), "nice": os.nice(0),
                                "blas": os.environ.get("OPENBLAS_NUM_THREADS")}) + "\\n")

    def transcribe(self, audio, lote=False, **k):
        if not lote:
            # caminho direto: é o que refaz um trecho suspeito
            with open(os.environ["FAKE_LOG"] + ".refeito", "a") as f:
                f.write(json.dumps({"modelo": self.nome, "amostras": len(audio),
                                    "condicionado": k.get("condition_on_previous_text")}) + "\\n")
            serie = os.environ.get("FAKE_REFEITO_SERIE")
            if serie:
                with open(os.environ["FAKE_LOG"] + ".refeito") as f:
                    vez = len(f.readlines())
                segs = (json.loads(serie) + [[]] * vez)[vez - 1]
            else:
                segs = json.loads(os.environ.get("FAKE_REFEITO") or "[]")
            return iter([N(start=s["s"], end=s["e"], text=s["t"], avg_logprob=s["lp"],
                           no_speech_prob=s["nsp"], compression_ratio=s["cr"]) for s in segs]), N()
        log = os.environ["FAKE_LOG"]
        with open(log, "a") as f:
            f.write(json.dumps({"amostras": len(audio), "hotwords": k.get("hotwords"),
                                "language": k.get("language")}) + "\\n")
        modo = os.environ.get("FAKE_MODO", "fala")
        with open(log) as f:
            vez = len(f.readlines())
        if modo == "explode-na-2" and vez == 2:
            raise MemoryError("acabou")
        if modo == "vazio":
            return iter([]), N()
        padrao = [{"s": 0, "e": 4, "t": "ola mundo", "lp": -0.2, "nsp": 0.1, "cr": 1.2}]
        segs = json.loads(os.environ.get("FAKE_SEGMENTOS") or json.dumps(padrao))
        return iter([N(start=s["s"], end=s["e"], text=s["t"], avg_logprob=s["lp"],
                       no_speech_prob=s["nsp"], compression_ratio=s["cr"]) for s in segs]), N()

class BatchedInferencePipeline:
    def __init__(self, model):
        self.model = model

    def transcribe(self, audio, **k):
        return self.model.transcribe(audio, lote=True, **k)
'''

FAKE_YTDLP = '''#!{py}
import json, os, shutil, sys
a = sys.argv[1:]
url = a[-1]
with open(os.environ["FAKE_YT_LOG"], "a") as f:
    f.write(json.dumps(a) + "\\n")
copia = a[a.index("--cookies") + 1] if "--cookies" in a else ""
if copia:
    # anota o que recebeu e regrava o arquivo, como o yt-dlp de verdade faz ao sair
    with open(copia, "rb") as f:
        visto = [os.stat(copia).st_mode & 0o777, os.stat(os.path.dirname(copia)).st_mode & 0o777,
                 f.read().hex()]
    with open(os.environ["FAKE_YT_LOG"] + ".copia", "a") as f:
        f.write(json.dumps(visto) + "\\n")
    with open(copia, "w") as f:
        f.write("REGRAVADO")
if os.environ.get("FAKE_DORME"):
    open(os.environ["FAKE_DORME"], "w").close()
    import time
    time.sleep(60)
erros = {{
    "privado": "ERROR: [youtube] x: Private video. Sign in if you've been granted access",
    "removido": "ERROR: [youtube] x: Video unavailable",
    "invalido": "ERROR: Unsupported URL: " + url,
    "limite": "ERROR: unable to download: HTTP Error 429: Too Many Requests",
    "proibido": "ERROR: unable to download video data: HTTP Error 403: Forbidden",
}}
if os.environ.get("FAKE_STDOUT"):
    print(os.environ["FAKE_STDOUT"])
    sys.exit(0)
if os.environ.get("FAKE_ERRO"):
    sys.exit(os.environ["FAKE_ERRO"].replace("<copia>", copia))
for chave, msg in erros.items():
    if chave in url:
        sys.exit(msg)

def saida(ext):
    modelo = a[a.index("-o") + 1]
    return modelo.replace("%(ext)s", ext) if "%(ext)s" in modelo else modelo + "." + ext

if "-J" in a:
    print(json.dumps({{
        "id": os.environ.get("FAKE_ID", "abc123XYZ_-"), "title": "Titulo do Video",
        "uploader": "Canal", "duration": os.environ.get("FAKE_DURACAO") or 12, "upload_date": "20261201",
        "webpage_url": url, "language": "pt",
        "subtitles": {{}},
        "automatic_captions": {{"pt-orig": [{{"ext": "json3"}}], "pt": [{{"ext": "json3"}}]}}
            if "semlegenda" not in url else {{}},
    }}))
elif "--skip-download" in a:
    if "legenda429" in url:
        sys.exit("ERROR: HTTP Error 429: Too Many Requests")
    if os.environ.get("FAKE_ERRO_LEGENDA"):
        sys.exit(os.environ["FAKE_ERRO_LEGENDA"])
    lang = a[a.index("--sub-langs") + 1]
    frase = os.environ.get("FAKE_LEGENDA", "ola mundo")
    with open(saida(lang + ".json3"), "w") as f:
        json.dump({{"events": [{{"tStartMs": 0, "dDurationMs": 4000,
                                "segs": [{{"utf8": frase}}]}}]}}, f)
else:
    shutil.copy(os.environ["FAKE_AUDIO"], saida("wav"))
'''


# Frases que o YouTube devolve e o yt-dlp repassa depois de "ERROR: [youtube] <id>: ".
INDISPONIVEIS = (
    # removido ou inexistente (a primeira foi medida em 2026-12-23)
    "This video is unavailable",
    "Video unavailable. This video has been removed by the uploader",
    "This video has been removed for violating YouTube's Terms of Service",
    "This video is no longer available because the YouTube account associated with this video has been terminated.",
    "This video is not available",
    # privado
    "Private video. Sign in if you've been granted access to this video",
    "This video is private",
    # membros
    "Join this channel to get access to members-only content like this video, and other exclusive perks.",
    "This video is available to this channel's members on level: Apoiador (or any higher level).",
    # idade
    "Sign in to confirm your age. This video may be inappropriate for some users.",
    "This video is age-restricted and only available on YouTube",
    # login
    "Please sign in. Use --cookies-from-browser or --cookies for the authentication.",
    "This video is only available for registered users",
    # país
    "The uploader has not made this video available in your country",
    "This video is not available from your location due to geo restriction",
    # maiúsculas não importam
    "VIDEO UNAVAILABLE",
)
BLOQUEIOS = (
    "Sign in to confirm you\u2019re not a bot. Use --cookies-from-browser or --cookies for the authentication.",
    "Sign in to confirm you're not a bot",
    "Video unavailable. This content isn't available, try again later. The current session has been rate-limited by YouTube for up to an hour.",
    "YouTube is requiring a captcha challenge before playback",
)


def prefixo(frase):
    return "ERROR: [youtube] aaaaaaaaaaa: " + frase


def wav(caminho, segundos):
    with wave.open(str(caminho), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(16000)
        um = b"".join(struct.pack("<h", 6000 if (i // 40) % 2 else -6000) for i in range(16000))
        w.writeframes(um * segundos)


class Base(unittest.TestCase):
    def setUp(self):
        # /tmp can itself be a git worktree in CI; keep ordinary fixtures outside it.
        # The dedicated repository refusal test below still creates its own .git.
        raiz = Path(tempfile.gettempdir()).resolve()
        if any((p / ".git").exists() for p in (raiz, *raiz.parents)):
            raiz = Path("/dev/shm")
        self.tmp = Path(tempfile.mkdtemp(dir=raiz))
        self.addCleanup(shutil.rmtree, self.tmp)
        (self.tmp / "fake").mkdir()
        (self.tmp / "fake" / "faster_whisper.py").write_text(FAKE_WHISPER)
        yt = self.tmp / "yt-dlp"
        yt.write_text(FAKE_YTDLP.format(py=sys.executable))
        yt.chmod(0o755)
        self.audio = self.tmp / "entrada.wav"
        wav(self.audio, 12)
        self.saida = self.tmp / "saida"
        self.temp = self.tmp / "temp com espaço"  # TMPDIR: a limpeza de sobras só olha aqui
        self.temp.mkdir()
        self.env = dict(
            os.environ,
            PYTHONPATH=str(self.tmp / "fake"),
            TRANSCREVER_YTDLP=str(yt),
            TRANSCREVER_MEM_MB="8000",
            TRANSCREVER_DISCO_MB="50000",
            TRANSCREVER_TRAVA=str(self.tmp / "trava"),
            FAKE_LOG=str(self.tmp / "whisper.log"),
            FAKE_YT_LOG=str(self.tmp / "yt.log"),
            FAKE_AUDIO=str(self.audio),
            TMPDIR=str(self.temp),
        )

    def rodar(self, alvo, *args, saida=None, **env):
        return subprocess.run(
            [sys.executable, str(SCRIPT), "--saida", str(saida or self.saida), *args, "--", str(alvo)],
            env={**self.env, **env}, capture_output=True, text=True, timeout=120,
        )

    def pasta(self, r):
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        ultima = r.stdout.strip().splitlines()[-1]
        self.assertTrue(ultima.startswith("PASTA="), ultima)
        return Path(ultima[6:])

    def lido(self, pasta, nome):
        return json.loads((pasta / nome).read_text())

    def chamadas(self):
        log = self.tmp / "whisper.log"
        return [json.loads(x) for x in log.read_text().splitlines()] if log.exists() else []

    def refeitos(self):
        log = self.tmp / "whisper.log.refeito"
        return [json.loads(x) for x in log.read_text().splitlines()] if log.exists() else []

    def erro(self, r, codigo):
        self.assertNotEqual(r.returncode, 0, r.stdout)
        self.assertIn(f"ERRO={codigo}", r.stderr)
        self.assertNotIn("PASTA=", r.stdout)
        self.assertEqual(list(self.tmp.rglob("transcricao.*")), [])


class Caminho(Base):
    def test_arquivo_local_grava_transcricao_metadados_e_auditoria(self):
        p = self.pasta(self.rodar(self.audio))
        self.assertEqual(p.parent, self.saida)
        self.assertTrue(p.name.startswith("arq-"), p.name)
        t = self.lido(p, "transcricao.json")
        self.assertEqual(t["segmentos"][0]["t"], "ola mundo")
        for k in ("s", "e", "lp", "nsp", "cr"):
            self.assertIn(k, t["segmentos"][0])
        self.assertIn("[00:00:00] ola mundo", (p / "transcricao.md").read_text())
        m = self.lido(p, "meta.json")
        self.assertEqual(round(m["duracao"]), 12)
        self.assertEqual(m["modelo"], "small")
        self.assertEqual(m["legenda"], "nao_ha")
        a = self.lido(p, "auditoria.json")
        for k in ("lacunas", "baixa_confianca", "divergencias"):
            self.assertIsInstance(a[k], list)
        self.assertEqual(a["segunda_transcricao"], False)
        md = (p / "auditoria.md").read_text().lower()
        for trecho in ("por extenso", "negação", "sentido contrário", "legenda"):
            self.assertIn(trecho, md)
        self.assertFalse((self.tmp / "yt.log").exists())

    def test_url_usa_audio_e_legenda_como_segunda(self):
        p = self.pasta(self.rodar("https://youtu.be/ok"))
        self.assertEqual(p.name, "abc123XYZ_-")
        m = self.lido(p, "meta.json")
        self.assertEqual((m["titulo"], m["canal"], m["legenda"]), ("Titulo do Video", "Canal", "pt-orig"))
        self.assertEqual(self.lido(p, "legenda.json")[0]["t"], "ola mundo")
        self.assertTrue(self.lido(p, "auditoria.json")["segunda_transcricao"])
        self.assertTrue(self.chamadas(), "a transcrição sai do áudio")
        for linha in (self.tmp / "yt.log").read_text().splitlines():
            a = json.loads(linha)
            self.assertIn("--js-runtimes", a)
            self.assertEqual(a[a.index("--js-runtimes") + 1], "node")
            self.assertEqual(a[-2], "--", "URL nunca vira opção do yt-dlp")

    def test_legenda_com_429_nao_derruba_a_transcricao(self):
        p = self.pasta(self.rodar("https://youtu.be/legenda429"))
        self.assertEqual(self.lido(p, "meta.json")["legenda"], "erro")
        self.assertFalse(self.lido(p, "auditoria.json")["segunda_transcricao"])

    def test_sem_legenda(self):
        p = self.pasta(self.rodar("https://youtu.be/semlegenda"))
        self.assertEqual(self.lido(p, "meta.json")["legenda"], "nao_ha")

    def test_id_hostil_nao_sai_da_pasta(self):
        p = self.pasta(self.rodar("https://youtu.be/ok", FAKE_ID="../../fora"))
        self.assertEqual(p.parent, self.saida)

    def test_termos_viram_hotwords(self):
        p = self.pasta(self.rodar(self.audio, "--termos", "Replit, Lakebase"))
        self.assertEqual(self.chamadas()[0]["hotwords"], "Replit, Lakebase")
        self.assertEqual(self.chamadas()[0]["language"], "pt")
        self.assertEqual(self.lido(p, "meta.json")["termos"], ["Replit", "Lakebase"])


class Auditoria(Base):
    def test_lacuna_baixa_confianca_e_divergencias(self):
        longo = self.tmp / "longo.wav"
        wav(longo, 40)
        segs = [
            {"s": 0, "e": 4, "t": "Usamos o Replit com 40 alunos", "lp": -0.2, "nsp": 0.1, "cr": 1.2},
            {"s": 30, "e": 34, "t": "resmungo", "lp": -1.6, "nsp": 0.1, "cr": 1.2},
        ]
        p = self.pasta(self.rodar(
            "https://youtu.be/ok", FAKE_AUDIO=str(longo), FAKE_SEGMENTOS=json.dumps(segs),
            FAKE_LEGENDA="Usamos o Rabbit com 14 alunos",
        ))
        a = self.lido(p, "auditoria.json")
        lacuna = a["lacunas"][0]
        self.assertEqual((round(lacuna["inicio"]), round(lacuna["fim"])), (4, 30))
        self.assertIs(lacuna["tem_som"], True)
        self.assertEqual([x["t"] for x in a["baixa_confianca"]], ["resmungo"])
        achados = {(d["tipo"], d["valor"], d["onde"]) for d in a["divergencias"]}
        self.assertLessEqual({
            ("numero", "40", "audio"), ("numero", "14", "legenda"),
            ("nome", "Replit", "audio"), ("nome", "Rabbit", "legenda"),
        }, achados)
        self.assertNotIn("Usamos", {d["valor"] for d in a["divergencias"]})

    def test_iguais_nao_divergem(self):
        segs = [{"s": 0, "e": 4, "t": "O Replit custa 1.500 reais.", "lp": -0.2, "nsp": 0.1, "cr": 1.2}]
        p = self.pasta(self.rodar(
            "https://youtu.be/ok", FAKE_SEGMENTOS=json.dumps(segs),
            FAKE_LEGENDA="o replit custa 1500 reais",
        ))
        self.assertEqual(self.lido(p, "auditoria.json")["divergencias"], [])


def seg(s, e, t, lp=-0.2):
    return {"s": s, "e": e, "t": t, "lp": lp, "nsp": 0.1, "cr": 1.2}


class Suspeitos(Base):
    def setUp(self):
        Base.setUp(self)
        self.longo = self.tmp / "longo.wav"
        wav(self.longo, 40)

    def rodar_com(self, principal, refeito=None, **env):
        if refeito is not None:
            env["FAKE_REFEITO"] = json.dumps(refeito)
        p = self.pasta(self.rodar(self.longo, FAKE_SEGMENTOS=json.dumps(principal), **env))
        return p, self.lido(p, "auditoria.json")

    def textos(self, p):
        return [s["t"] for s in self.lido(p, "transcricao.json")["segmentos"]]

    def test_poucas_palavras_sao_refeitas_com_medium_direto(self):
        principal = [seg(0, 4, "bom dia a todos"), seg(5, 33, "e")]
        p, a = self.rodar_com(principal, [seg(0, 28, "o plano custa quarenta dólares por mês e inclui " * 2)])
        self.assertEqual(self.refeitos(), [{"modelo": "medium", "amostras": 28 * 16000, "condicionado": False}])
        self.assertNotIn("e", self.textos(p))
        novo = self.lido(p, "transcricao.json")["segmentos"][1]
        self.assertEqual(round(novo["s"]), 5, "tempo do refeito é somado ao início do trecho")
        self.assertEqual(a["refeitos"][0]["motivo"], "poucas_palavras")
        self.assertEqual(a["refeitos"][0]["antes"], "e")
        self.assertEqual(a["nao_resolvidos"], [])
        n = len(self.refeitos())
        self.rodar_com(principal, [seg(0, 28, "outra coisa")])
        self.assertEqual(len(self.refeitos()), n, "refeito não roda de novo")

    def test_confianca_baixa_que_nao_melhora_fica_na_auditoria(self):
        p, a = self.rodar_com([seg(0, 4, "custa vinte dólares", lp=-2.3)], [seg(0, 4, "custa dez", lp=-2.0)])
        self.assertEqual(self.textos(p), ["custa vinte dólares"])
        self.assertEqual([x["motivo"] for x in a["nao_resolvidos"]], ["baixa_confianca"])
        self.assertIn("[INCERTO]", (p / "transcricao.md").read_text())
        self.assertIn("custa vinte", (p / "auditoria.md").read_text())

    def test_frase_repetida_com_confianca_normal(self):
        frase = "Então a gente está fazendo uma parte do projeto."
        for nome, principal in (("um", [seg(0, 20, " ".join([frase] * 3))]),
                                ("tres", [seg(0, 5, frase), seg(5, 10, frase), seg(10, 15, frase)])):
            with self.subTest(nome):
                self.saida = self.tmp / f"saida-{nome}"
                antes = len(self.refeitos())
                p, a = self.rodar_com(principal, [seg(0, 15, " ".join([frase] * 3))])
                novos = self.refeitos()[antes:]
                self.assertEqual(len(novos), 2, "recusado: tenta mais uma vez e desiste")
                self.assertEqual(novos[0]["amostras"], novos[1]["amostras"], "vizinhos viram um trecho só")
                self.assertEqual([x["motivo"] for x in a["nao_resolvidos"]], ["repeticao"])
                self.assertEqual(a["refeitos"], [])

    def test_fala_normal_nao_e_refeita(self):
        _, a = self.rodar_com([seg(0, 12, "uma fala comum com bastante palavra dita sem parar nenhum instante")])
        self.assertEqual((self.refeitos(), a["refeitos"], a["nao_resolvidos"]), ([], [], []))

    def test_sem_memoria_para_o_medium_nao_refaz_e_avisa(self):
        _, a = self.rodar_com([seg(5, 33, "e")], TRANSCREVER_MEM_MEDIUM_MB="3749")
        self.assertEqual(self.refeitos(), [])
        self.assertEqual([x["motivo"] for x in a["nao_resolvidos"]], ["poucas_palavras"])


class Julgamento(Base):
    setUp, rodar_com, textos = Suspeitos.setUp, Suspeitos.rodar_com, Suspeitos.textos
    BOA = "o plano custa quarenta dólares por mês e inclui o banco " * 2

    def test_nsp_alto_com_lp_bom_nao_e_suspeito(self):
        ruidoso = {**seg(0, 8, "aqui a fala saiu inteira e correta mesmo assim", lp=-0.34), "nsp": 0.85}
        _, a = self.rodar_com([ruidoso])
        self.assertEqual((self.refeitos(), a["baixa_confianca"], a["nao_resolvidos"]), ([], [], []))

    def test_refeito_de_uma_palavra_nao_substitui_o_trecho(self):
        p, a = self.rodar_com([seg(5, 33, "e")], [seg(0, 2, "Unicatalog")])
        self.assertEqual(len(self.refeitos()), 2)
        self.assertEqual(self.textos(p), ["e"])
        self.assertEqual([x["motivo"] for x in a["nao_resolvidos"]], ["poucas_palavras"])
        self.rodar_com([seg(5, 33, "e")], [seg(0, 2, "Unicatalog")])
        self.assertEqual(len(self.refeitos()), 2, "resultado gravado não roda de novo")

    def test_segunda_tentativa_boa_vale(self):
        serie = [[seg(0, 2, "Unicatalog")], [seg(0, 28, self.BOA)]]
        p, a = self.rodar_com([seg(5, 33, "e")], FAKE_REFEITO_SERIE=json.dumps(serie))
        self.assertEqual(len(self.refeitos()), 2)
        self.assertNotIn("e", self.textos(p))
        self.assertEqual((len(a["refeitos"]), a["nao_resolvidos"]), (1, []))

    def test_refeito_com_menos_palavras_que_o_original_e_recusado(self):
        original = "custa vinte dólares por mês no plano maior"
        p, a = self.rodar_com([seg(0, 4, original, lp=-2.0)], [seg(0, 4, "custa dez")])
        self.assertEqual(self.textos(p), [original])
        self.assertEqual([x["motivo"] for x in a["nao_resolvidos"]], ["baixa_confianca"])

    def test_refeito_antigo_e_refeito(self):
        p, _ = self.rodar_com([seg(5, 33, "e")], [seg(0, 28, self.BOA)])
        novo = next(p.glob("partes/*/r2-5000-33000.json"))
        (novo.parent / "r5000.json").write_text(json.dumps([{**seg(5, 7, "Unicatalog")}]))
        novo.unlink()
        antes = len(self.refeitos())
        p, a = self.rodar_com([seg(5, 33, "e")], [seg(0, 28, self.BOA)])
        self.assertEqual(len(self.refeitos()) - antes, 1)
        self.assertEqual(a["nao_resolvidos"], [])


class Maquina(Base):
    def test_minimo_de_5_gb_para_comecar(self):
        r = self.rodar(self.audio, TRANSCREVER_MEM_MB="4999")
        self.erro(r, "SEM_MEMORIA")
        self.assertIn("4999", r.stderr)
        self.assertIn("5000", r.stderr)
        self.assertEqual(self.chamadas(), [])
        self.pasta(self.rodar(self.audio, TRANSCREVER_MEM_MB="5000"))

    def test_medium_so_carrega_com_custo_medido_mais_folga(self):
        principal = json.dumps([{"s": 0, "e": 4, "t": "custa dez", "lp": -2.0, "nsp": 0.1, "cr": 1.2}])
        for livre, chamadas in (("3749", 0), ("3750", 2)):
            with self.subTest(livre):
                antes = self.tmp / "whisper.log.refeito"
                antes.unlink(missing_ok=True)
                self.pasta(self.rodar(self.audio, saida=self.tmp / f"saida{livre}",
                                      FAKE_SEGMENTOS=principal, TRANSCREVER_MEM_MEDIUM_MB=livre))
                log = antes.read_text().splitlines() if antes.exists() else []
                self.assertEqual(len(log), chamadas)

    def test_outra_transcricao_rodando_sai_ocupado(self):
        trava = self.tmp / "trava"
        dono = subprocess.Popen(
            [sys.executable, "-c",
             "import fcntl,sys,time; f=open(sys.argv[1],'w'); fcntl.flock(f, fcntl.LOCK_EX); "
             "print('ok', flush=True); time.sleep(60)", str(trava)],
            stdout=subprocess.PIPE, text=True)
        self.addCleanup(dono.stdout.close)
        sobra = self.temp / "transcrever-cookies-viva"
        sobra.mkdir(mode=0o700)
        try:
            self.assertEqual(dono.stdout.readline().strip(), "ok")
            self.erro(self.rodar("https://youtu.be/ok"), "OCUPADO")
            self.assertFalse(self.saida.exists())
            self.assertFalse((self.tmp / "yt.log").exists())
            self.assertTrue(sobra.exists())  # sem a trava, não apaga nada
        finally:
            dono.kill()
            dono.wait()
        self.pasta(self.rodar(self.audio))


class Carga(Base):
    def test_no_maximo_4_linhas_no_total(self):
        spec = importlib.util.spec_from_file_location("transcrever", SCRIPT)
        t = importlib.util.module_from_spec(spec)
        with mock.patch.dict(os.environ, {"TRANSCREVER_MEM_MB": "64000"}):
            spec.loader.exec_module(t)
            for nucleos in (None, 1, 2, 3, 4, 8, 64):
                for modelo in t.CUSTO_MB:
                    for pedido in (None, 1, 2, 3, 5, 99):
                        with self.subTest(nucleos=nucleos, modelo=modelo, pedido=pedido), \
                                mock.patch.object(t.os, "cpu_count", return_value=nucleos):
                            n, threads = t.planejar_processos(modelo, pedido)
                            self.assertGreaterEqual(min(n, threads), 1)
                            self.assertLessEqual(n * threads, min(4, nucleos or 1))
                            self.assertLessEqual(n, pedido or 4)
            with mock.patch.object(t.os, "cpu_count", return_value=8):
                self.assertEqual(t.planejar_processos("small", None), (2, 2))

    def test_prioridade_baixa_no_script_e_nos_filhos(self):
        ffmpeg = self.tmp / "bin" / "ffmpeg"
        ffmpeg.parent.mkdir()
        ffmpeg.write_text(f"#!{sys.executable}\nimport os, sys\n"
                          "open(os.environ['FAKE_LOG'] + '.ffmpeg', 'a').write(f'{os.nice(0)}\\n')\n"
                          f"os.execv({shutil.which('ffmpeg')!r}, sys.argv)\n")
        ffmpeg.chmod(0o755)
        yt = self.tmp / "yt-dlp"
        yt.write_text(yt.read_text().replace(
            "url = a[-1]\n",
            "url = a[-1]\nopen(os.environ['FAKE_YT_LOG'] + '.nice', 'a').write(f'{os.nice(0)}\\n')\n"))
        base = os.nice(0)
        for extra in (0, max(0, 15 - base)):  # normal e já acima de 10: não aumenta
            with self.subTest(extra=extra):
                for log in self.tmp.glob("*.log.*"):
                    log.unlink()
                r = subprocess.run(
                    [sys.executable, str(SCRIPT), "--saida", str(self.tmp / f"s{extra}"),
                     "--", "https://youtu.be/ok"],
                    env={**self.env, "PATH": f"{ffmpeg.parent}{os.pathsep}{os.environ['PATH']}"},
                    preexec_fn=lambda: os.nice(extra), capture_output=True, text=True, timeout=120)
                self.pasta(r)
                esperado = max(10, base + extra)
                for nome in ("yt.log.nice", "whisper.log.ffmpeg"):
                    vistos = (self.tmp / nome).read_text().split()
                    self.assertEqual(set(vistos), {str(esperado)}, nome)
                carga = json.loads((self.tmp / "whisper.log.carga").read_text().splitlines()[0])
                self.assertEqual(carga["nice"], esperado)
                self.assertEqual(carga["blas"], "1")
                self.assertLessEqual(carga["threads"], 4)


class Retomada(Base):
    def test_parte_pronta_nao_roda_de_novo(self):
        longo = self.tmp / "longo.wav"
        wav(longo, 40)
        args = ("--parte-segundos", "10", "--processos", "1")
        r = self.rodar(longo, *args, FAKE_MODO="explode-na-2")
        self.erro(r, "SEM_MEMORIA")
        antes = len(self.chamadas())
        self.assertEqual(antes, 2)
        p = self.pasta(self.rodar(longo, *args))
        partes = len(list(p.rglob("p[0-9][0-9][0-9].json")))
        self.assertGreaterEqual(partes, 3)
        self.assertEqual(len(self.chamadas()) - antes, partes - 1)
        inicios = [s["s"] for s in self.lido(p, "transcricao.json")["segmentos"]]
        self.assertEqual(inicios, sorted(inicios))
        self.assertGreater(inicios[-1], 20, "tempo da parte é somado")
        n = len(self.chamadas())
        self.pasta(self.rodar(longo, *args))
        self.assertEqual(len(self.chamadas()), n)

    def test_outro_termo_nao_reaproveita(self):
        self.pasta(self.rodar(self.audio))
        self.pasta(self.rodar(self.audio, "--termos", "Replit"))
        self.assertEqual(len(self.chamadas()), 2)


class Erros(Base):
    def test_erros_do_youtube(self):
        for trecho, codigo in (("privado", "INDISPONIVEL"), ("removido", "INDISPONIVEL"),
                               ("invalido", "LINK_INVALIDO"), ("limite", "BLOQUEADO"),
                               ("proibido", "BLOQUEADO")):
            with self.subTest(trecho):
                self.erro(self.rodar(f"https://youtu.be/{trecho}"), codigo)

    def test_frases_reais_de_video_indisponivel(self):
        for frase in INDISPONIVEIS:
            with self.subTest(frase):
                self.erro(self.rodar("https://youtu.be/ok", FAKE_ERRO=prefixo(frase)), "INDISPONIVEL")

    def test_bloqueio_nao_e_video_indisponivel(self):
        for frase in BLOQUEIOS:
            with self.subTest(frase):
                self.erro(self.rodar("https://youtu.be/ok", FAKE_ERRO=prefixo(frase)), "BLOQUEADO")

    def test_outro_erro_continua_falha_de_download(self):
        for frase in ("Requested format is not available. Use --list-formats",
                      "Unable to download webpage: HTTP Error 503: Service Unavailable"):
            with self.subTest(frase):
                self.erro(self.rodar("https://youtu.be/ok", FAKE_ERRO=prefixo(frase)), "FALHA_DOWNLOAD")

    def test_link_que_nao_e_http(self):
        self.erro(self.rodar("ftp://exemplo/x"), "LINK_INVALIDO")

    def test_arquivo_que_nao_existe_ou_nao_tem_audio(self):
        self.erro(self.rodar(self.tmp / "nada.mp4"), "ARQUIVO_INVALIDO")
        lixo = self.tmp / "lixo.mp4"
        lixo.write_text("isto não é vídeo")
        self.erro(self.rodar(lixo), "ARQUIVO_INVALIDO")

    def test_sem_fala(self):
        self.erro(self.rodar(self.audio, FAKE_MODO="vazio"), "SEM_FALA")
        ruido = [{"s": 0, "e": 4, "t": "you", "lp": -1.5, "nsp": 0.9, "cr": 1.0}]
        self.erro(self.rodar(self.audio, "--termos", "x", FAKE_SEGMENTOS=json.dumps(ruido)), "SEM_FALA")

    def test_sem_memoria_e_sem_disco(self):
        self.erro(self.rodar(self.audio, TRANSCREVER_MEM_MB="500"), "SEM_MEMORIA")
        self.erro(self.rodar(self.audio, TRANSCREVER_DISCO_MB="10"), "SEM_DISCO")
        self.erro(self.rodar("https://youtu.be/ok", TRANSCREVER_DISCO_MB="10"), "SEM_DISCO")
        self.assertEqual(self.chamadas(), [])

    def test_teto_de_2_gb(self):
        self.erro(self.rodar(self.audio, "--modelo", "large-v3"), "SEM_MEMORIA")
        p = self.pasta(self.rodar(self.audio, "--processos", "8"))
        self.assertLessEqual(self.lido(p, "meta.json")["processos"], 2)
        q = self.pasta(self.rodar(self.audio, "--modelo", "medium", "--processos", "4"))
        self.assertEqual(self.lido(q, "meta.json")["processos"], 1)

    def test_saida_dentro_de_repositorio(self):
        repo = self.tmp / "repo"
        (repo / ".git").mkdir(parents=True)
        r = self.rodar(self.audio, saida=repo / "sub")
        self.erro(r, "DENTRO_DO_REPO")
        self.assertFalse((repo / "sub").exists())


SEGREDO = "exemploSEGREDO123"


class Cookies(Base):
    def setUp(self):
        Base.setUp(self)
        self.cookies = self.tmp / "cookies.txt"
        self.cookies.write_text(f"# Netscape HTTP Cookie File\n{SEGREDO}\n")
        self.cookies.chmod(0o600)
        self.bytes = self.cookies.read_bytes()

    def intacto(self):
        self.assertEqual(self.cookies.read_bytes(), self.bytes)
        self.assertEqual(self.cookies.stat().st_mode & 0o777, 0o600)
        self.assertEqual(list(self.temp.glob("transcrever-*")), [], "a pasta da cópia sobrou")

    def copias(self):
        log = self.tmp / "yt.log.copia"
        return [json.loads(x) for x in log.read_text().splitlines()] if log.exists() else []

    def com(self, alvo="https://youtu.be/ok", cookies=None, **env):
        r = self.rodar(alvo, "--cookies", str(self.cookies if cookies is None else cookies), **env)
        self.assertNotIn(SEGREDO, r.stdout + r.stderr)
        for arq in self.saida.rglob("*"):
            if arq.is_file():
                dado = arq.read_bytes()
                self.assertNotIn(SEGREDO.encode(), dado, arq)
                self.assertNotIn(str(self.cookies).encode(), dado, arq)
        if cookies is None:
            self.intacto()
        return r

    def yt(self):
        log = self.tmp / "yt.log"
        return [json.loads(x) for x in log.read_text().splitlines()] if log.exists() else []

    def test_todas_as_chamadas_do_ytdlp_recebem_a_copia_e_o_ffmpeg_nao(self):
        (self.tmp / "bin").mkdir()
        ffmpeg = self.tmp / "bin" / "ffmpeg"
        ffmpeg.write_text(f'#!/bin/sh\necho "$@" >> "{self.tmp}/ffmpeg.log"\n'
                          f'exec "{shutil.which("ffmpeg")}" "$@"\n')
        ffmpeg.chmod(0o755)
        r = self.rodar("https://youtu.be/ok", "--cookies", str(self.cookies),
                       PATH=f"{ffmpeg.parent}{os.pathsep}{os.environ['PATH']}")
        self.pasta(r)
        self.assertEqual(len(self.yt()), 3, "metadados, áudio e legenda")
        usados = {a[a.index("--cookies") + 1] for a in self.yt()}
        self.assertEqual(len(usados), 1)
        copia = Path(usados.pop())
        self.assertEqual(copia.parent.parent, self.temp.resolve())
        self.assertFalse(copia.parent.exists())
        # cada chamada regrava a cópia; a primeira recebe os bytes do original
        self.assertEqual([v[:2] for v in self.copias()], [[0o600, 0o700]] * 3)
        self.assertEqual(bytes.fromhex(self.copias()[0][2]), self.bytes)
        self.intacto()
        for a in self.yt():
            self.assertNotIn(str(self.cookies), a)
            self.assertLess(a.index("--cookies"), a.index("--"))
        self.assertNotIn("cookies", (self.tmp / "ffmpeg.log").read_text())
        for arq in self.saida.rglob("*.json"):
            self.assertNotIn(str(self.cookies), arq.read_text())
            self.assertNotIn(str(copia), arq.read_text())

    def test_copia_apagada_na_falha_e_original_intacto(self):
        for env, codigo in (({"FAKE_ERRO": prefixo("Please sign in.")}, "LOGIN"),
                            ({"FAKE_DURACAO": "x"}, "FALHA_INTERNA"),
                            ({"TRANSCREVER_YTDLP": str(self.tmp / "nada")}, "FALTA_FERRAMENTA")):
            with self.subTest(codigo):
                self.erro(self.com(**env), codigo)
        self.assertEqual([v[:2] for v in self.copias()], [[0o600, 0o700]] * 2)

    def test_sigterm_apaga_a_copia(self):
        marca = self.tmp / "dormindo"
        p = subprocess.Popen(
            [sys.executable, str(SCRIPT), "--saida", str(self.saida), "--cookies",
             str(self.cookies), "--", "https://youtu.be/ok"],
            env={**self.env, "FAKE_DORME": str(marca)},
            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        self.addCleanup(p.kill)
        limite = time.monotonic() + 30
        while not marca.exists() and time.monotonic() < limite:
            time.sleep(0.05)
        self.assertTrue(marca.exists())
        p.send_signal(signal.SIGTERM)
        self.assertEqual(p.wait(timeout=30), 128 + signal.SIGTERM)
        self.intacto()

    def sobra(self, nome="transcrever-cookies-velha", conteudo="cookies.txt", modo=0o700):
        pasta = self.temp / nome
        pasta.mkdir()
        (pasta / conteudo).write_text("x")
        pasta.chmod(modo)
        return pasta

    def test_sobra_de_rodada_morta_e_apagada(self):
        marca = self.tmp / "dormindo"
        p = subprocess.Popen(
            [sys.executable, str(SCRIPT), "--saida", str(self.saida), "--cookies",
             str(self.cookies), "--", "https://youtu.be/ok"],
            env={**self.env, "FAKE_DORME": str(marca)}, start_new_session=True,
            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        limite = time.monotonic() + 30
        while not marca.exists() and time.monotonic() < limite:
            time.sleep(0.05)
        os.killpg(p.pid, signal.SIGKILL)
        p.wait(timeout=30)
        self.assertEqual(len(list(self.temp.glob("transcrever-cookies-*/cookies.txt"))), 1)
        self.pasta(self.rodar(self.audio))  # arquivo local, sem --cookies
        self.intacto()

    def test_o_que_nao_e_sobra_fica(self):
        alvo = self.sobra("alvo")
        link = self.temp / "transcrever-cookies-link"
        link.symlink_to(alvo)
        arquivo = self.temp / "transcrever-cookies-arquivo"
        arquivo.write_text("x")
        ficam = [alvo / "cookies.txt", link, arquivo,
                 self.sobra("transcrever-cookies-outro", conteudo="nota.txt"),
                 self.sobra("transcrever-cookies-aberta", modo=0o755),
                 self.sobra("transcrever-outra-ferramenta")]
        apagada = self.sobra()
        self.pasta(self.rodar(self.audio))
        self.assertFalse(apagada.exists())
        self.assertEqual([p for p in ficam if not p.exists()], [])
        self.assertTrue(link.is_symlink())

    def test_pasta_de_outro_dono_fica(self):
        spec = importlib.util.spec_from_file_location("transcrever", SCRIPT)
        t = importlib.util.module_from_spec(spec)
        with mock.patch.dict(os.environ):
            spec.loader.exec_module(t)
        pasta = self.sobra()
        with mock.patch.object(tempfile, "tempdir", str(self.temp)):
            with mock.patch.object(t.os, "geteuid", return_value=os.geteuid() + 1):
                t.apagar_sobras()
            self.assertTrue(pasta.exists())
            t.apagar_sobras()
        self.assertFalse(pasta.exists())

    def test_pasta_temporaria_em_repositorio_e_recusada(self):
        (self.temp / ".git").mkdir()
        r = self.com()
        self.erro(r, "LOGIN")
        self.assertIn("repositório git", r.stderr)
        self.assertEqual(self.yt(), [])

    def test_arquivo_sem_permissao_de_leitura(self):
        self.cookies.chmod(0o000)
        r = self.rodar("https://youtu.be/ok", "--cookies", str(self.cookies))
        if os.geteuid() == 0:
            self.skipTest("root lê qualquer arquivo")
        self.erro(r, "LOGIN")
        self.assertIn("não pode ser lido", r.stderr)
        self.assertEqual(self.yt(), [])
        self.assertEqual(list(self.temp.glob("transcrever-*")), [])

    def test_caminho_da_copia_e_do_original_somem_do_erro(self):
        r = self.com(FAKE_ERRO=prefixo(f"falhou <copia> {self.cookies} agora"))
        self.erro(r, "FALHA_DOWNLOAD")
        self.assertIn("falhou agora", r.stderr)
        self.assertNotIn("temp com", r.stderr)
        self.assertNotIn(str(self.tmp), r.stderr)

    def test_sem_a_opcao_nada_muda(self):
        self.pasta(self.rodar("https://youtu.be/ok"))
        for a in self.yt():
            self.assertNotIn("--cookies", a)

    def test_arquivo_recusado_antes_do_ytdlp(self):
        aberto = self.tmp / "aberto.txt"
        aberto.write_text(SEGREDO)
        aberto.chmod(0o640)
        link = self.tmp / "link.txt"
        link.symlink_to(self.cookies)
        repo = self.tmp / "repo"
        (repo / ".git").mkdir(parents=True)
        (repo / "sub").mkdir()
        no_repo = repo / "sub" / "c.txt"
        no_repo.write_text(SEGREDO)
        no_repo.chmod(0o600)
        atalho = self.tmp / "atalho"
        atalho.symlink_to(repo / "sub")
        casos = ((self.tmp / "nada.txt", "não existe"), ("", "não existe"),
                 (self.tmp / "fake", "arquivo comum"), (link, "link simbólico"),
                 (aberto, "chmod 600"), (no_repo, "repositório git"),
                 (atalho / "c.txt", "repositório git"))
        for caminho, frase in casos:
            with self.subTest(frase, caminho=str(caminho)):
                r = self.com(cookies=caminho)
                self.erro(r, "LOGIN")
                self.assertIn(frase, r.stderr)
                if caminho:
                    self.assertNotIn(str(caminho), r.stderr)
                self.assertEqual(self.yt(), [])

    def test_login_recusado(self):
        frases = (
            prefixo("Private video. Sign in if you've been granted access"),
            prefixo("Private video"),
            prefixo("This video is private"),
            prefixo("Please sign in."),
            "WARNING: [youtube] The provided YouTube account cookies are no longer valid.\n"
            + prefixo("Video unavailable"),
            f"ERROR: invalid Netscape format cookies file: '{SEGREDO}'",
            f"http.cookiejar.LoadError: '{SEGREDO}' does not look like a Netscape format cookies file",
            f"yt_dlp.cookies.CookieLoadError: failed to load cookies {SEGREDO}",
        )
        for frase in frases:
            with self.subTest(frase):
                r = self.com(FAKE_ERRO=f"{frase} {SEGREDO}")
                self.erro(r, "LOGIN")
                self.assertIn("login vencido ou recusado", r.stderr)

    def test_bloqueio_continua_bloqueado(self):
        for frase in (*BLOQUEIOS, "HTTP Error 429: Too Many Requests", "HTTP Error 403: Forbidden"):
            with self.subTest(frase):
                self.erro(self.com(FAKE_ERRO=prefixo(f"{frase} {SEGREDO}")), "BLOQUEADO")

    def test_nenhum_erro_repete_o_que_o_ytdlp_disse(self):
        for env, codigo in (({"FAKE_ERRO": prefixo(f"HTTP Error 503 {SEGREDO}")}, "FALHA_DOWNLOAD"),
                            ({"FAKE_ERRO": SEGREDO}, "FALHA_DOWNLOAD"),
                            ({"FAKE_STDOUT": SEGREDO}, "FALHA_DOWNLOAD"),
                            ({"FAKE_ERRO": prefixo(f"Video unavailable {SEGREDO}")}, "INDISPONIVEL"),
                            ({"FAKE_DURACAO": SEGREDO}, "FALHA_INTERNA")):
            with self.subTest(env):
                r = self.com(**env)
                self.erro(r, codigo)
                if codigo == "FALHA_INTERNA":
                    self.assertEqual(r.stderr.strip(), "ERRO=FALHA_INTERNA TypeError")

    def test_mensagem_util_passa(self):
        frase = "ERROR: [youtube] abc: Requested format is not available"
        r = self.com(FAKE_ERRO=f"WARNING: antes\nERROR: outra\n{frase}")
        self.erro(r, "FALHA_DOWNLOAD")
        self.assertEqual(r.stderr.strip(), f"ERRO=FALHA_DOWNLOAD {frase}")

    def test_url_email_token_e_caminho_somem(self):
        lixo = ("https://x.test/v?a=1", "www.x.test", "fulano@x.test", "/home/fulano/a.txt",
                "C:\\Users\\fulano", "AbCdEfGhIjKlMnOpQrSt", "'1234567890123456'", f"({SEGREDO})",
                str(self.cookies))
        for item in lixo:
            with self.subTest(item):
                # "=" derruba a linha inteira; os demais somem e o resto passa
                r = self.com(FAKE_ERRO=prefixo(f"Unable to download {item} webpage"))
                self.erro(r, "FALHA_DOWNLOAD")
                self.assertNotIn(item.strip("'()"), r.stderr)
                if "=" not in item:
                    self.assertIn("Unable to download webpage", r.stderr)

    def test_corta_em_200(self):
        r = self.com(FAKE_ERRO="ERROR: " + "falhou " * 100)
        self.assertEqual(len(r.stderr.strip().removeprefix("ERRO=FALHA_DOWNLOAD ")), 200)

    def test_linha_suspeita_ou_sem_error_cai_na_fixa(self):
        casos = (f".youtube.com\tTRUE\t/\tTRUE\t0\tSID\t{SEGREDO}",
                 f"ERROR: .youtube.com\tTRUE\t{SEGREDO}",
                 f"ERROR: bad line SID={SEGREDO}",
                 f"ERROR: {SEGREDO}",
                 f"WARNING: falhou {SEGREDO}",
                 "Traceback: falhou")
        for frase in casos:
            with self.subTest(frase):
                r = self.com(FAKE_ERRO=frase)
                self.erro(r, "FALHA_DOWNLOAD")
                self.assertIn("detalhe omitido por causa dos cookies", r.stderr)

    def test_erro_na_legenda_nao_vaza(self):
        p = self.pasta(self.com(FAKE_ERRO_LEGENDA=f"ERROR: {SEGREDO}"))
        self.assertEqual(self.lido(p, "meta.json")["legenda"], "erro")


if __name__ == "__main__":
    unittest.main()
