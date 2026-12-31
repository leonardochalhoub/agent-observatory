"""F aceite-sem-repetir-c2: sem opção, `folha.py _aceite` lê a prova que o `folha.py fundo` gravou quando o `cvg loop`
fechou verde, e passa a linha `telas` ao accept se a prova é desta spec e desta árvore; o eval_2 não roda de novo.
Qualquer outra prova (ausente, vazia, cortada, de outra spec ou com um byte a mais no código) roda tudo. Laço vermelho
não grava prova. Hermético: CLI de mentira, taskspec deste checkout, repositório descartável, CVG_NASCIMENTOS, TMPDIR e
FABRICA_* próprios, e um `gh` de mentira que anota se alguém o chamou; nenhum modelo é chamado, ninguém fala com o GitHub.
"""
import os, re, shutil, subprocess, sys, tempfile, unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from ambiente_de_teste import com_supervisor  # noqa: E402
from folha import caminho_limites_projeto  # noqa: E402
os.environ["FABRICA_FACTORY_ROOTS"] = ""  # sem busca de factories na pasta pessoal (desempenho.py)

RAIZ = Path(__file__).resolve().parent.parent
FOLHA = RAIZ / "bin/folha.py"
TS = RAIZ / "ferramentas/task-spec/3.8.0"
REUSO = "telas reaproveitadas da tentativa 1"
ACERTA = "Path('ola.txt').write_text('ola\\n')"  # o motor de mentira escreve o ola.txt


# a CLI de mentira anota quantas vezes o eval já tinha rodado quando ela nasceu e o brief que recebeu
CLI = '''#!/usr/bin/env python3
import os, sys
from pathlib import Path
out = Path(os.environ["STUB_OUT"]); a = sys.argv[1:]
conta = Path(os.environ["CONTA"])
(out / "na-largada").write_text(str(len(conta.read_text().split()) if conta.exists() else 0))
(out / "brief.md").write_text(a[a.index("-p") + 1])
exec(os.environ.get("STUB_ACAO", ""))
print('{"session_id":"x","result":"ok","type":"result","usage":{"input_tokens":1,"output_tokens":1}}')
'''
# o taskspec de verdade, com um passo do caso antes do accept: é onde o código muda "depois da tentativa"
ENVOLTO = '''#!/usr/bin/env bash
if [ "$1" = accept ]; then SPEC="${@: -1}"; eval "${ANTES_DO_ACCEPT:-}"; fi
exec %s "$@"
''' % (TS / "bin/taskspec")

SPEC = '''
# Prova

## Pedido do dono

Criar ola.txt para a prova.

## Goal

Criar ola.txt.

## Behavior

- **B-1** — GIVEN o repo WHEN a tarefa termina THEN ola.txt contém ola [pedido: "Criar ola.txt para a prova"]

## Bordas
- entrada: ola.txt ausente (eval_1)
- legado: n/a — sem arquivo antigo
- colisao: ola.txt único (eval_1)
- tempo: n/a — sem datas
- falha: arquivo ausente (eval_1)
- real: n/a — teste hermético

## Papéis
- supervisor: Ada | agentspec:python:python-developer
- worker: Ivo | agentspec:test:test-generator
- juiz: Vera | agentspec:python:code-reviewer

## Success Criteria

```bash
# task-spec:allow-existence-only
# eval-1: tipos e unidade
eval_1() {
  echo x >> "${CONTA:-/dev/null}"
  grep -qs ola ola.txt
}
# eval-2: telas (navegador)
eval_2() {
  echo x >> "${CONTA_TELAS:-/dev/null}"
  grep -qs ola ola.txt
}
```

## Validation Card

```yaml
tests:
  na: "fixture hermética de aceite"
success_criteria:
  - id: eval_1
    description: tipos e unidade
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
    terminal: true
    expected_duration_sec: 2
  - id: eval_2
    description: telas
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
    terminal: false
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
eval_2
```

## Rollback Plan

(none — this task is append-only or additive with no destructive changes)

## Observability Hooks

(none — no runtime observability required)

## Anti-Patterns

- **Don't mexer fora** — fora do contrato. Pare.

## Do-Not-Touch

- (none)

## Open Questions

(none — this task is fully specified)
'''


