#!/usr/bin/env python3
"""Vigia, travada (T-20261225-vigia-travada): mesma falha no formato `[fail] eval_N`, ciclo no previsto e no dobro,
etapa cobrada de novo no dobro do s cobrado ou na p99 do tipo, e a sugestão de lição que o SUPERVISOR decide (B-1 a B-5).

Usa a fixture do test_vigia (repositório git, orca falso, relógio do teste). Sem modelo: FABRICA_VIGIA_SEM_MODELO=1."""
import json, os, subprocess, sys, unittest
from pathlib import Path
from unittest import mock

import ordens
import vigia
from test_vigia import Caso, ha, iso

FOLHA = Path(vigia.__file__).resolve().parent / "folha.py"


class Travada(Caso):
    # --- fixtures ----------------------------------------------------------------------------------------------
    def grava_folha(self, slug="passo", inicio=None, estimate_min=60, espera_vaga_s=None):
        """.git/folha/<slug>.json como `folha.py iniciar` grava. `inicio` é um datetime; None deixa o campo nulo."""
        pasta = self.repo / ".git" / "folha"
        pasta.mkdir(parents=True, exist_ok=True)
        e = {"task": slug, "raiz": str(self.repo), "size": "S", "estimate_min": estimate_min,
             "inicio": iso(inicio) if inicio is not None else None, "vereditos": [],
             "supervisor": {"sessao": self.SESSAO, "especialista": "agentspec:python:python-developer"}}
        if espera_vaga_s is not None:
            e["espera_vaga_s"] = espera_vaga_s
        (pasta / f"{slug}.json").write_text(json.dumps(e))

    def em_andamento(self, n, inicio, **folha):
        """Tarefa n em andamento, com estimativa e atividade recentes: só o que a folha causa vira sinal."""
        self.estimativa(n, ha(minutes=5))
        self.item(n)
        self.grava_folha(inicio=inicio, **folha)
        self.conversa(ha(seconds=10))
        self.commit(ha(seconds=30))

    def etapa_de(self, n, minutos):
        """Tarefa n com uma etapa de escrita viva há `minutos` (registro de processo vivo), folha de 60 min."""
        self.estimativa(n, ha(minutes=minutos))
        self.item(n)
        self.grava_folha(inicio=ha(minutes=30))
        self.etapa_vencida(minutos=minutos)
        self.conversa(ha(seconds=10))
        self.commit(ha(seconds=30))

    def historico_de_etapas(self, segundos):
        """etapas.jsonl ao lado da pasta de agora: as etapas de escrita que dão a distribuição do tipo (B-3)."""
        with (self.t / "etapas.jsonl").open("a") as f:
            for s in segundos:
                f.write(json.dumps({"tipo": "escrevendo", "s": s}) + "\n")

    def ordem_texto(self):
        return self.ordem() or ""

    def memoria(self):
        return json.loads((self.vigia / "memoria.json").read_text())

    def ajusta_cobrado(self, n, valor):
        """Simula o tempo passado: baixa o s cobrado de cada etapa da tarefa n na memória (o `desde` não muda)."""
        m = self.memoria()
        for chave in m["fatos"][str(n)]["etapas_s"]:
            m["fatos"][str(n)]["etapas_s"][chave] = valor
        (self.vigia / "memoria.json").write_text(json.dumps(m))

    def casos(self, n):
        """Casos de etapa cobrada da tarefa n (casos.jsonl, só cresce)."""
        arq = self.vigia / "casos.jsonl"
        if not arq.exists():
            return []
        linhas = [json.loads(l) for l in arq.read_text().splitlines() if l.strip()]
        return [l for l in linhas if l.get("tarefa") == n]

    def em_ordens(self):
        """Ordens e histórico no Vigia do teste, em processo próprio (ordens.py lê o ambiente a cada chamada)."""
        return mock.patch.dict(os.environ, {"FABRICA_VIGIA_DIR": str(self.vigia), "HOME": str(self.home)})

    def historico(self):
        return [json.loads(l) for l in (self.vigia / "historico.jsonl").read_text().splitlines() if l.strip()]

    # --- B-1: mesma-falha lê o formato [fail] eval_N ---------------------------------------------------------
    def test_b1_mesma_falha_com_duracoes_diferentes(self):
        self.em_andamento(51, ha(minutes=5))
        self.rodada("loop-passo-a", ["[fail] eval_2 (98s)"], quando=ha(minutes=5))
        self.rodada("loop-passo-b", ["[fail] eval_2 (253s)"], quando=ha(minutes=4))
        self.assertEqual(self.sinais(), {51: ["mesma-falha"]})
        self.ciclos()
        self.assertIn(f"motivo: {vigia.MOTIVO['mesma-falha']}", self.ordem_texto())
        self.assertIn(vigia.MESMA_FALHA_TEXTO, self.ordem_texto())

    def test_b1_evals_diferentes_nao_saem(self):
        self.em_andamento(52, ha(minutes=5))
        self.rodada("loop-passo-a", ["[fail] eval_1 (98s)"], quando=ha(minutes=5))
        self.rodada("loop-passo-b", ["[fail] eval_2 (253s)"], quando=ha(minutes=4))
        self.assertEqual(self.sinais(), {})

    def test_b1_rc_zero_nao_e_mesma_falha(self):
        self.em_andamento(53, ha(minutes=5))
        self.rodada("loop-passo-a", ["[fail] eval_2 (98s)"], rc=0, quando=ha(minutes=5))
        self.rodada("loop-passo-b", ["[fail] eval_2 (253s)"], rc=0, quando=ha(minutes=4))
        self.assertEqual(self.sinais(), {})

    def test_b1_familia_junta_as_rodadas_das_folhas(self):
        self.em_andamento(54, ha(minutes=5))
        self.grava_folha(slug="passo-d", inicio=ha(minutes=5))  # família `passo`: as rodadas das duas folhas somam
        self.rodada("loop-passo-a", ["[fail] eval_2 (98s)"], quando=ha(minutes=5))
        self.rodada("loop-passo-d-b", ["[fail] eval_2 (253s)"], quando=ha(minutes=4))
        self.assertEqual(self.sinais(), {54: ["mesma-falha"]})

    # --- B-2: o ciclo passou do previsto (1x) e do dobro (2x), sem modelo e com fechamento ------------------
    def test_b2_ciclo_de_nivel_1_e_2_sai_uma_vez_cada(self):
        inicio = ha(minutes=70)  # 70 min numa folha prevista em 60: nível 1
        self.em_andamento(61, inicio)
        self.assertEqual(self.sinais(), {61: ["ciclo"]})
        self.ciclos()
        self.assertIn(f"motivo: {vigia.MOTIVO['ciclo']}", self.ordem_texto())
        self.assertIn("há commit ou veredito?", self.ordem_texto())
        self.grava_folha(inicio=inicio, estimate_min=30)  # os mesmos 70 min são o dobro de 30: nível 2
        self.ciclos()
        self.assertIn("estacione a folha", self.ordem_texto())
        self.ciclos()  # cada nível sai uma vez por folha
        self.assertEqual(self.ordem_texto().count("há commit ou veredito?"), 1)
        self.assertEqual(self.ordem_texto().count("estacione a folha"), 1)

    def test_b2_ciclo_sai_durante_entrega_sem_depender_de_nada(self):
        self.em_andamento(62, ha(minutes=70))
        self.registro_agora(self.vivo(), etapa="entregando", desde=ha(minutes=1))  # fechamento: nenhum outro sinal sai
        self.ciclos()
        self.assertIn(f"motivo: {vigia.MOTIVO['ciclo']}", self.ordem_texto())

    def test_b2_sem_inicio_ou_estimativa_valida_nao_cobra(self):
        inicio = ha(minutes=70)
        self.em_andamento(63, inicio, estimate_min=0)
        self.assertEqual(self.sinais(), {})
        self.grava_folha(inicio=inicio, estimate_min="x")
        self.assertEqual(self.sinais(), {})
        self.grava_folha(inicio=None)
        self.assertEqual(self.sinais(), {})

    def test_b2_espera_de_vaga_desconta_do_ciclo(self):
        self.em_andamento(64, ha(minutes=70), espera_vaga_s=40 * 60)  # 70 - 40 = 30 min: abaixo de 60
        self.assertEqual(self.sinais(), {})

    def test_b2_pausa_do_orca_desconta_do_ciclo(self):
        self.estimativa(65, ha(minutes=5))
        self.item(65, eventos=[(ha(minutes=69), "waiting")])  # pausado há 69 min de 70
        self.grava_folha(inicio=ha(minutes=70))
        self.conversa(ha(seconds=10))
        self.commit(ha(seconds=30))
        self.assertEqual(self.sinais(), {})

    # --- B-3: etapa viva cobrada de novo no dobro do s cobrado, ou na p99 do tipo ----------------------------
    def test_b3_etapa_volta_no_dobro_do_s_cobrado(self):
        self.etapa_de(71, 90)
        self.ciclos()
        self.assertEqual(len(self.casos(71)), 1)
        self.ajusta_cobrado(71, 4000)  # 2 x 4000 s > os 5400 s de agora: não volta
        self.ciclos()
        self.assertEqual(len(self.casos(71)), 1)
        self.ajusta_cobrado(71, 10)  # 2 x 10 s < os 5400 s de agora: volta
        self.ciclos()
        self.assertEqual(len(self.casos(71)), 2)
        self.ciclos()  # a volta é contada a partir da última cobrança: não volta de novo
        self.assertEqual(len(self.casos(71)), 2)

    def test_b3_etapa_volta_na_p99_do_tipo(self):
        self.historico_de_etapas([600] * 9 + [7000])  # 10 casos: p99 do tipo ≈ 6424 s, mediana 600 s
        self.etapa_de(72, 110)  # 6600 s de agora: vencida (1,25 x 600 s)
        self.ciclos()
        self.assertEqual(len(self.casos(72)), 1)
        self.ajusta_cobrado(72, 6500)  # p99 (6424) não passa de 6500: não volta
        self.ciclos()
        self.assertEqual(len(self.casos(72)), 1)
        self.ajusta_cobrado(72, 5000)  # p99 passa de 5000 e a etapa já tem 6600 s: volta
        self.ciclos()
        self.assertEqual(len(self.casos(72)), 2)

    # --- B-4: sugestão de lição, uma vez por caso (tarefa + lição + família) ----------------------------------
    def test_b4_sugestao_da_094_sai_uma_vez_por_caso(self):
        self.em_andamento(81, ha(minutes=5))
        self.rodada("loop-passo-a", ["[fail] eval_2 (98s)"], quando=ha(minutes=5))
        self.rodada("loop-passo-b", ["[fail] eval_2 (253s)"], quando=ha(minutes=4))
        self.ciclos()
        primeira = self.ordem_texto()
        self.assertIn("sugestao: 094", primeira)
        self.assertIn("Sugestão (lição 094): leia a primeira falha", primeira)
        self.assertIn("Quem decide é o SUPERVISOR.", primeira)
        # respondida; a mesma falha volta em outra rodada: sai de novo, sem a sugestão deste caso
        (self.vigia / "ordens" / "S.lida").write_text(f"{iso(ha(minutes=3))}\nfiz o commit\n")
        self.rodada("loop-passo-c", ["[fail] eval_2 (99s)"], quando=ha(minutes=1))
        self.ciclos()
        segunda = self.ordem_texto()
        self.assertIn(vigia.MESMA_FALHA_TEXTO, segunda)
        self.assertNotIn("Sugestão (lição 094)", segunda)

    def test_b4_sem_arquivo_da_licao_nada_de_sugestao(self):
        with mock.patch.object(vigia, "LICOES", self.t / "sem-licoes"):
            self.assertIsNone(vigia.sugestao("094", "passo", {}))
        self.assertIsNotNone(vigia.sugestao("094", "passo", {}))  # com o arquivo, a sugestão sai

    def test_b4_so_o_caso_novo_sugere(self):
        self.assertIsNone(vigia.sugestao(None, "passo", {}))  # sinal sem lição
        self.assertIsNone(vigia.sugestao("094", "passo", {"sugestoes": {"094|passo": True}}))  # caso já sugerido
        self.assertIsNotNone(vigia.sugestao("094", "outra", {"sugestoes": {"094|passo": True}}))  # outra família

    def test_b4_etapa_de_tela_com_suite_sugere_092(self):
        t, v = {"comando": None, "folhas": []}, {"tipo": "rodada-testes-tela", "folha": "passo"}
        with mock.patch.object(vigia, "testes_da_etapa", return_value=(40, 8, "suite")):
            self.assertEqual(vigia.sugestao_da_etapa(t, [v], {})[0], "092")
            self.assertIsNone(vigia.sugestao_da_etapa(t, [dict(v, tipo="rodada-testes-unidade")], {}))
        with mock.patch.object(vigia, "testes_da_etapa", return_value=(40, 8, "filtro")):
            self.assertIsNone(vigia.sugestao_da_etapa(t, [v], {}))  # roda parte: não é suíte inteira

    # --- B-5: o SUPERVISOR diz se seguiu a sugestão, e o histórico grava ------------------------------------
    def test_b5_com_sugestao_so_responde_com_seguiu(self):
        with self.em_ordens():
            ordens.manda("S", "83", vigia.MOTIVO["mesma-falha"], "texto", "bot:abc", sugestao="094")
            with self.assertRaises(ordens.Recusa):
                ordens.responde("S", "fiz o commit", "ajudou")
            self.assertFalse((self.vigia / "historico.jsonl").exists())  # recusa: nada gravado
            self.assertFalse((self.vigia / "ordens" / "S.lida").exists())
            ordens.responde("S", "fiz o commit", "ajudou", seguiu="sim")
            linha = self.historico()[-1]
        self.assertEqual(linha["sugestoes"], [{"licao": "094", "seguiu": "sim", "mudou": "fiz o commit"}])

    def test_b5_sem_sugestao_responde_como_hoje(self):
        with self.em_ordens():
            ordens.manda("S", "84", vigia.MOTIVO["parado"], "texto", "bot:abc")
            ordens.responde("S", "fiz o commit", "nada")
            linha = self.historico()[-1]
        self.assertNotIn("sugestoes", linha)

    def test_b5_folha_ordem_pede_seguiu_quando_ha_sugestao(self):
        with self.em_ordens():
            ordens.manda("S", "85", vigia.MOTIVO["mesma-falha"], "texto", "bot:abc", sugestao="094")
        env = self.ambiente() | {"CLAUDE_CODE_SESSION_ID": "S"}
        sem = subprocess.run([sys.executable, str(FOLHA), "ordem", "--efeito", "ajudou", "fiz"], env=env,
                             cwd=str(self.repo), capture_output=True, text=True, timeout=60)
        self.assertEqual(sem.returncode, 2, sem.stderr)
        self.assertFalse((self.vigia / "historico.jsonl").exists())
        com = subprocess.run([sys.executable, str(FOLHA), "ordem", "--efeito", "ajudou", "--seguiu", "nao", "fiz"],
                             env=env, cwd=str(self.repo), capture_output=True, text=True, timeout=60)
        self.assertEqual(com.returncode, 0, com.stderr)
        self.assertEqual(self.historico()[-1]["sugestoes"][0]["seguiu"], "nao")


if __name__ == "__main__":
    unittest.main()
