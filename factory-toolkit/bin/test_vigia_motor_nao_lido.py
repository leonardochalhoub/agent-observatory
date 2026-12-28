#!/usr/bin/env python3
"""A-2 da SPEC_F110_QUALQUER_MODELO v2: motor desconhecido não some do Vigia."""
import json

import test_vigia as base  # noqa: E402 — fixtures isoladas e entrada normal `vigia.py mede`


SUPERVISOR = "supervisor-a2-fixture"
WORKER_SESSION = "worker-unknown-engine-a2-fixture"
MOTOR_DESCONHECIDO = "motor-inventado-a2-fixture"
DESPACHO = "dispatch-unknown-engine-a2-fixture"
ESPECIALISTA = "agentspec:fixture:unknown-engine-worker"
NOME = "Worker Fixture A2"


class MotorNaoLido(base.Caso):
    SESSAO = SUPERVISOR

    def test_mede_lista_motor_desconhecido_com_estado_e_metadados(self):
        tarefa = 732  # fixture; não corresponde a tarefa real
        self.estimativa(tarefa, base.ha(minutes=10), sessao=self.SESSAO)
        self.item(tarefa)
        self.conversa(base.ha(seconds=10), sessao=self.SESSAO)

        registro = self.t / "nascimentos.jsonl"
        registro.write_text(json.dumps({
            "papel": "executor",
            "motor": MOTOR_DESCONHECIDO,
            "sessao": WORKER_SESSION,
            "pai": self.SESSAO,
            "despacho": DESPACHO,
            "nome": NOME,
            "especialista": ESPECIALISTA,
            "pasta": str(self.repo),
        }) + "\n")

        resultado = self.mede(self.ambiente(CVG_NASCIMENTOS=str(registro)))
        saida_normal = json.dumps(resultado, ensure_ascii=False)

        self.assertIn("não lido", saida_normal)
        for identificador in (str(tarefa), "executor", MOTOR_DESCONHECIDO, WORKER_SESSION,
                              self.SESSAO, DESPACHO, NOME, ESPECIALISTA):
            with self.subTest(identificador=identificador):
                self.assertIn(identificador, saida_normal)


if __name__ == "__main__":
    import unittest

    unittest.main(verbosity=2)
