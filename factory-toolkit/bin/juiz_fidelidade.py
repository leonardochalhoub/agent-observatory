#!/usr/bin/env python3
"""Juiz Codex de fidelidade dos números (2º tipo de juiz, pedido do dono em 2026-12-20).

Refaz por conta própria as consultas contra a fonte (só leitura, pelo auxiliar `--consulta`) e compara cada
número do relatório. Ao contrário do `cvg verify` (que só lê o diff), este juiz roda comandos: por isso tem
rede e nenhuma escrita fora de uma pasta temporária. O pedido começa com as frases do verificador do `cvg`
e a saída termina com `reasoning    <texto>` + `CHECK_VERIFY=UPHELD|REFUTED`, o formato que o painel liga ao
supervisor. Exit 0 = UPHELD, 1 = REFUTED, 2 = erro (veredito tardio ou fora do formato nunca libera).

  juiz_fidelidade.py --task T-… --artefato relatorio.md --consulta ./q.sh [--timeout 600]
"""
import argparse, json, re, subprocess, sys, tempfile
from pathlib import Path

PROMPT = """You are an adversarial verifier.

You are reviewing a change for task {task}. You did NOT write this report and you must not assume its numbers are right.
Judge type: FIDELITY OF THE NUMBERS (not code review).

The report is at {artefato}. Read it. For EVERY number or claim it states about the data, write your OWN read-only SQL
(SELECT/WITH only) and run it with this helper, one statement per call: {consulta} "<SQL>". Do not copy the SQL from
the report; derive the queries from the report's claims and the table names. Never print, read or copy any credential
file or token. Never write outside {tmp}. Compare your result with the report's number (tolerances: counts exact,
money within R$ 1, ratios within 1e-6 relative).

REFUTE if any number in the report differs from your own result, or if a stated fact about the data is not supported.
UPHOLD only if you re-ran the checks yourself and all of them agree.

Reply with ONLY this JSON object as your final message, nothing else:
{{"verdict": "UPHELD" | "REFUTED", "reasoning": "<what you re-ran and what you found>", "findings": ["<one per mismatch>"]}}
"""


def main() -> int:
    a = argparse.ArgumentParser()
    a.add_argument("--task", required=True)
    a.add_argument("--artefato", required=True)
    a.add_argument("--consulta", required=True)
    a.add_argument("--timeout", type=int, default=600)
    a = a.parse_args()
    with tempfile.TemporaryDirectory() as tmp:
        prompt = PROMPT.format(task=a.task, artefato=Path(a.artefato).resolve(), consulta=Path(a.consulta).resolve(), tmp=tmp)
        out = Path(tmp) / "last.txt"
        cmd = ["codex", "exec", "--skip-git-repo-check", "-s", "workspace-write", "-c", "sandbox_workspace_write.network_access=true",
               "-C", tmp, "--output-last-message", str(out), prompt]
        try:
            r = subprocess.run(cmd, capture_output=True, text=True, timeout=a.timeout)
        except subprocess.TimeoutExpired:
            print(f"reasoning    juiz de fidelidade passou de {a.timeout}s\nCHECK_VERIFY=ERROR")
            return 2
        text = out.read_text() if out.exists() else ""
    m = re.search(r"\{.*\}", text, re.S)
    try:
        v = json.loads(m.group(0)) if m else {}
        verdict, why = v["verdict"], str(v["reasoning"]).strip()
        assert verdict in ("UPHELD", "REFUTED") and why
    except Exception:
        print("reasoning    resposta do juiz fora do formato\nCHECK_VERIFY=ERROR")
        return 2
    for f in v.get("findings", []) or []:
        print(f"  - {f}")
    print(f"reasoning    {why}\nCHECK_VERIFY={verdict}")
    return 0 if verdict == "UPHELD" else 1


if __name__ == "__main__":
    sys.exit(main())
