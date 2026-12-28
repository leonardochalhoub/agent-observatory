"""Lição do especialista e outros fatos: `fatos()` e `padroes` não chamam de ilegível o que é de outro tipo. Dados inventados.

Hermético: a pasta de dados e a lista de factories são de cada teste; nada grava na pasta real.
"""
import contextlib
import io
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

RAIZ = Path(__file__).resolve().parent.parent
SCRIPT = RAIZ / "bin/desempenho.py"
sys.path.insert(0, str(RAIZ / "bin"))
import desempenho  # noqa: E402

ESTIMATIVA = {"tarefa": 1, "fato": "estimativa", "projeto": "padaria", "quando": "antes", "pontos": 1,
              "previsto_min": 10, "texto": "alinhar o nome no cartão", "hora": "2026-11-01T10:00:00Z"}
LICAO = {"fato": "licao_especialista", "tarefa": "T-20261101-exemplo", "papel": "worker",
         "especialista": "especialista-padaria", "regra": "rodar só o teste da mudança", "causa": "testes",
         "hora": "2026-11-01T11:00:00Z"}
CAUSA_SEM_TAREFA = {"fato": "causa", "causa": "testes", "minutos": 5}
CAUSA_COM_TEXTO = {**CAUSA_SEM_TAREFA, "tarefa": "T-20261101-exemplo"}
FATO_SEM_NOME = {"fato": 5, "tarefa": "T-20261101-exemplo"}


class Fatos(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.raiz = Path(tmp.name).resolve()
        self.dados = self.raiz / "dados"
        self.dados.mkdir()
        self.script = self.raiz / "fabrica/bin/desempenho.py"
        self.script.parent.mkdir(parents=True)
        shutil.copy(SCRIPT, self.script)
        self.lista = self.raiz / "fabrica/factories.yaml"
        self.lista.write_text("- id: padaria\n", encoding="utf-8")
        self.amb = {k: v for k, v in os.environ.items() if k not in ("CLAUDE_CODE_SESSION_ID", "ORCA_AGENT_SESSION_ID")}
        self.amb.update(HOME=str(self.raiz), FABRICA_DESEMPENHO_DIR=str(self.dados), PYTHONDONTWRITEBYTECODE="1",
                        ORCA_CLI_COMMAND="/nao/existe")

    def grava(self, *linhas):
        (self.dados / "desempenho.jsonl").write_text("\n".join(linhas) + "\n", encoding="utf-8")

    def fatos_com_erro(self):
        """Chama fatos() dentro do processo, com a pasta e a lista inventadas; devolve (fatos, stderr)."""
        erro = io.StringIO()
        with mock.patch.object(desempenho, "LISTA", self.lista), \
                mock.patch.dict(os.environ, {"FABRICA_DESEMPENHO_DIR": str(self.dados)}), \
                contextlib.redirect_stderr(erro):
            fatos = desempenho.fatos()
        return fatos, erro.getvalue()

    def test_licao_do_especialista_nao_vira_ilegivel(self):
        self.grava(json.dumps(ESTIMATIVA), json.dumps(LICAO))
        fatos, erro = self.fatos_com_erro()
        self.assertEqual([f["fato"] for f in fatos], ["estimativa"])
        self.assertEqual(erro, "")
        r = subprocess.run([sys.executable, str(self.script), "padroes"], env=self.amb, text=True,
                           capture_output=True, timeout=10)
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertNotIn("AVISO", r.stdout + r.stderr)

    def test_linha_quebrada_e_de_tipo_do_modulo_sem_tarefa_continuam_aviso(self):
        self.grava(json.dumps(ESTIMATIVA), '{"fato": "estimativa", "tarefa": 1, "pontos"', "[1]",
                   json.dumps(CAUSA_SEM_TAREFA), json.dumps(CAUSA_COM_TEXTO), json.dumps(FATO_SEM_NOME), json.dumps(LICAO))
        fatos, erro = self.fatos_com_erro()
        self.assertEqual([f["fato"] for f in fatos], ["estimativa"])
        self.assertEqual(re.findall(r"AVISO: linha (\d+) ilegível", erro), ["2", "3", "4", "5", "6"])  # a 7, de outro módulo, não


if __name__ == "__main__":
    unittest.main()