def sh(cwd, *cmd, env=None):
    r = subprocess.run(cmd, cwd=cwd, text=True, capture_output=True, env=env, timeout=120)
    assert r.returncode == 0, f"{cmd}: {r.stdout}{r.stderr}"
    return r.stdout.strip()


class Base(unittest.TestCase):
    """Um projeto com spec assinada e ligada (eval_1 e eval_2), montado uma vez e copiado para cada teste."""

    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.TemporaryDirectory()
        cls.addClassCleanup(cls.tmp.cleanup)
        cls.base = Path(cls.tmp.name, "base")
        cls.base.mkdir()
        # o `gh` de mentira vai na frente do PATH: se algum comando o chamar, ele sai com 97 e deixa um rastro
        cls.gh = Path(cls.tmp.name, "gh-de-mentira")
        cls.gh.mkdir()
        (cls.gh / "gh").write_text(f'#!/bin/sh\necho chamado >> "{cls.gh}/chamadas"\n'
                                   'echo "gh de mentira: nenhum teste fala com o GitHub" >&2\nexit 97\n')
        (cls.gh / "gh").chmod(0o755)
        env = {k: v for k, v in os.environ.items() if not k.startswith(("CVG_", "TASKSPEC_", "FABRICA_"))}
        fab = Path(cls.tmp.name, "fabrica")
        env |= {"CVG_HOME": str(RAIZ / ".agents"), "CVG_PROJECT_ROOT": str(cls.base), "TMPDIR": cls.tmp.name,
                "PATH": f"{cls.gh}:{TS / 'bin'}:{env['PATH']}", "CVG_TASKSPEC_BIN": str(TS / "bin/taskspec"),
                "CONTA": str(Path(cls.tmp.name, "conta-base")), "CONTA_TELAS": str(Path(cls.tmp.name, "telas-base")),
                "GIT_AUTHOR_NAME": "t", "GIT_AUTHOR_EMAIL": "t@t", "GIT_COMMITTER_NAME": "t", "GIT_COMMITTER_EMAIL": "t@t",
                "FABRICA_DESEMPENHO_DIR": str(fab / "desempenho"), "FABRICA_VAGAS_DIR": str(fab / "vagas"),
                "FABRICA_AGORA_DIR": str(fab / "agora"), "FABRICA_VIGIA_DIR": str(fab / "vigia"),
                "FABRICA_USO": str(Path(cls.tmp.name, "fabrica-uso-inexistente")),
                "FABRICA_FACTORY_ROOTS": ""}  # o filtro acima tira FABRICA_*: sem isto, a busca lê a pasta pessoal
        cls.env = com_supervisor(env, Path(cls.tmp.name, "nascimentos.jsonl"))
        desempenho = Path(cls.env["FABRICA_DESEMPENHO_DIR"])
        desempenho.mkdir(parents=True, exist_ok=True)
        (desempenho / "desempenho.jsonl").write_text(
            '{"fato":"estimativa","projeto":"teste","tarefa":1,"hora":"2026-01-01T00:00:00Z",'
            '"quando":"antes","pontos":1,"previsto_min":10000000,"teto_min":20000000,'
            '"sessao":"sessao-de-teste","razao":"fixture"}\n')
        for cmd in (("git", "init", "-q", "-b", "main"), ("cvg", "init"), ("taskspec", "setup", "signing"), ("cvg", "tasks", "new", "ola", "XS")):
            sh(cls.base, *cmd, env=cls.env)
        arq = next(cls.base.glob("cvg/tasks/T-*-ola.md"))
        cls.spec = str(arq.relative_to(cls.base))
        fm = re.sub(r"  #.*", "", arq.read_text().split("\n---\n", 1)[0])
        fm = fm.replace('title: "{{TODO: one-line title in imperative voice}}"',
                        'title: "Prova"\ntitulo: "Prova"\ntests:\n  na: "fixture hermética de aceite"')
        fm = fm.replace("  - {{TODO: path/to/file}}", "  - ola.txt").replace("creates_paths: []", "creates_paths:\n  - ola.txt")
        fm = fm.replace("profile: standard", "profile: lite").replace("{{TODO_PRIORITY}}", "P2").replace("{{TODO_SEVERITY}}", "feature").replace("{{TODO_DUE_DATE}}", "(none)")
        arq.write_text(fm + "\n---\n" + SPEC)
        cls.commita(cls.base, "spec", cls.env)
        limites = Path(cls.base, caminho_limites_projeto())
        limites.parent.mkdir(parents=True, exist_ok=True)
        base_limites = [linha for linha in (RAIZ / "skills/factory/references/limites.md").read_text().splitlines()
                        if linha.startswith("- MUST")]
        limites.write_text("# Limites\n\nEscopo: o repositório de teste.\n\n" + "\n".join(base_limites) +
                           "\n\nSó deste projeto:\n\n- MUST rodar sem rede.\n")
        cls.commita(cls.base, "limites", cls.env)
        sh(cls.base, "cvg", "tasks", "gate", "--stamp", cls.spec, env={**cls.env, "USER": "supervisor:Olivia"})
        cls.commita(cls.base, "assina", cls.env)
        sh(cls.base, "cvg", "bind", "--task", cls.spec, env=cls.env)
        cls.commita(cls.base, "contrato", cls.env)

    @staticmethod
    def commita(cwd, msg, env):
        sh(cwd, "git", "add", "-A", env=env)
        sh(cwd, "git", "commit", "-qm", msg, env=env)

    def setUp(self):
        self.novo()

    def tearDown(self):
        self.assertFalse((type(self).gh / "chamadas").exists(), "um comando chamou o gh de mentira: o teste não pode falar com o GitHub")

    def novo(self):
        d = Path(tempfile.mkdtemp(dir=self.tmp.name))
        self.d, self.out, tmp = d / "repo", d / "out", d / "tmp"
        shutil.copytree(self.base, self.d, symlinks=True)
        self.out.mkdir()
        tmp.mkdir()
        for nome, texto in (("claude", CLI), ("taskspec", ENVOLTO)):
            (self.out / nome).write_text(texto)
            (self.out / nome).chmod(0o755)
        self.conta, self.telas = self.out / "conta", self.out / "telas"
        self.amb = {**self.env, "CVG_PROJECT_ROOT": str(self.d), "TMPDIR": str(tmp), "CONTA": str(self.conta), "CONTA_TELAS": str(self.telas),
                    "STUB_OUT": str(self.out), "CVG_CLAUDE_CMD": str(self.out / "claude"), "CVG_TASKSPEC_BIN": str(self.out / "taskspec")}
        # o relógio da tarefa (desempenho.relogio_da_tarefa) lê a sessão do ambiente, o Orca (ORCA_*) e o medidor em
        # FABRICA_DESEMPENHO_DIR: a sessão é a de teste (com_supervisor), o Orca sai e o medidor é do harness
        self.amb = {k: v for k, v in self.amb.items() if not k.startswith("ORCA_")}
        self.amb |= {"FABRICA_DESEMPENHO_DIR": str(self.out / "desempenho"), "FABRICA_VAGAS_DIR": str(self.out / "vagas"),
                     "FABRICA_AGORA_DIR": str(self.out / "agora"), "FABRICA_VIGIA_DIR": str(self.out / "vigia")}
        (self.out / "desempenho").mkdir()
        (self.out / "desempenho" / "desempenho.jsonl").write_text(
            '{"fato":"estimativa","projeto":"teste","tarefa":1,"hora":"2026-01-01T00:00:00Z",'
            '"quando":"antes","pontos":1,"previsto_min":10000000,"teto_min":20000000,'
            '"sessao":"sessao-de-teste","razao":"fixture"}\n')

    def git(self, *a):
        return sh(self.d, "git", *a, env=self.amb)

    def commit_codigo(self, texto="ola\n", msg="código"):
        (self.d / "ola.txt").write_text(texto)
        self.commita(self.d, msg, self.amb)

    def prova_crua(self, texto):
        """Põe `texto` como prova na pasta da folha, no git comum (.git/folha)."""
        pasta = self.d / ".git" / "folha"
        pasta.mkdir(parents=True, exist_ok=True)
        (pasta / "ola.prova").write_text(texto)

    def prova(self, spec=None, arvore=None):
        """A prova que a tentativa deixaria: `verde <spec> <árvore> 1`."""
        spec = spec or self.git("hash-object", self.spec)
        arvore = arvore or self.git("rev-parse", "HEAD^{tree}")
        self.prova_crua(f"verde {spec} {arvore} 1\n")

    def aceite(self, base):
        """_aceite em checkout limpo; devolve (rodadas de eval_1, rodadas de eval_2, rc, saída)."""
        sh(self.d, sys.executable, str(FOLHA), "inicio", self.spec, env=self.amb)  # o relógio da folha: sem ele o aceite recusa
        antes1, antes2 = self.vezes(self.conta), self.vezes(self.telas)
        cmd = [sys.executable, str(FOLHA), "_aceite", self.spec, "--base", base]
        r = subprocess.run(cmd, cwd=self.d, env=self.amb, text=True, capture_output=True, timeout=300)
        return self.vezes(self.conta) - antes1, self.vezes(self.telas) - antes2, r.returncode, r.stdout + r.stderr

    @staticmethod
    def vezes(arq):
        return len(arq.read_text().split()) if arq.exists() else 0


