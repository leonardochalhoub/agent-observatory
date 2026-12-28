#!/usr/bin/env python3
"""Vigia, tarefa 336 (vigia-regua): tipo de etapa com 3 respostas ou mais e nenhuma `ajudou` só é cobrado acima do p90
ou de 300 s (B-1, B-2, B-3). Os outros tipos seguem a régua de hoje.

Molde do test_vigia_etapa.py: herda Base (fixtures da etapa) e tv.Caso (pastas temporárias, `orca` falso, sem modelo).
Dados inventados. Só os casos da régua; o resto da etapa fica nos testes vizinhos."""
import json, os, sys, unittest, uuid
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import test_vigia as tv  # noqa: E402  (Caso: pastas temporárias, orca falso, ambiente)
from test_vigia_etapa import Base  # noqa: E402  (tarefa, etapa, historico, sinais: as fixtures da etapa)

TIPO = "rodada-testes-unidade"  # `testando` sem `tela` (agora.tipo_de)
# 12 etapas: mediana 600 s, p90 960 s; 1,25 x 600 = 750 s. Em 14 min (840 s) passa de 1,25 x e não do p90.
DIST_P90 = [600] * 10 + [1000] * 2
# 6 etapas (menos de 10): mediana 150 s; 1,25 x 150 = 187,5 s, e o tipo sem ajuda só passa dos 300 s.
DIST_CURTA = [150] * 6


class Regua(Base, tv.Caso):
    SESSAO = f"R{os.getpid()}"

    def respostas(self, efeitos, linha_quebrada=False):
        """casos.jsonl: um caso de TIPO por resposta, com o efeito dela (resposta_de = id do caso), como ordens.caso
        e ordens.responde gravam. `linha_quebrada`: uma linha pela metade no fim, que linhas_casos pula."""
        arq = self.vigia / "casos.jsonl"
        arq.parent.mkdir(parents=True, exist_ok=True)
        with arq.open("a") as f:
            for efeito in efeitos:
                cid = uuid.uuid4().hex[:12]
                f.write(json.dumps({"id": cid, "tipo": TIPO, "sessao": self.SESSAO}) + "\n")
                f.write(json.dumps({"resposta_de": cid, "efeito": efeito}) + "\n")
            if linha_quebrada:
                f.write('{"id": "quebrada", "tipo": \n')

    def cobrada(self, n=91):
        return "tempo" in self.sinais().get(n, [])

    def test_b1_sem_ajuda_abaixo_do_p90_nao_cobra(self):
        self.tarefa(91)
        self.historico(TIPO, DIST_P90)
        self.respostas(["nao", "nao", "nao"])
        self.etapa(14)  # 840 s: passa de 1,25 x a mediana (750 s), mas não do p90 (960 s)
        self.assertFalse(self.cobrada())

    def test_b1_sem_ajuda_acima_do_p90_cobra(self):
        self.tarefa(91)
        self.historico(TIPO, DIST_P90)
        self.respostas(["nao", "nao", "nao"])
        self.etapa(18)  # 1080 s: passa do p90 (960 s)
        self.assertTrue(self.cobrada())

    def test_b1_com_ajudou_cobra_como_hoje(self):
        self.tarefa(91)
        self.historico(TIPO, DIST_P90)
        self.respostas(["ajudou", "nao", "nao"])
        self.etapa(14)  # uma `ajudou` tira o tipo da régua dura: passa de 1,25 x, então cobra
        self.assertTrue(self.cobrada())

    def test_b3_so_duas_respostas_cobra_como_hoje(self):
        self.tarefa(91)
        self.historico(TIPO, DIST_P90)
        self.respostas(["nao", "nao"])  # 2 respostas: abaixo de SEM_AJUDA_MIN, a régua é a de hoje
        self.etapa(14)
        self.assertTrue(self.cobrada())

    def test_b2_menos_de_10_casos_nao_cobra_antes_de_300_s(self):
        self.tarefa(91)
        self.historico(TIPO, DIST_CURTA)
        self.respostas(["nao", "nao", "nao"])
        self.etapa(4)  # 240 s: passa de 1,25 x a mediana (187,5 s), mas não dos 300 s
        self.assertFalse(self.cobrada())

    def test_b2_menos_de_10_casos_cobra_depois_de_300_s(self):
        self.tarefa(91)
        self.historico(TIPO, DIST_CURTA)
        self.respostas(["nao", "nao", "nao"])
        self.etapa(6)  # 360 s: passou dos 300 s
        self.assertTrue(self.cobrada())

    def test_entrada_linha_quebrada_nao_muda_a_regua(self):
        self.tarefa(91)
        self.historico(TIPO, DIST_P90)
        self.respostas(["nao", "nao", "nao"], linha_quebrada=True)
        self.etapa(14)  # a linha quebrada é pulada: segue sem ajuda, então abaixo do p90 não cobra
        self.assertFalse(self.cobrada())

    def test_legado_sem_casos_cobra_como_hoje(self):
        self.tarefa(91)
        self.historico(TIPO, DIST_P90)  # sem casos.jsonl: nenhum tipo sem ajuda, então 1,25 x a mediana
        self.etapa(14)
        self.assertTrue(self.cobrada())


if __name__ == "__main__":
    unittest.main()
