"""Só especialista: o hook recusa a chamada de agente genérico, e só ela (regra do dono, 23/12/2026)."""
import json
import os
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
TRAVA = RAIZ / "bin/so_especialista.py"
SEGREDO = "TEXTO-DO-PEDIDO-QUE-NAO-SE-ANOTA"


def entrada(nome, *aliases):
    return {"nome": nome, "aliases": list(aliases), "especialidade": "x", "categoria": "c", "fonte": "f", "escreve": False}


class Trava(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.raiz = Path(tmp.name).resolve()
        self.casa, self.proj, self.bib = self.raiz / "casa", self.raiz / "casa/proj", self.raiz / "biblioteca"
        self.proj.mkdir(parents=True)
        self.bib.mkdir()
        self.reg = self.raiz / "estado/registro.jsonl"
        self.indice(entrada("code-reviewer", "agentspec:python:code-reviewer"), entrada("especialista-telas"))

    def indice(self, *linhas):
        (self.bib / "indice.jsonl").write_text("".join(json.dumps(x) + "\n" for x in linhas))

    def agente(self, pasta, nome, corpo="corpo"):
        arq = pasta / ".claude/agents/custom/arquivo.md"
        arq.parent.mkdir(parents=True, exist_ok=True)
        arq.write_text(f"---\nname: {nome}\ndescription: x\n---\n{corpo}\n")

    def cru(self, texto, **env):
        """Como o Claude Code chama: `python -I`, de outra pasta, com o evento na entrada padrão."""
        amb = {**os.environ, "HOME": str(self.casa), "AGENTES_DIR": str(self.bib), "SO_ESPECIALISTA_REGISTRO": str(self.reg), **env}
        r = subprocess.run([sys.executable, "-I", str(TRAVA)], input=texto, cwd="/", env=amb, text=True, capture_output=True, timeout=20)
        self.assertEqual(r.returncode, 0, r.stderr)  # código 2 barraria a ferramenta: a trava nunca sai com erro
        self.assertNotIn("Traceback", r.stderr)
        return r.stdout

    def chama(self, tipo=None, ferramenta="Agent", pasta=None, **env):
        pedido = {"description": SEGREDO, "prompt": SEGREDO, **({} if tipo is None else {"subagent_type": tipo})}
        return self.cru(json.dumps({"session_id": "s-1", "hook_event_name": "PreToolUse", "cwd": str(pasta or self.proj),
                                    "tool_name": ferramenta, "tool_input": pedido}), **env)

    def motivo(self, saida):
        d = json.loads(saida)["hookSpecificOutput"]
        self.assertEqual((d["hookEventName"], d["permissionDecision"]), ("PreToolUse", "deny"))
        return d["permissionDecisionReason"]

    def anotado(self):
        return [json.loads(x) for x in self.reg.read_text().splitlines()] if self.reg.exists() else []

    def test_generico_e_recusado(self):
        for tipo in ("general-purpose", "claude", "Explore", "Plan", "fork", " General_Purpose ", "EXPLORE"):
            with self.subTest(tipo):
                self.assertIn(f"`{tipo}` é um agente genérico", self.motivo(self.chama(tipo)))

    def test_sem_tipo_e_recusado(self):
        for tipo in (None, "", "  "):
            with self.subTest(repr(tipo)):
                self.assertIn("sem `subagent_type`", self.motivo(self.chama(tipo)))

    def test_a_ferramenta_com_o_nome_antigo_tambem(self):
        self.motivo(self.chama("general-purpose", ferramenta="Task"))

    def test_nome_generico_nao_vira_especialista(self):
        # a biblioteca real tem um agente chamado `explore`, e um projeto pode criar um `Plan`: quem nasce é o genérico do Claude
        self.indice(entrada("explore"), entrada("code-reviewer"))
        self.agente(self.proj, "Plan")
        self.motivo(self.chama("Explore"))
        self.motivo(self.chama("Plan"))

    def test_especialista_da_biblioteca_passa(self):
        for tipo in ("code-reviewer", "agentspec:python:code-reviewer", "especialista-telas", "Code Reviewer"):
            with self.subTest(tipo):
                self.assertEqual(self.chama(tipo), "")
        self.assertEqual(self.anotado(), [])

    def test_especialista_do_projeto_e_do_computador_passa(self):
        self.agente(self.proj, '"conselheira-design"')
        self.agente(self.casa, "meu-revisor")
        dentro, fora = self.proj / "app/tela", self.raiz / "outra-pasta"
        dentro.mkdir(parents=True)
        fora.mkdir()
        self.assertEqual(self.chama("conselheira-design"), "")
        self.assertEqual(self.chama("conselheira-design", pasta=dentro), "")
        self.assertEqual(self.chama("meu-revisor", pasta=fora), "")
        self.motivo(self.chama("conselheira-design", pasta=fora))

    def test_desconhecido_e_recusado(self):
        self.agente(self.proj, "outro", corpo="name: inventado")  # citar no corpo não é definir,
        (self.proj / ".claude/agents/README.md").write_text("# Agentes\n\nExemplo:\n\nname: inventado\n")  # nem no README da pasta
        for tipo in ("inventado", "agentspec:README", "statusline-setup"):
            with self.subTest(tipo):
                self.assertIn(f"`{tipo}` não está na biblioteca", self.motivo(self.chama(tipo)))

    def test_leitor_de_pagina_passa(self):
        self.assertEqual(self.chama("web-fetch"), "")

    def test_outra_ferramenta_nao_e_com_ela(self):
        (self.bib / "indice.jsonl").unlink()
        self.assertEqual(self.chama("general-purpose", ferramenta="Bash"), "")
        self.assertEqual(self.anotado(), [])

    def test_a_recusa_ensina_o_caminho(self):
        for tipo in ("general-purpose", "inventado", None):
            m = self.motivo(self.chama(tipo))
            for trecho in ("subagent_type", "agentspec:python:code-reviewer", "cvg loop", "CVG_CLAUDE_AGENT", f"{RAIZ}/bin/agentes.py buscar"):
                self.assertIn(trecho, m)
            self.assertLess(len(m), 1200)

    def test_defeito_da_trava_deixa_passar_e_anota(self):
        for texto in ("", "{quebrado", "[]", "{}", '{"tool_name": "Agent"}'):
            with self.subTest(texto):
                self.assertEqual(self.cru(texto), "")
        self.assertEqual([x["decisao"] for x in self.anotado()], ["defeito"] * 5)
        self.assertTrue(all(x["erro"] and x["hora"].endswith("Z") for x in self.anotado()))

    def test_sem_biblioteca_so_o_generico_e_recusado(self):
        for estrago in ("", "{linha quebrada\n", None):
            with self.subTest(repr(estrago)):
                if estrago is None:
                    (self.bib / "indice.jsonl").unlink()
                else:
                    (self.bib / "indice.jsonl").write_text(estrago)
                self.reg.unlink(missing_ok=True)
                self.assertEqual(self.chama("agentspec:python:code-reviewer"), "")
                self.assertEqual([x["decisao"] for x in self.anotado()], ["defeito"])
                self.motivo(self.chama("general-purpose"))

    def test_a_recusa_fica_anotada_sem_o_pedido(self):
        self.chama("general-purpose")
        self.chama("inventado")
        linhas = self.anotado()
        self.assertEqual([(x["decisao"], x["tipo"], x["sessao"], x["pasta"]) for x in linhas],
                         [("recusa", "general-purpose", "s-1", str(self.proj)), ("recusa", "inventado", "s-1", str(self.proj))])
        self.assertNotIn(SEGREDO, self.reg.read_text())

    def test_sem_poder_anotar_a_recusa_vale(self):
        (self.raiz / "arquivo").write_text("")
        self.motivo(self.chama("general-purpose", SO_ESPECIALISTA_REGISTRO=str(self.raiz / "arquivo/x.jsonl")))

    def test_as_chamadas_reais_de_12_a_23_de_dezembro(self):
        # todos os tipos que este computador chamou, com a biblioteca de verdade
        real = {"AGENTES_DIR": str(RAIZ / "agentes")}
        certos = ("agentspec:python:code-reviewer", "agentspec:python:python-developer", "agentspec:cloud:supabase-specialist",
                  "claude-best-practices-specialist", "codebase-explorer", "cv-scorer", "transcritor-de-videos", "web-fetch")
        self.assertEqual([t for t in certos if self.chama(t, **real)], [])
        for t in ("general-purpose", "claude"):
            self.motivo(self.chama(t, **real))
        self.assertEqual([x["decisao"] for x in self.anotado()], ["recusa", "recusa"])


if __name__ == "__main__":
    unittest.main()
