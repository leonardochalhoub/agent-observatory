#!/usr/bin/env python3
"""Contrato de bin/entrega.py: git de verdade contra um remoto local e um `gh` falso no PATH."""
import json, os, subprocess, sys, tempfile, unittest
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
ENTREGA = RAIZ / "bin/entrega.py"

GH = r'''#!/usr/bin/env python3
import json, os, subprocess, sys
arq = os.environ["FAKE_GH"]; e = json.load(open(arq)); a = sys.argv[1:]; e["chamadas"].append(a)
def git(d, *x): return subprocess.check_output(["git", "-C", d, *x], text=True).strip()
def salva(): json.dump(e, open(arq, "w"))
if a[:2] == ["pr", "view"]:
    if not e["pr"]:
        salva(); sys.exit("no pull requests found for branch")
    e["vistas"] += 1
    if e["mover_main_na_vista"] == e["vistas"]:
        o = e["outro"]; git(o, "pull", "-q"); open(o + "/novo.txt", "w").write("x\n")
        git(o, "add", "novo.txt"); git(o, "commit", "-qm", "main andou"); git(o, "push", "-q")
    rollup = e["checks"][0] if len(e["checks"]) == 1 else e["checks"].pop(0)
    sha = git(e["remoto"], "rev-parse", e["pr"]["branch"])
    print(json.dumps({"number": 7, "state": e["pr"]["state"], "isDraft": False, "headRefOid": sha,
                      "mergeable": "MERGEABLE", "baseRefName": e.get("base_pr", "main"), "statusCheckRollup": rollup,
                      "body": e["pr"].get("body", "")}))
elif a[:2] == ["api", "--paginate"]:
    sha = a[-1].split("/")[-2]
    print(json.dumps([[{"merged_at": "2026-12-27T00:00:00Z", "merge_commit_sha": e.get("prs", {}).get(sha, "")}]]))
elif a[:2] == ["pr", "create"]:
    e["base_pr"] = a[a.index("--base") + 1]
    e["pr"] = {"branch": a[a.index("--head") + 1], "state": "OPEN", "body": open(a[a.index("--body-file") + 1]).read()}
    print("https://exemplo/pull/7")
elif a[:2] == ["pr", "edit"]:
    e["pr"]["body"] = open(a[a.index("--body-file") + 1]).read()
elif a[:2] == ["pr", "merge"]:
    e["merges"].append(a); e["pr"]["state"] = "MERGED"
elif a[:2] != ["pr", "ready"]:
    salva(); sys.exit("gh falso: comando inesperado " + " ".join(a))
salva()
'''


def check(conclusao, status="COMPLETED"):
    return [{"__typename": "CheckRun", "name": "ci", "status": status, "conclusion": conclusao}]


VERDE, VERMELHO, PENDENTE = check("SUCCESS"), check("FAILURE"), check("", "IN_PROGRESS")
SO_STATUS = [{"__typename": "StatusContext", "context": "vercel", "state": "SUCCESS"}]
SPEC_NAO = "---\nid: T-0\nstatus: ready\nsigned_off: false\n---\n# Spec\n"
SPEC_OK = "---\nid: T-0\nstatus: ready\nsigned_off: true\n---\n# Spec\n"
SPEC_ACEITO = SPEC_OK.replace("status: ready", "status: ready\naccepted: true\ntouches_paths: [a.txt, b.txt, escondido.txt]")
LINHA = json.dumps({"task_id": "T-0", "titulo": "Tarefa zero", "accepted": True}) + "\n"


def pacote(v, dep="2.0.0"):
    return f'{{\n  "name": "app",\n  "version": "{v}",\n  "dependencies": {{"x": "{dep}"}}\n}}\n'


def lock(v, dep="2.0.0"):
    return (f'{{\n  "name": "app",\n  "version": "{v}",\n  "lockfileVersion": 3,\n  "packages": {{\n    "": {{\n'
            f'      "name": "app",\n      "version": "{v}"\n    }},\n    "node_modules/x": {{\n'
            f'      "version": "{dep}"\n    }}\n  }}\n}}\n')


