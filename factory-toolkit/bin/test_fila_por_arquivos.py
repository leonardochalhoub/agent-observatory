#!/usr/bin/env python3
"""Prova do gate de escrita por caminhos com processos e repos temporários.

O gate é executado como processo filho: a suíte observa início, espera, saída e
mensagens reais, sem substituir as rubricas de ``vaga.py`` ou ``folha.py``.
"""
import json
import os
import shutil
import signal
import subprocess
import sys
import tempfile
import time
import unittest
from pathlib import Path
from unittest.mock import patch

RAIZ = Path(__file__).resolve().parent.parent
VAGA = RAIZ / "bin" / "vaga.py"
FOLHA = RAIZ / "bin" / "folha.py"
PRAZO = 8

sys.path.insert(0, str(RAIZ / "bin"))
from test_folha import Base as BaseFolha  # noqa: E402
sys.path.remove(str(RAIZ / "bin"))


class GatePorArquivos(unittest.TestCase):
    def setUp(self):
        self.tmp = Path(tempfile.mkdtemp(prefix="gate-caminhos-"))
        self.addCleanup(shutil.rmtree, self.tmp, True)
        self.processos = []
        self.addCleanup(self._limpa_processos)
        self.env = {k: v for k, v in os.environ.items() if not k.startswith(("FABRICA_", "CVG_"))}
        self.env.update({
            "FABRICA_VAGAS_DIR": str(self.tmp / "locks"),
            "FABRICA_VAGAS": "8",
            "FABRICA_VAGAS_PROJETO": "8",
            "FABRICA_VAGA_ESPERA_S": "30",
            "FABRICA_MEMINFO": str(self.tmp / "meminfo"),
            "CVG_HOME": str(RAIZ / ".agents"),
        })
        (self.tmp / "meminfo").write_text("MemTotal: 16000000 kB\nMemAvailable: 16777216 kB\n")

    def _limpa_processos(self):
        for p in self.processos:
            if p.poll() is None:
                try:
                    os.killpg(p.pid, signal.SIGKILL)
                except OSError:
                    pass
                p.wait()
            if hasattr(p, "_saida_arquivo") and not p._saida_arquivo.closed:
                p._saida_arquivo.close()

    def repo(self, nome):
        raiz = self.tmp / nome
        raiz.mkdir()
        git = ["git", "-C", str(raiz), "-c", "user.name=teste", "-c", "user.email=teste@local"]
        subprocess.run([*git, "init", "-q"], check=True, capture_output=True, env=self.env)
        (raiz / "src").mkdir()
        (raiz / "src" / ".gitkeep").write_text("")
        subprocess.run([*git, "add", "src/.gitkeep"], check=True, capture_output=True, env=self.env)
        subprocess.run([*git, "commit", "-q", "--allow-empty", "-m", "init"], check=True,
                       capture_output=True, env=self.env)
        return raiz

    def worktree(self, raiz, nome):
        alvo = self.tmp / nome
        subprocess.run(["git", "-C", str(raiz), "worktree", "add", "-q", "--detach", str(alvo)],
                       check=True, capture_output=True, env=self.env)
        return alvo

    def inicia(self, nome, cwd, lock, liberacao, engine="claude", memoria=None, cmd=None,
               prioridade=False, tempo_fila=30):
        env = dict(self.env)
        env["CVG_CLAUDE_AGENT"] = f"agentspec:{engine}:python-developer"
        env["FABRICA_VAGA_ESPERA_S"] = str(tempo_fila)
        if memoria is not None:
            (self.tmp / "meminfo").write_text(
                f"MemTotal: 16000000 kB\nMemAvailable: {memoria} kB\n")
        payload = cmd or f": > '{liberacao}.started'; while [ ! -e '{liberacao}.release' ]; do sleep 0.03; done"
        saida = (self.tmp / f"{nome}.log").open("w")
        args = [sys.executable, str(VAGA), "--sem-vaga", str(self.tmp / f"{nome}.sem-vaga"),
                "--trava", str(lock)]
        if prioridade:
            args.append("--prioridade-dono")
        p = subprocess.Popen(
            [*args, "--", "sh", "-c", payload],
            cwd=cwd, env=env, stdout=saida, stderr=subprocess.STDOUT, start_new_session=True)
        p._saida_arquivo = saida
        self.processos.append(p)
        return p

    def log(self, nome):
        return (self.tmp / f"{nome}.log").read_text(errors="replace")

    def espera(self, condicao, segundos=PRAZO):
        fim = time.monotonic() + segundos
        while time.monotonic() < fim:
            if condicao():
                return True
            time.sleep(0.03)
        return bool(condicao())

    def entrou(self, nome):
        return self.espera(lambda: (self.tmp / f"{nome}.started").exists())

    def esperando(self, nome):
        return self.espera(lambda: "ESPERANDO VAGA" in self.log(nome))

    def libera(self, nome):
        (self.tmp / f"{nome}.release").touch()

    def termina(self, *nomes):
        for n in nomes:
            self.libera(n)
        for p in self.processos:
            if p.poll() is None:
                p.wait(timeout=PRAZO)
                p._saida_arquivo.close()

    def test_trava_real_serializa_o_mesmo_caminho_em_outra_arvore_e_motor(self):
        repo = self.repo("repo")
        outro = self.worktree(repo, "repo-wt")
        caminho = repo / "src" / "mesmo.py"
        a = self.inicia("a", repo, caminho, self.tmp / "a", "claude")
        self.assertTrue(self.entrou("a"), self.log("a"))
        b = self.inicia("b", outro, caminho, self.tmp / "b", "codex")
        self.assertTrue(self.esperando("b"), self.log("b"))
        self.assertFalse((self.tmp / "b.started").exists(), "o segundo escritor começou antes da entrega")
        self.assertIn(str(caminho), self.log("b"), "a espera deve identificar o caminho conflitante")
        self.assertIn("ocupada", self.log("b"))
        self.assertEqual(a.poll(), None)
        self.termina("a", "b")

    def test_entrega_libera_e_o_gate_retorna_o_esperante_sem_reinvocacao(self):
        repo = self.repo("repo")
        caminho = repo / "src" / "alvo.py"
        self.inicia("ocupante", repo, caminho, self.tmp / "ocupante")
        self.assertTrue(self.entrou("ocupante"))
        self.inicia("espera", repo, caminho, self.tmp / "espera")
        self.assertTrue(self.esperando("espera"))
        self.libera("ocupante")
        self.assertTrue(self.entrou("espera"), self.log("espera"))
        self.termina("ocupante", "espera")

    def test_caminhos_disjuntos_rodam_juntos_com_teto_oito_e_piso_de_memoria(self):
        sys.path.insert(0, str(RAIZ / "bin"))
        try:
            import vaga
            self.assertEqual(8, vaga.VAGAS)
            self.assertEqual(4, vaga.MEM_MIN_GB)
        finally:
            sys.path.remove(str(RAIZ / "bin"))

        repo = self.repo("repo")
        self.assertEqual("8", self.env["FABRICA_VAGAS"])
        a = self.inicia("a", repo, repo / "src" / "a.py", self.tmp / "a")
        b = self.inicia("b", repo, repo / "src" / "b.py", self.tmp / "b")
        self.assertTrue(self.entrou("a") and self.entrou("b"), f"{self.log('a')}\n{self.log('b')}")
        self.termina("a", "b")
        pouca = self.inicia("pouca", repo, repo / "src" / "c.py", self.tmp / "pouca",
                            memoria=1024, tempo_fila=0.4)
        self.assertTrue(self.esperando("pouca"), self.log("pouca"))
        self.assertIn("memória", self.log("pouca"))
        self.assertFalse((self.tmp / "pouca.started").exists())
        pouca.wait(timeout=PRAZO)
        self.assertEqual(69, pouca.returncode)

    def test_relogio_real_da_folha_desconta_tempo_de_espera(self):
        sys.path.insert(0, str(RAIZ / "bin"))
        try:
            import folha
            inicio = "2026-12-26T12:00:00+00:00"
            estado = {"inicio": inicio, "estimate_min": 10, "espera_vaga_s": 480}
            agora = folha.datetime.datetime.fromisoformat(inicio) + folha.datetime.timedelta(seconds=540)
            # A rubrica real calcula 11:00 transcorridos menos 8:00 de espera.
            desempenho = self.tmp / "desempenho-relogio"
            desempenho.mkdir()
            with patch.dict(os.environ, {"FABRICA_DESEMPENHO_DIR": str(desempenho)}):
                self.assertEqual(1140, folha.sobra_da_folha(estado, agora))
        finally:
            sys.path.remove(str(RAIZ / "bin"))

    def test_fim_de_processo_libera_a_trava_para_o_seguinte(self):
        repo = self.repo("repo")
        caminho = repo / "src" / "alvo.py"
        self.inicia("pausada", repo, caminho, self.tmp / "pausada")
        self.assertTrue(self.entrou("pausada"))
        # Uma folha encerrada pelo gate libera a posse via kernel antes da próxima começar.
        pausada = next(p for p in self.processos if p is not None)
        os.killpg(pausada.pid, signal.SIGTERM)
        pausada.wait(timeout=PRAZO)
        self.inicia("seguinte", repo, caminho, self.tmp / "seguinte")
        self.assertTrue(self.entrou("seguinte"), self.log("seguinte"))
        self.termina("seguinte")

    def test_rubricas_reais_de_preflight_e_vagas_sao_importaveis(self):
        sys.path.insert(0, str(RAIZ / "bin"))
        try:
            import folha
            texto = "---\nid: exemplo\ntouches_paths: [bin/vaga.py]\ncreates_paths: []\ntests:\n---\n"
            erros = folha.problemas_de_teste(texto)
            self.assertTrue(erros)
            self.assertIn("tests:", erros[0])
            spec = (RAIZ / "tasks" / "T-20261227-fila-por-arquivos-c2.md").read_text()
            self.assertEqual([], folha.problemas_de_teste(spec),
                             "tests.na é legítimo para eval protegido em Do-Not-Touch")
            self.assertTrue(VAGA.is_file() and FOLHA.is_file())
        finally:
            sys.path.remove(str(RAIZ / "bin"))


