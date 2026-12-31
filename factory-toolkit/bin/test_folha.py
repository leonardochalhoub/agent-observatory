import datetime, json, os, subprocess, sys, tempfile, unittest
from pathlib import Path
os.environ["FABRICA_FACTORY_ROOTS"] = ""  # sem busca de factories na pasta pessoal (desempenho.py)

FOLHA = str(Path(__file__).with_name("folha.py"))
BOM = """---
id: T-20261213-x
titulo: "Mostrar o custo de cada agente"
effort: S
tests:
  na: "fixture sem código de teste"
---
## Pedido do dono
Mostrar o custo de cada agente.

## Behavior
- **B-1** — mostra custo [pedido: "custo de cada agente"]

## Bordas
- entrada: vazio (eval_1)
- legado: n/a — sem banco
- colisao: tests/unit/x.spec.ts
- tempo: n/a: sem datas
- falha: eval_2
- real: eval_3

## Papéis
- supervisor: Ada | agentspec:architect:genai-architect
- worker: Nina | `agentspec:data-engineering:sql-optimizer`
- juiz: Vera | agentspec:python:code-reviewer
"""


# F22: projeto sem os limites da base, palavra por palavra, é recusado pelo preflight
BASE = [l for l in (Path(__file__).resolve().parent.parent / "skills/factory/references/limites.md").read_text().splitlines() if l.startswith("- MUST")]
LIMITES = "# Limites\n\nEscopo: o repositório de teste.\n\n" + "\n".join(BASE) + "\n\nSó deste projeto:\n\n- MUST rodar sem rede.\n"


class Base(unittest.TestCase):
    def setUp(self):
        self.t = tempfile.TemporaryDirectory()
        self.addCleanup(self.t.cleanup)
        self.d = Path(self.t.name, "repo")
        self.fake = Path(self.t.name, "bin")
        self.d.mkdir(), self.fake.mkdir()
        # os testes de antes exercitam o caminho com juiz, pedido pelo ambiente; SemJuiz tira o pedido
        self.env = {**os.environ, "PATH": f"{self.fake}:{os.environ['PATH']}", "CHAMADAS": f"{self.t.name}/chamadas", "FABRICA_JUIZ": "codex", "FABRICA_USO": f"{self.t.name}/sem-uso",
                    "CVG_NASCIMENTOS": f"{self.t.name}/nascimentos.jsonl",  # a rede de segurança do supervisor nunca grava no registro de verdade
                    "GIT_AUTHOR_NAME": "t", "GIT_AUTHOR_EMAIL": "t@t", "GIT_COMMITTER_NAME": "t", "GIT_COMMITTER_EMAIL": "t@t"}
        # nunca as vagas reais da máquina: pasta de travas do teste, sem a espera por memória, sem vaga herdada
        self.env |= {"FABRICA_VAGAS_DIR": f"{self.t.name}/vagas", "FABRICA_MEM_MIN_GB": "0",
                     "FABRICA_AGORA_DIR": f"{self.t.name}/agora", "FABRICA_VAGAS": "8",
                     "FABRICA_VAGAS_PROJETO": "8"}  # F62: temporários isolados; capacidade determinística
        self.env.pop("FABRICA_VAGA", None)
        # nunca a sessão, os fatos nem o Orca de verdade: uma sessão inventada, com tarefa longe do previsto
        self.env |= {"CLAUDE_CODE_SESSION_ID": "sessao-de-teste", "FABRICA_DESEMPENHO_DIR": f"{self.t.name}/desempenho",
                     "ORCA_CLI_COMMAND": "/nao/existe"}
        self.env.pop("ORCA_AGENT_SESSION_ID", None)
        self.estimada("sessao-de-teste")
        self.git("init", "-q")
        self.commit(".claude/rules/limites.md", LIMITES)  # claude-only: fixture do limites.md em .claude/rules, onde o Claude Code o lê

    def estimada(self, sessao, orca=""):
        """Sem estimativa o preflight recusa a folha; a destes testes nunca chega ao previsto."""
        d = Path(self.env["FABRICA_DESEMPENHO_DIR"])
        d.mkdir(exist_ok=True)
        with (d / "desempenho.jsonl").open("a") as f:
            f.write(json.dumps({"fato": "estimativa", "projeto": "teste", "tarefa": 1, "hora": "2026-01-01T00:00:00Z",
                                "previsto_min": 10**7, "teto_min": 2 * 10**7, "sessao": sessao, "orca": orca}) + "\n")

    def git(self, *a):
        return subprocess.run(["git", *a], cwd=self.d, env=self.env, check=True, capture_output=True, text=True).stdout.strip()

    def commit(self, nome, texto):
        Path(self.d, nome).parent.mkdir(parents=True, exist_ok=True)
        Path(self.d, nome).write_text(texto)
        self.git("add", nome)
        self.git("commit", "-q", "--allow-empty", "-m", nome)

    def run_folha(self, *a):
        return subprocess.run([sys.executable, FOLHA, *a], cwd=self.d, env=self.env, capture_output=True, text=True, timeout=60)

    def run_folha_com_regra(self, *a):
        regra = a[a.index("--regra") + 1]
        skill = self.d / "skills/teste/SKILL.md"
        skill.parent.mkdir(parents=True, exist_ok=True)
        texto = f"# Skill fixture\n\nRegra: {regra}.\n"
        if not skill.exists() or skill.read_text() != texto:
            skill.write_text(texto)
            self.git("add", "skills/teste/SKILL.md")
            self.git("commit", "-q", "-m", "registrar regra da skill fixture")
        return self.run_folha(*a, "--onde", "teste")

    def run_folha_at(self, when, *a):
        runner = Path(self.t.name, "folha-frozen.py")
        runner.write_text("import datetime, sys\n"
                          f"sys.path.insert(0, {str(Path(FOLHA).parent)!r})\n"
                          "import folha\n"
                          f"folha.agora = lambda: datetime.datetime.fromisoformat({when!r})\n"
                          "sys.exit(folha.main(sys.argv[1:]))\n")
        return subprocess.run([sys.executable, str(runner), *a], cwd=self.d, env=self.env,
                              capture_output=True, text=True, timeout=60)

    def falso(self, nome, corpo):
        p = Path(self.fake, nome)
        p.write_text("#!/bin/sh\n" + corpo)
        p.chmod(0o755)


class Preflight(Base):
    def pre(self, spec=BOM, ledger=()):
        self.commit("spec.md", spec)
        if ledger:
            self.commit("factory/runs.jsonl", "".join(json.dumps(r) + "\n" for r in ledger))
        return self.run_folha("preflight", "spec.md")

    def falha(self, trecho, **k):
        r = self.pre(**k)
        self.assertEqual(r.returncode, 1, r.stdout)
        self.assertIn(trecho, r.stdout)

    def test_ok(self):
        r = self.pre()
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)

    def test_titulo_do_not_touch_repetido_recusa(self):
        self.falha("## Do-Not-Touch' aparece mais de uma vez", spec=BOM + "\n## Do-Not-Touch\n- x\n\nde novo: ## Do-Not-Touch\n")

    def test_borda_faltando(self):
        self.falha("- legado:", spec=BOM.replace("- legado: n/a — sem banco\n", ""))

    def test_borda_sem_teste(self):
        self.falha("- falha:", spec=BOM.replace("falha: eval_2", "falha: trata depois"))

    def test_regra_nao_pedida(self):
        self.falha("B-2", spec=BOM.replace("## Bordas", "- **B-2** — posição por handoff\n\n## Bordas"))

    def test_folha_grande(self):
        self.falha("XS ou S", spec=BOM.replace("effort: S", "effort: M"))

    def test_arvore_suja(self):
        self.commit("a", "1")
        Path(self.d, "_state.yaml").write_text("x")
        self.falha("árvore suja")

    def test_sem_node_modules(self):
        self.commit("package.json", "{}")
        self.falha("npm ci")

    def reprova(self, achado, passes=1, **k):
        return {"task": "x", "verify": "REFUTED", "passes": passes, "accepted": False, "findings": [achado], **k}

    def test_marcado_como_repetido(self):
        self.falha("x-c2", ledger=[self.reprova("a", repetido=True)])

    def test_progresso_segue(self):
        r = self.pre(ledger=[self.reprova("src/a.ts:1 perde dado antigo", 3),
                                         self.reprova("README não diz o código de saída", 4)])
        self.assertEqual(r.returncode, 0, r.stdout)

    def test_ciclo_2_exige_causa(self):
        self.falha("causa", spec=BOM.replace("-x\n", "-x-c2\n"))

    def test_folha_parada_nao_reabre(self):
        self.falha("x-c2", ledger=[{"task": "x", "parada": True, "accepted": False}])

    def test_ciclo_2_parado_estaciona(self):
        self.falha("ESTACIONAR", spec=BOM.replace("-x\n", "-x-c2\n"),
                   ledger=[{"task": "x-c2", "parada": True, "accepted": False}])

    def test_branch_do_supervisor_nao_e_task_slug(self):
        self.git("checkout", "-q", "-b", "task/x")
        self.falha("o branch do supervisor não pode se chamar task/x")

    def test_ciclo_3_estaciona(self):
        self.falha("ESTACIONAR", spec=BOM.replace("-x\n", "-x-c3\n"))

    def test_preflight_recusa_sem_campo(self):
        spec = BOM.replace('tests:\n  na: "fixture sem código de teste"\n', "")
        self.falha("FALHA: teste:", spec=spec)

    def test_preflight_recusa_teste_fora(self):
        spec = BOM.replace('tests:\n  na: "fixture sem código de teste"\n', "tests:\n  paths: [tests/test_x.py]\n")
        self.falha("FALHA: teste: tests/test_x.py não está em touches_paths", spec=spec)


