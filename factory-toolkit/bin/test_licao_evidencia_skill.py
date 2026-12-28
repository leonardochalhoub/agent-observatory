#!/usr/bin/env python3
"""Regressões herméticas para evidência versionada de lição em skill."""
import datetime, json, os, shutil, subprocess, sys, tempfile, unittest
from pathlib import Path

SOURCE = Path(__file__).resolve().with_name("desempenho.py")
ZERO = datetime.datetime(2026, 12, 1, 10, tzinfo=datetime.timezone.utc)


def hora(minutos):
    return (ZERO + datetime.timedelta(minutes=minutos)).strftime("%Y-%m-%dT%H:%M:%SZ")


class EvidenciaSkill(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.t = Path(temp.name)
        self.data = self.t / "dados"
        self.project = self.t / "padaria"
        self.factory = self.t / "factory"
        self.home = self.t / "home"
        self.tmp = self.t / "tmp"
        self.session_dir = self.home / ".claude/projects/p"
        for path in (self.data, self.project / "factory", self.project / "skills/teste", self.factory / "bin", self.factory / "skills/da-fabrica", self.session_dir, self.tmp):
            path.mkdir(parents=True, exist_ok=True)
        shutil.copy(SOURCE, self.factory / "bin/desempenho.py")
        (self.factory / "factories.yaml").write_text("- id: padaria\n  repos: [padaria]\n")
        (self.factory / "skills/da-fabrica/SKILL.md").write_text("# factory\n")
        self.script = self.factory / "bin/desempenho.py"
        self.env = {"PATH": os.environ["PATH"], "HOME": str(self.home), "TMPDIR": str(self.tmp),
                    "FABRICA_DESEMPENHO_DIR": str(self.data), "PYTHONIOENCODING": "utf-8",
                    "FABRICA_VAGAS": "8", "FABRICA_VAGAS_PROJETO": "8"}
        orca = self.t / "orca"
        orca.write_text('#!/bin/sh\nprintf \'{"ok":true,"result":{"events":[]}}\'\n')
        orca.chmod(0o755)
        self.env["ORCA_CLI_COMMAND"] = str(orca)
        self.git("init", "-q")
        self.git("config", "user.name", "fixture")
        self.git("config", "user.email", "fixture@example.invalid")
        (self.project / "skills/teste/SKILL.md").write_text("# Skill de teste\n")
        self.git("add", "skills/teste/SKILL.md")
        self.git("commit", "-qm", "skill inicial")
        self.caso()

    def git(self, *args):
        return subprocess.run(["git", *args], cwd=self.project, env=self.env, check=True, capture_output=True, text=True).stdout.strip()

    def comando(self, *args):
        return subprocess.run([sys.executable, str(self.script), *args], cwd=self.project, env=self.env,
                              capture_output=True, text=True, timeout=30)

    def append(self, *facts):
        with (self.data / "desempenho.jsonl").open("a") as f:
            for fact in facts:
                f.write(json.dumps(fact) + "\n")

    def ledger(self):
        path = self.data / "desempenho.jsonl"
        return path.read_text().splitlines() if path.exists() else []

    def caso(self):
        self.append({"fato": "estimativa", "projeto": "padaria", "tarefa": 368, "hora": hora(0), "quando": "antes",
                     "pontos": 1, "previsto_min": 15, "teto_min": 30, "sessao": "s-368"},
                    {"fato": "causa", "projeto": "padaria", "tarefa": 368, "hora": hora(151), "causa": "parada", "minutos": 110, "nota": "fixture"})
        with (self.project / "factory/runs.jsonl").open("w") as f:
            f.write(json.dumps({"task_id": "T-368", "supervisor_sessao": {"claude": "s-368"},
                                "started_at": hora(0), "ended_at": hora(150), "accepted": True, "verify": "SKIPPED"}) + "\n")
        self.git("add", "factory/runs.jsonl")
        self.git("commit", "-qm", "medidor")
        (self.session_dir / "s-368.jsonl").write_text("".join(json.dumps({"timestamp": hora(m)}) + "\n" for m in range(0, 151, 5)))

    def fecha_com_licao(self, onde):
        return self.comando("fecha", "padaria", "368", "--licao", "Registrar a causa medida no procedimento da Factory",
                            "--onde", onde)

    def test_fecha_recusa_arquivo_avulso_sem_alterar_ledger(self):
        (self.project / "anotacao.md").write_text("Registrar a causa medida no procedimento da Factory\n")
        self.git("add", "anotacao.md")
        self.git("commit", "-qm", "anotação avulsa")
        antes = self.ledger()
        result = self.fecha_com_licao("anotacao.md")
        self.assertEqual(self.ledger(), antes)
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertIn("skill", result.stdout + result.stderr)

    def test_fecha_recusa_skill_sem_regra_sem_alterar_ledger(self):
        antes = self.ledger()
        result = self.fecha_com_licao("teste")
        self.assertEqual(self.ledger(), antes)
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertIn("regra", result.stdout + result.stderr)

    def test_fecha_registra_skill_regra_e_commit_depois_da_atualizacao(self):
        skill = self.project / "skills/teste/SKILL.md"
        skill.write_text("# Skill de teste\n\nRegra: registrar a causa medida no procedimento da Factory.\n")
        self.git("add", "skills/teste/SKILL.md")
        self.git("commit", "-qm", "incorporar regra de lição")
        revision = self.git("rev-parse", "HEAD")
        before = self.ledger()
        result = self.fecha_com_licao("teste")
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        rows = self.ledger()
        self.assertGreater(len(rows), len(before))
        lesson = next(json.loads(row) for row in rows[len(before):] if json.loads(row).get("fato") == "licao")
        self.assertEqual(lesson.get("skill"), "teste")
        self.assertIn("regra", lesson)
        self.assertEqual(lesson.get("revisao_skill"), revision)
        self.assertIn("FECHADA: tarefa 368", result.stdout)

    def test_fecha_aceita_regra_em_documento_indexado_pela_skill(self):
        doc = self.project / "skills/teste/procedimento.md"
        doc.write_text("Regra: registrar a causa medida no procedimento da Factory.\n")
        (self.project / "skills/teste/SKILL.md").write_text("# Skill de teste\n\nVer também: [procedimento](procedimento.md)\n")
        self.git("add", "skills/teste/SKILL.md", "skills/teste/procedimento.md")
        self.git("commit", "-qm", "indexar regra de lição")
        revision = self.git("rev-parse", "HEAD")
        result = self.fecha_com_licao("teste")
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        lesson = next(json.loads(row) for row in self.ledger() if json.loads(row).get("fato") == "licao")
        self.assertEqual(lesson.get("revisao_skill"), revision)
        self.assertEqual(lesson.get("skill"), "teste")

    def test_confere_licoes_retorna_zero_quando_todas_tem_evidencia(self):
        skill = self.project / "skills/teste/SKILL.md"
        skill.write_text("# Skill de teste\n\nRegra: registrar a causa medida.\n")
        self.git("add", "skills/teste/SKILL.md")
        self.git("commit", "-qm", "incorporar regra comprovada")
        revision = self.git("rev-parse", "HEAD")
        self.append({"fato": "licao", "projeto": "padaria", "tarefa": 368, "licao": "regra", "onde": "teste",
                     "skill": "teste", "regra": "Regra: registrar a causa medida", "revisao_skill": revision})
        result = self.comando("confere-licoes")
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertRegex(result.stdout, r"lições sem evidência[: ]+0")

    def test_confere_licoes_recusa_hash_falso(self):
        self.append({"fato": "licao", "projeto": "padaria", "tarefa": 368, "licao": "regra", "onde": "teste",
                     "skill": "teste", "regra": "Regra: registrar a causa medida", "revisao_skill": "a" * 40})
        result = self.comando("confere-licoes")
        self.assertNotEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertRegex(result.stdout + result.stderr, r"lições sem evidência[: ]+1")

    def test_confere_licoes_falha_com_licao_sem_evidencia(self):
        self.append({"fato": "licao", "projeto": "padaria", "tarefa": 368, "licao": "regra", "onde": "anotacao.md"})
        result = self.comando("confere-licoes")
        self.assertNotEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertRegex(result.stdout + result.stderr, r"lições sem evidência[: ]+1")

    def test_reparo_legado_e_aditivo_e_confere_licoes(self):
        legado = {"fato": "licao", "projeto": "padaria", "tarefa": 368, "hora": hora(152), "licao": "Registrar a causa medida", "onde": "anotacao.md"}
        self.append(legado)
        before = self.ledger()
        skill = self.project / "skills/teste/SKILL.md"
        skill.write_text("# Skill de teste\n\nRegra: Registrar a causa medida.\n")
        self.git("add", "skills/teste/SKILL.md")
        self.git("commit", "-qm", "reparar evidência legada")
        result = self.comando("fecha", "padaria", "368", "--licao", legado["licao"], "--onde", "teste")
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        after = self.ledger()
        self.assertEqual(after[:len(before)], before, "reparo precisa preservar as linhas legadas")
        result = self.comando("confere-licoes")
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertRegex(result.stdout, r"lições sem evidência[: ]+0")

    def test_reparo_nao_associa_evidencia_a_linha_sem_tarefa(self):
        self.append({"fato": "licao", "projeto": "padaria", "licao": "regra", "onde": "teste",
                     "skill": "teste", "regra": "Regra: registrar a causa medida", "revisao_skill": "a" * 40})
        result = self.comando("confere-licoes")
        self.assertNotEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertRegex(result.stdout + result.stderr, r"lições sem evidência[: ]+1")

    def test_reparo_por_identidade_estavel_preserva_fato_legado_sem_tarefa(self):
        original = {"fato": "licao", "projeto": "padaria", "tarefa": 368, "hora": hora(152),
                    "licao": "Registrar a causa medida", "onde": "anotacao.md"}
        sem_tarefa = {"fato": "licao", "projeto": "padaria", "hora": hora(152),
                      "licao": "outra linha", "onde": "anotacao.md"}
        self.append(original, sem_tarefa)
        before = self.ledger()
        skill = self.project / "skills/teste/SKILL.md"
        skill.write_text("# Skill de teste\n\nRegra: Registrar a causa medida.\n")
        self.git("add", "skills/teste/SKILL.md")
        self.git("commit", "-qm", "reparar evidência por identidade")
        result = self.comando("fecha", "padaria", "368", "--licao", original["licao"], "--onde", "teste")
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        after = self.ledger()
        self.assertEqual(after[:len(before)], before)
        audit = self.comando("confere-licoes")
        self.assertNotEqual(audit.returncode, 0, audit.stdout + audit.stderr)
        self.assertRegex(audit.stdout + audit.stderr, r"lições sem evidência[: ]+1")


if __name__ == "__main__":
    unittest.main()
