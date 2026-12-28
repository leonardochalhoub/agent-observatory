#!/usr/bin/env python3
"""Contrato da versão sozinha da Factory (SPEC F88: R-5 a R-9 e R-11; A-5 a A-9 e A-11).

Git de verdade contra um remoto local, um `gh` falso no PATH e nenhuma chamada à rede. Projeto com package.json segue
como hoje (R-11). Nada aqui grava fora da pasta temporária: TMPDIR, HOME e as pastas do medidor são próprias do teste.
"""
import json, os, re, subprocess, sys, tempfile, unittest
from datetime import datetime, timedelta, timezone
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
ENTREGA, LANCA, HOOK = RAIZ / "bin/entrega.py", RAIZ / "bin/lanca.py", RAIZ / "factory/versao.sh"
BRASILIA = timezone(timedelta(hours=-3))  # Brasília não tem horário de verão desde 2019
NOMES_README = ("README.md", "README.en.md", "README.es.md")  # README.md é o português de hoje (base)

GH = r'''#!/usr/bin/env python3
import json, os, subprocess, sys
arq = os.environ["FAKE_GH"]; e = json.load(open(arq, encoding="utf-8")); a = sys.argv[1:]; e["chamadas"].append(a)
def git(d, *x): return subprocess.check_output(["git", "-C", d, *x], text=True).strip()
def salva(): json.dump(e, open(arq, "w", encoding="utf-8"))
def mescla(branch):
    m = e["mesclador"]
    git(m, "fetch", "-q", "origin"); git(m, "checkout", "-q", "-B", "main", "origin/main")
    git(m, "merge", "-q", "--no-ff", "-m", "merge da entrega", f"origin/{branch}"); git(m, "push", "-q", "origin", "main")
def move_main():
    m, mv = e["mesclador"], e["mover"]
    git(m, "fetch", "-q", "origin"); git(m, "checkout", "-q", "-B", "main", "origin/main")
    for nome, texto in mv["arquivos"].items():
        with open(os.path.join(m, nome), "w", encoding="utf-8") as f: f.write(texto)
    git(m, "add", "-A"); git(m, "commit", "-qm", mv["msg"]); git(m, "push", "-q", "origin", "main")
    e["mover"] = None
if a[:2] == ["pr", "view"]:
    if not e["pr"]:
        salva(); sys.exit("no pull requests found for branch")
    e["vistas"] += 1
    if e["mover"] and e["mover"]["vista"] == e["vistas"]:
        move_main()
    rollup = e["checks"][0] if len(e["checks"]) == 1 else e["checks"].pop(0)
    sha = git(e["remoto"], "rev-parse", e["pr"]["branch"])
    print(json.dumps({"number": 7, "state": e["pr"]["state"], "isDraft": False, "headRefOid": sha,
                      "mergeable": "MERGEABLE", "baseRefName": "main", "statusCheckRollup": rollup,
                      "body": e["pr"].get("body", "")}))
elif a[:2] == ["pr", "create"]:
    e["pr"] = {"branch": a[a.index("--head") + 1], "state": "OPEN",
               "body": open(a[a.index("--body-file") + 1], encoding="utf-8").read()}
    print("https://exemplo/pull/7")
elif a[:2] == ["pr", "edit"]:
    e["pr"]["body"] = open(a[a.index("--body-file") + 1], encoding="utf-8").read()
elif a[:2] == ["pr", "merge"]:
    e["merges"].append(a); e["pr"]["state"] = "MERGED"; mescla(e["pr"]["branch"])
elif a[:2] == ["release", "list"]:
    print(json.dumps([{"tagName": t} for t in e["releases"]]))
elif a[:2] == ["release", "create"]:
    if e["recusa"]:
        e["recusa"] -= 1; salva(); sys.exit("HTTP 500: recusa simulada pelo teste")
    tag = a[2]
    e["releases"][tag] = {"target": a[a.index("--target") + 1], "title": a[a.index("--title") + 1],
                          "notas": open(a[a.index("--notes-file") + 1], encoding="utf-8").read(),
                          "latest": "--latest=false" not in a}
    print(f"https://exemplo/releases/tag/{tag}")
elif a[:2] != ["pr", "ready"]:
    salva(); sys.exit("gh falso: comando inesperado " + " ".join(a))
salva()
'''


