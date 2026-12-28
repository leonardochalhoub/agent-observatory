"""Folha `teste-corrigido` (parte 7 da SPEC_F89; A-16, A-19 e A-20). Laço de verdade: o loop-kernel.sh e o folha.py deste
checkout, com uma CLI de mentira (CVG_CLAUDE_CMD) e um taskspec que conta a prova. Repositório descartável;
CVG_NASCIMENTOS, TMPDIR, FABRICA_DESEMPENHO_DIR, FABRICA_VAGAS_DIR e FABRICA_AGORA_DIR próprios. Nenhum modelo é chamado
e nada fala com o GitHub.

O laço de largada é vermelho de propósito: o teste mede OLA e a spec pede ola. O código do WORKER (ola.txt novo e
notas.txt mudado) tem de sair guardado. Depois, o teste corrigido segue pelo comando, que não abre WORKER e roda a
prova inteira uma vez.
"""
import hashlib, json, os, re, shutil, signal, subprocess, sys, tempfile, time, unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from ambiente_de_teste import com_supervisor  # noqa: E402

RAIZ = Path(__file__).resolve().parent.parent
KERNEL = RAIZ / ".agents/skills/task-loop/scripts/loop-kernel.sh"
FOLHA = RAIZ / "bin/folha.py"
TS = RAIZ / "ferramentas/task-spec/3.8.0"
MOTIVO = "o teste pedia OLA; a spec pede ola"
ACERTA = "Path('ola.txt').write_text('ola\\n'); Path('notas.txt').write_text('b\\n')"
CORTA = ACERTA + "; Path(os.environ['STUB_OUT'], 'escreveu').touch(); __import__('time').sleep(120)"
SEM_CODIGO = "Path(os.environ['STUB_OUT'], 'escreveu').touch(); __import__('time').sleep(120)"

# a CLI de mentira conta cada vez que o WORKER abre e roda a ação dele
CLI = '''#!/usr/bin/env python3
import os, sys
from pathlib import Path
out = Path(os.environ["STUB_OUT"])
with (out / "chamadas").open("a") as f:
    f.write("x\\n")
exec(os.environ.get("STUB_ACAO", ""))
print('{"session_id":"x","result":"ok","type":"result","usage":{"input_tokens":1,"output_tokens":1}}')
'''
# o taskspec de verdade; cada prova anota "com" ou "sem" (se o ola.txt existe) em CONTA
ENVOLTO = "#!/usr/bin/env bash\nexec %s \"$@\"\n" % (TS / "bin/taskspec")

CORPO_SPEC = '''
# Ola

Papel: worker Íris | agentspec:python:python-developer; leia a definição dele e atue como tal.

## Goal

Criar ola.txt com a palavra ola, e mudar notas.txt.

## Behavior

- **B-1** — GIVEN o repo WHEN a tarefa termina THEN ola.txt contém ola

## Success Criteria

```bash
# eval_1: o teste de ola.txt; cada rodada anota se o código existe
eval_1() {
  if [ -f ola.txt ]; then echo com >> "${CONTA:-/dev/null}"; else echo sem >> "${CONTA:-/dev/null}"; fi
  python3 tests/test_ola.py
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: ola.txt contém ola
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
    terminal: true
    expected_duration_sec: 2
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 3
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails, operations]
  produce:
    - code
  required_tools: [git, bash]
  timeout_minutes: 10
  sandbox_type: host
  output_artifacts: []
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Exit Check

```bash
eval_1
```

## Rollback Plan

(none — additive)

## Observability Hooks

(none — no runtime observability required)

## Anti-Patterns

- **Don't mexer fora** — fora do contrato. Pare.

## Do-Not-Touch

- (none)

## Open Questions

(none — this task is fully specified)
'''


