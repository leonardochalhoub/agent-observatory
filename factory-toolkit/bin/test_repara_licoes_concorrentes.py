#!/usr/bin/env python3
"""Concorrência real no reparo da mesma lição com evidência Git sintética."""
import concurrent.futures
import os
import shutil
import subprocess
import sys
import time
from pathlib import Path

from test_repara_licoes_legadas import ReparaLicoes, RULE_A, hora


class ReparoConcorrente(ReparaLicoes):
    def test_reparos_simultaneos_da_mesma_identidade_acrescentam_uma_linha(self):
        fact = {"fato": "licao", "projeto": "fixture", "tarefa": 44, "hora": hora(0),
                "licao": "Regra antiga sintética", "onde": "antigo"}
        self.append(fact)
        before = self.ledger_bytes()
        identity_result = self.comando("confere-licoes", "--listar")
        self.assertEqual(identity_result.returncode, 0, identity_result.stdout + identity_result.stderr)
        identity = next(line for line in identity_result.stdout.splitlines() if len(line.strip()) == 64)
        self.introduce("alfa", RULE_A, indexed=True)

        barrier = self.t / "barreira-git"
        barrier.mkdir()
        wrapper_dir = self.t / "git-shim"
        wrapper_dir.mkdir()
        real_git = shutil.which("git")
        shim = wrapper_dir / "git"
        shim.write_text(f'''#!/usr/bin/env python3
import os, pathlib, subprocess, sys, time
real = {real_git!r}
args = sys.argv[1:]
if "log" in args and "--format=%H %P" in args:
    root = pathlib.Path({str(barrier)!r})
    marker = root / (str(os.getpid()) + ".ready")
    marker.touch()
    deadline = time.monotonic() + 20
    while len(list(root.glob("*.ready"))) < 3:
        if time.monotonic() > deadline:
            sys.exit("barrier timeout")
        time.sleep(0.01)
os.execv(real, [real, *args])
''')
        shim.chmod(0o755)
        env = dict(self.env, PATH=f"{wrapper_dir}{os.pathsep}{self.env['PATH']}")

        def repair(_):
            return subprocess.run(
                [sys.executable, str(self.script), "repara-licao", identity,
                 "--onde", "alfa", "--regra", RULE_A], cwd=self.project, env=env,
                capture_output=True, text=True, timeout=30)

        with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool:
            results = list(pool.map(repair, range(3)))
        for result in results:
            self.assertEqual(result.returncode, 0, result.stdout + result.stderr)

        after = self.ledger_bytes()
        self.assertTrue(after.startswith(before))
        appended = after[len(before):].splitlines()
        self.assertEqual(len(appended), 1, after.decode())
        audit = self.comando("confere-licoes")
        self.assertEqual(audit.returncode, 0, audit.stdout + audit.stderr)
        self.assertIn("lições sem evidência: 0", audit.stdout)


if __name__ == "__main__":
    import unittest
    unittest.main()