def agora_br():
    return datetime.now(BRASILIA).strftime("%d/%m/%Y")


def readmes(v, nomes):
    dados = {"README.md": f"**Versão {v}** · 01/12/2026 · [o que mudou](CHANGELOG.md)\n",
             "README.en.md": f"**Version {v}** · 01/12/2026 · [what changed](CHANGELOG.md)\n",
             "README.es.md": f"**Versión {v}** · 01/12/2026 · [qué cambió](CHANGELOG.md)\n"}
    return {n: dados[n] for n in nomes}


def historico(entradas):
    """CHANGELOG: a mais nova primeiro; cada entrada é `## x.y.z · dd/mm/aaaa`, uma linha em branco e `- nota`."""
    return "# O que mudou na Factory\n\n" + "".join(f"## {v} · 01/12/2026\n\n- {n}\n\n" for v, n in entradas)


def spec(tarefa, codigo=(), aceita=False):
    fm = f"id: {tarefa}\nstatus: ready\nsigned_off: true\n"
    if aceita:
        fm += f"accepted: true\ntouches_paths: [{', '.join(codigo)}]\n"
    return f"---\n{fm}---\n# {tarefa}\n"


def pacote(v):
    return f'{{\n  "name": "app",\n  "version": "{v}"\n}}\n'


def lock(v):
    return (f'{{\n  "name": "app",\n  "version": "{v}",\n  "lockfileVersion": 3,\n  "packages": {{\n    "": {{\n'
            f'      "name": "app",\n      "version": "{v}"\n    }}\n  }}\n}}\n')


CHECK_VERDE = [{"__typename": "CheckRun", "name": "ci", "status": "COMPLETED", "conclusion": "SUCCESS"}]


class Base(unittest.TestCase):
    """Uma Factory de mentira: VERSION, três README, histórico, a hook da Factory e a origem limpa."""
    VERSAO = "2.3.18\n"
    READMES = NOMES_README
    HOOK_TEXTO = None  # None: a hook de RAIZ (factory/versao.sh), se existir; texto: a hook deste teste

    def setUp(self):
        t = tempfile.TemporaryDirectory(); self.addCleanup(t.cleanup); d = Path(t.name)
        for pasta in ("bin", "tmp", "home"):
            (d / pasta).mkdir()
        self.remoto, self.w, self.mesclador = d / "r.git", d / "w", d / "mesclador"
        (d / "bin/gh").write_text(GH, encoding="utf-8"); (d / "bin/gh").chmod(0o755)
        self.estado = d / "gh.json"
        self.env = {**os.environ, "PATH": f"{d / 'bin'}:{os.environ['PATH']}", "FAKE_GH": str(self.estado),
                    "TMPDIR": str(d / "tmp"), "HOME": str(d / "home"), "PYTHONIOENCODING": "utf-8",
                    "FABRICA_AGORA_DIR": str(d / "agora"), "FABRICA_DESEMPENHO_DIR": str(d / "desempenho"),
                    "FABRICA_VAGAS_DIR": str(d / "vagas"), "GIT_AUTHOR_NAME": "t", "GIT_AUTHOR_EMAIL": "t@t",
                    "GIT_COMMITTER_NAME": "t", "GIT_COMMITTER_EMAIL": "t@t", "GIT_CONFIG_GLOBAL": "/dev/null"}
        self.sh(d, "init", "-q", "--bare", "-b", "main", str(self.remoto))
        self.sh(d, "clone", "-q", str(self.remoto), str(self.w))
        self.sh(d, "clone", "-q", str(self.remoto), str(self.mesclador))
        self.commit(self.w, "base", self.arquivos_base())
        self.sh(self.w, "push", "-q", "origin", "main")
        self.estado.write_text(json.dumps({"pr": None, "checks": [CHECK_VERDE], "chamadas": [], "merges": [],
                                           "vistas": 0, "mover": None, "recusa": 0, "releases": {},
                                           "remoto": str(self.remoto), "mesclador": str(self.mesclador)}))

    def arquivos_base(self):
        v = self.VERSAO.strip()
        arq = {"VERSION": self.VERSAO, "CHANGELOG.md": historico([(v, f"Mudança {v}.")]), "factory/runs.jsonl": "",
               "cvg/tasks/README.md": "Tarefas da Factory.\n", **readmes(v, self.READMES)}
        texto = self.HOOK_TEXTO
        if texto is None and HOOK.exists():
            texto = HOOK.read_text(encoding="utf-8")
        if texto is not None:
            arq["factory/versao.sh"] = texto
        return arq

    def sh(self, onde, *a):
        return subprocess.check_output(["git", "-C", str(onde), *a], env=self.env, encoding="utf-8").strip()

    def commit(self, onde, msg, arquivos):
        for nome, texto in arquivos.items():
            f = onde / nome; f.parent.mkdir(parents=True, exist_ok=True); f.write_text(texto, encoding="utf-8")
        self.sh(onde, "add", *arquivos); self.sh(onde, "commit", "-qm", msg)

    def ramo(self, tarefa, codigo, de="main"):
        """Folha da Factory: spec assinado antes do código; o aceite depois cobre o código (touches_paths)."""
        self.sh(self.w, "switch", "-qc", tarefa, f"origin/{de}")
        self.commit(self.w, f"spec {tarefa}", {f"cvg/tasks/{tarefa}.md": spec(tarefa)})
        self.commit(self.w, f"código {tarefa}", codigo)
        self.commit(self.w, f"aceite {tarefa}", {
            f"cvg/tasks/{tarefa}.md": spec(tarefa, list(codigo), aceita=True),
            "factory/runs.jsonl": json.dumps({"task_id": tarefa, "accepted": True}) + "\n"})

    def entrega(self, *extra):
        r = subprocess.run([sys.executable, str(ENTREGA), "--intervalo", "0.05", "--espera-checks", "1",
                            "--limite", "30", *extra], cwd=self.w, env=self.env, encoding="utf-8",
                           capture_output=True, timeout=120)
        return self.resultado(r)

    def lanca(self, *extra):
        r = subprocess.run([sys.executable, str(LANCA), *extra], cwd=self.w, env=self.env, encoding="utf-8",
                           capture_output=True, timeout=120)
        return self.resultado(r)

    def resultado(self, r):
        self.saida = r.stdout + r.stderr
        self.g = json.loads(self.estado.read_text(encoding="utf-8"))
        return r.returncode

    def muda_gh(self, **campos):
        e = json.loads(self.estado.read_text(encoding="utf-8")); e.update(campos)
        self.estado.write_text(json.dumps(e), encoding="utf-8")

    def chamadas(self, *inicio):
        return [c for c in self.g["chamadas"] if c[:len(inicio)] == list(inicio)]

    def versao_no_disco(self):
        return (self.w / "VERSION").read_text(encoding="utf-8")