def teste(esperado):
    """O teste de ola.txt: compara o texto com o esperado. DEMORA só atrasa a prova com o código (corte no meio)."""
    return ("import os, time\nfrom pathlib import Path\n"
            "if os.environ.get('DEMORA') and Path('ola.txt').exists():\n"
            "    time.sleep(int(os.environ['DEMORA']))\n"
            f"ESPERADO = {esperado!r}\n"
            "atual = Path('ola.txt').read_text()\n"
            'assert atual == ESPERADO, f"AssertionError: ola.txt {atual!r} != {ESPERADO!r}"\n'
            "print('ok')\n")


def frontmatter(texto):
    fm = re.sub(r"  #.*", "", texto.split("\n---\n", 1)[0])
    fm = fm.replace('title: "{{TODO: one-line title in imperative voice}}"', 'title: "Ola"\ntitulo: "Ola"')
    fm = fm.replace("  - {{TODO: path/to/file}}", "  - notas.txt\n  - tests/test_ola.py")
    fm = fm.replace("creates_paths: []", "creates_paths:\n  - ola.txt")
    fm = re.sub(r"^effort: .*$", "effort: M", fm, flags=re.M)
    fm = fm.replace("profile: standard", "profile: lite").replace("{{TODO_PRIORITY}}", "P2")
    fm = fm.replace("{{TODO_SEVERITY}}", "feature").replace("{{TODO_DUE_DATE}}", "(none)")
    fm = re.sub(r"^tests:[\s\S]*?(?=^\w|\Z)", "", fm, flags=re.M)
    return fm.rstrip("\n") + "\ntests:\n  paths:\n    - tests/test_ola.py"


def sh(cwd, *cmd, env=None):
    r = subprocess.run(cmd, cwd=cwd, text=True, capture_output=True, env=env, timeout=180)
    assert r.returncode == 0, f"{cmd}: {r.stdout}{r.stderr}"
    return r.stdout.strip()


def commita(cwd, msg, env, *paths):
    sh(cwd, "git", "add", *(paths or ["-A"]), env=env)
    sh(cwd, "git", "commit", "-qm", msg, env=env)


def nova_copia(origem, tmp):
    """Cópia nova do projeto, com a saída da CLI e o contador de rodadas, em TMPDIR próprio."""
    d = Path(tempfile.mkdtemp(dir=tmp))
    repo, out, tmpdir = d / "repo", d / "out", d / "tmp"
    shutil.copytree(origem, repo, symlinks=True)
    out.mkdir()
    tmpdir.mkdir()
    for nome, texto in (("claude", CLI), ("taskspec", ENVOLTO)):
        (out / nome).write_text(texto)
        (out / nome).chmod(0o755)
    return repo, out, tmpdir


def ambiente(env, repo, out, tmpdir):
    return {**env, "CVG_PROJECT_ROOT": str(repo), "TMPDIR": str(tmpdir), "CONTA": str(out / "conta"),
            "STUB_OUT": str(out), "CVG_CLAUDE_CMD": str(out / "claude"), "CVG_TASKSPEC_BIN": str(out / "taskspec"),
            "FABRICA_DESEMPENHO_DIR": str(out / "desempenho"), "FABRICA_VAGAS_DIR": str(out / "vagas"),
            "FABRICA_AGORA_DIR": str(out / "agora")}


def comando_laco(repo, spec):
    return ["bash", str(KERNEL), "--issue", spec, "--agent", "claude", "--max-iterations", "1", "--isolation", "worktree"]


def laco(env, repo, spec, acao):
    """Laço de verdade até o fim; o WORKER faz `acao`."""
    r = subprocess.run(comando_laco(repo, spec), cwd=repo, env={**env, "STUB_ACAO": acao}, text=True,
                       capture_output=True, timeout=300)
    return r.stdout + r.stderr


def laco_cortado(env, repo, out, spec, acao):
    """Laço de verdade cortado com killpg (como o fundo faz) depois que o WORKER escreveu."""
    p = subprocess.Popen(comando_laco(repo, spec), cwd=repo, env={**env, "STUB_ACAO": acao}, text=True,
                         stdout=subprocess.PIPE, stderr=subprocess.STDOUT, start_new_session=True)
    prazo = time.time() + 120
    while not (out / "escreveu").exists() and p.poll() is None and time.time() < prazo:
        time.sleep(0.1)
    try:
        os.killpg(p.pid, signal.SIGTERM)
    except ProcessLookupError:
        pass
    saida, _ = p.communicate(timeout=60)
    return saida


