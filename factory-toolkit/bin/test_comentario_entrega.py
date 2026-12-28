import unittest
from comentario_entrega import valida, valida_historico


class ComentarioTest(unittest.TestCase):
    def test_bom(self):
        texto = "Mudança: validações de entrega.\nProva: testes unitários aprovados.\nFora do escopo: publicação automática.\nLink: https://exemplo.invalid/pr/1"
        self.assertEqual(valida(texto), [])
        self.assertEqual(valida(texto.replace("\n", "\r\n")), [])

    def test_vazio_nao_consume_proxima_linha(self):
        texto = "Mudança:   \nProva: teste passou\nFora do escopo: nada\nLink: https://exemplo.invalid/pr/1"
        self.assertIn("campo ausente: Mudança", valida(texto))

    def test_ruim(self):
        texto = "Mudança: em andamento; vou corrigir depois."
        self.assertTrue(valida(texto))

    def test_conta_ciclo(self):
        self.assertIn("já existe comentário de entrega neste ciclo", valida("", 1)[-1])

    def test_historico_preserva_anteriores_e_pergunta_e_conta_ciclos(self):
        historico = [{"tipo":"entrega", "ciclo":1}, {"tipo":"pergunta", "ciclo":2, "texto":"aguarda o dono"}]
        texto = "Mudança: ajuste concluído\nProva: teste passou\nFora do escopo: nada\nLink: https://exemplo.invalid/pr/2"
        self.assertEqual(valida_historico(texto, historico, 2), [])
        self.assertTrue(any("já existe comentário" in e for e in valida_historico(texto, historico + [{"tipo":"entrega","ciclo":2}], 2)))
        self.assertEqual(len(historico), 2)


if __name__ == "__main__":
    unittest.main()