class Base(unittest.TestCase):
    ci = True
    base = "main"

    def setUp(self):
        t = tempfile.TemporaryDirectory(); self.addCleanup(t.cleanup); d = Path(t.name)
        self.remoto, self.w, self.outro = d / "r.git", d / "w", d / "outro"
        (d / "bin").mkdir(); gh = d / "bin/gh"; gh.write_text(GH); gh.chmod(0o755)
        self.estado = d / "gh.json"
        self.env = {**os.environ, "PATH": f"{d / 'bin'}:{os.environ['PATH']}", "FAKE_GH": str(self.estado), "FABRICA_AGORA_DIR": str(d / "agora"),
                    "GIT_AUTHOR_NAME": "t", "GIT_AUTHOR_EMAIL": "t@t", "GIT_COMMITTER_NAME": "t",
                    "GIT_COMMITTER_EMAIL": "t@t", "GIT_CONFIG_GLOBAL": "/dev/null"}
        self.sh(d, "init", "-q", "--bare", "-b", self.base, str(self.remoto))
        self.sh(d, "clone", "-q", str(self.remoto), str(self.w))
        arquivos = {"package.json": pacote("1.0.0"), "package-lock.json": lock("1.0.0"), "a.txt": "a\n",
                "factory/versao.sh": 'echo "$1" > release.txt\n', "cvg/tasks/T-0.md": SPEC_NAO}
        if self.ci:
            arquivos[".github/workflows/ci.yml"] = "on: pull_request\n"
        self.commit(self.w, "base", arquivos)
        self.sh(self.w, "push", "-q", "origin", self.base)
        self.sh(d, "clone", "-q", str(self.remoto), str(self.outro))
        self.sh(self.w, "switch", "-qc", "feat")
        self.ramo()
        self.gh(checks=[PENDENTE, VERDE])

    def ramo(self):
        """Commits da folha: o spec assinado vem antes do código, e o aceite depois, como a Factory faz."""
        self.commit(self.w, "spec", {"cvg/tasks/T-0.md": SPEC_OK})
        self.commit(self.w, "feat", {"a.txt": "da folha\n"})
        self.commit(self.w, "aceite", {"cvg/tasks/T-0.md": SPEC_ACEITO, "factory/runs.jsonl": LINHA})

    def sh(self, onde, *a):
        return subprocess.check_output(["git", "-C", str(onde), *a], env=self.env, text=True).strip()

    def commit(self, onde, msg, arquivos):
        for nome, texto in arquivos.items():
            f = onde / nome; f.parent.mkdir(parents=True, exist_ok=True); f.write_text(texto)
        self.sh(onde, "add", *arquivos); self.sh(onde, "commit", "-qm", msg)

    def na_main(self, arquivos):
        self.commit(self.outro, "outro", arquivos); self.sh(self.outro, "push", "-q", "origin", self.base)

    def gh(self, checks, mover=0):
        self.estado.write_text(json.dumps({"pr": None, "checks": checks, "chamadas": [], "merges": [], "vistas": 0,
                                           "mover_main_na_vista": mover, "outro": str(self.outro), "remoto": str(self.remoto)}))

    def roda(self, *extra):
        r = subprocess.run([sys.executable, str(ENTREGA), "--bump", "patch", "--intervalo", "0.05",
                            "--espera-checks", "1", "--limite", "30", *extra],
                           cwd=self.w, env=self.env, text=True, capture_output=True, timeout=90)
        self.saida = r.stdout + r.stderr
        self.g = json.loads(self.estado.read_text())
        return r.returncode

    def roda_spec(self):
        r = subprocess.run([sys.executable, str(ENTREGA), "--so-spec"], cwd=self.w, env=self.env, text=True,
                           capture_output=True, timeout=90)
        self.saida = r.stdout + r.stderr
        return r.returncode

    def parou(self, *pedacos):
        self.assertEqual(self.roda(), 1, self.saida)
        self.assertIn("ENTREGA=PAROU", self.saida)
        for p in pedacos:
            self.assertIn(p, self.saida)
        self.assertEqual(self.g["merges"], [])
        self.assertFalse((self.w / ".git/rebase-merge").exists(), "rebase deixado no meio")

    def entregou(self, versao):
        self.assertEqual(self.roda(), 0, self.saida)
        self.assertIn("ENTREGA=OK", self.saida)
        self.assertEqual(len(self.g["merges"]), 1)
        sha = self.sh(self.remoto, "rev-parse", "feat")
        m = self.g["merges"][0]
        self.assertEqual(m[m.index("--match-head-commit") + 1], sha)
        self.assertEqual((self.w / "package.json").read_text(), pacote(versao))
        self.assertEqual((self.w / "package-lock.json").read_text(), lock(versao))
        self.assertEqual((self.w / "release.txt").read_text(), versao + "\n")
        self.sh(self.w, "fetch", "-q")
        self.sh(self.w, "merge-base", "--is-ancestor", f"origin/{self.base}", "HEAD")


