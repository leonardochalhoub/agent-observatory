#!/usr/bin/env python3
"""R-6: junta planejadas pequenas e parecidas em trabalho só, até 5 pontos; só propõe. Dados inventados."""
import json, os, subprocess, sys, tempfile, unittest
from pathlib import Path

JUNTA = Path(__file__).resolve().parent / "junta.py"
PROJETO = "loja-demo"
STUB = '#!/bin/sh\necho "$@" >> "$STUB_LOG"\ncase "$*" in\n  "bot list --json") cat "$STUB_DIR/bots.json";;\n  "bot item list --bot "*"--status planned --json") cat "$STUB_DIR/$5.json";;\n  *) echo "stub: sem resposta para: $*" >&2; exit 9;;\nesac\n'


def it(n, title, done="", status="planned"):
    """Item como o orca devolve: number, title, doneMeans, status."""
    return {"number": n, "title": title, "doneMeans": done, "status": status}


def fixture_real():
    """Doze itens com a forma real do orca: título e doneMeans, páginas por /nome ou aba, arquivo no texto."""
    return [
        it(1001, "Ajustar /painel do resumo"), it(1002, "Revisar a aba Painel"),
        it(1003, "Trocar senha de /painel"), it(1004, "Refazer /painel"),
        it(1005, "Ajustar /caixa"), it(1006, "Ajustar /caixa"), it(1007, "Ajustar /caixa"),
        it(1008, "Ajustar /painel", status="em andamento"),
        it(1009, "Ajustar src/vitrine.tsx"), it(1010, "Ajustar /ajuda", "ver src/vitrine.tsx"),
        it(1011, "Limpar texto"), it(1012, "Ajustar /painel do mês"),
    ]


PONTOS_REAL = {1001: 1, 1002: 2, 1003: 3, 1004: 4, 1005: 1, 1006: 1, 1007: 2, 1008: 1, 1009: 2, 1010: 1, 1011: 1, 1012: 2}
GOLDEN_REAL = [
    "JUNTE 1001 + 1002 + 1012 = 5 pontos: /painel",
    "JUNTE 1005 + 1006 + 1007 = 4 pontos: /caixa",
    "JUNTE 1009 + 1010 = 3 pontos: src/vitrine.tsx",
]


