#!/usr/bin/env python3
"""Testes do instala_codex.py, sempre num HOME de mentira."""
import os
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

SCRIPT = Path(__file__).resolve().parent / "instala_codex.py"
SKILLS = ("factory", "factory-licoes", "task-spec", "factory-vigia")
INICIO = "<!-- fabrica-codex:inicio -->"
FIM = "<!-- fabrica-codex:fim -->"


def foto(raiz):
    """Tudo o que há sob a raiz: tipo, conteúdo ou alvo e hora de mudança."""
    estado = {}
    for pasta, pastas, arquivos in os.walk(raiz):
        for nome in pastas + arquivos:
            p = Path(pasta) / nome
            if p.is_symlink():
                estado[str(p)] = ("link", os.readlink(p))
            elif p.is_file():
                estado[str(p)] = ("arquivo", p.read_bytes(), p.stat().st_mtime_ns)
            else:
                estado[str(p)] = ("pasta",)
    return estado


class InstalaCodex(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.raiz = Path(tmp.name).resolve()
        self.home = self.raiz / "h"
        self.codex = self.home / ".codex"
        self.claude = self.home / ".claude" / "skills"
        self.agents = self.home / ".agents" / "skills"
        self.md = self.codex / "AGENTS.md"
        self.copias = self.home / ".local" / "state" / "fabrica" / "codex-copias"
        self.claude.mkdir(parents=True)
        for nome in SKILLS:
            self.skill(self.raiz / "src" / nome)
            (self.claude / nome).symlink_to(self.raiz / "src" / nome)

    def skill(self, pasta, texto="nova\n"):
        pasta.mkdir(parents=True, exist_ok=True)
        (pasta / "SKILL.md").write_text(texto)

    def roda(self, *args, codex_home=True):
        env = {**os.environ, "HOME": str(self.home)}
        env.pop("CODEX_HOME", None)
        if codex_home:
            env["CODEX_HOME"] = str(self.codex)
        return subprocess.run([sys.executable, str(SCRIPT), *args], env=env, capture_output=True, text=True)

    def ok(self, *args, **kw):
        r = self.roda(*args, **kw)
        self.assertEqual(r.returncode, 0, r.stderr)
        return r.stdout

    def recusa(self):
        antes = foto(self.raiz)
        r = self.roda()
        self.assertNotEqual(r.returncode, 0)
        self.assertTrue(r.stderr.strip())
        self.assertEqual(foto(self.raiz), antes)

    def guardado(self):
        (pasta,) = self.copias.iterdir()
        return pasta

    def test_instala_e_repete_sem_mudar(self):
        claude = foto(self.home / ".claude")
        src = foto(self.raiz / "src")
        self.ok()
        for nome in SKILLS:
            self.assertEqual(os.readlink(self.agents / nome), str(self.raiz / "src" / nome))
        texto = self.md.read_text()
        self.assertEqual((texto.count(INICIO), texto.count(FIM)), (1, 1))
        linha = ("| `Agent` com `subagent_type` (leitura, análise, revisão) | não há equivalente: "
                 "`worker-start` do Orca não carrega especialista, e o WORKER Claude aberto assim "
                 "recusa criar subagente. Leia você mesmo ou abra uma folha no `cvg loop` |")
        self.assertEqual([l for l in texto.splitlines() if "worker-start" in l], [linha])
        self.assertIn("\n\nMesmo um pedido pequeno passa pelo fluxo inteiro: SUPERVISOR registrado, "
                      "Task-Spec assinado, `cvg loop`, `folha.py aceite`. O SUPERVISOR não escreve o código. "
                      "As pastas temporárias que o `cvg` e o `folha.py` criam fazem parte do fluxo, mesmo "
                      "quando o pedido fala em pasta isolada.\n\nAs skills usam", texto)
        self.assertFalse(self.copias.exists())
        antes = foto(self.raiz)
        self.ok()
        self.assertEqual(foto(self.raiz), antes)
        self.assertEqual(foto(self.home / ".claude"), claude)
        self.assertEqual(foto(self.raiz / "src"), src)

    def test_codex_home_padrao(self):
        self.ok(codex_home=False)
        self.assertTrue(self.md.is_file())

    def test_origem_que_nao_e_link(self):
        (self.claude / "factory").unlink()
        self.skill(self.claude / "factory")
        self.ok()
        self.assertEqual(os.readlink(self.agents / "factory"), str(self.claude / "factory"))

    def test_origem_com_link_relativo(self):
        (self.claude / "factory").unlink()
        (self.claude / "factory").symlink_to("../../../src/factory")
        self.ok()
        self.assertTrue((self.agents / "factory" / "SKILL.md").samefile(self.raiz / "src" / "factory" / "SKILL.md"))

    def test_o_que_havia_vai_para_as_copias(self):
        self.skill(self.agents / "task-spec", "antiga\n")
        (self.agents / "factory").write_text("arquivo\n")
        (self.agents / "factory-vigia").symlink_to(self.raiz / "outro")
        self.ok()
        copia = self.guardado() / "skills"
        self.assertEqual((copia / "task-spec" / "SKILL.md").read_text(), "antiga\n")
        self.assertEqual((copia / "factory").read_text(), "arquivo\n")
        self.assertEqual(os.readlink(copia / "factory-vigia"), str(self.raiz / "outro"))
        for nome in SKILLS:
            self.assertEqual(os.readlink(self.agents / nome), str(self.raiz / "src" / nome))

    def test_agents_existente_e_preservado_e_copiado(self):
        self.codex.mkdir(parents=True)
        self.md.write_bytes(b"minha regra\r\nsem fim de linha")
        self.ok()
        self.assertTrue(self.md.read_bytes().startswith(b"minha regra\r\nsem fim de linha\n\n" + INICIO.encode()))
        self.assertEqual((self.guardado() / "AGENTS.md").read_bytes(), b"minha regra\r\nsem fim de linha")

    def test_bloco_velho_e_trocado(self):
        self.codex.mkdir(parents=True)
        self.md.write_text(f"antes\n{INICIO}\nvelho\n{FIM}\nmeio\n{INICIO}\noutro\n{FIM}\ndepois\n")
        self.ok()
        texto = self.md.read_text()
        self.assertEqual(texto.count(INICIO), 1)
        self.assertNotIn("velho", texto)
        self.assertTrue(texto.startswith(f"antes\n{INICIO}\n## Factory"))
        self.assertTrue(texto.endswith(f"{FIM}\nmeio\n\ndepois\n"))

    def test_ensaio_nao_muda_nada(self):
        self.skill(self.agents / "task-spec", "antiga\n")
        self.codex.mkdir(parents=True)
        self.md.write_text("minha regra\n")
        antes = foto(self.raiz)
        saida = self.ok("--ensaio")
        self.assertIn("faria: mover", saida)
        self.assertIn("faria: gravar", saida)
        self.assertEqual(foto(self.raiz), antes)

    def test_origem_sem_skill_md_recusa(self):
        self.skill(self.agents / "task-spec", "antiga\n")
        (self.raiz / "src" / "factory-vigia" / "SKILL.md").unlink()
        self.recusa()

    def test_marcador_quebrado_recusa(self):
        self.codex.mkdir(parents=True)
        for texto in (f"{INICIO}\nsem fim\n", f"sem início\n{FIM}\n"):
            self.md.write_text(texto)
            self.recusa()

    def test_nao_escreve_no_claude_por_link(self):
        (self.home / ".claude" / "CLAUDE.md").write_text("regras\n")
        self.codex.mkdir(parents=True)
        self.md.symlink_to(self.home / ".claude" / "CLAUDE.md")
        self.recusa()
        self.md.unlink()
        self.agents.parent.mkdir()
        self.agents.symlink_to(self.claude)
        self.recusa()

    def test_nao_le_credencial_nem_config_por_link(self):
        self.codex.mkdir(parents=True)
        for nome in ("auth.json", "config.toml"):
            (self.codex / nome).write_text("segredo\n")
            self.md.unlink(missing_ok=True)
            self.md.symlink_to(self.codex / nome)
            self.recusa()

    def test_nao_move_a_origem_do_claude(self):
        (self.claude / "factory").unlink()
        self.skill(self.agents / "factory")
        (self.claude / "factory").symlink_to(self.agents / "factory")
        self.recusa()


if __name__ == "__main__":
    unittest.main()