class CampoTestes(Base):
    """`tests:` do frontmatter: estrutura contra touches_paths/creates_paths; o corpo do spec não conta."""
    CORPO = "## Pedido do dono\nx\n\n## Behavior\n- **B-1** — x [pedido: \"x\"]\n"

    def checa(self, frontmatter, corpo=CORPO):
        Path(self.d, "spec.md").write_text(f"---\nid: T-20261214-x\neffort: S\n{frontmatter}---\n{corpo}")
        return self.run_folha("testes", "spec.md")

    def ok(self, frontmatter, **k):
        r = self.checa(frontmatter, **k)
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertIn("TESTES=OK", r.stdout)

    def recusa(self, trecho, frontmatter, **k):
        r = self.checa(frontmatter, **k)
        self.assertEqual(r.returncode, 1, r.stdout + r.stderr)
        self.assertIn(trecho, r.stdout)

    def test_paths_cobertos_por_touches(self):
        self.ok("touches_paths: [bin/folha.py]\ntests:\n  paths: [bin/folha.py]\n")

    def test_na_com_motivo(self):
        self.ok('tests:\n  na: "gate de processo, sem código"\n')

    def test_teste_fora_de_touches_recusa(self):
        self.recusa("FALHA: teste: bin/test_folha.py não está em touches_paths nem creates_paths",
                    "touches_paths: [bin/folha.py]\ntests:\n  paths: [bin/test_folha.py]\n")

    def test_creates_paths_cobre(self):
        self.ok("creates_paths:\n- tests/test_x.py\ntests:\n  paths: [tests/test_x.py]\n")

    def test_pasta_cobre_so_por_fronteira(self):
        self.recusa("FALHA: teste: srcx/a_test.py", "touches_paths: [src]\ntests:\n  paths: [srcx/a_test.py]\n")
        self.ok("touches_paths: [src/]\ntests:\n  paths: [src/a_test.py]\n")
        self.recusa("FALHA: teste: src/a_test.py", "touches_paths: [src]\ntests:\n  paths: [src/a_test.py]\n")
        self.recusa("FALHA: teste: bin/folha.py/test_x.py", "touches_paths: [bin/folha.py]\ntests:\n  paths: [bin/folha.py/test_x.py]\n")
        self.recusa("FALHA: teste: src/ não está em touches_paths", "touches_paths: [src]\ntests:\n  paths: [src/]\n")
        self.recusa("FALHA: teste: tests/test_x.py", "touches_paths: [.]\ntests:\n  paths: [tests/test_x.py]\n")
        self.ok("touches_paths: [./]\ntests:\n  paths: [tests/test_x.py]\n")
        self.ok("creates_paths: [tests/]\ntests:\n  paths: [tests/]\n")
        self.ok('touches_paths: ["./tests/test_x.py", "./tests/"]\ntests:\n  paths: ["./tests/test_x.py", "./tests/"]\n')
        self.recusa("FALHA: teste: caminho inválido", "touches_paths: [src]\ntests:\n  paths: [\"src/.\"]\n")
        self.recusa("FALHA: teste: ./tests/a.py não está em touches_paths", "touches_paths: [tests]\ntests:\n  paths: [\"./tests/a.py\"]\n")
        for ruim in ("././", "./C:/repo/tests/x.py", ".//tests/x.py", "C:tests/x.py", "tests/./x.py", "tests//x.py"):
            with self.subTest(ruim):
                self.recusa("FALHA: teste: caminho inválido", f"touches_paths: [./]\ntests:\n  paths: [\"{ruim}\"]\n")

    def test_entrada_do_campo_recusa(self):
        casos = {
            "sem tests": "touches_paths: [bin/folha.py]\n",
            "as duas chaves": 'touches_paths: [a.py]\ntests:\n  paths: [a.py]\n  na: "x"\n',
            "lista vazia": "touches_paths: [a.py]\ntests:\n  paths: []\n",
            "motivo vazio": 'tests:\n  na: "  "\n',
            "tests como lista": "touches_paths: [a.py]\ntests:\n  - a.py\n",
            "parent": "touches_paths: [tests/]\ntests:\n  paths: [tests/../a.py]\n",
            "absoluto": "touches_paths: [tests/]\ntests:\n  paths: [/tests/a.py]\n",
            "numero": "touches_paths: [tests/]\ntests:\n  paths: [3]\n",
            "touches nao lista": "touches_paths: tests/\ntests:\n  paths: [tests/a.py]\n",
        }
        for nome, fm in casos.items():
            with self.subTest(nome):
                self.recusa("FALHA: teste:", fm)

    def test_chave_repetida_recusa(self):
        self.recusa("chave repetida", "touches_paths: [a.py]\ntests:\n  paths: [a.py]\ntests:\n  na: \"x\"\n")

    def test_yaml_invalido_recusa(self):
        self.recusa("não é YAML válido", "tests: [paths\n")

    def test_corpo_nao_conta(self):
        # o teste só aparece no corpo: sem campo estruturado, o spec é recusado; com `na`, não há exigência do corpo
        corpo = self.CORPO + "\n## Success Criteria\n```bash\npython tests/test_fora.py\n```\n"
        self.recusa("FALHA: teste:", "touches_paths: [a.py]\n", corpo=corpo)
        self.ok('tests:\n  na: "gate de processo"\n', corpo=corpo)

    def test_data_invalida_nao_derruba_o_preflight(self):
        for fm in ('tests:\n  na: 2026-02-30\n', "touches_paths: [a.py]\ncreated: 2026-02-30\ntests:\n  paths: [a.py]\n"):
            with self.subTest(fm):
                r = self.checa(fm)
                self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
                self.assertNotIn("Traceback", r.stderr)
        self.recusa("FALHA: teste: 2026-02-30 não está", "touches_paths: [a.py]\ntests:\n  paths: [2026-02-30]\n")

    def test_caminho_com_unidade_recusa(self):
        self.recusa("FALHA: teste: caminho inválido", "touches_paths: [.]\ntests:\n  paths: [\"C:/repo/tests/test_x.py\"]\n")

    def test_dois_pontos_no_nome_e_caminho_comum(self):
        self.ok('touches_paths: ["tests/fixtures/12:30.json"]\ntests:\n  paths: ["tests/fixtures/12:30.json"]\n')

    def test_frontmatter_vazio_nao_le_o_corpo(self):
        Path(self.d, "spec.md").write_text('---\n---\ntests:\n  na: "sem teste"\n---\n## Pedido do dono\nx\n')
        r = self.run_folha("testes", "spec.md")
        self.assertEqual(r.returncode, 1, r.stdout + r.stderr)
        self.assertIn("FALHA: teste:", r.stdout)

    def test_delimitador_tem_de_ser_a_linha_inteira(self):
        self.recusa("FALHA: teste:", "touches_paths: [a.py]\n---foo\ntests:\n  na: \"x\"\n")

    def test_lista_com_virgula_entre_aspas(self):
        self.ok('touches_paths: ["tests/a,b.py"]\ntests:\n  paths: ["tests/a,b.py"]\n')


class Papeis(Base):
    def pre(self, spec, catalogo=None):
        if catalogo:
            self.commit("factory/catalog.yaml", catalogo)
        self.commit("spec.md", spec)
        return self.run_folha("preflight", "spec.md")

    def falha(self, trecho, de, para):
        r = self.pre(BOM.replace(de, para))
        self.assertEqual(r.returncode, 1, r.stdout + r.stderr)
        self.assertIn(trecho, r.stdout)

    def test_papel_faltando(self):
        self.falha("sem '- juiz:", "- juiz: Vera | agentspec:python:code-reviewer\n", "")

    def test_linha_sem_especialista(self):
        self.falha("fora do formato", "## Papéis\n", "## Papéis\n- worker: Beto\n")

    def test_nome_vazio(self):
        self.falha("sem nome próprio", "worker: Nina", "worker:  ")

    def test_nome_generico(self):
        self.falha("sem nome próprio", "juiz: Vera", "juiz: Codex")

    def test_nome_repetido(self):
        self.falha("nome repetido", "juiz: Vera", "juiz: NINA")

    def test_especialista_fora_do_catalogo(self):
        self.falha("não está no catálogo", "sql-optimizer", "faz-tudo")

    def test_especialista_do_projeto(self):
        r = self.pre(BOM.replace("agentspec:data-engineering:sql-optimizer", "conselheiro-financas"),
                     'roles:\n  d:\n    - { agent: conselheiro-financas, use: "x" }\n')
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)

    DEF = "## Papel\nx\n## Escopo\nx\n## Entradas\nx\n## Saídas\nx\n## Não faz\nx\n"

    def proj(self, definicao, arquivo=None):
        yaml = ("roles:\n  d:\n    - { agent: redator, origin: projeto, use: x"
                + (f", definicao: {definicao}" if definicao else "") + " }\n")
        if arquivo:
            self.commit(*arquivo)
        return self.pre(BOM.replace("agentspec:data-engineering:sql-optimizer", "redator"), yaml)

    def test_especialista_de_projeto_sem_definicao_nao_age(self):
        r = self.proj(None)
        self.assertEqual(r.returncode, 1, r.stdout)
        self.assertIn("sem definição", r.stdout)

    def test_especialista_de_projeto_com_definicao_incompleta_nao_age(self):
        r = self.proj("factory/especialistas/redator.md", ("factory/especialistas/redator.md", "## Papel\nx\n"))
        self.assertEqual(r.returncode, 1, r.stdout)
        self.assertIn("Escopo", r.stdout)

    def test_especialista_de_projeto_com_definicao_completa_age(self):
        r = self.proj("factory/especialistas/redator.md", ("factory/especialistas/redator.md", self.DEF))
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)

    def test_definicao_fora_do_repo_nao_vale(self):
        r = self.proj("../x.md")
        self.assertEqual(r.returncode, 1, r.stdout)

    def test_item_com_outro_marcador(self):
        for linha in ("+ worker: Beto", "1. worker: Beto", "worker: Beto | x"):
            with self.subTest(linha):
                self.falha("fora do formato", "## Papéis\n", f"## Papéis\n{linha}\n")

    def test_sem_espacos(self):
        for linha in ("- worker:Bia | task-architect", "- worker: Bia|task-architect", "- worker: Bia |task-architect",
                      "- worker: Bia| task-architect", "-worker: Bia | task-architect"):
            with self.subTest(linha):
                self.falha("fora do formato", "## Papéis\n", f"## Papéis\n{linha}\n")

    def test_titulo_em_exemplo_reprova_com_o_motivo(self):
        self.falha("nem em exemplo", "## Papéis\n", "```\n## Papéis\n```\n\n## Papéis\n")

    def test_agente_null_nao_e_especialista(self):
        r = self.pre(BOM.replace("agentspec:data-engineering:sql-optimizer", "null"), "- agent: null\n")
        self.assertIn("não está no catálogo", r.stdout)
        self.assertEqual(r.returncode, 1)

    def test_secao_repetida(self):
        self.falha("mais de uma vez", "## Papéis\n", "## Papéis\n- worker: Bia | task-architect\n\n## Papéis\n")

    def test_motor_nao_e_nome(self):
        for nome in ("Gemini", "kimi", "Grok", "DeepSeek", "Copilot", "Sonnet"):
            with self.subTest(nome):
                self.falha("sem nome próprio", "worker: Nina", f"worker: {nome}")

    def com(self, especialista, catalogo):
        return self.pre(BOM.replace("agentspec:data-engineering:sql-optimizer", especialista), catalogo)

    def test_texto_e_comentario_nao_declaram(self):
        for yaml in ('- { agent: ana, use: "x, agent: fantasma" }\n', "- use: 'agent: fantasma'\n", "# - agent: fantasma\n",
                     "- { agent: ana } # antes, agent: fantasma\n"):
            with self.subTest(yaml):
                self.assertIn("não está no catálogo", self.com("fantasma", yaml).stdout)

    def test_texto_em_bloco_nao_declara(self):
        self.assertIn("não está no catálogo", self.com("fantasma", "- use: |\n    agent: fantasma\n").stdout)

    def test_nome_inteiro_do_agente(self):
        self.assertIn("não está no catálogo", self.com("analista", '- agent: "analista financeiro"\n').stdout)

    def test_chave_entre_aspas_ou_com_espaco(self):
        r = self.com("ana", '- { "agent": "bia" }\n- agent : ana\n')
        self.assertEqual(r.returncode, 0, r.stdout)

    def test_especialista_vazio(self):
        for yaml in ('- agent: ""\n', '- agent: "  "\n'):
            with self.subTest(yaml):
                self.assertIn("não está no catálogo", self.com("", yaml).stdout)

    def test_crase_solta(self):
        for valor in ("`task-architect", "task-architect`"):
            with self.subTest(valor):
                self.falha("não está no catálogo", "`agentspec:data-engineering:sql-optimizer`", valor)

    def test_catalogo_invalido(self):
        self.assertIn("não foi lido", self.com("task-architect", "a: [\n").stdout)

    def test_dois_agentes_na_linha(self):
        r = self.com("ana", 'roles: [{agent: ana}, {agent: "bia"}]\n')
        self.assertEqual(r.returncode, 0, r.stdout)

    def test_modelo_do_skill_passa(self):
        skill = Path(FOLHA).parent.parent / "skills/fabrica/SKILL.md"
        modelo = skill.read_text().split("## Papéis\n")[1].split("```")[0]
        preenchido = modelo.replace("<especialista>", "task-architect")
        for nome in ("Ada", "Nina", "Vera"):
            preenchido = preenchido.replace("<nome>", nome, 1)
        r = self.pre(BOM.split("## Papéis")[0] + "## Papéis\n" + preenchido)
        self.assertEqual(r.returncode, 0, r.stdout)

    def test_fim_de_spec_antigo(self):
        self.commit("spec.md", BOM.split("## Papéis")[0])
        self.assertEqual(self.run_folha("inicio", "spec.md").returncode, 0)
        self.assertEqual(self.run_folha("fim", "spec.md").returncode, 0)
        self.assertEqual(json.loads(Path(self.d, "factory/runs.jsonl").read_text())["agentes"], [])

    def test_fim_registra_agentes(self):
        self.assertEqual(self.pre(BOM).returncode, 0)
        r = self.run_folha("fim", "spec.md")
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        linha = json.loads(Path(self.d, "factory/runs.jsonl").read_text())
        self.assertEqual(linha["task_id"], "T-20261213-x")
        self.assertEqual(linha["agentes"][1], {"papel": "worker", "nome": "Nina",
                                               "especialista": "agentspec:data-engineering:sql-optimizer"})
        self.assertEqual([x["papel"] for x in linha["agentes"]], ["supervisor", "worker", "juiz"])


class Limites(Base):
    def pre(self, regra):
        self.commit("spec.md", BOM.replace("mostra custo", regra))
        return self.run_folha("preflight", "spec.md").stdout

    def test_minimo_e_maximo_sem_precedencia(self):
        for regra in ("altura com mínimo de 360px e máximo de 70vh", "largura mínima 10 e máxima 20",
                      "mínimo de -10°C e máximo de 30°C", "mínimo −5 e máximo +5"):
            self.assertIn("B-1 tem mínimo e máximo", self.pre(regra))

    def test_com_precedencia_ou_um_limite_so(self):
        for regra in ("mínimo de 360px e máximo de 70vh; o máximo vence", "mínimo de 360px e máximo de 70vh; o mínimo cede",
                      "mínimo 1 e máximo 2; o máximo vale", "mínimo 1 e máximo 2; o mínimo prevalece",
                      "máximo de 70vh", "mostra o mínimo e o máximo medidos"):
            self.assertIn("PREFLIGHT=OK", self.pre(regra))

    def test_citacao_do_dono_fica_fora(self):
        spec = BOM.replace("Mostrar o custo", "mínimo 1 e máximo 2. Mostrar o custo")
        self.commit("spec.md", spec.replace('pedido: "custo', 'pedido: "mínimo 1 e máximo 2. Mostrar o custo'))
        self.assertIn("PREFLIGHT=OK", self.run_folha("preflight", "spec.md").stdout)


