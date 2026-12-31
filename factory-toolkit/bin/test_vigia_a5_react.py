#!/usr/bin/env python3
"""A-5 da SPEC_F110_QUALQUER_MODELO v2: ReAct real no prompt e ``não sei`` sem corte."""
import test_vigia as tv  # noqa: E402 — fixture temporária e entrada normal
import test_vigia_chama as tc  # noqa: E402 — mesmo simulador local do teste de contexto


class A5ReActSemCorte(tc.Chama):
    def test_chamada_normal_usa_contexto_sem_ferramentas_e_nao_corta_sem_evidencia(self):
        tarefa = 851
        self.estimativa(tarefa, tv.ha(minutes=20))
        self.item(tarefa)
        self.conversa(tv.ha(seconds=10))
        self.commit(tv.ha(minutes=5))
        for _ in range(3):
            self.registro_agora(self.vivo())
        self.assertEqual(self.sinais(), {tarefa: ["teste-repetido"]})

        motivo = "Não sei: não há evidência suficiente para recomendar um corte."
        self.responde(necessario=True, motivo=motivo, ordem="")
        processo = self.roda()
        self.assertTrue(self.espera(lambda: self.claude_vezes() == 1, 20), "esperava a chamada simulada")
        self.espera_ciclos(2)
        self.para(processo)

        argv = self.argv.read_text().split("\0")
        prompt = argv[argv.index("--system-prompt") + 1]
        for trecho in ("ReAct", "evidência recebida", "Não invente observações", "não sabe"):
            self.assertIn(trecho, prompt)
        self.assertEqual(argv[argv.index("--tools") + 1], "", "a chamada não recebe ferramentas")
        self.assertNotIn("--allowedTools", argv)

        pedido = self.stdin.read_text()
        self.assertIn(f"Tarefa {tarefa}", pedido)
        self.assertIn("teste-repetido", pedido)
        (linha,) = self.linhas()
        self.assertEqual((linha["necessario"], linha["ordem"], linha["motivo"]), (True, False, motivo))
        self.assertFalse(self.md.arqs[0].exists(), "sem evidência suficiente, nenhuma ordem de corte sai")


if __name__ == "__main__":
    import unittest

    unittest.main(verbosity=2)
