#!/usr/bin/env python3
"""Vigia, tarefa 314, parte 1 (vigia-etapa): cobra a ETAPA que passa de 1,25 x a referência, nunca o tempo da tarefa
(R-1, R-2, R-3, R-6, R-7; A-1, A-2, A-3, A-6, A-7).

Hermético como o test_vigia.py: pastas temporárias, `orca` falso, sem modelo (menos a classe Modelo, com `claude`
falso). Dados inventados ("Loja Aurora", tarefas 81 a 90). Só mata os processos que cria."""
import json, os, signal, subprocess, sys, unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import test_vigia as tv  # noqa: E402  (Caso: repo, orca falso, ambiente; ha() lê tv.AGORA, trocado no setUp)
import test_vigia_chama as tc  # noqa: E402  (Chama: claude falso)

FOLHA = "T-20261224-passo"  # o registro de agora leva o nome da spec; o estado da folha, o slug sem a data
CASCA = 'f=$1; shift; "$@"; echo $? > "$f.tmp"; mv "$f.tmp" "$f"'  # a casca do `folha.py fundo`
FIXA = "Se for parar um laço, guarde o código dele antes."
# histórico de 1 s e etapa de segundos, para o teste vencer sem esperar
SEM_PISO = {"FABRICA_VIGIA_ETAPA_MIN_S": "0", "FABRICA_VIGIA_ETAPA_COBRA_S": "0"}
ANEXO = {"type": "attachment", "attachment": {"type": "hook_success"}}  # linha de anexo: sem message nem timestamp
PROIBIDAS = ("aceitar", "marcar pronto", "apagar", "interromper", "encerrar", "estacionar", "sem mergear",
             "parar o passo", "recomeçar")
SPEC = """---
id: T-20261224-passo
titulo: "Caixa da Loja Aurora"
effort: S
touches_paths:
  - src/components/caixa.tsx
tests:
  paths: [tests/e2e/caixa.spec.ts]
---
Papel: worker Caio | agentspec:python:python-developer.

## Success Criteria

```bash
npx playwright test tests/e2e/loja.spec.ts
```

## Exit Check

```bash
npx playwright test tests/e2e/loja.spec.ts
```
"""


def mata_grupo(pid):
    try:
        os.killpg(pid, signal.SIGKILL)
    except OSError:
        pass


class Base:
    """Fixtures da etapa; misturada com tv.Caso ou tc.Chama."""

    def arq(self):
        return self.vigia / "ordens" / f"{self.SESSAO}.md"

    def texto(self):
        """O que foi cobrado: a ordem e o que foi calado (silencios.jsonl); vazio sem cobrança nenhuma."""
        return self.ordem() or ""

    def tarefa(self, n=81, minutos=10, previsto=60):
        self.estimativa(n, tv.ha(minutes=minutos), previsto=previsto, sessao=self.SESSAO)
        self.item(n)
        self.conversa(tv.ha(seconds=10), sessao=self.SESSAO)
        self.commit(tv.ha(seconds=30))

    def folha_de(self, estimativa=20, slug="passo"):
        super().folha(slug, self.SESSAO, inicio=tv.ha(minutes=5))  # início recente: o ciclo (outro sinal) não sai aqui
        arq = self.repo / ".git" / "folha" / f"{slug}.json"
        arq.write_text(json.dumps({**json.loads(arq.read_text()), "estimate_min": estimativa}))

    def processo(self, argv, sessao=None):
        """Processo da sessão (grupo próprio, morto no fim)."""
        env = {"PATH": os.environ["PATH"]}
        if sessao:
            env["CLAUDE_CODE_SESSION_ID"] = sessao
        p = subprocess.Popen(argv, env=env, stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL,
                             stderr=subprocess.DEVNULL, start_new_session=True, cwd=self.t)
        self.procs.append(p)
        self.addCleanup(mata_grupo, p.pid)
        return p

    def comando(self, linha):
        """Comando vivo da sessão, como o /proc o mostra (`exec -a`)."""
        return self.processo(["bash", "-c", 'exec -a "$0" sleep 600', linha], self.SESSAO)

    def registro(self, pid, minutos, etapa="testando", folha=FOLHA, **extra):
        """<pid>.json de agora, como o vaga.py o grava, com o `desde` há `minutos`."""
        self.agora.mkdir(parents=True, exist_ok=True)
        dados = {"pid": pid, "nasceu": tv.nascimento(pid), "etapa": etapa, "desde": tv.iso(tv.ha(minutes=minutos)),
                 "folha": folha, "titulo": "Caixa", "projeto": "loja-aurora", "pasta": str(self.repo),
                 "supervisor": self.SESSAO, "worker": "Caio", "especialista": "agentspec:python:python-developer"}
        (self.agora / f"{pid}.json").write_text(json.dumps({**dados, **extra}))

    def etapa(self, minutos, etapa="testando", **extra):
        p = self.processo(["sleep", "600"])
        self.registro(p.pid, minutos, etapa, **extra)
        return p

    def historico(self, tipo, segundos):
        with (self.t / "etapas.jsonl").open("a") as f:  # ao lado da pasta de agora, nunca dentro dela
            for s in segundos:
                f.write(json.dumps({"tipo": tipo, "etapa": "x", "s": s, "desde": "2026-12-24T10:00:00Z",
                                    "fim": "2026-12-24T10:00:00Z", "folha": None, "projeto": "loja-aurora"}) + "\n")

    def etapas(self, tipo=None):
        arq = self.t / "etapas.jsonl"
        linhas = [json.loads(l) for l in arq.read_text().splitlines()] if arq.exists() else []
        return [l for l in linhas if tipo in (None, l["tipo"])]

    def marca(self):
        arq = self.vigia / "memoria.json"
        return arq.stat().st_mtime_ns if arq.exists() else None

    def gira(self, voltas=2, **extra):
        """Liga o Vigia por `voltas` rodadas inteiras (cada uma regrava memoria.json): condição, não tempo fixo."""
        self.liga(True)
        visto = self.marca()
        p = self.sobe(**({"FABRICA_VIGIA_CICLO_S": "1"} | extra))
        for _ in range(voltas):
            self.assertTrue(self.espera(lambda: self.marca() != visto, 30), "o laço não rodou")
            visto = self.marca()
        p.terminate()
        p.wait(timeout=10)

    def respondida(self, minutos=3):
        (self.vigia / "ordens").mkdir(parents=True, exist_ok=True)
        (self.vigia / "ordens" / f"{self.SESSAO}.lida").write_text(tv.iso(tv.ha(minutes=minutos)) + "\nfiz\n")

    def sem_tempo(self):
        self.assertNotIn("passou do previsto", self.texto())


