#!/usr/bin/env python3
"""F66 erro-que-volta (parte 3): o erro que volta é a mesma lição (--voltou), a segunda volta prepara a trava,
a estima recusa o projeto até o número ser gravado, a revisão da semana tira a regra sem caso há 30 dias,
o laço igual ao que acabou vermelho duas vezes é recusado, e o circuito de progresso para na segunda repetição.

Hermético: FABRICA_DESEMPENHO_DIR, CVG_NASCIMENTOS, FABRICA_VAGAS_DIR e HOME próprios (da Base de test_folha.py);
nada grava em ~/.local/share/factory/. Nenhum modelo é chamado; nada usa a rede.
"""
import importlib.util, json, os, re, shutil, subprocess, sys, unittest, datetime, hashlib
from pathlib import Path

BIN = Path(__file__).resolve().parent
RAIZ = BIN.parent
sys.path.insert(0, str(BIN))
from test_folha import Base, FOLHA  # noqa: E402
import test_licao_no_laco as base  # noqa: E402  (só funções e constantes; nenhuma classe de lá é coletada)
from test_desempenho import TABELA  # noqa: E402

DESEMPENHO = BIN / "desempenho.py"
LICAO = BIN / "licao_do_especialista.py"
KERNEL = RAIZ / ".agents/skills/task-loop/scripts/loop-kernel.sh"
TASKPLAN = RAIZ / "ferramentas/task-spec/3.8.0/src/author/taskplan.py"
ESP = base.ESP
TASK = base.TASK
SPEC = base.SPEC
URL = base.URL
R1 = "Rode o teste da tela antes de editar o componente"
R2 = "Confira o contraste antes de fechar a parte"


def agora(dias=0.0, segundos=0.0):
    t = datetime.datetime.now(datetime.timezone.utc) - datetime.timedelta(days=dias, seconds=segundos)
    return t.strftime("%Y-%m-%dT%H:%M:%SZ")


def voltou(id_, dias=0.0, tarefa=TASK):
    return {"fato": "voltou", "id": id_, "grupo": "tela-S", "projeto": "agent-observatory", "tarefa": tarefa,
            "folha": "erro-que-volta", "min": 12, "hora": agora(dias)}


def saiu(id_, dias=0.0):
    return {"fato": "saiu", "id": id_, "motivo": "sem caso há 30 dias", "hora": agora(dias)}


def fatos(reg, nome):
    arq = reg / "licoes.jsonl"
    if not arq.exists():
        return []
    lidas = []
    for linha in arq.read_text().splitlines():
        try:
            d = json.loads(linha)
        except ValueError:
            continue
        if isinstance(d, dict) and d.get("fato") == nome:
            lidas.append(d)
    return lidas