class Entrega(Base):
    def test_caminho_feliz_espera_o_ci_e_mergeia(self):
        self.entregou("1.0.1")

    def test_check_vermelho_nunca_mergeia(self):
        self.gh([PENDENTE, VERMELHO]); self.parou("ci")

    def test_verde_uma_vez_e_depois_vermelho_nao_mergeia(self):
        self.gh([VERDE, VERMELHO]); self.parou()

    def test_conflito_so_de_versao_resolve_e_sobe_acima_da_main(self):
        self.commit(self.w, "versao minha", {"package.json": pacote("1.0.1"), "package-lock.json": lock("1.0.1")})
        self.na_main({"package.json": pacote("1.1.0"), "package-lock.json": lock("1.1.0")})
        self.entregou("1.1.1")

    def test_conflito_de_codigo_para_sem_publicar(self):
        self.na_main({"a.txt": "da main\n"}); self.parou("a.txt")
        self.assertEqual(self.sh(self.remoto, "branch", "--list", "feat"), "")

    def test_conflito_em_versao_de_dependencia_para(self):
        self.commit(self.w, "dep minha", {"package-lock.json": lock("1.0.0", "3.0.0")})
        self.na_main({"package-lock.json": lock("1.0.0", "4.0.0")}); self.parou("package-lock.json")

    def test_main_andou_durante_o_ci_refaz_e_mergeia(self):
        self.gh([PENDENTE, VERDE], mover=1); self.entregou("1.0.1")
        self.assertTrue((self.w / "novo.txt").exists())

    def test_sem_check_do_ci_para(self):
        self.gh([SO_STATUS]); self.parou()

    def test_arvore_suja_para(self):
        (self.w / "a.txt").write_text("sujo\n"); self.parou()

    def test_commit_alheio_no_branch_remoto_nao_e_sobrescrito(self):
        self.sh(self.w, "push", "-q", "origin", "feat")
        self.sh(self.outro, "fetch", "-q"); self.sh(self.outro, "switch", "-q", "feat")
        self.commit(self.outro, "alheio", {"alheio.txt": "y\n"}); self.sh(self.outro, "push", "-q", "origin", "feat")
        sha = self.sh(self.remoto, "rev-parse", "feat"); self.parou()
        self.assertEqual(self.sh(self.remoto, "rev-parse", "feat"), sha)


class ComentarioEntrega(Base):
    def test_opcao_invalida_para_antes_de_push(self):
        rc = self.roda("--comentario-entrega", "Mudança: \nProva: ok\nFora do escopo: nada\nLink: https://exemplo.invalid")
        self.assertEqual(rc, 1)
        self.assertIn("comentário de entrega inválido", self.saida)
        self.assertEqual(self.g["merges"], [])
        self.assertEqual(self.sh(self.remoto, "branch", "--list", "feat"), "")


class SemCI(Base):
    ci = False

    def test_repo_sem_workflow_mergeia_sem_check(self):
        self.gh([[]]); self.entregou("1.0.1")


class OutraBase(Base):
    def test_branch_nascido_de_outra_base_para_sem_publicar(self):
        self.sh(self.outro, "switch", "-qc", "painel-v1")
        self.commit(self.outro, "painel", {"p.txt": "p\n"}); self.sh(self.outro, "push", "-q", "origin", "painel-v1")
        self.sh(self.w, "fetch", "-q"); self.sh(self.w, "rebase", "-q", "origin/painel-v1")
        self.parou("painel-v1")
        self.assertEqual(self.sh(self.remoto, "branch", "--list", "feat"), "")

    def test_pr_com_outra_base_nao_mergeia(self):
        self.sh(self.w, "push", "-q", "origin", "feat")
        e = json.loads(self.estado.read_text()); e["pr"] = {"branch": "feat", "state": "OPEN"}; e["base_pr"] = "painel-v1"
        self.estado.write_text(json.dumps(e)); self.parou("painel-v1")


class SemSpec(Base):
    """Código de produto sem Task-Spec assinado antes: recusa antes do push (falha de 2026-12-22, escola-aurora)."""

    def ramo(self):
        self.commit(self.w, "feat", {"a.txt": "da folha\n"})

    def test_codigo_sem_spec_para_sem_publicar(self):
        self.parou(self.sh(self.w, "rev-parse", "HEAD")[:7], "a.txt")
        self.assertEqual(self.sh(self.remoto, "branch", "--list", "feat"), "")
        self.assertFalse(any(c[:2] == ["pr", "create"] for c in self.g["chamadas"]))

    def test_so_spec_recusa_sem_publicar(self):
        self.assertEqual(self.roda_spec(), 1, self.saida)
        self.assertIn("ENTREGA=PAROU", self.saida)
        self.assertEqual(self.sh(self.remoto, "branch", "--list", "feat"), "")


class SpecDepois(Base):
    def ramo(self):
        self.commit(self.w, "feat", {"a.txt": "da folha\n"})
        self.commit(self.w, "spec", {"cvg/tasks/T-0.md": SPEC_OK})

    def test_spec_assinado_so_depois_do_codigo_para(self):
        self.parou("a.txt")


