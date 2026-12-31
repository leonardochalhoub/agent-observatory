#!/usr/bin/env python3
"""Passo de agora (F62): em que passo cada folha está e desde quando, um arquivo por processo.

  etapa <nome>   troca a etapa e o desde do registro de FABRICA_AGORA_ARQUIVO (o kernel do laço chama com
                 escrevendo e testando). Sai 0 sempre: falha vira AVISO no stderr, e o laço segue.

Dono do registro: o vaga.py, da fila ao fim do comando. Só quem recebe FABRICA_AGORA_CABECALHO (laço, aceite e
entrega) grava passo. Pasta: FABRICA_AGORA_DIR (padrão ~/.local/state/fabrica/agora). Registro de processo morto
(ou de pid reaproveitado) o painel ignora, e o próximo `folha.py fundo` apaga (varre)."""
import datetime, json, os, re, sys
from pathlib import Path

CABECALHO = "FABRICA_AGORA_CABECALHO"
ARQUIVO = "FABRICA_AGORA_ARQUIVO"
CAMPOS = ("folha", "titulo", "projeto", "pasta", "supervisor", "worker", "especialista")
CAMPOS_OPCIONAIS = ("tela", "tipo_folha")  # no registro só quando o cabeçalho os traz (o tipo da etapa, B-3)
ISO = "%Y-%m-%dT%H:%M:%SZ"


def aviso(msg):
    print(f"AVISO passo de agora: {msg}; o comando segue", file=sys.stderr, flush=True)


def pasta():
    return Path(os.environ.get("FABRICA_AGORA_DIR") or Path.home() / ".local/state/fabrica/agora")


def agora_iso():
    return datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def nascimento(pid=None):
    """Campo 22 de /proc/<pid>/stat (a hora de início do processo), ou None se não se lê."""
    try:
        return int(Path(f"/proc/{pid or os.getpid()}/stat").read_text().rsplit(")", 1)[1].split()[19])
    except (OSError, ValueError, IndexError):
        return None


def vivo(dados):
    """Se o registro ainda é do mesmo processo: mesmo pid e mesma hora de início (pid reaproveitado não conta)."""
    pid, nasceu = dados.get("pid"), dados.get("nasceu")
    return type(pid) is int and type(nasceu) is int and nascimento(pid) == nasceu


def apaga(arq):
    try:
        arq.unlink(missing_ok=True)
    except OSError as e:
        aviso(f"não consegui apagar {arq} ({e.strerror})")