class Laco(Base):
    """Uma folha com executor no grupo tela-S. Cada laço: inicio, fundo com cvg falso (código escolhido), fim."""

    def setUp(self):
        super().setUp()
        self.env.update(HOME=str(Path(self.t.name, "home")), CLAUDE_CODE_SESSION_ID=base.SESSAO,
                        ORCA_AGENT_SESSION_ID="bbbbbbbb-0000-0000-0000-000000000002", CVG_CLAUDE_AGENT=ESP)
        self.env.pop("CLAUDE_CONFIG_DIR", None)
        self.git("remote", "add", "origin", URL)
        self.commit(SPEC, base.spec())
        # Skill-owned project fixture, committed before cases can register lessons.
        self.commit("skills/teste/SKILL.md", f"# Skill fixture\n\n- {R1}\n- {R2}\n")
        # Base's generic estimate belongs to another session and project; this
        # task needs its own estimate so the fondo reaches the fake executor.
        with (self.reg() / "desempenho.jsonl").open("a") as f:
            f.write(json.dumps({"fato": "estimativa", "projeto": "agent-observatory", "tarefa": 312,
                                "hora": agora(), "sessao": base.SESSAO, "quando": "antes", "pontos": 1,
                                "previsto_min": 15, "teto_min": 30}) + "\n")
        self.chamadas = Path(self.t.name, "chamadas")
        self.n = 0

    def reg(self):
        return Path(self.env["FABRICA_DESEMPENHO_DIR"])

    def semeia_licao(self, *linhas):
        """Seed historical lessons with their proof against the committed fixture skill."""
        revisao = self.git("rev-parse", "HEAD")
        provas = []
        for linha in linhas:
            if linha.get("fato") == "licao_especialista":
                provas.append({"fato": "licao_evidencia", "projeto": linha["projeto"],
                               "tarefa": linha["tarefa"], "inicio": linha["inicio"], "id": linha["id"],
                               "skill": "teste", "onde": "skills/teste/SKILL.md", "regra": linha["regra"],
                               "revisao_skill": revisao})
        base.semeia(self.reg(), *linhas, *provas)

    def cvg(self, codigo=0):
        self.n += 1
        self.falso("cvg", f'echo "isolation: worktree /tmp/cvg-wt-{self.n:02d} (branch loop/{TASK}-1a2b3c4)"\n'
                          f'echo "{"GREEN" if codigo == 0 else "RED"}"\necho x >> {self.chamadas}\nexit {codigo}\n')

    def roda(self, codigo=0, model="haiku", effort="high", spec_=SPEC):
        """inicio + fundo: devolve o rc do fundo e a saída."""
        self.cvg(codigo)
        self.assertEqual(self.run_folha("inicio", spec_).returncode, 0)
        r = self.run_folha("fundo", "l", "--espera", "20", "--de-novo", "--", "cvg", "loop", "--issue", spec_,
                           "--agent", "claude", "--model", model, "--effort", effort)
        return r

    def fim(self, *extra):
        return self.run_folha("fim", SPEC, *extra)

    def medidor(self):
        p = Path(self.d, "factory/runs.jsonl")
        return [json.loads(l) for l in p.read_text().splitlines()] if p.exists() else []

    def comita_medidor(self):
        if self.git("status", "--porcelain", "--", "factory/runs.jsonl"):
            self.git("add", "factory/runs.jsonl")
            self.git("commit", "-q", "-m", "fixture: preservar medidor entre tentativas")

    def chamou(self):
        return len(self.chamadas.read_text().splitlines()) if self.chamadas.exists() else 0


