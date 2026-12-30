"""F10: todo Task-Spec tem `titulo` em português simples; o gate recusa o de máquina, o medidor e o brief o levam."""
import json, re, subprocess, sys, tempfile, unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from test_folha import BOM, Base  # noqa: E402
import os
os.environ["FABRICA_FACTORY_ROOTS"] = ""  # sem busca de factories na pasta pessoal (desempenho.py)

RAIZ = Path(__file__).resolve().parent.parent
SCRIPTS = RAIZ / ".agents/skills/task-loop/scripts"
BRIEF = SCRIPTS / "brief-title.sh"
BOM_TITULO = "Mostrar o custo de cada agente"


def com_titulo(valor):
    """O BOM com o campo titulo trocado (None tira o campo)."""
    linha = "" if valor is None else f"titulo: {json.dumps(valor, ensure_ascii=False)}\n"
    return re.sub(r"^titulo:.*\n", linha, BOM, count=1, flags=re.M)


class Gate(Base):
    def pre(self, valor):
        self.commit("spec.md", com_titulo(valor))
        return self.run_folha("preflight", "spec.md")

    def test_titulo_bom_passa(self):
        for valor in (BOM_TITULO, "Aceitar caminhos relativos no build", "A lista de Execuções diz o projeto de cada uma"):
            with self.subTest(valor=valor):
                r = self.pre(valor)
                self.assertEqual(r.returncode, 0, r.stdout)

    def test_sem_titulo_recusa(self):
        r = self.pre(None)
        self.assertEqual(r.returncode, 1, r.stdout)
        self.assertIn("titulo", r.stdout)

    def test_titulo_vazio_recusa(self):
        for valor in ("", "   "):
            with self.subTest(valor=valor):
                r = self.pre(valor)
                self.assertEqual(r.returncode, 1, r.stdout)
                self.assertIn("titulo", r.stdout)

    def test_titulo_de_maquina_recusa(self):
        ruins = ("T-20261220-f1-04c-pdf-uint8array task", "Corrigir o parser em src/server/derive.ts", "Ajustar o exit check da folha",
                 "fix do carregamento da lista", "Segunda tentativa c2 da lista", "Mostrar o custo de cada agente task",
                 "Mostrar o custo " + "de cada agente " * 5)
        for valor in ruins:
            with self.subTest(valor=valor):
                r = self.pre(valor)
                self.assertEqual(r.returncode, 1, r.stdout)
                self.assertIn("titulo", r.stdout)


class Medidor(Base):
    def test_fim_grava_o_titulo(self):
        self.commit("spec.md", BOM)
        self.run_folha("inicio", "spec.md")
        r = self.run_folha("fim", "spec.md")
        self.assertEqual(r.returncode, 0, r.stderr)
        self.assertEqual(json.loads(Path(self.d, "factory/runs.jsonl").read_text().splitlines()[-1])["titulo"], BOM_TITULO)


class Brief(unittest.TestCase):
    def roda(self, texto):
        with tempfile.TemporaryDirectory() as t:
            spec = Path(t, "spec.md")
            spec.write_text(texto)
            return subprocess.run(["bash", str(BRIEF), str(spec)], text=True, capture_output=True)

    def test_abre_com_tarefa(self):
        r = self.roda(com_titulo(BOM_TITULO))
        self.assertEqual(r.returncode, 0, r.stderr)
        self.assertEqual(r.stdout, f"Tarefa: {BOM_TITULO}\n\n")

    def test_sem_titulo_nao_escreve_nada_e_nao_para(self):
        r = self.roda(com_titulo(None))
        self.assertEqual((r.returncode, r.stdout), (0, ""))

    def test_kernel_abre_o_brief_com_a_tarefa(self):
        kernel = (SCRIPTS / "loop-kernel.sh").read_text()
        self.assertIn("brief-title.sh", kernel)
        self.assertLess(kernel.index("brief-title.sh"), kernel.index("You are executing ONE Converge task"))


if __name__ == "__main__":
    unittest.main()