class Versao(Base):
    def test_patch_sobe_arquivo_tres_readmes_e_historico_com_uma_data(self):  # B-1, B-14
        self.ramo("T-1", {"feat.py": "x = 1\n"})
        antes = agora_br()
        self.assertEqual(self.entrega("--bump", "patch", "--titulo", "Primeira mudança"), 0, self.saida)
        self.assertIn("ENTREGA=OK", self.saida)
        depois = agora_br()
        self.assertEqual(self.versao_no_disco().strip(), "2.3.19", "VERSION não subiu para 2.3.19")
        datas = set()
        for nome in NOMES_README:
            m = re.search(r"(?:Version|Versão|Versión) 2\.3\.19\**\s*·\s*(\d{2}/\d{2}/\d{4})",
                          (self.w / nome).read_text(encoding="utf-8"))
            self.assertIsNotNone(m, f"{nome} sem a linha da versão 2.3.19")
            datas.add(m.group(1))
        texto = (self.w / "CHANGELOG.md").read_text(encoding="utf-8")
        m = re.search(r"^## 2\.3\.19 · (\d{2}/\d{2}/\d{4})\n\n- Primeira mudança$", texto, re.M)
        self.assertIsNotNone(m, "histórico sem a entrada 2.3.19 com a nota dada")
        datas.add(m.group(1))
        self.assertEqual(re.findall(r"^## (\S+) ·", texto, re.M)[0], "2.3.19", "a entrada nova não é a primeira")
        self.assertEqual(len(datas), 1, f"uma data por entrega, veio {datas}")
        self.assertTrue(datas <= {antes, depois}, f"data {datas} fora de {antes}/{depois} (Brasília)")

    def test_nota_com_dolar_crase_aspas_e_quebra_entra_inteira(self):  # B-10
        nota = 'Custa $5 com `crase`, "aspas" e\nsegunda linha'
        self.ramo("T-1", {"feat.py": "x = 1\n"})
        self.assertEqual(self.entrega("--bump", "patch", "--nota", nota), 0, self.saida)
        texto = (self.w / "CHANGELOG.md").read_text(encoding="utf-8")
        self.assertIn("- " + nota, texto, "a nota não entrou inteira no histórico")

    def test_sem_nota_vale_o_titulo_do_pr(self):  # B-10
        self.ramo("T-1", {"feat.py": "x = 1\n"})
        self.assertEqual(self.entrega("--bump", "patch", "--titulo", "Título do pedido"), 0, self.saida)
        texto = (self.w / "CHANGELOG.md").read_text(encoding="utf-8")
        self.assertIn("## 2.3.19 · ", texto)
        self.assertIn("- Título do pedido", texto, "sem --nota, a entrada devia ser o título do PR")

    def test_bump_nenhum_para_antes_de_publicar(self):  # B-3
        self.ramo("T-1", {"feat.py": "x = 1\n"})
        self.assertEqual(self.entrega("--bump", "nenhum"), 1, self.saida)
        self.assertIn("ENTREGA=PAROU aqui toda entrega muda a versão: use --bump patch, minor ou major", self.saida)
        self.assertEqual(self.g["merges"], [])
        self.assertEqual(self.versao_no_disco(), "2.3.18\n")

    def test_numero_ja_subido_na_mudanca_nao_sobe_de_novo(self):  # B-2, R-5
        self.ramo("T-1", {"feat.py": "x = 1\n", "VERSION": "2.3.19\n"})
        self.assertEqual(self.entrega("--bump", "patch"), 0, self.saida)
        self.assertEqual(self.versao_no_disco().strip(), "2.3.19", "subiu de novo em cima do número já dado")
        self.assertRegex((self.w / "README.md").read_text(encoding="utf-8"), r"Versão 2\.3\.19\**\s*·",
                         "a entrega não pôs 2.3.19 no README")
        historico = (self.w / "CHANGELOG.md").read_text(encoding="utf-8")
        self.assertRegex(historico, r"(?m)^## 2\.3\.19 · ", "a entrega não pôs a 2.3.19 no histórico")
        self.assertNotIn("2.3.20", historico)

    def test_bump_nenhum_passa_quando_o_numero_ja_subiu(self):  # B-4, R-5
        self.ramo("T-1", {"feat.py": "x = 1\n", "VERSION": "2.3.19\n"})
        self.assertEqual(self.entrega("--bump", "nenhum"), 0, self.saida)
        self.assertIn("ENTREGA=OK", self.saida)
        self.assertEqual(self.versao_no_disco().strip(), "2.3.19")
        self.assertRegex((self.w / "CHANGELOG.md").read_text(encoding="utf-8"), r"(?m)^## 2\.3\.19 · ",
                         "R-5: toda entrega põe a versão no histórico, mesmo com --bump nenhum")