class VoltouNaFolha(Laco):
    """B-1 e B-2: o fim distingue o erro que volta da mesma lição, e pede o número quando há candidata."""

    def test_causa_sem_licao_em_vigor_grava_normal(self):
        self.assertEqual(self.roda(1).returncode, 1)
        r = self.fim("--causa", "codigo", "--regra", R1, "--grupo", "tela-S", "--onde", "teste")
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertEqual(fatos(self.reg(), "voltou"), [])
        self.assertEqual(len(fatos(self.reg(), "licao_especialista")), 1)

    def test_mesma_causa_no_grupo_pede_o_numero_e_nao_grava(self):
        self.semeia_licao(base.licao(R1, grupo="tela-S", especialista=ESP))
        self.assertEqual(self.roda(1).returncode, 1)
        r = self.fim("--causa", "codigo", "--regra", R2)
        self.assertEqual(r.returncode, 1, r.stdout + r.stderr)
        self.assertIn("FALHA", r.stdout + r.stderr)
        self.assertIn(base.id_de("codigo", R1), r.stdout + r.stderr, "mostra a candidata com o número")
        self.assertIn("--voltou", r.stdout + r.stderr)
        self.assertEqual(self.medidor(), [], "nada gravado, a folha segue aberta")
        self.assertEqual(len(fatos(self.reg(), "licao_especialista")), 1)
        self.assertTrue(any(Path(self.d, ".git/folha").glob("*")), "a folha segue aberta")

    def test_voltou_com_numero_grava_o_fato_sem_regra(self):
        self.semeia_licao(base.licao(R1, grupo="tela-S", especialista=ESP))
        self.assertEqual(self.roda(1).returncode, 1)
        id_ = base.id_de("codigo", R1)
        r = self.fim("--causa", "codigo", "--voltou", id_)
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        v = fatos(self.reg(), "voltou")
        self.assertEqual(len(v), 1)
        self.assertEqual((v[0]["id"], v[0]["grupo"], v[0]["projeto"], v[0]["tarefa"], v[0]["folha"]),
                         (id_, "tela-S", "agent-observatory", TASK, "tela-x"))
        self.assertIn("min", v[0])
        self.assertIn("hora", v[0])
        self.assertEqual(len(fatos(self.reg(), "licao_especialista")), 1, "não nasce lição nova")
        self.assertEqual(len(self.medidor()), 1)

    def test_numero_que_nao_esta_em_vigor_e_recusado(self):
        self.semeia_licao(base.licao(R1, grupo="tela-S", especialista=ESP))
        self.assertEqual(self.roda(1).returncode, 1)
        r = self.fim("--causa", "codigo", "--voltou", "deadbeef")
        self.assertEqual(r.returncode, 1, r.stdout + r.stderr)
        self.assertEqual(fatos(self.reg(), "voltou"), [])

    def test_mesma_regra_com_mesma_chave_e_voltou(self):
        self.semeia_licao(base.licao(R1, grupo="tela-S", especialista=ESP))
        self.assertEqual(self.roda(1).returncode, 1)
        r = self.fim("--causa", "codigo", "--regra", "  rode o TESTE da tela, antes de editar o componente!  ")
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        v = fatos(self.reg(), "voltou")
        self.assertEqual([x["id"] for x in v], [base.id_de("codigo", R1)])

    def test_voltou_nenhuma_grava_licao_nova(self):
        base.semeia(self.reg(), base.licao(R1, grupo="tela-S", especialista=ESP))
        self.assertEqual(self.roda(1).returncode, 1)
        r = self.fim("--causa", "codigo", "--regra", R2, "--voltou", "nenhuma", "--onde", "teste")
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertEqual(fatos(self.reg(), "voltou"), [], "a causa sozinha não conta")
        ids = [x["id"] for x in fatos(self.reg(), "licao_especialista")]
        self.assertIn(base.id_de("codigo", R2), ids)

    def test_lição_de_outro_grupo_nao_pede(self):
        self.semeia_licao(base.licao(R1, grupo="dado-S", especialista=ESP))
        self.assertEqual(self.roda(1).returncode, 1)
        r = self.fim("--causa", "codigo", "--regra", R2, "--onde", "teste")
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)

    def test_segunda_volta_da_mesma_licao_cria_a_trava(self):
        self.semeia_licao(base.licao(R1, grupo="tela-S", especialista=ESP))
        id_ = base.id_de("codigo", R1)
        self.assertEqual(self.roda(1).returncode, 1)
        self.assertEqual(self.fim("--causa", "codigo", "--voltou", id_).returncode, 0)
        arq = self.reg() / "travas-a-fazer" / f"{id_}.md"
        self.assertFalse(arq.exists(), "a primeira volta não prepara trava")
        # Reopen this measured attempt for the second real execution; preserve
        # its rc, hashes, executor, and every other field in the recorded row.
        rodadas = self.medidor()
        rodadas[-1]["parada"] = False
        (self.d / "factory/runs.jsonl").write_text(
            "".join(json.dumps(l, ensure_ascii=False) + "\n" for l in rodadas))
        self.comita_medidor()
        self.assertEqual(self.roda(1, effort="low").returncode, 1)
        self.assertEqual(self.fim("--causa", "codigo", "--voltou", id_).returncode, 0)
        self.assertTrue(arq.exists(), "a segunda volta prepara a trava")
        texto = arq.read_text()
        self.assertIn(R1, texto, "título e casos trazem a regra")
        self.assertEqual(texto.count(TASK), 2, "os dois casos")
        self.assertIn("Conferência proposta", texto)

    def test_reler_licoes_com_duas_voltas_nao_cria_trava(self):
        id_ = base.id_de("codigo", R1)
        self.semeia_licao(base.licao(R1, grupo="tela-S", especialista=ESP), voltou(id_, 1), voltou(id_, 2))
        r = subprocess.run([sys.executable, str(LICAO), "brief"], cwd=self.d, env=self.env, capture_output=True, text=True, timeout=60)
        self.assertEqual(r.returncode, 0, r.stderr)
        self.assertFalse((self.reg() / "travas-a-fazer").exists(), "só o fim pede trava")


