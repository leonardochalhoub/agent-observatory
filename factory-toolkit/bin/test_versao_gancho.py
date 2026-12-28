#!/usr/bin/env python3
"""Contrato do gancho da versão da Factory (SPEC F88, anexo B itens 4 e 5): `factory/versao.sh <x.y.z>`.

Hermético: um repositório de mentira numa pasta temporária, sem rede, sem nada fora dela. A entrega já escreve a
linha da versão e o histórico antes de chamar o gancho (versao_da_factory); o gancho só confere e atualiza os
contadores do alto dos README.
"""
import os, shutil, subprocess, sys, tempfile, unittest
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
GANCHO = RAIZ / "factory/versao.sh"
LEIAME, ESCRITA, NOMES = RAIZ / "bin/leiame.py", RAIZ / "bin/escrita.py", RAIZ / "bin/nomes.json"

# README em português e espanhol, com a linha de versão e a linha dos números do alto, como a Factory escreve.
PT_FIX = ("# Factory de teste\n\n**Versão 2.3.19** · 25/12/2026 · [o que mudou](CHANGELOG.md)\n\n"
          "`🤖 3 agentes` · `📚 2 lições`\n\n## Uso\n\nUma linha de texto.\n")
ES_FIX = ("# Factory de prueba\n\n**Versión 2.3.19** · 25/12/2026 · [qué cambió](CHANGELOG.md)\n\n"
          "`🤖 3 agentes` · `📚 2 lecciones`\n\n## Uso\n\nUna línea de texto.\n")

# Como a entrega deixa os README antes do gancho: a versão nova já escrita, contadores de mentira (7 e 9).
ANTES = {
    "README.md": "**Versão 2.3.19** · 25/12/2026 · [o que mudou](CHANGELOG.md)\n\n`🤖 7 agentes` · `📚 9 lições`\n",
    "README.en.md": "**Version 2.3.19** · 25/12/2026 · [what changed](CHANGELOG.md)\n\n`🤖 7 agents` · `📚 9 lessons`\n",
    "README.es.md": "**Versión 2.3.19** · 25/12/2026 · [qué cambió](CHANGELOG.md)\n\n`🤖 7 agentes` · `📚 9 lecciones`\n",
}
# Com 3 agentes e 2 lições na fixture, o gancho troca só os números.
DEPOIS = {
    "README.md": ANTES["README.md"].replace("7 agentes", "3 agentes").replace("9 lições", "2 lições"),
    "README.en.md": ANTES["README.en.md"].replace("7 agents", "3 agents").replace("9 lessons", "2 lessons"),
    "README.es.md": ANTES["README.es.md"].replace("7 agentes", "3 agentes").replace("9 lecciones", "2 lecciones"),
}


