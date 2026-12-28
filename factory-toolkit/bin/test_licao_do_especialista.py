"""F29 licao-do-especialista, parte 1: a falha vira lição do especialista; o brief da tarefa seguinte e o supervisor a leem.

Hermético: nenhum modelo é chamado e nada grava no registro de verdade (FABRICA_DESEMPENHO_DIR e CVG_NASCIMENTOS são de cada teste).
- A folha usa o Base de test_folha.py e um cvg falso, como test_registro_liga.py.
- O brief sai do loop-kernel.sh de uma cópia desta Factory, com o motor de mentira de test_limites.py (importado, não copiado).
"""
import json, shutil, subprocess, sys, tempfile, unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import test_limites as TL  # noqa: E402  motor de mentira: setUpClass, setUp, loop, briefs
from desempenho import CAUSAS  # noqa: E402
from test_folha import Base, BOM  # noqa: E402

RAIZ = Path(__file__).resolve().parent.parent
DESEMPENHO = RAIZ / "bin/desempenho.py"
FOLHA = RAIZ / "bin/folha.py"
SPEC = "cvg/tasks/T-20261213-x.md"
ESPECIALISTA = "agentspec:python:python-developer"
APELIDO = "python-developer"
ARQUITETO = "agentspec:architect:genai-architect"  # o supervisor do BOM: o inicio o registra
OUTRO = "agentspec:python:code-reviewer"
REGRA = "Rode o teste antes de editar o código"
LICAO = ("--causa", "codigo", "--regra", REGRA)
SECAO_REGRAS = "## O que esta especialidade já aprendeu"
SECAO_FERRAMENTAS = "## Exemplos de uso das ferramentas"
FERRAMENTAS = "# Ferramentas\n\n- Use só o comando de teste liberado; outro é recusado (EXEMPLO-1)\n"
SKILL = "---\nname: python-developer\ndescription: teste\n---\n\n- Regra da skill sem hora (lição 007)\n"
# registros de verdade: um teste que vaze deixa a marca abaixo neles (o arquivo é lido, nunca impresso)
REAIS = [Path.home() / ".local/share/factory/licoes.jsonl", Path.home() / ".local/share/factory/desempenho.jsonl",
         Path.home() / ".local/state/fabrica/nascimentos.jsonl"]
MARCAS = ("Loja Aurora", REGRA, "Regra só do", "Regra antiga repetida", "Regra da skill sem hora", "Regra número", "Outra regra", "EXEMPLO-1")
FAB, _tmp = None, None
_casos = 0


def setUpModule():
    global FAB, _tmp
    TL.Limites.setUpClass()
    # cópia desta Factory: o kernel dela lê as skills e os exemplos da própria pasta; o teste escreve só na cópia
    _tmp = tempfile.TemporaryDirectory()
    FAB = Path(_tmp.name, "fabrica")
    FAB.mkdir()
    for nome in ("bin", "agentes", "skills", ".agents", "factories.yaml"):
        src = RAIZ / nome
        shutil.copytree(src, FAB / nome, symlinks=True) if src.is_dir() else shutil.copy2(src, FAB / nome)
    TL.KERNEL = FAB / ".agents/skills/task-loop/scripts/loop-kernel.sh"


def tearDownModule():
    TL.Limites.tearDownClass()
    _tmp.cleanup()


def escreve_fab(rel, texto):
    p = FAB / rel
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(texto)
    return p


def limpa_fab():
    shutil.rmtree(FAB / "skills/especialistas", ignore_errors=True)


def motor(reg, especialista=ESPECIALISTA):
    """Projeto B: um repositório de TL.Limites com o registro e o especialista dados. Só o nome do caso é trocado (o setUp nomeia a pasta por caso)."""
    global _casos
    _casos += 1
    m = TL.Limites("test_arquivo_tem_o_texto_aprovado")
    m._testMethodName = f"caso{_casos:03d}"
    m.setUp()
    m.env = {**TL.Limites.env, "FABRICA_DESEMPENHO_DIR": str(reg), "CVG_CLAUDE_AGENT": especialista}
    return m