class Junta(unittest.TestCase):
    def setUp(self):
        t = tempfile.TemporaryDirectory(); self.addCleanup(t.cleanup); self.d = Path(t.name)
        stub = self.d / "stub"; stub.mkdir()
        (stub / "orca").write_text(STUB); os.chmod(stub / "orca", 0o755)
        self.orca = self.d / "orca"; self.orca.mkdir()
        (self.orca / "bots.json").write_text('{"result":{"bots":[]}}')
        self.log = self.d / "orca.log"
        self.desempenho = self.d / "desempenho"; self.desempenho.mkdir()
        self.env = {k: v for k, v in os.environ.items() if not k.startswith(("CVG_", "FABRICA_"))}
        self.env.update({"PATH": f"{stub}{os.pathsep}{os.environ['PATH']}", "TMPDIR": str(self.d),
                         "CVG_NASCIMENTOS": str(self.d / "nascimentos.jsonl"),
                         "FABRICA_DESEMPENHO_DIR": str(self.desempenho),
                         "FABRICA_VAGAS_DIR": str(self.d / "vagas"),
                         "STUB_LOG": str(self.log), "STUB_DIR": str(self.orca)})
        self.arq = self.d / "planejadas.json"

    def estimar(self, *trios):
        """Fatos `estimativa` em desempenho.jsonl: (tarefa, pontos, projeto), na ordem dada."""
        with (self.desempenho / "desempenho.jsonl").open("a") as f:
            for n, pontos, projeto in trios:
                f.write(json.dumps({"fato": "estimativa", "projeto": projeto, "tarefa": n,
                                    "pontos": pontos, "hora": "2026-12-24T10:00:00Z"}) + "\n")

    def bots(self, mapa):
        """Bots do orca e a fila de cada um: {nome: [itens]}."""
        (self.orca / "bots.json").write_text(json.dumps({"result": {"bots": [{"name": n} for n in mapa]}}))
        for nome, itens in mapa.items():
            (self.orca / f"{nome}.json").write_text(json.dumps({"result": {"items": itens}}))

    def rodar(self, itens=None, projeto=PROJETO, texto=None, forma="result"):
        args = [sys.executable, str(JUNTA)] + ([projeto] if projeto else [])
        if itens is not None or texto is not None:
            if texto is None:
                texto = json.dumps({"result": {"items": itens}} if forma == "result" else itens, ensure_ascii=False)
            self.arq.write_text(texto)
            args += ["--planejadas", str(self.arq)]
        return subprocess.run(args, cwd=self.d, env=self.env, capture_output=True, text=True)

    def linhas(self, r):
        return [l for l in r.stdout.splitlines() if l.startswith("JUNTE")]

    # B-1: mesma página ou arquivo em comum, em ordem de número
    def test_b1_junta_pela_mesma_pagina(self):
        self.estimar((230, 1, PROJETO), (233, 3, PROJETO), (240, 2, PROJETO))
        r = self.rodar([it(230, "Ajustar /finops"), it(233, "Revisar aba Finops"), it(240, "Testar /finops")])
        self.assertEqual(r.returncode, 0, r.stderr)
        self.assertEqual(self.linhas(r), ["JUNTE 230 + 233 = 4 pontos: /finops"], r.stdout)

    def test_b1_junta_pelos_mesmos_arquivos(self):
        self.estimar((701, 1, PROJETO), (702, 2, PROJETO))
        r = self.rodar([it(701, "Ajustar lib/calc.ts"), it(702, "Ajustar /b", "ver lib/calc.ts")])
        self.assertEqual(r.returncode, 0, r.stderr)
        self.assertEqual(self.linhas(r), ["JUNTE 701 + 702 = 3 pontos: lib/calc.ts"], r.stdout)

    # B-2: só propõe (D4: cada tarefa segue com o seu cartão)
    def test_b2_so_propoe_sem_mudar_nada(self):
        self.estimar((230, 1, PROJETO), (233, 3, PROJETO))
        itens = [it(230, "Ajustar /finops"), it(233, "Revisar aba Finops")]
        r = self.rodar(itens)
        self.assertEqual(r.returncode, 0, r.stderr)
        self.assertEqual(json.loads(self.arq.read_text()), {"result": {"items": itens}})
        self.assertFalse(self.log.exists(), "orca foi chamado com --planejadas")
        self.assertTrue(all(l.startswith("JUNTE") for l in r.stdout.splitlines()), r.stdout)

    # B-3: nunca passa de 5; só 1 a 3 pontos entram
    def test_b3_no_maximo_cinco_pontos(self):
        self.estimar((301, 3, PROJETO), (302, 2, PROJETO), (303, 3, PROJETO), (304, 3, PROJETO))
        r = self.rodar([it(301, "Ajustar /vitrine"), it(302, "Ajustar /vitrine"),
                        it(303, "Ajustar /caixa2"), it(304, "Ajustar /caixa2")])
        self.assertEqual(r.returncode, 0, r.stderr)
        self.assertEqual(self.linhas(r), ["JUNTE 301 + 302 = 5 pontos: /vitrine"], r.stdout)

    def test_b3_so_de_um_a_tres_pontos(self):
        self.estimar((601, 4, PROJETO), (602, 1, PROJETO))
        r = self.rodar([it(601, "Ajustar /y"), it(602, "Ajustar /y")])
        self.assertEqual(r.returncode, 0, r.stderr)
        self.assertEqual(self.linhas(r), [], r.stdout)

    # B-4: risco decidido por desempenho.risco(title + doneMeans), não por campo
    def test_b4_risco_pelo_texto_nao_junta(self):
        self.estimar((401, 2, PROJETO), (402, 1, PROJETO), (403, 1, PROJETO), (404, 1, PROJETO),
                     (405, 1, PROJETO), (406, 1, PROJETO))
        r = self.rodar([it(401, "Trocar senha de /caixa3"), it(402, "Ajustar /caixa3"),
                        it(403, "Migrar /caixa4"), it(404, "Ajustar /caixa4"),
                        it(405, "Ajustar /caixa5"), it(406, "Ajustar /caixa5")])
        self.assertEqual(r.returncode, 0, r.stderr)
        self.assertEqual(self.linhas(r), ["JUNTE 405 + 406 = 2 pontos: /caixa5"], r.stdout)

    # B-5: sem --planejadas, percorre os bots; o arquivo aceita as duas formas
    def test_b5_percorre_os_bots(self):
        self.estimar((230, 1, PROJETO), (233, 3, PROJETO))
        self.bots({"bot-a": [it(230, "Ajustar /finops")], "bot-b": [it(233, "Revisar aba Finops")]})
        r = self.rodar(None)
        self.assertEqual(r.returncode, 0, r.stderr)
        self.assertTrue(self.log.exists(), "orca não foi chamado")
        self.assertEqual([l.split() for l in self.log.read_text().splitlines()],
                         [["bot", "list", "--json"],
                          ["bot", "item", "list", "--bot", "bot-a", "--status", "planned", "--json"],
                          ["bot", "item", "list", "--bot", "bot-b", "--status", "planned", "--json"]])
        self.assertEqual(self.linhas(r), ["JUNTE 230 + 233 = 4 pontos: /finops"], r.stdout)

    def test_b5_arquivo_aceita_lista_ou_result(self):
        self.estimar((230, 1, PROJETO), (233, 3, PROJETO))
        itens = [it(230, "Ajustar /finops"), it(233, "Revisar aba Finops")]
        por_result = self.rodar(itens, forma="result")
        por_lista = self.rodar(itens, forma="lista")
        self.assertEqual(por_result.returncode, 0, por_result.stderr)
        self.assertEqual(por_lista.returncode, 0, por_lista.stderr)
        self.assertEqual(self.linhas(por_lista), ["JUNTE 230 + 233 = 4 pontos: /finops"], por_lista.stdout)
        self.assertEqual(self.linhas(por_result), self.linhas(por_lista))

    # B-6: só o projeto pedido (o projeto vem do fato de estimativa); sem projeto, uso e código 2
    def test_b6_so_o_projeto_pedido(self):
        self.estimar((230, 1, PROJETO), (233, 3, PROJETO), (810, 1, "outro"))
        r = self.rodar([it(230, "Ajustar /finops"), it(233, "Revisar aba Finops"), it(810, "Ajustar /finops")])
        self.assertEqual(r.returncode, 0, r.stderr)
        self.assertEqual(self.linhas(r), ["JUNTE 230 + 233 = 4 pontos: /finops"], r.stdout)

    def test_b6_sem_projeto_mostra_uso(self):
        r = self.rodar(None, projeto=None)
        self.assertEqual(r.returncode, 2, r.stderr)
        self.assertTrue("uso" in r.stderr.lower() or "usage" in r.stderr.lower(), r.stderr)

    # B-7 (entrada): pontos desconhecidos ficam de fora; sem estimativa, avisa e fica de fora;
    # a última estimativa da tarefa vale
    def test_b7_pontos_desconhecidos_ficam_de_fora(self):
        self.estimar((501, "x", PROJETO), (502, 0, PROJETO), (504, 1, PROJETO), (505, 1, PROJETO))
        r = self.rodar([it(501, "Ajustar /p"), it(502, "Ajustar /p"), it(504, "Ajustar /p"), it(505, "Ajustar /p")])
        self.assertEqual(r.returncode, 0, r.stderr)
        self.assertEqual(self.linhas(r), ["JUNTE 504 + 505 = 2 pontos: /p"], r.stdout)

    def test_b7_sem_estimativa_avisa_e_fica_de_fora(self):
        self.estimar((230, 1, PROJETO), (240, 1, PROJETO))
        r = self.rodar([it(230, "Ajustar /finops"), it(233, "Revisar aba Finops"), it(240, "Testar /finops")])
        self.assertEqual(r.returncode, 0, r.stderr)
        self.assertIn("AVISO: 1 planejadas sem estimativa", r.stderr)
        self.assertEqual(self.linhas(r), ["JUNTE 230 + 240 = 2 pontos: /finops"], r.stdout)

    def test_b7_ultima_estimativa_vale(self):
        self.estimar((230, 4, PROJETO), (230, 1, PROJETO), (233, 3, PROJETO))
        r = self.rodar([it(230, "Ajustar /finops"), it(233, "Revisar aba Finops")])
        self.assertEqual(r.returncode, 0, r.stderr)
        self.assertEqual(self.linhas(r), ["JUNTE 230 + 233 = 4 pontos: /finops"], r.stdout)

    def agile(self, *linhas):
        """O registro do quadro de épicos: vale a última linha de cada campo."""
        (self.desempenho / "agile").mkdir()
        (self.desempenho / "agile/factory.jsonl").write_text("".join(json.dumps(l) + "\n" for l in linhas) + "isto não é json\n")

    def test_sem_estimativa_valem_os_pontos_do_quadro_de_epicos(self):
        self.agile({"tipo": "epico", "chave": "EP-1", "factory": PROJETO}, {"tipo": "epico", "chave": "EP-2", "factory": "outra"},
                   {"tipo": "historia", "numero": 230, "epico": "EP-1", "pontos": 8}, {"tipo": "historia", "numero": 230, "pontos": 2},
                   {"tipo": "historia", "numero": 233, "epico": "EP-1", "pontos": 1}, {"tipo": "historia", "numero": 234, "epico": "EP-2", "pontos": 1},
                   {"tipo": "historia", "numero": 240, "epico": "EP-1", "pontos": 1})
        self.estimar((240, 8, PROJETO))
        r = self.rodar([it(n, "Ajustar /finops") for n in (230, 233, 234, 240, 241)])
        self.assertEqual(self.linhas(r), ["JUNTE 230 + 233 = 3 pontos: /finops"], r.stderr)
        self.assertIn("AVISO: 1 planejadas sem estimativa", r.stderr)

    def test_pagina_da_tarefa_nao_e_a_pagina_da(self):
        self.estimar((230, 1, PROJETO), (233, 1, PROJETO), (234, 1, PROJETO), (235, 1, PROJETO))
        r = self.rodar([it(230, "A página da tarefa diz a fila"), it(233, "A página da factory em três idiomas"),
                        it(234, "Conferir na página real"), it(235, "Uma factory sem sair da aba e os números dela")])
        self.assertEqual(self.linhas(r), [], r.stdout)

    # B-8 (legado): sem página e sem arquivo, não é parecido com ninguém
    def test_b8_sem_pagina_e_sem_arquivo_fica_de_fora(self):
        self.estimar((701, 1, PROJETO), (702, 1, PROJETO))
        r = self.rodar([it(701, "Limpar texto"), it(702, "Revisar texto")])
        self.assertEqual(r.returncode, 0, r.stderr)
        self.assertEqual(self.linhas(r), [], r.stdout)

    # B-9 (colisão): a mesma tarefa listada duas vezes conta uma só
    def test_b9_mesma_tarefa_duas_vezes_conta_uma(self):
        self.estimar((230, 1, PROJETO), (233, 3, PROJETO))
        r = self.rodar([it(230, "Ajustar /finops"), it(230, "Ajustar /finops"), it(233, "Revisar aba Finops")])
        self.assertEqual(r.returncode, 0, r.stderr)
        self.assertEqual(self.linhas(r), ["JUNTE 230 + 233 = 4 pontos: /finops"], r.stdout)

    # B-10 (tempo): só o que está planejado na hora da chamada
    def test_b10_so_planejada_agora(self):
        self.estimar((901, 1, PROJETO), (902, 1, PROJETO))
        r = self.rodar([it(901, "Ajustar /z", status="em andamento"), it(902, "Ajustar /z")])
        self.assertEqual(r.returncode, 0, r.stderr)
        self.assertEqual(self.linhas(r), [], r.stdout)

    # B-11 (falha): arquivo ilegível avisa e segue; item sem number avisa e os outros se juntam
    def test_b11_arquivo_ilegivel_avisa_e_segue(self):
        r = self.rodar(texto="{não é json")
        self.assertEqual(r.returncode, 0, r.stderr)
        self.assertTrue(r.stderr.startswith("FALHA:"), r.stderr)
        self.assertEqual(self.linhas(r), [], r.stdout)

    def test_b11_item_sem_number_avisa_e_segue(self):
        self.estimar((230, 1, PROJETO), (233, 3, PROJETO))
        sem_numero = it(0, "Ajustar /finops"); del sem_numero["number"]
        r = self.rodar([sem_numero, it(230, "Ajustar /finops"), it(233, "Revisar aba Finops")])
        self.assertEqual(r.returncode, 0, r.stderr)
        self.assertIn("AVISO", r.stderr)
        self.assertEqual(self.linhas(r), ["JUNTE 230 + 233 = 4 pontos: /finops"], r.stdout)

    # B-12 (real): doze itens na forma real, saída exata
    def test_b12_forma_real_com_dados_inventados(self):
        self.estimar(*[(n, p, PROJETO) for n, p in PONTOS_REAL.items()])
        r = self.rodar(fixture_real())
        self.assertEqual(r.returncode, 0, r.stderr)
        self.assertEqual(r.stdout.splitlines(), GOLDEN_REAL, r.stdout)


if __name__ == "__main__":
    unittest.main()
