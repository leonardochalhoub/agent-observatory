#!/usr/bin/env python3
"""Parte 2 do caminho curto (tarefa 340): o Vigia diz o tipo, corta a suíte de telas e grava a medida.

Porta: `bin/caminho_curto.py decide` devolve `tipo` e `skill` só no caminho curto (B-1).
Vigia: `vigia.manda` manda o corte da suíte de telas já na primeira medição de tarefa curta (B-2), e não manda na completa (B-3).
Medida: `bin/caminho_curto.py medida` grava o tempo do pedido ao push em casos.jsonl e na skill (B-4).
Rodar: python3 bin/test_vigia_tipo.py Tipo | Corte | Medida
Só biblioteca padrão. Nada usa a rede; FACTORY_SPECS_DIR, FABRICA_VIGIA_DIR e CAMINHO_CURTO_SKILL vão para pastas temporárias.
"""
import json, os, re, shutil, subprocess, sys, tempfile, time, unittest
from pathlib import Path
from unittest import mock

BIN = Path(__file__).resolve().parent
sys.path.insert(0, str(BIN))
import vigia  # noqa: E402

PORTA = BIN / "caminho_curto.py"
SKILL = BIN.parent / "skills" / "caminho-curto" / "SKILL.md"
ID = "T-20261226-caminho-curto"
TAREFA = 340
TIPO = "cor-e-texto"
SKILL_NOME = "caminho-curto"
SESSAO = "sessao-teste-340"


class Ambiente(unittest.TestCase):
    """Tudo em pasta temporária: specs, pasta do Vigia e uma cópia da skill (a skill real não muda no teste)."""

    def setUp(self):
        t = tempfile.TemporaryDirectory()
        self.addCleanup(t.cleanup)
        self.tmp = Path(t.name)
        self.specs = self.tmp / "specs"
        self.vigia_dir = self.tmp / "vigia"
        self.skill = self.tmp / "SKILL.md"
        shutil.copy(SKILL, self.skill)
        self.env = {**os.environ, "FACTORY_SPECS_DIR": str(self.specs), "FABRICA_VIGIA_DIR": str(self.vigia_dir),
                    "CAMINHO_CURTO_SKILL": str(self.skill)}
        patch = mock.patch.dict(os.environ, self.env)
        patch.start()
        self.addCleanup(patch.stop)


class Tipo(Ambiente):
    """B-1 (R-1, A-1): a porta diz o tipo e a skill antes do primeiro agente; tarefa com risco ou limite não recebe."""

    def decide(self, pedido, arquivos=()):
        self.assertTrue(PORTA.exists(), "bin/caminho_curto.py não existe")
        args = [sys.executable, str(PORTA), "decide", str(TAREFA), "--id", ID, "--pedido", pedido]
        for arquivo in arquivos:
            args += ["--arquivo", arquivo]
        r = subprocess.run(args, env=self.env, capture_output=True, text=True)
        self.assertEqual(r.returncode, 0, f"decide saiu com {r.returncode}: {r.stderr.strip()}")
        return json.loads(r.stdout)

    def test_b1_troca_de_cor_recebe_tipo_e_skill(self):
        d = self.decide("trocar a cor do botão Salvar", ["components/BotaoSalvar.tsx"])
        self.assertEqual(d["caminho"], "curto")
        self.assertEqual(d.get("tipo"), TIPO)
        self.assertEqual(d.get("skill"), SKILL_NOME)

    def test_b1_risco_ou_limite_nao_recebe_tipo_nem_skill(self):
        casos = [
            ("trocar a cor e apagar dados antigos", ["components/BotaoSalvar.tsx"]),
            ("trocar a cor do botão Salvar", ["db/migracao_001.sql"]),
            ("trocar a cor do botão Salvar", ["components/A.tsx", "components/B.tsx", "components/C.tsx"]),
        ]
        for pedido, arquivos in casos:
            with self.subTest(pedido=pedido, arquivos=arquivos):
                d = self.decide(pedido, arquivos)
                self.assertEqual(d["caminho"], "completo")
                self.assertNotIn("tipo", d)
                self.assertNotIn("skill", d)