class SpecSemAssinatura(Base):
    def ramo(self):
        self.commit(self.w, "spec", {"cvg/tasks/T-0.md": SPEC_NAO + "rascunho\n"})
        self.commit(self.w, "feat", {"a.txt": "da folha\n"})

    def test_spec_sem_signed_off_true_para(self):
        self.parou("a.txt")


class SpecJaNaMain(Base):
    def ramo(self):
        self.na_main({"cvg/tasks/T-0.md": SPEC_OK})  # assinado antigo, já na main e não alterado no branch
        self.commit(self.w, "feat", {"a.txt": "da folha\n"})

    def test_spec_assinado_ja_na_main_sem_alteracao_nao_vale(self):
        self.parou("a.txt")


class SpecAntigoMudadoNaMain(Base):
    """O branch sai com spec assinado; a main mexe nele depois da saída. O branch não o alterou: não vale."""

    def ramo(self):
        self.sh(self.w, "switch", "-q", self.base)
        self.commit(self.w, "spec assinado na saída", {"cvg/tasks/T-0.md": SPEC_OK})
        self.sh(self.w, "push", "-q", "origin", self.base)
        self.sh(self.w, "switch", "-q", "-C", "feat")  # o branch nasce aqui, com o spec assinado
        self.sh(self.outro, "pull", "-q")
        self.na_main({"cvg/tasks/T-0.md": SPEC_OK + "# nota da main depois da saída\n"})
        self.commit(self.w, "feat", {"a.txt": "da folha\n"})

    def test_spec_antigo_que_a_main_mudou_depois_nao_vale(self):
        self.parou("a.txt")


class SoNaoProduto(Base):
    def ramo(self):
        self.commit(self.w, "notas", {"docs/nota.txt": "x\n", "README.md": "r\n", "tests/t.txt": "t\n"})

    def test_so_arquivo_que_nao_e_produto_passa_sem_spec(self):
        self.assertEqual(self.roda("--bump", "nenhum"), 0, self.saida)
        self.assertIn("ENTREGA=OK", self.saida)


class SemCvg(Base):
    """Fora de projeto da Fábrica (sem cvg/) a conferência não se aplica."""

    def ramo(self):
        self.commit(self.w, "feat", {"a.txt": "da folha\n"})
        self.sh(self.w, "rm", "-rq", "cvg"); self.sh(self.w, "commit", "-qm", "tira cvg")

    def test_sem_cvg_nao_se_aplica(self):
        self.entregou("1.0.1")


class ComFolha(Base):
    """A própria Factory (bin/folha.py): texto e catálogo são PR direto, sem spec antes; o motor precisa da prova."""

    def ramo(self):
        self.sh(self.w, "switch", "-q", self.base)
        self.commit(self.w, "vira a Factory", {"bin/folha.py": "x = 1\n"})
        self.sh(self.w, "push", "-q", "origin", self.base); self.sh(self.outro, "pull", "-q")
        self.sh(self.w, "switch", "-q", "-C", "feat")
        self.commit(self.w, "folha", {"a.txt": "da folha\n"})

    def test_com_bin_folha_nao_se_aplica(self):
        self.entregou("1.0.1")

    def test_motor_sem_tarefa_para(self):
        self.commit(self.w, "motor", {"bin/folha.py": "x = 2\n"}); self.parou("bin/folha.py", "--sem-tarefa")


class SoSpec(Base):
    def test_ok_com_spec_antes_do_codigo_nao_publica(self):
        self.assertEqual(self.roda_spec(), 0, self.saida)
        self.assertEqual(self.sh(self.remoto, "branch", "--list", "feat"), "")
        self.assertEqual(json.loads(self.estado.read_text())["chamadas"], [])

    def test_bump_continua_obrigatorio_sem_so_spec(self):
        r = subprocess.run([sys.executable, str(ENTREGA)], cwd=self.w, env=self.env, text=True,
                           capture_output=True, timeout=90)
        self.assertEqual(r.returncode, 2, r.stderr)


