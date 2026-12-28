#!/usr/bin/env python3
"""Vagas da máquina: `vaga.py --sem-vaga <marca> -- <cmd...>` roda o comando quando houver vaga.

No máximo VAGAS rodadas pesadas na máquina, VAGAS_PROJETO por projeto (worktrees do mesmo repositório são um só),
e nenhuma nova com menos de MEM_MIN_GB disponíveis. A trava é flock: só este processo a segura e o Linux a solta se ele
morrer. Sem vaga depois de ESPERA_S, cria <marca> e sai 69. Este é o único lugar dos números e das variáveis.

`--trava <arquivo>` (antes do `--`) pega também o flock desse arquivo, tudo ou nada: quem espera a trava de fora
não segura vaga, e a trava fica presa enquanto o comando roda.

Fila (`fila-*` em FABRICA_VAGAS_DIR): quem passa da trava de fora e espera vaga entra por ordem de chegada, e só pega
vaga se ninguém à frente pode entrar agora. Quem morre sai da fila sozinho (o flock é solto)."""
import datetime, fcntl, hashlib, json, os, signal, subprocess, sys, time
from pathlib import Path

import agora  # F62: o passo de agora de quem espera e roda (ver agora.py): fila, etapa do cabeçalho e o fim

VAGAS = 8         # FABRICA_VAGAS
VAGAS_PROJETO = 8  # FABRICA_VAGAS_PROJETO: inteiro de 1 a FABRICA_VAGAS; valor ruim vale 1
MEM_MIN_GB = 4    # FABRICA_MEM_MIN_GB (MemAvailable lido de FABRICA_MEMINFO, padrão /proc/meminfo)
ESPERA_S = 2700   # FABRICA_VAGA_ESPERA_S
SEM_VAGA = 69     # as travas ficam em FABRICA_VAGAS_DIR (padrão ~/.cache/factory-vagas)
MARCA = "FABRICA_VAGA"  # pid do dono da vaga: quem descende dele herda


def numero(nome, padrao):
    return float(os.environ.get(nome) or padrao)


def vagas_por_projeto(total):
    try:
        n = int(os.environ.get("FABRICA_VAGAS_PROJETO") or VAGAS_PROJETO)
    except ValueError:
        n = 1  # valor ruim vale 1, não o padrão (que hoje é 8)
    return max(1, min(n, total))


def descende_de(pid):
    atual = os.getppid()
    while atual > 1:
        if atual == pid:
            return True
        try:
            atual = int(Path(f"/proc/{atual}/stat").read_text().rsplit(")", 1)[1].split()[1])
        except (OSError, ValueError, IndexError):
            return False
    return False


def herdada():
    marca = os.environ.get(MARCA, "")
    return marca.isdigit() and descende_de(int(marca))


def pouca_memoria():
    try:
        texto = Path(os.environ.get("FABRICA_MEMINFO") or "/proc/meminfo").read_text()
        livre_kb = next(int(l.split()[1]) for l in texto.splitlines() if l.startswith("MemAvailable:"))
    except (OSError, ValueError, IndexError, StopIteration):
        return False  # sem a leitura, as vagas continuam valendo
    return livre_kb < numero("FABRICA_MEM_MIN_GB", MEM_MIN_GB) * 1048576


def travar(arq):
    """O arquivo travado, ou None se outro processo tem a trava."""
    f = arq.open("a+")  # o Python abre sem herança: o comando não recebe o descritor
    try:
        fcntl.flock(f, fcntl.LOCK_EX | fcntl.LOCK_NB)
    except BlockingIOError:
        f.close()
        return None
    return f


def quem(arq):
    try:
        return json.loads(arq.read_text())["pasta"]
    except (OSError, ValueError, KeyError, TypeError):
        return "?"


def quem_roda(arqs):
    """As pastas de quem segura, agora, alguma dessas travas."""
    pastas = []
    for arq in sorted(arqs):
        livre = travar(arq)
        if livre:
            livre.close()
        else:
            pastas.append(quem(arq))
    return pastas


def livre(arq):
    """Se ninguém segura a trava deste arquivo agora (e não fica com ela)."""
    f = travar(arq)
    if f:
        f.close()
    return f is not None