class EvalComBuild(Base):
    PACOTE = '{"scripts": {"build": "next build", "test": "vitest run"}}'

    def pre(self, comando, pacote=PACOTE):
        self.commit(".gitignore", "node_modules\n")
        self.commit("package.json", pacote)
        Path(self.d, "node_modules").mkdir(exist_ok=True)
        self.commit("spec.md", BOM + f"\n## Success Criteria\n\n```bash\neval_1() {{ {comando}; }}\n```\n")
        return self.run_folha("preflight", "spec.md")

    def test_teste_antes_do_build(self):
        for comando in ("npm run typecheck && npm test && npm run build", "npm run e2e",
                        "# npm run build\nnpx playwright test a.spec.ts"):
            with self.subTest(comando):
                r = self.pre(comando)
                self.assertEqual(r.returncode, 1, r.stdout)
                self.assertIn("eval testa sem build", r.stdout)

    def test_build_antes(self):
        r = self.pre("npm run typecheck && npm run build && npm test")
        self.assertEqual(r.returncode, 0, r.stdout)

    def test_espacos_e_nomes_parecidos(self):
        for comando, codigo in (("npm  test", 1), ("npm run  e2e", 1), ("npx playwright  test", 1),
                                ("npm run build:types && npm test", 1), ("npm run  build && npm test", 0),
                                ("npm run test:lint && npm run e2e:setup", 0),
                                ("npm run build.dev && npm test", 1), ("npm run test.unit && npm run e2e.setup", 0),
                                ("npm run build; npm test;", 0), ("(npm test)", 1)):
            with self.subTest(comando):
                self.assertEqual(self.pre(comando).returncode, codigo)

    def test_playwright_so_dispensa_build_com_config_sem_webserver(self):
        for config, codigo in (('export default { testDir: "e2e" }', 0), ('export default { webServer: {} }', 1)):
            with self.subTest(config):
                self.commit("playwright.config.ts", config)
                self.assertEqual(self.pre("npx playwright test a.spec.ts").returncode, codigo)

    def test_cerca_com_espaco_no_fim(self):
        r = self.pre("true; }\n```\n```bash  \nnpm test\n```\n```bash\neval_2() { true")
        self.assertIn("eval testa sem build", r.stdout)

    def test_outras_cercas(self):
        for abre, fecha in (("  ```bash", "  ```"), ("~~~sh", "~~~"), ("````bash", "````"), ("``` shell", "```")):
            with self.subTest(abre):
                r = self.pre(f"true; }}\n```\n{abre}\nnpm test\n{fecha}\n```bash\neval_2() {{ true")
                self.assertIn("eval testa sem build", r.stdout)

    def test_projeto_sem_build(self):
        r = self.pre("npm test", '{"scripts": {"test": "vitest run"}}')
        self.assertEqual(r.returncode, 0, r.stdout)


class JuizListaCompleta(unittest.TestCase):
    def test_prompt_pede_todos_os_achados(self):
        fonte = Path(FOLHA).parents[1] / ".agents/skills/task-to-runtime-contract/scripts/verify-work.py"
        texto = fonte.read_text()
        self.assertIn("list EVERY blocking defect", texto)
        self.assertLess(texto.index("list EVERY blocking defect"), texto.index("Reply with ONLY this JSON"))


