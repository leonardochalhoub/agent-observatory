#!/usr/bin/env python3
"""A-1 da SPEC_F110_QUALQUER_MODELO v2: a entrada normal mede sessão Codex parada.

O formato mínimo do fixture foi conferido por leitura de uma conversa Codex
real. O fixture não contém transcrição, id, tarefa, nome ou caminho reais.
"""
import json
import os
import time

import test_vigia as base  # noqa: E402 — reutiliza a entrada `vigia.py mede` isolada


CODEX_SESSION = "00000000-0000-4000-8000-000000000001"
CONVERSA_SANITIZADA = (
    {"type": "session_meta", "payload": {"id": CODEX_SESSION}},
    {"type": "event_msg", "payload": {
        "type": "message", "role": "user",
        "content": [{"type": "input_text", "text": "fixture input"}],
    }},
    {"type": "event_msg", "payload": {
        "type": "message", "role": "assistant",
        "content": [{"type": "output_text", "text": "fixture response"}],
    }},
)


class A1CodexParado(base.Caso):
    SESSAO = CODEX_SESSION

    def test_mede_lista_tarefa_papel_e_tempo_da_sessao_codex_parada(self):
        tarefa = 731  # fixture; não corresponde a tarefa real
        self.estimativa(tarefa, base.ha(minutes=45), sessao=self.SESSAO)
        self.item(tarefa)

        conversa = self.home / ".codex/sessions/2026/12/26" / f"rollout-{self.SESSAO}.jsonl"
        conversa.parent.mkdir(parents=True)
        conversa.write_text("".join(json.dumps(linha) + "\n" for linha in CONVERSA_SANITIZADA))
        inativa_desde = time.time() - 7 * 60
        os.utime(conversa, (inativa_desde, inativa_desde))

        nascimento = self.t / "nascimentos.jsonl"
        nascimento.write_text(json.dumps({
            "motor": "codex", "papel": "supervisor", "sessao": self.SESSAO,
        }) + "\n")
        resultado = self.mede(self.ambiente(CVG_NASCIMENTOS=str(nascimento)))
        medida = next(linha for linha in resultado if linha["tarefa"] == tarefa)

        self.assertEqual(medida.get("papel"), "supervisor")
        self.assertIn("parado", medida["sinais"])
        self.assertAlmostEqual(medida.get("parado_s", 0), 7 * 60, delta=15)


if __name__ == "__main__":
    import unittest

    unittest.main(verbosity=2)