class MergeDaMain(Base):
    """Branch que já juntou a main, com o conflito resolvido no merge (escola-aurora, PR 143, 23/12/2026)."""

    ESTADO = "cvg/tasks/_state.yaml"

    def ramo(self):
        super().ramo()
        self.commit(self.w, "estado", {self.ESTADO: "da folha\n"})
        self.na_main({"a.txt": "da main\n", self.ESTADO: "da main\n"})
        self.junta_main({"a.txt": "das duas\n", self.ESTADO: "das duas\n"})

    def junta_main(self, resolucao):
        self.sh(self.w, "fetch", "-q")
        subprocess.run(["git", "-C", str(self.w), "merge", "-q", "--no-commit", "--no-ff", f"origin/{self.base}"],
                       env=self.env, capture_output=True)
        for nome, texto in resolucao.items():
            (self.w / nome).write_text(texto)
        self.sh(self.w, "add", *resolucao); self.sh(self.w, "commit", "-qm", "junta a main")

    def test_entrega_com_a_resolucao_do_merge(self):
        antes = self.sh(self.w, "rev-parse", "HEAD")
        self.entregou("1.0.1")
        self.assertEqual((self.w / "a.txt").read_text(), "das duas\n")
        self.assertEqual((self.w / self.ESTADO).read_text(), "das duas\n")
        self.sh(self.w, "merge-base", "--is-ancestor", antes, "HEAD")  # histórico não reescrito

    def test_main_andou_depois_do_merge_so_na_versao(self):
        self.commit(self.w, "versao minha", {"package.json": pacote("1.0.1"), "package-lock.json": lock("1.0.1")})
        self.na_main({"package.json": pacote("1.1.0"), "package-lock.json": lock("1.1.0")})
        self.entregou("1.1.1")

    def test_main_andou_durante_o_ci_junta_de_novo(self):
        self.gh([PENDENTE, VERDE], mover=1); self.entregou("1.0.1")
        self.assertTrue((self.w / "novo.txt").exists())

    def test_conflito_novo_para_sem_perder_trabalho(self):
        self.na_main({"a.txt": "da main de novo\n"})
        antes = self.sh(self.w, "rev-parse", "HEAD")
        self.parou("a.txt")
        self.assertEqual(self.sh(self.w, "rev-parse", "HEAD"), antes)
        self.assertEqual(self.sh(self.w, "status", "--porcelain"), "")
        self.assertFalse((self.w / ".git/MERGE_HEAD").exists(), "merge deixado no meio")
        self.assertEqual(self.sh(self.remoto, "branch", "--list", "feat"), "")


class CodigoNoMergeSemSpec(MergeDaMain):
    """Código de produto escrito dentro do merge continua exigindo spec assinado antes."""

    def ramo(self):
        self.commit(self.w, "nota", {"docs/nota.md": "n\n"})
        self.na_main({"b.txt": "b\n"})
        self.junta_main({"escondido.txt": "código novo\n"})

    test_entrega_com_a_resolucao_do_merge = test_main_andou_depois_do_merge_so_na_versao = None
    test_main_andou_durante_o_ci_junta_de_novo = test_conflito_novo_para_sem_perder_trabalho = None

    def test_para_sem_publicar(self):
        self.parou("escondido.txt", "sem spec")
        self.assertEqual(self.sh(self.remoto, "branch", "--list", "feat"), "")


