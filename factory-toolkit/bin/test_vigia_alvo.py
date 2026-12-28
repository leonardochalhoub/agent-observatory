#!/usr/bin/env python3
"""Vigia, parte 4 (T-20261224-vigia-alvo): a ordem vai a quem cuida da tarefa agora, e fila não conta (R-9, R-10).

Hermético: reaproveita as fixtures de test_vigia (Caso: repositório, Orca falso, desempenho, registros). A fila é real,
mas só com processos que este arquivo cria: `flock` esperando uma trava que outro processo segura, e um `vaga.py`
falso que dorme (python, sem filho). Cada caso tem a sua sessão (CLAUDE_CODE_SESSION_ID) e mata só o grupo que criou.
Nenhum modelo: a ordem sai com texto fixo (FABRICA_VIGIA_SEM_MODELO=1, herdado do Caso). Sem Orca real."""
import json, os, signal, subprocess, sys, time, unittest, uuid
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import test_vigia as tv  # noqa: E402  (fixtures e Caso; ha() lê tv.AGORA, trocado no setUp do Caso)


def filhos(pid):
    """Pids cujo pai é `pid`, lidos de /proc (ppid é o campo depois do ')' que fecha o nome)."""
    achados = []
    for stat in Path("/proc").glob("[0-9]*/stat"):
        try:
            ppid = int(stat.read_text().rsplit(")", 1)[1].split()[1])
        except (OSError, ValueError, IndexError):  # processo sumiu no meio da leitura: não é filho de ninguém aqui
            continue
        if ppid == pid:
            achados.append(int(stat.parent.name))
    return achados


