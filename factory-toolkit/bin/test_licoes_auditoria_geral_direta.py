#!/usr/bin/env python3
"""Prova direta das evidências aceitas pela auditoria geral."""
import hashlib
import json
import unittest

import test_licoes_auditoria_geral as base


class AuditoriaGeralDireta(unittest.TestCase):
    git = base.AuditoriaGeral.git
    comando = base.AuditoriaGeral.comando
    append = base.AuditoriaGeral.append
    caso = base.AuditoriaGeral.caso
    instalar_prova = base.AuditoriaGeral.instalar_prova
    identidade = base.AuditoriaGeral.identidade

    def setUp(self):
        base.AuditoriaGeral.setUp(self)
        self.append_licoes = base.AuditoriaGeral.append_licoes.__get__(self, type(self))

    def test_medida_e_recusa_com_regra_variavel_validas_e_controle_pendente(self):
        revision = self.instalar_prova()
        regra = "Registrar a causa medida no procedimento da Factory"
        medida = self.identidade(tarefa=369, id="evento-medido", evento="medido",
                                 skill="teste", regra=regra, revisao_skill=revision)
        recusada = self.identidade(tarefa=370, id="recusa-41-40", evento="recusa",
                                   regra="teto variável: 41/40 min", skill="teste",
                                   regra_skill=regra, revisao_skill=revision)
        pendente = self.identidade(tarefa=371, id="sem-prova", regra="regra sem evidência")
        self.append_licoes(medida, recusada, pendente)

        audit = self.comando("confere-licoes", "--geral")
        self.assertEqual(audit.returncode, 1, audit.stdout + audit.stderr)
        self.assertIn("lições: 4", audit.stdout)
        self.assertIn("lições sem evidência: 1", audit.stdout)
        listed = self.comando("confere-licoes", "--geral", "--listar")
        self.assertEqual(listed.returncode, 0, listed.stdout + listed.stderr)
        expected = hashlib.sha256(json.dumps(pendente, sort_keys=True, ensure_ascii=False,
                                             separators=(",", ":")).encode()).hexdigest()
        self.assertEqual(listed.stdout.splitlines(), [expected])



if __name__ == "__main__":
    unittest.main()
