#!/usr/bin/env python3
"""Parte 1 do caminho curto (tarefa 340): a porta na Factory e a trava que reconhece o caminho curto.

Porta: `bin/caminho_curto.py decide` decide o caminho e grava `<FACTORY_SPECS_DIR>/<tarefa>/caminho.json`.
Trava: `desempenho.spec_registrada` e `folha.problemas_dos_papeis` reconhecem esse registro.
Rodar: python3 bin/test_caminho_curto.py Porta   |   python3 bin/test_caminho_curto.py Trava
Só biblioteca padrão. Nada usa a rede; FACTORY_SPECS_DIR vai para uma pasta temporária.
"""
import json, os, subprocess, sys, tempfile, unittest
from pathlib import Path

BIN = Path(__file__).resolve().parent
sys.path.insert(0, str(BIN))
import desempenho  # noqa: E402
import folha  # noqa: E402

PORTA = BIN / "caminho_curto.py"
SKILL = BIN.parent / "skills" / "caminho-curto" / "SKILL.md"
ID = "T-20261226-caminho-curto"
TAREFA = 340


class Porta(unittest.TestCase):
    """B-1 a B-3 (R-2, R-3, R-4): o caminho que a porta decide e o que ela grava."""

    def setUp(self):
        t = tempfile.TemporaryDirectory()
        self.addCleanup(t.cleanup)
        self.specs = Path(t.name)
        self.env = {**os.environ, "FACTORY_SPECS_DIR": str(self.specs)}

    def decide(self, pedido, arquivos=()):
        self.assertTrue(PORTA.exists(), "bin/caminho_curto.py ainda não existe: é a porta da parte 1, ainda não feita")
        args = [sys.executable, str(PORTA), "decide", str(TAREFA), "--id", ID, "--pedido", pedido]
        for arquivo in arquivos:
            args += ["--arquivo", arquivo]
        r = subprocess.run(args, env=self.env, capture_output=True, text=True)
        self.assertEqual(r.returncode, 0, f"decide saiu com {r.returncode}: {r.stderr.strip()}")
        return json.loads(r.stdout)

    def registro(self):
        return json.loads((self.specs / str(TAREFA) / "caminho.json").read_text(encoding="utf-8"))

    def test_b1_troca_de_cor_vai_ao_curto_com_quatro_passos(self):
        d = self.decide("trocar a cor do botão Salvar", ["components/BotaoSalvar.tsx"])
        self.assertEqual(d["caminho"], "curto")
        self.assertEqual(d["passos"], ["mudar", "olhar a tela", "commit", "push"])
        self.assertEqual(d["motivos"], [])
        texto = json.dumps(d, ensure_ascii=False).lower()
        for proibido in ("supervisor", "spec", "teste"):  # sem SUPERVISOR, sem spec longa, sem suíte
            self.assertNotIn(proibido, texto)

    def test_b1_dois_arquivos_de_produto_cabem_e_teste_nao_conta(self):
        d = self.decide("trocar a cor do botão Salvar",
                        ["components/BotaoSalvar.tsx", "components/Cartao.tsx", "tests/botao.spec.ts"])
        self.assertEqual(d["caminho"], "curto")

    def test_b1_skill_do_tipo_existe_e_diz_o_que_o_curto_dispensa(self):
        self.assertTrue(SKILL.exists(), "skills/caminho-curto/SKILL.md ainda não existe: é a skill da parte 1")
        texto = SKILL.read_text(encoding="utf-8")
        for trecho in ("2 arquivos", "sem spec longa", "sem SUPERVISOR", "sem suíte de testes",
                       "banco", "login", "dinheiro", "senha", "apagar dado"):
            self.assertIn(trecho, texto)

    def test_b2_pedido_ou_arquivo_com_risco_sai_do_curto(self):
        casos = [
            ("trocar a cor do botão de login", ["components/BotaoLogin.tsx"], "login e permissão"),
            ("mudar o texto do pagamento", ["components/Resumo.tsx"], "dinheiro e preço"),
            ("trocar a cor do campo de senha", ["components/Senha.tsx"], "credencial"),
            ("apagar a linha do pedido antigo", ["components/Lista.tsx"], "apaga dado"),
            ("trocar a cor do cartão", ["migrations/0002_cor.sql"], "banco"),
        ]
        for pedido, arquivos, motivo in casos:
            with self.subTest(pedido=pedido):
                d = self.decide(pedido, arquivos)
                self.assertEqual(d["caminho"], "completo")
                self.assertIn("risco: " + motivo, d["motivos"])
                self.assertEqual(self.registro()["caminho"], "completo")

    def test_b3_mais_de_dois_arquivos_vai_ao_completo_e_grava_o_motivo(self):
        d = self.decide("trocar a cor dos cartões", ["components/A.tsx", "components/B.tsx", "components/C.tsx"])
        self.assertEqual(d["caminho"], "completo")
        self.assertTrue(any(m.startswith("limite: ") and "3" in m and "2" in m for m in d["motivos"]), d["motivos"])
        registro = self.registro()
        self.assertEqual(registro["caminho"], "completo")
        self.assertTrue(any(m.startswith("limite: ") for m in registro["motivos"]), registro["motivos"])