def ultima_linha(saida):
    linhas = [x for x in saida.splitlines() if x.strip()]
    return linhas[-1] if linhas else ""


def guardados(repo):
    pasta = repo / ".git/folha/guardado"
    return sorted(p for p in pasta.glob("*") if p.is_dir()) if pasta.exists() else []


def registros(repo):
    arq = repo / "factory/runs.jsonl"
    if not arq.exists():
        return []
    return [json.loads(x) for x in arq.read_text().splitlines() if "teste_corrigido" in x]


TMP = BASE = ENV = SPEC_ARQ = VERMELHO = CORTE = None
SAIDA_VERMELHO = SAIDA_CORTE = ""


def setUpModule():
    """Um contrato assinado e ligado; um laço vermelho e um cortado, uma vez, para os testes copiarem."""
    global TMP, BASE, ENV, SPEC_ARQ, VERMELHO, CORTE, SAIDA_VERMELHO, SAIDA_CORTE
    TMP = tempfile.TemporaryDirectory()
    env = {k: v for k, v in os.environ.items() if not k.startswith(("CVG_", "TASKSPEC_", "FABRICA_"))}
    env = {**env, "CVG_HOME": str(RAIZ / ".agents"), "PATH": f"{TS / 'bin'}:{env['PATH']}",
           "CVG_TASKSPEC_BIN": str(TS / "bin/taskspec"), "GIT_AUTHOR_NAME": "t", "GIT_AUTHOR_EMAIL": "t@t",
           "GIT_COMMITTER_NAME": "t", "GIT_COMMITTER_EMAIL": "t@t"}
    BASE = Path(TMP.name, "base")
    BASE.mkdir()
    # HOME próprio: os caminhos padrão da Factory (~/.local/share/factory, ~/.local/state/fabrica) caem aqui
    env |= {"HOME": str(Path(TMP.name, "home")), "FABRICA_DESEMPENHO_DIR": str(Path(TMP.name, "desempenho")),
            "FABRICA_VAGAS_DIR": str(Path(TMP.name, "vagas")), "FABRICA_AGORA_DIR": str(Path(TMP.name, "agora"))}
    Path(env["HOME"]).mkdir()
    ENV = com_supervisor({**env, "CVG_PROJECT_ROOT": str(BASE)}, Path(TMP.name, "nascimentos.jsonl"))
    for cmd in (("git", "init", "-q", "-b", "main"), ("cvg", "init"), ("taskspec", "setup", "signing"),
                ("cvg", "tasks", "new", "ola", "XS")):
        sh(BASE, *cmd, env=ENV)
    arq = next(BASE.glob("cvg/tasks/T-*-ola.md"))
    SPEC_ARQ = str(arq.relative_to(BASE))
    arq.write_text(frontmatter(arq.read_text()) + "\n---\n" + CORPO_SPEC)
    (BASE / "tests").mkdir()
    (BASE / "tests/test_ola.py").write_text(teste("OLA\n"))
    (BASE / "notas.txt").write_text("a\n")
    commita(BASE, "spec e teste", ENV)
    sh(BASE, "cvg", "tasks", "gate", "--stamp", SPEC_ARQ, env=ENV)
    commita(BASE, "assina", ENV)
    sh(BASE, "cvg", "bind", "--task", SPEC_ARQ, env=ENV)
    commita(BASE, "contrato", ENV)

    repo, out, tmp = nova_copia(BASE, TMP.name)
    SAIDA_VERMELHO = laco(ambiente(ENV, repo, out, tmp), repo, SPEC_ARQ, ACERTA)
    VERMELHO = repo

    repo, out, tmp = nova_copia(BASE, TMP.name)
    SAIDA_CORTE = laco_cortado(ambiente(ENV, repo, out, tmp), repo, out, SPEC_ARQ, CORTA)
    CORTE = repo


