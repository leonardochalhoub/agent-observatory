#!/usr/bin/env python3
"""Os dois serviços de usuário da Factory no systemd: factory-vigia e factory-para-worker.

liga     grava as unidades (templates/*.service) com a pasta desta instalação, liga e inicia. Rodar de novo não muda nada;
         unidade com outro conteúdo ganha cópia antes. Sem systemd de usuário: avisa, mostra o comando e sai 0.
estado   diz se cada um está ativo e habilitado. Sai 0 os dois; 1 algum parado; 3 não ligados por esta instalação.
desliga  desliga, para e apaga os dois.

Só liga, para ou desliga um serviço se o systemd do usuário lê o arquivo desta instalação (FragmentPath): uma instalação
num HOME de teste não mexe no serviço de verdade."""
import os, shlex, shutil, subprocess, sys, time
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
SERVICOS = {"factory-vigia": ("vigia.py", "roda"),
            "factory-para-worker": ("para_worker_irregular.py", "--vigia", "--aplicar", "--intervalo", "15")}


def arquivo(nome):
    base = os.environ.get("XDG_CONFIG_HOME") or Path.home() / ".config"
    return Path(base, "systemd/user", f"{nome}.service")


def valor(texto, comando=False):
    """`texto` como o systemd o lê: aspas só quando precisa; `%` (e `$` em comando) literais."""
    texto = texto.replace("%", "%%")
    if comando:
        texto = texto.replace("$", "$$")
    if any(c in texto for c in " \t\"'\\"):
        return '"' + texto.replace("\\", "\\\\").replace('"', '\\"') + '"'
    return texto


def achado(variavel, programa):
    """Caminho do programa (o de `variavel`, ou o do PATH); None se não achar."""
    try:
        return shutil.which(shlex.split(os.environ.get(variavel) or programa)[0])
    except (ValueError, IndexError):
        return None


def unidade(nome):
    orca = achado("ORCA_CLI_COMMAND", "orca")
    claude = achado("FABRICA_VIGIA_CLAUDE", "claude")
    pastas = [str(Path.home() / ".local/bin"), *(str(Path(p).parent) for p in (orca, claude, sys.executable) if p),
              "/usr/local/bin", "/usr/bin", "/bin"]
    script = SERVICOS[nome][0]
    texto = (RAIZ / "templates" / f"{nome}.service").read_text(encoding="utf-8")
    # ORCA_CLI_COMMAND com espaço quebraria quem o usa sem shell: aí o `orca` é achado pelo PATH
    linha_orca = f"Environment=ORCA_CLI_COMMAND={valor(orca)}\n" if orca and " " not in orca else ""
    return texto.replace("{orca}\n", linha_orca).replace("{path}", valor("PATH=" + ":".join(dict.fromkeys(pastas)))) \
        .replace("{python}", valor(sys.executable, True)).replace("{script}", valor(str(RAIZ / "bin" / script), True))


def a_mao(nome):
    script, *resto = SERVICOS[nome]
    return shlex.join([sys.executable, str(RAIZ / "bin" / script), *resto])


def systemctl(*args):
    """(código, saída) de `systemctl --user`; (127, "") sem o programa ou se não responde."""
    try:
        r = subprocess.run(["systemctl", "--user", *args], capture_output=True, text=True, timeout=60)
    except (OSError, subprocess.SubprocessError):
        return 127, ""
    return r.returncode, r.stdout.strip()


def tem_systemd():
    return systemctl("show-environment")[0] == 0


def lido(nome):
    """O arquivo que o systemd lê para o serviço, ou ""."""
    return systemctl("show", "-p", "FragmentPath", "--value", f"{nome}.service")[1]


def e_nosso(nome):
    achou = lido(nome)
    return bool(achou) and os.path.realpath(achou) == os.path.realpath(arquivo(nome))


def situacao(nome):
    return systemctl("is-active", nome)[1] or "?", systemctl("is-enabled", nome)[1] or "?"


