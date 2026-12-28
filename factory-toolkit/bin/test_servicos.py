#!/usr/bin/env python3
"""bin/servicos.py com um systemctl de mentira. O ambiente nasce vazio (HOME e XDG_CONFIG_HOME temporários, sem barramento):
nada aqui fala com o systemd de verdade."""
import os, subprocess, sys, tempfile, time, unittest
from pathlib import Path

BIN = Path(__file__).resolve().parent
NOMES = ("factory-vigia", "factory-para-worker")

FALSO = """#!{python}
import os, sys
from pathlib import Path
casa = Path(os.environ["FALSO_DIR"])
args = sys.argv[1:]
with open(casa / "chamadas", "a") as f:
    f.write(" ".join(args) + chr(10))
if os.environ.get("FALSO_SEM_BARRAMENTO"):
    sys.exit(1)
acao, alvo = args[1], args[-1].removesuffix(".service")
ativo, hab = casa / (alvo + ".ativo"), casa / (alvo + ".hab")
if acao == "show":
    arq = Path(os.environ.get("FALSO_LE") or os.environ["XDG_CONFIG_HOME"]) / "systemd/user" / (alvo + ".service")
    print(arq if arq.exists() else "")
elif acao == "enable":
    hab.touch()
elif acao in ("start", "restart") and not os.environ.get("FALSO_CAI"):
    ativo.touch()
elif acao == "disable":
    ativo.unlink(missing_ok=True); hab.unlink(missing_ok=True)
elif acao == "is-active":
    print("active" if ativo.exists() else "failed"); sys.exit(0 if ativo.exists() else 3)
elif acao == "is-enabled":
    print("enabled" if hab.exists() else "disabled"); sys.exit(0 if hab.exists() else 1)
"""


class Servicos(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.t = Path(tmp.name)
        for p in ("casa", "config", "bin", "vazio", "estado"):
            (self.t / p).mkdir()
        for nome, texto in (("systemctl", FALSO.format(python=sys.executable)), ("orca", "#!/bin/sh\nexit 1\n")):
            (self.t / "bin" / nome).write_text(texto)
            (self.t / "bin" / nome).chmod(0o755)
        self.unidades = self.t / "config/systemd/user"

    def roda(self, acao, path=None, **extra):
        env = {"HOME": str(self.t / "casa"), "XDG_CONFIG_HOME": str(self.t / "config"),
               "PATH": str(path or self.t / "bin"), "FALSO_DIR": str(self.t / "estado"), **extra}
        return subprocess.run([sys.executable, "-B", str(BIN / "servicos.py"), acao], env=env,
                              capture_output=True, text=True, timeout=60)

    def chamadas(self):
        arq = self.t / "estado/chamadas"
        texto = arq.read_text() if arq.exists() else ""
        arq.unlink(missing_ok=True)
        return texto

    def test_liga_duas_vezes_nao_duplica_e_usa_a_pasta_instalada(self):
        r = self.roda("liga")
        self.assertEqual(r.returncode, 0, r.stderr)
        for nome in NOMES:
            self.assertIn(f"{nome}: ligado", r.stdout)
            texto = (self.unidades / f"{nome}.service").read_text()
            self.assertIn(f"ExecStart={sys.executable} {BIN}/", texto)
            self.assertIn(str(self.t / "bin"), texto)  # PATH com o orca achado na instalação
            self.assertNotIn("{", texto)
        self.assertIn("--vigia --aplicar --intervalo 15", (self.unidades / "factory-para-worker.service").read_text())
        self.chamadas()
        self.assertEqual(self.roda("liga").returncode, 0)
        self.assertNotIn("restart", self.chamadas())
        self.assertEqual(len(list(self.unidades.iterdir())), 2)
        r = self.roda("estado")
        self.assertEqual((r.returncode, r.stdout.count(": ativo")), (0, 2), r.stdout)

    def test_unidade_diferente_ganha_copia(self):
        self.unidades.mkdir(parents=True)
        (self.unidades / "factory-vigia.service").write_text("antiga\n")
        self.roda("liga")
        copias = list(self.unidades.glob("factory-vigia.service.antes-*"))
        self.assertEqual([c.read_text() for c in copias], ["antiga\n"])

    def test_systemd_que_le_outro_arquivo_nao_e_tocado(self):
        outro = self.t / "outro/systemd/user"
        outro.mkdir(parents=True)
        for nome in NOMES:
            (outro / f"{nome}.service").write_text("de verdade\n")
        for acao in ("liga", "desliga"):
            r = self.roda(acao, FALSO_LE=str(self.t / "outro"))
            self.assertEqual(r.returncode, 0, r.stderr)
            chamadas = self.chamadas()
            for verbo in (" enable", " start", " restart", " disable", " stop"):
                self.assertNotIn(verbo, chamadas)
        self.assertEqual((outro / "factory-vigia.service").read_text(), "de verdade\n")

    def test_sem_systemd_avisa_e_mostra_o_comando(self):
        for extra in ({"path": self.t / "vazio"}, {"FALSO_SEM_BARRAMENTO": "1"}):
            r = self.roda("liga", **extra)
            self.assertEqual(r.returncode, 0, r.stderr)
            self.assertIn("NÃO ficaram ligados", r.stdout)
            self.assertIn(f"{BIN}/vigia.py roda", r.stdout)
            self.assertIn(f"{BIN}/para_worker_irregular.py --vigia", r.stdout)
            self.assertNotIn(": ligado", r.stdout)
            self.assertFalse(self.unidades.exists())
            self.assertEqual(self.roda("estado", **extra).returncode, 3)

    def test_servico_que_cai_nao_e_dado_por_ligado(self):
        r = self.roda("liga", FALSO_CAI="1")
        self.assertIn("NÃO ficou ligado", r.stdout)
        self.assertNotIn(": ligado", r.stdout)
        self.assertEqual(self.roda("estado", FALSO_CAI="1").returncode, 1)

    def test_desliga_para_e_apaga_os_dois(self):
        self.roda("liga")
        self.chamadas()
        r = self.roda("desliga")
        self.assertEqual(r.returncode, 0, r.stdout)
        chamadas = self.chamadas()
        for nome in NOMES:
            self.assertIn(f"disable --now {nome}", chamadas)
        self.assertEqual(list(self.unidades.iterdir()), [])

    def test_trava_em_maquina_nova_continua_de_pe(self):
        """Sem registro de nascimentos e, depois, com um SUPERVISOR e o Orca recusando: o laço não morre."""
        registro = self.t / "nascimentos.jsonl"
        env = {"HOME": str(self.t / "casa"), "PATH": str(self.t / "bin"), "CVG_NASCIMENTOS": str(registro)}
        for conteudo in (None, '{"papel": "supervisor", "hora": "2026-01-01T00:00:00Z", "sessao": "s"}\n'):
            if conteudo:
                registro.write_text(conteudo)
            p = subprocess.Popen([sys.executable, "-B", str(BIN / "para_worker_irregular.py"), "--vigia", "--aplicar",
                                  "--intervalo", "1"], env=env, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE, text=True)
            time.sleep(2.5)
            vivo = p.poll() is None
            p.kill()
            erro = p.communicate()[1]
            self.assertTrue(vivo, erro)
            self.assertNotIn("Traceback", erro)


if __name__ == "__main__":
    unittest.main()
