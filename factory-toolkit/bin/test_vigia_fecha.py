#!/usr/bin/env python3
"""Vigia: ordem de conversa que já terminou fecha sozinha (tarefa 314, item 3).

Hermético como o test_vigia.py: pastas temporárias, `orca` falso, sem modelo. Dados inventados."""
import json, os, subprocess, sys, unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import test_vigia as tv  # noqa: E402  (Caso: repo, orca falso, ambiente, liga, sobe; ha() lê tv.AGORA)

SESSAO = f"F{os.getpid()}"


class Fecha(tv.Caso):
    def arq(self):
        return self.vigia / "ordens" / f"{SESSAO}.md"

    def ordem(self, minutos=45):
        self.arq().parent.mkdir(parents=True, exist_ok=True)
        self.arq().write_text(f"hora: {tv.iso(tv.ha(minutes=minutos))}\ntarefa: 81\ndona: bot:abc\n"
                              "motivo: passou do previsto\n\ntexto da ordem\n")

    def transcript(self, minutos):
        arq = self.home / ".claude/projects/loja" / f"{SESSAO}.jsonl"
        arq.parent.mkdir(parents=True, exist_ok=True)
        arq.write_text(json.dumps({"type": "assistant", "message": {"role": "assistant"}}) + "\n")
        os.utime(arq, (tv.ha(minutes=minutos).timestamp(),) * 2)

    def gira(self):
        """Uma rodada inteira do laço ligado: espera a memoria.json ser regravada duas vezes."""
        self.liga(True)
        arq = self.vigia / "memoria.json"
        marca = lambda: arq.stat().st_mtime_ns if arq.exists() else None  # noqa: E731
        visto = marca()
        p = self.sobe(FABRICA_VIGIA_CICLO_S="1")
        for _ in range(2):
            self.assertTrue(self.espera(lambda: marca() != visto, 30), "o laço não rodou")
            visto = marca()
        p.terminate()
        p.wait(timeout=10)

    def historico(self):
        arq = self.vigia / "historico.jsonl"
        return [json.loads(l) for l in arq.read_text().splitlines()] if arq.exists() else []

    def test_conversa_terminada_fecha_a_ordem_e_o_placar_conta_sem_resposta(self):
        self.ordem()
        self.transcript(minutos=40)
        self.gira()
        self.assertFalse(self.arq().exists(), "a ordem de conversa terminada continua aberta")
        fechadas = list((self.vigia / "ordens" / "fechadas").glob(f"{SESSAO}-*.md"))
        self.assertEqual(len(fechadas), 1, "a ordem fechada é guardada, não apagada")
        self.assertIn("texto da ordem", fechadas[0].read_text())
        linhas = self.historico()
        self.assertEqual([(l["sessao"], l["efeito"]) for l in linhas], [(SESSAO, "fechada")])
        placar = subprocess.run([sys.executable, str(tv.ORDENS), "placar", "--json"], env=self.ambiente(),
                                capture_output=True, text=True, timeout=60)
        total = [l for l in json.loads(placar.stdout) if l["tipo"] == "total"]
        self.assertEqual([(l["ordens"], l["sem_resposta"], l["nada"]) for l in total], [(1, 1, 0)], placar.stderr)

    def test_conversa_que_escreveu_ha_pouco_fica_aberta(self):
        self.ordem()
        self.transcript(minutos=5)
        self.gira()
        self.assertTrue(self.arq().exists())

    def test_conversa_com_processo_vivo_fica_aberta(self):
        self.ordem()
        self.transcript(minutos=40)
        env = {"PATH": os.environ["PATH"], "CLAUDE_CODE_SESSION_ID": SESSAO}
        p = subprocess.Popen(["sleep", "600"], env=env, stdin=subprocess.DEVNULL, start_new_session=True)
        self.addCleanup(p.wait)
        self.addCleanup(p.kill)
        self.gira()
        self.assertTrue(self.arq().exists())

    def test_tarefa_que_passou_para_outra_conversa_fecha_a_ordem_velha(self):
        self.ordem(minutos=5)
        self.transcript(minutos=1)  # a velha ainda escreve, mas a 81 já é de outra conversa
        self.estimativa(81, tv.ha(hours=2), sessao=SESSAO)
        self.estimativa(81, tv.ha(minutes=3), sessao=f"N{os.getpid()}")
        self.item(81)
        self.gira()
        self.assertFalse(self.arq().exists(), "a ordem velha da 81 continua aberta")
        self.assertIn((SESSAO, "fechada"), [(l["sessao"], l["efeito"]) for l in self.historico()])

    def test_tarefa_que_segue_na_conversa_fica_aberta(self):
        self.ordem(minutos=5)
        self.transcript(minutos=1)
        self.estimativa(81, tv.ha(minutes=20), sessao=SESSAO)
        self.item(81)
        self.gira()
        self.assertTrue(self.arq().exists())

    def test_conversa_que_tem_outra_tarefa_fica_aberta(self):
        self.ordem(minutos=5)
        self.transcript(minutos=1)  # trocou a 81 pela 82: responde a ordem como sempre
        self.estimativa(81, tv.ha(hours=2), sessao=SESSAO)
        self.estimativa(82, tv.ha(minutes=4), sessao=SESSAO)
        self.estimativa(81, tv.ha(minutes=3), sessao=f"N{os.getpid()}")
        self.item(81)
        self.item(82)
        self.gira()
        self.assertTrue(self.arq().exists())

    def test_ordem_nova_fica_aberta(self):
        self.ordem(minutos=5)
        self.transcript(minutos=40)
        self.gira()
        self.assertTrue(self.arq().exists())


if __name__ == "__main__":
    unittest.main()