class Gancho(unittest.TestCase):
    def setUp(self):
        t = tempfile.TemporaryDirectory(); self.addCleanup(t.cleanup); self.d = Path(t.name)
        (self.d / "tmp").mkdir(); (self.d / "home").mkdir()
        self.env = {**os.environ, "TMPDIR": str(self.d / "tmp"), "HOME": str(self.d / "home"),
                    "PYTHONIOENCODING": "utf-8"}
        self.repo = self.d / "repo"; self.repo.mkdir()

    def montar(self, agentes=("a", "b", "c"), licoes=("001-a.md", "002-b.md"), leiame=None, indice=None):
        for nome, texto in ANTES.items():
            (self.repo / nome).write_text(texto, encoding="utf-8")
        if agentes is not None:
            (self.repo / "agentes").mkdir(exist_ok=True)
            (self.repo / "agentes/indice.jsonl").write_text(
                indice if indice is not None else "".join(f'{{"id": "{x}"}}\n' for x in agentes), encoding="utf-8")
        if licoes is not None:
            pasta = self.repo / "skills/factory-licoes/licoes"; pasta.mkdir(parents=True, exist_ok=True)
            for nome in licoes:
                (pasta / nome).write_text("lição\n", encoding="utf-8")
        if leiame is not None:
            (self.repo / "bin").mkdir(exist_ok=True)
            (self.repo / "bin/leiame.py").write_text(leiame, encoding="utf-8")

    def roda(self, versao="2.3.19"):
        self.assertTrue(GANCHO.exists(), "factory/versao.sh não existe: o gancho da versão nasce nesta folha")
        r = subprocess.run(["bash", str(GANCHO), versao], cwd=self.repo, env=self.env, encoding="utf-8",
                           capture_output=True, timeout=60)
        self.rc, self.saida = r.returncode, r.stdout + r.stderr
        return r.returncode

    def textos(self):
        return {nome: (self.repo / nome).read_text(encoding="utf-8") for nome in ANTES}

    def test_leiame_que_recusa_para_o_gancho_e_nenhum_numero_muda(self):  # B-1
        self.montar(leiame="import sys\nsys.exit(3)\n")
        self.assertNotEqual(self.roda(), 0, self.saida)
        self.assertEqual(self.textos(), ANTES, "o gancho mexeu nos README antes de a conferência passar")

    def test_leiame_aprovado_deixa_o_gancho_trocar_os_numeros(self):  # B-1, B-3
        self.montar(leiame="import sys\nsys.exit(0)\n")
        self.assertEqual(self.roda(), 0, self.saida)
        self.assertEqual(self.textos(), DEPOIS)

    def test_sem_leiame_pula_a_conferencia_e_troca_so_os_numeros_nos_tres_idiomas(self):  # B-2, B-3
        self.montar()
        self.assertEqual(self.roda(), 0, self.saida)
        self.assertEqual(self.textos(), DEPOIS, "troca além dos números, ou em idioma errado")

    def test_repetir_o_gancho_nao_muda_nada(self):  # B-4
        self.montar()
        self.assertEqual(self.roda(), 0, self.saida)
        primeira = self.textos()
        self.assertEqual(self.roda(), 0, self.saida)
        self.assertEqual(self.textos(), primeira)
        self.assertEqual(primeira, DEPOIS)

    def test_sem_agentes_nem_skills_nao_falha_e_nao_zera(self):  # B-5
        self.montar(agentes=None, licoes=None)
        self.assertEqual(self.roda(), 0, self.saida)
        self.assertEqual(self.textos(), ANTES, "zerou ou mexeu num número sem fonte")

    def test_indice_com_linha_em_branco_e_sem_quebra_final_conta_so_registros(self):  # entrada
        self.montar(indice='{"id": "a"}\n\n{"id": "b"}\n{"id": "c"}')  # sem quebra final, com linha em branco
        self.assertEqual(self.roda(), 0, self.saida)
        self.assertIn("🤖 3 agentes", self.textos()["README.md"])

    def test_leiame_aceita_readme_es_com_numeros_em_lecciones(self):  # B-6
        # Defeito de bin/leiame.py (task/leiame-base): ruido() não conhece **Versión, e NUMEROS não conhece lecciones.
        self.assertTrue(LEIAME.exists() and ESCRITA.exists() and NOMES.exists(),
                        "bin/leiame.py, bin/escrita.py e bin/nomes.json precisam estar nesta árvore")
        (self.repo / "bin").mkdir(exist_ok=True)
        for origem in (LEIAME, ESCRITA, NOMES):  # escrita.py lê nomes.json da própria pasta
            shutil.copy(origem, self.repo / "bin" / origem.name)
        (self.repo / "README.md").write_text(PT_FIX, encoding="utf-8")
        (self.repo / "README.es.md").write_text(ES_FIX, encoding="utf-8")
        (self.repo / "CHANGELOG.md").write_text("# O que mudou na Factory\n", encoding="utf-8")  # os README citam
        marca = subprocess.run([sys.executable, "bin/leiame.py", "marca", "es"], cwd=self.repo, env=self.env,
                               encoding="utf-8", capture_output=True, timeout=60)
        self.assertEqual(marca.returncode, 0, marca.stdout + marca.stderr)
        r = subprocess.run([sys.executable, "bin/leiame.py", "confere"], cwd=self.repo, env=self.env,
                           encoding="utf-8", capture_output=True, timeout=60)
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertIn("LEIAME=OK", r.stdout)


if __name__ == "__main__":
    unittest.main()
