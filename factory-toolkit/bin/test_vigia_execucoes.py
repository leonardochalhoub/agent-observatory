#!/usr/bin/env python3
"""Vigia ligado, dois defeitos (T-20261225-vigia-execucoes): execução de teste contada por árvore e commit do
passo real; ordem já respondida não vira de novo aviso de "sem resposta". Hermético como o test_vigia.py."""
import json, os, signal, subprocess, sys, time, unittest
from datetime import timedelta
from pathlib import Path

import test_vigia as base


class Passo(base.Caso):
    def tarefa(self, n):
        self.estimativa(n, base.ha(minutes=20))
        self.item(n)
        self.folha(inicio=base.ha(minutes=5))
        self.conversa(base.ha(seconds=10))
        self.commit(base.ha(minutes=5))

    def grava(self, pid, slug="passo"):
        """O registro como o laço grava: `pasta` é <git comum>/folha/<slug>, que não é um repositório."""
        self.agora.mkdir(parents=True, exist_ok=True)
        (self.agora / f"{pid}.json").write_text(json.dumps({
            "pid": pid, "nasceu": base.nascimento(pid), "etapa": "testando", "desde": base.iso(base.AGORA),
            "folha": slug, "titulo": "Passo de teste", "projeto": "loja-aurora",
            "pasta": str(self.repo / ".git" / "folha" / slug), "supervisor": "S", "worker": "Caio",
            "especialista": "agentspec:python:python-developer"}))

    def arvore(self, filhos=2):
        """Uma execução de telas: um processo com os trabalhadores dele."""
        p = subprocess.Popen(["sh", "-c", "sleep 60 & " * filhos + "wait"], start_new_session=True)
        self.addCleanup(p.wait)
        self.addCleanup(os.killpg, p.pid, signal.SIGKILL)
        arq = Path(f"/proc/{p.pid}/task/{p.pid}/children")
        for _ in range(100):
            pids = [int(x) for x in arq.read_text().split()]
            if len(pids) == filhos:
                return p.pid, pids
            time.sleep(0.05)
        self.fail("os filhos não nasceram")

    def some(self, *pids):
        for pid in pids:
            os.kill(pid, signal.SIGKILL)
            (self.agora / f"{pid}.json").unlink()

    def commit_do_passo(self):
        """Commit no branch do laço (task/<slug>), sem mover o HEAD da raiz."""
        env = {**os.environ, "GIT_AUTHOR_NAME": "t", "GIT_AUTHOR_EMAIL": "t@t", "GIT_COMMITTER_NAME": "t",
               "GIT_COMMITTER_EMAIL": "t@t"}
        def git(*args):
            return subprocess.run(["git", *args], cwd=self.repo, check=True, capture_output=True, text=True,
                                  env=env).stdout.strip()
        ref = subprocess.run(["git", "rev-parse", "--verify", "-q", "refs/heads/task/passo"], cwd=self.repo,
                             capture_output=True, text=True).stdout.strip() or git("rev-parse", "HEAD")
        git("update-ref", "refs/heads/task/passo", git("commit-tree", "HEAD^{tree}", "-p", ref, "-m", "do laço"))

    def test_uma_execucao_com_trabalhadores_conta_uma_vez(self):
        self.tarefa(61)
        pai, filhos = self.arvore()
        for pid in (pai, *filhos):
            self.grava(pid)
        self.assertEqual(self.sinais(), {})

    def test_trabalhador_que_aparece_depois_nao_vira_execucao(self):
        self.tarefa(62)
        pai, filhos = self.arvore()
        self.grava(pai)
        self.assertEqual(self.sinais(), {})
        for pid in filhos:
            self.grava(pid)
        self.assertEqual(self.sinais(), {})

    def test_tres_execucoes_sem_commit_disparam(self):
        self.tarefa(63)
        for _ in range(3):
            self.grava(self.arvore(1)[0])
        self.assertEqual(self.sinais(), {63: ["teste-repetido"]})

    def test_commit_no_branch_do_passo_recomeca_a_contagem(self):
        self.tarefa(64)
        self.commit_do_passo()
        a, b = self.vivo(), self.vivo()
        self.grava(a)
        self.grava(b)
        self.assertEqual(self.sinais(), {})
        self.commit_do_passo()
        self.some(a, b)
        self.grava(self.vivo())
        self.assertEqual(self.sinais(), {})

    def test_commit_na_raiz_recomeca_sem_o_branch_do_passo(self):
        self.tarefa(65)
        a, b = self.vivo(), self.vivo()
        self.grava(a)
        self.grava(b)
        self.assertEqual(self.sinais(), {})
        self.commit(base.ha(seconds=20))
        self.some(a, b)
        self.grava(self.vivo())
        self.assertEqual(self.sinais(), {})


class Aviso(base.Caso):
    def ordens(self, *args):
        r = subprocess.run([sys.executable, str(base.ORDENS), *args], env=self.ambiente(), capture_output=True,
                           text=True, timeout=60)
        self.assertEqual(r.returncode, 0, r.stderr)

    def manda(self, motivo="teste repetido", tarefa="12"):
        self.ordens("manda", "--sessao", "S", "--tarefa", tarefa, "--motivo", motivo, "--texto", "Confira.",
                    "--dona", "bot:abc")

    def responde(self):
        (self.vigia / "ordens" / "S.lida").write_text(f"{base.iso(base.AGORA)}\nfeito\n")

    def cobra(self):
        """Três minutos depois: o que o precheck e o `cobra` da automação veem."""
        self.ordens("cobra", "--agora", base.iso(base.AGORA + timedelta(minutes=3)))
        return len(self.log.read_text().splitlines()) if self.log.exists() else 0

    def test_ordem_que_volta_depois_de_respondida_nao_avisa(self):
        self.manda()
        self.responde()
        self.manda()
        self.assertEqual(self.cobra(), 0)
        self.assertTrue((self.vigia / "ordens" / "S.avisada").exists())  # é o que o precheck da automação olha
        self.assertIsNotNone(self.ordem())
        self.assertFalse((self.vigia / "ordens" / "S.lida").exists())  # a SUPERVISORA ainda recebe a ordem

    def test_varios_motivos_ja_respondidos_nao_avisam_nas_voltas_seguintes(self):
        self.manda("tempo")
        self.manda("teste repetido")
        for _ in range(2):
            self.responde()
            self.manda("tempo")
            self.manda("teste repetido")
            self.assertEqual(self.cobra(), 0)

    def test_motivo_novo_depois_da_resposta_avisa_uma_vez(self):
        self.manda()
        self.responde()
        self.manda()
        self.manda("mesma falha")
        self.assertEqual(self.cobra(), 1)
        self.assertEqual(self.cobra(), 1)

    def test_ordem_de_outra_tarefa_avisa(self):
        self.manda()
        self.responde()
        self.manda(tarefa="13")
        self.assertEqual(self.cobra(), 1)


if __name__ == "__main__":
    unittest.main()
