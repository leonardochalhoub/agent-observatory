#!/usr/bin/env python3
"""F66: a folha diz o grupo `tipo-tamanho` antes de começar, e o fim o grava no medidor. Spec ilegível só avisa."""
import json, re, subprocess, sys, tempfile, unittest
from pathlib import Path

BIN = Path(__file__).resolve().parent
sys.path.insert(0, str(BIN))
import test_folha  # noqa: E402 (o módulo, não as classes: os testes dele não rodam aqui)
import os
os.environ["FABRICA_FACTORY_ROOTS"] = ""  # sem busca de factories na pasta pessoal (desempenho.py)

GRUPO = BIN / "grupo.py"
FORMA = re.compile(r"^(?:(?:banco|tela|dado|ferramenta|texto)-(?:XS|S|M)|sem-grupo)$")


def spec(effort="S", touches=(), creates=(), ident="T-20261224-grupo-teste"):
    def lista(nome, itens):
        return f"{nome}: []\n" if not itens else f"{nome}:\n" + "".join(f"  - {i}\n" for i in itens)
    return (f'---\nid: {ident}\ntitulo: "Teste do grupo"\neffort: {effort}\n'
            + lista("touches_paths", touches) + lista("creates_paths", creates) + "---\n\nCorpo.\n")


def grupo_de(texto):
    from grupo import grupo_da_spec  # noqa: E402 (importado aqui: sem o módulo, cada teste falha pelo motivo certo)
    return grupo_da_spec(texto)


def cli(arquivo):
    return subprocess.run([sys.executable, str(GRUPO), str(arquivo)], capture_output=True, text=True, timeout=30)


def linhas(texto, prefixo):
    return [l for l in texto.splitlines() if l.startswith(prefixo)]


def registra_executor(teste):
    """Parte com código tem WORKER no registro (R-6, conta-do-supervisor): a entrada do executor no estado da parte, como o fundo grava."""
    (arq,) = list(Path(teste.d, ".git/folha").glob("*.json"))
    e = json.loads(arq.read_text())
    e["executores"] = [{"pasta": "worker", "branch": "worker-branch", "modelo": "claude-haiku-5-5", "esforco": "high",
                        "especialista": "agentspec:python:python-developer", "sessao": None}]
    arq.write_text(json.dumps(e))


class Funcao(unittest.TestCase):
    """B-1 entrada: o grupo sai dos arquivos e do tamanho; B-3 colisao: os mesmos arquivos dão o mesmo grupo."""

    def test_tela_e_tamanho_do_effort(self):
        self.assertEqual(grupo_de(spec("S", touches=["components/Cartao.tsx"])), "tela-S")
        self.assertEqual(grupo_de(spec("XS", touches=["components/Cartao.tsx"])), "tela-XS")
        self.assertEqual(grupo_de(spec("M", touches=["lib/a.ts"])), "dado-M")

    def test_soma_dos_pesos_vence(self):
        # tela 2 + 2 = 4 contra banco 3: a maior soma ganha
        self.assertEqual(grupo_de(spec("S", touches=["components/A.tsx", "components/B.tsx", "db/001.sql"])), "tela-S")

    def test_empate_segue_a_ordem_banco_tela_dado_ferramenta_texto(self):
        self.assertEqual(grupo_de(spec("M", touches=["db/001.sql", "lib/a.ts", "lib/b.ts", "lib/c.ts"])), "banco-M")
        self.assertEqual(grupo_de(spec("S", touches=["components/x.tsx", "lib/a.ts", "lib/b.ts"])), "tela-S")
        self.assertEqual(grupo_de(spec("S", touches=["scripts/rodar.sh", "notas.md"])), "ferramenta-S")
        self.assertEqual(grupo_de(spec("S", touches=["notas.md"])), "texto-S")

    def test_caminhos_de_banco_e_criados_contam(self):
        self.assertEqual(grupo_de(spec("S", touches=["supabase/x.ts"])), "banco-S")
        self.assertEqual(grupo_de(spec("S", touches=["lib/a.ts"], creates=["components/B.tsx"])), "tela-S")

    def test_arquivo_de_teste_nao_conta(self):
        # se contassem, bin/test_x.py (ferramenta 1) venceria o docs (texto 0,4)
        self.assertEqual(grupo_de(spec("S", touches=["bin/test_x.py", "lib/a.test.ts", "tests/unit/a.ts", "docs/a.md"])), "texto-S")

    def test_contrato_so_de_teste(self):
        self.assertEqual(grupo_de(spec("S", touches=["e2e/casa.spec.ts"])), "tela-S")
        self.assertEqual(grupo_de(spec("S", touches=["tests/unit/a.spec.ts"])), "dado-S")

    def test_mesmos_arquivos_mesmo_grupo(self):
        a = spec("S", touches=["components/A.tsx", "lib/a.ts"], ident="T-20261224-um")
        b = spec("S", touches=["lib/a.ts", "components/A.tsx"], ident="T-20261224-dois")
        self.assertEqual(grupo_de(a), grupo_de(b))

    def test_spec_ilegivel_da_sem_grupo(self):
        self.assertEqual(grupo_de("isto não é um task-spec\n"), "sem-grupo")

    def test_cli_imprime_o_grupo(self):
        with tempfile.TemporaryDirectory() as t:
            arq = Path(t, "spec.md")
            arq.write_text(spec("S", touches=["components/Cartao.tsx"]))
            r = cli(arq)
            self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
            self.assertEqual(linhas(r.stdout, "GRUPO="), ["GRUPO=tela-S"])

    def test_spec_real_do_repositorio_tem_forma_valida(self):
        arquivos = sorted((BIN.parent / "tasks").glob("T-*.md"))
        self.assertGreaterEqual(len(arquivos), 5, "sem specs reais para conferir")
        fora = [(a.name, g) for a in arquivos if not FORMA.match(g := grupo_de(a.read_text(errors="replace")))]
        self.assertEqual(fora, [], "grupo fora da forma tipo-tamanho ou sem-grupo")