class Trava(unittest.TestCase):
    """B-4 e B-5: a estimativa e a folha reconhecem o caminho curto registrado.

    O registro é escrito no formato do contrato: {id, tarefa, caminho, motivos, arquivos, hora}.
    """

    def setUp(self):
        t = tempfile.TemporaryDirectory()
        self.addCleanup(t.cleanup)
        self.specs = Path(t.name)
        self.antigo = os.environ.get("FACTORY_SPECS_DIR")
        os.environ["FACTORY_SPECS_DIR"] = str(self.specs)
        self.addCleanup(self.restaura)

    def restaura(self):
        if self.antigo is None:
            os.environ.pop("FACTORY_SPECS_DIR", None)
        else:
            os.environ["FACTORY_SPECS_DIR"] = self.antigo

    def grava(self, caminho):
        pasta = self.specs / str(TAREFA)
        pasta.mkdir(parents=True, exist_ok=True)
        (pasta / "caminho.json").write_text(json.dumps({
            "id": ID, "tarefa": TAREFA, "caminho": caminho, "motivos": [],
            "arquivos": ["components/BotaoSalvar.tsx"], "hora": "2026-12-26T02:00:00Z",
        }), encoding="utf-8")

    def texto_sem_supervisor(self):
        return (
            "---\n"
            f"id: {ID}\n"
            'title: "trocar a cor do botão Salvar"\n'
            "---\n\n"
            "# Trocar a cor do botão Salvar\n\n"
            "## Papéis\n"
            "- worker: Nina | agentspec:dev:shell-script-specialist\n"
            "- juiz: Teo | agentspec:python:code-reviewer\n"
        )

    def erros_de_supervisor(self, texto):
        with tempfile.TemporaryDirectory() as raiz:
            return [e for e in folha.problemas_dos_papeis(texto, Path(raiz)) if "- supervisor:" in e]

    def test_b4_estimativa_aceita_o_caminho_curto_sem_spec(self):
        self.assertFalse(desempenho.spec_registrada(TAREFA))  # controle: sem registro, a trava recusa
        self.grava("curto")
        self.assertTrue(desempenho.spec_registrada(TAREFA),
                        "a trava recusa a estimativa mesmo com o caminho curto registrado")

    def test_b4_caminho_completo_continua_exigindo_spec(self):
        self.grava("completo")
        self.assertFalse(desempenho.spec_registrada(TAREFA))

    def test_b5_sem_registro_o_supervisor_continua_exigido(self):  # controle
        self.assertTrue(self.erros_de_supervisor(self.texto_sem_supervisor()))

    def test_b5_caminho_curto_dispensa_o_supervisor(self):
        self.grava("curto")
        self.assertEqual(self.erros_de_supervisor(self.texto_sem_supervisor()), [],
                         "a folha exige SUPERVISOR mesmo com o caminho curto registrado")


if __name__ == "__main__":
    unittest.main()
