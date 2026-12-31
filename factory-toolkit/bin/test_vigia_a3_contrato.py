#!/usr/bin/env python3
"""A-3 da SPEC_F110_QUALQUER_MODELO v2: observação local, entrega preservada e relatório sem escrita."""
import json
import os
import stat
import subprocess
import sys
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo

import test_vigia as tv  # noqa: E402 — entrada mede e isolamento local
import test_vigia_chama as tc  # noqa: E402 — supervisor de modelo falso
from test_vigia_etapa import Base as EtapaBase  # noqa: E402 — etapa ativa e vencida


VIGIA = tv.VIGIA
FOLHA = VIGIA.with_name("folha.py")
DIA = "2026-12-26"


class EmissaoAcionavel(EtapaBase, tc.Chama):
    def registra_observacao_concorrente(self, env, observacao):
        """Inject another order at the response persistence boundary, with a no-read fallback.

        If the implementation replaces the observation ledger, the fixture appends
        just before that replacement. Append/history designs instead receive the
        second observation after the command. Assertions below concern only the
        durable records and exact response association.
        """
        hook = self.t / "sitecustomize"
        hook.mkdir()
        extra = self.t / "concurrent-observation.json"
        extra.write_text(json.dumps(observacao, ensure_ascii=False))
        (hook / "sitecustomize.py").write_text('''\
import atexit
import json
import os
from pathlib import Path

target = (Path(os.environ["FABRICA_VIGIA_DIR"]) / "observacoes.jsonl").resolve()
extra = json.loads(Path(os.environ["FAKE_CONCURRENT_OBSERVATION"]).read_text())
injected = False
replace = os.replace

def append_extra():
    global injected
    if injected:
        return
    target.parent.mkdir(parents=True, exist_ok=True)
    with target.open("a", encoding="utf-8") as stream:
        stream.write(json.dumps(extra, ensure_ascii=False) + "\\n")
    injected = True

def replace_with_interleaving(source, destination):
    if Path(destination).resolve() == target:
        append_extra()
    return replace(source, destination)

os.replace = replace_with_interleaving
atexit.register(append_extra)
''')
        env["FAKE_CONCURRENT_OBSERVATION"] = str(extra)
        env["PYTHONPATH"] = os.pathsep.join(
            part for part in (str(hook), env.get("PYTHONPATH", "")) if part
        )
        return env

    def prepara_etapa(self, tarefa, ordem):
        self.tarefa(tarefa)
        self.folha_de(20)
        testes = self.repo / "tests"
        testes.mkdir()
        (testes / "test_fixture.py").write_text("def test_fixture():\n    assert True\n")
        self.etapa(30, tela=True)
        self.comando("pytest tests/test_fixture.py")
        self.responde(ordem=ordem)
        self.assertIn("tempo", self.sinais()[tarefa], "o sinal continua detectado antes de filtrar a ordem")
        processo = self.roda()
        self.assertTrue(self.espera(lambda: self.claude_vezes() >= 1, 20), "esperava a decisão sintética")
        self.para(processo)

    def test_ordem_vaga_fica_registrada_como_filtravel_mas_e_enviada(self):
        vaga = "A etapa está demorando; acompanhe depois."
        self.prepara_etapa(841, vaga)
        self.assertTrue(self.md.exists(), "modo observação preserva a entrega existente")
        self.assertIn(vaga, self.texto())
        self.assertTrue(self.linhas()[0]["ordem"], "o simulador confirma que a ordem foi emitida")

        observacoes = self.vigia / "observacoes.jsonl"
        self.assertTrue(observacoes.exists(), "a decisão que seria filtrada fica registrada localmente")
        self.assertEqual(stat.S_IMODE(observacoes.stat().st_mode) & 0o077, 0,
                         "o registro local restringe leitura a quem executa o Vigia")
        linha = next(json.loads(l) for l in observacoes.read_text().splitlines()
                     if json.loads(l).get("sessao") == self.SESSAO)
        self.assertEqual(linha["texto_final"], vaga)
        self.assertTrue(linha["filtraria"])
        self.assertIsNone(linha["desfecho"])
        self.assertTrue(linha.get("hora_ordem", linha.get("hora")),
                        "cada observação precisa guardar a hora da ordem para associação exata")

        resposta = subprocess.run(
            [sys.executable, str(FOLHA), "ordem", "--efeito", "ajudou", "--causa", "necessaria",
             "--seguiu", "nao", "fixture concluiu a etapa"],
            env=self.ambiente(CLAUDE_CODE_SESSION_ID=self.SESSAO), capture_output=True, text=True, timeout=30,
        )
        self.assertEqual(resposta.returncode, 0, resposta.stderr)
        hora_ordem = linha.get("hora_ordem", linha.get("hora"))
        historico = [json.loads(l) for l in (self.vigia / "historico.jsonl").read_text().splitlines()]
        associada = [h for h in historico if h.get("sessao") == self.SESSAO
                     and h.get("hora_ordem") == hora_ordem]
        self.assertEqual(len(associada), 1)
        self.assertEqual(associada[0]["efeito"], "ajudou")

    def test_observacao_concorrente_nao_some_e_resposta_casa_sessao_e_hora(self):
        vaga = "A etapa está demorando; acompanhe depois."
        self.prepara_etapa(845, vaga)
        observacoes = self.vigia / "observacoes.jsonl"
        self.assertTrue(observacoes.is_file(), "a ordem inicial precisa entrar no registro local de observações")
        inicial = [json.loads(l) for l in observacoes.read_text().splitlines()]
        alvo = next(l for l in inicial if l.get("sessao") == self.SESSAO)
        chave_hora = "hora_ordem" if "hora_ordem" in alvo else "hora"
        hora_alvo = alvo[chave_hora]
        hora_concorrente = (datetime.fromisoformat(hora_alvo.replace("Z", "+00:00"))
                            + timedelta(seconds=1)).strftime("%Y-%m-%dT%H:%M:%SZ")
        concorrente = {
            "sessao": self.SESSAO,
            chave_hora: hora_concorrente,
            "tarefa": 845,
            "texto_final": "fixture: segunda ordem da mesma sessão",
            "filtraria": False,
            "desfecho": None,
        }
        env = self.registra_observacao_concorrente(
            self.ambiente(CLAUDE_CODE_SESSION_ID=self.SESSAO), concorrente,
        )
        resposta = subprocess.run(
            [sys.executable, str(FOLHA), "ordem", "--efeito", "ajudou", "--causa", "necessaria",
             "--seguiu", "nao", "fixture concluiu a etapa"],
            env=env, capture_output=True, text=True, timeout=30,
        )
        self.assertEqual(resposta.returncode, 0, resposta.stderr)

        finais = [json.loads(l) for l in observacoes.read_text().splitlines()]
        identidades = [(l.get("sessao"), l.get("hora_ordem", l.get("hora"))) for l in finais]
        self.assertIn((self.SESSAO, hora_alvo), identidades,
                      "a observação respondida continua registrada")
        self.assertIn((self.SESSAO, hora_concorrente), identidades,
                      "a observação anexada durante o registro do desfecho não se perde")
        self.assertEqual(len(identidades), len(set(identidades)), "cada hora de ordem identifica uma observação")

        historico = [json.loads(l) for l in (self.vigia / "historico.jsonl").read_text().splitlines()]
        respostas_alvo = [h for h in historico if h.get("sessao") == self.SESSAO
                          and h.get("hora_ordem") == hora_alvo]
        self.assertEqual(len(respostas_alvo), 1)
        self.assertEqual(respostas_alvo[0]["efeito"], "ajudou")

        local = datetime.fromisoformat(hora_alvo.replace("Z", "+00:00")).astimezone(
            ZoneInfo("America/Sao_Paulo"))
        relatorio = subprocess.run(
            [sys.executable, str(VIGIA), "replay", "--dia", local.date().isoformat(), "--json"],
            env=self.ambiente(), capture_output=True, text=True, timeout=60,
        )
        self.assertEqual(relatorio.returncode, 0, relatorio.stderr)
        conta = json.loads(relatorio.stdout)
        self.assertEqual(
            (conta["total"], conta["casos_casados"], conta["ordens_emitidas"],
             conta["filtraveis"], conta["ajudou_perdidas"]),
            (1, 1, 1, 1, 1),
            "o desfecho ajuda só a observação da mesma sessão e hora, não a concorrente",
        )

    def test_corte_concreto_preserva_cobranca_da_etapa(self):
        self.prepara_etapa(842, "Corte a suíte de telas desta rodada.")
        texto = self.texto()
        self.assertIn("motivo: passou do previsto", texto)
        self.assertIn("Corte a suíte de telas desta rodada.", texto)