def pastas_do_projeto(travas, projeto):
    sha = hashlib.sha1(projeto.encode()).hexdigest()[:16]
    return quem_roda(travas.glob(f"projeto-{sha}*"))


def fila(travas):
    """[(arquivo, dados)] de quem espera vaga, por ordem de chegada. Quem morreu (flock solto) sai da fila aqui.
    Só com a trava da fila: quem entra cria o arquivo e o trava antes de a trava da fila ser solta."""
    vivos = []
    for arq in sorted(travas.glob("fila-*-*")):
        if livre(arq):  # ninguém segura: o processo morreu na fila
            arq.unlink(missing_ok=True)
        else:
            vivos.append((arq, json.loads(arq.read_text())))
    return vivos


def pode_agora(dados, travas):
    """Se a rodada da fila entraria agora, sem pegar nada: trava de fora livre, memória, lugar no projeto e na máquina."""
    if dados["trava"] and not livre(Path(dados["trava"])):
        return False
    if pouca_memoria() or len(pastas_do_projeto(travas, dados["projeto"])) >= dados["limite"]:
        return False
    return any(livre(travas / f"maquina-{n}") for n in range(1, dados["total"] + 1))


def entrar(travas, projeto, raiz, trava):
    """Põe quem chega no fim da fila: arquivo com o nome da chegada, travado enquanto a rodada espera."""
    total = int(numero("FABRICA_VAGAS", VAGAS))
    dados = {"projeto": projeto, "raiz": raiz, "trava": str(trava) if trava else None,
             "limite": vagas_por_projeto(total), "total": total,
             "desde": datetime.datetime.now().astimezone().isoformat()}
    arq = travas / f"fila-{time.monotonic_ns():020d}-{os.getpid()}"
    f = arq.open("w")
    fcntl.flock(f, fcntl.LOCK_EX)
    f.write(json.dumps(dados))
    f.flush()
    return arq, f


def sair(minha):
    arq, f = minha
    arq.unlink(missing_ok=True)
    f.close()


def posto(membros, minha):
    """(lugar, de quantos, segundos que o primeiro espera) de quem está na fila; None fora dela."""
    if minha is None:
        return None
    desde = datetime.datetime.fromisoformat(membros[0][1]["desde"])
    lugar = [arq for arq, _ in membros].index(minha[0]) + 1
    return lugar, len(membros), (datetime.datetime.now().astimezone() - desde).total_seconds()


def tentar(travas, projeto, raiz, trava=None, so_trava=False, minha=None):
    """(travas pegas, None, None), ou ([], (motivo, pastas, daqui, posto), minha). Pega tudo ou nada: a trava de fora
    vem primeiro e, sem vaga, é solta, para quem espera não segurar nada. Quem passa da trava de fora entra na fila
    (minha); só pega vaga se nenhuma rodada da frente pode entrar agora. so_trava: rodada herdada, a vaga já é de quem
    a abriu, não espera a fila. pastas None: trava de fora ocupada, ou frente na fila (sem lista de rodando)."""
    externa = []
    if trava is not None:
        f = travar(trava)
        if f is None:
            return [], (f"trava {trava} ocupada", None, False, posto(fila(travas), minha)), minha
        externa.append(f)
    if so_trava:
        return externa, None, minha
    if minha is None:
        minha = entrar(travas, projeto, raiz, trava)
    membros = fila(travas)
    k = [arq for arq, _ in membros].index(minha[0])
    if any(pode_agora(dados, travas) for _, dados in membros[:k]):
        porque = ("a frente na fila", None, raiz in pastas_do_projeto(travas, projeto))
    else:
        pegas, porque = vagas(travas, projeto, raiz)
        if pegas:
            sair(minha)
            return externa + pegas, None, None
    for f in externa:
        f.close()
    motivo, pastas, daqui = porque
    return [], (motivo, pastas, daqui, posto(membros, minha)), minha


