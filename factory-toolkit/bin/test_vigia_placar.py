#!/usr/bin/env python3
"""Histórico e placar das ordens do Vigia (T-20261225-vigia-placar, parte 1).

Hermético: HOME, TMPDIR e FABRICA_VIGIA_DIR são pastas temporárias; nenhum modelo, `orca` ou
~/.local/state de verdade é tocado. Dados inventados ("Loja Aurora", tarefas 301 e 302).
Os textos de motivo abaixo são cópias literais de vigia.MOTIVO, de propósito: o teste não importa o Vigia."""
import json, os, shutil, subprocess, sys, tempfile, unittest
from pathlib import Path
from unittest import mock

HERE = Path(__file__).resolve().parent
ORDENS, FOLHA = HERE / "ordens.py", HERE / "folha.py"
MOTIVO_TEMPO = "passou do previsto"
MOTIVO_PARADO = "2 min ou mais sem nada novo"
MOTIVO_MESMA_FALHA = "duas rodadas seguidas com a mesma falha"
HORA = "2026-12-24T12:00:00Z"  # hora fixa da ordem, para o teste de tokens


class Caso(unittest.TestCase):
    def setUp(self):
        self.t = Path(tempfile.mkdtemp(prefix="vigia-placar-"))
        self.addCleanup(shutil.rmtree, self.t, True)
        self.home = self.t / "home"
        self.vigia = self.t / "vigia"
        self.ordens = self.vigia / "ordens"
        self.historico = self.vigia / "historico.jsonl"
        for pasta in (self.home, self.t / "tmp"):
            pasta.mkdir()

    def ambiente(self, sessao=None):
        env = {"PATH": os.environ.get("PATH", ""), "HOME": str(self.home), "TMPDIR": str(self.t / "tmp"),
               "FABRICA_VIGIA_DIR": str(self.vigia), "PYTHONDONTWRITEBYTECODE": "1"}
        if sessao:
            env["CLAUDE_CODE_SESSION_ID"] = sessao
        return env

    def roda(self, script, *args, sessao="S"):
        return subprocess.run([sys.executable, str(script), *args], capture_output=True, text=True,
                              env=self.ambiente(sessao), timeout=60)

    def manda(self, sessao="S", tarefa="301", motivo=MOTIVO_PARADO, texto="o que se viu"):
        return self.roda(ORDENS, "manda", "--sessao", sessao, "--tarefa", tarefa, "--motivo", motivo,
                         "--texto", texto, "--dona", "Loja Aurora", sessao=sessao)

    def responde(self, *args, sessao="S"):
        return self.roda(FOLHA, "ordem", *args, sessao=sessao)

    def linhas(self):
        if not self.historico.exists():
            return []
        return [json.loads(l) for l in self.historico.read_text().splitlines() if l.strip()]

    def ordem_escrita(self, sessao, hora, tarefa="301", motivo=MOTIVO_PARADO):
        self.ordens.mkdir(parents=True, exist_ok=True)
        (self.ordens / f"{sessao}.md").write_text(
            f"hora: {hora}\ntarefa: {tarefa}\ndona: Loja Aurora\nmotivo: {motivo}\n\no que se viu\n")

    def transcript(self, sessao, linhas):
        pasta = self.home / ".claude" / "projects" / "projeto-inventado"
        pasta.mkdir(parents=True, exist_ok=True)
        (pasta / f"{sessao}.jsonl").write_text("".join(json.dumps(l) + "\n" for l in linhas))


class Historico(Caso):
    def test_tres_ordens_e_tres_respostas_dao_tres_linhas(self):
        for i in range(3):
            self.assertEqual(self.manda(texto=f"ordem {i}").returncode, 0)
            r = self.responde("--efeito", "ajudou", f"fiz o passo {i}")
            self.assertEqual(r.returncode, 0, r.stderr)
        linhas = self.linhas()
        self.assertEqual(len(linhas), 3)
        self.assertEqual([l["resposta"] for l in linhas], ["fiz o passo 0", "fiz o passo 1", "fiz o passo 2"])
        for l in linhas:
            self.assertEqual((l["sessao"], l["tarefa"], l["efeito"]), ("S", "301", "ajudou"))
            self.assertTrue(l["hora_ordem"] and l["hora_resposta"])
            self.assertIn("tokens", l)

    def test_responde_grava_historico_e_lida(self):
        self.assertEqual(self.manda().returncode, 0)
        self.assertEqual(self.responde("--efeito", "nada", "parei").returncode, 0)
        self.assertEqual(len(self.linhas()), 1)
        self.assertTrue((self.ordens / "S.lida").exists())