class Etapa(Base, tv.Caso):
    SESSAO = f"E{os.getpid()}"

    def test_a1_tarefa_atrasada_com_etapas_em_dia_nao_cobra(self):
        self.tarefa(81, minutos=120, previsto=10)  # a tarefa inteira passou 12 x do previsto
        self.folha_de(20)
        self.etapa(5)
        self.assertNotIn("tempo", [s for d in self.mede() for s in d["sinais"]])
        self.gira()
        self.assertEqual(self.texto(), "", self.texto())

    def test_a2_previsto_20_aos_24_nada_aos_26_uma_e_so_uma(self):
        self.tarefa(82)
        self.folha_de(20)
        p = self.etapa(24, tela=True)  # tela: 2 pontos (25 min) na tabela, então vale a folha, o menor
        self.gira()
        self.assertEqual(self.texto(), "", "aos 24 de 20 previstos (menos de 25%): nada")
        self.registro(p.pid, 26, tela=True)
        self.gira()
        primeira = self.texto()
        self.assertEqual(primeira.count("motivo: passou do previsto"), 1)
        self.assertEqual(primeira.count("Etapa testando"), 1)
        self.assertRegex(primeira, r"WORKER Caio: 2[67] min; previsto 20 min \(estimativa da folha\)")
        self.respondida()
        self.gira()  # a mesma etapa segue viva: nenhuma nova
        self.assertEqual(self.texto(), primeira)
        self.assertTrue((self.vigia / "ordens" / f"{self.SESSAO}.lida").exists(), "ordem nova apagaria o .lida")

    def test_etapa_nova_cobra_de_novo(self):
        self.tarefa(82)
        self.folha_de(20)
        p = self.etapa(30)
        self.gira()
        self.respondida()
        self.registro(p.pid, 40, etapa="escrevendo")  # outra etapa do mesmo processo
        self.gira()
        self.assertIn("Etapa escrevendo", self.texto())
        self.assertFalse((self.vigia / "ordens" / f"{self.SESSAO}.avisada").exists(),
                         "etapa nova é fato novo: a conversa dona ainda é cobrada por ela")

    def test_a3_rodada_de_telas_traz_os_numeros(self):
        self.tarefa(83)
        self.folha_de(60)
        (self.repo / "cvg/tasks").mkdir(parents=True)
        (self.repo / f"cvg/tasks/{FOLHA}.md").write_text(SPEC)
        (self.repo / "tests/e2e").mkdir(parents=True)
        (self.repo / "tests/e2e/loja.spec.ts").write_text("test('a', f)\ntest('b', f)\ntest('c', f)\n")
        (self.repo / "tests/e2e/caixa.spec.ts").write_text("  it('d', f)\n  test('e', f)\n")
        self.historico("rodada-testes-tela", [m * 60 for m in range(10, 22)])  # 12 casos: 10 a 21 min
        self.historico("rodada-testes-unidade", [9000] * 12)  # outro tipo não entra na conta
        self.etapa(30, tela=True)
        self.comando("npx playwright test tests/e2e/loja.spec.ts")
        self.gira()
        texto = self.texto()
        self.assertIn(f"Etapa testando (Rodada de testes de tela) da folha {FOLHA}, WORKER Caio", texto)
        self.assertRegex(texto, r"3[01] min; previsto 15 min \(mediana de 12 casos\)")
        self.assertIn("Do tipo: mediana 15, p90 19, p99 20, 12 casos.", texto)
        self.assertIn("Passou do p99", texto)
        self.assertRegex(texto, r"Agora: npx playwright test tests/e2e/loja\.spec\.ts há \d+ min\.")
        self.assertRegex(texto, r"Testes: 5 casos em 2 arquivos; \d+ arquivos mudados\.")
        self.assertIn("O que está rodando termina", texto)
        self.assertIn(FIXA, texto)
        for proibida in PROIBIDAS:
            self.assertNotIn(proibida, texto.lower())

    def test_menos_de_10_casos_mostra_mediana_maior_e_n(self):  # lição 097
        self.tarefa(84)
        self.folha_de(600)  # com 5 casos ou mais vale a mediana, não a folha
        self.historico("rodada-testes-unidade", [600, 600, 600, 600, 1200, 1200])
        self.etapa(16)
        self.gira()
        texto = self.texto()
        self.assertIn("previsto 10 min (mediana de 6 casos)", texto)
        self.assertIn("Do tipo: mediana 10, maior 20, 6 casos.", texto)
        self.assertIn("Acima da mediana", texto)
        self.assertNotIn("p90", texto)
        self.assertNotIn("p99", texto)

    def test_pedaco_de_poucos_segundos_nao_baixa_a_mediana(self):  # a passagem entre duas etapas não é caso
        self.tarefa(84)
        self.folha_de(20)
        self.historico("rodada-testes-unidade", [8, 11, 12, 18, 29] + [600] * 5)  # de verdade, o tipo leva 10 min
        p = self.etapa(12)
        self.gira()
        self.assertEqual(self.texto(), "", "12 min de 10 são 20% a mais: nada")
        self.registro(p.pid, 13)
        self.gira()
        self.assertIn("previsto 10 min (mediana de 5 casos)", self.texto())

    def test_sem_historico_o_previsto_vem_do_tipo_quando_menor_que_o_da_folha(self):
        self.tarefa(82)
        self.folha_de(60)
        p = self.etapa(17)  # rodada de testes de unidade: 1 ponto na tabela, 15 min na régua
        self.gira()
        self.assertEqual(self.texto(), "", "17 de 15 min são 13% a mais: nada")
        self.registro(p.pid, 19)
        self.gira()
        self.assertRegex(self.texto(), r"(19|20) min; previsto 15 min \(tabela de tipos, 1 ponto\)")

    def test_tipo_de_2_pontos_tem_previsto_de_25_min(self):
        self.tarefa(82)
        self.folha_de(60)
        self.etapa(32, tela=True)  # 2 pontos = 25 min: 32 passa de 31,25
        self.gira()
        self.assertIn("previsto 25 min (tabela de tipos, 2 pontos)", self.texto())

    def test_worker_da_ferramenta_agent_ganha_o_tipo_pelo_especialista(self):
        self.tarefa(90)
        passo = self.linha("assistant", 29, [{"type": "tool_use", "name": "Bash", "id": "t1", "input": {}}], stop="tool_use")
        arq = self.agente("revisa", 30, [passo], especialista="agentspec:python:code-reviewer")
        self.gira()
        self.assertRegex(self.texto(), r"Etapa agente \(Conferência\) .*WORKER agentspec:python:code-reviewer: 3[01] min; "
                                       r"previsto 15 min \(tabela de tipos, 1 ponto\)")
        antes = len(self.etapas())
        with arq.open("a") as f:
            f.write(json.dumps(self.linha("assistant", 0, [{"type": "text"}], stop="end_turn")) + "\n")
        self.gira()
        self.assertEqual([l["tipo"] for l in self.etapas()[antes:]], ["conferencia"])

    def test_etapa_de_menos_de_2_min_nao_e_cutucada(self):  # 100 s de uma de 40 s não é minuto virando hora
        self.tarefa(82)
        self.folha_de(20)
        self.historico("rodada-testes-unidade", [40] * 6)
        p = self.etapa(100 / 60)
        self.gira()
        self.assertEqual(self.texto(), "", self.texto())
        self.registro(p.pid, 3)
        self.gira()
        self.assertRegex(self.texto(), r": 3 min; previsto 40 s \(mediana de 6 casos\)")
        self.assertIn("Do tipo: mediana 40 s, maior 40 s, 6 casos.", self.texto())

    def comando_em(self, linha, pasta):
        """Comando vivo da sessão, rodando dentro de `pasta`."""
        env = {"PATH": os.environ["PATH"], "CLAUDE_CODE_SESSION_ID": self.SESSAO}
        # `cat` sem argumento: o /proc mostra só a linha (o `sleep 600` deixaria um "600" solto, que é filtro)
        p = subprocess.Popen(["bash", "-c", 'exec -a "$0" cat', linha], env=env, cwd=pasta, stdin=subprocess.PIPE,
                             stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, start_new_session=True)
        self.addCleanup(p.stdin.close)
        self.procs.append(p)
        self.addCleanup(mata_grupo, p.pid)
        return p

    def arquivo(self, caminho, texto):
        arq = self.repo / caminho
        arq.parent.mkdir(parents=True, exist_ok=True)
        arq.write_text(texto)

    def loja(self):
        """Loja Aurora: 2 arquivos de unidade (3 casos), 1 de tela (4 casos), 1 de Python (2 casos)."""
        self.arquivo("package.json", json.dumps({"scripts": {"test": "vitest run", "e2e": "playwright test"}}))
        self.arquivo("playwright.config.ts", "export default { testDir: './tests/e2e' }\n")
        self.arquivo("tests/unit/caixa.spec.ts", "test('a', f)\n  it('b', f)\n")
        self.arquivo("tests/unit/fila.test.ts", "test('c', f)\n")
        self.arquivo("tests/e2e/loja.spec.ts", "test('d', f)\ntest('e', f)\ntest('f', f)\ntest('g', f)\n")
        self.arquivo("tests/test_caixa.py", "def test_h(self): pass\ndef test_i(self): pass\n")
        self.arquivo("node_modules/x/y.spec.ts", "test('não conta', f)\n")

    def conta(self, linha):
        self.tarefa(83)
        self.folha_de(20)
        self.loja()
        self.etapa(30)
        self.comando_em(linha, self.repo)
        self.gira()
        return self.texto()

    def test_tela_sem_arquivo_conta_a_suite_de_tela_inteira(self):
        self.assertIn("Testes: a suíte inteira, 4 casos em 1 arquivos;", self.conta("npx playwright test"))

    def test_npm_test_conta_a_suite_de_unidade_sem_as_telas(self):
        self.assertIn("Testes: a suíte inteira, 3 casos em 2 arquivos;", self.conta("npm test"))

    def test_npm_run_le_o_script_do_package_json(self):
        self.assertIn("Testes: a suíte inteira, 4 casos em 1 arquivos;", self.conta("npm run e2e"))

    def test_pytest_sem_arquivo_conta_os_testes_de_python(self):
        self.assertIn("Testes: a suíte inteira, 2 casos em 1 arquivos;", self.conta("python3 -m pytest -q"))

    def test_pasta_nomeada_conta_so_a_pasta(self):
        texto = self.conta("npx vitest run tests/unit")
        self.assertIn("Testes: 3 casos em 2 arquivos;", texto)
        self.assertNotIn("suíte inteira", texto)

    def test_com_filtro_diz_ate(self):  # o filtro roda parte: o número é o teto
        texto = self.conta("npx playwright test -g d")
        self.assertIn("Testes: até 4 casos em 1 arquivos (o comando filtra);", texto)
        self.assertNotIn("suíte inteira", texto)

    def test_redirecionamento_e_pipe_nao_viram_filtro(self):
        self.assertIn("Testes: a suíte inteira, 4 casos em 1 arquivos;",
                      self.conta("npx playwright test 2>&1 | tail -n 20"))

    def test_arquivo_nomeado_que_nao_existe_nao_vira_suite(self):
        self.assertIn("Testes: sem contagem", self.conta("npx vitest run tests/unit/sumiu.spec.ts"))

    def test_suite_inteira_conta_mesmo_quando_o_spec_lista_um_arquivo(self):
        (self.repo / "cvg/tasks").mkdir(parents=True)
        (self.repo / f"cvg/tasks/{FOLHA}.md").write_text(SPEC)  # o spec lista só tests/e2e/caixa.spec.ts
        self.arquivo("tests/e2e/caixa.spec.ts", "test('z', f)\n")
        self.assertIn("Testes: a suíte inteira, 5 casos em 2 arquivos;", self.conta("npx playwright test"))

    def test_comando_composto_conta_o_trecho_que_roda_o_teste(self):
        texto = self.conta("npm run build && npm run e2e")
        self.assertIn("Testes: a suíte inteira, 4 casos em 1 arquivos;", texto)

    def test_tsc_antes_da_tela_nao_esconde_a_suite(self):
        texto = self.conta("npx tsc --noEmit && npx playwright test")
        self.assertIn("Testes: a suíte inteira, 4 casos em 1 arquivos;", texto)

    def test_arquivo_de_config_nao_conta_como_teste(self):
        texto = self.conta("npx playwright test -c playwright.config.ts")
        self.assertIn("Testes: a suíte inteira, 4 casos em 1 arquivos;", texto)

    def test_flock_antes_do_npx_nao_esconde_a_ferramenta(self):
        texto = self.conta("flock /tmp/loja-aurora.lock npx playwright test")
        self.assertIn("Testes: a suíte inteira, 4 casos em 1 arquivos;", texto)

    def test_pedaco_de_caminho_e_filtro(self):
        texto = self.conta("npx playwright test tests/e2e/lo")
        self.assertIn("Testes: até 4 casos em 1 arquivos (o comando filtra);", texto)

    def test_unittest_discover_numa_pasta_nao_e_filtro(self):
        texto = self.conta("python3 -m unittest discover -s tests")
        self.assertIn("Testes: 2 casos em 1 arquivos;", texto)
        self.assertNotIn("filtra", texto)

    def test_suite_rodada_numa_subpasta_nao_conta_o_mesmo_arquivo_duas_vezes(self):
        self.tarefa(83)
        self.folha_de(20)
        (self.repo / "cvg/tasks").mkdir(parents=True)
        (self.repo / f"cvg/tasks/{FOLHA}.md").write_text(SPEC.replace("tests/e2e/caixa.spec.ts", "app/tests/e2e/loja.spec.ts"))
        self.arquivo("app/playwright.config.ts", "export default { testDir: './tests/e2e' }\n")
        self.arquivo("app/tests/e2e/loja.spec.ts", "test('d', f)\ntest('e', f)\n")
        self.etapa(30)
        self.comando_em("npx playwright test", self.repo / "app")
        self.gira()
        self.assertIn("Testes: a suíte inteira, 2 casos em 1 arquivos;", self.texto())

    def test_worker_no_checkout_dele_nao_conta_o_arquivo_do_spec_duas_vezes(self):
        self.tarefa(83)
        self.folha_de(20)
        (self.repo / "cvg/tasks").mkdir(parents=True)
        (self.repo / f"cvg/tasks/{FOLHA}.md").write_text(SPEC)  # o spec lista tests/e2e/caixa.spec.ts
        self.arquivo("tests/e2e/caixa.spec.ts", "test('a', f)\n")
        laco = self.t / "laco"  # o checkout do WORKER, como um worktree
        (laco / "tests/e2e").mkdir(parents=True)
        (laco / ".git").write_text("gitdir: /tmp/nada\n")
        (laco / "tests/e2e/caixa.spec.ts").write_text("test('a', f)\n")
        self.etapa(30)
        self.comando_em("npx playwright test tests/e2e/caixa.spec.ts", laco)
        self.gira()
        self.assertIn("Testes: 1 casos em 1 arquivos;", self.texto())

    def test_eval_com_set_o_pipefail_conta_o_arquivo(self):  # a forma do eval dos contratos
        texto = self.conta("set -o pipefail; timeout 180 python3 tests/test_caixa.py 2>&1 | tail -n 25")
        self.assertIn("Testes: 2 casos em 1 arquivos;", texto)

    def test_echo_antes_do_teste_conta_o_arquivo(self):
        self.assertIn("Testes: 2 casos em 1 arquivos;", self.conta("echo inicio && python3 tests/test_caixa.py"))

    def test_grep_invert_e_filtro(self):
        texto = self.conta("npx playwright test --grep-invert d")
        self.assertIn("Testes: até 4 casos em 1 arquivos (o comando filtra);", texto)

    def test_marcador_do_pytest_e_filtro(self):
        texto = self.conta("python3 -m pytest -m lento")
        self.assertIn("Testes: até 2 casos em 1 arquivos (o comando filtra);", texto)

    def test_arquivo_nomeado_e_lido_da_pasta_onde_o_comando_roda(self):
        texto = self.conta("npx vitest run tests/unit/caixa.spec.ts")
        self.assertIn("Testes: 2 casos em 1 arquivos;", texto)
        self.assertNotIn("suíte inteira", texto)

    def test_a6_vinte_respostas_nada_e_a_cobranca_segue(self):
        self.tarefa(85)
        self.folha_de(20)
        self.etapa(30)
        self.vigia.mkdir(parents=True, exist_ok=True)
        linha = {"hora_ordem": tv.iso(tv.ha(hours=2)), "hora_resposta": tv.iso(tv.ha(hours=1)), "sessao": "x",
                 "tarefa": 90, "tipos": ["tempo"], "motivos": ["passou do previsto"], "resposta": "ok",
                 "efeito": "nada", "tokens": None}
        (self.vigia / "historico.jsonl").write_text((json.dumps(linha) + "\n") * 20)
        self.gira()
        self.assertIn("motivo: passou do previsto", self.texto(), "20 sem ajudar: a cobrança continua")
        self.assertEqual(len((self.vigia / "parados.jsonl").read_text().splitlines()), 1)
        r = subprocess.run([sys.executable, str(tv.VIGIA), "pendentes"], env=self.ambiente(), capture_output=True,
                           text=True, timeout=60)
        self.assertIn("continua", r.stdout.lower())
        self.assertIn("lição", r.stdout)

    def test_a7_nada_e_parado(self):
        self.tarefa(86)
        self.folha_de(20)
        dono = self.etapa(60)
        teste = self.comando("pytest tests/test_caixa.py")
        self.gira(3)
        self.assertTrue(self.texto())
        self.assertIsNone(dono.poll(), "o processo do passo segue vivo")
        self.assertIsNone(teste.poll(), "o processo do teste segue vivo")

    def test_cutuca_durante_o_fechamento(self):
        self.tarefa(87)
        self.folha_de(20)
        self.etapa(30, etapa="entregando")
        self.gira()
        self.assertRegex(self.texto(), r"Etapa entregando \(Entrega\) .*SUPERVISOR: 3[01] min")

    def test_texto_entra_em_ordem_pendente(self):
        self.tarefa(88)
        self.folha_de(20)
        r = subprocess.run([sys.executable, str(tv.ORDENS), "manda", "--sessao", self.SESSAO, "--tarefa", "88",
                            "--motivo", "2 min ou mais sem nada novo", "--texto", "texto antigo"],
                           env=self.ambiente(), capture_output=True, text=True, timeout=60)
        self.assertEqual(r.returncode, 0, r.stderr)
        p = self.etapa(30, tela=True)
        (self.t / "tests/e2e").mkdir(parents=True)  # a suíte inteira rodando é o alvo com nome
        (self.t / "tests/e2e/loja.spec.ts").write_text("test('a', f)\n")
        (self.t / "playwright.config.ts").write_text("export default { testDir: 'tests/e2e' }\n")
        self.comando("npx playwright test")
        self.gira()
        texto = self.arq().read_text()
        self.assertIn("texto antigo", texto)
        self.assertIn("motivo: passou do previsto", texto)
        self.assertIn("Etapa testando", texto)
        self.registro(p.pid, 45, etapa="testando", tela=True, desde=tv.iso(tv.ha(minutes=44)))  # segunda etapa, mesmo motivo
        self.gira()
        texto = self.arq().read_text()
        self.assertEqual(texto.count("Etapa testando"), 2, "o texto da etapa nova também entra")
        self.assertEqual(texto.count("motivo: passou do previsto"), 1)
        self.assertEqual(texto.count(FIXA), 1)

    def test_teste_solto_vence_mostra_o_comando_e_entra_no_historico(self):
        self.tarefa(89)
        self.historico("rodada-testes-unidade", [1] * 6)  # mediana 1 s: vence em 2 s
        p = self.processo(["sh", "-c", CASCA, "sh", str(self.t / "rc"), "timeout", "--foreground", "--kill-after=10",
                           "600", "bash", "-c", 'exec -a "$0" sleep 600', "pytest tests/test_caixa.py"], self.SESSAO)
        self.assertTrue(self.espera(lambda: tv.time.sleep(2.5) or True, 5))
        self.gira(**SEM_PISO)
        texto = self.texto()
        self.assertRegex(texto, r"Etapa testando \(Rodada de testes de unidade\) da folha \(sem folha\), SUPERVISOR")
        self.assertIn("Agora: pytest tests/test_caixa.py há", texto)
        self.assertNotIn("Agora: shift", texto)
        antes = len(self.etapas())
        mata_grupo(p.pid)
        p.wait(timeout=10)
        self.gira(**SEM_PISO)
        novas = self.etapas()[antes:]
        self.assertEqual([l["tipo"] for l in novas], ["rodada-testes-unidade"])
        self.assertGreaterEqual(novas[0]["s"], 2)

    def test_teste_solto_e_visto_com_um_comando_mais_velho_vivo(self):
        self.tarefa(89)
        self.historico("rodada-testes-unidade", [1] * 6)
        self.comando("node servidor.js")  # mais velho e não é teste
        tv.time.sleep(1.5)
        self.comando("pytest tests/test_caixa.py")
        tv.time.sleep(2.5)
        self.gira(**SEM_PISO)
        texto = self.texto()
        self.assertRegex(texto, r"Etapa testando \(Rodada de testes de unidade\)")
        self.assertIn("Agora: pytest tests/test_caixa.py há", texto, "o que está rodando é o teste, não o servidor")

    def test_agente_e_leitura_que_citam_teste_nao_sao_teste_solto(self):  # o `claude -p` do laço cita os testes no pedido
        self.tarefa(89)
        self.historico("rodada-testes-unidade", [1] * 6)
        self.comando("claude -p Rode pytest e python3 bin/test_caixa.py antes de entregar")
        self.comando("grep -rn pytest bin/test_caixa.py")
        self.comando("cp /tmp/loja/test_caixa.py bin/test_caixa.py")  # mexe no arquivo, não roda o teste
        tv.time.sleep(2.5)
        self.gira(**SEM_PISO)
        self.assertEqual(self.texto(), "", "agente e leitura não são rodada de teste")

    def test_rodada_sem_arquivo_lido_diz_sem_contagem(self):  # sem dado não é zero
        self.tarefa(89)
        self.historico("rodada-testes-unidade", [1] * 6)
        self.comando("pytest tests/nao_existe.py")
        tv.time.sleep(2.5)
        self.gira(**SEM_PISO)
        texto = self.texto()
        self.assertIn("Testes: sem contagem", texto)
        self.assertNotRegex(texto, r"\b0 casos em 0 arquivos")

    def linha(self, tipo, minutos, conteudo, stop=None):
        """Linha user ou assistant de transcript de subagente: `message.role` igual ao type, timestamp `minutos` atrás."""
        msg = {"role": tipo, "content": conteudo} | ({"stop_reason": stop} if stop else {})
        return {"type": tipo, "timestamp": tv.iso(tv.ha(minutes=minutos)), "message": msg}

    def agente(self, nome, minutos, linhas, especialista="agentspec:test:test-generator"):
        """Transcript de subagente: o `user` de texto há `minutos`, e depois as `linhas` (lista de dicts, nessa ordem)."""
        pasta = self.home / ".claude/projects/loja" / self.SESSAO / "subagents"
        pasta.mkdir(parents=True, exist_ok=True)
        primeira = self.linha("user", minutos, [{"type": "text", "text": "Pesquise a fila."}])
        arq = pasta / f"agent-{nome}.jsonl"
        arq.write_text("".join(json.dumps(l) + "\n" for l in [primeira, *linhas]))
        (pasta / f"agent-{nome}.meta.json").write_text(json.dumps({"agentType": especialista}))
        return arq

    def test_subagente_rodando_vence_e_terminado_entra_no_historico(self):
        self.tarefa(90)
        self.historico("agente", [600] * 6)
        fim = self.linha("assistant", 20, [{"type": "text"}], stop="end_turn")
        self.agente("acabou", 25, [fim])
        self.gira()
        self.assertEqual(self.texto(), "", "agente que terminou não é etapa viva")
        arq = self.agente("vivo", 30, [self.linha("assistant", 29, [{"type": "tool_use", "name": "Bash", "id": "t1", "input": {}}], stop="tool_use")])
        self.gira()
        self.assertRegex(self.texto(), r"Etapa agente .*WORKER agentspec:test:test-generator: 3[01] min")
        antes = len(self.etapas())
        with arq.open("a") as f:
            f.write(json.dumps(fim) + "\n")
        self.gira()
        self.assertEqual([l["tipo"] for l in self.etapas()[antes:]], ["agente"])

    # Formas reais de transcript de subagente, medidas no computador (ANEXO é a linha `attachment`, sem message nem timestamp).
    def test_subagente_terminado_com_anexo_depois_nao_e_vivo(self):  # (a)
        self.tarefa(90)
        self.historico("agente", [600] * 6)
        self.agente("anexo", 25, [self.linha("assistant", 24, [{"type": "text"}], stop="end_turn"), ANEXO])
        self.gira()
        self.assertEqual(self.texto(), "", "terminado com anexo depois não é etapa viva")

    def test_subagente_terminado_por_devolucao_nao_e_vivo(self):  # (b)
        self.tarefa(90)
        self.historico("agente", [600] * 6)
        self.agente("devolveu", 25, [
            self.linha("assistant", 24, [{"type": "tool_use", "name": "SubagentHandback", "id": "t1", "input": {}}], stop="tool_use"),
            self.linha("user", 23, [{"type": "tool_result", "tool_use_id": "t1", "content": "ok"}])])
        self.gira()
        self.assertEqual(self.texto(), "", "terminado por devolução não é etapa viva")

    def test_subagente_interrompido_nao_e_vivo(self):  # (c)
        self.tarefa(90)
        self.historico("agente", [600] * 6)
        self.agente("interrompido", 25, [
            self.linha("assistant", 24, [{"type": "tool_use", "name": "Bash", "id": "t1", "input": {}}], stop="tool_use"),
            self.linha("user", 23, [{"type": "text", "text": "[Request interrupted by user for tool use]"}])])
        self.gira()
        self.assertEqual(self.texto(), "", "interrompido não é etapa viva")

    def test_subagente_rodando_com_anexo_no_fim_vence(self):  # (d)
        self.tarefa(90)
        self.historico("agente", [600] * 6)
        self.agente("anexo-vivo", 30, [
            self.linha("assistant", 29, [{"type": "tool_use", "name": "Bash", "id": "t1", "input": {}}], stop="tool_use"),
            self.linha("user", 28, [{"type": "tool_result", "tool_use_id": "t1", "content": "ok"}]),
            ANEXO])
        self.gira()
        self.assertRegex(self.texto(), r"Etapa agente .*WORKER agentspec:test:test-generator: 3[01] min")

    def test_subagente_retomado_ha_pouco_nao_cobra(self):  # (e)
        self.tarefa(90)
        self.historico("agente", [600] * 6)
        self.agente("retomado", 120, [
            self.linha("assistant", 100, [{"type": "text"}], stop="end_turn"),
            ANEXO,
            self.linha("user", 3, [{"type": "text", "text": "Continue."}]),
            self.linha("assistant", 2, [{"type": "tool_use", "name": "Bash", "id": "t2", "input": {}}], stop="tool_use")])
        self.gira()
        self.assertEqual(self.texto(), "", "a etapa nova tem 3 min: menos que 1,25 x 10")

    def test_subagente_retomado_ha_30_min_cobra_so_a_etapa_nova(self):  # (f)
        self.tarefa(90)
        self.historico("agente", [600] * 6)
        self.agente("retomado-antigo", 120, [
            self.linha("assistant", 100, [{"type": "text"}], stop="end_turn"),
            ANEXO,
            self.linha("user", 30, [{"type": "text", "text": "Continue."}]),
            self.linha("assistant", 29, [{"type": "tool_use", "name": "Bash", "id": "t2", "input": {}}], stop="tool_use")])
        self.gira()
        texto = self.texto()
        self.assertRegex(texto, r"Etapa agente .*WORKER agentspec:test:test-generator: 3[01] min")
        self.assertNotRegex(texto, r"1[45]0 min")  # o tempo da etapa nova, não o desde a primeira linha (120 min)