class Corte(Ambiente):
    """B-2 e B-3 (R-5, A-5): o corte da suíte de telas sai na primeira medição, e só na tarefa curta."""

    def registra_caminho(self, caminho):
        pasta = self.specs / str(TAREFA)
        pasta.mkdir(parents=True, exist_ok=True)
        registro = {"id": ID, "tarefa": TAREFA, "caminho": caminho, "motivos": [], "arquivos": [],
                    "hora": "2026-12-26T02:00:00Z"}
        (pasta / "caminho.json").write_text(json.dumps(registro, ensure_ascii=False), encoding="utf-8")

    def tarefa(self):
        """Uma rodada da suíte de telas, a 30 s: abaixo do piso de cobrança e do previsto. A etapa entra como o Vigia
        a monta hoje (em `vencidas`); a rodada é contada pelo `testes_da_etapa`, aqui fixo em 12 casos em 3 arquivos."""
        etapa = {"chave": "testando|f1|rodada-testes-tela", "etapa": "testando", "nome": "Bia", "quem": "worker",
                 "tipo": "rodada-testes-tela", "folha": "f1", "s": 30, "ref": 900, "origem_ref": "mediana do tipo",
                 "dist": [600, 700, 800, 900, 1000]}
        return {"sessao": SESSAO, "tarefa": TAREFA, "dona": "conversa-teste", "vencidas": [etapa], "sinais": [],
                "fatos": {}, "folhas": [(str(self.tmp), "f1")],
                "comando": ("npx playwright test", 30, True, os.getpid(), "npx playwright test"),
                "fechamento": False, "ciclos": []}

    def mede(self):
        with mock.patch.object(vigia, "decide", return_value=(False, None)), \
                mock.patch.object(vigia, "testes_da_etapa", return_value=(12, 3, "suite")):
            vigia.manda(self.tarefa(), time.time(), vigia.Painel(), set(), {})
        arq = self.vigia_dir / "ordens" / f"{SESSAO}.md"
        return arq.read_text(encoding="utf-8") if arq.exists() else ""

    def test_b2_tarefa_curta_manda_o_corte_na_primeira_medicao(self):
        self.registra_caminho("curto")
        ordem = self.mede()
        self.assertIn("corte", ordem.lower(), "a ordem não manda cortar a suíte de telas")
        self.assertIn(SKILL_NOME, ordem, "a ordem não aponta a skill do caminho curto")

    def test_b3_tarefa_completa_nao_recebe_o_corte(self):
        self.registra_caminho("completo")
        ordem = self.mede()
        self.assertNotIn(SKILL_NOME, ordem)


class Medida(Ambiente):
    """B-4 (R-6, A-6): um comando grava o tempo do pedido ao push no registro de casos e na skill do tipo."""

    def medida(self, segundos):
        args = [sys.executable, str(PORTA), "medida", str(TAREFA), "--segundos", str(segundos)]
        r = subprocess.run(args, env=self.env, capture_output=True, text=True)
        self.assertEqual(r.returncode, 0, f"medida saiu com {r.returncode}: {r.stderr.strip()}")

    def test_b4_segundos_invalido_nao_grava(self):
        for extra in ([], ["--segundos", "abc"]):
            r = subprocess.run([sys.executable, str(PORTA), "medida", str(TAREFA), *extra],
                               env=self.env, capture_output=True, text=True)
            self.assertNotEqual(r.returncode, 0)
        self.assertFalse((self.vigia_dir / "casos.jsonl").exists())

    def test_b4_medida_grava_caso_e_atualiza_a_skill(self):
        self.medida(150)
        self.medida(90)
        linhas = (self.vigia_dir / "casos.jsonl").read_text(encoding="utf-8").splitlines()
        casos = [json.loads(l) for l in linhas]
        meus = [c for c in casos if c.get("tipo") == f"{SKILL_NOME}:{TIPO}"]
        self.assertEqual(sorted(c["gasto_s"] for c in meus), [90, 150])
        texto = self.skill.read_text(encoding="utf-8")
        self.assertIn("<!-- medida:inicio -->", texto)
        self.assertIn("<!-- medida:fim -->", texto)
        m = re.search(r"mediana\D{0,20}?(\d+)\s*s\D{0,30}?(\d+)\s*casos", texto, re.IGNORECASE)
        self.assertIsNotNone(m, "a skill não traz a mediana nem o número de casos")
        self.assertEqual((int(m.group(1)), int(m.group(2))), (120, 2))


if __name__ == "__main__":
    unittest.main()