class Telas(Base):
    """A prova desta árvore e desta spec: o accept recebe a linha `telas`, eval_1 roda e eval_2 não. Qualquer outra
    prova roda tudo, e a saída não diz que reaproveitou."""

    def test_prova_desta_arvore_roda_uma_rodada_de_telas_a_menos(self):
        base = self.git("rev-parse", "HEAD")
        self.commit_codigo()
        self.prova()
        um, dois, rc, saida = self.aceite(base)
        self.assertEqual(rc, 0, saida)
        self.assertEqual((um, dois), (1, 0), saida)
        self.assertIn(REUSO, saida)
        self.assertIn("ACEITE=OK", saida)

    def test_um_byte_diferente_roda_tudo(self):
        base = self.git("rev-parse", "HEAD")
        self.commit_codigo()
        self.prova()  # a tentativa julgou este código...
        self.commit_codigo("ola!\n", "um byte")  # ...e o commit aceito tem um byte a mais
        um, dois, rc, saida = self.aceite(base)
        self.assertEqual(rc, 0, saida)
        self.assertEqual((um, dois), (1, 1), saida)
        self.assertNotIn(REUSO, saida)

    def test_prova_de_outra_spec_roda_tudo(self):
        base = self.git("rev-parse", "HEAD")
        self.commit_codigo()
        self.prova(spec="0" * 40)
        um, dois, rc, saida = self.aceite(base)
        self.assertEqual(rc, 0, saida)
        self.assertEqual((um, dois), (1, 1), saida)
        self.assertNotIn(REUSO, saida)

    def test_prova_ausente_roda_tudo(self):
        base = self.git("rev-parse", "HEAD")
        self.commit_codigo()
        um, dois, rc, saida = self.aceite(base)
        self.assertEqual(rc, 0, saida)
        self.assertEqual((um, dois), (1, 1), saida)
        self.assertNotIn(REUSO, saida)

    def test_prova_vazia_roda_tudo(self):
        base = self.git("rev-parse", "HEAD")
        self.commit_codigo()
        self.prova_crua("")
        um, dois, rc, saida = self.aceite(base)
        self.assertEqual(rc, 0, saida)
        self.assertEqual((um, dois), (1, 1), saida)
        self.assertNotIn(REUSO, saida)

    def test_prova_cortada_roda_tudo(self):
        base = self.git("rev-parse", "HEAD")
        self.commit_codigo()
        self.prova_crua(f"verde {self.git('hash-object', self.spec)} ")  # sem a árvore e sem o número da tentativa
        um, dois, rc, saida = self.aceite(base)
        self.assertEqual(rc, 0, saida)
        self.assertEqual((um, dois), (1, 1), saida)
        self.assertNotIn(REUSO, saida)


