import os, subprocess, sys, tempfile, unittest
from pathlib import Path

SCRIPT = Path(__file__).resolve().parent / "ciclo_preflight.py"


def spec(ident, status, creates, supersedes="(none)", touches=("lib/b.ts",)):
    lista = "".join(f"  - {c}\n" for c in creates) if creates else ""
    toca = "".join(f"  - {c}\n" for c in touches)
    return (f"---\nid: {ident}\nstatus: {status}\nsupersedes: {supersedes}\ntouches_paths:\n{toca}"
            f"creates_paths:{'' if creates else ' []'}\n{lista}---\n")


class CicloPreflight(unittest.TestCase):
    """Caso loja-aurora google-wallet c2: ciclo 1 criou lib/a.ts, parou e foi marcado `superseded`."""

    def setUp(self):
        t = tempfile.TemporaryDirectory()
        self.addCleanup(t.cleanup)
        self.d = Path(t.name)
        Path(self.d, "cvg/tasks/parked").mkdir(parents=True)
        Path(self.d, "lib").mkdir()
        Path(self.d, "lib/a.ts").write_text("x")  # criado pelo ciclo 1, já no branch

    def roda(self, c1_status, c2_creates, c2_texto=None):
        Path(self.d, "cvg/tasks/parked/T-1.md").write_text(spec("T-1", c1_status, ["lib/a.ts"]))
        Path(self.d, "cvg/tasks/T-1-c2.md").write_text(
            c2_texto or spec("T-1-c2", "ready", c2_creates, "T-1", ("lib/a.ts", "lib/b.ts")))
        return subprocess.run([sys.executable, str(SCRIPT), "cvg/tasks/T-1-c2.md", "."], cwd=self.d,
                              text=True, capture_output=True)

    def test_superseded_e_creates_repetido_recusam(self):
        r = self.roda("superseded", ["lib/a.ts"])
        self.assertEqual(r.returncode, 1)
        self.assertIn("STATUS_INVALIDO: T-1.md", r.stdout)
        self.assertIn("CREATES_JA_EXISTE: lib/a.ts", r.stdout)

    def test_parked_e_touches_passam(self):
        r = self.roda("parked", [])
        self.assertEqual((r.returncode, r.stdout.strip()), (0, "ok"))

    def test_variacoes_de_yaml(self):
        texto = ("---\nid: T-1-c2\nstatus: 'ready' # ok\nsupersedes: \"T-1\" # c1\n"
                 "touches_paths: [lib/b.ts]\ncreates_paths: ['lib/a.ts'] # do c1\n---\n")
        r = self.roda("parked", [], texto)
        self.assertEqual(r.returncode, 1)
        self.assertNotIn("STATUS_INVALIDO", r.stdout)
        self.assertIn("CREATES_JA_EXISTE: lib/a.ts", r.stdout)

    def test_delimitador_so_em_linha_propria(self):
        texto = ("---\nid: T-1-c2\nstatus: ready # ---\nsupersedes: T-1\n"
                 "creates_paths: [lib/a.ts]\n---")  # sem quebra de linha no fim
        r = self.roda("parked", [], texto)
        self.assertEqual(r.returncode, 1)
        self.assertNotIn("STATUS_INVALIDO", r.stdout)
        self.assertIn("CREATES_JA_EXISTE: lib/a.ts", r.stdout)

    def test_status_vazio_recusa_sem_quebrar(self):
        r = self.roda("", [])
        self.assertEqual(r.returncode, 1)
        self.assertIn("STATUS_INVALIDO: T-1.md tem status None", r.stdout)

    def test_symlink_pendurado_existe(self):
        Path(self.d, "lib/link.ts").symlink_to("gerado-no-build.ts")
        r = self.roda("parked", ["lib/link.ts"])
        self.assertIn("CREATES_JA_EXISTE: lib/link.ts", r.stdout)

    def test_creates_novo_passa(self):
        self.assertEqual(self.roda("parked", ["lib/nova.ts"]).returncode, 0)

    # loja-aurora docs-readme-automate-c2: o aceite compara caminho literal; a imagem criada virou BLAST_RADIUS
    def test_curinga_em_creates_recusa(self):
        for c in ("docs/img/automate-*.jpg", "docs/img/automate-?.jpg", "docs/img/automate-[12].jpg"):
            with self.subTest(c=c):
                r = self.roda("parked", [c])
                self.assertEqual(r.returncode, 1)
                self.assertIn(f"CURINGA_EM_PATHS: creates_paths tem {c!r}; liste os caminhos exatos", r.stdout)

    def test_curinga_em_touches_recusa(self):
        texto = spec("T-1-c2", "ready", ["lib/nova.ts"], "T-1", ("lib/a.ts", "lib/**/*.ts"))
        r = self.roda("parked", [], texto)
        self.assertEqual(r.returncode, 1)
        self.assertIn("CURINGA_EM_PATHS: touches_paths tem 'lib/**/*.ts'; liste os caminhos exatos", r.stdout)
        self.assertNotIn("creates_paths tem", r.stdout)

    def test_caminhos_exatos_e_rota_do_next_passam(self):
        criados = ["docs/img/automate-1.jpg", "app/api/ingest/bank/[token]/route.ts",
                   "app/[[...slug]]/page.tsx", "pages/posts/[id].tsx", "app/[...todos]/page.tsx"]
        texto = spec("T-1-c2", "ready", criados, "T-1", ("lib/a.ts", "app/runs/[id]/[passo]/route.ts"))
        r = self.roda("parked", [], texto)
        self.assertEqual((r.returncode, r.stdout.strip()), (0, "ok"))