class Gancho(Base):
    HOOK_TEXTO = "echo 'gancho recusou' >&2\nexit 1\n"

    def test_gancho_que_recusa_para_antes_do_push_e_deixa_a_arvore_como_estava(self):  # B-5
        self.ramo("T-1", {"feat.py": "x = 1\n"})
        self.assertEqual(self.entrega("--bump", "patch"), 1, self.saida)
        self.assertIn("ENTREGA=PAROU", self.saida)
        self.assertEqual(self.sh(self.remoto, "branch", "--list", "T-1"), "", "fez push com o gancho recusando")
        self.assertEqual(self.versao_no_disco(), "2.3.18\n", "VERSION ficou mudado depois da recusa")
        self.assertEqual(self.sh(self.w, "status", "--porcelain"), "", "árvore suja depois da recusa")
        self.assertEqual(self.g["merges"], [])


class Espaco(Base):
    VERSAO = "2.3.18 \n\n"

    def test_version_com_espaco_e_linha_a_mais_e_lida_e_escrita_limpa(self):  # B-11
        self.ramo("T-1", {"feat.py": "x = 1\n"})
        self.assertEqual(self.entrega("--bump", "patch", "--titulo", "Primeira mudança"), 0, self.saida)
        self.assertEqual(self.versao_no_disco(), "2.3.19\n")