SPEC_FOLHA = """---
id: T-20261226-fila-{slug}
title: "Folha {slug}"
titulo: "Folha {slug}"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 1
agent: any
touches_paths: [src/compartilhado.py]
creates_paths: []
created: 2026-12-26T00:00:00Z
priority: P1
severity: feature
signed_off: true
signed_off_by: supervisor:fixture
signed_off_at: 2026-12-26T00:00:00Z
tests:
  na: "o cvg dublê estaciona antes do eval"
---

## Pedido do dono
Serializar escrita em src/compartilhado.py.

## Goal
Provar reserva automática.

## Behavior
- **B-1** — folhas com o mesmo caminho esperam [pedido: "escrita em src/compartilhado.py"]

## Bordas
- entrada: duas worktrees (eval_1)
- legado: n/a — sem arquivo antigo
- colisao: caminho igual (eval_1)
- tempo: espera excluída (eval_1)
- falha: entrega libera (eval_1)
- real: n/a — cvg dublado; folha e vaga reais

## Papéis
- supervisor: Ada | agentspec:architect:genai-architect
- worker: Nina | agentspec:data-engineering:sql-optimizer
- juiz: Vera | agentspec:python:code-reviewer

## Success Criteria
```bash
eval_1() {{ true; }}
```

## Do-Not-Touch
- (none)
"""