class Efeito(Caso):
    def test_sem_efeito_ou_com_valor_fora_dos_tres_falha_sem_gravar(self):
        self.assertEqual(self.manda().returncode, 0)
        for args in (("fiz",), ("--efeito", "talvez", "fiz"), ("--efeito", "", "fiz")):
            with self.subTest(args=args):
                r = self.responde(*args)
                self.assertNotEqual(r.returncode, 0)
                self.assertFalse((self.ordens / "S.lida").exists())
                self.assertEqual(self.linhas(), [])

    def test_efeito_valido_grava_o_efeito(self):
        self.assertEqual(self.manda().returncode, 0)
        self.assertEqual(self.responde("--efeito", "atrapalhou", "mudei o teste").returncode, 0)
        self.assertEqual(self.linhas()[0]["efeito"], "atrapalhou")

    def test_instrucao_da_ordem_mostra_o_efeito(self):
        self.assertEqual(self.manda().returncode, 0)
        with mock.patch.dict(os.environ, self.ambiente("S")):
            sys.path.insert(0, str(HERE))
            try:
                import ordens
                bloco = ordens.bloco("S", "folha.py")
            finally:
                sys.path.remove(str(HERE))
        self.assertIsNotNone(bloco)
        self.assertIn("--efeito", bloco)
        self.assertIn("ajudou", bloco)


class Tipos(Caso):
    def test_tipo_sai_do_motivo_e_nao_do_texto(self):
        casos = [(MOTIVO_TEMPO, "tempo"), (MOTIVO_MESMA_FALHA, "mesma-falha"), (MOTIVO_PARADO, "parado"),
                 ("algo novo que ninguém mapeou", "outro")]
        for i, (motivo, tipo) in enumerate(casos):
            with self.subTest(motivo=motivo):
                self.assertEqual(self.manda(motivo=motivo, texto="o tempo passou do previsto").returncode, 0)
                self.assertEqual(self.responde("--efeito", "nada", f"ok {i}").returncode, 0)
                self.assertEqual(self.linhas()[-1]["tipos"], [tipo])


class Tokens(Caso):
    def test_soma_do_transcript_depois_da_hora_sem_repetir_message_id(self):
        self.ordem_escrita("S", HORA)
        uso = lambda i, o, cr, cw: {"input_tokens": i, "output_tokens": o,
                                    "cache_read_input_tokens": cr, "cache_creation_input_tokens": cw}
        self.transcript("S", [
            {"type": "assistant", "timestamp": "2026-12-24T11:59:00Z", "message": {"id": "m0", "usage": uso(1000, 1000, 1000, 1000)}},
            {"type": "assistant", "timestamp": "2026-12-24T12:01:00Z", "message": {"id": "m2", "usage": uso(10, 5, 100, 20)}},
            {"type": "assistant", "timestamp": "2026-12-24T12:02:00Z", "message": {"id": "m2", "usage": uso(10, 5, 100, 20)}},
            {"type": "user", "timestamp": "2026-12-24T12:02:30Z", "message": {"content": "oi"}},
            {"type": "assistant", "timestamp": "2026-12-24T12:03:00Z", "message": {"id": "m3", "usage": uso(7, 3, 0, 0)}},
        ])
        self.assertEqual(self.responde("--efeito", "nada", "parei").returncode, 0)
        self.assertEqual(self.linhas()[0]["tokens"], 135 + 10)

    def test_sem_transcript_tokens_e_null_nunca_zero(self):
        self.ordem_escrita("S", HORA)
        self.assertEqual(self.responde("--efeito", "nada", "parei").returncode, 0)
        self.assertIsNone(self.linhas()[0]["tokens"])


def placar_json(caso):
    r = caso.roda(ORDENS, "placar", "--json")
    caso.assertEqual(r.returncode, 0, r.stderr)
    return json.loads(r.stdout), r


def linha(linhas, dia, tipo):
    achadas = [l for l in linhas if l["dia"] == dia and l["tipo"] == tipo]
    if len(achadas) != 1:
        raise AssertionError(f"linha {dia}/{tipo}: {len(achadas)} achadas")
    return achadas[0]