class UmIdioma(Base):
    READMES = ("README.md",)

    def test_readme_em_um_idioma_so_nao_para_a_entrega(self):  # B-13
        self.ramo("T-1", {"feat.py": "x = 1\n"})
        self.assertEqual(self.entrega("--bump", "patch", "--titulo", "Primeira mudança"), 0, self.saida)
        self.assertIn("**Versão 2.3.19**", (self.w / "README.md").read_text(encoding="utf-8"))
        self.assertFalse((self.w / "README.en.md").exists())


class Projeto(Base):
    def arquivos_base(self):
        return {"package.json": pacote("1.0.0"), "package-lock.json": lock("1.0.0"), "a.py": "a = 1\n"}

    def test_projeto_com_package_json_segue_como_hoje_sem_versao_da_factory(self):  # B-12
        self.sh(self.w, "switch", "-qc", "T-1", "origin/main")
        self.commit(self.w, "feat", {"b.py": "b = 1\n"})
        self.assertEqual(self.entrega("--bump", "patch"), 0, self.saida)
        self.assertEqual(json.loads((self.w / "package.json").read_text(encoding="utf-8"))["version"], "1.0.1")
        self.assertFalse((self.w / "VERSION").exists(), "projeto ganhou VERSION")
        self.assertFalse((self.w / "CHANGELOG.md").exists(), "projeto ganhou histórico")
        self.assertNotIn("RELEASE=", self.saida)
        self.assertEqual(self.chamadas("release"), [], "projeto chamou gh release")


class Release(Base):
    def test_depois_do_merge_cria_a_release_apontando_para_o_merge(self):  # B-6
        self.ramo("T-1", {"feat.py": "x = 1\n"})
        self.assertEqual(self.entrega("--bump", "patch", "--titulo", "Primeira mudança"), 0, self.saida)
        self.assertIn("RELEASE=OK v2.3.19", self.saida)
        rel = self.g["releases"].get("v2.3.19", {})
        self.assertEqual(rel.get("target"), self.sh(self.remoto, "rev-parse", "main"), "release fora do merge")
        self.assertEqual(rel.get("title"), "2.3.19")
        self.assertIn("Primeira mudança", rel.get("notas", ""))
        self.assertTrue(rel.get("latest"), "a versão nova devia sair como Latest")

    def test_release_recusada_nao_desfaz_e_a_proxima_entrega_cria_as_que_faltam(self):  # B-7
        self.muda_gh(recusa=1)
        self.ramo("T-1", {"feat.py": "x = 1\n"})
        self.assertEqual(self.entrega("--bump", "patch", "--titulo", "Primeira mudança"), 0, self.saida)
        self.assertIn("ENTREGA=OK", self.saida)
        self.assertIn("RELEASE=FALHOU", self.saida)
        self.assertIn("HTTP 500", self.saida, "o motivo da recusa não aparece")
        self.assertEqual(len(self.g["merges"]), 1, "a recusa da release desfez ou repetiu o merge")
        self.assertNotIn("v2.3.19", self.g["releases"])
        self.muda_gh(pr=None)
        self.ramo("T-2", {"feat2.py": "y = 2\n"})
        self.assertEqual(self.entrega("--bump", "patch", "--titulo", "Segunda mudança"), 0, self.saida)
        self.assertEqual(sorted(self.g["releases"]), ["v2.3.19", "v2.3.20"], "a entrega seguinte não criou as duas")
        self.assertFalse(self.g["releases"]["v2.3.19"]["latest"], "a antiga não pode roubar o Latest")
        self.assertTrue(self.g["releases"]["v2.3.20"]["latest"], "a mais nova devia ser Latest")
        self.assertIn("Primeira mudança", self.g["releases"]["v2.3.19"]["notas"])


