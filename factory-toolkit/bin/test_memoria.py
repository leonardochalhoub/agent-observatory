#!/usr/bin/env python3
"""Toda rodada pesada da Factory entra num grupo com teto de memória: no pior caso cai uma suíte, não a máquina."""
import re, sys, time, unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import test_folha  # noqa: E402 (o módulo, não as classes: importadas, os testes delas rodariam aqui de novo)


class Memoria(test_folha.Base):
    def setUp(self):
        super().setUp()
        for var in ("VITEST_MAX_FORKS", "VITEST_MAX_THREADS", "VITEST_MAX_WORKERS"):
            self.env.pop(var, None)
        self.eventos = Path(self.t.name, "grupo/memory.events")
        self.eventos.parent.mkdir()
        self.eventos.write_text("low 0\nhigh 0\nmax 9\noom 4\noom_kill 2\noom_group_kill 0\n")
        # os falsos anotam o que receberam; como o de verdade com --scope, o systemd-run vira o próprio comando
        self.falso("systemctl", 'echo "systemctl $*" >> $CHAMADAS\n'
                   f'case "$*" in *ControlGroup*) echo "/../../..{self.eventos.parent}";; esac\n')
        self.falso("systemd-run", 'echo "systemd-run $*" >> $CHAMADAS\n'
                   'while [ "${1#--}" != "$1" ]; do shift; done\nGRUPO=dentro exec "$@"\n')

    def fundo(self, casca, nome="x"):
        r = self.run_folha("fundo", nome, "--espera", "20", "--", "sh", "-c", casca)
        self.assertIn("FUNDO=FIM", r.stdout, r.stderr)
        return r

    def chamadas(self):
        return Path(self.t.name, "chamadas").read_text().splitlines()

    def test_o_comando_roda_dentro_do_grupo_e_a_saida_e_a_dele(self):
        r = self.fundo('echo "estou $GRUPO"; pwd; exit 3')
        self.assertEqual(r.returncode, 3, r.stdout)
        self.assertIn("estou dentro\n" + str(self.d.resolve()), r.stdout)
        rodada = [c for c in self.chamadas() if c.startswith("systemd-run")][-1]
        for parte in ("--user", "--scope", "--slice=factory.slice"):
            self.assertIn(parte, rodada.split())

    def test_o_teto_e_do_grupo_e_e_firme(self):
        self.fundo("true")
        teto, = [c for c in self.chamadas() if "set-property" in c]
        self.assertEqual(teto, "systemctl --user set-property --runtime factory.slice MemoryMax=8704M MemorySwapMax=2G")
        # 8,5 GB (8704M): o valor que o mantenedor pôs no grupo; o código não pode desfazê-lo
        # MemoryHigh não derruba o guloso: trava o grupo inteiro
        self.assertNotIn("MemoryHigh", "\n".join(self.chamadas()))

    def test_sem_o_systemd_do_usuario_roda_como_antes(self):
        self.falso("systemd-run", "exit 1\n")
        r = self.fundo('echo "estou ${GRUPO:-fora}"; exit 3', "a")
        self.assertEqual((r.returncode, "estou fora" in r.stdout), (3, True), r.stdout)
        self.falso("systemd-run", 'while [ "${1#--}" != "$1" ]; do shift; done\nexec "$@"\n')
        self.falso("systemctl", "exit 1\n")  # sem teto o grupo não protege nada: fora dele
        self.assertEqual(self.fundo("exit 3", "b").returncode, 3)

    def test_o_vitest_sobe_no_maximo_tres_processos(self):
        mostra = 'echo "limites $VITEST_MAX_FORKS $VITEST_MAX_THREADS $VITEST_MAX_WORKERS"'
        self.assertIn("limites 3 3 3\n", self.fundo(mostra, "a").stdout)
        self.env["VITEST_MAX_WORKERS"] = "1"  # quem já escolheu fica com o seu
        self.assertIn("limites 3 3 1\n", self.fundo(mostra, "b").stdout)

    def test_vermelho_por_falta_de_memoria_e_dito(self):
        sobe = f"sed -i 's/^oom_kill 2/oom_kill 3/' {self.eventos}"
        r = self.fundo(f"{sobe}; exit 137", "a")
        self.assertEqual(r.returncode, 137, r.stdout)
        aviso, = re.findall(r"^AVISO: .*$", r.stdout, re.M)
        for parte in ("faltou memória", "--de-novo"):
            self.assertIn(parte, aviso)

    def test_quem_espera_em_outra_chamada_tambem_recebe_o_aviso(self):
        cmd = ("fundo", "x", "--espera", "1", "--", "sh", "-c",
               f"sleep 2; sed -i 's/^oom_kill 2/oom_kill 3/' {self.eventos}; exit 137")
        self.assertEqual(self.run_folha(*cmd).returncode, 75)
        time.sleep(1.5)
        r = self.run_folha(*cmd)
        self.assertEqual((r.returncode, "faltou memória" in r.stdout), (137, True), r.stdout + r.stderr)

    def test_rodada_aberta_pela_versao_antiga_termina_sem_erro(self):
        cmd = ("fundo", "x", "--espera", "1", "--", "sh", "-c", "sleep 2; exit 5")
        self.assertEqual(self.run_folha(*cmd).returncode, 75)
        pasta, = (self.d / ".git/folha").glob("x-*")
        for arq in pasta.iterdir():  # a antiga só deixava estes
            if arq.is_file() and arq.name not in ("log", "pid", "rc", "cmd", "head", "entregue"):
                arq.unlink()
        time.sleep(1.5)
        r = self.run_folha(*cmd)
        self.assertEqual((r.returncode, r.stderr), (5, ""), r.stdout)

    def test_vermelho_do_codigo_e_verde_nao_falam_de_memoria(self):
        self.assertNotIn("faltou memória", self.fundo("exit 1", "a").stdout)
        self.assertNotIn("faltou memória", self.fundo(f"sed -i 's/^oom_kill 2/oom_kill 3/' {self.eventos}", "b").stdout)
        self.eventos.unlink()  # sem a contagem, nada a dizer
        self.assertNotIn("faltou memória", self.fundo("exit 1", "c").stdout)


if __name__ == "__main__":
    unittest.main()