class FolhasReais(BaseFolha):
    """Folhas em worktrees reais, com somente o executável cvg dublado."""

    def setUp(self):
        super().setUp()
        self.eventos = Path(self.t.name, "cvg-events")
        self.eventos.mkdir()
        self.env.update(CVG_CLAUDE_AGENT="agentspec:python:python-developer",
                        CVG_HOME=str(RAIZ / ".agents"), CVG_EVENTS=str(self.eventos),
                        HOME=str(Path(self.t.name, "home")))
        script = "\n".join([
            'issue=""',
            'while [ "$#" -gt 0 ]; do',
            '  if [ "$1" = "--issue" ]; then shift; issue="$1"; fi',
            '  shift',
            'done',
            'slug=${issue##*/}',
            'slug=${slug%.md}',
            'slug=${slug#T-20261226-fila-}',
            'printf "start\\n" >> "$CVG_EVENTS/$slug.starts"',
            'printf "%s\\n" "$$" > "$CVG_EVENTS/$slug.pid"',
            'if [ "$slug" = "depois-ok" ]; then',
            '  anterior="$(cat "$CVG_EVENTS/aguarda-ok.pid")"',
            '  if kill -0 "$anterior" 2>/dev/null; then printf "alive\\n" > "$CVG_EVENTS/$slug.prior-alive"; else printf "dead\\n" > "$CVG_EVENTS/$slug.prior-alive"; fi',
            '  awk \'{print $3}\' "/proc/$anterior/stat" > "$CVG_EVENTS/$slug.prior-state"',
            '  wc -l < "$CVG_EVENTS/aguarda-ok.pulses" > "$CVG_EVENTS/$slug.prior-pulses"',
            'fi',
            ': > "$CVG_EVENTS/$slug.started"',
            'while [ ! -e "$CVG_EVENTS/$slug.release" ]; do',
            '  printf "pulse\\n" >> "$CVG_EVENTS/$slug.pulses"',
            '  sleep 0.03',
            'done',
            ': > "$CVG_EVENTS/$slug.done"',
            'exit 0',
        ])
        self.falso("cvg", script)
        self.slugs = set()
        self.entradas = []
        self.addCleanup(self.libera_tudo)
        self.addCleanup(self.limpa_entradas)

    def escreve_specs(self, *slugs):
        for slug in slugs:
            rel = self.issue(slug)
            p = Path(self.d, rel)
            p.parent.mkdir(parents=True, exist_ok=True)
            p.write_text(SPEC_FOLHA.format(slug=slug))
            self.slugs.add(slug)
        self.git("add", "cvg/tasks")
        self.git("commit", "-q", "-m", "fixtures de fila")

    def issue(self, slug):
        return f"cvg/tasks/T-20261226-fila-{slug}.md"

    def worktree(self, nome):
        alvo = Path(self.t.name, f"wt-{nome}")
        subprocess.run(["git", "worktree", "add", "-q", "--detach", str(alvo)], cwd=self.d,
                       env=self.env, check=True, capture_output=True)
        return alvo

    def estado(self, arvore, slug):
        common = subprocess.run(["git", "rev-parse", "--git-common-dir"], cwd=arvore, check=True,
                                text=True, stdout=subprocess.PIPE).stdout.strip()
        return Path(arvore, common).resolve() / "folha" / f"fila-{slug}.json"

    def inicia(self, arvore, slug):
        r = subprocess.run([sys.executable, FOLHA, "inicio", self.issue(slug)], cwd=arvore, env=self.env,
                           text=True, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, timeout=20)
        self.assertEqual(0, r.returncode, r.stdout)
        return self.estado(arvore, slug)

    def inicia_pendente(self, arvore, slug):
        log = Path(self.t.name, f"{slug}.inicio.log")
        saida = log.open("w")
        env = {**self.env, "PYTHONUNBUFFERED": "1"}
        p = subprocess.Popen([sys.executable, FOLHA, "inicio", self.issue(slug)], cwd=arvore, env=env,
                             stdout=saida, stderr=subprocess.STDOUT, start_new_session=True)
        p._saida_arquivo = saida
        self.entradas.append(p)
        return self.estado(arvore, slug), p, log

    def fecha(self, arvore, slug):
        return subprocess.run([sys.executable, FOLHA, "fim", self.issue(slug)], cwd=arvore, env=self.env,
                              text=True, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, timeout=20)

    def operacao_publica(self, arvore, acao, slug, opcao):
        r = subprocess.run([sys.executable, FOLHA, acao, self.issue(slug), opcao], cwd=arvore,
                           env=self.env, text=True, stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
                           timeout=20)
        self.assertEqual(0, r.returncode, r.stdout)
        return r.stdout

    def roda(self, arvore, slug, espera=0.25):
        r = subprocess.run([sys.executable, FOLHA, "fundo", f"fila-{slug}", "--espera", str(espera),
                            "--de-novo", "--", "cvg", "loop", "--issue", self.issue(slug),
                            "--agent", "claude", "--model", "haiku", "--effort", "high"],
                           cwd=arvore, env=self.env, text=True, stdout=subprocess.PIPE,
                           stderr=subprocess.STDOUT, timeout=20)
        self.assertIn("FUNDO=RODANDO", r.stdout, r.stdout)
        return r.stdout

    def espera_evento(self, slug, evento, timeout=PRAZO):
        caminho = self.eventos / f"{slug}.{evento}"
        fim = time.monotonic() + timeout
        while time.monotonic() < fim:
            if caminho.exists():
                return True
            time.sleep(0.03)
        return caminho.exists()

    @staticmethod
    def espera(condicao, timeout=PRAZO):
        fim = time.monotonic() + timeout
        while time.monotonic() < fim:
            if condicao():
                return True
            time.sleep(0.03)
        return bool(condicao())

    def espera_saida(self, log, conteudo, timeout=PRAZO):
        def contem():
            return log.exists() and conteudo in log.read_text(errors="replace")
        return self.espera(contem, timeout)

    @staticmethod
    def esperando(saida):
        return "ESPERANDO" in saida

    def libera(self, slug):
        (self.eventos / f"{slug}.release").touch()

    def folga(self, estado):
        sys.path.insert(0, str(RAIZ / "bin"))
        try:
            import folha
            return folha.sobra_da_folha(json.loads(estado.read_text()), folha.agora())
        finally:
            sys.path.remove(str(RAIZ / "bin"))

    def nascimentos(self, slug):
        arq = self.eventos / f"{slug}.starts"
        return arq.read_text().splitlines() if arq.exists() else []

    def pulsos(self, slug):
        arq = self.eventos / f"{slug}.pulses"
        return arq.read_text().splitlines() if arq.exists() else []

    @staticmethod
    def estado_processo(pid):
        try:
            campos = Path(f"/proc/{pid}/stat").read_text().rsplit(")", 1)[1].split()
        except (OSError, IndexError):
            return ""
        return campos[0] if campos else ""

    def libera_tudo(self):
        for slug in getattr(self, "slugs", ()):
            self.libera(slug)
            pidfile = self.eventos / f"{slug}.pid"
            if pidfile.exists():
                try:
                    os.kill(int(pidfile.read_text()), signal.SIGCONT)
                except (OSError, ValueError):
                    pass
        fim = time.monotonic() + 10
        while time.monotonic() < fim:
            iniciadas = [s for s in getattr(self, "slugs", ()) if (self.eventos / f"{s}.started").exists()]
            if all((self.eventos / f"{s}.done").exists() for s in iniciadas):
                break
            time.sleep(0.05)
        common = Path(self.d, self.git("rev-parse", "--git-common-dir")).resolve()
        for slug in getattr(self, "slugs", ()):
            for pidfile in (common / "folha").glob(f"fila-{slug}-*/pid") if (common / "folha").is_dir() else ():
                try:
                    os.killpg(int(pidfile.read_text()), signal.SIGKILL)
                except (OSError, ValueError):
                    pass

    def limpa_entradas(self):
        for p in self.entradas:
            if p.poll() is None:
                try:
                    os.killpg(p.pid, signal.SIGKILL)
                except OSError:
                    pass
                p.wait()
            if not p._saida_arquivo.closed:
                p._saida_arquivo.close()

    def test_duas_folhas_em_worktrees_compartilham_caminho_e_retoma_sem_novo_comando(self):
        self.escreve_specs("alpha", "beta")
        arvore_a = self.worktree("a")
        arvore_b = self.worktree("b")
        self.inicia(arvore_a, "alpha")
        self.roda(arvore_a, "alpha")
        self.assertTrue(self.espera_evento("alpha", "started"))
        estado_beta, inicio_beta, log_beta = self.inicia_pendente(arvore_b, "beta")
        def inicio_respondeu():
            return (estado_beta.exists() or inicio_beta.poll() is not None or
                    (log_beta.exists() and "ESPERANDO" in log_beta.read_text(errors="replace")))
        self.assertTrue(self.espera(inicio_respondeu),
                        "inicio beta não respondeu nem criou relógio")
        self.assertFalse(estado_beta.exists(), "a folha pendente não pode ganhar relógio antes da reserva")
        self.assertIsNone(inicio_beta.poll(), "inicio deve permanecer na fila sem novo comando")
        self.assertTrue(self.espera_saida(log_beta, "ESPERANDO"), log_beta.read_text(errors="replace"))
        saida_beta = log_beta.read_text(errors="replace")
        self.assertIn("src/compartilhado.py", saida_beta)
        self.assertIn("alpha", saida_beta)

        self.libera("alpha")
        self.assertTrue(self.espera_evento("alpha", "done"), "o processo cvg precisa terminar antes do fechamento")
        time.sleep(0.3)
        self.assertIsNone(inicio_beta.poll(), "fim do filho cvg não confirma a entrega da folha")
        self.assertFalse(estado_beta.exists(), "o relógio beta continua fechado até folha.py fim")

        fim_alpha = self.fecha(arvore_a, "alpha")
        self.assertEqual(0, fim_alpha.returncode, fim_alpha.stdout)
        self.assertEqual(0, inicio_beta.wait(timeout=PRAZO), log_beta.read_text(errors="replace"))
        self.assertTrue(estado_beta.exists(), "a entrega de alpha libera inicio beta automaticamente")
        self.roda(arvore_b, "beta")
        self.assertTrue(self.espera_evento("beta", "started"), "beta precisa ligar depois que inicio saiu da fila")
        self.libera("beta")
        self.assertTrue(self.espera_evento("beta", "done"))
        self.assertEqual(["start"], self.nascimentos("beta"), "a retomada deve continuar o mesmo ciclo, sem abrir outro")

    def test_pausa_estaciona_executor_vivo_e_retoma_mesmo_processo_apos_ok_e_entrega(self):
        self.escreve_specs("aguarda-ok", "depois-ok")
        ocupante = self.worktree("ocupante")
        esperante = self.worktree("esperante")
        self.inicia(ocupante, "aguarda-ok")
        self.roda(ocupante, "aguarda-ok")
        self.assertTrue(self.espera_evento("aguarda-ok", "started"), "cvg dublê não iniciou aguarda-ok")
        pid = int((self.eventos / "aguarda-ok.pid").read_text())
        self.assertTrue(self.espera(lambda: len(self.pulsos("aguarda-ok")) > 0), "aguarda-ok não emitiu pulsos")
        estado_depois, inicio_depois, log_depois = self.inicia_pendente(esperante, "depois-ok")
        def inicio_respondeu():
            return (estado_depois.exists() or inicio_depois.poll() is not None or
                    (log_depois.exists() and "ESPERANDO" in log_depois.read_text(errors="replace")))
        self.assertTrue(self.espera(inicio_respondeu), "inicio depois-ok não respondeu nem criou relógio")
        self.assertFalse(estado_depois.exists(), "a folha pendente não pode ganhar relógio antes da reserva")
        self.assertIsNone(inicio_depois.poll(), "inicio deve permanecer na fila sem novo comando")
        self.assertTrue(self.espera_saida(log_depois, "ESPERANDO"), log_depois.read_text(errors="replace"))
        self.operacao_publica(ocupante, "pausa", "aguarda-ok", "--aguarda-ok")
        self.assertEqual(0, inicio_depois.wait(timeout=PRAZO), log_depois.read_text(errors="replace"))
        self.assertTrue(estado_depois.exists(), "a pausa deve liberar inicio depois-ok")
        self.roda(esperante, "depois-ok")
        self.assertTrue(self.espera_evento("depois-ok", "started"), "cvg dublê não iniciou depois-ok")
        self.assertEqual("alive", (self.eventos / "depois-ok.prior-alive").read_text().strip(),
                         "o executor pausado continua vivo quando o próximo escritor começa")
        self.assertIn((self.eventos / "depois-ok.prior-state").read_text().strip(), ("T", "t"),
                      "o próximo escritor só começa depois de o executor anterior estar estacionado")
        pulsos_pausados = int((self.eventos / "depois-ok.prior-pulses").read_text())
        self.assertEqual(pulsos_pausados, len(self.pulsos("aguarda-ok")), "o executor pausado deixou de emitir pulsos")
        time.sleep(0.3)
        self.assertEqual(pulsos_pausados, len(self.pulsos("aguarda-ok")), "os pulsos não avançam durante a pausa")
        self.assertFalse((self.eventos / "aguarda-ok.release").exists(), "a posse foi liberada pela pausa, não por entrega")
        self.assertFalse(self.espera_evento("aguarda-ok", "done", timeout=0.3), "a mesma execução deve permanecer pausada")
        self.operacao_publica(ocupante, "retoma", "aguarda-ok", "--ok-do-dono")
        self.assertIn(self.estado_processo(pid), ("T", "t"), "OK não retoma enquanto depois-ok possui o caminho")
        pulsos_pausados = len(self.pulsos("aguarda-ok"))
        time.sleep(0.3)
        self.assertEqual(pulsos_pausados, len(self.pulsos("aguarda-ok")), "OK deve esperar a liberação do ocupante")
        self.libera("depois-ok")
        self.assertTrue(self.espera_evento("depois-ok", "done"), "o filho do ocupante precisa terminar")
        time.sleep(0.3)
        self.assertIn(self.estado_processo(pid), ("T", "t"), "fim do filho não retoma a folha pausada")
        self.assertEqual(pulsos_pausados, len(self.pulsos("aguarda-ok")), "o fechamento ainda não foi confirmado")
        fim_depois = self.fecha(esperante, "depois-ok")
        self.assertEqual(0, fim_depois.returncode, fim_depois.stdout)
        self.assertTrue(self.espera(lambda: len(self.pulsos("aguarda-ok")) > pulsos_pausados),
                        "a execução pausada retoma após fechar o ocupante")
        self.assertNotIn(self.estado_processo(pid), ("T", "t"), "o mesmo executor volta a executar")
        self.assertEqual(pid, int((self.eventos / "aguarda-ok.pid").read_text()))
        self.assertEqual(["start"], self.nascimentos("aguarda-ok"), "retomar não abre outro executor")
        self.libera("aguarda-ok")

    def test_prioridade_do_dono_ordena_dois_esperantes_sem_preemptar_ativo(self):
        self.escreve_specs("ativo", "comum", "dono-prioritario")
        arvore_ativo = self.worktree("ativo")
        arvore_comum = self.worktree("comum")
        arvore_prioritaria = self.worktree("prioritario")
        self.inicia(arvore_ativo, "ativo")
        self.roda(arvore_ativo, "ativo")
        self.assertTrue(self.espera_evento("ativo", "started"))
        estado_comum, inicio_comum, log_comum = self.inicia_pendente(arvore_comum, "comum")
        estado_prioritario, inicio_prioritario, log_prioritario = self.inicia_pendente(
            arvore_prioritaria, "dono-prioritario")
        def prova_visivel(estado, inicio, log):
            return (estado.exists() or inicio.poll() is not None or
                    (log.exists() and "ESPERANDO" in log.read_text(errors="replace")))
        self.assertTrue(self.espera(lambda: prova_visivel(estado_comum, inicio_comum, log_comum)),
                        "inicio comum não respondeu nem criou relógio")
        self.assertTrue(self.espera(lambda: prova_visivel(estado_prioritario, inicio_prioritario, log_prioritario)),
                        "inicio prioritário não respondeu nem criou relógio")
        self.assertFalse(estado_comum.exists(), "comum não pode ganhar relógio enquanto ativo possui o caminho")
        self.assertFalse(estado_prioritario.exists(), "prioritário não pode ganhar relógio enquanto ativo possui o caminho")
        self.assertIsNone(inicio_comum.poll(), "inicio comum deve permanecer na fila")
        self.assertIsNone(inicio_prioritario.poll(), "inicio prioritário deve permanecer na fila")
        self.assertTrue(self.espera_saida(log_comum, "ESPERANDO"), log_comum.read_text(errors="replace"))
        self.assertTrue(self.espera_saida(log_prioritario, "ESPERANDO"), log_prioritario.read_text(errors="replace"))
        self.operacao_publica(arvore_prioritaria, "prioriza", "dono-prioritario", "--dono")
        self.assertFalse((self.eventos / "ativo.release").exists(), "prioridade não pode preemptar o ativo")
        self.libera("ativo")
        self.assertTrue(self.espera_evento("ativo", "done"), "o processo ativo precisa terminar")
        self.assertIsNone(inicio_comum.poll(), "comum continua esperando até folha.py fim")
        self.assertIsNone(inicio_prioritario.poll(), "prioritário continua esperando até folha.py fim")
        self.assertFalse(estado_comum.exists(), "comum continua sem relógio até a entrega")
        self.assertFalse(estado_prioritario.exists(), "prioritário continua sem relógio até a entrega")
        fim_ativo = self.fecha(arvore_ativo, "ativo")
        self.assertEqual(0, fim_ativo.returncode, fim_ativo.stdout)
        self.assertEqual(0, inicio_prioritario.wait(timeout=PRAZO), log_prioritario.read_text(errors="replace"))
        self.assertTrue(estado_prioritario.exists(), "a entrega deve abrir o relógio prioritário")
        self.roda(arvore_prioritaria, "dono-prioritario")
        self.assertTrue(self.espera_evento("dono-prioritario", "started"))
        self.assertIsNone(inicio_comum.poll(), "comum ainda aguarda o dono prioritário")
        self.assertFalse(estado_comum.exists(), "comum segue sem relógio enquanto prioritário possui o caminho")
        self.libera("dono-prioritario")
        self.assertTrue(self.espera_evento("dono-prioritario", "done"))
        self.assertIsNone(inicio_comum.poll(), "comum continua esperando até fechar prioritário")
        self.assertFalse(estado_comum.exists(), "comum segue sem relógio até a entrega prioritária")
        fim_prioritario = self.fecha(arvore_prioritaria, "dono-prioritario")
        self.assertEqual(0, fim_prioritario.returncode, fim_prioritario.stdout)
        self.assertEqual(0, inicio_comum.wait(timeout=PRAZO), log_comum.read_text(errors="replace"))
        self.assertTrue(estado_comum.exists(), "a entrega prioritária deve liberar inicio comum")
        self.roda(arvore_comum, "comum")
        self.assertTrue(self.espera_evento("comum", "started"))
        self.libera("comum")
        self.assertTrue(self.espera_evento("comum", "done"))
        self.assertEqual(["start"], self.nascimentos("comum"), "comum deve nascer uma única vez")

if __name__ == "__main__":
    unittest.main(verbosity=2)