def grava(arq, dados):
    """Troca atômica: arquivo novo com modo 600 e os.replace, para ninguém ler o registro pela metade.
    Falha vira AVISO e volta False; o trabalho segue."""
    novo = arq.with_name(arq.name + ".tmp")
    try:
        arq.parent.mkdir(parents=True, exist_ok=True)
        novo.unlink(missing_ok=True)
        fd = os.open(novo, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
        with os.fdopen(fd, "w") as f:
            f.write(json.dumps(dados))
        os.replace(novo, arq)
        return True
    except OSError as e:
        aviso(f"não gravei o passo em {arq} ({e.strerror or e})")
        apaga(novo)
        return False


def varre():
    """Apaga o registro de quem morreu ou de pid reaproveitado. O de processo vivo fica."""
    try:
        arqs = list(pasta().glob("*.json"))
    except OSError as e:
        aviso(f"não li a pasta {pasta()} ({e.strerror})")
        return
    for arq in arqs:
        try:
            dados = json.loads(arq.read_text())
        except (OSError, ValueError):
            dados = None
        if not (isinstance(dados, dict) and vivo(dados)):
            apaga(arq)


def historico():
    """etapas.jsonl: uma linha por etapa terminada, ao lado da pasta de agora (B-5)."""
    return pasta().with_name("etapas.jsonl")


def anota(linha):
    """Acrescenta uma linha em etapas.jsonl. Falha de gravação vira AVISO e volta False; o laço segue."""
    arq = historico()
    try:
        arq.parent.mkdir(parents=True, exist_ok=True)
        with arq.open("a", encoding="utf-8") as f:
            f.write(json.dumps(linha, ensure_ascii=False) + "\n")
        return True
    except OSError as e:
        aviso(f"não gravei a etapa em {arq} ({e.strerror or e})")
        return False


def tipo_de(dados):
    """O id do tipo (tipos/tipos.json) da etapa do registro: testes pela tela ou não, conferência, entrega, código da folha."""
    etapa = dados.get("etapa")
    if etapa == "testando":
        return "rodada-testes-tela" if dados.get("tela") else "rodada-testes-unidade"
    if etapa == "conferindo":
        return "conferencia"
    if etapa == "entregando":
        return "entrega"
    if etapa == "escrevendo":
        return dados.get("tipo_folha") or "escrevendo"
    return etapa


def acaba_etapa(dados):
    """Grava a etapa que acabou (`dados` é o registro como estava no arquivo). `fila` não entra; falha só avisa (B-5)."""
    if not isinstance(dados, dict) or dados.get("etapa") in (None, "fila"):
        return
    try:
        desde = datetime.datetime.strptime(dados.get("desde"), ISO).replace(tzinfo=datetime.timezone.utc)
    except (TypeError, ValueError):
        return
    agora = datetime.datetime.now(datetime.timezone.utc)
    anota({"tipo": tipo_de(dados), "etapa": dados["etapa"], "s": max(0, round((agora - desde).total_seconds())),
           "desde": dados["desde"], "fim": agora_iso(), "folha": dados.get("folha"), "projeto": dados.get("projeto")})


def le_registro(arq):
    """O registro de um arquivo de passo como dict; None se não há ou não se lê."""
    try:
        dados = json.loads(arq.read_text())
    except (OSError, ValueError):
        return None
    return dados if isinstance(dados, dict) else None


def e_de_tela(texto):
    """A folha mexe na tela: a spec roda `playwright test`, tem `tests/e2e/` ou `.e2e.ts` (tipo de etapa, B-4)."""
    return bool(re.search(r"playwright test|tests/e2e/|\.e2e\.ts", texto))


def tipo_da_folha(texto, campos):
    """O tipo da folha pela tabela (tipos.py). Tabela que falha dá None com AVISO: o cabeçalho sai mesmo assim."""
    try:
        import tipos
        return tipos.tipo_da_folha(texto, [{"papel": "worker", "especialista": campos["especialista"]}])
    except Exception as e:  # o passo não derruba o laço por causa da tabela
        aviso(f"tipo da folha não classificado ({type(e).__name__}: {e})")
        return None


def cabecalho_do_ambiente():
    """O FABRICA_AGORA_CABECALHO como dict, ou None sem ele. JSON ruim: AVISO e None (o passo não é gravado)."""
    bruto = os.environ.get(CABECALHO)
    if not bruto:
        return None
    try:
        dados = json.loads(bruto)
    except ValueError:
        dados = None
    if not isinstance(dados, dict):
        aviso(f"{CABECALHO} não é um mapa JSON")
        return None
    return dados


def passagem(passo, dados):
    """SPEC 442: o passo que começou vira a passagem da etapa (passagens.py). Falha só avisa; o laço segue."""
    try:
        import passagens  # tardio: passagens.py importa este módulo para a pasta do registro
        passagens.do_passo(passo, dados.get("supervisor"), dados.get("folha"))
    except Exception as e:
        aviso(f"passagem não gravada ({type(e).__name__}: {e})")


class Passo:
    """O registro de um processo que segura um passo: um <pid>.json, escrito pelo próprio processo e apagado ao sair."""

    def __init__(self, cabecalho):
        self.cab = cabecalho
        self.arq = pasta() / f"{os.getpid()}.json"
        self.nasceu = nascimento()
        self.dados = None

    def muda(self, etapa, na_frente=None):
        """Grava a etapa com o desde de agora (e na_frente, só na fila)."""
        self.dados = {"pid": os.getpid(), "nasceu": self.nasceu, "etapa": etapa, "desde": agora_iso(),
                      **{c: self.cab.get(c) for c in CAMPOS}, **{c: self.cab[c] for c in CAMPOS_OPCIONAIS if c in self.cab}}
        if na_frente is not None:
            self.dados["na_frente"] = na_frente
        grava(self.arq, self.dados)
        passagem(etapa, self.cab)

    def fila(self, na_frente):
        """Na fila: o desde é o da chegada; regrava só quando o número de gente à frente muda."""
        if self.dados is None:
            return self.muda("fila", na_frente)
        if self.dados.get("na_frente") != na_frente:
            self.dados["na_frente"] = na_frente
            grava(self.arq, self.dados)

    def fecha(self):
        acaba_etapa(le_registro(self.arq))  # relê o arquivo: a etapa que está nele é a que acabou (B-5)
        apaga(self.arq)


def campos_da_spec(texto):
    """titulo (frontmatter), worker e especialista (linha `Papel:`) de um Task-Spec. None sem a linha `Papel:`."""
    papel = re.search(r"^Papel:\s*worker\s+(.+?)\s*\|\s*(.+?)\.?\s*$", texto, re.M)
    if not papel:
        return None
    titulo = re.search(r"^titulo:\s*(.*?)\s*$", texto, re.M)
    return {"titulo": titulo.group(1).strip('"') if titulo else "", "worker": papel.group(1),
            "especialista": papel.group(2)}


def cabecalho(raiz, comum, spec, etapa, sessao):
    """O cabeçalho que a Factory monta para a folha do spec (relativo à raiz). None sem sessão do supervisor,
    sem spec legível ou sem a linha `Papel:`: folha assim não grava passo."""
    if not sessao:
        return None
    try:
        texto = Path(raiz, spec).read_text()
    except (OSError, ValueError):
        return None
    campos = campos_da_spec(texto)
    if not campos:
        return None
    folha = Path(spec).stem
    return {"folha": folha, "titulo": campos["titulo"], "projeto": Path(raiz).name,
            "pasta": str(Path(comum, "folha", re.sub(r"^T-\d{8}-", "", folha))),
            "supervisor": sessao, "worker": campos["worker"], "especialista": campos["especialista"], "etapa": etapa,
            "tela": e_de_tela(texto), "tipo_folha": tipo_da_folha(texto, campos)}


def sessao_do_supervisor(raiz):
    """A sessão do supervisor desta pasta no registro de nascimentos (a linha mais recente); None se não há."""
    reg = Path(os.environ.get("CVG_NASCIMENTOS") or Path.home() / ".local/state/fabrica/nascimentos.jsonl")
    try:
        linhas = reg.read_text(errors="replace").splitlines()
    except OSError:
        return None
    sessao = None
    for texto in linhas:
        try:
            linha = json.loads(texto)
        except ValueError:
            continue
        if (isinstance(linha, dict) and linha.get("papel") == "supervisor" and isinstance(linha.get("sessao"), str)
                and isinstance(linha.get("pasta"), str) and linha["pasta"]
                and Path(linha["pasta"]).resolve() == Path(raiz).resolve()):
            sessao = linha["sessao"]
    return sessao or None


def troca_etapa(nome):
    """Troca a etapa e o desde do registro de FABRICA_AGORA_ARQUIVO. Sem ambiente ou sem registro, sai calado."""
    arq = os.environ.get(ARQUIVO)
    if not arq:
        return 0
    arq = Path(arq)
    try:
        dados = json.loads(arq.read_text())
    except FileNotFoundError:
        return 0
    except (OSError, ValueError) as e:
        aviso(f"não li o registro {arq} ({e})")
        return 0
    if not isinstance(dados, dict):
        aviso(f"o registro {arq} não é um mapa JSON")
        return 0
    no_historico = arq.parent == pasta()  # B-4: registro solto (teste) não escreve no histórico real; a troca em si vale
    if no_historico:
        acaba_etapa(dados)  # a etapa que acabou entra no histórico antes da troca (B-5)
    grava(arq, {**dados, "etapa": nome, "desde": agora_iso()})
    if no_historico:
        passagem(nome, dados)  # SPEC 442: a passagem da etapa, do mesmo registro
    return 0


def main(argv):
    if len(argv) == 2 and argv[0] == "etapa":
        try:
            return troca_etapa(argv[1])
        except Exception as e:  # o laço não pode parar nem mudar o rc por causa do passo: sempre 0
            aviso(f"{type(e).__name__}: {e}")
            return 0
    print("uso: agora.py etapa <nome>", file=sys.stderr)
    return 2


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
