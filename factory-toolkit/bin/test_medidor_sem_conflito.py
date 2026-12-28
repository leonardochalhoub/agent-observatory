#!/usr/bin/env python3
"""Contrato do medidor sem conflito: factory/runs.jsonl e _metrics.jsonl só ganham linhas no fim, e a junção com a main
guarda as linhas dos dois lados. Git de verdade, em repositórios descartáveis (TMPDIR), com o ambiente que
bin/entrega.py usa de verdade (entrega.ENV). Roda a partir da raiz do repositório: python3 bin/test_medidor_sem_conflito.py
"""
import json
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RAIZ / "bin"))
import entrega  # noqa: E402  o ambiente da entrega: é ele que tem de levar a junção do medidor

A = '{"t":"a"}\n'
B = '{"t":"b"}\n'
C = '{"t":"c"}\n'
D = '{"t":"d"}\n'
AMBIENTE = {
    **entrega.ENV,
    "GIT_AUTHOR_NAME": "Teste", "GIT_AUTHOR_EMAIL": "teste@exemplo.invalido",
    "GIT_COMMITTER_NAME": "Teste", "GIT_COMMITTER_EMAIL": "teste@exemplo.invalido",
}


def git(d, *args, ok=False):
    r = subprocess.run(["git", "-C", str(d), *args], capture_output=True, text=True, env=AMBIENTE)
    if r.returncode and not ok:
        raise RuntimeError(f"git {' '.join(args)}: {r.stderr.strip()}")
    return r


class Medidor(unittest.TestCase):
    def setUp(self):
        self.d = Path(tempfile.mkdtemp(prefix="medidor-sem-conflito-"))
        self.addCleanup(shutil.rmtree, self.d, True)
        git(self.d, "init", "-q", "-b", "main")
        self.grava("factory/runs.jsonl", A + B)
        self.grava("src/a.ts", "1\n")
        self.grava("cvg/tasks/_metrics.jsonl", A)
        self.commit("base")

    def grava(self, arq, texto):
        p = self.d / arq
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_bytes(texto.encode("utf-8"))

    def commit(self, msg):
        git(self.d, "add", "-A")
        git(self.d, "commit", "-qm", msg)

    def dois_lados(self, arq, nova_a, nova_b):
        """Lado A muda `arq` e a main muda do mesmo jeito; devolve o resultado do merge do lado A na main."""
        git(self.d, "checkout", "-q", "-b", "lado-a")
        self.grava(arq, nova_a)
        self.commit("lado a")
        git(self.d, "checkout", "-q", "main")
        self.grava(arq, nova_b)
        self.commit("main")
        return git(self.d, "merge", "--no-edit", "lado-a", ok=True)

    def linhas(self, arq="factory/runs.jsonl"):
        return (self.d / arq).read_text(encoding="utf-8").splitlines()

    def test_linhas_dos_dois_lados_entram_na_ordem_uma_vez(self):
        r = self.dois_lados("factory/runs.jsonl", A + B + C, A + B + D)
        self.assertEqual(r.returncode, 0, r.stderr + r.stdout)
        linhas = self.linhas()
        self.assertEqual(linhas, [A.strip(), B.strip(), C.strip(), D.strip()])
        for linha in linhas:
            json.loads(linha)

    def test_linha_igual_dos_dois_lados_entra_uma_vez(self):
        r = self.dois_lados("factory/runs.jsonl", A + B + C, A + B + C)
        self.assertEqual(r.returncode, 0, r.stderr + r.stdout)
        self.assertEqual(self.linhas(), [A.strip(), B.strip(), C.strip()])

    def test_mesma_linha_mudada_dos_dois_lados_para(self):
        # Decisão: não é "só acrescentar". union daria rc 0 com as duas versões; aqui tem de parar.
        r = self.dois_lados("factory/runs.jsonl", '{"t":"x"}\n' + B, '{"t":"y"}\n' + B)
        self.assertNotEqual(r.returncode, 0, "mesma linha mudada dos dois lados não pode juntar sozinha")

    def test_edicao_de_linha_antiga_para(self):
        # Decisão em aberto (ver contrato): uma edição de linha antiga num lado e acréscimo no outro para.
        r = self.dois_lados("factory/runs.jsonl", '{"t":"x"}\n' + B, A + B + C)
        self.assertNotEqual(r.returncode, 0, "editar linha antiga não é só acrescentar")

    def test_linha_sem_json_para(self):
        r = self.dois_lados("factory/runs.jsonl", A + B + "lixo\n", A + B + C)
        self.assertNotEqual(r.returncode, 0, "linha que não é JSON não entra no medidor")

    def test_sem_quebra_de_linha_final_nao_gruda_linhas(self):
        self.grava("factory/runs.jsonl", A + B.rstrip("\n"))
        self.commit("base sem quebra final")
        r = self.dois_lados("factory/runs.jsonl", A + B.rstrip("\n") + "\n" + C, A + B.rstrip("\n") + "\n" + D)
        if r.returncode == 0:
            for linha in self.linhas():
                json.loads(linha)

    def test_conflito_em_outro_arquivo_continua_parando(self):
        r = self.dois_lados("src/a.ts", "2\n", "3\n")
        self.assertNotEqual(r.returncode, 0, "conflito de código não pode ser juntado pelo medidor")

    def test_rebase_junta_as_linhas_dos_dois_lados(self):
        git(self.d, "checkout", "-q", "-b", "lado-a")
        self.grava("factory/runs.jsonl", A + B + C)
        self.commit("lado a")
        git(self.d, "checkout", "-q", "main")
        self.grava("factory/runs.jsonl", A + B + D)
        self.commit("main")
        git(self.d, "checkout", "-q", "lado-a")
        r = git(self.d, "rebase", "main", ok=True)
        self.assertEqual(r.returncode, 0, r.stderr + r.stdout)
        self.assertEqual(self.linhas(), [A.strip(), B.strip(), D.strip(), C.strip()])

    def test_entrega_leva_a_juncao_do_medidor(self):
        for arq in ("factory/runs.jsonl", "cvg/tasks/_metrics.jsonl"):
            r = git(self.d, "check-attr", "merge", "--", arq)
            self.assertIn("merge: medidor", r.stdout, f"{arq} sem a junção do medidor no ambiente da entrega")


if __name__ == "__main__":
    unittest.main()
