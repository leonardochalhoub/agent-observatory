#!/usr/bin/env python3
"""T-315: a tabela de tipos é validada com a mensagem certa, classificada na ordem, e a conta diz o que ficou sem tipo.

Dados inventados: caminhos de exemplo, agentes com especialistas da tabela. Nenhum dado de projeto real.
"""
import copy, json, subprocess, sys, tempfile, unittest
from pathlib import Path

BIN = Path(__file__).resolve().parent
sys.path.insert(0, str(BIN))
TIPOS = BIN / "tipos.py"
TABELA_REAL = BIN.parent / "tipos/tipos.json"
ETAPAS_DA_LISTA = ["spec", "contrato-e-testes", "codigo-de-tela", "codigo-de-servidor-e-dados",
                   "rodada-testes-unidade", "rodada-testes-tela", "conferencia", "entrega",
                   "amostra-e-desenho", "traducao", "conserto", "licao-e-skill"]


def idioma(texto):
    return {"pt": texto, "es": texto, "en": texto}


def tipo(id_, nivel="etapa", papel=(), especialistas=(), caminhos=()):
    if not (papel or especialistas or caminhos):  # critério padrão: um regex que quase nada casa
        caminhos = (r"\.x$",)
    return {"id": id_, "nivel": nivel, "nome": idioma(id_), "descricao": idioma("descrição de " + id_),
            "reconhecer": {"texto": idioma("critério de " + id_), "papel": list(papel),
                           "especialistas": list(especialistas), "caminhos": list(caminhos)},
            "papel": "worker", "especialista": "agentspec:python:python-developer", "modelo": "claude-haiku-5-5",
            "esforco": "medium", "pontos": 1, "risco": "nenhum", "testes": {"unidade": "n/a", "tela": "n/a"},
            "licoes": [], "skills": [], "exemplos": [], "mudou_em": "2026-12-25"}


def tabela(*tipos_):
    return {"versao": 1, "tipos": list(tipos_)}


def spec(touches=(), creates=()):
    def lista(nome, itens):
        return f"{nome}: []\n" if not itens else f"{nome}:\n" + "".join(f"  - {i}\n" for i in itens)
    return ("---\nid: T-20260101-exemplo\ntitulo: \"Exemplo\"\neffort: S\n"
            + lista("touches_paths", touches) + lista("creates_paths", creates) + "---\n\nCorpo.\n")


def cli(*args):
    return subprocess.run([sys.executable, str(TIPOS), *map(str, args)], capture_output=True, text=True, timeout=60)


class Valida(unittest.TestCase):
    """B-2 entrada: tipo sem um campo é recusado dizendo qual; a tabela de verdade passa."""

    def test_tabela_de_verdade_esta_certa_e_tem_as_doze_etapas(self):
        from tipos import carregar, valida
        t = carregar(TABELA_REAL)
        self.assertEqual(valida(t), [])
        self.assertEqual(sorted(x["id"] for x in t["tipos"] if x["nivel"] == "etapa"), sorted(ETAPAS_DA_LISTA))
        self.assertEqual(sorted(x["id"] for x in t["tipos"] if x["nivel"] == "tarefa"),
                         sorted(["banco", "ferramenta", "servidor-e-dados", "tela", "texto"]))

    def test_campo_que_falta_tem_nome(self):
        from tipos import valida
        t = tabela(tipo("exemplo"))
        del t["tipos"][0]["pontos"]
        self.assertEqual(valida(t), ["exemplo: falta pontos"])

    def test_idioma_que_falta_tem_nome(self):
        from tipos import valida
        t = tabela(tipo("exemplo"))
        del t["tipos"][0]["nome"]["es"]
        self.assertEqual(valida(t), ["exemplo: falta nome.es"])

    def test_reconhecer_sem_criterio_e_recusado(self):
        from tipos import valida
        t = tabela(tipo("exemplo"))
        t["tipos"][0]["reconhecer"]["caminhos"] = []
        self.assertEqual(valida(t), ["exemplo: reconhecer sem critério (papel, especialistas ou caminhos)"])

    def test_regex_invalido_e_papel_desconhecido_e_id_repetido(self):
        from tipos import valida
        erros = valida(tabela(tipo("a", caminhos=["["]), tipo("b", papel=["gerente"]), tipo("a", caminhos=["x"])))
        self.assertIn("a: reconhecer.caminhos com regex inválido: '['", erros)
        self.assertIn("b: reconhecer.papel com papel desconhecido: gerente", erros)
        self.assertIn("id repetido: a", erros)