class Estima(unittest.TestCase):
    """B-4: a trava pedida sem número recusa a estima do projeto dela, em uma linha; `trava` grava o número."""

    def setUp(self):
        import tempfile
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.t = Path(tmp.name).resolve()
        self.dados = self.t / "dados"
        self.dados.mkdir()
        (self.t / "home/.claude/projects/p").mkdir(parents=True)
        (self.t / "fabrica/bin").mkdir(parents=True)
        (self.t / "fabrica/skills/factory").mkdir(parents=True)
        self.script = self.t / "fabrica/bin/desempenho.py"
        shutil.copy(DESEMPENHO, self.script)
        (self.t / "fabrica/factories.yaml").write_text("- id: padaria\n- id: acougue\n")
        (self.t / "fabrica/skills/factory/SKILL.md").write_text("# Factory\n\n" + TABELA, encoding="utf-8")
        orca = self.t / "orca"
        orca.write_text("#!/bin/sh\nexit 1\n")
        orca.chmod(0o755)
        self.env = {"PATH": os.environ["PATH"], "HOME": str(self.t / "home"), "FABRICA_DESEMPENHO_DIR": str(self.dados),
                    "ORCA_CLI_COMMAND": str(orca), "PYTHONIOENCODING": "utf-8", "CLAUDE_CODE_SESSION_ID": "s-nova",
                    "FACTORY_SPECS_DIR": str(self.t / "specs")}
        self.id_ = base.id_de("codigo", R1)

    def pedir(self, projeto="padaria", numero=""):
        (self.dados / "travas-a-fazer").mkdir(exist_ok=True)
        (self.dados / "travas-a-fazer" / f"{self.id_}.md").write_text(
            f"# Trava pedida: {R1}\n\nid: {self.id_}\nprojeto: {projeto}\ntarefa: {numero}\n\n"
            f"## Casos\n- {TASK}\n\n## Conferência proposta\numa trava em bin/travas.py\n", encoding="utf-8")

    def run_(self, *args):
        return subprocess.run([sys.executable, str(self.script), *args], cwd=self.t, env=self.env, capture_output=True, text=True, timeout=30)

    def estima(self, n=400, projeto="padaria"):
        spec = self.t / "specs" / str(n) / "v1.md"
        spec.parent.mkdir(parents=True, exist_ok=True)
        spec.write_text("# spec de teste\n", encoding="utf-8")
        return self.run_(
            "estima", projeto, str(n), "--pontos", "1", "--razao", "r", "--pedido", "pedido inventado")

    def test_trava_sem_numero_recusa_o_projeto_em_uma_linha(self):
        self.pedir()
        r = self.estima()
        saida = r.stdout + r.stderr
        self.assertEqual(r.returncode, 1, saida)
        linha = next(l for l in saida.splitlines() if "travas-a-fazer" in l)
        self.assertIn(f"{self.id_}.md", linha)
        self.assertIn("quem coordena", saida)
        self.assertIn(f"trava {self.id_} --tarefa", saida, "o comando que grava o número")
        self.assertNotIn("Traceback", saida)

    def test_trava_gravada_com_numero_libera_a_estima(self):
        self.pedir()
        self.assertEqual(self.estima().returncode, 1)
        r = self.run_("trava", self.id_, "--tarefa", "399")
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertIn("tarefa: 399", (self.dados / "travas-a-fazer" / f"{self.id_}.md").read_text())
        self.assertEqual(self.estima().returncode, 0, "com o número, a estima passa")

    def test_trava_de_outro_projeto_nao_barra(self):
        self.pedir(projeto="acougue")
        self.assertEqual(self.estima(projeto="padaria").returncode, 0)


class Revisao(Base):
    """B-5: a revisão da semana roda no primeiro preflight depois de 7 dias; a regra sem caso há 30 dias sai do pedido."""

    def setUp(self):
        super().setUp()
        self.git("remote", "add", "origin", URL)
        self.id_ = base.id_de("codigo", R1)

    def reg(self):
        return Path(self.env["FABRICA_DESEMPENHO_DIR"])

    def pre(self, texto=None):
        self.commit("spec.md", texto or base.spec())
        return self.run_folha("preflight", "spec.md")

    def semear(self, *linhas):
        base.semeia(self.reg(), *linhas)

    def test_regra_sem_caso_ha_31_dias_sai_e_fica_guardada(self):
        self.semear(base.licao(R1, grupo="*", hora=agora(31)))
        self.pre()
        self.assertEqual([s["id"] for s in fatos(self.reg(), "saiu")], [self.id_])
        self.assertEqual(len(fatos(self.reg(), "licao_especialista")), 1, "continua guardada")
        r = base.brief(self.reg())
        self.assertNotIn(R1, r.stdout, "o pedido não traz a regra que saiu")

    def test_volta_quando_o_erro_volta(self):
        self.semear(base.licao(R1, grupo="*", hora=agora(40)), saiu(self.id_, 9), voltou(self.id_, 1))
        r = base.brief(self.reg())
        self.assertIn(R1, r.stdout)

    def test_caso_recente_segura_a_regra(self):
        self.semear(base.licao(R1, grupo="*", hora=agora(40)), voltou(self.id_, 5))
        self.pre()
        self.assertEqual(fatos(self.reg(), "saiu"), [])

    def test_roda_uma_vez_por_semana(self):
        self.pre()
        self.pre()
        self.assertEqual(len(fatos(self.reg(), "revisao")), 1)
        self.semear({"fato": "revisao", "hora": agora(8)})
        self.pre()
        self.assertEqual(len(fatos(self.reg(), "revisao")), 3, "a semana passou: revisa de novo")

    def test_relogio_que_adianta_1_5_segundo_nao_faz_licao_do_futuro(self):
        self.semear(base.licao(R1, grupo="*", hora=agora(-0.00002)))
        self.pre()
        self.assertEqual(fatos(self.reg(), "saiu"), [])
        self.assertIn(R1, base.brief(self.reg()).stdout)

    def test_trava_nunca_sai(self):
        texto = base.spec(touches=("components/Cartao.tsx", "README.md"), dnt="- outras seções de `README.md`\n")
        self.semear(base.licao(R1, grupo="*", hora=agora(40)))
        self.pre(texto)
        r = self.pre(texto)
        self.assertEqual(r.returncode, 1, r.stdout + r.stderr)
        self.assertIn(f"LICAO={base.ID_TRAVA} ", r.stdout)