class Legado(unittest.TestCase):
    """B-2 legado: spec ilegível ou ausente dá sem-grupo e um AVISO; nunca recusa."""

    def test_cli_sem_grupo_com_aviso_e_saida_zero(self):
        with tempfile.TemporaryDirectory() as t:
            arq = Path(t, "spec.md")
            arq.write_text("isto não é um task-spec\n")
            r = cli(arq)
            self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
            self.assertEqual(linhas(r.stdout, "GRUPO="), ["GRUPO=sem-grupo"])
            self.assertTrue(linhas(r.stdout, "AVISO:"), r.stdout)

    def test_arquivo_inexistente_da_sem_grupo(self):
        with tempfile.TemporaryDirectory() as t:
            r = cli(Path(t, "nao-existe.md"))
            self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
            self.assertEqual(linhas(r.stdout, "GRUPO="), ["GRUPO=sem-grupo"])
            self.assertTrue(linhas(r.stdout, "AVISO:"), r.stdout)


class SemCaminhos(unittest.TestCase):
    """Spec legível sem caminhos (ou de outro formato de effort) dá sem-grupo calado: o AVISO é só para spec ilegível."""

    def test_sem_caminhos_nao_avisa(self):
        with tempfile.TemporaryDirectory() as t:
            arq = Path(t, "spec.md")
            arq.write_text(spec("S"))
            r = cli(arq)
            self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
            self.assertEqual(linhas(r.stdout, "GRUPO="), ["GRUPO=sem-grupo"])
            self.assertEqual(linhas(r.stdout, "AVISO:"), [], r.stdout)


class NaFolha(test_folha.Base):
    """B-4 tempo: o preflight imprime o grupo antes do inicio. B-5 falha: o fim grava `grupo` e nunca recusa por ele."""

    SPEC = spec("S", touches=["components/Cartao.tsx"], ident="T-20261224-s")

    def setUp(self):
        super().setUp()
        t = self.t.name
        self.env.update({"CVG_NASCIMENTOS": str(Path(t, "nascimentos.jsonl")), "TMPDIR": t,
                         "FABRICA_DESEMPENHO_DIR": str(Path(t, "desempenho")), "FABRICA_VAGAS_DIR": str(Path(t, "vagas"))})

    def test_preflight_imprime_o_grupo(self):
        self.commit("cvg/tasks/s.md", self.SPEC)
        r = self.run_folha("preflight", "cvg/tasks/s.md")
        self.assertEqual(linhas(r.stdout, "GRUPO="), ["GRUPO=tela-S"], r.stdout + r.stderr)

    def test_preflight_com_spec_ilegivel_so_avisa(self):
        self.commit("cvg/tasks/s.md", "isto não é um task-spec\n")
        r = self.run_folha("preflight", "cvg/tasks/s.md")
        self.assertEqual(linhas(r.stdout, "GRUPO="), ["GRUPO=sem-grupo"], r.stdout + r.stderr)
        self.assertTrue(linhas(r.stdout, "AVISO:"), r.stdout)
        self.assertFalse([l for l in linhas(r.stdout, "FALHA:") if "grupo" in l.lower()], r.stdout)

    def aceita(self):
        self.env.pop("FABRICA_JUIZ", None)
        self.commit("cvg/tasks/s.md", self.SPEC)
        self.run_folha("inicio", "cvg/tasks/s.md")
        base = self.git("rev-parse", "HEAD")
        self.commit("components/Cartao.tsx", "codigo\n")
        self.falso("taskspec", '[ $1 = handoff ] && { echo h > "$6"; exit 0; }\necho "accepted: true" >> cvg/tasks/s.md\necho ACCEPTED=1\n')
        self.falso("cvg", "echo CHECK_VERIFY=UPHELD\n")
        r = self.run_folha("aceite", "cvg/tasks/s.md", "--base", base, "--espera", "30")
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)

    def linha(self):
        return json.loads(Path(self.d, "factory/runs.jsonl").read_text().splitlines()[-1])

    def test_fim_grava_o_grupo(self):
        self.aceita()
        registra_executor(self)
        r = self.run_folha("fim", "cvg/tasks/s.md", "--aceita", "--notas", "executor haiku")
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertEqual(self.linha()["grupo"], "tela-S")

    def test_fim_com_spec_ilegivel_grava_sem_grupo_e_fecha(self):
        self.aceita()
        registra_executor(self)
        Path(self.d, "cvg/tasks/s.md").write_text("isto não é um task-spec\n")
        r = self.run_folha("fim", "cvg/tasks/s.md", "--aceita", "--notas", "executor haiku")
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertEqual(self.linha()["grupo"], "sem-grupo")


if __name__ == "__main__":
    unittest.main(verbosity=2)