class Classifica(unittest.TestCase):
    """B-1 classificação: a primeira linha que casa todos os critérios preenchidos; nenhuma casa dá None."""

    def test_primeira_linha_que_casa_vence(self):
        from tipos import classifica
        t = tabela(tipo("de-tela", caminhos=[r"\.tsx$"]), tipo("de-dado", caminhos=[r"\.ts$"]))
        self.assertEqual(classifica(t, "etapa", ["worker"], None, ["src/a.tsx"]), "de-tela")
        self.assertEqual(classifica(t, "etapa", ["worker"], None, ["src/a.ts"]), "de-dado")

    def test_todo_criterio_preenchido_precisa_casar(self):
        from tipos import classifica
        t = tabela(tipo("so-juiz-com-tela", papel=["juiz"], caminhos=[r"\.tsx$"]))
        self.assertIsNone(classifica(t, "etapa", ["worker"], None, ["src/a.tsx"]))  # sem juiz: não casa
        self.assertIsNone(classifica(t, "etapa", ["juiz"], None, ["src/a.ts"]))  # sem tela: não casa
        self.assertEqual(classifica(t, "etapa", ["juiz"], None, ["src/a.tsx"]), "so-juiz-com-tela")

    def test_especialista_do_worker_na_lista(self):
        from tipos import classifica
        t = tabela(tipo("revisao", especialistas=["agentspec:python:code-reviewer"]))
        self.assertEqual(classifica(t, "etapa", ["juiz"], "agentspec:python:code-reviewer", []), "revisao")
        self.assertIsNone(classifica(t, "etapa", ["juiz"], "agentspec:python:python-developer", []))

    def test_tarefa_ignora_arquivo_de_teste(self):
        from tipos import classifica
        t = tabela(tipo("tela", nivel="tarefa", caminhos=[r"\.tsx$"]), tipo("dado", nivel="tarefa", caminhos=[r"\.ts$"]))
        # tests/unit/a.tsx casaria a tela; como é teste, não conta e a tarefa cai no dado
        self.assertEqual(classifica(t, "tarefa", [], None, ["tests/unit/a.tsx", "src/b.ts"]), "dado")
        self.assertIsNone(classifica(t, "tarefa", [], None, ["tests/unit/a.tsx"]))

    def test_nivel_separa_etapa_de_tarefa(self):
        from tipos import classifica
        t = tabela(tipo("so-tarefa", nivel="tarefa", caminhos=[r"\.md$"]))
        self.assertIsNone(classifica(t, "etapa", [], None, ["docs/a.md"]))
        self.assertEqual(classifica(t, "tarefa", [], None, ["docs/a.md"]), "so-tarefa")

    def test_tabela_real_tela_com_i18n_e_teste_e_codigo_de_tela_e_api_e_servidor(self):
        # tela + i18n + teste: a linha de tela vence antes da de tradução; src/app/api não conta como tela
        from tipos import carregar, classifica
        t = carregar(TABELA_REAL)
        dev = "agentspec:python:python-developer"
        self.assertEqual(classifica(t, "etapa", ["worker"], dev,
                                    ["src/components/Cartao.tsx", "src/i18n/casca.json", "tests/unit/cartao.spec.ts"]),
                         "codigo-de-tela")
        self.assertEqual(classifica(t, "etapa", ["worker"], dev,
                                    ["src/app/api/runs/route.ts", "tests/unit/runs.spec.ts"]),
                         "codigo-de-servidor-e-dados")
        self.assertEqual(classifica(t, "tarefa", [], None, ["src/app/api/runs/route.ts"]), "servidor-e-dados")


