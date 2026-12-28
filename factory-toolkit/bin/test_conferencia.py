import subprocess, sys, tempfile, unittest
from pathlib import Path

CONF = str(Path(__file__).with_name("conferencia.py"))
SPEC = """---
id: T-20261215-x
touches_paths:
  - src/Tela.tsx
  - tests/e2e/grafo.spec.ts
creates_paths:
  - tests/e2e/novo.spec.ts
  - tests/unit/u.spec.ts
---
## Rótulos
- Equivalente em API
- Esforço
"""


class Conferencia(unittest.TestCase):
    def setUp(self):
        t = tempfile.TemporaryDirectory()
        self.addCleanup(t.cleanup)
        self.d = Path(t.name)
        for nome, texto in {"grafo.spec.ts": "", "novo.spec.ts": "", "tabela.spec.ts": "espera 'Equivalente em API'",
                            "outro.spec.ts": "nada", "visual-geral.spec.ts": ""}.items():
            (self.d / "tests/e2e").mkdir(parents=True, exist_ok=True)
            (self.d / "tests/e2e" / nome).write_text(texto)
        (self.d / "spec.md").write_text(SPEC)

    def lista(self, *extra, spec=None):
        r = subprocess.run([sys.executable, CONF, spec or "spec.md", *extra], cwd=self.d, capture_output=True, text=True)
        return r.returncode, r.stdout.split()

    def test_so_os_tocados_e_os_que_citam_o_rotulo(self):
        rc, arqs = self.lista()
        self.assertEqual(rc, 0)
        self.assertEqual(arqs, ["tests/e2e/grafo.spec.ts", "tests/e2e/novo.spec.ts", "tests/e2e/tabela.spec.ts"])

    def test_rotulo_pela_linha_de_comando_e_sempre(self):
        rc, arqs = self.lista("--rotulo", "nada", "--sempre", "tests/e2e/visual-geral.spec.ts")
        self.assertIn("tests/e2e/outro.spec.ts", arqs)
        self.assertIn("tests/e2e/visual-geral.spec.ts", arqs)
        self.assertNotIn("tests/e2e/outro.spec.ts.bak", arqs)

    def test_criado_que_ainda_nao_existe_e_listado(self):
        (self.d / "tests/e2e/novo.spec.ts").unlink()
        self.assertIn("tests/e2e/novo.spec.ts", self.lista()[1])  # é o alvo da folha: o eval o exige

    def test_sem_e2e_nem_rotulo_sai_vazio_e_ok(self):
        (self.d / "spec.md").write_text("---\nid: T-1\ntouches_paths:\n  - a.py\n---\n")
        self.assertEqual(self.lista(), (0, []))


if __name__ == "__main__":
    unittest.main()