class ParadaConcreta(tv.Caso):
    SESSAO = "supervisor-a3-stalled-fixture"

    def test_sinal_de_parado_sem_alvo_e_medido_e_calado_com_a_parada(self):
        tarefa = 843
        self.estimativa(tarefa, tv.ha(minutes=10), sessao=self.SESSAO)
        self.item(tarefa)
        self.parado_sem_atividade(tv.ha(minutes=5))
        self.assertEqual(self.sinais(), {tarefa: ["parado"]})

        self.ciclos(2)
        self.assertFalse((self.vigia / "ordens" / f"{self.SESSAO}.md").exists(), "sem alvo com nome não há ordem")
        ordem = self.ordem()
        self.assertIn("Agora: ninguém está trabalhando nela desde", ordem)
        self.assertIn("motivo: 2 min ou mais sem nada novo", ordem)


class ReplaySomenteLeitura(tv.Caso):
    def evento(self, tarefa, efeito, tipo, minuto, filtraria=None):
        hora = f"2026-12-26T15:{minuto:02d}:00Z"
        historico = {
            "hora_ordem": hora, "hora_resposta": f"2026-12-26T15:{minuto:02d}:30Z",
            "sessao": f"session-a3-{tarefa}", "tarefa": tarefa,
            "tipos": [tipo], "motivos": ["fixture " + tipo],
            "resposta": "fixture response", "efeito": efeito, "tokens": None,
        }
        observacao = None if filtraria is None else {
            "hora_ordem": hora, "sessao": f"session-a3-{tarefa}", "tarefa": tarefa,
            "texto_final": "fixture order text", "filtraria": filtraria,
            "desfecho": efeito,
        }
        return historico, observacao

    def test_relatorio_agrega_casos_casados_e_ajuda_filtravel_sem_escrever(self):
        eventos = [
            self.evento(901, "ajudou", "tempo", 1, True),
            self.evento(902, "ajudou", "tempo", 2, False),
            self.evento(903, "nada", "parado", 3, True),
            self.evento(904, "ajudou", "tempo", 4),
        ]
        historico = self.vigia / "historico.jsonl"
        observacoes = self.vigia / "observacoes.jsonl"
        self.vigia.mkdir(parents=True)
        historico.write_text("".join(json.dumps(h, ensure_ascii=False) + "\n" for h, _ in eventos))
        observacoes.write_text("".join(json.dumps(o, ensure_ascii=False) + "\n" for _, o in eventos if o is not None))
        antes = {p.name: p.read_bytes() for p in self.vigia.iterdir() if p.is_file()}
        nomes_antes = sorted(p.name for p in self.vigia.iterdir())

        resultado = subprocess.run(
            [sys.executable, str(VIGIA), "replay", "--dia", DIA, "--json"],
            env=self.ambiente(), capture_output=True, text=True, timeout=60,
        )
        self.assertEqual(resultado.returncode, 0, resultado.stderr)
        conta = json.loads(resultado.stdout)
        self.assertEqual(
            (conta["total"], conta["casos_casados"], conta["ordens_emitidas"],
             conta["filtraveis"], conta["ajudou_perdidas"]),
            (4, 3, 3, 2, 1),
        )
        self.assertEqual(sorted(p.name for p in self.vigia.iterdir()), nomes_antes)
        self.assertEqual({p.name: p.read_bytes() for p in self.vigia.iterdir() if p.is_file()}, antes)


if __name__ == "__main__":
    import unittest

    unittest.main(verbosity=2)