class Modelo(Base, tc.Chama):
    """Com o `claude` falso: o "necessário" não barra a etapa vencida, e o texto do modelo soma aos números."""

    def arruma(self, n, **resposta):
        self.tarefa(n)
        self.folha_de(20)
        self.etapa(30, tela=True)  # tela: a folha (20) é menor que o tipo (25)
        self.responde(**resposta)
        p = self.roda()
        self.assertTrue(self.espera(lambda: self.linhas() and self.arq().exists(), 30), "esperava chamada e ordem")
        self.para(p)
        return self.texto()

    def test_necessario_do_modelo_nao_barra(self):
        texto = self.arruma(81, necessario=True, motivo="cobre a mudança", ordem="")
        self.assertIn("Etapa testando", texto)
        self.assertIn("motivo: passou do previsto", texto)

    def test_texto_do_modelo_soma_aos_numeros(self):
        texto = self.arruma(82, ordem="Tire a suíte de telas desta rodada.")
        self.assertIn("previsto 20 min", texto)
        self.assertIn("Tire a suíte de telas desta rodada.", texto)
        self.assertLess(texto.index("Etapa testando"), texto.index("Tire a suíte"))


class Agora(Base, tv.Caso):
    SESSAO = f"A{os.getpid()}"

    def python(self, codigo, **env):
        r = subprocess.run([sys.executable, "-c", f"import sys; sys.path.insert(0, {str(HERE)!r}); {codigo}"],
                           env=self.ambiente(**env), capture_output=True, text=True, timeout=60)
        self.assertEqual(r.returncode, 0, r.stderr)
        return r.stdout

    def test_troca_de_etapa_grava_a_que_acabou(self):
        self.registro(os.getpid(), 5, etapa="escrevendo")
        arq = self.agora / f"{os.getpid()}.json"
        self.python("import agora; agora.troca_etapa('testando')", FABRICA_AGORA_ARQUIVO=str(arq))
        (linha,) = self.etapas()
        self.assertEqual((linha["tipo"], linha["etapa"], linha["folha"], linha["projeto"]),
                         ("escrevendo", "escrevendo", FOLHA, "loja-aurora"))
        self.assertTrue(295 <= linha["s"] <= 360, linha)
        self.assertEqual([p.name for p in self.agora.iterdir()], [arq.name])

    def test_registro_fora_da_pasta_de_agora_nao_grava_historico(self):  # teste solto não escreve no estado real
        fora = self.t / "fora"
        fora.mkdir()
        arq = fora / "1234.json"
        arq.write_text(json.dumps({"pid": 1234, "nasceu": 99, "etapa": "escrevendo",
                                   "desde": "2026-12-24T12:00:00.000000Z", "folha": FOLHA, "projeto": "loja-aurora"}))
        self.python("import agora; agora.troca_etapa('testando')", FABRICA_AGORA_ARQUIVO=str(arq))
        self.assertEqual(json.loads(arq.read_text())["etapa"], "testando", "a troca em si continua valendo")
        self.assertEqual(self.etapas(), [], "registro fora da pasta de agora não entra no histórico")

    def test_fim_do_passo_grava_o_que_esta_no_arquivo_e_fila_nao_entra(self):
        self.python("import agora\n"
                    "p = agora.Passo({'folha': 'f', 'projeto': 'loja-aurora'})\n"
                    "p.muda('fila', 1); p.muda('escrevendo')\n"
                    "import os; os.environ['FABRICA_AGORA_ARQUIVO'] = str(p.arq)\n"
                    "agora.troca_etapa('testando'); p.fecha()\n"
                    "q = agora.Passo({'folha': 'f'}); q.muda('fila', 0); q.fecha()")
        self.assertEqual([l["etapa"] for l in self.etapas()], ["escrevendo", "testando"])

    def test_cabecalho_marca_tela_e_tipo_da_folha(self):
        (self.repo / "spec").mkdir()
        (self.repo / f"spec/{FOLHA}.md").write_text(SPEC)
        saida = self.python(f"import agora, json; print(json.dumps(agora.cabecalho({str(self.repo)!r}, '/x', "
                            f"'spec/{FOLHA}.md', 'testando', 'S')))")
        cab = json.loads(saida.strip().splitlines()[-1])
        self.assertTrue(cab["tela"])
        self.assertEqual(cab["tipo_folha"], "codigo-de-tela")

    def test_agora_nao_e_o_involucro(self):
        teste = ["npx", "playwright", "test", "tests/e2e/loja.spec.ts"]
        tempo = ["timeout", "--kill-after=10", "1200", *teste]
        vaga = ["/usr/bin/python3", "/f/bin/vaga.py", "--sem-vaga", "/x/s", "--", *tempo]
        casos = {"casca": ["sh", "-c", CASCA, "sh", "/x/rc", *vaga], "vaga": vaga, "timeout": tempo,
                 "fundo": ["python3", "/f/bin/folha.py", "fundo", "telas", "--espera", "9", "--", *teste],
                 "bash": ["bash", "-c", "eval 'python3 /f/bin/folha.py fundo t -- " + " ".join(teste)
                          + "' < /dev/null && pwd -P >| /tmp/x"]}
        saida = self.python(f"import vigia, json; c = {casos!r}; "
                            "print(json.dumps({k: [vigia.texto_do_comando(v), vigia.eh_teste(v)] for k, v in c.items()}))")
        for nome, (texto, e_teste) in json.loads(saida).items():
            with self.subTest(nome):
                self.assertEqual(texto, " ".join(teste))
                self.assertTrue(e_teste)


if __name__ == "__main__":
    unittest.main()