class Placar(Caso):
    def monta(self):
        """Histórico e pastas inventados: um dia (America/Sao_Paulo) cruza a meia-noite UTC."""
        def l(h, tipos, efeito, tokens, tarefa="301"):
            return {"hora_ordem": h, "hora_resposta": h, "sessao": "A", "tarefa": tarefa, "tipos": tipos,
                    "motivos": [], "resposta": "x", "efeito": efeito, "tokens": tokens}
        linhas = [
            l("2026-12-24T12:00:00Z", ["parado"], "ajudou", 100),
            l("2026-12-24T13:00:00Z", ["parado"], "nada", None),
            l("2026-12-24T14:00:00Z", ["tempo"], "atrapalhou", 50),
            l("2026-12-25T02:30:00Z", ["tempo", "mesma-falha"], "ajudou", 10),  # 23:30 de 24 em São Paulo
            l("2026-12-25T03:30:00Z", ["mesma-falha"], "nada", 0, tarefa="302"),  # 00:30 de 25 em São Paulo
        ]
        self.historico.parent.mkdir(parents=True, exist_ok=True)
        self.historico.write_text("".join(json.dumps(x, ensure_ascii=False) + "\n" for x in linhas))
        self.ordem_escrita("B", "2026-12-24T15:00:00Z", tarefa="301", motivo=MOTIVO_PARADO)  # sem .lida
        chamadas = self.vigia / "chamadas.jsonl"
        chamadas.write_text(json.dumps({"hora": "2026-12-24T12:00:30Z", "tarefa": "301", "custo": 0.04}) + "\n"
                            + json.dumps({"hora": "2026-12-24T18:00:00Z", "tarefa": "301", "custo": 0.05}) + "\n")

    def test_placar_por_dia_e_tipo_bate_com_o_historico(self):
        self.monta()
        dados, _ = placar_json(self)
        total = linha(dados, "2026-12-24", "total")
        self.assertEqual((total["ordens"], total["ajudou"], total["nada"], total["atrapalhou"], total["sem_resposta"]),
                         (5, 2, 1, 1, 1))  # conta cada ordem uma vez: 5, não 6 (tempo e mesma-falha na mesma ordem)
        self.assertEqual((total["tokens"], total["tokens_status"]), (160, "parcial"))
        self.assertAlmostEqual(total["custo_usd"], 0.09)
        parado = linha(dados, "2026-12-24", "parado")
        self.assertEqual((parado["ordens"], parado["ajudou"], parado["nada"], parado["sem_resposta"]), (3, 1, 1, 1))
        self.assertEqual(parado["tokens_status"], "parcial")
        self.assertIsNone(parado["custo_usd"])  # custo fica no total do dia, não repartido por tipo
        tempo = linha(dados, "2026-12-24", "tempo")
        self.assertEqual((tempo["ordens"], tempo["ajudou"], tempo["atrapalhou"], tempo["tokens"], tempo["tokens_status"]),
                         (2, 1, 1, 60, "ok"))
        dia25 = linha(dados, "2026-12-25", "total")
        self.assertEqual((dia25["ordens"], dia25["nada"], dia25["tokens"]), (1, 1, 0))

    def test_tokens_sem_dado_aparecem_como_sem_dado(self):
        self.historico.parent.mkdir(parents=True, exist_ok=True)
        self.historico.write_text(json.dumps({"hora_ordem": "2026-12-24T12:00:00Z", "hora_resposta": "2026-12-24T12:01:00Z",
                                              "sessao": "A", "tarefa": "301", "tipos": ["parado"], "motivos": [],
                                              "resposta": "x", "efeito": "nada", "tokens": None}) + "\n")
        dados, _ = placar_json(self)
        parado = linha(dados, "2026-12-24", "parado")
        self.assertIsNone(parado["tokens"])  # null, nunca zero
        self.assertEqual(parado["tokens_status"], "sem dado")
        self.assertIsNone(linha(dados, "2026-12-24", "total")["custo_usd"])  # sem chamadas no dia: sem custo, não zero

    def test_texto_do_placar_mostra_custo_e_sem_resposta(self):
        self.monta()
        r = self.roda(ORDENS, "placar")
        self.assertEqual(r.returncode, 0, r.stderr)
        self.assertIn("2026-12-24", r.stdout)
        self.assertIn("0,09", r.stdout)
        self.assertIn("sem resposta", r.stdout)
        self.assertIn("parcial", r.stdout)

    def test_linha_quebrada_no_historico_e_pulada_com_aviso(self):
        self.monta()
        with self.historico.open("a") as f:
            f.write("{isto não é json\n")
        r = self.roda(ORDENS, "placar", "--json")
        self.assertEqual(r.returncode, 0, r.stderr)
        self.assertIn("AVISO", r.stderr)
        dados = json.loads(r.stdout)
        self.assertEqual(linha(dados, "2026-12-24", "total")["ordens"], 5)


if __name__ == "__main__":
    unittest.main()