class TipoDaFolha(unittest.TestCase):
    """B-3 legado e falha: spec sem frontmatter ou tabela quebrada dá None e não levanta."""

    def test_spec_com_arquivos_de_tela_vira_codigo_de_tela(self):
        from tipos import tipo_da_folha
        tipo_dado = tipo_da_folha(spec(touches=["src/components/Cartao.tsx"]),
                                  [{"papel": "worker", "especialista": "agentspec:python:python-developer"}])
        self.assertEqual(tipo_dado, "codigo-de-tela")

    def test_spec_sem_frontmatter_dá_sem_tipo(self):
        from tipos import tipo_da_folha
        self.assertIsNone(tipo_da_folha("sem frontmatter nenhum\n", [{"papel": "worker", "especialista": "x"}]))

    def test_tabela_quebrada_nao_levanta(self):
        from tipos import tipo_da_folha
        esta_ruim = {"tipos": 5}
        proc = subprocess.run([sys.executable, "-c",
                               "import sys; sys.path.insert(0, sys.argv[1]); import tipos; "
                               "print(tipos.tipo_da_folha('---\\nid: x\\n---\\n', [], tabela={'tipos': 5}))",
                               str(BIN)], capture_output=True, text=True, timeout=60)
        self.assertEqual(proc.returncode, 0, proc.stderr)
        self.assertEqual(proc.stdout.strip(), "None")
        self.assertIn("AVISO: tipo da etapa não classificado", proc.stderr)
        self.assertIsNone(tipo_da_folha(spec(), [], tabela=esta_ruim))


class Conta(unittest.TestCase):
    """B-4 entrada: a conta lê o runs.jsonl, separa o que não tem tipo e não derruba com linha ruim."""

    def setUp(self):
        self.t = tempfile.TemporaryDirectory()
        self.repo = Path(self.t.name)
        (self.repo / "factory").mkdir()
        (self.repo / "cvg/tasks").mkdir(parents=True)
        (self.repo / "cvg/tasks/T-20260101-tela.md").write_text(spec(touches=["src/components/Cartao.tsx"]))
        linhas = [
            {"task_id": "T-20260101-tela", "agentes": [{"papel": "worker", "especialista": "agentspec:python:python-developer"}]},
            {"task_id": "T-20260102-sem-spec", "agentes": [{"papel": "supervisor", "especialista": "agentspec:architect:genai-architect"}]},
        ]
        (self.repo / "factory/runs.jsonl").write_text(
            "\n".join(json.dumps(x) for x in linhas) + "\nisto não é json\n")

    def tearDown(self):
        self.t.cleanup()

    def test_conta_etapas_e_tarefas_sem_tipo(self):
        proc = cli("conta", self.repo)
        self.assertEqual(proc.returncode, 0, proc.stdout + proc.stderr)
        self.assertIn("TABELA=OK", proc.stdout)
        self.assertIn("ETAPAS=2 SEM_TIPO=1 SEM_SPEC=1 ILEGIVEIS=1", proc.stdout)
        self.assertIn("TAREFAS=2 SEM_TIPO=1", proc.stdout)
        self.assertIn("ETAPA codigo-de-tela=1", proc.stdout)
        self.assertIn("TAREFA tela=1", proc.stdout)

    def test_tipo_ja_gravado_na_linha_vale(self):
        (self.repo / "factory/runs.jsonl").write_text(json.dumps(
            {"task_id": "T-20260102-sem-spec", "tipo": "spec", "agentes": []}) + "\n")
        proc = cli("conta", self.repo)
        self.assertIn("ETAPA spec=1", proc.stdout)

    def test_valida_recusa_tabela_quebrada_com_status_1(self):
        ruim = self.repo / "ruim.json"
        dados = copy.deepcopy(json.loads(TABELA_REAL.read_text()))
        del dados["tipos"][0]["risco"]
        ruim.write_text(json.dumps(dados))
        proc = cli("valida", ruim)
        self.assertEqual(proc.returncode, 1)
        self.assertIn("FALHA: spec: falta risco", proc.stdout)
        self.assertIn("TABELA=FALHOU", proc.stdout)


if __name__ == "__main__":
    unittest.main(verbosity=1)