class Alvo(tv.Caso):
    def setUp(self):
        super().setUp()
        self.sessao = f"sessao-{uuid.uuid4().hex[:12]}"  # única deste caso: a ordem sai com este nome
        self.lock = self.t / "trava"

    def processo(self, cmd, sessao=None):
        """Processo em grupo próprio. CLAUDE_CODE_SESSION_ID só entra se `sessao` for dada; morre no fim do caso."""
        env = {k: v for k, v in os.environ.items() if not k.startswith("CLAUDE_CODE_")}
        if sessao is not None:
            env["CLAUDE_CODE_SESSION_ID"] = sessao
        p = subprocess.Popen(cmd, env=env, start_new_session=True, stdin=subprocess.DEVNULL,
                             stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        self.addCleanup(self.mata_grupo, p)
        return p

    @staticmethod
    def mata_grupo(p):
        try:
            os.killpg(p.pid, signal.SIGKILL)  # o grupo é o que este caso criou (start_new_session)
        except OSError:
            pass
        p.wait(timeout=10)

    def assume(self, n, quando, sessao):
        """desempenho.jsonl: o fato que a substituta grava ao assumir (sem previsto_min, como desempenho.py)."""
        linha = {"fato": "assume", "projeto": "loja-aurora", "tarefa": n, "hora": tv.iso(quando), "sessao": sessao}
        with (self.desemp / "desempenho.jsonl").open("a") as f:
            f.write(json.dumps(linha) + "\n")

    def estima(self, n):
        """Tarefa em andamento há 10 min, com a sessão deste caso como dona e previsto de 60 min."""
        self.estimativa(n, tv.ha(minutes=10), previsto=60, sessao=self.sessao)
        self.item(n)

    def entrada(self, n):
        """A linha de `mede` da tarefa n: tem de existir uma vez só, com a sessão de quem cuida dela."""
        achadas = [d for d in self.mede() if d["tarefa"] == n]
        self.assertEqual(len(achadas), 1, f"a tarefa {n} tem de aparecer uma vez, com quem cuida dela agora")
        return achadas[0]


class Alvo_R9(Alvo):
    def test_ordem_vai_a_quem_assumiu_por_ultimo(self):  # R-9, A-9: a anterior não recebe nada
        anterior = f"sessao-anterior-{uuid.uuid4().hex[:8]}"
        self.estimativa(71, tv.ha(minutes=90), previsto=60, sessao=anterior)
        self.assume(71, tv.ha(minutes=5), self.sessao)
        self.item(71)
        self.conversa(tv.ha(seconds=10), sessao=self.sessao)
        e = self.entrada(71)
        self.assertEqual(e["sessao"], self.sessao, "quem assumiu por último recebe a ordem")
        self.assertLess(e["gasto_s"], 10 * 60, "o tempo conta desde que a substituta assumiu: 5 min de 60")

    def test_previsto_de_outro_dia_e_tempo_desde_a_substituta(self):  # R-9, D6, anexo D
        anterior = f"sessao-anterior-{uuid.uuid4().hex[:8]}"
        self.estimativa(72, tv.ha(days=3), previsto=60, sessao=anterior)
        self.assume(72, tv.ha(minutes=100), self.sessao)
        self.item(72)
        self.etapa_vencida(self.sessao)  # tarefa 314: o sinal `tempo` é o de uma etapa passada
        self.conversa(tv.ha(seconds=10), sessao=self.sessao)
        e = self.entrada(72)
        self.assertEqual(e["sessao"], self.sessao)
        self.assertEqual(e["previsto_s"], 3600, "o previsto é o da última estimativa da tarefa, de qualquer dia")
        self.assertIn("tempo", e["sinais"], "a etapa passou do previsto na sessão da substituta")

    def test_sem_previsto_so_o_tempo_fica_de_fora(self):  # anexo D
        self.assume(73, tv.ha(minutes=100), self.sessao)
        self.item(73)
        self.conversa(tv.ha(seconds=10), sessao=self.sessao)
        e = self.entrada(73)
        self.assertEqual(e["sessao"], self.sessao)
        self.assertIsNone(e["previsto_s"])
        self.assertNotIn("tempo", e["sinais"])

    def test_sem_previsto_a_ordem_sai_sem_quebrar(self):  # anexo D: pedido_do e manda com previsto_s None
        self.liga(True)
        self.assume(74, tv.ha(minutes=100), self.sessao)
        self.item(74)
        self.conversa(tv.ha(minutes=10), sessao=self.sessao)  # 10 min sem nada novo: parado
        p = self.sobe()
        ok = self.espera(lambda: self.ordem(self.sessao) is not None, 20)
        self.assertIsNone(p.poll(), "o serviço caiu")
        self.assertTrue(ok, "a ordem da substituta não saiu")


class Alvo_R10(Alvo):
    def test_flock_na_fila_sem_filho_nao_conta_como_parado(self):  # R-10, A-10: espera na trava, sem filho
        self.estima(75)
        segura = self.processo(["flock", str(self.lock), "sleep", "60"])  # quem segura não está na fila
        self.assertTrue(self.espera(lambda: filhos(segura.pid) != [], 5), "o dono da trava não pegou a trava")
        fila = self.processo(["flock", str(self.lock), "true"], sessao=self.sessao)
        time.sleep(0.5)
        self.assertEqual(filhos(fila.pid), [], "precondição: o flock da fila ainda não pegou a trava")
        self.assertNotIn("parado", self.entrada(75)["sinais"], "esperar numa fila não é tarefa parada")

    def test_vaga_py_sem_filho_nao_conta_como_parado(self):  # R-10, anexo D: script de fila que dorme sem filho
        self.estima(76)
        vaga = self.t / "vaga.py"
        vaga.write_text("import time\ntime.sleep(60)\n")
        fila = self.processo([sys.executable, str(vaga)], sessao=self.sessao)
        time.sleep(0.5)
        self.assertEqual(filhos(fila.pid), [], "precondição: o vaga.py não tem filho")
        self.assertNotIn("parado", self.entrada(76)["sinais"], "esperar numa fila não é tarefa parada")

    def test_flock_que_ja_pegou_a_trava_conta_como_parado(self):  # controle: com filho não é fila
        self.estima(77)
        pegou = self.processo(["flock", str(self.lock), "sleep", "60"], sessao=self.sessao)
        self.assertTrue(self.espera(lambda: filhos(pegou.pid) != [], 5), "o flock não pegou a trava")
        self.assertNotIn("parado", self.entrada(77)["sinais"])

    def test_fila_de_outra_sessao_conta_como_parado(self):  # controle: processo de outra sessão não entra
        self.estima(78)
        segura = self.processo(["flock", str(self.lock), "sleep", "60"])
        self.assertTrue(self.espera(lambda: filhos(segura.pid) != [], 5), "o dono da trava não pegou a trava")
        self.processo(["flock", str(self.lock), "true"], sessao=f"sessao-de-outra-conversa-{uuid.uuid4().hex[:6]}")
        time.sleep(0.5)
        self.assertIn("parado", self.entrada(78)["sinais"])


if __name__ == "__main__":
    unittest.main()