class Integracao(Base):
    """A integração usa os mesmos repositórios locais e a borda GitHub falsa."""

    def integra(self, *opcoes):
        return self.roda("--integra-de", "feat", "--bump", "nenhum", *opcoes)

    def test_medidor_preserva_par_historico_com_conferencia_s_ausente_ou_presente(self):
        from entrega import MEDIDOR_INTEGRACAO, uniao_registro
        base = {"task_id": "T-279", "started_at": "2026-12-27T10:00:00Z",
                "ended_at": "2026-12-27T10:01:00Z", "accepted": True}
        legado = {**base, "conferencia_s": 12}
        atual = {**base, "conferencia_s": 14}
        # O campo opcional pode estar ausente em um histórico e presente no outro.
        for esquerda, direita in ((base, legado), (legado, base), (legado, atual)):
            lados = "".join(json.dumps(x) + "\n" for x in (esquerda, direita))
            resultado = uniao_registro(MEDIDOR_INTEGRACAO, lados, lados)
            self.assertEqual(len(resultado), 2)
            self.assertCountEqual(resultado.values(), [esquerda, direita])
        comum = {**base, "conferencia_s": 12}
        variante_ancestral = {**base, "conferencia_s": 10}
        variante_nova = {**base, "conferencia_s": 14}
        ancestral = "".join(json.dumps(x) + "\n" for x in (comum, variante_ancestral))
        lado_base = ancestral
        lado_origem = ancestral + json.dumps(variante_nova) + "\n"
        resultado = uniao_registro(MEDIDOR_INTEGRACAO, lado_base, lado_origem, ancestral=ancestral)
        self.assertCountEqual(resultado.values(), [comum, variante_ancestral, variante_nova])

    def test_medidor_preserva_multiplicidade_das_entradas_comuns(self):
        from entrega import MEDIDOR_INTEGRACAO, uniao_registro
        linha = {"task_id": "T-279", "started_at": "2026-12-27T10:00:00Z",
                 "ended_at": "2026-12-27T10:01:00Z", "conferencia_s": 12}
        texto = "".join(json.dumps(linha) + "\n" for _ in range(2))
        resultado = uniao_registro(MEDIDOR_INTEGRACAO, texto, texto)
        self.assertEqual(len(resultado), 2)

    def test_medidor_recusa_divergencia_bilateral_real_com_data_empatada(self):
        from entrega import MEDIDOR_INTEGRACAO, uniao_registro
        base = {"task_id": "T-279", "started_at": "2026-12-27T10:00:00Z",
                "ended_at": "2026-12-27T10:01:00Z", "conferencia_s": 12}
        esquerda = {**base, "conferencia_s": 13}
        direita = {**base, "conferencia_s": 14}
        with self.assertRaisesRegex(ValueError, "mesma data"):
            uniao_registro(MEDIDOR_INTEGRACAO, json.dumps(esquerda) + "\n",
                           json.dumps(direita) + "\n")

    def prepara_origem(self, com_pr=True):
        url = "https://github.com/factory/test.git"
        self.sh(self.w, "config", f"url.{self.remoto}.insteadOf", url)
        self.sh(self.w, "remote", "set-url", "origin", url)
        self.sh(self.w, "push", "-q", "origin", "feat")
        if com_pr:
            codigo = self.sh(self.w, "rev-parse", "HEAD^")
            aceite = self.sh(self.w, "rev-parse", "HEAD")
            estado = json.loads(self.estado.read_text())
            estado["prs"] = {codigo: aceite}
            self.estado.write_text(json.dumps(estado))
        self.sh(self.w, "switch", "-qc", "integracao", f"origin/{self.base}")

    def prepara_merge(self):
        self.sh(self.w, "fetch", "-q")
        self.sh(self.w, "merge", "--no-ff", "-qm", "integra origem", "origin/feat")

    def test_a1_sem_modo_integracao_base_errada_mantem_recusa(self):
        self.sh(self.outro, "switch", "-qc", "painel-v1")
        self.commit(self.outro, "painel", {"p.txt": "p\n"})
        self.sh(self.outro, "push", "-q", "origin", "painel-v1")
        self.sh(self.w, "fetch", "-q")
        self.sh(self.w, "rebase", "-q", "origin/painel-v1")
        self.parou("painel-v1")

    def test_a2_commit_de_produto_sem_pr_merged_para(self):
        self.prepara_origem(com_pr=False)
        self.prepara_merge()
        sha = self.sh(self.w, "rev-parse", "origin/feat^")
        self.assertEqual(self.integra(), 1, self.saida)
        self.assertIn(f"commit {sha[:7]} de produto sem PR", self.saida)

    def test_a2_commit_solto_no_meio_para_com_sha(self):
        self.prepara_origem()
        self.commit(self.w, "local não enviado", {"solto.txt": "não enviado\n"})
        sha = self.sh(self.w, "rev-parse", "HEAD")
        self.prepara_merge()
        self.assertEqual(self.integra(), 1, self.saida)
        self.assertIn(f"commit {sha[:7]} não está na origem", self.saida)

    def test_a3_merge_com_linha_extra_e_recusado(self):
        self.prepara_origem()
        self.prepara_merge()
        (self.w / "extra.txt").write_text("fora dos ramos\n")
        self.sh(self.w, "add", "extra.txt")
        self.sh(self.w, "commit", "--amend", "--no-edit")
        self.assertEqual(self.integra(), 1, self.saida)
        self.assertIn("introduz mudança fora da junção em `extra.txt`", self.saida)
        self.assertEqual(self.sh(self.remoto, "branch", "--list", "integracao"), "")

    def test_a3_conflito_resolvido_lista_arquivo(self):
        self.na_main({"a.txt": "main\n"})
        self.sh(self.w, "fetch", "-q")
        self.prepara_origem()
        r = subprocess.run(["git", "-C", str(self.w), "merge", "--no-commit", "--no-ff", "origin/feat"],
                           env=self.env, capture_output=True)
        self.assertEqual(r.returncode, 1)
        self.commit(self.w, "resolução", {"a.txt": "resolvido\n"})
        self.assertEqual(self.integra(), 1, self.saida)
        self.assertIn("`a.txt`", self.saida)

    def test_conflito_resolvido_sem_folha_para(self):
        """Uma resolução manual precisa de folha aceita vinculada ao merge real."""
        self.na_main({"a.txt": "main\n"})
        self.sh(self.w, "fetch", "-q")
        self.prepara_origem()
        r = subprocess.run(["git", "-C", str(self.w), "merge", "--no-commit", "--no-ff", "origin/feat"],
                           env=self.env, capture_output=True)
        self.assertEqual(r.returncode, 1)
        self.commit(self.w, "resolução sem folha", {"a.txt": "resolvido\n"})
        self.assertEqual(self.integra(), 1, self.saida)
        self.assertIn("a.txt", self.saida)

    def inicia_merge_conflitante(self, arquivos):
        self.na_main(arquivos)
        self.sh(self.w, "fetch", "-q")
        self.prepara_origem()
        r = subprocess.run(["git", "-C", str(self.w), "merge", "--no-commit", "--no-ff", "origin/feat"],
                           env=self.env, capture_output=True)
        self.assertEqual(r.returncode, 1)

    def prova_resolucao(self, caminhos):
        merge = self.sh(self.w, "rev-parse", "HEAD")
        ident = "T-20261227-resolve"
        arq = f"cvg/tasks/{ident}.md"
        spec = (f"---\nid: {ident}\nsigned_off: true\nsigned_off_sig: assinatura-teste\n"
                f"touches_paths: {json.dumps(caminhos)}\ncreates_paths: []\n---\n"
                f"## Merge de integração\n\n{merge}\n")
        self.commit(self.w, "assina resolução", {arq: spec})
        base = self.sh(self.w, "rev-parse", "HEAD")
        comum = self.w / ".git"
        recibo = comum / "cvg-recibos" / ident / "tentativa.json"
        recibo.parent.mkdir(parents=True)
        recibo.write_text(json.dumps({"subject": {"base_commit": base}}))
        marcador = comum / "folha" / "ja-passou" / f"{base}.json"
        marcador.parent.mkdir(parents=True)
        marcador.write_text(json.dumps({"commit": base, "rodou": []}))
        status = {"contract": "TaskStatus/v1", "task_id": ident,
                  "authorization": {"tier": 1, "verification": "verified", "stale": False},
                  "acceptance": {"accepted": True, "record_matches": True}}
        taskspec = self.estado.parent / "bin/taskspec"
        taskspec.write_text("#!/usr/bin/env python3\nprint(" + repr(json.dumps(status)) + ")\n")
        taskspec.chmod(0o755)
        aceito = spec.replace("signed_off: true", "signed_off: true\naccepted: true\naccepted_tier: 1"
                             "\naccepted_attempt_id: tentativa")
        medidor = self.w / "factory/runs.jsonl"
        atual = medidor.read_text()
        self.commit(self.w, "aceite da resolução", {arq: aceito, "factory/runs.jsonl": atual + json.dumps(
            {"task_id": ident, "titulo": "Prova da resolução", "accepted": True}) + "\n"})
        return arq

    def test_conflito_resolvido_com_caminho_extra_na_folha_para(self):
        self.inicia_merge_conflitante({"a.txt": "main\n"})
        self.commit(self.w, "resolução", {"a.txt": "resolvido\n"})
        self.prova_resolucao(["a.txt", "extra.txt"])
        self.assertEqual(self.integra("--so-spec"), 1, self.saida)
        self.assertIn("cerca da folha precisa conter exatamente os conflitos `a.txt`", self.saida)

    def test_conflito_resolvido_com_linha_extra_fora_do_conflito_para(self):
        self.inicia_merge_conflitante({"a.txt": "main\n"})
        self.commit(self.w, "resolução com linha extra", {"a.txt": "resolvido\n", "extra.txt": "fora\n"})
        self.prova_resolucao(["a.txt"])
        self.assertEqual(self.integra("--so-spec"), 1, self.saida)
        self.assertIn("introduz mudança fora da junção em `extra.txt`", self.saida)

    def test_conflito_resolvido_com_perda_na_uniao_de_medidores_para(self):
        self.inicia_merge_conflitante({"a.txt": "main\n", "factory/runs.jsonl": LINHA.replace('"T-0"', '"lado-main"')})
        self.commit(self.w, "resolução perde registro", {"a.txt": "resolvido\n", "factory/runs.jsonl": LINHA})
        self.assertEqual(self.integra("--so-spec"), 1, self.saida)
        self.assertIn("factory/runs.jsonl: a resolução precisa conter exatamente a união", self.saida)

    def test_conflito_com_prova_e_uniao_exibidos_no_bloco(self):
        estado_lado_base = "tasks:\n- id: base\n"
        estado_lado_origem = "tasks:\n- id: origem\n"
        estado_unido = "tasks:\n- id: base\n- id: origem\n"
        self.commit(self.w, "estado origem", {"cvg/tasks/_state.yaml": estado_lado_origem})
        self.inicia_merge_conflitante({"a.txt": "main\n", "cvg/tasks/_state.yaml": estado_lado_base})
        self.commit(self.w, "resolução", {"a.txt": "resolvido\n", "cvg/tasks/_state.yaml": estado_unido})
        registro = json.loads(self.estado.read_text())
        origem = self.sh(self.w, "rev-parse", "origin/feat")
        registro["prs"] = {self.sh(self.w, "rev-parse", "origin/feat~2"): origem}
        self.estado.write_text(json.dumps(registro))
        arq = self.prova_resolucao(["cvg/tasks/_state.yaml", "a.txt"])
        self.assertEqual(self.integra("--so-spec"), 0, self.saida)
        self.assertIn(f"- `a.txt` — `{arq}`", self.saida)
        self.assertIn(f"- `cvg/tasks/_state.yaml` — `{arq}`", self.saida)
        self.assertEqual(self.sh(self.remoto, "branch", "--list", "integracao"), "")

    def test_conflito_src_sem_teste_ligado_para(self):
        src = "src/feature.ts"
        self.sh(self.w, "reset", "--hard", f"origin/{self.base}")
        self.commit(self.w, "spec", {"cvg/tasks/T-0.md": SPEC_OK})
        self.commit(self.w, "origem", {src: "export const ativo = true;\n"})
        self.commit(self.w, "aceite", {"cvg/tasks/T-0.md": SPEC_ACEITO.replace("a.txt", src), "factory/runs.jsonl": LINHA})
        self.inicia_merge_conflitante({src: "export const ativo = false;\n"})
        self.commit(self.w, "resolução", {src: "export const ativo = Boolean(1);\n"})
        self.prova_resolucao([src])
        self.assertEqual(self.integra("--so-spec"), 1, self.saida)
        self.assertIn(f"falta teste ligado e executado no aceite para {src}", self.saida)

    def test_a4_risco_sem_ok_espera(self):
        self.sh(self.w, "reset", "--hard", f"origin/{self.base}")
        spec = SPEC_ACEITO.replace("a.txt", "src/auth/login.ts")
        self.commit(self.w, "spec", {"cvg/tasks/T-0.md": SPEC_OK})
        self.commit(self.w, "login", {"src/auth/login.ts": "export const ativo = true;\n"})
        self.commit(self.w, "aceite", {"cvg/tasks/T-0.md": spec, "factory/runs.jsonl": LINHA})
        self.prepara_origem()
        self.prepara_merge()
        self.assertEqual(self.integra(), 3, self.saida)
        self.assertIn("ENTREGA=ESPERA", self.saida)
        self.assertEqual(self.g["merges"], [])

    def test_integracao_limpa_confere_sem_publicar(self):
        self.prepara_origem()
        self.na_main({"base.txt": "outro lado\n"})
        self.sh(self.w, "fetch", "-q")
        self.sh(self.w, "reset", "--hard", f"origin/{self.base}")
        self.prepara_merge()
        self.assertEqual(self.integra("--so-spec"), 0, self.saida)
        self.assertIn("procedência e merge conferidos", self.saida)
        self.assertEqual(self.sh(self.remoto, "branch", "--list", "integracao"), "")
        self.assertTrue(all(chamada[0] == "api" for chamada in self.g["chamadas"]))


