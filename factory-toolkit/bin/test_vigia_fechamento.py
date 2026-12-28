#!/usr/bin/env python3
"""Vigia (T-20261225-vigia-fechamento): o fechamento normal de uma folha não é "teste repetido" e um laço em curso
não é "parado". Hermético como o test_vigia.py."""
import json, os, subprocess, sys, unittest

import test_vigia as base

DORME = "import time; time.sleep(60)"


class Fechamento(base.Caso):
    def tarefa(self, n):
        self.estimativa(n, base.ha(minutes=20))
        self.item(n)
        self.folha(inicio=base.ha(minutes=5))
        self.conversa(base.ha(seconds=10))
        self.commit(base.ha(minutes=5))

    def prova(self, *cmd, etapa="conferindo"):
        """Um passo como o vaga.py o roda: a linha de comando é `... --sem-vaga <marca> -- <cmd>`, com marca nova a
        cada rodada, e o registro leva o pid dele."""
        self.marca = getattr(self, "marca", 0) + 1
        p = subprocess.Popen([sys.executable, "-c", DORME, "--sem-vaga", f"marca-{self.marca}", "--", *cmd])
        self.procs.append(p)
        self.agora.mkdir(parents=True, exist_ok=True)
        (self.agora / f"{p.pid}.json").write_text(json.dumps({
            "pid": p.pid, "nasceu": base.nascimento(p.pid), "etapa": etapa, "desde": base.iso(base.AGORA),
            "folha": "T-20261224-passo", "titulo": "Passo de teste", "projeto": "loja-aurora",
            "pasta": str(self.repo), "supervisor": self.SESSAO, "worker": "Caio",
            "especialista": "agentspec:python:python-developer"}))
        return p

    def acaba(self, p):
        p.kill()
        p.wait()
        (self.agora / f"{p.pid}.json").unlink()

    def test_fechamento_normal_nao_alarma(self):
        self.tarefa(71)
        for cmd in (("python3", "folha.py", "aceite"), ("bash", "roda-testes.sh"), ("npm", "run", "conferir"),
                    ("python3", "entrega.py")):
            p = self.prova(*cmd)
            self.assertEqual(self.sinais(), {})
            self.acaba(p)

    def test_a_mesma_prova_tres_vezes_alarma(self):
        self.tarefa(72)
        for vez in range(3):
            p = self.prova("npm", "run", "conferir")
            self.assertEqual(self.sinais(), {72: ["teste-repetido"]} if vez == 2 else {})
            self.acaba(p)

    def test_tres_provas_ao_mesmo_tempo_alarmam(self):
        self.tarefa(73)
        for nome in ("um", "dois", "tres"):
            self.prova("bash", nome)
        self.assertEqual(self.sinais(), {73: ["teste-repetido"]})

    def test_laco_em_curso_nao_e_parado(self):
        self.SESSAO = f"P{os.getpid()}"  # só deste processo: a suíte roda arquivos em paralelo e o Vigia lê /proc
        self.estimativa(74, base.ha(minutes=20))
        self.item(74)
        self.folha(inicio=base.ha(minutes=10))
        self.parado_sem_atividade(base.ha(minutes=10))
        p = self.prova("cvg", "loop", etapa="escrevendo")
        arq = self.agora / f"{p.pid}.json"
        dados = json.loads(arq.read_text())
        dados["desde"] = base.iso(base.ha(minutes=10))
        arq.write_text(json.dumps(dados))
        self.assertEqual(self.sinais(), {})
        self.acaba(p)
        self.assertEqual(self.sinais(), {74: ["parado"]})


if __name__ == "__main__":
    unittest.main()