class Teto(Base):
    def estimativa(self, tarefa=13, projeto="teste", sessao="sessao-de-teste", minutos_atras=3, prevista=10):
        arquivo = Path(self.env["FABRICA_DESEMPENHO_DIR"], "desempenho.jsonl")
        hora = datetime.datetime.now(datetime.timezone.utc) - datetime.timedelta(minutes=minutos_atras)
        with arquivo.open("a") as f:
            f.write(json.dumps({"fato": "estimativa", "projeto": projeto, "tarefa": tarefa, "hora": hora.isoformat(), "quando": "antes", "pontos": 2, "previsto_min": prevista, "teto_min": prevista * 2, "sessao": sessao, "razao": "fixture"}) + "\n")

    def revisao(self, tarefa=13, prevista=5, projeto="teste", sessao="sessao-de-teste", minutos_atras=0):
        arquivo = Path(self.env["FABRICA_DESEMPENHO_DIR"], "desempenho.jsonl")
        hora = datetime.datetime.now(datetime.timezone.utc) - datetime.timedelta(minutes=minutos_atras)
        fato = {"fato": "revisao", "projeto": projeto, "tarefa": tarefa, "hora": hora.isoformat(), "pontos": 2, "previsto_min": prevista, "teto_min": prevista * 2, "causa": "estimativa", "motivo": "revisão oficial", "razao": "fixture", "sessao": sessao}
        with arquivo.open("a") as f:
            f.write(json.dumps(fato) + "\n")

    def estado(self):
        return Path(self.d, ".git/folha/x.json")

    def abre(self, ledger=()):
        self.commit("spec.md", BOM)
        if ledger:
            self.commit("factory/runs.jsonl", "".join(json.dumps(r) + "\n" for r in ledger))
        r = self.run_folha("inicio", "spec.md")
        self.assertEqual(r.returncode, 0, r.stderr)
        return json.loads(self.estado().read_text())

    def volta(self, minutos, commit=True):
        e = json.loads(self.estado().read_text())
        e["inicio"] = (datetime.datetime.now().astimezone() - datetime.timedelta(minutes=minutos)).isoformat()
        self.estado().write_text(json.dumps(e))
        if not commit:
            data = e["inicio"]
            self.env["GIT_COMMITTER_DATE"] = data
            self.git("commit", "-q", "--amend", "--no-edit")

    def test_partida_e_mediana_das_5_ultimas(self):
        self.assertEqual(self.abre()["estimate_min"], 20)
        self.estado().unlink()
        linhas = [{"task": "o", "size": "S", "estimate_min": 20, "duration_s": m * 60, "accepted": True}
                  for m in (90, 24, 26, 28, 30, 32)]
        linhas.append({"task": "o", "size": "XS", "estimate_min": 10, "duration_s": 6000, "accepted": True})
        self.assertEqual(self.abre(linhas)["estimate_min"], 28)

    def test_confira_na_estimativa_e_para_no_dobro(self):
        self.abre()
        self.volta(21)
        r = self.run_folha("progresso", "spec.md")
        self.assertEqual(r.returncode, 0, r.stdout)
        self.assertIn("CONFIRA", r.stdout)
        self.volta(41)
        r = self.run_folha("progresso", "spec.md")
        self.assertEqual(r.returncode, 1)
        self.assertIn("PARAR", r.stdout)

    def test_dez_minutos_sem_avanco(self):
        self.abre()
        self.volta(11, commit=False)
        r = self.run_folha("progresso", "spec.md")
        self.assertEqual(r.returncode, 1, r.stdout)
        self.assertIn("sem commit nem veredito", r.stdout)

    def test_achado_volta_e_fim_grava_o_medidor(self):
        self.abre()
        self.falso("cvg", "echo '  - src/a.ts:$$ total velho sem aviso'\necho CHECK_VERIFY=REFUTED\nexit 1\n")
        self.assertNotIn("voltou", self.run_folha("juiz", "spec.md", "--base", "HEAD").stdout)
        self.assertIn("voltou", self.run_folha("juiz", "spec.md", "--base", "HEAD").stdout)
        self.assertEqual(self.run_folha("fim", "spec.md", "--aceita").returncode, 1)
        self.assertEqual(self.run_folha("fim", "spec.md").returncode, 0)
        r = json.loads(Path(self.d, "factory/runs.jsonl").read_text())
        self.assertEqual((r["size"], r["estimate_min"], r["passes"], r["repetido"], r["accepted"]), ("S", 20, 2, True, False))
        self.assertIn("duration_s", r)

    def test_upheld_sem_aceite_nao_grava_aceita(self):
        self.abre()
        self.falso("cvg", "echo CHECK_VERIFY=UPHELD\n")
        self.assertEqual(self.run_folha("juiz", "spec.md", "--base", "HEAD").returncode, 0)
        self.assertEqual(self.run_folha("fim", "spec.md", "--aceita").returncode, 1)

    def test_juiz_e_fundo_falham_depois_do_limite(self):
        self.abre()
        self.volta(41)
        self.falso("cvg", "echo CHECK_VERIFY=UPHELD\n")
        self.assertEqual(self.run_folha("juiz", "spec.md", "--base", "HEAD").returncode, 1)
        self.assertEqual(self.run_folha("fundo", "r", "--espera", "20", "--", "true").returncode, 1)

    def test_fundo_sem_espera_tambem_morre_no_limite(self):
        estado = self.abre()
        self.volta(40 - 3)  # reserva 3 min para registrar a lição antes do teto
        licao = self.run_folha_com_regra("licao", "spec.md", "--causa", "parada", "--regra",
                               "Confira a pausa medida antes de retomar a folha")
        self.assertEqual(licao.returncode, 0, licao.stdout + licao.stderr)
        r = self.run_folha("fundo", "s", "--espera", "0", "--", "sh", "-c", "sleep 180; echo x > ../passou")
        self.assertEqual(r.returncode, 75, r.stdout)
        subprocess.run(["sleep", "181"])  # mais que o `sleep` do comando: se ele não morreu no limite, o arquivo já existe
        self.assertFalse(Path(self.t.name, "passou").exists())

    def test_juiz_nao_roda_depois_do_teto(self):
        self.abre()
        self.volta(41)
        self.falso("cvg", "echo x >> $CHAMADAS\necho CHECK_VERIFY=UPHELD\n")
        self.assertEqual(self.run_folha("juiz", "spec.md", "--base", "HEAD").returncode, 1)
        self.assertFalse(Path(self.t.name, "chamadas").exists())

    def test_fundo_mata_no_limite_duro(self):
        self.abre()
        self.volta(41)
        r = self.run_folha("fundo", "n", "--espera", "0.3", "--", "sleep", "30")
        self.assertEqual(r.returncode, 1, r.stdout)
        self.assertIn("FUNDO=PARADO", r.stdout)

    def test_fundo_nao_inicia_filho_se_folha_ja_passou_do_teto(self):
        self.abre()
        self.volta(41)
        marcador = Path(self.t.name, "timeout-invocado")
        self.env["MARCADOR_TIMEOUT"] = str(marcador)
        self.falso("timeout", 'echo chamado > "$MARCADOR_TIMEOUT"\nexec /usr/bin/timeout "$@"\n')
        r = self.run_folha("fundo", "saldo", "--espera", "0", "--", "sh", "-c", "true")
        self.assertEqual(r.returncode, 1, r.stdout)
        self.assertFalse(marcador.exists(), "fundo chamou timeout/Popen antes de conferir o teto")
        self.assertIn("FALHA: folha sem saldo", r.stdout)

    def test_recusa_exibe_comando_oficial_de_revisao(self):
        self.abre()
        self.volta(41)
        r = self.run_folha("preflight", "spec.md")
        self.assertEqual(r.returncode, 1, r.stdout)
        self.assertIn("desempenho.py estima", r.stdout)
        self.assertIn("--revisao", r.stdout)
        self.assertIn("--causa", r.stdout)

    def test_revisao_oficial_mesma_tarefa_concede_somente_orcamento_posterior(self):
        self.abre()
        self.estimativa(tarefa=13)
        self.volta(41)
        self.run_folha("progresso", "spec.md")  # a recusa real acontece antes da revisão oficial
        self.revisao(tarefa=13, prevista=5)
        r = self.run_folha("progresso", "spec.md")
        self.assertIn("saldo adicional: 5", r.stdout)
        self.assertIn("histórico: 41", r.stdout)

    def test_revisao_de_outra_tarefa_nao_concede_saldo(self):
        self.abre()
        self.estimativa(tarefa=13)
        self.volta(41)
        self.run_folha("progresso", "spec.md")
        self.revisao(tarefa=99, prevista=30)
        r = self.run_folha("progresso", "spec.md")
        self.assertIn("PARAR", r.stdout)
        self.assertNotIn("saldo adicional", r.stdout)

    def test_revisao_depois_da_estimativa_mas_antes_da_recusa_real_nao_libera(self):
        self.abre()
        self.estimativa(tarefa=13)
        self.revisao(tarefa=13, prevista=5)
        self.volta(41)
        r = self.run_folha("progresso", "spec.md")
        self.assertIn("PROGRESSO=FALHOU", r.stdout)
        self.assertNotIn("saldo adicional", r.stdout)

    def test_revisao_de_outro_projeto_nao_transfere_saldo(self):
        self.abre()
        self.estimativa(tarefa=13)
        self.volta(41)
        self.run_folha("progresso", "spec.md")
        self.revisao(tarefa=13, prevista=30, projeto="outro-projeto")
        r = self.run_folha("progresso", "spec.md")
        self.assertIn("PARAR", r.stdout)
        self.assertNotIn("saldo adicional", r.stdout)

    def test_revisao_da_sessao_alheia_nao_transfere_saldo(self):
        self.abre()
        self.estimativa(tarefa=13)
        self.volta(41)
        self.run_folha("progresso", "spec.md")
        self.revisao(tarefa=13, prevista=30, sessao="sessao-alheia")
        r = self.run_folha("progresso", "spec.md")
        self.assertIn("PARAR", r.stdout)
        self.assertNotIn("saldo adicional", r.stdout)

    def test_revisao_valida_posterior_fica_limitada_e_nao_ressuscita_outra_folha(self):
        self.abre()
        self.estimativa(tarefa=13)
        estado2 = self.estado().with_name("outra-folha.json")
        e2 = json.loads(self.estado().read_text())
        e2["task"] = "outra-folha"
        e2["inicio"] = (datetime.datetime.now().astimezone() - datetime.timedelta(minutes=41)).isoformat()
        estado2.write_text(json.dumps(e2))
        self.volta(41)
        self.run_folha("progresso", "spec.md")
        self.revisao(tarefa=13, prevista=5)
        r = self.run_folha("fundo", "sem-saldo", "--espera", "0", "--", "true")
        self.assertGreater(r.stdout.count("saldo adicional"), 1, r.stdout)

    def test_uma_revisao_nao_libera_duas_folhas_ja_recusadas(self):
        self.estimativa(tarefa=13)
        self.abre()
        spec2 = BOM.replace("T-20261213-x", "T-20261213-x-alheia")
        self.commit("spec-d.md", spec2)
        r_inicio2 = self.run_folha("inicio", "spec-d.md")
        self.assertEqual(r_inicio2.returncode, 0, r_inicio2.stdout + r_inicio2.stderr)
        estado2 = self.estado().with_name("x-alheia.json")
        self.volta(41)
        e2 = json.loads(estado2.read_text())
        e2["inicio"] = (datetime.datetime.now().astimezone() - datetime.timedelta(minutes=41)).isoformat()
        estado2.write_text(json.dumps(e2))
        r1 = self.run_folha("progresso", "spec.md")
        r2 = self.run_folha("progresso", "spec-d.md")
        self.assertEqual(r1.returncode, 1, r1.stdout)
        self.assertIn("PARAR", r1.stdout)
        self.assertEqual(r2.returncode, 1, r2.stdout)
        self.assertIn("PARAR", r2.stdout)
        arquivo = Path(self.env["FABRICA_DESEMPENHO_DIR"], "desempenho.jsonl")
        recusas = [json.loads(x) for x in arquivo.read_text().splitlines() if json.loads(x).get("fato") == "recusa"]
        self.assertEqual(len(recusas), 2, recusas)
        self.revisao(tarefa=13, prevista=5)
        marcador = Path(self.t.name, "filho-iniciado")
        self.env["MARCADOR_TIMEOUT"] = str(marcador)
        self.falso("timeout", 'echo chamado > "$MARCADOR_TIMEOUT"\nexec /usr/bin/timeout "$@"\n')
        r = self.run_folha("fundo", "depois-da-revisao", "--espera", "0", "--", "sh", "-c", f"touch {marcador}")
        self.assertFalse(marcador.exists(), "fundo iniciou filho apesar da segunda recusa sem orçamento")
        self.assertEqual(r.returncode, 1, r.stdout)
        self.assertIn("FUNDO=PARADO", r.stdout)
        self.assertIn("FALHA: folha sem saldo", r.stdout)

    def test_mesmo_segundo_respeita_ordem_de_append(self):
        self.abre()
        self.estimativa(tarefa=13)
        self.volta(41)
        fixo = datetime.datetime.now(datetime.timezone.utc).replace(microsecond=0).isoformat()
        self.run_folha_at(fixo, "progresso", "spec.md")
        arquivo = Path(self.env["FABRICA_DESEMPENHO_DIR"], "desempenho.jsonl")
        recusa = next(json.loads(x) for x in arquivo.read_text().splitlines() if json.loads(x).get("fato") == "recusa")
        segundo = fixo.replace("+00:00", "Z")
        revisao = {"fato": "revisao", "projeto": recusa["projeto"], "tarefa": recusa["tarefa"], "hora": segundo,
                   "previsto_min": 5, "teto_min": 10, "causa": "parada", "motivo": "mesmo segundo", "razao": "fixture",
                   **{k: recusa[k] for k in ("sessao", "orca") if k in recusa}}
        with arquivo.open("a") as f:
            f.write(json.dumps(revisao) + "\n")
        r = self.run_folha_at(fixo, "progresso", "spec.md")
        self.assertIn("saldo adicional: 5", r.stdout)

    def test_append_antes_da_recusa_no_mesmo_segundo_nao_da_saldo(self):
        self.abre()
        self.estimativa(tarefa=13)
        self.volta(41)
        arquivo = Path(self.env["FABRICA_DESEMPENHO_DIR"], "desempenho.jsonl")
        fixo = datetime.datetime.now(datetime.timezone.utc).replace(microsecond=0).isoformat()
        segundo = fixo.replace("+00:00", "Z")
        revisao = {"fato": "revisao", "projeto": "teste", "tarefa": 13, "hora": segundo,
                   "previsto_min": 5, "teto_min": 10, "causa": "parada", "motivo": "mesmo segundo antes", "razao": "fixture", "sessao": "sessao-de-teste"}
        with arquivo.open("a") as f:
            f.write(json.dumps(revisao) + "\n")
        r = self.run_folha_at(fixo, "progresso", "spec.md")
        recusa = next(json.loads(x) for x in arquivo.read_text().splitlines() if json.loads(x).get("fato") == "recusa")
        recusa_segundo = datetime.datetime.fromisoformat(recusa["hora"]).astimezone(datetime.timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z")
        self.assertEqual(recusa_segundo, segundo)
        self.assertNotIn("saldo adicional", r.stdout)

    def test_folha_aberta_nao_troca_para_tarefa_da_sessao_nova(self):
        self.estimativa(tarefa=13)
        self.abre()
        self.volta(41)
        arquivo = Path(self.env["FABRICA_DESEMPENHO_DIR"], "desempenho.jsonl")
        novo = {"fato": "estimativa", "projeto": "outro-projeto", "tarefa": 99,
                "hora": datetime.datetime.now(datetime.timezone.utc).isoformat(), "quando": "antes", "pontos": 2,
                "previsto_min": 10, "teto_min": 20, "sessao": "sessao-de-teste", "razao": "troca"}
        with arquivo.open("a") as f:
            f.write(json.dumps(novo) + "\n")
        self.run_folha("progresso", "spec.md")
        recusa = next(json.loads(x) for x in arquivo.read_text().splitlines() if json.loads(x).get("fato") == "recusa")
        self.assertEqual(recusa["tarefa"], 13)


class Soma(Teto):
    test_partida_e_mediana_das_5_ultimas = test_confira_na_estimativa_e_para_no_dobro = None
    test_dez_minutos_sem_avanco = test_achado_volta_e_fim_grava_o_medidor = None
    test_upheld_sem_aceite_nao_grava_aceita = test_juiz_e_fundo_falham_depois_do_limite = None
    test_fundo_sem_espera_tambem_morre_no_limite = test_juiz_nao_roda_depois_do_teto = None
    test_fundo_mata_no_limite_duro = None

    def fim(self):
        r = self.run_folha("fim", "spec.md")
        self.assertEqual(r.returncode, 0, r.stderr)
        return json.loads(Path(self.d, "factory/runs.jsonl").read_text().splitlines()[-1])

    def test_soma_ciclos_da_mesma_folha(self):
        self.abre([{"task": "x", "duration_s": 100},                      # linha antiga: conta duration_s
                   {"task": "x-c2", "duration_s": 150, "ciclo_s": 50},    # nova: só o próprio ciclo
                   {"task_id": "T-20261212-x", "duration_s": 30},
                   {"task": "x-a", "duration_s": 9999},                   # fatia é outra folha
                   {"task": "x", "duration_s": None}])
        self.volta(5)
        r = self.fim()
        self.assertAlmostEqual(r["ciclo_s"], 300, delta=30)
        self.assertEqual(r["duration_s"], r["ciclo_s"] + 180)

    def test_ha_conta_do_inicio_da_folha(self):
        self.abre()
        self.assertEqual(self.run_folha("inicio", "spec.md", "--ha", "30").returncode, 0)
        self.assertEqual(self.run_folha("inicio", "spec.md", "--ha", "1").returncode, 0)  # não encurta
        self.assertIn("CONFIRA", self.run_folha("progresso", "spec.md").stdout)
        licao = self.run_folha_com_regra("licao", "spec.md", "--causa", "parada",
                               "--regra", "Conferir o atraso antes de fechar")
        self.assertEqual(licao.returncode, 0, licao.stdout + licao.stderr)
        self.assertAlmostEqual(self.fim()["duration_s"], 1800, delta=30)

    def test_ha_so_no_primeiro_ciclo(self):
        self.commit("spec.md", BOM)
        self.commit("factory/runs.jsonl", json.dumps({"task": "x", "duration_s": 1200}) + "\n")
        r = self.run_folha("inicio", "spec.md", "--ha", "25")
        self.assertIn("primeiro ciclo", r.stderr)
        self.assertFalse(self.estado().exists())

    def test_um_relogio_por_folha(self):
        self.abre()
        self.commit("c2.md", BOM.replace("-x\n", "-x-c2\n"))
        r = self.run_folha("inicio", "c2.md")
        self.assertIn("relógio aberto em 'x'", r.stderr)
        self.assertFalse(Path(self.d, ".git/folha/x-c2.json").exists())
        self.fim()
        self.assertEqual(self.run_folha("inicio", "c2.md").returncode, 0)

    def test_inicio_concorrente_abre_um_relogio_so(self):
        self.commit("spec.md", BOM)
        self.commit("c2.md", BOM.replace("-x\n", "-x-c2\n"))
        ps = [subprocess.Popen([sys.executable, FOLHA, "inicio", n], cwd=self.d, env=self.env,
                               stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL) for n in ("spec.md", "c2.md") * 4]
        for p in ps:
            p.wait(timeout=60)
        self.assertEqual(len(list(self.estado().parent.glob("*.json"))), 1)

    def test_fim_interrompido_nao_grava_duas_vezes(self):
        self.abre()
        estado = self.estado().read_text()
        self.fim()
        self.estado().write_text(estado)  # gravou no medidor e caiu antes de apagar o relógio
        self.fim()
        self.assertEqual(len(Path(self.d, "factory/runs.jsonl").read_text().splitlines()), 1)

    def test_ha_no_preflight(self):
        self.commit("spec.md", BOM)
        r = self.run_folha("preflight", "spec.md", "--ha", "15")
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertAlmostEqual(self.fim()["duration_s"], 900, delta=30)

    def test_ha_ruim_recusa_sem_ligar_o_relogio(self):
        self.commit("spec.md", BOM)
        for ruim in ("", "-5", "+5", "1.5", " 5", "5\n", "１０", "10000", "ontem"):
            r = self.run_folha("inicio", "spec.md", f"--ha={ruim}")
            self.assertIn("inteiro de minutos", r.stderr, repr(ruim))
            self.assertFalse(self.estado().exists())


class Fundo(Base):
    def test_loop_usa_o_kernel_desta_fabrica(self):
        self.commit("a", "1")
        self.falso("cvg", 'cp "$CVG_HOME/skills/task-loop/scripts/loop-kernel.sh" ../kernel\n')
        self.env |= {"CVG_CLAUDE_AGENT": "agentspec:python:python-developer", "CVG_HOME": "/nao/existe"}  # F12: loop sem especialista é recusado
        r = self.run_folha("fundo", "l", "--espera", "20", "--", "cvg", "loop")
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertEqual(Path(self.t.name, "kernel").read_text(), (Path(__file__).resolve().parent.parent / ".agents/skills/task-loop/scripts/loop-kernel.sh").read_text())

    def test_espera_cortada_nao_mata(self):
        self.commit("a", "1")
        args = ("fundo", "n", "--espera", "0.3", "--", "sh", "-c", "sleep 2; echo FEITO; echo x >> ../n; exit 3")
        self.assertEqual(self.run_folha(*args).returncode, 75)
        args = ("fundo", "n", "--espera", "20", *args[4:])
        for _ in range(2):
            r = self.run_folha(*args)
            self.assertEqual(r.returncode, 3, r.stdout)
            self.assertIn("FEITO", r.stdout)
        self.assertEqual(Path(self.t.name, "n").read_text(), "x\n")  # rodou uma vez só


class FundoExigePreflight(Base):
    def test_loop_de_folha_sem_relogio_e_recusado(self):
        # gami-prof-tela: preflight reprovado, script seguiu, loop rodou e o medidor ficou accepted: false
        self.commit("a", "1")
        self.falso("cvg", "echo RODOU > ../rodou\n")
        self.env["CVG_CLAUDE_AGENT"] = "agentspec:python:python-developer"
        r = self.run_folha("fundo", "l", "--espera", "20", "--", "cvg", "loop", "--issue", "cvg/tasks/T-20261222-x.md", "--agent", "claude")
        self.assertEqual(r.returncode, 2, r.stdout + r.stderr)
        self.assertIn("preflight", r.stdout + r.stderr)
        self.assertFalse(Path(self.t.name, "rodou").exists())

    def test_estimate_passa_sem_relogio(self):
        self.commit("a", "1")
        self.falso("cvg", "echo RODOU > ../rodou\n")
        self.env["CVG_CLAUDE_AGENT"] = "agentspec:python:python-developer"
        r = self.run_folha("fundo", "e", "--espera", "20", "--", "cvg", "loop", "--issue", "cvg/tasks/T-20261222-x.md", "--estimate")
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)