class LacoIgual(Laco):
    """B-6: o laço igual ao último, que acabou vermelho, não começa; mudar um dos quatro libera."""

    def fim_para_reabrir(self, *extra):
        """Keep the real round, but model a recorded attempt that was not closed as a stop."""
        r = self.fim(*extra)
        if r.returncode == 0:
            ledger = Path(self.d, "factory/runs.jsonl")
            linhas = [json.loads(l) for l in ledger.read_text().splitlines()]
            indice = next(i for i in range(len(linhas) - 1, -1, -1)
                          if linhas[i].get("task") == "tela-x" and not linhas[i].get("accepted"))
            linhas[indice]["parada"] = False
            ledger.write_text("".join(json.dumps(l, ensure_ascii=False) + "\n" for l in linhas))
            self.git("add", "factory/runs.jsonl")
            self.git("commit", "-q", "-m", "fixture: registrar tentativa sem encerramento definitivo")
        return r

    def um_vermelho(self, model="haiku", effort="high"):
        self.assertEqual(self.roda(1, model, effort).returncode, 1)
        self.assertEqual(self.fim_para_reabrir("--causa", "codigo", "--regra", R1, "--onde", "teste").returncode, 0)

    def test_igual_ao_ultimo_vermelho_e_barrado_antes_do_cvg(self):
        self.um_vermelho()
        n = self.chamou()
        self.assertEqual(n, 1)
        sys.path.insert(0, str(BIN))
        import travas
        r = self.roda(1)
        self.assertEqual(r.returncode, 1, r.stdout + r.stderr)
        ident = base.id_de("laco-igual", travas.FRASE_LACO_IGUAL)
        self.assertIn(f"LICAO={ident} {travas.FRASE_LACO_IGUAL}", r.stdout)
        self.assertEqual(self.chamou(), n, "o cvg não foi chamado")
        barrou = fatos(self.reg(), "barrou")
        self.assertEqual([(b["id"], b["grupo"], b["projeto"], b["folha"]) for b in barrou],
                         [(ident, "tela-S", "agent-observatory", TASK)])

    def test_depois_de_um_verde_o_igual_roda(self):
        self.assertEqual(self.roda(0).returncode, 0)
        self.assertEqual(self.fim_para_reabrir("--causa", "codigo", "--regra", R1, "--onde", "teste").returncode, 0)
        self.assertEqual(self.roda(0).returncode, 0)

    def test_mudar_o_modelo_libera(self):
        self.um_vermelho()
        self.assertEqual(self.roda(0, model="sonnet").returncode, 0)

    def test_mudar_o_esforco_libera(self):
        self.um_vermelho()
        self.assertEqual(self.roda(0, effort="low").returncode, 0)

    def test_mudar_o_contrato_libera(self):
        self.um_vermelho()
        self.commit(SPEC, base.spec(dnt="- `bin/risco.py`\n"))
        self.assertEqual(self.roda(0).returncode, 0)

    def test_mudar_os_testes_libera(self):
        self.um_vermelho()
        self.commit(SPEC, base.spec() + "\n## Success Criteria\n\n```bash\neval_1() {\n  echo novo\n}\n```\n")
        self.assertEqual(self.roda(0).returncode, 0)

    def test_modelo_apelido_e_nome_completo_sao_o_mesmo(self):
        self.um_vermelho(model="haiku")
        self.assertEqual(self.roda(1, model="claude-haiku-5-5").returncode, 1)

    def test_laco_morto_por_sinal_recomeca_igual(self):
        self.assertEqual(self.roda(137).returncode, 137)  # morto por sinal: não é teste vermelho
        self.assertEqual(self.fim_para_reabrir("--causa", "codigo", "--regra", R1, "--onde", "teste").returncode, 0)
        self.assertEqual(self.roda(0).returncode, 0, "o laço seguinte não é recusado")

    def test_laco_sem_rc_recomeca_igual(self):
        self.um_vermelho()
        # reinício: o laço não deixou rc; a folha volta a abrir sem resultado
        for p in Path(self.d, ".git").rglob("rc"):
            p.unlink()
        self.assertEqual(self.roda(0).returncode, 0)

    def test_trava_quebrada_avisa_e_deixa_passar(self):
        copia = Path(self.t.name, "copia")
        for nome in ("bin", "agentes", "skills", ".agents"):
            shutil.copytree(RAIZ / nome, copia / nome, symlinks=True)
        shutil.copytree(RAIZ / "config", copia / "config")
        shutil.copy2(RAIZ / "factories.yaml", copia / "factories.yaml")
        travas = copia / "bin/travas.py"
        travas.write_text(re.sub(r"^(def laco_igual\(.*)$", r"\1\n    raise RuntimeError('trava quebrada de teste')",
                                 travas.read_text(), count=1, flags=re.M))
        self.um_vermelho()
        self.cvg(1)
        self.assertEqual(self.run_folha("inicio", SPEC).returncode, 0)
        r = subprocess.run([sys.executable, str(copia / "bin/folha.py"), "fundo", "l", "--espera", "20", "--de-novo", "--",
                            "cvg", "loop", "--issue", SPEC, "--agent", "claude", "--model", "haiku", "--effort", "high"],
                           cwd=self.d, env=self.env, capture_output=True, text=True, timeout=60)
        self.assertIn("AVISO", r.stdout + r.stderr)
        self.assertIn("laco-igual", r.stdout + r.stderr)
        self.assertEqual(self.chamou(), 2, "trava que quebra deixa passar")