def vagas(travas, projeto, raiz):
    """(travas pegas, None) ou ([], (motivo, pastas de quem roda, se raiz roda o projeto)). Pega as duas ou nenhuma."""
    if pouca_memoria():
        pastas = quem_roda(travas.glob("projeto-*"))
        return [], ("memória", pastas, raiz in pastas)
    sha = hashlib.sha1(projeto.encode()).hexdigest()[:16]
    total = int(numero("FABRICA_VAGAS", VAGAS))
    limite = vagas_por_projeto(total)
    # o 1º lugar não tem sufixo: laço com a cópia antiga deste script só conhece esse nome
    lugares = [travas / f"projeto-{sha}{f'-{n}' if n > 1 else ''}" for n in range(1, limite + 1)]
    with open(travas / f"vez-{sha}", "a") as vez:  # contar e pegar sem outra rodada do projeto no meio
        fcntl.flock(vez, fcntl.LOCK_EX)
        do_projeto = quem_roda(travas.glob(f"projeto-{sha}*"))  # todos: outra rodada pode ter usado número maior
        daqui = raiz in do_projeto
        p = next(filter(None, map(travar, lugares)), None) if len(do_projeto) < limite else None
        if p is None:
            quantas = f"{len(do_projeto)} rodadas" if len(do_projeto) > 1 else "uma rodada"
            return [], (f"o projeto já tem {quantas}", do_projeto, daqui)
        arquivos = [travas / f"maquina-{n}" for n in range(1, total + 1)]
        for arq in arquivos:
            m = travar(arq)
            if m:
                for f in (p, m):
                    f.truncate(0)
                    f.write(json.dumps({"pid": os.getpid(), "pasta": raiz}))
                    f.flush()
                return [p, m], None
        p.close()
    return [], (f"{total} de {total} rodando", [quem(a) for a in arquivos], daqui)


def fechar_espera(e, espera, fim):
    """Soma a espera que ia de espera['desde'] até fim no acumulado da folha e tira a marca."""
    inicio = datetime.datetime.fromisoformat(espera["desde"])
    e["espera_vaga_s"] = e.get("espera_vaga_s", 0) + (fim - inicio).total_seconds()
    e["espera_fim"] = fim.isoformat()
    del e["esperando"]


def anotar_folhas(folhas, raiz, desde):
    """Marca (desde) ou encerra (None) a espera nas folhas abertas deste worktree, sob a trava do folha.py.
    `visto` é a última vez que quem espera estava na fila: se ele morrer sem o finally (SIGKILL), a espera vai até ali."""
    if not folhas.is_dir():
        return
    with open(folhas / "trava", "w") as trava:
        fcntl.flock(trava, fcntl.LOCK_EX)
        for arq in folhas.glob("*.json"):
            try:
                e = json.loads(arq.read_text())
            except (OSError, ValueError):
                continue  # some no meio da leitura: folha que terminou
            if not isinstance(e, dict) or e.get("raiz") != raiz:
                continue
            espera = e.get("esperando")
            if desde:
                viva = espera and Path(f"/proc/{espera['pid']}").exists()
                if viva:
                    if espera["pid"] != os.getpid():
                        continue  # já marcada por outro processo; duas esperas juntas não somam duas vezes
                    if (desde - datetime.datetime.fromisoformat(espera["visto"])).total_seconds() < 1:
                        continue  # gravação a cada 1 s, não a cada volta da fila
                    espera["visto"] = desde.isoformat()
                else:
                    if espera:  # quem morreu na fila: a espera dele entra no acumulado antes da nova
                        fechar_espera(e, espera, datetime.datetime.fromisoformat(espera.get("visto", espera["desde"])))
                    e["esperando"] = {"desde": desde.isoformat(), "pid": os.getpid(), "visto": desde.isoformat()}
            elif espera and espera["pid"] == os.getpid():
                fechar_espera(e, espera, datetime.datetime.now().astimezone())
            else:
                continue
            novo = arq.with_suffix(".tmp")  # troca atômica: o folha.py lê o estado sem a trava
            novo.write_text(json.dumps(e))
            os.replace(novo, arq)


