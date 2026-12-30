"""F22 base-da-principal: todo projeto parte da Factory principal, sempre atualizada (dono, 22/12). O preflight recusa o que contraria isso."""
import os, subprocess, sys, tempfile, unittest
from pathlib import Path
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parent))
from test_folha import BASE, BOM, LIMITES, Base
import folha

RAIZ = Path(__file__).resolve().parent.parent
REGRAS = ".claude/rules/limites.md"

class Projeto(Base):
    def pre(self):
        self.commit("spec.md", BOM)
        return self.run_folha("preflight", "spec.md")

    def passa(self):
        r = self.pre()
        self.assertEqual((r.returncode, r.stdout.count("FALHA:")), (0, 0), r.stdout + r.stderr)

    def recusa(self, *trechos):
        r = self.pre()
        self.assertEqual(r.returncode, 1, r.stdout + r.stderr)
        self.assertEqual(r.stdout.count("FALHA:"), 1, r.stdout)  # só o motivo deste caso
        for t in trechos:
            self.assertIn(t, r.stdout)
        self.assertFalse(Path(self.d, ".git/folha/x.json").exists(), "o relógio não liga em folha recusada")


class Copia(Projeto):
    def test_projeto_limpo_passa(self):
        self.commit(".claude/skills/minha-skill/SKILL.md", "do projeto")  # skill própria, com outro nome
        self.commit("factory/runs.jsonl", "")
        self.passa()

    def test_copia_do_motor_ou_das_skills_e_recusada_mesmo_igual(self):
        self.commit(".agents/skills/task-loop/SKILL.md", (RAIZ / ".agents/skills/task-loop/SKILL.md").read_text())
        self.commit(".claude/skills/fabrica/SKILL.md", "x")
        self.commit(".claude/skills/factory-licoes/licoes/001.md", "x")
        self.recusa("3 arquivos copiados", ".agents/skills/task-loop", ".claude/skills/fabrica", ".claude/skills/factory-licoes")

    def test_copia_fora_do_git_nao_conta(self):
        self.commit(".gitignore", ".agents/\n")
        Path(self.d, ".agents/skills/task-loop").mkdir(parents=True)
        Path(self.d, ".agents/skills/task-loop/SKILL.md").write_text("x")
        self.passa()

    def test_o_repositorio_da_propria_factory_fica_de_fora(self):
        origem = subprocess.run(["git", "-C", str(RAIZ), "remote", "get-url", "origin"], capture_output=True, text=True).stdout.strip()
        self.assertTrue(origem, "este checkout da Factory não tem origin")
        self.git("remote", "add", "origin", origem)
        self.commit(".agents/skills/task-loop/SKILL.md", "x")
        self.passa()

    def test_kit_publicado_com_origem_no_git_passa(self):
        self.commit("factory-toolkit/ORIGEM.md", "origem do kit publicado pelo projeto")  # o kit é produto do projeto, não cópia
        self.commit("factory-toolkit/skills/factory/SKILL.md", "do kit")
        self.commit("factory-toolkit/skills/task-spec/SKILL.md", "do kit")
        self.passa()

    def test_kit_sem_origem_no_git_e_recusado(self):
        self.commit("factory-toolkit/skills/factory/SKILL.md", "do kit")
        self.recusa("1 arquivos copiados", "factory-toolkit/skills/factory")

    def test_origem_so_na_pasta_nao_isenta(self):
        self.commit(".gitignore", "factory-toolkit/ORIGEM.md\n")  # no disco, fora do git: o worktree nasce sem ele
        Path(self.d, "factory-toolkit").mkdir()
        Path(self.d, "factory-toolkit/ORIGEM.md").write_text("origem, fora do git")
        self.commit("factory-toolkit/skills/factory/SKILL.md", "do kit")
        self.recusa("1 arquivos copiados", "factory-toolkit/skills/factory")

    def test_copia_fora_da_raiz_com_o_kit_presente_e_recusada(self):
        self.commit("factory-toolkit/ORIGEM.md", "origem do kit publicado pelo projeto")
        self.commit("factory-toolkit/skills/factory/SKILL.md", "do kit")
        self.commit("docs/copia/skills/factory/SKILL.md", "copiada à mão")
        self.commit("outra/factory-toolkit/skills/task-spec/SKILL.md", "kit aninhado, não é o da raiz")
        self.recusa("2 arquivos copiados", "docs/copia/skills/factory", "outra/factory-toolkit/skills/task-spec")


class Catalogo(Projeto):
    def test_regra_de_fluxo_no_catalogo_e_recusada(self):
        self.commit("factory/catalog.yaml", "version: 1\nengines:\n  qwen: { role: executor }\nsubagent_defaults:\n  model: sonnet\n")
        self.recusa("engines e subagent_defaults", "vêm da Factory principal")

    def test_catalogo_so_com_especialista_passa(self):
        self.commit("factory/catalog.yaml", "# não copie engines:\nroles:\n  dominio:\n    - { agent: ana, origin: usuario, use: \"engines: x\" }\n")
        self.passa()