def grava(nome):
    """True se a unidade mudou. A anterior (arquivo ou link) vai para `<arquivo>.antes-<hora>`."""
    arq, texto = arquivo(nome), unidade(nome)
    if not arq.is_symlink() and arq.is_file() and arq.read_text(encoding="utf-8", errors="replace") == texto:
        return False
    arq.parent.mkdir(parents=True, exist_ok=True)
    if arq.exists() or arq.is_symlink():
        copia = arq.with_name(f"{arq.name}.antes-{time.strftime('%Y%m%d-%H%M%S')}-{os.getpid()}")
        os.replace(arq, copia)
        print(f"{nome}: a unidade anterior está em {copia}")
    arq.write_text(texto, encoding="utf-8")
    return True


def liga():
    if not tem_systemd():
        print("aviso: sem systemd de usuário neste computador: factory-vigia e factory-para-worker NÃO ficaram ligados.")
        print("Para rodar à mão, cada um num terminal, com claude e orca no PATH:")
        for nome in SERVICOS:
            print(f"  {a_mao(nome)}")
        return 0
    try:
        import yaml  # noqa: F401
    except ImportError:
        print(f"aviso: {sys.executable} não tem PyYAML; o Vigia não lê o factories.yaml sem ele")
    if not achado("ORCA_CLI_COMMAND", "orca"):
        print("aviso: orca não achado; a trava não tem o que conferir até ele estar no PATH da unidade")
    mudou = {nome: grava(nome) for nome in SERVICOS}
    systemctl("daemon-reload")
    nossos = []
    for nome in SERVICOS:
        if not e_nosso(nome):
            print(f"aviso: {nome} NÃO foi ligado: o systemd do usuário não lê {arquivo(nome)} "
                  f"(lê: {lido(nome) or 'nada'}). À mão: {a_mao(nome)}")
            continue
        systemctl("enable", nome)
        systemctl("restart" if mudou[nome] else "start", nome)
        nossos.append(nome)
    if nossos:
        time.sleep(2)  # serviço que cai ao nascer aparece como "active" no primeiro instante
    for nome in nossos:
        ativo, habilitado = situacao(nome)
        if (ativo, habilitado) == ("active", "enabled"):
            print(f"{nome}: ligado (ativo e habilitado)")
        else:
            print(f"aviso: {nome} NÃO ficou ligado (is-active={ativo}, is-enabled={habilitado}); "
                  f"veja: journalctl --user -u {nome}")
    return 0


def estado():
    if not tem_systemd():
        print("sem systemd de usuário: factory-vigia e factory-para-worker não rodam como serviço (não conferidos)")
        return 3
    rc = 0
    for nome in SERVICOS:
        if not e_nosso(nome):
            print(f"{nome}: não ligado por esta instalação (o systemd não lê {arquivo(nome)})")
            rc = rc or 3
            continue
        ativo, habilitado = situacao(nome)
        if (ativo, habilitado) == ("active", "enabled"):
            print(f"{nome}: ativo")
        else:
            print(f"{nome}: NÃO ativo (is-active={ativo}, is-enabled={habilitado})")
            rc = 1
    return rc


def desliga():
    com, rc = tem_systemd(), 0
    for nome in SERVICOS:
        arq = arquivo(nome)
        if com and e_nosso(nome):
            systemctl("disable", "--now", nome)
            if situacao(nome)[0] == "active":
                print(f"FALHA: {nome} continua ativo; a unidade ficou em {arq}")
                rc = 1
                continue
            print(f"{nome}: desligado e parado")
        elif com:
            print(f"{nome}: o systemd não lê {arq}; nenhum serviço foi parado")
        else:
            print(f"{nome}: sem systemd de usuário; se rodou à mão, encerre o terminal")
        if arq.exists() or arq.is_symlink():
            arq.unlink()
            print(f"{nome}: unidade apagada ({arq})")
    if com:
        systemctl("daemon-reload")
    return rc


def main(argv=None):
    argv = sys.argv[1:] if argv is None else argv
    acoes = {"liga": liga, "estado": estado, "desliga": desliga}
    if len(argv) != 1 or argv[0] not in acoes:
        print("uso: servicos.py liga|estado|desliga", file=sys.stderr)
        return 2
    try:
        return acoes[argv[0]]()
    except OSError as e:
        print(f"FALHA: {e}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())