class BindPreflight(unittest.TestCase):
    """Caso loja-aurora carteira-google-c2: o contrato (cvg/execution) foi commitado antes do spec."""

    def setUp(self):
        t = tempfile.TemporaryDirectory()
        self.addCleanup(t.cleanup)
        self.d = Path(t.name)
        self.git("init", "-q")
        Path(self.d, "cvg/tasks").mkdir(parents=True)
        Path(self.d, "cvg/execution/T-1-c2").mkdir(parents=True)
        Path(self.d, "README.md").write_text("x")
        self.git("add", "README.md")
        self.git("commit", "-qm", "base")
        Path(self.d, "cvg/tasks/T-1-c2.md").write_text(spec("T-1-c2", "ready", []))

    def git(self, *args):
        subprocess.run(["git", "-c", "user.name=t", "-c", "user.email=t@t", *args], cwd=self.d, check=True)

    def roda(self):
        return subprocess.run([sys.executable, str(SCRIPT), "--bind", "cvg/tasks/T-1-c2.md", "."], cwd=self.d,
                              text=True, capture_output=True)

    def test_contrato_commitado_sem_spec_recusa(self):
        Path(self.d, "cvg/execution/T-1-c2/AGENTS.task.md").write_text("contrato")
        self.git("add", "cvg/execution/T-1-c2/AGENTS.task.md")
        self.git("commit", "-qm", "contrato antes do spec")
        r = self.roda()
        self.assertEqual(r.returncode, 1)
        self.assertIn("SPEC_FORA_DO_HEAD: cvg/tasks/T-1-c2.md", r.stdout)
        self.assertIn("commite o spec, deixe `git status` limpo, rode o bind e só então commite cvg/execution",
                      r.stdout)

    def test_spec_commitado_e_arvore_limpa_passa(self):
        self.git("add", "cvg/tasks/T-1-c2.md")
        self.git("commit", "-qm", "spec")
        r = self.roda()
        self.assertEqual((r.returncode, r.stdout.strip()), (0, "ok"))

    def test_arvore_suja_recusa(self):
        self.git("add", "cvg/tasks/T-1-c2.md")
        self.git("commit", "-qm", "spec")
        Path(self.d, "cvg/tasks/_state.yaml").write_text("estado: novo")
        Path(self.d, "cvg/execution/T-1-c2/AGENTS.task.md").write_text("contrato")
        r = self.roda()
        self.assertEqual(r.returncode, 1)
        self.assertNotIn("SPEC_FORA_DO_HEAD", r.stdout)
        self.assertIn("ARVORE_SUJA", r.stdout)
        self.assertIn("cvg/tasks/_state.yaml", r.stdout)
        self.assertIn("cvg/execution/T-1-c2/AGENTS.task.md", r.stdout)

    def test_spec_alterado_apos_commit_recusa(self):
        self.git("add", "cvg/tasks/T-1-c2.md")
        self.git("commit", "-qm", "spec")
        Path(self.d, "cvg/tasks/T-1-c2.md").write_text(spec("T-1-c2", "in-progress", []))
        r = self.roda()
        self.assertEqual(r.returncode, 1)
        self.assertIn("ARVORE_SUJA", r.stdout)

    def test_raiz_dada_de_outro_diretorio(self):
        self.git("add", "cvg/tasks/T-1-c2.md")
        self.git("commit", "-qm", "spec")
        with tempfile.TemporaryDirectory() as fora:
            r = subprocess.run([sys.executable, str(SCRIPT), "--bind", "cvg/tasks/T-1-c2.md", str(self.d)],
                               cwd=fora, text=True, capture_output=True)
        self.assertEqual((r.returncode, r.stdout.strip()), (0, "ok"))

    def test_spec_fora_da_raiz_recusa_sem_quebrar(self):
        with tempfile.TemporaryDirectory() as fora:
            Path(fora, "T-9.md").write_text("x")
            r = subprocess.run([sys.executable, str(SCRIPT), "--bind", str(Path(fora, "T-9.md")), str(self.d)],
                               text=True, capture_output=True)
        self.assertEqual(r.returncode, 1)
        self.assertIn("SPEC_FORA_DA_RAIZ", r.stdout)

    def test_chamado_de_subpasta_da_raiz(self):
        self.git("add", "cvg/tasks/T-1-c2.md")
        self.git("commit", "-qm", "spec")
        Path(self.d, "bin").mkdir()
        r = subprocess.run([sys.executable, str(SCRIPT), "--bind", "cvg/tasks/T-1-c2.md", ".."],
                           cwd=Path(self.d, "bin"), text=True, capture_output=True)
        self.assertEqual((r.returncode, r.stdout.strip()), (0, "ok"))

    def commita_spec(self, creates, touches=("lib/b.ts",)):
        Path(self.d, "cvg/tasks/T-1-c2.md").write_text(spec("T-1-c2", "ready", creates, touches=touches))
        self.git("add", "cvg/tasks/T-1-c2.md")
        self.git("commit", "-qm", "spec")

    def test_nao_rastreado_nos_caminhos_recusa(self):
        self.commita_spec(["lib/nova.ts"], ("app/[id]/p.tsx",))
        for c in ("lib/nova.ts", "app/[id]/p.tsx"):
            Path(self.d, c).parent.mkdir(parents=True, exist_ok=True)
            Path(self.d, c).write_text("sobra")
        r = self.roda()
        self.assertEqual(r.returncode, 1)
        self.assertEqual(r.stdout.count("NAO_RASTREADO"), 2, r.stdout)

    def test_nao_rastreado_fora_dos_caminhos_passa(self):
        self.commita_spec(["lib/nova.ts"])
        Path(self.d, "outro.txt").write_text("x")
        self.assertEqual(self.roda().stdout.strip(), "ok")

    def test_nao_rastreado_no_worktree_principal_recusa(self):
        self.commita_spec(["lib/persistir"])
        with tempfile.TemporaryDirectory() as fora:
            wt = Path(fora, "wt")
            self.git("worktree", "add", "-q", "-b", "folha", str(wt))
            Path(self.d, "lib/persistir").mkdir(parents=True)
            Path(self.d, "lib/persistir/a.ts").write_text("sobra do c1")
            r = subprocess.run([sys.executable, str(SCRIPT), "--bind", "cvg/tasks/T-1-c2.md", "."], cwd=wt,
                               text=True, capture_output=True)
        self.assertEqual(r.returncode, 1, r.stdout + r.stderr)
        self.assertIn(f"NAO_RASTREADO: {self.d.resolve()}/lib/persistir/a.ts", r.stdout)

    def app(self, commita):
        app = Path(self.d, "apps/wallet")
        Path(app, "cvg/tasks").mkdir(parents=True)
        Path(app, "cvg/tasks/T-1-c2.md").write_text(spec("T-1-c2", "ready", []))
        self.git("add", "apps/wallet/cvg/tasks/T-1-c2.md" if commita else "cvg/tasks/T-1-c2.md")
        self.git("commit", "-qm", "spec")
        return subprocess.run([sys.executable, str(SCRIPT), "--bind", "cvg/tasks/T-1-c2.md", "."], cwd=app,
                              text=True, capture_output=True)

    def test_raiz_em_subpasta_do_repo(self):
        r = self.app(commita=True)  # o spec do app está no HEAD; o da raiz do repo, não
        self.assertEqual((r.returncode, r.stdout.strip()), (0, "ok"))

    def test_spec_da_raiz_do_repo_nao_mascara_o_do_app(self):
        r = self.app(commita=False)  # o da raiz do repo está no HEAD; o do app, não
        self.assertEqual(r.returncode, 1)
        self.assertIn("SPEC_FORA_DO_HEAD: cvg/tasks/T-1-c2.md", r.stdout)

    def test_spec_apagado_recusa_com_a_ordem(self):
        self.git("add", "cvg/tasks/T-1-c2.md")
        self.git("commit", "-qm", "spec")
        Path(self.d, "cvg/tasks/T-1-c2.md").unlink()
        r = self.roda()
        self.assertEqual(r.returncode, 1)
        self.assertIn("ARVORE_SUJA", r.stdout)
        self.assertIn("só então commite cvg/execution", r.stdout)

    def test_spec_inexistente_recusa_fora_do_head(self):
        Path(self.d, "cvg/tasks/T-1-c2.md").unlink()
        r = self.roda()
        self.assertEqual(r.returncode, 1)
        self.assertIn("SPEC_FORA_DO_HEAD: cvg/tasks/T-1-c2.md", r.stdout)

    def test_symlink_sem_commit_para_spec_commitado_recusa(self):
        self.git("add", "cvg/tasks/T-1-c2.md")
        self.git("commit", "-qm", "spec")
        Path(self.d, "T-link.md").symlink_to("cvg/tasks/T-1-c2.md")
        r = subprocess.run([sys.executable, str(SCRIPT), "--bind", "T-link.md", "."], cwd=self.d,
                           text=True, capture_output=True)
        self.assertEqual(r.returncode, 1)
        self.assertIn("SPEC_FORA_DO_HEAD: T-link.md", r.stdout)

    def test_raiz_explicita_vence_o_diretorio_atual(self):
        app = Path(self.d, "apps/wallet")
        Path(app, "cvg/tasks").mkdir(parents=True)
        Path(app, "cvg/tasks/T-1-c2.md").write_text(spec("T-1-c2", "ready", []))
        self.git("add", "apps/wallet/cvg/tasks/T-1-c2.md")
        self.git("commit", "-qm", "spec do app")  # o da raiz do repo segue sem commit
        r = subprocess.run([sys.executable, str(SCRIPT), "--bind", "cvg/tasks/T-1-c2.md", "../.."], cwd=app,
                           text=True, capture_output=True)
        self.assertEqual(r.returncode, 1)
        self.assertIn("SPEC_FORA_DO_HEAD: cvg/tasks/T-1-c2.md", r.stdout)

    def test_mudanca_staged_recusa(self):
        self.git("add", "cvg/tasks/T-1-c2.md")
        self.git("commit", "-qm", "spec")
        Path(self.d, "cvg/execution/T-1-c2/AGENTS.task.md").write_text("contrato")
        self.git("add", "cvg/execution/T-1-c2/AGENTS.task.md")  # no índice, sem commit
        r = self.roda()
        self.assertEqual(r.returncode, 1)
        self.assertIn("ARVORE_SUJA", r.stdout)
        self.assertIn("A  cvg/execution/T-1-c2/AGENTS.task.md", r.stdout)

    def test_spec_fora_de_cvg_alterado_recusa(self):
        Path(self.d, "tasks").mkdir()
        Path(self.d, "tasks/T-2.md").write_text(spec("T-2", "ready", []))
        self.git("add", "tasks/T-2.md", "cvg/tasks/T-1-c2.md")
        self.git("commit", "-qm", "specs")
        Path(self.d, "tasks/T-2.md").write_text(spec("T-2", "in-progress", []))
        r = subprocess.run([sys.executable, str(SCRIPT), "--bind", "tasks/T-2.md", "."], cwd=self.d,
                           text=True, capture_output=True)
        self.assertEqual(r.returncode, 1)
        self.assertNotIn("SPEC_FORA_DO_HEAD", r.stdout)
        self.assertIn(" M tasks/T-2.md", r.stdout)

    def test_falha_do_git_nao_vira_spec_fora_do_head(self):
        with tempfile.TemporaryDirectory() as fora:  # sem repositório: o git falha com 128
            Path(fora, "cvg/tasks").mkdir(parents=True)
            Path(fora, "cvg/tasks/T-1.md").write_text("x")
            r = subprocess.run([sys.executable, str(SCRIPT), "--bind", "cvg/tasks/T-1.md", fora],
                               text=True, capture_output=True, env={**os.environ, "GIT_CEILING_DIRECTORIES": fora})
        self.assertEqual(r.returncode, 1)
        self.assertIn("GIT_FALHOU", r.stdout)
        self.assertNotIn("SPEC_FORA_DO_HEAD", r.stdout)

    def test_repo_sem_commit_recusa_fora_do_head(self):
        with tempfile.TemporaryDirectory() as novo:
            subprocess.run(["git", "init", "-q", novo], check=True)
            Path(novo, "cvg/tasks").mkdir(parents=True)
            Path(novo, "cvg/tasks/T-1.md").write_text("x")
            r = subprocess.run([sys.executable, str(SCRIPT), "--bind", "cvg/tasks/T-1.md", novo],
                               text=True, capture_output=True)
        self.assertEqual(r.returncode, 1)
        self.assertIn("SPEC_FORA_DO_HEAD", r.stdout)

    def test_sujeira_fora_de_cvg_nao_conta(self):
        self.git("add", "cvg/tasks/T-1-c2.md")
        self.git("commit", "-qm", "spec")
        Path(self.d, "README.md").write_text("mudou")
        self.assertEqual(self.roda().returncode, 0)


if __name__ == "__main__":
    unittest.main()