class Prova(Base):
    """Ponta a ponta: o `folha.py fundo` de um laço verde grava a prova; o aceite a lê sem opção e roda só o eval_1.
    Laço vermelho não grava prova."""

    def fundo(self, acao=ACERTA):
        sh(self.d, sys.executable, str(FOLHA), "inicio", self.spec, env=self.amb)
        amb = {**self.amb, "STUB_ACAO": acao}
        cmd = [sys.executable, str(FOLHA), "fundo", "ola-prova", "--", "cvg", "loop", "--issue", self.spec, "--agent", "claude",
               "--max-iterations", "1", "--isolation", "inplace"]
        return subprocess.run(cmd, cwd=self.d, env=amb, text=True, capture_output=True, timeout=900)

    def test_laco_verde_grava_a_prova_e_o_aceite_a_le(self):
        base = self.git("rev-parse", "HEAD")
        r = self.fundo()
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        arq = self.d / ".git/folha/ola.prova"
        self.assertTrue(arq.exists(), "o fundo do laço verde não gravou .git/folha/ola.prova")
        prova = arq.read_text().split()
        self.assertEqual(prova[0], "verde", prova)
        self.assertRegex(prova[2], r"^[0-9a-f]{40}$")
        self.git("checkout", "-q", "-f", "task/ola")  # o que o laço fechou verde, sem o carimbo que o inplace deixa solto
        self.assertEqual(prova[1], self.git("rev-parse", "task/ola:" + self.spec))  # o contrato do commit que o aceite julga
        self.assertEqual(self.git("rev-parse", "HEAD^{tree}"), prova[2])
        um, dois, rc, saida = self.aceite(base)
        self.assertEqual(rc, 0, saida)
        self.assertEqual((um, dois), (1, 0), saida)
        self.assertIn(REUSO, saida)

    def test_laco_vermelho_nao_grava_prova(self):
        r = self.fundo(acao="")  # o motor não muda nada: o eval falha e o laço não fecha verde
        self.assertNotEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertFalse((self.d / ".git/folha/ola.prova").exists(), "o fundo gravou prova de um laço vermelho")

    def test_prova_forjada_nao_sobrevive_ao_laco(self):
        """Guarda: o fundo apaga `.git/folha/ola.prova` antes de abrir o laço, então uma prova escrita antes ou durante o
        laço some num laço vermelho e é sobrescrita pela prova real num laço verde."""
        for caso, acao in (("laço vermelho", ""), ("laço verde", ACERTA)):
            with self.subTest(caso):
                self.novo()
                self.prova_crua("forjada\n")  # a prova que um WORKER escreveria à mão
                r = self.fundo(acao=acao)
                arq = self.d / ".git/folha/ola.prova"
                if acao:
                    self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
                    txt = arq.read_text()
                    self.assertNotIn("forjada", txt, "a prova forjada sobreviveu ao laço verde: não foi sobrescrita")
                    self.assertEqual(txt.split()[0], "verde", txt)
                else:
                    self.assertNotEqual(r.returncode, 0, r.stdout + r.stderr)
                    self.assertFalse(arq.exists(), "a prova forjada sobreviveu ao laço vermelho: o fundo não a apagou")


if __name__ == "__main__":
    unittest.main()