def tearDownModule():
    TMP.cleanup()


class Caso(unittest.TestCase):
    """Cada teste roda numa cópia do laço vermelho, com saída e contador próprios."""

    def setUp(self):
        self.repo, self.out, tmp = nova_copia(VERMELHO, TMP.name)
        self.env = ambiente(ENV, self.repo, self.out, tmp)

    def escreve_teste(self, texto, extra=None):
        """O SUPERVISOR corrige o teste e faz o commit (só o teste e o que vier em extra)."""
        (self.repo / "tests/test_ola.py").write_text(texto)
        for nome, conteudo in (extra or {}).items():
            (self.repo / nome).write_text(conteudo)
        commita(self.repo, "corrige teste", self.env, "tests/test_ola.py", *(extra or {}))

    def folha(self):
        cmd = [sys.executable, str(FOLHA), "teste-corrigido", SPEC_ARQ, "--motivo", MOTIVO]
        return subprocess.run(cmd, cwd=self.repo, env=self.env, text=True, capture_output=True, timeout=300)

    def rodadas(self, marca="com"):
        arq = self.out / "conta"
        return arq.read_text().split().count(marca) if arq.exists() else 0

    def chamadas(self):
        arq = self.out / "chamadas"
        return arq.read_text().count("x") if arq.exists() else 0


class Guarda(unittest.TestCase):
    """A-16: o código do WORKER sai guardado quando o laço corta ou termina vermelho; verde ou sem código, nada."""

    def test_laco_cortado_guarda_o_codigo_e_diz_a_pasta(self):
        ultima = ultima_linha(SAIDA_CORTE)
        self.assertTrue(ultima.startswith("CODIGO_GUARDADO="), f"última linha sem a pasta: {SAIDA_CORTE}")
        pasta = Path(ultima.split("=", 1)[1])
        self.assertTrue(pasta.is_dir(), SAIDA_CORTE)
        vivo = (pasta / "vivo.patch").read_bytes()
        self.assertIn(b"notas.txt", vivo)
        self.assertNotIn(b"diff --git a/cvg/", vivo, "guardou cvg/")
        self.assertEqual((pasta / "novos/ola.txt").read_text(), "ola\n")
        digests = [hashlib.sha256(vivo).hexdigest(), hashlib.sha256((pasta / "novos/ola.txt").read_bytes()).hexdigest()]
        impressao = [f for f in pasta.rglob("*") if f.is_file() and all(d in f.read_text(errors="ignore") for d in digests)]
        self.assertTrue(impressao, "nenhuma impressão sha256 gravada junto do guardado")

    def test_laco_vermelho_tambem_guarda(self):
        ultima = ultima_linha(SAIDA_VERMELHO)
        self.assertTrue(ultima.startswith("CODIGO_GUARDADO="), f"laço vermelho sem guardado: {SAIDA_VERMELHO}")
        self.assertTrue(Path(ultima.split("=", 1)[1], "novos/ola.txt").is_file())

    def test_guardado_reposto_da_o_mesmo_codigo(self):
        self.assertTrue(ultima_linha(SAIDA_CORTE).startswith("CODIGO_GUARDADO="), SAIDA_CORTE)
        pasta = Path(ultima_linha(SAIDA_CORTE).split("=", 1)[1])
        self.assertTrue(pasta.is_dir(), SAIDA_CORTE)
        clone = Path(tempfile.mkdtemp(dir=TMP.name), "clone")
        sh(TMP.name, "git", "clone", "-q", str(CORTE), str(clone), env=ENV)
        sh(clone, "git", "apply", str(pasta / "vivo.patch"), env=ENV)
        shutil.copytree(pasta / "novos", clone, dirs_exist_ok=True)
        self.assertEqual((clone / "notas.txt").read_text(), "b\n")
        self.assertEqual((clone / "ola.txt").read_text(), "ola\n")

    def test_verde_e_sem_codigo_nao_guardam(self):
        repo, out, tmp = nova_copia(BASE, TMP.name)
        env = ambiente(ENV, repo, out, tmp)
        (repo / "tests/test_ola.py").write_text(teste("ola\n"))
        commita(repo, "teste certo", env, "tests/test_ola.py")
        saida = laco(env, repo, SPEC_ARQ, ACERTA)
        self.assertIn("GREEN at iteration 1", saida, saida)
        self.assertEqual(guardados(repo), [], "o laço verde guardou código")
        self.assertNotIn("CODIGO_GUARDADO=", saida)

        repo, out, tmp = nova_copia(BASE, TMP.name)
        env = ambiente(ENV, repo, out, tmp)
        saida = laco_cortado(env, repo, out, SPEC_ARQ, SEM_CODIGO)
        self.assertEqual(guardados(repo), [], "sem código, nada a guardar")
        self.assertNotIn("CODIGO_GUARDADO=", saida)

        # controle: o mesmo corte com código guarda; sem ele, o negativo acima passaria por ausência da feature
        repo, out, tmp = nova_copia(BASE, TMP.name)
        laco_cortado(ambiente(ENV, repo, out, tmp), repo, out, SPEC_ARQ, CORTA)
        self.assertTrue(guardados(repo), "controle: o corte com código não guardou")