_tarefas = 0


def licao(regra, especialista=ESPECIALISTA, papel="executor", hora="2026-12-20T10:00:00Z", causa="codigo"):
    global _tarefas
    _tarefas += 1
    return {"fato": "licao_especialista", "papel": papel, "especialista": especialista, "regra": regra, "causa": causa,
            "tarefa": f"T-2026{_tarefas:04d}", "projeto": "Loja Aurora", "inicio": "2026-12-20T09:00:00Z", "hora": hora}


def semear(reg, *linhas, arquivo="licoes.jsonl"):
    reg.mkdir(parents=True, exist_ok=True)
    with (reg / arquivo).open("a") as f:
        for linha in linhas:
            f.write(json.dumps(linha, ensure_ascii=False) + "\n")


def regras(texto):
    if SECAO_REGRAS not in texto:
        return []  # sem a seção, a conta dá lista vazia e o teste mostra a diferença
    secao = texto.split(SECAO_REGRAS, 1)[1].split("\n## ", 1)[0]
    return [l[2:] for l in secao.splitlines() if l.startswith("- ")]


class Folha(Base):
    """Uma folha de SPEC com executor, como test_registro_liga.py. O inicio registra o supervisor ARQUITETO."""

    def setUp(self):
        super().setUp()
        self.env.update(HOME=str(Path(self.t.name, "home")), CLAUDE_CODE_SESSION_ID="aaaaaaaa-0000-0000-0000-000000000001",
                        ORCA_AGENT_SESSION_ID="bbbbbbbb-0000-0000-0000-000000000002", CVG_CLAUDE_AGENT=ESPECIALISTA)
        self.env.pop("CLAUDE_CONFIG_DIR", None)
        self.estimada("aaaaaaaa-0000-0000-0000-000000000001", "bbbbbbbb-0000-0000-0000-000000000002")
        self.commit(SPEC, BOM)
        self.assertEqual(self.run_folha("inicio", SPEC).returncode, 0)
        self.falso("cvg", 'echo "isolation: worktree /tmp/cvg-wt-AbC123 (branch loop/T-20261213-x-1a2b3c4)"\necho GREEN\n')

    def levanta_executor(self, especialista=ESPECIALISTA):
        self.env["CVG_CLAUDE_AGENT"] = especialista
        r = self.run_folha("fundo", "l", "--espera", "20", "--", "cvg", "loop", "--issue", SPEC, "--agent", "claude",
                           "--model", "haiku", "--effort", "high")
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)

    def fim(self, *extra):
        return self.run_folha("fim", SPEC, *extra)

    def prepara_evidencia_e_fim(self, *extra, diretorio=None):
        """Versiona a skill que sustenta a lição e fecha com a revisão Git indicada."""
        diretorio = Path(diretorio or self.d)
        regra = extra[extra.index("--regra") + 1]
        skill = diretorio / "skills/teste/SKILL.md"
        skill.parent.mkdir(parents=True, exist_ok=True)
        skill.write_text("# Skill teste\n\n" + regra + "\n")
        subprocess.run(["git", "add", "skills/teste/SKILL.md"], cwd=diretorio, check=True)
        pendente = subprocess.run(["git", "diff", "--cached", "--quiet"], cwd=diretorio, capture_output=True)
        if pendente.returncode == 1:
            subprocess.run(["git", "commit", "-m", "versionar regra de teste"], cwd=diretorio, check=True, capture_output=True, text=True)
        return subprocess.run([sys.executable, str(FOLHA), "fim", SPEC, *extra, "--onde", "teste"],
                              cwd=diretorio, env=self.env, capture_output=True, text=True, timeout=60)

    def licoes(self):
        p = Path(self.env["FABRICA_DESEMPENHO_DIR"], "licoes.jsonl")
        if not p.exists():
            return []
        lidas = []
        for linha in p.read_text().splitlines():
            try:
                d = json.loads(linha)
            except ValueError:
                continue  # linha quebrada não conta
            if isinstance(d, dict) and d.get("fato") == "licao_especialista":
                lidas.append(d)
        return lidas

    def medidor(self):
        p = Path(self.d, "factory/runs.jsonl")
        return p.read_text().splitlines() if p.exists() else []

    def folha_aberta(self):
        return any(Path(self.d, ".git/folha").glob("l-*"))

    def test_modulo_existe(self):
        self.assertTrue((RAIZ / "bin/licao_do_especialista.py").exists(), "falta bin/licao_do_especialista.py")

    def test_fim_com_executor_sem_causa_falha_e_a_folha_segue_aberta(self):
        self.levanta_executor()
        r = self.fim()
        msg = r.stdout + r.stderr
        self.assertNotEqual(r.returncode, 0, msg)
        self.assertIn("FALHA:", msg)
        self.assertIn("--causa", msg)
        self.assertIn("--regra", msg)
        for nome in CAUSAS.values():
            self.assertIn(nome, msg, "a mensagem tem que listar cada código com o nome")
        self.assertEqual(self.medidor(), [])
        self.assertEqual(self.licoes(), [])
        self.assertTrue(self.folha_aberta())
        self.assertEqual(self.prepara_evidencia_e_fim(*LICAO).returncode, 0, "com as opções, a mesma folha fecha")

    def test_regra_ou_causa_invalida_e_recusada_sem_gravar(self):
        self.levanta_executor()
        ruins = {
            "sem --regra": ("--causa", "codigo"),
            "sem --causa": ("--regra", REGRA),
            "causa desconhecida": ("--causa", "nao-existe", "--regra", REGRA),
            "regra vazia": ("--causa", "codigo", "--regra", ""),
            "regra de 241 caracteres": ("--causa", "codigo", "--regra", "a" * 241),
            "caminho de usuário Linux": ("--causa", "codigo", "--regra", "Veja /home/fulano/projeto"),
            "caminho de usuário Mac": ("--causa", "codigo", "--regra", "Veja /Users/exemplo/x"),
            "caminho de usuário Windows": ("--causa", "codigo", "--regra", "Veja C:\\Users\\fulano"),
            "e-mail": ("--causa", "codigo", "--regra", "Avise fulano@exemplo.com"),
            "credencial": ("--causa", "codigo", "--regra", "Use o token ghp_" + "a" * 36),
            "duas linhas": ("--causa", "codigo", "--regra", "linha um\nlinha dois"),
        }
        for nome, args in ruins.items():
            with self.subTest(caso=nome):
                r = self.fim(*args)
                self.assertNotEqual(r.returncode, 0, r.stdout + r.stderr)
                self.assertIn("FALHA:", r.stdout + r.stderr)
                self.assertEqual(self.licoes(), [])
                self.assertEqual(self.medidor(), [])
                self.assertTrue(self.folha_aberta())

    def test_regra_de_240_caracteres_entra(self):
        self.levanta_executor()
        self.assertEqual(self.prepara_evidencia_e_fim("--causa", "codigo", "--regra", "a" * 240).returncode, 0)
        self.assertEqual(len(self.licoes()[0]["regra"]), 240)

    def test_causa_e_regra_gravam_a_licao_do_executor_antes_do_medidor(self):
        self.levanta_executor()
        self.assertEqual(self.prepara_evidencia_e_fim(*LICAO).returncode, 0)
        lidas = self.licoes()
        self.assertEqual(len(lidas), 1)
        self.assertEqual(set(lidas[0]), {"fato", "papel", "especialista", "regra", "causa", "tarefa", "projeto", "inicio", "hora", "id", "forma", "grupo"})
        self.assertEqual((lidas[0]["papel"], lidas[0]["especialista"], lidas[0]["causa"], lidas[0]["regra"]),
                         ("executor", ESPECIALISTA, "codigo", REGRA))
        self.assertIn("20261213", str(lidas[0]["tarefa"]))
        self.assertEqual(len(self.medidor()), 1)

    def test_apelido_grava_o_nome_da_biblioteca(self):
        self.levanta_executor(APELIDO)
        self.assertEqual(self.prepara_evidencia_e_fim(*LICAO).returncode, 0)
        self.assertEqual(self.licoes()[0]["especialista"], ESPECIALISTA)

    def test_repetir_o_fim_nao_duplica_a_licao(self):
        self.levanta_executor()
        relogio = {p.name: p.read_bytes() for p in Path(self.d, ".git/folha").glob("*") if p.is_file()}
        self.assertEqual(self.prepara_evidencia_e_fim(*LICAO).returncode, 0)
        for nome, bruto in relogio.items():  # o mesmo ciclo, de novo: mesma tarefa e mesmo inicio
            Path(self.d, ".git/folha", nome).write_bytes(bruto)
        self.assertEqual(self.prepara_evidencia_e_fim(*LICAO).returncode, 0)
        self.assertEqual(len(self.licoes()), 1)

    def test_sem_executor_o_fim_e_igual_a_hoje(self):
        self.assertEqual(self.fim().returncode, 0)
        self.assertEqual(self.licoes(), [])

    def test_causa_de_fora_do_codigo_vai_ao_supervisor_registrado(self):
        self.levanta_executor()
        self.assertEqual(self.prepara_evidencia_e_fim("--causa", "juiz", "--regra", REGRA).returncode, 0)
        l = self.licoes()[0]
        self.assertEqual((l["papel"], l["especialista"]), ("supervisor", ARQUITETO))

    def test_causa_de_fora_do_codigo_sem_registro_vale_para_todo_supervisor(self):
        self.levanta_executor()
        self.env["CLAUDE_CODE_SESSION_ID"] = "cccccccc-sem-registro"
        self.assertEqual(self.prepara_evidencia_e_fim("--causa", "juiz", "--regra", REGRA).returncode, 0)
        l = self.licoes()[0]
        self.assertEqual((l["papel"], l["especialista"]), ("supervisor", ""))

    def test_supervisor_imprime_so_as_regras_dele(self):
        reg = Path(self.env["FABRICA_DESEMPENHO_DIR"])
        semear(reg, licao("Regra só do executor"))
        self.levanta_executor()
        self.assertEqual(self.prepara_evidencia_e_fim("--causa", "juiz", "--regra", "Regra só do supervisor").returncode, 0)
        r = self.run_folha("supervisor", "--especialista", ARQUITETO)
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertEqual(r.stdout.count("Regra só do supervisor"), 1)
        self.assertNotIn("Regra só do executor", r.stdout)

    def test_supervisor_sem_regra_nao_imprime_nada(self):
        r = self.run_folha("supervisor", "--especialista", OUTRO)
        self.assertEqual((r.returncode, r.stdout), (0, ""))

    def test_aceita_recusa_as_opcoes_sem_gravar(self):
        self.levanta_executor()
        for args in (("--aceita", "--causa", "codigo"), ("--aceita", "--regra", REGRA)):
            with self.subTest(args=args):
                r = self.fim(*args)
                msg = r.stdout + r.stderr
                self.assertNotEqual(r.returncode, 0, msg)
                self.assertIn("FALHA:", msg)
                self.assertIn("--causa", msg)
                self.assertEqual(self.licoes(), [])
                self.assertEqual(self.medidor(), [])
                self.assertTrue(self.folha_aberta())

    def test_supervisor_imprime_a_skill_e_as_sem_especialista(self):
        self.addCleanup(limpa_fab)
        escreve_fab("skills/especialistas/python-developer/SKILL.md", SKILL)
        semear(Path(self.env["FABRICA_DESEMPENHO_DIR"]), licao("Regra sem especialista", papel="supervisor", especialista=""))
        r = subprocess.run([sys.executable, str(FAB / "bin/folha.py"), "supervisor", "--especialista", "python-developer"],
                           cwd=self.d, env=self.env, capture_output=True, text=True, timeout=60)
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertEqual(r.stdout.count("Regra da skill sem hora"), 1)
        self.assertNotIn("(lição 007)", r.stdout)
        self.assertEqual(r.stdout.count("Regra sem especialista"), 1)

    def test_frase_do_dono_de_ponta_a_ponta(self):
        """Projeto A: a folha de X falha e fecha com --causa codigo. Projeto B: o brief da tarefa seguinte de X traz a regra uma vez; o de Y não."""
        self.levanta_executor()
        self.assertEqual(self.prepara_evidencia_e_fim(*LICAO).returncode, 0)
        reg = Path(self.env["FABRICA_DESEMPENHO_DIR"])
        x = motor(reg)
        x.loop()
        briefs = x.briefs()
        self.assertEqual(len(briefs), 2)
        for b in briefs:
            self.assertEqual(b.count(REGRA), 1)
            self.assertLess(b.index(TL.TEXTO), b.index(SECAO_REGRAS))
            self.assertLess(b.index(SECAO_REGRAS), b.index("## The failing verification"))
            self.assertNotIn("Loja Aurora", b, "o projeto nunca entra no brief")
            self.assertNotIn("T-20261213-x", b, "a tarefa de origem nunca entra no brief")
        y = motor(reg, OUTRO)
        y.loop()
        for b in y.briefs():
            self.assertNotIn(REGRA, b)


    def semelhantes(self):
        amb = {**self.env, "PYTHONDONTWRITEBYTECODE": "1", "ORCA_CLI_COMMAND": "/nao/existe"}
        return subprocess.run([sys.executable, str(DESEMPENHO), "semelhantes", "sem-factory", "--pedido", "Alinhar o nome do entregador nos cartões"],
                              cwd=self.d, env=amb, text=True, capture_output=True, timeout=60)

    def test_semelhantes_depois_de_uma_falha_nao_avisa_e_responde_igual(self):
        # uma tarefa concluída parecida (tarefas.jsonl, o índice que o semelhantes lê): sem ela, o semelhantes não chega ao registro de lições
        semear(Path(self.env["FABRICA_DESEMPENHO_DIR"]), arquivo="tarefas.jsonl", *[{"tarefa": 1, "projeto": "sem-factory", "texto": "Alinhar o nome do entregador nos cartões de pedidos",
                                                         "fim": "2026-12-10T10:00:00Z", "pontos": 2, "previsto_min": 20, "real_min": 20}])
        antes = self.semelhantes()
        self.assertEqual(antes.returncode, 0, antes.stdout + antes.stderr)
        self.assertIn("Tarefas parecidas", antes.stdout)
        self.levanta_executor()
        self.assertEqual(self.prepara_evidencia_e_fim(*LICAO).returncode, 0)
        depois = self.semelhantes()
        self.assertEqual(depois.returncode, 0, depois.stdout + depois.stderr)
        self.assertNotIn("AVISO", depois.stderr)
        self.assertEqual(depois.stdout, antes.stdout)

    def test_licao_de_folha_em_worktree_guarda_o_nome_do_repositorio(self):
        """A folha é aberta num worktree: a lição leva o nome do repositório (a pasta de git-common-dir), não o do worktree."""
        shutil.rmtree(Path(self.d, ".git/folha"), ignore_errors=True)  # a folha de setUp saiu da raiz do repositório
        trabalho = Path(self.t.name, "trabalho-ramo")
        self.git("worktree", "add", "-q", "-b", "ramo-de-teste", str(trabalho))
        self.env["CVG_CLAUDE_AGENT"] = ESPECIALISTA

        def roda(*a):
            return subprocess.run([sys.executable, str(FOLHA), *a], cwd=trabalho, env=self.env, capture_output=True, text=True, timeout=60)
        self.assertEqual(roda("inicio", SPEC).returncode, 0)
        r = roda("fundo", "l", "--espera", "20", "--", "cvg", "loop", "--issue", SPEC, "--agent", "claude", "--model", "haiku", "--effort", "high")
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        r = self.prepara_evidencia_e_fim(*LICAO, diretorio=trabalho)
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        lidas = []
        for nome in ("licoes.jsonl", "desempenho.jsonl"):  # a base grava em desempenho.jsonl; o novo, em licoes.jsonl
            p = Path(self.env["FABRICA_DESEMPENHO_DIR"], nome)
            if p.exists():
                lidas += [json.loads(l) for l in p.read_text().splitlines() if '"licao_especialista"' in l]
        self.assertEqual(len(lidas), 1, "a lição da folha do worktree não foi gravada")
        self.assertEqual(lidas[0]["projeto"], "sem-factory")  # F66: id da factory pelo git, nunca o nome da pasta


