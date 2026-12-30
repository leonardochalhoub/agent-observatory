"""Contrato backend selado do handoff em folha. Fixtures isoladas, sem alterar o produto."""
import re
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from test_folha import BOM, SemJuiz
import os
os.environ["FABRICA_FACTORY_ROOTS"] = ""  # sem busca de factories na pasta pessoal (desempenho.py)


class AceiteBackendSelado(SemJuiz):
    def preparar(self, backend):
        self.env.pop("FABRICA_JUIZ", None)
        field = ('' if backend is None else 'execution_backend: ' + backend + '\n')
        spec = BOM.replace('tests:\n  na: "fixture sem código de teste"',
                           field + 'tests:\n  na: "fixture sem código de teste"')
        if backend is None:
            spec += '\n```yaml\nexecution_backend: codex\n```\n'
        self.commit("cvg/tasks/s.md", spec)
        self.run_folha("inicio", "cvg/tasks/s.md")
        base = self.git("rev-parse", "HEAD")
        self.commit("package-lock.json", "{}\n")
        self.commit("code.txt", "codigo\n")
        self.falso("taskspec", '''[ "$1" = handoff ] || { echo ACCEPTED=1; exit 0; }
expected=$(sed -n '2,/^---$/p' "$2" | sed -n 's/^execution_backend: *//p')
[ -n "$expected" ] || expected=claude
got="$4"
if [ "$expected" != any ] && [ "$expected" != "$got" ]; then echo "HANDOFF=REFUSED backend mismatch"; exit 1; fi
echo h > "$6"
exit 0
''')
        self.falso("npm", 'touch deps\n')

        return base, self.run_folha("aceite", "cvg/tasks/s.md", "--base", base, "--espera", "30")

    def test_codex_selado_e_repassado_e_aceito(self):
        _, r = self.preparar("codex")
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertIn("ACCEPTED=1", r.stdout)
        self.assertIn("taskspec handoff cvg/tasks/s.md --backend codex", r.stdout)

    def test_claude_selado_passa(self):
        _, r = self.preparar("claude")
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)

    def test_any_legado_preserva_backend_anterior(self):
        _, r = self.preparar("any")
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertIn("taskspec handoff cvg/tasks/s.md --backend claude", r.stdout)

    def test_legado_exemplo_no_corpo_nao_muda_fallback(self):
        _, r = self.preparar(None)
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertIn("ACCEPTED=1", r.stdout)
        self.assertIn("taskspec handoff cvg/tasks/s.md --backend claude", r.stdout)


if __name__ == "__main__":
    unittest.main()