class Skill(unittest.TestCase):
    def test_a_fabrica_aponta_para_o_script(self):
        t = (RAIZ / "skills/fabrica/SKILL.md").read_text()
        self.assertIn("bin/entrega.py", t)
        self.assertIn("run_in_background", t)
        self.assertIn("--so-spec", t)


class IdentidadeDoPasso(unittest.TestCase):
    """Correção 2.15.5: sem cabeçalho (caminho curto, repo público sem spec no ramo), o merge liga à sessão que roda a
    entrega; com cabeçalho, vale o supervisor dele."""

    def test_sem_cabecalho_vale_a_sessao_do_ambiente(self):
        sys.path.insert(0, str(RAIZ / "bin"))
        import entrega
        antes = os.environ.get("CLAUDE_CODE_SESSION_ID")
        os.environ["CLAUDE_CODE_SESSION_ID"] = "sessao-do-merge"
        try:
            self.assertEqual(entrega.identidade_do_passo(None), {"supervisor": "sessao-do-merge", "folha": None})
            cab = {"supervisor": "sessao-do-cabecalho", "folha": "T-20261229-x"}
            self.assertEqual(entrega.identidade_do_passo(cab), {"supervisor": "sessao-do-cabecalho", "folha": "T-20261229-x"})
        finally:
            if antes is None:
                os.environ.pop("CLAUDE_CODE_SESSION_ID", None)
            else:
                os.environ["CLAUDE_CODE_SESSION_ID"] = antes


if __name__ == "__main__":
    unittest.main()
