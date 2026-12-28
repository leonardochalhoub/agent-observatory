#!/usr/bin/env python3
"""Versão no medidor (SPEC_F88 R-10, A-10, D5, anexo C): cada linha nova de factory/runs.jsonl diz em que versão da Factory a parte rodou.

Hermético: o motor é uma cópia temporária deste checkout, com um VERSION de teste; o cvg é de mentira; um gh que falha e
registra se alguém o chamar; TMPDIR, FABRICA_DESEMPENHO_DIR e FABRICA_VAGAS_DIR são pastas temporárias."""
import json, shutil, subprocess, sys, unittest
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(Path(__file__).resolve().parent))
from test_folha import Base  # noqa: E402  (o Base dela: repositório, estimativa, vagas e memória isoladas)

ID, OUTRA = "T-20261224-versao-no-medidor", "T-20261224-versao-outra"
TITULO = "Cada parte do medidor grava a versão da Factory em que rodou"
PEDIDO = "Uma parte que começou com a Factory 2.3.18 e terminou com a 2.3.19 instalada grava 2.3.18."


def spec(ident):
    return f"""---
id: {ident}
titulo: "{TITULO}"
effort: S
tests:
  na: "fixture sem código de teste"
---
Papel: worker Tito | agentspec:python:python-developer.

## Pedido do dono
"{PEDIDO}"

## Behavior
- **B-1** — grava a versão do começo do laço [pedido: "{PEDIDO}"]

## Bordas
- entrada: vazio (eval_1)
- legado: n/a — fixture sem folha antiga
- colisao: n/a — um só laço por teste
- tempo: n/a — sem datas na fixture
- falha: eval_1
- real: eval_1

## Papéis
- supervisor: Alice | agentspec:architect:genai-architect
- worker: Tito | agentspec:python:python-developer
- juiz: Bruno | agentspec:python:code-reviewer
"""


class Motor(Base):
    def setUp(self):
        super().setUp()
        # o motor é uma cópia deste checkout: o VERSION dela é o que o teste põe, e o laço copia essa cópia
        self.motor = Path(self.t.name, "motor")
        self.motor.mkdir()
        for parte in (".agents", "agentes", "skills"):
            shutil.copytree(RAIZ / parte, self.motor / parte, symlinks=True, ignore=shutil.ignore_patterns("__pycache__"))
        shutil.copytree(RAIZ / "config", self.motor / "config")
        shutil.copytree(RAIZ / "bin", self.motor / "bin", ignore=shutil.ignore_patterns("__pycache__", "test_*"))
        self.versao("2.3.18\n")
        self.falso("cvg", "exit 0\n")
        self.falso("gh", 'echo chamado >> "$GH_LOG"\nexit 1\n')  # nada de GitHub: se alguém chamar, o teste reprova
        self.env |= {"CVG_CLAUDE_AGENT": "agentspec:python:python-developer", "CVG_HOME": str(self.motor / ".agents"),
                     "TMPDIR": self.t.name, "GH_LOG": f"{self.t.name}/gh.log"}
        self.commit(f"cvg/tasks/{ID}.md", spec(ID))

    def versao(self, texto):
        (self.motor / "VERSION").write_text(texto)

    def folha(self, *a):
        return subprocess.run([sys.executable, str(self.motor / "bin/folha.py"), *a], cwd=self.d, env=self.env,
                              capture_output=True, text=True, timeout=60)

    def abre(self, ident=ID):
        r = self.folha("inicio", f"cvg/tasks/{ident}.md")
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)

    def laco(self, nome, ident=ID):
        r = self.folha("fundo", nome, "--espera", "20", "--", "cvg", "loop", "--issue", f"cvg/tasks/{ident}.md", "--agent", "claude")
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)

    def fim(self, ident=ID):
        r = self.folha("fim", f"cvg/tasks/{ident}.md")
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertFalse(Path(self.t.name, "gh.log").exists(), "o teste chamou o gh")
        return json.loads(Path(self.d, "factory/runs.jsonl").read_text().splitlines()[-1])


class VersaoNoMedidor(Motor):
    def test_b1_laco_grava_a_versao_do_comeco(self):
        # A-10, D5 (tempo): começou com 2.3.18, a 2.3.19 foi instalada depois; o fim grava a do começo
        self.abre()
        self.laco("l")
        self.versao("2.3.19\n")
        linha = self.fim()
        self.assertIn("factory_versao", linha)
        self.assertEqual(linha["factory_versao"], "2.3.18")

    def test_b2_sem_laco_vale_o_version_do_fim_sem_espaco(self):
        # anexo F (entrada) e C: folha só de documento lê o VERSION na hora do fim; espaço e linha a mais não entram
        self.abre()
        self.versao("  2.3.19 \n\n")
        linha = self.fim()
        self.assertIn("factory_versao", linha)
        self.assertEqual(linha["factory_versao"], "2.3.19")

    def test_b3_sem_version_grava_null_e_o_fim_segue(self):
        # anexo C (falha): sem arquivo VERSION o campo vai como null, nunca um número inventado
        self.abre()
        (self.motor / "VERSION").unlink()
        linha = self.fim()
        self.assertIn("factory_versao", linha)
        self.assertIsNone(linha["factory_versao"])

    def test_b4_registro_antigo_sem_o_campo_segue_sendo_lido(self):
        # R-10 (legado): as linhas de antes, sem o campo, continuam lidas; a parte nova grava o campo
        antigas = [{"task": "outra-antiga", "size": "S", "estimate_min": 20, "duration_s": m * 60, "accepted": True} for m in (30, 40)]
        Path(self.d, "factory").mkdir(exist_ok=True)
        Path(self.d, "factory/runs.jsonl").write_text("".join(json.dumps(x) + "\n" for x in antigas))
        self.abre()
        linha = self.fim()  # o fim sai 0 e as antigas seguem como estavam: passa na base (guarda de não regressão)
        lidas = [json.loads(x) for x in Path(self.d, "factory/runs.jsonl").read_text().splitlines()[:-1]]
        self.assertEqual(lidas, antigas)
        self.assertIn("factory_versao", linha)
        self.assertEqual(linha["factory_versao"], "2.3.18")

    def test_b5_duas_folhas_abertas_cada_uma_grava_a_sua_versao(self):
        # D5 (colisao): cada laço copia a Factory ao começar; a versão é a de cada um, não a última escrita
        self.commit(f"cvg/tasks/{OUTRA}.md", spec(OUTRA))
        self.abre(ID)
        self.abre(OUTRA)
        self.laco("l", ID)
        self.versao("2.3.19\n")
        self.laco("m", OUTRA)
        linha_id = self.fim(ID)
        linha_outra = self.fim(OUTRA)
        self.assertIn("factory_versao", linha_id)
        self.assertEqual(linha_id["factory_versao"], "2.3.18")
        self.assertIn("factory_versao", linha_outra)
        self.assertEqual(linha_outra["factory_versao"], "2.3.19")

    def test_b6_outro_projeto_com_package_json_grava_o_version_do_motor(self):
        # R-10 (real): outro projeto, com package.json e sem VERSION, grava a versão da Factory que rodou, não a do pacote
        self.commit("package.json", json.dumps({"name": "loja-aurora", "version": "9.9.9"}) + "\n")
        self.abre()
        linha = self.fim()
        self.assertIn("factory_versao", linha)
        self.assertEqual(linha["factory_versao"], "2.3.18")


if __name__ == "__main__":
    unittest.main()