class FundoCommita(Base):
    def test_comando_que_commita_roda_uma_vez(self):
        self.commit("a", "1")
        cmd = "sleep 1; echo y > b; git add b; git commit -qm b; echo x >> ../n"
        r = self.run_folha("fundo", "n", "--espera", "0.2", "--", "sh", "-c", cmd)
        self.assertEqual(r.returncode, 75, r.stdout)
        r = self.run_folha("fundo", "n", "--espera", "20", "--", "sh", "-c", cmd)
        self.assertEqual(r.returncode, 0, r.stdout)
        self.assertEqual(Path(self.t.name, "n").read_text(), "x\n")


class Aceite(Base):
    def prepara(self, veredito):
        self.commit("cvg/tasks/s.md", BOM)
        self.run_folha("inicio", "cvg/tasks/s.md")
        self.commit("cvg/tasks/_state.yaml", "fila\n")
        base = self.git("rev-parse", "HEAD")
        self.commit("code.txt", "codigo\n")
        self.falso("taskspec", 'echo "$1 $(git rev-parse HEAD) $*" >> $CHAMADAS\n'
                   'echo sujo >> cvg/tasks/_state.yaml\n'
                   '[ $1 = handoff ] && { echo h > "$6"; exit 0; }\n'
                   'test -f "$4" || exit 9\necho recibo >> cvg/tasks/s.md\necho ACCEPTED=1\n')
        self.falso("cvg", f'echo "verify $(git rev-parse HEAD) $(git status --porcelain)" >> $CHAMADAS\necho CHECK_VERIFY={veredito}\n')
        return base, self.git("rev-parse", "HEAD"), self.run_folha("aceite", "cvg/tasks/s.md", "--base", base, "--espera", "30")

    def chamadas(self):
        return Path(self.t.name, "chamadas").read_text().splitlines()

    def test_ordem_e_recibos(self):
        base, codigo, r = self.prepara("UPHELD")
        self.assertEqual(r.returncode, 0, r.stdout)
        h, v, a = self.chamadas()
        self.assertTrue(h.startswith(f"handoff {base}"))
        self.assertEqual(v.strip(), f"verify {codigo}")  # árvore limpa no juiz
        self.assertTrue(a.startswith(f"accept {codigo}") and "--handoff" in a)
        self.assertIn("recibo", Path(self.d, "cvg/tasks/s.md").read_text())
        self.assertEqual(Path(self.d, "cvg/tasks/_state.yaml").read_text(), "fila\n")
        self.assertEqual(len(self.git("worktree", "list").splitlines()), 1)

    def test_reprovado_nao_aceita(self):
        _, _, r = self.prepara("REFUTED")
        self.assertNotEqual(r.returncode, 0)
        self.assertEqual(len(self.chamadas()), 2)


class SemJuiz(Aceite):
    """Juiz desligado por padrão (dono, 14/12): aceite = eval do spec em checkout limpo, sem cvg verify nem codex."""
    test_ordem_e_recibos = test_reprovado_nao_aceita = None

    def prepara(self, eval_ok=True, *flags):
        self.env.pop("FABRICA_JUIZ")
        self.commit("cvg/tasks/s.md", BOM)
        self.run_folha("inicio", "cvg/tasks/s.md")
        base = self.git("rev-parse", "HEAD")
        self.commit("package-lock.json", "{}\n")
        self.commit("code.txt", "codigo\n")
        # o accept falso faz o papel do eval: lê o código do checkout limpo e carimba o spec
        self.falso("taskspec", 'echo "$1 $(git rev-parse HEAD) $(pwd)" >> $CHAMADAS\n'
                   '[ $1 = handoff ] && { echo h > "$6"; exit 0; }\n'
                   f'grep -q codigo code.txt && test -f deps && [ {int(eval_ok)} = 1 ] || {{ echo ACCEPTED=0; exit 1; }}\n'
                   'echo "accepted: true" >> cvg/tasks/s.md\necho ACCEPTED=1\n')
        self.falso("npm", 'echo "npm $* $(git rev-parse HEAD)" >> $CHAMADAS\ntouch deps\n')
        for juiz in ("cvg", "codex", "agy", "gemini", "grok"):
            self.falso(juiz, f'echo "{juiz} $*" >> $CHAMADAS\necho CHECK_VERIFY=UPHELD\n')
        r = self.run_folha("aceite", "cvg/tasks/s.md", "--base", base, "--espera", "30", *flags)
        return base, self.git("rev-parse", "HEAD"), r

    def juizes(self):
        return [c for c in self.chamadas() if c.split()[0] in ("cvg", "codex", "agy", "gemini", "grok")]

    def registra_executor(self):
        """Parte com código tem WORKER no registro (conta-do-supervisor, R-6): a entrada que o fundo grava no estado."""
        arq = Path(self.d, ".git/folha/x.json")  # o estado da parte do BOM (id T-20261213-x)
        e = json.loads(arq.read_text())
        e["executores"] = [{"pasta": "worker", "branch": "worker-branch", "modelo": "claude-haiku-5-5", "esforco": "high",
                            "especialista": "agentspec:python:python-developer", "sessao": None}]
        arq.write_text(json.dumps(e))

    def test_aceite_sem_juiz_grava_o_aceite(self):
        base, codigo, r = self.prepara()
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertIn("JUIZ=DESLIGADO", r.stdout)
        self.assertEqual(self.juizes(), [])
        h, npm, a = self.chamadas()
        self.assertTrue(h.startswith(f"handoff {base}"))
        self.assertEqual(npm, f"npm ci --no-audit --no-fund {codigo}")  # deps do projeto no commit da folha
        self.assertTrue(a.startswith(f"accept {codigo}") and str(self.d) not in a)  # checkout limpo, não a raiz
        self.assertIn("accepted: true", Path(self.d, "cvg/tasks/s.md").read_text())
        self.assertEqual(len(self.git("worktree", "list").splitlines()), 1)
        self.registra_executor()
        r = self.run_folha("fim", "cvg/tasks/s.md", "--aceita", "--notas", "eval verde")
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        linha = json.loads(Path(self.d, "factory/runs.jsonl").read_text())
        self.assertEqual((linha["accepted"], linha["state"], linha["verify"], linha["passes"]), (True, "SETTLED", "SKIPPED", 0))
        self.assertEqual(linha["notes"], "juiz desligado pelo dono; eval verde")

    def test_eval_falhando_nao_aceita(self):
        _, _, r = self.prepara(eval_ok=False)
        self.assertNotEqual(r.returncode, 0, r.stdout)
        self.assertIn("ACEITE=FALHOU", r.stdout + r.stderr)
        self.assertEqual(self.juizes(), [])
        self.assertNotIn("accepted: true", Path(self.d, "cvg/tasks/s.md").read_text())
        self.assertEqual(self.run_folha("fim", "cvg/tasks/s.md", "--aceita").returncode, 1)
        self.assertEqual(self.run_folha("fim", "cvg/tasks/s.md").returncode, 0)
        linha = json.loads(Path(self.d, "factory/runs.jsonl").read_text())
        self.assertEqual((linha["accepted"], linha["verify"], linha["notes"]), (False, "SKIPPED", "juiz desligado pelo dono"))

    def test_juiz_codex_pedido_roda_o_caminho_antigo(self):
        base, codigo, r = self.prepara(True, "--juiz", "codex")
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertNotIn("JUIZ=DESLIGADO", r.stdout)
        verify, = self.juizes()
        self.assertTrue(verify.startswith("cvg verify") and "--judge codex" in verify and f"--base {base}" in verify)
        self.registra_executor()
        self.assertEqual(self.run_folha("fim", "cvg/tasks/s.md", "--aceita").returncode, 0)
        linha = json.loads(Path(self.d, "factory/runs.jsonl").read_text())
        self.assertEqual((linha["verify"], linha["passes"], linha["notes"]), ("UPHELD", 1, ""))

    def test_juiz_sem_pedido_nao_roda(self):
        self.prepara()
        antes = len(self.chamadas())
        r = self.run_folha("juiz", "cvg/tasks/s.md")
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertIn("JUIZ=DESLIGADO", r.stdout)
        self.assertEqual(len(self.chamadas()), antes)
        self.env["FABRICA_JUIZ"] = "gemini"
        self.assertIn("não existe", self.run_folha("juiz", "cvg/tasks/s.md").stderr)