class Duas(Base):
    def test_duas_mudancas_da_mesma_versao_saem_seguidas_e_o_historico_tem_as_duas(self):  # B-9
        self.ramo("T-1", {"feat.py": "x = 1\n"})  # sai de 2.3.18
        self.muda_gh(mover={"vista": 1, "msg": "outra entrega, 2.3.19", "arquivos": {
            "VERSION": "2.3.19\n",
            "CHANGELOG.md": historico([("2.3.19", "Primeira mudança"), ("2.3.18", "Mudança 2.3.18.")]),
            **readmes("2.3.19", NOMES_README)}})  # a outra entrega entra na main durante o CI desta
        self.assertEqual(self.entrega("--bump", "patch", "--titulo", "Segunda mudança"), 0, self.saida)
        self.assertIn("ENTREGA=OK", self.saida)
        self.assertEqual(self.versao_no_disco().strip(), "2.3.20", "não subiu seguido")
        texto = (self.w / "CHANGELOG.md").read_text(encoding="utf-8")
        self.assertEqual(re.findall(r"^## (\S+) ·", texto, re.M), ["2.3.20", "2.3.19", "2.3.18"],
                         "o histórico perdeu ou duplicou uma entrada")
        self.assertEqual(texto.count("- Primeira mudança"), 1)
        self.assertEqual(texto.count("- Segunda mudança"), 1)


class Lanca(Base):
    VERSAO = "1.0.0\n"

    def setUp(self):
        super().setUp()
        self.lista = ["1.0.0"]
        self.shas = {"1.0.0": self.sh(self.w, "rev-parse", "HEAD")}

    def sobe(self, *versoes):
        """Um commit na main por versão, com VERSION, README e histórico, como a entrega deixa."""
        for v in versoes:
            self.lista.append(v)
            self.commit(self.w, f"versão {v}", {
                "VERSION": f"{v}\n", "CHANGELOG.md": historico([(x, f"Mudança {x}.") for x in reversed(self.lista)]),
                **readmes(v, NOMES_README)})
            self.shas[v] = self.sh(self.w, "rev-parse", "HEAD")
        self.sh(self.w, "push", "-q", "origin", "main")

    def test_so_mostra_lista_o_que_falta_e_nao_cria_nada(self):  # B-8
        self.sobe("1.1.0", "1.2.0")
        self.muda_gh(releases={"v1.1.0": {"target": "x", "title": "1.1.0", "notas": "", "latest": True}})
        self.assertEqual(self.lanca("--faltam", "--so-mostra"), 0, self.saida)
        self.assertRegex(self.saida, r"(?<![\d.])1\.0\.0(?![\d.])", "a versão que falta não aparece")
        self.assertEqual(self.chamadas("release", "create"), [], "--so-mostra criou release")

    def test_faltam_cria_so_as_que_faltam_com_alvo_notas_e_latest_certos(self):  # B-8, colisao
        self.sobe("1.1.0", "1.2.0")
        self.muda_gh(releases={"v1.1.0": {"target": "outro", "title": "1.1.0", "notas": "", "latest": True}})
        self.assertEqual(self.lanca("--faltam"), 0, self.saida)
        r = self.g["releases"]
        self.assertEqual(sorted(r), ["v1.0.0", "v1.1.0", "v1.2.0"])
        self.assertEqual(r["v1.1.0"]["target"], "outro", "mexeu na release que outra pessoa criou")
        self.assertEqual(r["v1.0.0"]["target"], self.shas["1.0.0"], "release fora do commit em que a versão nasceu")
        self.assertIn("Mudança 1.0.0.", r["v1.0.0"]["notas"])
        self.assertFalse(r["v1.0.0"]["latest"], "versão antiga com --latest=false")
        self.assertEqual(r["v1.2.0"]["target"], self.shas["1.2.0"])
        self.assertTrue(r["v1.2.0"]["latest"], "a mais nova continua Latest")
        criadas = len(self.chamadas("release", "create"))
        self.assertEqual(criadas, 2)
        self.assertEqual(self.lanca("--faltam"), 0, self.saida)
        self.assertEqual(len(self.chamadas("release", "create")), criadas, "já existe: não devia criar de novo")

    def test_dezessete_versoes_sem_release_aparecem_todas(self):  # B-15 (prova de mentira; a real é do POST)
        self.sobe(*[f"1.0.{k}" for k in range(1, 17)])
        self.assertEqual(self.lanca("--faltam", "--so-mostra"), 0, self.saida)
        for k in range(17):
            self.assertRegex(self.saida, rf"(?<![\d.])1\.0\.{k}(?![\d.])", f"falta a 1.0.{k} na lista")
        self.assertEqual(self.chamadas("release", "create"), [])


if __name__ == "__main__":
    unittest.main()