class Circuito(unittest.TestCase):
    """B-7: o padrão de progresso sem avanço é 2, no kernel e no taskplan que escreve contratos novos."""

    def test_kernel_sem_o_campo_para_na_segunda_repeticao(self):
        import tempfile
        d = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, d, True)
        spec = d / "spec.md"
        spec.write_text("---\nid: T-1\n---\n")
        trecho = subprocess.run(["sed", "-n", "/^spec_num()/,/^}/p;/^SPEC_CB=/p", str(KERNEL)], capture_output=True, text=True).stdout
        r = subprocess.run(["bash", "-c", f'TASK_FILE="$1"; {trecho}\necho "$SPEC_CB"', "sh", str(spec)],
                           capture_output=True, text=True, timeout=30)
        self.assertEqual(r.stdout.strip(), "2", r.stderr)

    def test_taskplan_escreve_dois(self):
        import importlib.util
        spec_mod = importlib.util.spec_from_file_location("taskplan", TASKPLAN)
        tp = importlib.util.module_from_spec(spec_mod)
        spec_mod.loader.exec_module(tp)
        unidade = {"id": "T-20261224-x", "title": "x", "why": "w", "goal": "g", "effort": "S", "profile": "lite", "agent": "claude", "depends_on": [], "source_note": "(none)", "execution_backend": "claude", "tags": [],
                   "touches_paths": ["bin/x.py"], "creates_paths": [],
                   "evals": [{"id": "eval_1", "description": "d", "command": "true", "verifies": []}]}
        texto = tp.render_spec(unidade)
        self.assertIn("circuit_breaker_no_progress: 2", texto)


class Pasta(unittest.TestCase):
    """B-8: o sufixo -d é o mesmo laço da folha, como -c2."""

    def test_folha_de_tira_c2_e_d(self):
        spec = importlib.util.spec_from_file_location("folha", FOLHA)
        folha = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(folha)
        self.assertEqual(folha.folha_de("T-20261224-licao-no-laco-d"), "licao-no-laco")
        self.assertEqual(folha.folha_de("licao-no-laco-c2"), "licao-no-laco")
        self.assertEqual(folha.folha_de("erro-que-volta"), "erro-que-volta")


if __name__ == "__main__":
    unittest.main()