class BaseDoBind(Aceite):
    ID = "T-20261214-x"

    def prepara_bind(self, rebind_apos_codigo=False, codigo=True):
        self.commit("cvg/tasks/s.md", BOM.replace("---\n", f"---\nid: {self.ID}\n", 1))
        self.run_folha("inicio", "cvg/tasks/s.md")
        antes = self.git("rev-parse", "HEAD")
        self.commit(f"cvg/execution/{self.ID}/p.yaml", "bind\n")
        bind = self.git("rev-parse", "HEAD")
        if codigo:
            self.commit("code.txt", "codigo\n")
        if rebind_apos_codigo:
            self.commit(f"cvg/execution/{self.ID}/p.yaml", "rebind\n")
        self.falso("taskspec", '[ $1 = handoff ] && { echo "$(git rev-parse HEAD)" >> $CHAMADAS; echo h > "$6"; exit 0; }\n'
                   'echo ACCEPTED=1\n')
        self.falso("cvg", 'echo "$*" >> $CHAMADAS\necho CHECK_VERIFY=UPHELD\n')
        return antes, bind

    def test_base_anterior_ao_bind_recusada_antes_do_juiz(self):
        antes, bind = self.prepara_bind()
        for acao, base in (("aceite", antes), ("juiz", antes), ("aceite", ""), ("juiz", "")):
            r = self.run_folha(acao, "cvg/tasks/s.md", "--base", base)
            self.assertNotEqual(r.returncode, 0)
            self.assertIn(f"use --base {bind}", r.stdout + r.stderr)
        self.assertFalse(Path(self.t.name, "chamadas").exists())

    def test_sem_base_deriva_o_bind(self):
        _, bind = self.prepara_bind()
        r = self.run_folha("aceite", "cvg/tasks/s.md", "--espera", "30")
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        handoff, juiz = self.chamadas()
        self.assertEqual(handoff, bind)
        self.assertIn(f"--base {bind}", juiz)

    def test_base_simbolica_vira_sha(self):
        _, bind = self.prepara_bind(codigo=False)
        r = self.run_folha("juiz", "cvg/tasks/s.md", "--base", "HEAD")
        self.assertIn(f"--base {bind}", self.chamadas()[0], r.stdout + r.stderr)

    def test_rebind_apos_codigo_nao_esconde_o_codigo(self):
        _, bind = self.prepara_bind(rebind_apos_codigo=True)
        r = self.run_folha("juiz", "cvg/tasks/s.md")
        self.assertIn(f"--base {bind}", self.chamadas()[0], r.stdout + r.stderr)

    def test_base_explicita_depois_do_codigo_recusada(self):
        _, bind = self.prepara_bind(rebind_apos_codigo=True)
        r = self.run_folha("juiz", "cvg/tasks/s.md", "--base", self.git("rev-parse", "HEAD"))
        self.assertIn(f"use --base {bind}", r.stdout + r.stderr)
        self.assertFalse(Path(self.t.name, "chamadas").exists())

    def test_codigo_revertido_entre_binds_conta(self):
        _, bind = self.prepara_bind()
        self.git("revert", "--no-edit", "HEAD")
        base = self.git("rev-parse", "HEAD")
        r = self.run_folha("juiz", "cvg/tasks/s.md", "--base", base)
        self.assertIn(f"use --base {bind}", r.stdout + r.stderr)
        self.commit(f"cvg/execution/{self.ID}/p.yaml", "rebind\n")
        r = self.run_folha("juiz", "cvg/tasks/s.md")
        self.assertIn(f"--base {bind}", self.chamadas()[0], r.stdout + r.stderr)

    def test_id_entre_aspas_e_bind_descartado_no_merge(self):
        antes, _ = self.prepara_bind(codigo=False)
        self.git("checkout", "-q", "-b", "sem-bind", antes)
        self.commit("cvg/outro", "o\n")
        self.git("merge", "-q", "--no-ff", "--no-commit", "-s", "ours", "@{-1}")
        self.git("commit", "-q", "-m", "merge sem o bind")
        spec = Path(self.d, "cvg/tasks/s.md")
        self.commit("cvg/tasks/s.md", spec.read_text().replace(f"id: {self.ID}", f'id: "{self.ID}"'))
        r = self.run_folha("juiz", "cvg/tasks/s.md", "--base", antes)
        self.assertIn("é anterior ao bind", r.stdout + r.stderr)

    def test_merge_que_volta_codigo_antigo_conta(self):
        self.commit("velho.txt", "v1\n")
        fork = self.git("rev-parse", "HEAD")
        self.commit("velho.txt", "v2\n")
        _, bind = self.prepara_bind(codigo=False)
        self.git("checkout", "-q", "-b", "antigo", fork)
        self.commit("cvg/lado", "l\n")
        self.git("checkout", "-q", "-")
        self.git("merge", "-q", "--no-ff", "--no-commit", "antigo")
        self.git("checkout", "antigo", "--", "velho.txt")
        self.git("commit", "-q", "-m", "merge volta v1")
        self.commit(f"cvg/execution/{self.ID}/p.yaml", "rebind\n")
        r = self.run_folha("juiz", "cvg/tasks/s.md")
        self.assertIn(f"--base {bind}", self.chamadas()[0], r.stdout + r.stderr)

    def test_rename_para_factory_e_nome_acentuado(self):
        self.commit("velho.txt", "v1\n")
        _, bind = self.prepara_bind(codigo=False)
        self.commit("factory/lições.md", "l\n")
        ok = self.git("rev-parse", "HEAD")
        self.run_folha("juiz", "cvg/tasks/s.md", "--base", ok)
        self.assertIn(f"--base {ok}", self.chamadas()[0])
        self.git("mv", "velho.txt", "factory/velho.txt")
        self.git("commit", "-q", "-m", "mv")
        r = self.run_folha("juiz", "cvg/tasks/s.md", "--base", self.git("rev-parse", "HEAD"))
        self.assertIn(f"use --base {bind}", r.stdout + r.stderr)

    def test_binds_paralelos_com_codigo_pedem_branch_nova(self):
        self.commit("cvg/tasks/s.md", BOM.replace("---\n", f"---\nid: {self.ID}\n", 1))
        self.run_folha("inicio", "cvg/tasks/s.md")
        fork = self.git("rev-parse", "HEAD")
        self.falso("cvg", 'echo "$*" >> $CHAMADAS\necho CHECK_VERIFY=UPHELD\n')
        for ramo in ("a", "b"):
            self.git("checkout", "-q", "-b", ramo, fork)
            self.commit(f"{ramo}.txt", "codigo\n")
            self.commit(f"cvg/execution/{self.ID}/{ramo}.yaml", "bind\n")
        self.git("merge", "-q", "--no-ff", "-m", "junta", "a")
        r = self.run_folha("juiz", "cvg/tasks/s.md")
        self.assertIn("numa branch nova", r.stdout + r.stderr)
        self.assertFalse(Path(self.t.name, "chamadas").exists())

    def test_codigo_so_no_merge_entre_binds_conta(self):
        _, bind = self.prepara_bind(codigo=False)
        self.git("checkout", "-q", "-b", "lado")
        self.commit("cvg/lado", "l\n")
        self.git("checkout", "-q", "-")
        self.git("merge", "-q", "--no-ff", "--no-commit", "lado")
        self.commit("so_no_merge.txt", "codigo\n")
        self.commit(f"cvg/execution/{self.ID}/p.yaml", "rebind\n")
        r = self.run_folha("juiz", "cvg/tasks/s.md")
        self.assertIn(f"--base {bind}", self.chamadas()[0], r.stdout + r.stderr)


# os testes herdados de Aceite já rodam na própria classe
for _n in [n for n in dir(Aceite) if n.startswith("test_")]:
    setattr(BaseDoBind, _n, None)


class AceiteSujeira(Aceite):
    test_ordem_e_recibos = test_reprovado_nao_aceita = None

    def test_alteracao_local_depois_do_aceite_recusa(self):
        base, _, r = self.prepara("UPHELD")
        self.assertEqual(r.returncode, 0, r.stdout)
        Path(self.d, "code.txt").write_text("mudou sem commit\n")
        r = self.run_folha("aceite", "cvg/tasks/s.md", "--base", base)
        self.assertEqual(r.returncode, 1)
        self.assertIn("árvore suja", r.stderr)

    def test_so_recibos_voltam(self):
        self.commit("cvg/tasks/s.md", BOM)
        self.run_folha("inicio", "cvg/tasks/s.md")
        base = self.git("rev-parse", "HEAD")
        self.falso("taskspec", '[ $1 = handoff ] && { echo h > "$6"; exit 0; }\necho lixo > lixo.txt\necho ACCEPTED=1\n')
        self.falso("cvg", "echo CHECK_VERIFY=UPHELD\n")
        r = self.run_folha("aceite", "cvg/tasks/s.md", "--base", base, "--espera", "30")
        self.assertEqual(r.returncode, 0, r.stdout)
        self.assertFalse(Path(self.d, "lixo.txt").exists())


class DepoisDoAceite(Aceite):
    test_ordem_e_recibos = test_reprovado_nao_aceita = None

    def abre(self):
        self.commit("spec.md", BOM)
        self.run_folha("inicio", "spec.md")
        base = self.git("rev-parse", "HEAD")
        self.falso("taskspec", '[ $1 = handoff ] && { echo h > "$6"; exit 0; }\necho ACCEPTED=1\n')
        self.falso("cvg", "echo CHECK_VERIFY=UPHELD\n")
        r = self.run_folha("aceite", "spec.md", "--base", base, "--espera", "30")
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        return base

    def test_fim_recusa_codigo_posterior(self):
        self.abre()
        self.commit("novo.txt", "sem julgamento")
        self.assertIn("mudou depois", self.run_folha("fim", "spec.md", "--aceita").stderr)

    def test_fim_aceita_o_codigo_julgado(self):
        self.abre()
        r = self.run_folha("fim", "spec.md", "--aceita")
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        linha = json.loads(Path(self.d, "factory/runs.jsonl").read_text().splitlines()[-1])
        self.assertTrue(linha["accepted"])
        self.assertEqual([x["nome"] for x in linha["agentes"]], ["Ada", "Nina", "Vera"])

    def test_arquivo_novo_sem_add_recusa(self):
        base = self.abre()
        Path(self.d, "novo.ts").write_text("x")
        self.assertIn("árvore suja", self.run_folha("aceite", "spec.md", "--base", base).stderr)


class Protecoes(Aceite):
    test_ordem_e_recibos = test_reprovado_nao_aceita = None

    def test_sem_relogio_recusa(self):
        self.commit("s.md", BOM)
        r = self.run_folha("aceite", "s.md", "--base", "HEAD")
        self.assertIn("sem relógio", r.stderr)

    def test_nao_sobrescreve_spec_editado(self):
        base, _, r = self.prepara("UPHELD")
        self.git("checkout", "-q", "--", ".")
        Path(self.d, "cvg/tasks/s.md").write_text(BOM + "nota local\n")
        r = self.run_folha("aceite", "cvg/tasks/s.md", "--base", base, "--espera", "30", "--de-novo")
        self.assertNotEqual(r.returncode, 0)
        self.assertIn("nota local", Path(self.d, "cvg/tasks/s.md").read_text())


class ReciboDoLoop(Base):
    """Kernel antigo comitava o recibo. O aceite recusa a árvore que o tenha; o kernel novo não o comita."""
    SPEC = "cvg/tasks/s.md"
    ASSUNTO = "T-20261213-x: protected acceptance"
    REG = "cvg/.taskspec/acceptance/T-20261213-x/ab.json"

    def recibo(self, assunto=ASSUNTO, reg=REG):
        self.commit(self.SPEC, BOM)
        self.run_folha("inicio", self.SPEC)
        base = self.git("rev-parse", "HEAD")
        for nome, texto in {reg: "{}\n", self.SPEC: BOM + "carimbo\n"}.items():
            Path(self.d, nome).parent.mkdir(parents=True, exist_ok=True)
            Path(self.d, nome).write_text(texto)
            self.git("add", nome)
        self.git("commit", "-q", "-m", assunto)
        self.falso("taskspec", '[ $1 = handoff ] && { echo h > "$6"; exit 0; }\necho ACCEPTED=1\n')
        self.falso("cvg", 'git rev-parse "HEAD^{tree}" >> $CHAMADAS\necho CHECK_VERIFY=UPHELD\n')
        return base

    def test_recibo_sob_correcao_falha_fechada(self):
        # cartao-c-c2: recibo 12da7fe e correção ab92612 por cima. Antes o aceite julgava a árvore com o recibo (BLAST_RADIUS).
        base = self.recibo()
        self.commit("code.txt", "correcao do achado\n")
        topo = self.git("rev-parse", "HEAD")
        r = self.run_folha("aceite", self.SPEC, "--base", base, "--espera", "30")
        self.assertNotEqual(r.returncode, 0)
        self.assertIn("ACEITE=FALHOU recibo do cvg loop comitado", r.stdout + r.stderr)
        self.assertIn("rode o cvg loop de novo", r.stdout + r.stderr)
        self.assertFalse(Path(self.t.name, "chamadas").exists())  # o juiz nem roda
        self.assertEqual(self.git("rev-parse", "HEAD"), topo)  # nada é reescrito
        self.assertIn(self.ASSUNTO, self.git("log", "--format=%s"))

    def test_juiz_recusa_recibo_comitado(self):
        base = self.recibo()
        r = self.run_folha("juiz", self.SPEC, "--base", base)
        self.assertNotEqual(r.returncode, 0)
        self.assertIn("ACEITE=FALHOU recibo do cvg loop comitado", r.stderr)
        self.assertFalse(Path(self.t.name, "chamadas").exists())

    def test_recibo_de_outra_folha_nao_bloqueia(self):
        base = self.recibo("T-20261213-y: protected acceptance", reg="cvg/.taskspec/acceptance/T-20261213-y/ab.json")
        self.commit("code.txt", "codigo\n")
        r = self.run_folha("aceite", self.SPEC, "--base", base, "--espera", "30")
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)

    def test_aceite_le_e_grava_o_recibo_fora_da_arvore(self):
        self.commit(self.SPEC, BOM)
        self.run_folha("inicio", self.SPEC)
        base = self.git("rev-parse", "HEAD")
        self.commit("code.txt", "codigo\n")
        self.falso("taskspec", 'echo "$TASKSPEC_ACCEPTANCE_DIR" >> $CHAMADAS\n'
                   '[ $1 = handoff ] && { echo h > "$6"; exit 0; }\necho ACCEPTED=1\n')
        self.falso("cvg", "echo CHECK_VERIFY=UPHELD\n")
        r = self.run_folha("aceite", self.SPEC, "--base", base, "--espera", "30")
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        destino = Path(self.d, ".git", "cvg-recibos").resolve()
        usados = Path(self.t.name, "chamadas").read_text().split()
        self.assertEqual(len(usados), 2)  # handoff e accept
        self.assertEqual({Path(u).resolve() for u in usados}, {destino})
        self.assertFalse(Path(self.d, "cvg/.taskspec").exists())  # nada de recibo na árvore

    def test_id_do_spec_vem_do_commit(self):
        base = self.recibo()
        Path(self.d, self.SPEC).write_text(BOM.replace("T-20261213-x", "T-20261213-z"))  # worktree com outro id
        self.run_folha("inicio", self.SPEC)  # relógio do id novo: a recusa tem de vir do id do commit, não da falta de relógio
        r = self.run_folha("aceite", self.SPEC, "--base", base, "--espera", "30")
        self.assertIn("ACEITE=FALHOU recibo do cvg loop comitado", r.stdout + r.stderr)

    def test_recibo_antes_da_arvore_suja(self):
        base = self.recibo()
        Path(self.d, "novo.txt").write_text("sem commit\n")
        r = self.run_folha("aceite", self.SPEC, "--base", base, "--espera", "30")
        self.assertIn("ACEITE=FALHOU recibo do cvg loop comitado", r.stdout + r.stderr)

    def test_aceite_interno_confere_o_commit_julgado(self):
        base = self.recibo()  # o recibo é o HEAD: é o commit que o _aceite julgaria
        r = self.run_folha("_aceite", self.SPEC, "--base", base)
        self.assertNotEqual(r.returncode, 0)
        self.assertIn("ACEITE=FALHOU recibo do cvg loop comitado", r.stdout + r.stderr)
        self.assertFalse(Path(self.t.name, "chamadas").exists())  # o juiz nem roda


