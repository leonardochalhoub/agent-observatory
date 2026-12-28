"""O aceite junta ao registro da conferência o que o laço provou (T-20261225-conferir-laco-junta).

Hermético: o projeto e o aceite real de test_aceite_reusa_eval1.py; o arquivo que o laço deixa é escrito aqui com a
forma que folha.prova_do_verde grava."""
import json, sys, unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import folha  # noqa: E402
from test_aceite_reusa_eval1 import Base  # noqa: E402 (Base não tem testes)

A = ["npx", "vitest", "run", "tests/unit/a.spec.ts"]


class TestJunta(Base):
    def laco_provou(self):
        """A prova verde da árvore do HEAD e, ao lado, o que o laço viu passar."""
        self.prova()
        (self.d / ".git/folha/ola.rodou.jsonl").write_text(json.dumps({"argv": A}) + "\n")

    def junta(self):
        head = self.git("rev-parse", "HEAD")
        return folha.rodou_da_prova(self.d, Path(self.spec), head, "ola", self.d)

    def test_aceite_leva_ao_registro_o_que_o_laco_provou(self):
        base = self.git("rev-parse", "HEAD")
        self.commit_codigo()
        self.laco_provou()
        head = self.git("rev-parse", "HEAD")
        *_, rc, saida = self.aceite(base)
        self.assertEqual(rc, 0, saida)
        registro = self.d / ".git/folha/ja-passou" / f"{head}.json"
        self.assertIn(A, json.loads(registro.read_text())["rodou"], saida)

    def test_so_junta_com_prova_desta_arvore(self):
        self.commit_codigo()
        self.laco_provou()
        self.assertEqual(self.junta(), [A])
        self.commit_codigo("ola\nmais\n", "mudou")
        self.assertEqual(self.junta(), [])

    def test_arvore_suja_nao_junta(self):
        self.commit_codigo()
        self.laco_provou()
        self.assertEqual(self.junta(), [A])
        (self.d / "rascunho.txt").write_text("sem commit\n")
        self.assertEqual(self.junta(), [])

    def test_prova_sem_o_arquivo_do_laco_junta_nada(self):
        self.commit_codigo()
        self.prova()
        self.assertEqual(self.junta(), [])


if __name__ == "__main__":
    unittest.main()