class Limites(Projeto):
    def test_sem_o_arquivo_no_git_e_recusado(self):
        self.git("rm", "-q", "--cached", REGRAS)
        self.commit(".gitignore", ".claude/\n")  # existe na pasta, mas o worktree nasce sem ele
        self.assertTrue(Path(self.d, REGRAS).exists())
        self.recusa(REGRAS, ".gitignore", "templates/limites.md")

    def test_uma_palavra_da_base_trocada_e_recusada(self):
        self.commit(REGRAS, LIMITES.replace(BASE[2], BASE[2].replace("MUST", "MUST quando der")))
        self.recusa(f"1 das {len(BASE)} regras da base", BASE[2])

    def test_modelo_por_preencher_e_recusado(self):
        self.commit(REGRAS, (RAIZ / "templates/limites.md").read_text())
        self.recusa("por preencher")

    def test_sem_escopo_ou_sem_regra_propria_e_recusado(self):
        for tira in ("Escopo: o repositório de teste.\n", "- MUST rodar sem rede.\n"):
            with self.subTest(tira):
                self.commit(REGRAS, LIMITES.replace(tira, ""))
                self.recusa("por preencher")


class Atualizada(Projeto):
    """Os clones da principal: ~/fabrica-uso (skills) e ~/fabrica (motor), aqui dois clones de teste."""
    def setUp(self):
        super().setUp()
        origem = Path(self.t.name, "origem.git")
        self.roda("init", "-q", "--bare", "-b", "main", str(origem))
        self.uso, self.motor = Path(self.t.name, "uso"), Path(self.t.name, "motor")
        self.roda("clone", "-q", str(origem), str(self.motor))
        self.roda("commit", "-q", "--allow-empty", "-m", "a", cwd=self.motor)
        self.roda("push", "-q", "origin", "HEAD:main", cwd=self.motor)
        self.roda("clone", "-q", str(origem), str(self.uso))
        self.roda("checkout", "-q", "--detach", "origin/main", cwd=self.uso)
        self.env["FABRICA_USO"] = os.pathsep.join((str(self.uso), str(self.motor)))

    def roda(self, *a, cwd=None):
        return subprocess.run(["git", *a], cwd=cwd, env=self.env, check=True, capture_output=True, text=True).stdout.strip()

    def publica(self):
        """Versão nova na principal, que o motor ainda não tem."""
        self.roda("commit", "-q", "--allow-empty", "-m", "b", cwd=self.uso)
        self.roda("push", "-q", "origin", "HEAD:main", cwd=self.uso)

    def test_os_dois_em_dia_passam(self):
        self.passa()

    def test_motor_atrasado_e_recusado_e_o_comando_dito_resolve(self):
        self.publica()
        comando = f"git -C {self.motor} merge --ff-only origin/main"
        self.recusa(str(self.motor), comando)
        subprocess.run(comando.split(), env=self.env, check=True, capture_output=True)
        self.assertEqual(self.run_folha("preflight", "spec.md").returncode, 0)
        self.assertEqual(self.roda("branch", "--show-current", cwd=self.motor), "main")  # segue no branch

    def test_motor_sujo_e_recusado_sem_consertar(self):
        (self.motor / "x.txt").write_text("à mão")
        self.recusa(f"{self.motor} sujo")
        self.assertTrue((self.motor / "x.txt").exists())

    def test_sem_a_variavel_fora_dos_clones_nao_confere_os_da_casa(self):
        self.publica()
        casa = Path(self.t.name, "casa")
        casa.mkdir()
        self.motor.rename(casa / "fabrica"), self.uso.rename(casa / "fabrica-uso")
        del self.env["FABRICA_USO"]
        self.env["HOME"] = str(casa)
        r = self.pre()
        self.assertNotIn(f"{casa}/fabrica", r.stdout, r.stderr)


class PastasEmUso(unittest.TestCase):
    """Sem FABRICA_USO: os clones da casa só entram quando a execução parte de um deles."""

    def pastas(self, principal, casa):
        with mock.patch.object(folha, "PRINCIPAL", principal), mock.patch.dict(os.environ, {"HOME": str(casa)}):
            os.environ.pop("FABRICA_USO", None)
            return folha.pastas_da_principal_em_uso()

    def test_clones_copia_e_outra_pasta(self):
        with tempfile.TemporaryDirectory() as d:
            casa, fora = Path(d, "casa"), Path(d, "fora")
            motor, uso = casa / "fabrica", casa / "fabrica-uso"
            for p in (motor, uso, fora, Path(d, "copia")):
                p.mkdir(parents=True)
            for principal in (motor, uso):
                self.assertEqual(self.pastas(principal, casa), [uso, motor, principal])
            self.assertEqual(self.pastas(fora, casa), [fora])
            Path(d, "copia", ".origem").write_text(str(motor))
            self.assertEqual(self.pastas(Path(d, "copia"), casa), [uso, motor, Path(d, "copia")])

    def test_copia_do_laco_guarda_a_origem(self):
        with tempfile.TemporaryDirectory() as d:
            copia, _ = folha.copia_da_factory(Path(d, "c"))
            self.assertEqual((copia / ".origem").read_text(), str(Path(folha.__file__).resolve().parent.parent))

if __name__ == "__main__":
    unittest.main()