class HistoricoReescrito(Base):
    SPEC = "cvg/tasks/s.md"

    def bind_e_codigo(self):
        self.commit(self.SPEC, BOM)
        self.run_folha("inicio", self.SPEC)
        self.commit("cvg/execution/T-20261213-x/p.yaml", "bind\n")
        self.commit("code.txt", "codigo\n")
        self.falso("cvg", "echo CHECK_VERIFY=UPHELD\n")

    def recusa(self, *a):
        r = self.run_folha(*a)
        self.assertNotEqual(r.returncode, 0)
        self.assertIn("histórico reescrito", r.stderr)

    def test_teste_do_achado_movido_para_antes_do_bind(self):
        self.bind_e_codigo()
        self.assertEqual(self.run_folha("juiz", self.SPEC).returncode, 0)
        bind, codigo = self.git("rev-parse", "HEAD~1"), self.git("rev-parse", "HEAD")
        self.git("reset", "-q", "--hard", f"{bind}~1")
        self.commit("tests/achado.spec.ts", "teste\n")
        self.git("cherry-pick", bind, codigo)
        self.recusa("juiz", self.SPEC)
        self.recusa("aceite", self.SPEC)

    def test_head_que_andou_durante_o_juiz(self):
        self.bind_e_codigo()
        self.falso("cvg", "git commit -q --amend -m outro\necho CHECK_VERIFY=UPHELD\n")
        self.recusa("juiz", self.SPEC)

    def test_commit_novo_durante_o_juiz_nao_aprova(self):
        self.bind_e_codigo()
        self.falso("cvg", "git commit -q --allow-empty -m outro\necho CHECK_VERIFY=UPHELD\n")
        r = self.run_folha("juiz", self.SPEC)
        self.assertNotEqual(r.returncode, 0)
        self.assertIn("HEAD mudou durante o juiz", r.stdout)
        self.assertNotIn("CHECK_VERIFY=UPHELD", r.stdout)

    def test_emenda_durante_o_juiz_protege_os_dois(self):
        self.bind_e_codigo()
        head = self.git("rev-parse", "HEAD")
        self.falso("cvg", "git commit -q --amend -m outro\necho CHECK_VERIFY=UPHELD\n")
        self.assertNotEqual(self.run_folha("juiz", self.SPEC).returncode, 0)
        self.git("reset", "-q", "--keep", head)
        self.recusa("juiz", self.SPEC)

    def test_reescrito_depois_do_aceite(self):
        self.bind_e_codigo()
        self.falso("taskspec", '[ $1 = handoff ] && { echo h > "$6"; exit 0; }\necho ACCEPTED=1\n')
        r = self.run_folha("aceite", self.SPEC, "--espera", "30")
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        self.git("commit", "-q", "--amend", "-m", "x")
        r = self.run_folha("fim", self.SPEC, "--aceita")
        self.assertNotEqual(r.returncode, 0)
        self.assertIn("histórico reescrito", r.stderr)

    def test_aceite_reescrito_durante_o_juiz(self):
        self.bind_e_codigo()
        self.falso("taskspec", '[ $1 = handoff ] && { echo h > "$6"; exit 0; }\necho ACCEPTED=1\n')
        self.falso("cvg", f"git -C {self.d} commit -q --amend -m outro\necho CHECK_VERIFY=UPHELD\n")
        r = self.run_folha("aceite", self.SPEC, "--espera", "30")
        self.assertNotEqual(r.returncode, 0)
        self.assertIn("histórico reescrito", r.stdout)

    def test_veredito_antigo_sem_commit(self):
        self.bind_e_codigo()
        estado = Path(self.d, ".git/folha/x.json")
        antigo = {"t": datetime.datetime.now().astimezone().isoformat(), "veredito": "REFUTED", "achados": ["a"]}
        estado.write_text(json.dumps({**json.loads(estado.read_text()), "vereditos": [antigo]}))
        r = self.run_folha("juiz", self.SPEC)
        self.assertNotEqual(r.returncode, 0)
        self.assertIn("sem o commit julgado", r.stderr)

    def test_aceite_sem_estado_da_folha(self):
        self.bind_e_codigo()
        Path(self.d, ".git/folha/x.json").unlink()
        r = self.run_folha("aceite", self.SPEC)
        self.assertNotEqual(r.returncode, 0)
        self.assertIn("folha sem relógio", r.stderr)

    def test_rebase_antes_do_juiz_do_aceite(self):
        self.bind_e_codigo()
        base = self.git("rev-parse", "HEAD~1")
        self.git("commit", "-q", "--amend", "-m", "x")
        self.git("reset", "-q", "--hard", f"{base}~1")
        self.commit("code.txt", "outro\n")
        self.falso("taskspec", '[ $1 = handoff ] && { echo h > "$6"; exit 0; }\necho ACCEPTED=1\n')
        r = self.run_folha("_aceite", self.SPEC, "--base", base)
        self.assertNotEqual(r.returncode, 0)
        self.assertIn("saiu do HEAD", r.stderr)

    def test_folha_fechada_durante_o_juiz(self):
        self.bind_e_codigo()
        self.falso("cvg", f"rm {self.d}/.git/folha/x.json\necho CHECK_VERIFY=UPHELD\n")
        r = self.run_folha("juiz", self.SPEC)
        self.assertNotEqual(r.returncode, 0)
        self.assertIn("folha sem relógio", r.stderr)

    def test_folha_fechada_durante_o_accept(self):
        self.bind_e_codigo()
        self.falso("taskspec", f'[ $1 = handoff ] && {{ echo h > "$6"; exit 0; }}\nrm {self.d}/.git/folha/x.json\necho ACCEPTED=1\n')
        r = self.run_folha("aceite", self.SPEC, "--espera", "30")
        self.assertNotEqual(r.returncode, 0)
        self.assertIn("fechada durante o aceite", r.stdout)

    def test_veredito_tardio_protege_o_commit(self):
        self.bind_e_codigo()
        self.falso("cvg", "sleep 1; echo CHECK_VERIFY=REFUTED; exit 1\n")
        codigo = f"import sys; sys.path.insert(0, {str(Path(FOLHA).parent)!r}); import folha; folha.JUIZ_S = 0; sys.exit(folha.main())"
        r = subprocess.run([sys.executable, "-B", "-c", codigo, "juiz", self.SPEC], cwd=self.d, env=self.env, capture_output=True, text=True, timeout=60)
        self.assertIn("PARADO: juiz levou", r.stdout, r.stderr)
        self.git("commit", "-q", "--amend", "-m", "x")
        self.recusa("juiz", self.SPEC)

    def test_reprovado_e_depois_reescrito(self):
        self.bind_e_codigo()
        self.falso("cvg", "echo CHECK_VERIFY=REFUTED; echo '  - achado'; exit 1\n")
        self.run_folha("juiz", self.SPEC)
        self.git("commit", "-q", "--amend", "-m", "x")
        self.recusa("juiz", self.SPEC)

    def test_error_antigo_sem_commit(self):
        self.bind_e_codigo()
        estado = Path(self.d, ".git/folha/x.json")
        antigo = {"t": datetime.datetime.now().astimezone().isoformat(), "veredito": "ERROR", "achados": ["a"]}
        estado.write_text(json.dumps({**json.loads(estado.read_text()), "vereditos": [antigo]}))
        r = self.run_folha("juiz", self.SPEC)
        self.assertNotEqual(r.returncode, 0)
        self.assertIn("sem o commit julgado", r.stderr)

    def test_veredito_concorrente_no_fim_do_aceite(self):
        self.bind_e_codigo()
        estado = Path(self.d, ".git/folha/x.json")
        sumido = self.git("commit-tree", "HEAD^{tree}", "-m", "sumido")
        # o checar roda entre a conferência do aceite e a gravação: é onde o juiz concorrente grava
        codigo = f"""import sys, json; sys.path.insert(0, {str(Path(FOLHA).parent)!r}); import folha
antes = folha.checar
def checar(e):
    s = json.load(open({str(estado)!r}))
    if len(s["vereditos"]) == 1:
        s["vereditos"].append({{"t": s["vereditos"][0]["t"], "veredito": "REFUTED", "achados": [], "heads": [{sumido!r}]}})
        json.dump(s, open({str(estado)!r}, "w"))
    return antes(e)
folha.checar = checar
sys.exit(folha.main())"""
        self.falso("taskspec", '[ $1 = handoff ] && { echo h > "$6"; exit 0; }\necho ACCEPTED=1\n')
        base = self.git("rev-parse", "HEAD~1")
        r = subprocess.run([sys.executable, "-B", "-c", codigo, "_aceite", self.SPEC, "--base", base], cwd=self.d, env=self.env, capture_output=True, text=True, timeout=60)
        self.assertNotEqual(r.returncode, 0, r.stdout)
        self.assertIn("histórico reescrito", r.stderr)
        self.assertNotIn("aceito", json.loads(estado.read_text()))

    def test_veredito_com_saida_incoerente_protege_o_commit(self):
        self.bind_e_codigo()
        self.falso("cvg", "echo CHECK_VERIFY=UPHELD; exit 1\n")
        self.assertNotEqual(self.run_folha("juiz", self.SPEC).returncode, 0)
        self.git("commit", "-q", "--amend", "-m", "x")
        self.recusa("juiz", self.SPEC)

    def test_saida_fechada_nao_perde_a_rodada(self):
        self.bind_e_codigo()
        self.falso("cvg", "sleep 1; echo CHECK_VERIFY=UPHELD\n")
        p = subprocess.Popen([sys.executable, FOLHA, "juiz", self.SPEC], cwd=self.d, env=self.env, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL)
        p.stdout.readline()
        p.stdout.close()
        p.wait(timeout=60)
        self.assertEqual(len(json.loads(Path(self.d, ".git/folha/x.json").read_text())["vereditos"]), 1)

    def test_saida_com_bytes_invalidos_grava_a_rodada(self):
        self.bind_e_codigo()
        self.falso("cvg", "printf '\\377\\n'; echo CHECK_VERIFY=UPHELD\n")
        r = self.run_folha("juiz", self.SPEC)
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertEqual(len(json.loads(Path(self.d, ".git/folha/x.json").read_text())["vereditos"]), 1)

    def test_commit_por_cima_do_julgado_segue(self):
        self.bind_e_codigo()
        self.assertEqual(self.run_folha("juiz", self.SPEC).returncode, 0)
        self.commit("tests/achado.spec.ts", "teste\n")
        r = self.run_folha("juiz", self.SPEC)
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)

    def test_commit_mais_novo_que_o_bind_antes_dele(self):
        self.commit(self.SPEC, BOM)
        self.run_folha("inicio", self.SPEC)
        self.env["GIT_AUTHOR_DATE"] = "2030-01-01T00:00:00Z"
        self.commit("tests/achado.spec.ts", "teste\n")
        del self.env["GIT_AUTHOR_DATE"]
        self.commit("cvg/execution/T-20261213-x/p.yaml", "bind\n")
        self.recusa("juiz", self.SPEC)