def esperar(marca, recebido, trava=None, so_trava=False, passo=None):
    """As travas, ou um código de saída (sem vaga, ou sinal durante a espera)."""
    raiz, comum = subprocess.run(["git", "rev-parse", "--show-toplevel", "--git-common-dir"],
                                 check=True, text=True, capture_output=True).stdout.splitlines()
    comum = Path(raiz, comum).resolve()
    travas = Path(os.environ.get("FABRICA_VAGAS_DIR") or Path.home() / ".cache/factory-vagas")
    travas.mkdir(parents=True, exist_ok=True)
    desde, comeco, dito = datetime.datetime.now().astimezone(), time.monotonic(), None
    limite = numero("FABRICA_VAGA_ESPERA_S", ESPERA_S)
    minha = None  # (arquivo, travado) na fila de quem espera vaga
    try:
        while not recebido:
            with (travas / "fila-trava").open("a") as g:  # uma rodada por vez mexe na fila
                fcntl.flock(g, fcntl.LOCK_EX)
                pegas, porque, minha = tentar(travas, str(comum), raiz, trava, so_trava, minha)
            if pegas:
                return pegas
            motivo, pastas, daqui, lugar = porque
            if passo and lugar:  # na fila: o passo 'fila' com quantos estão à frente (na_frente)
                passo.fila(lugar[0] - 1)
            if (motivo, lugar and lugar[:2]) != dito:
                rodando = f"; rodando: {', '.join(pastas) or 'ninguém'}" if pastas is not None else ""
                na_fila = f"; lugar {lugar[0]} de {lugar[1]}; o 1º espera há {lugar[2]:.0f} s" if lugar else ""
                print(f"ESPERANDO VAGA: {motivo}{rodando}{na_fila}", flush=True)
                dito = (motivo, lugar and lugar[:2])
            if time.monotonic() - comeco >= limite:
                marca.touch()
                print(f"SEM_VAGA: {limite:.0f} s sem vaga ({motivo}). O comando não rodou: repita o mesmo comando",
                      flush=True)
                return SEM_VAGA
            # com este worktree rodando, a folha está trabalhando: não é espera para o teto (None encerra a marca)
            anotar_folhas(comum / "folha", raiz, None if daqui else desde)
            desde = datetime.datetime.now().astimezone()
            time.sleep(0.2)
        return 128 + recebido[-1]
    finally:
        if minha:  # saiu sem vaga, por sinal ou pelo prazo: sai da fila
            with (travas / "fila-trava").open("a") as g:
                fcntl.flock(g, fcntl.LOCK_EX)
                sair(minha)
        anotar_folhas(comum / "folha", raiz, None)


def main(argv):
    uso = "uso: vaga.py --sem-vaga <marca> [--trava <arquivo>] -- <cmd...>"
    if len(argv) < 4 or argv[0] != "--sem-vaga":
        sys.exit(uso)
    marca, resto, trava = Path(argv[1]), argv[2:], None
    if resto[:1] == ["--trava"] and len(resto) > 2:
        trava, resto = Path(resto[1]), resto[2:]
    if resto[:1] != ["--"] or len(resto) < 2:
        sys.exit(uso)
    cmd = resto[1:]
    filho, recebido, travas, env = None, [], [], dict(os.environ)

    def repassar(sinal, _):  # a vaga só solta quando o comando termina de fato
        recebido.append(sinal)
        if filho:
            filho.send_signal(sinal)

    for sinal in (signal.SIGTERM, signal.SIGINT, signal.SIGHUP):
        signal.signal(sinal, repassar)
    herdeira = herdada()
    cab = None if herdeira else agora.cabecalho_do_ambiente()  # a rodada herdada não tem passo: quem a abriu tem
    passo = agora.Passo(cab) if cab else None
    try:
        if not herdeira or trava is not None:  # a herdada só espera a trava de fora, a vaga já é de quem a abriu
            travas = esperar(marca, recebido, trava, so_trava=herdeira, passo=passo)
            if isinstance(travas, int):
                return travas
        if passo:  # entrou na vaga: a etapa do cabeçalho, sem na_frente
            passo.muda(cab.get("etapa") or "escrevendo")
            env[agora.ARQUIVO] = str(passo.arq)
        if not herdeira:
            env[MARCA] = str(os.getpid())
        try:
            filho = subprocess.Popen(cmd, env=env)
        except OSError as e:
            print(f"{cmd[0]}: {e.strerror}", file=sys.stderr)
            return 127
        if recebido:
            filho.send_signal(recebido[-1])
        codigo = filho.wait()
        for f in travas:
            f.close()
        return codigo if codigo >= 0 else 128 - codigo
    finally:  # o registro some com o comando, com erro, com TERM ou com a espera; só não some se o processo morrer
        if passo:
            passo.fecha()


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
