"""folha.prova_do_verde guarda o que o laço viu passar na volta verde (T-20261225-conferir-laco-guarda).

Hermético: repositório git temporário; o log do laço é escrito aqui com a forma que o loop-kernel.sh imprime."""
import json, shutil, subprocess, sys, tempfile, unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import folha  # noqa: E402

SPEC, SLUG = "tasks/T-20261225-conf-x.md", "conf-x"
A = ["npx", "vitest", "run", "tests/unit/a.spec.ts"]
T = ["npx", "playwright", "test", "tests/e2e/tela.spec.ts"]


def linha(volta, argv):
    return f"RODOU {volta} {json.dumps({'argv': argv})}\n"


def git(cwd, *args):
    return subprocess.run(["git", "-c", "user.name=teste", "-c", "user.email=teste@example.invalid", *args],
                          cwd=cwd, capture_output=True, text=True, check=True, timeout=30).stdout.strip()


class TestGuarda(unittest.TestCase):
    def setUp(self):
        self.tmp = Path(tempfile.mkdtemp(prefix="jpl-"))
        self.addCleanup(shutil.rmtree, self.tmp, True)
        self.raiz = self.tmp / "repo"
        (self.raiz / "tasks").mkdir(parents=True)
        (self.raiz / SPEC).write_text("---\nid: T-20261225-conf-x\n---\n")
        git(self.raiz, "init", "-q", "-b", "main")
        git(self.raiz, "add", "-A")
        git(self.raiz, "commit", "-q", "-m", "base")
        git(self.raiz, "branch", f"task/{SLUG}")
        self.folha = self.raiz / ".git" / "folha"
        self.folha.mkdir()
        self.arquivo = self.folha / f"{SLUG}.rodou.jsonl"

    def fecha(self, texto, codigo="0"):
        log = self.tmp / "fundo.log"
        log.write_text(texto)
        folha.prova_do_verde(self.raiz, SPEC, SLUG, codigo, log)

    def guardado(self):
        return [json.loads(l)["argv"] for l in self.arquivo.read_text().splitlines()]

    def test_guarda_so_o_que_passou_na_volta_verde(self):
        self.fecha(linha(1, ["npx", "vitest", "run", "tests/unit/vermelha.spec.ts"]) + linha(2, A) + linha(2, T)
                   + "RODOU 2 {quebrada\n    RODOU 2 {\"argv\": [\"npm\"]}\n\nGREEN at iteration 2.\n")
        self.assertEqual(self.guardado(), [A, T])

    def test_novo_verde_sem_linhas_regrava_vazio(self):
        self.fecha(linha(1, A) + "GREEN at iteration 1.\n")
        self.assertEqual(self.guardado(), [A])
        self.fecha("GREEN at iteration 1.\n")
        self.assertEqual(self.guardado(), [])

    def test_fim_sem_verde_nao_grava(self):
        self.fecha(linha(1, A) + "GREEN at iteration 1.\n")
        self.fecha(linha(1, T) + "GREEN at iteration 1.\n", codigo="1")
        self.fecha(linha(1, T))
        self.assertEqual(self.guardado(), [A])


if __name__ == "__main__":
    unittest.main()