class Estados(unittest.TestCase):
    def test_contador_do_teste_corrigido_nao_e_estado_de_folha(self):
        """O contador mora na pasta das folhas e não tem `raiz`: lido como estado, quebrava o preflight de todas."""
        import folha
        with tempfile.TemporaryDirectory() as d:
            (Path(d) / "x.teste-corrigido.json").write_text('{"chamadas": 2}')
            self.assertEqual(folha.estados_abertos(Path(d)), [])


class Corrige(Caso):
    """A-19 e A-20: o teste corrigido segue pelo comando, sem WORKER, com a prova uma vez; a correção errada recusa."""

    def test_teste_corrigido_verde_aceita_sem_abrir_worker(self):
        self.escreve_teste(teste("ola\n"))
        r = self.folha()
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertEqual(self.chamadas(), 0, "o comando abriu WORKER")
        self.assertEqual(self.rodadas(), 1, "a prova inteira devia rodar uma vez, com o código")
        regs = registros(self.repo)
        self.assertEqual(len(regs), 1, r.stdout + r.stderr)
        t = regs[0]["teste_corrigido"]
        self.assertEqual(t["motivo"], MOTIVO)
        self.assertIn("tests/test_ola.py", t["arquivos"])
        self.assertTrue(t.get("hora"), "registro sem hora")
        self.assertIn("preparo", (self.repo / "factory/runs.jsonl").read_text(), "tentativa anterior sem causa preparo")

    def test_vermelho_nao_muda_nada_e_terceira_vez_recusa(self):
        self.escreve_teste(teste("XX\n"))
        r1 = self.folha()
        self.assertNotEqual(r1.returncode, 0, r1.stdout + r1.stderr)
        self.assertIn("AssertionError", r1.stdout + r1.stderr, "a saída não mostra o caso que caiu")
        self.assertEqual(registros(self.repo), [], "vermelho gravou registro")
        self.assertTrue(guardados(self.repo), "vermelho apagou o código guardado")

        self.escreve_teste("def (:\n")
        r2 = self.folha()
        self.assertNotEqual(r2.returncode, 0, r2.stdout + r2.stderr)
        self.assertIn("SyntaxError", r2.stdout + r2.stderr, "teste que não compila sem o caso na saída")

        self.escreve_teste(teste("ola\n"))
        r3 = self.folha()
        self.assertNotEqual(r3.returncode, 0, r3.stdout + r3.stderr)
        self.assertIn("reler o contrato", r3.stdout + r3.stderr)
        self.assertEqual(self.rodadas(), 2, "a terceira chamada rodou a prova")
        self.assertEqual(registros(self.repo), [])

    def test_byte_mudado_no_guardado_recusa(self):
        self.assertTrue(guardados(self.repo), "o laço vermelho não guardou o código (CODIGO_GUARDADO ausente)")
        (guardados(self.repo)[0] / "novos/ola.txt").write_bytes(b"olx\n")
        self.escreve_teste(teste("ola\n"))
        r = self.folha()
        self.assertNotEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertIn("ola.txt", r.stdout + r.stderr, "recusa sem dizer o arquivo")
        self.assertEqual(self.rodadas(), 0, "rodou a prova com o guardado alterado")

    def test_arquivo_que_nao_e_teste_recusa(self):
        self.escreve_teste(teste("ola\n"), extra={"notas.txt": "c\n"})
        r = self.folha()
        self.assertNotEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertIn("notas.txt", r.stdout + r.stderr, "recusa sem dizer o arquivo que não é teste")
        self.assertEqual(self.rodadas(), 0)

    def test_teste_que_passa_sem_o_codigo_recusa(self):
        self.escreve_teste("print('ok')\n")
        r = self.folha()
        self.assertNotEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertIn("sem o código", r.stdout + r.stderr)

    def test_sem_codigo_guardado_recusa(self):
        shutil.rmtree(self.repo / ".git/folha/guardado", ignore_errors=True)
        self.escreve_teste(teste("ola\n"))
        r = self.folha()
        self.assertNotEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertIn("guardado", r.stdout + r.stderr, "recusa sem dizer que falta o código guardado")
        self.assertEqual(self.rodadas(), 0)

    def test_main_andou_no_arquivo_do_guardado_recusa(self):
        (self.repo / "notas.txt").write_text("z\n")
        commita(self.repo, "main andou", self.env, "notas.txt")
        self.escreve_teste(teste("ola\n"))
        r = self.folha()
        self.assertNotEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertIn("notas.txt", r.stdout + r.stderr)

    def test_dois_comandos_ao_mesmo_tempo_gravam_um_registro(self):
        self.escreve_teste(teste("ola\n"))
        cmd = [sys.executable, str(FOLHA), "teste-corrigido", SPEC_ARQ, "--motivo", MOTIVO]
        ps = [subprocess.Popen(cmd, cwd=self.repo, env=self.env, text=True, stdout=subprocess.PIPE,
                               stderr=subprocess.STDOUT) for _ in range(2)]
        saidas = [p.communicate(timeout=300)[0] for p in ps]
        self.assertEqual(len(registros(self.repo)), 1, "\n---\n".join(saidas))

    def test_corte_no_meio_nao_deixa_a_folha_aceita(self):
        self.escreve_teste(teste("ola\n"))
        cmd = [sys.executable, str(FOLHA), "teste-corrigido", SPEC_ARQ, "--motivo", MOTIVO]
        p = subprocess.Popen(cmd, cwd=self.repo, env={**self.env, "DEMORA": "120"}, text=True,
                             stdout=subprocess.PIPE, stderr=subprocess.STDOUT, start_new_session=True)
        prazo, testando = time.time() + 120, False
        while time.time() < prazo and self.rodadas() < 1 and p.poll() is None:
            time.sleep(0.2)
        if p.poll() is not None:  # saiu antes da prova: a saída diz o motivo
            saida = p.communicate()[0]
            self.fail(f"teste-corrigido saiu antes da prova: {saida}")
        for arq in (self.out / "agora").glob("*.json"):
            try:
                testando |= json.loads(arq.read_text()).get("etapa") == "testando"
            except (OSError, ValueError):
                pass
        self.assertTrue(testando, "o passo de agora não disse testando durante a prova")
        try:
            os.killpg(p.pid, signal.SIGTERM)
        except ProcessLookupError:
            pass
        p.communicate(timeout=60)
        self.assertEqual(registros(self.repo), [], "o corte deixou a folha aceita")
        r = self.folha()
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertEqual(len(registros(self.repo)), 1)


if __name__ == "__main__":
    unittest.main()
