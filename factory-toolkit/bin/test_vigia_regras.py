#!/usr/bin/env python3
"""Vigia, parte 2 (T-20261225-vigia-regras): cobrança que não repete fato (R-2), falta de arquivo com comando vivo não
vira ordem (R-3), tipo que não ajuda para (R-5) e a skill factory-vigia com as regras (R-6).

Hermético como o test_vigia.py: FABRICA_VIGIA_DIR, HOME e desempenho em pasta temporária. Dados inventados
("Loja Aurora", tarefas 81 a 88). Nenhum modelo, `orca` ou Vigia de verdade: processos são `sleep` com o comando como
argv (exec -a, via Fechamento.prova), mortos no fim do caso."""
import json, subprocess, sys, unittest
from pathlib import Path

import test_vigia as base
import test_vigia_fechamento as fc

RAIZ = Path(__file__).resolve().parent.parent
SKILL = RAIZ / "skills" / "factory-vigia" / "SKILL.md"
VIGIA = RAIZ / "bin" / "vigia.py"


def historico(n, ajudas, tipo="teste-repetido"):
    """n respostas de ordem do tipo `tipo`, `ajudas` delas com efeito ajudou (historico.jsonl, formato da parte 1)."""
    linhas = []
    for i in range(n):
        efeito = "ajudou" if i < ajudas else "nada"
        linhas.append({"hora_ordem": base.iso(base.ha(hours=2)), "hora_resposta": base.iso(base.ha(hours=1)),
                       "sessao": f"S{i}", "tarefa": 90, "tipos": [tipo], "motivos": [tipo], "resposta": "ok",
                       "efeito": efeito, "tokens": None})
    return linhas


class Regras(fc.Fechamento):
    def historico(self, linhas):
        self.vigia.mkdir(parents=True, exist_ok=True)
        (self.vigia / "historico.jsonl").write_text("".join(json.dumps(l) + "\n" for l in linhas))

    def tres_testes(self, cmd=("bash", "roda-testes.sh"), etapa="testando"):
        """Três processos de teste vivos sem commit novo: é o teste-repetido (B-3 do Vigia)."""
        return [self.prova(*cmd, etapa=etapa) for _ in range(3)]

    def test_fechamento_rodando_nao_gera_ordem_nenhum_tipo(self):  # R-2, A-2
        self.tarefa(81)
        aceite = self.prova("python3", "folha.py", "aceite")
        provas = self.tres_testes()
        self.ciclos()
        self.assertIsNone(self.ordem(), "fechamento (folha.py aceite) rodando: nenhuma ordem, nem de teste repetido")
        for p in provas + [aceite]:
            self.acaba(p)

    def test_mesmo_fato_nao_volta_quando_o_sinal_some_e_volta(self):  # R-2, A-2
        self.tarefa(82)
        provas = self.tres_testes(etapa="conferindo")
        self.ciclos()
        primeira = self.ordem()
        self.assertIsNotNone(primeira, "primeira rodada com teste repetido tem de cobrar")
        for p in provas:
            self.acaba(p)
        self.ciclos(segundos=2)  # o sinal some: tarefa medida sem sinal
        (self.vigia / "ordens" / "S.md").unlink(missing_ok=True)
        (self.vigia / "ordens" / "S.lida").unlink(missing_ok=True)
        provas = self.tres_testes(etapa="conferindo")  # volta com o mesmo valor (3 testes)
        self.ciclos()
        self.assertIsNone(self.ordem(), "mesmo fato (3 testes repetidos) que voltou não é cobrado de novo")
        for p in provas:
            self.acaba(p)

    def test_falta_de_arquivo_com_comando_vivo_nao_vira_ordem(self):  # R-3, A-2
        self.tarefa(83)
        self.commit(base.ha(minutes=10))  # nenhum arquivo mudou desde então
        vivo = self.prova("npm", "run", "vitest", etapa="testando")  # comando vivo na tarefa, parado há 10 min
        self.ciclos(FABRICA_VIGIA_TESTE_S="1")
        texto = self.ordem() or ""
        self.assertNotIn("nenhum arquivo mudou", texto)
        self.assertIsNone(self.ordem(), "comando vivo: falta de arquivo mudado sozinha não gera ordem")
        self.acaba(vivo)

    def test_tipo_com_3_ajudas_em_20_avisa_uma_vez_e_segue_cobrando(self):  # tarefa 314, R-6: nada se desliga sozinho
        self.tarefa(84)
        self.historico(historico(20, ajudas=3))
        provas = self.tres_testes(etapa="conferindo")
        self.ciclos()
        self.assertIn("motivo: ", self.ordem() or "", "tipo com 3 ajudas em 20 continua cobrando")
        linhas = (self.vigia / "parados.jsonl").read_text().splitlines()
        self.assertEqual(len(linhas), 1, "avisa uma vez: uma linha em parados.jsonl")
        self.assertIn("teste-repetido", linhas[0])
        self.ciclos()
        self.assertEqual(len((self.vigia / "parados.jsonl").read_text().splitlines()), 1, "não avisa de novo")
        for p in provas:
            self.acaba(p)

    def test_tipo_com_4_ajudas_em_20_segue(self):  # R-5, A-4
        self.tarefa(85)
        self.historico(historico(20, ajudas=4))
        provas = self.tres_testes(etapa="conferindo")
        self.ciclos()
        self.assertIsNotNone(self.ordem(), "tipo com 4 ajudas em 20 segue cobrando")
        for p in provas:
            self.acaba(p)

    def test_pendentes_mostra_o_aviso_do_tipo_parado_uma_vez(self):  # R-5, contrato: aviso no pendentes
        self.historico(historico(20, ajudas=0))
        self.vigia.mkdir(parents=True, exist_ok=True)
        (self.vigia / "parados.jsonl").write_text(json.dumps({"tipo": "teste-repetido", "ajudas": 0, "de": 20}) + "\n")
        self.liga(True)
        env = self.ambiente()
        primeira = subprocess.run([sys.executable, str(VIGIA), "pendentes"], env=env, capture_output=True, text=True,
                                  timeout=60)
        self.assertIn("teste-repetido", primeira.stdout, "o aviso de tipo parado sai no pendentes")
        segunda = subprocess.run([sys.executable, str(VIGIA), "pendentes"], env=env, capture_output=True, text=True,
                                 timeout=60)
        self.assertNotIn("teste-repetido", segunda.stdout, "o aviso sai uma vez só")


class Skill(unittest.TestCase):
    def test_skill_factory_vigia_existe_com_frontmatter(self):  # R-6, A-5
        self.assertTrue(SKILL.exists(), f"falta {SKILL.relative_to(RAIZ)}")
        texto = SKILL.read_text(encoding="utf-8")
        cab = texto.split("---")[1] if texto.startswith("---") else ""
        self.assertIn("name: factory-vigia", cab)
        self.assertIn("description:", cab)

    def test_skill_diz_as_regras_r1_a_r5_e_como_virar_regra(self):  # R-6, A-5
        texto = SKILL.read_text(encoding="utf-8") if SKILL.exists() else ""
        for regra in ("R-1", "R-2", "R-3", "R-4", "R-5"):
            self.assertIn(regra, texto, f"a skill tem de dizer {regra}")
        self.assertIn("placar", texto, "a skill diz como ler o placar")
        self.assertIn("lição", texto.lower(), "a skill diz como transformar ajuda repetida em lição ou gate")
        self.assertIn("gate", texto.lower())


if __name__ == "__main__":
    unittest.main()