class Piso(Base):
    def test_piso_xs_e_medidor_relido_com_a_folha_aberta(self):
        self.commit("spec.md", BOM.replace("effort: S", "effort: XS"))
        self.assertIn("ESTIMATIVA=10 min", self.run_folha("inicio", "spec.md").stdout)
        linha = {"size": "XS", "estimate_min": 10, "duration_s": 1800, "accepted": True}
        self.commit("factory/runs.jsonl", json.dumps(linha) + "\n")
        self.assertIn("ESTIMATIVA=30", self.run_folha("inicio", "spec.md").stdout)

    def test_reclassificar_o_effort_recalcula_o_teto(self):
        self.commit("spec.md", BOM.replace("effort: S", "effort: XS"))
        self.assertIn("ESTIMATIVA=10 min (XS)", self.run_folha("inicio", "spec.md").stdout)
        self.commit("spec.md", BOM)
        self.assertIn("ESTIMATIVA=20 min (S)", self.run_folha("inicio", "spec.md").stdout)
        self.assertEqual(json.loads(Path(self.d, ".git/folha/x.json").read_text())["size"], "S")

    def test_duracao_zero_entra_na_mediana(self):
        linhas = [{"size": "S", "estimate_min": 20, "duration_s": m * 60, "accepted": True} for m in (0, 5, 10, 40, 50)]
        self.commit("factory/runs.jsonl", "".join(json.dumps(r) + "\n" for r in linhas))
        self.commit("spec.md", BOM)
        self.assertIn("ESTIMATIVA=20 min", self.run_folha("inicio", "spec.md").stdout)

    def test_mediana_abaixo_do_piso_e_estado_editado(self):
        linha = {"size": "S", "estimate_min": 20, "duration_s": 300, "accepted": True}
        self.commit("factory/runs.jsonl", json.dumps(linha) + "\n")
        self.commit("spec.md", BOM)
        self.assertIn("ESTIMATIVA=20 min", self.run_folha("inicio", "spec.md").stdout)
        estado = Path(self.d, ".git/folha/x.json")
        estado.write_text(json.dumps({**json.loads(estado.read_text()), "estimate_min": 90}))
        self.assertIn("ESTIMATIVA=20 min", self.run_folha("inicio", "spec.md").stdout)


class Previa(Base):
    def test_windows_que_nao_abre_falha(self):
        pagina = Path(self.t.name, "p.html")
        pagina.write_text("painel custo")
        self.falso("systemctl", "exit 0\n")
        self.falso("curl-win", "exit 7\n")
        self.env["FOLHA_CURL_WIN"] = str(self.fake / "curl-win")
        r = self.run_folha("previa", "--unit", "u", "--url", pagina.as_uri(), "--contem", "painel")
        self.assertEqual(r.returncode, 1)
        self.assertIn("Windows não abre", r.stdout)
        self.falso("curl-win", "echo 'sou o Orca'\n")
        self.assertEqual(self.run_folha("previa", "--unit", "u", "--url", pagina.as_uri(), "--contem", "painel").returncode, 0)


class PisoConferencia(Base):
    def linha(self, **k):
        return json.dumps({"size": "S", "estimate_min": 20, "duration_s": 600, "accepted": True, **k}) + "\n"

    def test_estimativa_nunca_abaixo_da_conferencia_medida(self):
        self.commit("factory/runs.jsonl", self.linha(conferencia_s=2400) + self.linha(conferencia_s=1800, accepted=False))
        self.commit("spec.md", BOM)
        self.assertIn("ESTIMATIVA=40 min", self.run_folha("inicio", "spec.md").stdout)

    def test_estimativa_nunca_abaixo_do_maior_ciclo_medido(self):
        # F9a: ciclo parado no limite (46 min, não aceito) também sobe a estimativa da próxima folha do tamanho
        self.commit("factory/runs.jsonl", self.linha(ciclo_s=600) + self.linha(ciclo_s=2760, accepted=False))
        self.commit("spec.md", BOM)
        self.assertIn("ESTIMATIVA=46 min", self.run_folha("inicio", "spec.md").stdout)

    def test_ciclo_de_outro_tamanho_nao_conta(self):
        self.commit("factory/runs.jsonl", self.linha(size="XS", ciclo_s=6000))
        self.commit("spec.md", BOM)
        self.assertIn("ESTIMATIVA=20 min", self.run_folha("inicio", "spec.md").stdout)

    def test_conferencia_de_outro_tamanho_nao_conta(self):
        self.commit("factory/runs.jsonl", self.linha(size="XS", conferencia_s=6000))
        self.commit("spec.md", BOM)
        self.assertIn("ESTIMATIVA=20 min", self.run_folha("inicio", "spec.md").stdout)

    def test_fim_grava_a_conferencia(self):
        self.commit("spec.md", BOM)
        self.run_folha("inicio", "spec.md")
        r = self.run_folha("fim", "spec.md", "--conferencia", "25")
        self.assertEqual(r.returncode, 0, r.stderr)
        self.assertEqual(json.loads(Path(self.d, "factory/runs.jsonl").read_text().splitlines()[-1])["conferencia_s"], 1500)

    def test_fim_grava_a_liquidacao_e_ela_soma_ao_piso_sem_folha_medida(self):
        self.commit("spec.md", BOM)
        self.run_folha("inicio", "spec.md")
        r = self.run_folha("fim", "spec.md", "--liquidacao", "15")  # sem --aceita: não conta como folha medida
        self.assertEqual(r.returncode, 0, r.stderr)
        self.assertEqual(json.loads(Path(self.d, "factory/runs.jsonl").read_text().splitlines()[-1])["liquidacao_s"], 900)
        self.run_folha("fim", "spec.md")
        self.commit("spec2.md", BOM)
        self.assertIn("ESTIMATIVA=35.0 min", self.run_folha("inicio", "spec2.md").stdout)

    def test_liquidacao_negativa_e_recusada(self):
        self.commit("spec.md", BOM)
        self.run_folha("inicio", "spec.md")
        self.assertNotEqual(self.run_folha("fim", "spec.md", "--liquidacao", "-1").returncode, 0)

    def test_conferencia_invalida_e_recusada(self):
        self.commit("spec.md", BOM)
        self.run_folha("inicio", "spec.md")
        self.assertNotEqual(self.run_folha("fim", "spec.md", "--conferencia", "-3").returncode, 0)


class Avisos(Base):
    def setUp(self):
        super().setUp()
        self.falso("node", "echo v25.8.2\n")
        self.commit(".gitignore", "node_modules/\n")
        Path(self.d, "node_modules").mkdir()

    def roda(self, arquivos):
        for nome, texto in arquivos.items():
            self.commit(nome, texto)
        self.commit("spec.md", BOM)
        r = self.run_folha("preflight", "spec.md")
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)  # aviso não reprova
        return r.stdout

    def test_nvmrc_vale_sobre_engines(self):
        out = self.roda({"package.json": '{"engines": {"node": "25"}}', ".nvmrc": "v24.1.0\n"})
        self.assertIn("AVISO: node local v25 difere do fixado 24 (.nvmrc)", out)

    def test_engines(self):
        self.assertIn("(engines.node)", self.roda({"package.json": '{"engines": {"node": "^24"}}'}))

    def test_workflow(self):
        out = self.roda({"package.json": "{}", ".github/workflows/ci.yml": "        with:\n          node-version: 24\n"})
        self.assertIn("fixado 24 (.github/workflows/ci.yml)", out)

    def test_igual_nao_avisa(self):
        self.assertNotIn("AVISO", self.roda({"package.json": "{}", ".nvmrc": "25\n"}))

    def test_faixa_sem_pin_e_json_invalido_nao_avisam(self):
        for pkg in ('{"engines": {"node": ">=22"}}', "{}", "{quebrado", '{"engines": null}'):
            with self.subTest(pkg=pkg):
                Path(self.t.name, "repo/.git/folha").exists() and __import__("shutil").rmtree(Path(self.d, ".git/folha"))
                self.assertNotIn("AVISO", self.roda({"package.json": pkg}))

    def test_sem_node_no_path_nao_quebra(self):
        os.remove(Path(self.fake, "node"))
        self.falso("node", "exit 127\n")
        self.assertNotIn("AVISO", self.roda({"package.json": "{}", ".nvmrc": "24\n"}))

    def test_nao_rastreado_no_worktree_principal_avisa(self):
        self.commit("spec.md", BOM.replace("effort: S", "effort: S\ncreates_paths: [lib/nova.ts]"))
        wt = Path(self.t.name, "wt")
        self.git("worktree", "add", "-q", "-b", "folha", str(wt))
        Path(self.d, "lib").mkdir()
        Path(self.d, "lib/nova.ts").write_text("sobra")
        r = subprocess.run([sys.executable, FOLHA, "preflight", "spec.md"], cwd=wt, env=self.env,
                           capture_output=True, text=True, timeout=60)
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertIn("AVISO: NAO_RASTREADO", r.stdout)


class UsoLimpo(Preflight):
    def setUp(self):
        super().setUp()
        origem = Path(self.t.name, "origem.git")
        sub = lambda *a, cwd=None: subprocess.run(["git", *a], cwd=cwd, env=self.env, check=True, capture_output=True, text=True)
        sub("init", "-q", "--bare", str(origem))
        self.uso = Path(self.t.name, "uso")
        sub("clone", "-q", str(origem), str(self.uso))
        sub("commit", "-q", "--allow-empty", "-m", "a", cwd=self.uso)
        sub("push", "-q", "origin", "HEAD:main", cwd=self.uso)
        sub("fetch", "-q", cwd=self.uso)
        sub("checkout", "-q", "--detach", "origin/main", cwd=self.uso)
        self.sub = sub
        self.env["FABRICA_USO"] = str(self.uso)

    def test_limpo_e_no_origin_main_passa(self):
        self.assertEqual(self.pre().returncode, 0)

    def test_sujo_recusa_e_nao_conserta(self):
        (self.uso / "x.txt").write_text("sujo")
        self.falha("sujo")
        self.assertTrue((self.uso / "x.txt").exists())

    def test_fora_do_origin_main_diz_o_comando(self):
        self.sub("commit", "-q", "--allow-empty", "-m", "b", cwd=self.uso)
        antes = self.sub("rev-parse", "HEAD", cwd=self.uso).stdout
        self.falha(f"git -C {self.uso} checkout --detach origin/main")
        self.assertEqual(self.sub("rev-parse", "HEAD", cwd=self.uso).stdout, antes)


class PreviaDom(Base):
    def test_le_o_dom_renderizado_e_nao_o_html_do_servidor(self):
        pagina = Path(self.t.name, "p.html")
        pagina.write_text("<body><script>document.body.textContent='dado renderizado'</script>")
        self.falso("systemctl", "exit 0\n")
        self.falso("curl-win", "echo ok\n")
        self.env["FOLHA_CURL_WIN"] = str(self.fake / "curl-win")
        base = ("previa", "--unit", "u", "--url", pagina.as_uri())
        self.assertEqual(self.run_folha(*base, "--contem", "dado renderizado").returncode, 0)
        r = self.run_folha(*base, "--contem", "document.body.textContent")  # só existe no HTML cru
        self.assertEqual(r.returncode, 1)
        self.assertIn("falta", r.stdout)

    def test_nao_contem_vale_no_dom(self):
        pagina = Path(self.t.name, "p.html")
        pagina.write_text("<body><script>document.body.textContent='carregando'</script>")
        self.falso("systemctl", "exit 0\n")
        self.falso("curl-win", "echo ok\n")
        self.env["FOLHA_CURL_WIN"] = str(self.fake / "curl-win")
        r = self.run_folha("previa", "--unit", "u", "--url", pagina.as_uri(), "--contem", "carregando", "--nao-contem", "carregando")
        self.assertEqual(r.returncode, 1)




class PisoE2E(unittest.TestCase):
    def test_so_para_spec_com_playwright(self):
        sys.path.insert(0, str(Path(__file__).parent))
        import folha
        self.assertEqual(folha.com_piso_e2e("eval_1() { npx playwright test tests/e2e/x.spec.ts; }", 22), folha.PISO_E2E)
        self.assertEqual(folha.com_piso_e2e("eval_1() { npx vitest run x; }", 22), 22)
        self.assertEqual(folha.com_piso_e2e("playwright test", 80), 80)


class EstadosAbertos(unittest.TestCase):
    """O contador do teste-corrigido mora na pasta das folhas (<slug>.teste-corrigido.json, só {"chamadas": n}): não é estado de folha."""

    def setUp(self):
        self.t = tempfile.TemporaryDirectory()
        self.addCleanup(self.t.cleanup)
        self.pasta = Path(self.t.name, "folha")
        self.pasta.mkdir()
        self.raiz = Path(self.t.name, "repo")
        self.raiz.mkdir()

    def test_contador_do_teste_corrigido_nao_e_estado(self):
        import folha
        (self.pasta / "x.json").write_text(json.dumps({"task": "x", "raiz": str(self.raiz), "size": "S",
                                                       "inicio": datetime.datetime.now().astimezone().isoformat(), "vereditos": []}))
        (self.pasta / "x.teste-corrigido.json").write_text(json.dumps({"chamadas": 1}))
        lidos = folha.estados_abertos(self.pasta)
        self.assertEqual([arq.name for arq, _ in lidos], ["x.json"])

    def test_pasta_so_com_contador_nao_tem_folha_aberta(self):
        import folha
        (self.pasta / "x.teste-corrigido.json").write_text(json.dumps({"chamadas": 2}))
        self.assertEqual(folha.estados_abertos(self.pasta), [])


if __name__ == "__main__":
    unittest.main()