class Brief(unittest.TestCase):
    """Brief de cada tentativa, com o registro semeado (a entrada é o formato gravado pelo fim)."""

    def reg(self, sufixo=""):
        p = Path(TL.Limites.tmp.name, "reg-" + self._testMethodName + sufixo)
        p.mkdir()
        return p

    def rodada(self, m):
        """O laço chegou ao motor nas duas tentativas. O stub não corrige nada, então o rc é 1 por desenho: o teste confere o brief."""
        r = m.loop()
        self.assertNotIn("Traceback", r.stderr, r.stderr)
        self.assertEqual(len(m.briefs()), 2)
        return r

    def test_regras_pela_repeticao_depois_pela_mais_nova(self):
        reg = self.reg()
        semear(reg, licao("Regra antiga repetida", hora="2026-12-20T10:00:00Z"), licao("Regra antiga repetida", hora="2026-12-20T10:01:00Z"),
               licao("Regra nova única", hora="2026-12-20T12:00:00Z"), licao("Regra mais nova ainda", hora="2026-12-20T13:00:00Z"))
        m = motor(reg)
        self.rodada(m)
        self.assertEqual(regras(m.briefs()[0]), ["Regra antiga repetida", "Regra mais nova ainda", "Regra nova única"])

    def test_regras_iguais_sem_caixa_acento_e_pontuacao_somam_uma(self):
        reg = self.reg()
        semear(reg, licao("Rode o teste antes de editar."), licao("rode o teste, antes de editar!"),
               licao("Rode o teste antes de editar"), licao("Outra regra", hora="2026-12-20T11:00:00Z"))
        m = motor(reg)
        self.rodada(m)
        r = regras(m.briefs()[0])
        self.assertEqual(len(r), 2, r)
        self.assertIn(r[0], ("Rode o teste antes de editar.", "rode o teste, antes de editar!", "Rode o teste antes de editar"))
        self.assertEqual(r[1], "Outra regra")

    def test_no_maximo_oito_regras(self):
        reg = self.reg()
        semear(reg, *[licao(f"Regra número {i}", hora=f"2026-12-20T10:0{i}:00Z") for i in range(1, 10)])
        m = motor(reg)
        self.rodada(m)
        r = regras(m.briefs()[0])
        self.assertEqual(len(r), 8)
        self.assertNotIn("Regra número 1", r, "a mais antiga sai")

    def test_teto_de_dois_mil_bytes_corta_a_regra_inteira(self):
        reg = self.reg()
        semear(reg, *[licao(f"{i} " + ("ção " * 60)[:237], hora=f"2026-12-20T10:0{i}:00Z") for i in range(1, 9)])
        m = motor(reg)
        self.rodada(m)
        b = m.briefs()[0]
        r = regras(b)
        self.assertGreaterEqual(len(r), 1)
        self.assertLess(len(r), 8)
        self.assertLessEqual(sum(len(x.encode()) for x in r), 2000)
        todas = {x["regra"] for x in [licao(f"{i} " + ("ção " * 60)[:237]) for i in range(1, 9)]}
        self.assertTrue(set(r) <= todas, "cada regra cortada é uma regra inteira")

    def test_exemplos_entram_uma_vez_e_arquivo_grande_fica_fora(self):
        self.addCleanup(limpa_fab)
        escreve_fab("skills/especialistas/_ferramentas.md", FERRAMENTAS)
        m = motor(self.reg())
        self.rodada(m)
        for b in m.briefs():
            self.assertEqual(b.count(FERRAMENTAS), 1)
            self.assertIn(SECAO_FERRAMENTAS, b)
            self.assertLess(b.index(TL.TEXTO), b.index(SECAO_FERRAMENTAS))
            self.assertLess(b.index(SECAO_FERRAMENTAS), b.index("## The failing verification"))
        escreve_fab("skills/especialistas/_ferramentas.md", "# Ferramentas\n" + "x" * 1600)
        grande = motor(self.reg("-grande"))
        r = self.rodada(grande)
        for b in grande.briefs():
            self.assertNotIn("x" * 50, b, "arquivo acima de 1.500 bytes fica fora")
        self.assertIn("_ferramentas.md", r.stdout + r.stderr, "o aviso nomeia o arquivo")

    def test_sem_licao_e_sem_ferramentas_o_brief_e_o_de_antes(self):
        m = motor(self.reg())
        self.rodada(m)
        for b in m.briefs():
            self.assertNotIn(SECAO_REGRAS, b)
            self.assertNotIn(SECAO_FERRAMENTAS, b)
            self.assertIn(TL.TEXTO + "\n\n## The failing verification", b)

    def test_skill_entra_depois_das_gravadas_sem_o_numero_da_licao(self):
        self.addCleanup(limpa_fab)
        escreve_fab("skills/especialistas/python-developer/SKILL.md", SKILL)
        reg = self.reg()
        semear(reg, licao(REGRA))
        m = motor(reg)
        self.rodada(m)
        for b in m.briefs():
            self.assertEqual(regras(b), [REGRA, "Regra da skill sem hora"])
            self.assertNotIn("(lição 007)", b)

    def test_linha_quebrada_no_registro_nao_derruba_o_laco(self):
        reg = self.reg()
        semear(reg, licao(REGRA))
        with (reg / "licoes.jsonl").open("a") as f:
            f.write('{"fato": "licao_especialista", "regra": \n')
        m = motor(reg)
        self.rodada(m)
        for b in m.briefs():
            self.assertEqual(b.count(REGRA), 1)

    def test_registro_ilegivel_avisa_e_o_laco_segue_sem_regras(self):
        reg = self.reg()
        (reg / "licoes.jsonl").mkdir()  # ilegível de propósito
        m = motor(reg)
        r = self.rodada(m)
        self.assertIn("AVISO", r.stderr)
        for b in m.briefs():
            self.assertNotIn(SECAO_REGRAS, b)

    def test_regra_do_executor_nao_vai_ao_outro_especialista(self):
        reg = self.reg()
        semear(reg, licao(REGRA))
        m = motor(reg, OUTRO)
        self.rodada(m)
        for b in m.briefs():
            self.assertNotIn(REGRA, b)


class Guarda(unittest.TestCase):
    def test_zz_registro_de_verdade_sem_marca_do_teste(self):
        """Nenhum teste deste arquivo gravou no desempenho nem no registro de nascimentos de verdade (a outra sessão pode escrever lá; só a marca do teste conta)."""
        for p in REAIS:
            texto = p.read_text(errors="replace") if p.exists() else ""
            for marca in MARCAS:
                self.assertFalse(marca in texto, f"{p.name} ganhou linha do teste: marca {marca!r}")


if __name__ == "__main__":
    unittest.main()
