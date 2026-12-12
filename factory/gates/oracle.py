"""Gate do supervisor: fixtures + oráculo conferem com o expected.json, e o oráculo acusa mutação."""
import json, pathlib, re, subprocess, sys, tempfile

def run(d):
    out = subprocess.run([sys.executable, "-I", "tests/oracle/reconcile.py", "--config", f"{d}/observatory.json", "--json"],
                         capture_output=True, text=True, check=True).stdout
    return json.loads(out)["sessions"]

expected = json.loads(pathlib.Path("tests/fixtures/expected.json").read_text())["sessions"]
errors = []
for f in pathlib.Path("tests/oracle").rglob("*.py"):
    if re.search(r"src/|from src|import src", f.read_text()): errors.append(f"{f} referencia src/")
if len(expected) < 12: errors.append(f"expected.json com poucas sessões: {len(expected)}")
projects = {v["project"] for v in expected.values()}
for p in ["f-solo","f-sup","f-dirty","f-sec","f-xss","f-bill","f-time","f-tree","f-codex"]:
    if not any(p in x for x in projects): errors.append(f"cenário ausente: {p}")
with tempfile.TemporaryDirectory() as d:
    subprocess.run(["node", "tests/fixtures/make.ts", d], check=True, capture_output=True)
    got = run(d)
    for k, v in expected.items():
        for field, want in v.items():
            if got.get(k, {}).get(field) != want: errors.append(f"{k}.{field}: {got.get(k,{}).get(field)} != {want}")
    extra = set(got) - set(expected)
    if extra: errors.append(f"sessões fora do expected: {sorted(extra)}")
    # mutação: um token a mais precisa mudar o resultado
    for f in sorted(pathlib.Path(d, "claude").rglob("*.jsonl")):
        s = f.read_text(errors="replace")
        m = re.search(r'"output_tokens":\s*(\d+)', s)
        if m:
            f.write_text(s.replace(m.group(0), f'"output_tokens":{int(m.group(1))+7}'))
            break
    if run(d) == got: errors.append("oráculo não acusou a mutação")
if errors: print("\n".join(errors[:60])); sys.exit(1)
print(f"oráculo OK: {len(expected)} sessões")
