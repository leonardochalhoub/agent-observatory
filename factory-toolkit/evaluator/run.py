#!/usr/bin/env python
"""Avaliador da Fábrica: dataset dourado → predict do projeto → mlflow.genai.evaluate → registro.

Rode na raiz do projeto (Python da Factory, FABRICA_PY):
  python ~/fabrica/evaluator/run.py --dataset factory/golden/<x>.jsonl --predict '<comando>'

Dataset: JSONL, um caso por linha: {"inputs": {...}, "expectations": {"expected": {...}},
"source": "...", "tags": {"id": "..."}}. `expectations.expected` mapeia caminho pontuado da
saída (índice de lista em número: "shifted.0.entryId") → valor exato (comparado como JSON).
Predict: um processo para o lote todo; lê a lista de `inputs` em JSON no stdin e escreve a
lista de saídas em JSON na última linha do stdout, na mesma ordem.
Saída: 0 todos passam · 1 algum caso reprovado · 2 dataset, predict ou avaliação com erro.
Todo run grava uma linha em --record (padrão factory/evals.jsonl), inclusive o que falhou.
"""
import argparse
import hashlib
import json
import os
import subprocess
import sys
import time
from decimal import Decimal
from datetime import datetime, timezone
from pathlib import Path

# Tracking local, fora do repo do projeto. Simplificação deliberada: o Python da Factory tem o
# mlflow-skinny, sem SQLAlchemy, e o file store (em manutenção no MLflow 3) exige opt-in.
# Para sqlite: instale sqlalchemy+alembic no Python da Factory (FABRICA_PY) e exporte FABRICA_MLFLOW_URI=sqlite:///...
os.environ.setdefault("MLFLOW_ALLOW_FILE_STORE", "true")
os.environ.setdefault("MLFLOW_DISABLE_AGENT_HINT", "1")
CACHE = Path.home() / ".cache" / "fabrica"
TRACKING_URI = os.environ.get("FABRICA_MLFLOW_URI", f"file://{CACHE / 'mlruns'}")

MISSING = object()


class EvalError(Exception):
    """Erro de dataset, predict ou avaliação: sai 2, nunca vira aprovação."""


def _no_constant(name):
    raise ValueError(f"{name} não é JSON")


def _no_duplicate_keys(pairs):
    obj = {}
    for k, v in pairs:
        if k in obj:
            raise ValueError(f"chave repetida no objeto: {k!r}")
        obj[k] = v
    return obj


def loads_exact(text: str):
    """JSON com número exato (Decimal, nunca float), sem NaN/Infinity e sem chave repetida."""
    return json.loads(text, parse_float=Decimal, parse_constant=_no_constant,
                      object_pairs_hook=_no_duplicate_keys)


def dumps_exact(value) -> str:
    """JSON que devolve o número como foi lido (Decimal sai pelo texto, sem passar por float)."""
    if isinstance(value, Decimal):
        if not value.is_finite():
            raise ValueError("número não finito")
        return str(value)
    if isinstance(value, dict):
        return "{" + ",".join(f"{json.dumps(str(k), ensure_ascii=False)}:{dumps_exact(v)}"
                              for k, v in value.items()) + "}"
    if isinstance(value, (list, tuple)):
        return "[" + ",".join(dumps_exact(v) for v in value) + "]"
    return json.dumps(value, ensure_ascii=False, allow_nan=False)


def canon(value):
    """Forma de comparação: igual só com a mesma família de tipo e o mesmo valor.
    Número compara pelo valor decimal exato (1 == 1.0, -0 == 0; 1.0000000000000001 != 1.0);
    bool não é número; string "1" não é número; objeto ignora a ordem das chaves mas não
    aceita chave a mais ou a menos; lista compara na ordem."""
    if value is None:
        return ("null",)
    if isinstance(value, bool):
        return ("bool", value)
    if isinstance(value, (int, float, Decimal)):
        d = Decimal(repr(value)) if isinstance(value, float) else Decimal(value)
        if not d.is_finite():
            raise ValueError("número não finito")
        return ("num", d)
    if isinstance(value, str):
        return ("str", value)
    if isinstance(value, (list, tuple)):
        return ("list", tuple(canon(v) for v in value))
    if isinstance(value, dict):
        return ("obj", tuple(sorted(((str(k), canon(v)) for k, v in value.items()), key=lambda kv: kv[0])))
    raise ValueError(f"tipo sem comparação exata: {type(value).__name__}")


def get_path(obj, dotted: str):
    for key in dotted.split("."):
        # índice só em dígitos ASCII canônicos: "²" e "01" não viram índice
        is_index = key.isascii() and key.isdigit() and str(int(key)) == key
        if isinstance(obj, list) and is_index and int(key) < len(obj):
            obj = obj[int(key)]
        elif isinstance(obj, dict) and key in obj:
            obj = obj[key]
        else:
            return MISSING
    return obj


def check_expected(outputs, expected: dict) -> tuple[bool, str]:
    wrong = []
    for path, want in expected.items():
        got = get_path(outputs, path)
        if got is MISSING:
            wrong.append(f"{path}: ausente (esperado {dumps_exact(want)})")
        elif canon(got) != canon(want):
            wrong.append(f"{path}: {dumps_exact(got)} (esperado {dumps_exact(want)})")
    if wrong:
        return False, "; ".join(wrong)
    return True, f"{len(expected)} valor(es) exato(s)"


def load_dataset(path: Path) -> tuple[list[dict], str]:
    """Casos e sha256 do dataset. Lê os bytes uma vez só: o hash registrado é o do que foi
    avaliado, mesmo que o arquivo mude no meio da execução."""
    if not path.is_file():
        raise EvalError(f"dataset não encontrado: {path}")
    raw = path.read_bytes()
    try:
        text = raw.decode("utf-8")
    except UnicodeDecodeError as e:
        raise EvalError(f"{path}: dataset não é UTF-8 ({e})") from None
    cases = []
    for n, line in enumerate(text.splitlines(), 1):
        if not line.strip():
            continue
        try:
            case = loads_exact(line)
        except ValueError as e:  # JSONDecodeError, NaN/Infinity ou chave repetida
            raise EvalError(f"{path}:{n}: JSON inválido ({e})") from None
        if not isinstance(case, dict) or not isinstance(case.get("inputs"), dict):
            raise EvalError(f"{path}:{n}: caso precisa de 'inputs' (objeto)")
        expected = (case.get("expectations") or {}).get("expected")
        if not isinstance(expected, dict) or not expected:
            raise EvalError(f"{path}:{n}: caso precisa de 'expectations.expected' (objeto não vazio)")
        tags = case.get("tags") or {}
        if not isinstance(tags, dict):
            raise EvalError(f"{path}:{n}: 'tags' precisa ser objeto")
        tags = {str(k): str(v) for k, v in tags.items()}
        tags.setdefault("id", f"caso-{n}")
        case["tags"] = tags
        cases.append(case)
    if not cases:
        raise EvalError(f"dataset vazio: {path}")
    ids = [c["tags"]["id"] for c in cases]
    if len(set(ids)) != len(ids):
        raise EvalError("tags.id repetido no dataset")
    return cases, hashlib.sha256(raw).hexdigest()


def run_predict(cmd: str, inputs: list, timeout: int) -> list:
    try:
        proc = subprocess.run(cmd, shell=True, input=dumps_exact(inputs).encode("utf-8"),
                              capture_output=True, timeout=timeout)
    except subprocess.TimeoutExpired:
        raise EvalError(f"predict passou de {timeout}s") from None
    # stderr é só diagnóstico: qualquer encoding serve; stdout (o resultado) tem de ser UTF-8
    stderr = proc.stderr.decode("utf-8", "replace")
    if proc.returncode != 0:
        raise EvalError(f"predict saiu com {proc.returncode}: {stderr.strip()[-800:]}")
    try:
        stdout = proc.stdout.decode("utf-8")
    except UnicodeDecodeError as e:
        raise EvalError(f"stdout do predict não é UTF-8 ({e})") from None
    lines = [line for line in stdout.splitlines() if line.strip()]
    try:
        outputs = loads_exact(lines[-1]) if lines else None
    except ValueError:  # JSON inválido, NaN/Infinity ou chave repetida: falha fechado
        outputs = None
    if not isinstance(outputs, list):
        raise EvalError("predict não escreveu uma lista JSON na última linha do stdout")
    if len(outputs) != len(inputs):
        raise EvalError(f"predict devolveu {len(outputs)} saídas para {len(inputs)} casos")
    return outputs


def evaluate(cases: list, outputs: list, experiment: str) -> dict:
    import mlflow
    from mlflow.entities import Feedback
    from mlflow.genai.scorers import scorer

    @scorer
    def expected_values(outputs, expectations):
        ok, why = check_expected(outputs, expectations["expected"])
        return Feedback(value="yes" if ok else "no", rationale=why)

    mlflow.set_tracking_uri(TRACKING_URI)
    if TRACKING_URI.startswith("file://"):
        # sem isto, os artefatos cairiam em ./mlruns, dentro do repo do projeto
        if not mlflow.get_experiment_by_name(experiment):
            mlflow.create_experiment(experiment, artifact_location=f"{TRACKING_URI}-artifacts")
    mlflow.set_experiment(experiment)

    data = [{"inputs": c["inputs"], "outputs": o, "expectations": c["expectations"], "tags": c["tags"]}
            for c, o in zip(cases, outputs)]
    result = mlflow.genai.evaluate(data=data, scorers=[expected_values])

    by_id = {}
    for trace in mlflow.search_traces(run_id=result.run_id, return_type="list"):
        case_id = trace.info.tags.get("id")
        scores = {a.name: {"value": a.value, "rationale": a.rationale}
                  for a in trace.info.assessments if a.name == "expected_values"}
        by_id[case_id] = scores
    rows = []
    for c in cases:
        scores = by_id.get(c["tags"]["id"], {})
        passed = bool(scores) and all(s["value"] == "yes" for s in scores.values())
        rows.append({"id": c["tags"]["id"], "pass": passed, "scores": scores})
    return {
        "run_id": result.run_id,
        "metrics": {k: float(v) for k, v in (result.metrics or {}).items()},
        "rows": rows,
    }


class SafeStream:
    """stdout/stderr que não mudam o código de saída: leitor que fechou cedo (`| head -c 0`)
    ou erro de escrita não derrubam a avaliação (o MLflow também escreve), as impressões nem o
    shutdown. Na 1ª falha o fd vai para o devnull (receita da doc do Python sobre SIGPIPE)."""

    def __init__(self, stream):
        self._stream = stream

    def _to_devnull(self):
        try:
            devnull = os.open(os.devnull, os.O_WRONLY)
            os.dup2(devnull, self._stream.fileno())
            os.close(devnull)
        except (OSError, ValueError):
            pass

    def write(self, data):
        try:
            return self._stream.write(data)
        except OSError:  # BrokenPipeError incluso
            self._to_devnull()
        except ValueError:  # fluxo fechado; codificação já está em backslashreplace
            pass
        return len(data)

    def flush(self):
        try:
            self._stream.flush()
        except OSError:
            self._to_devnull()
            try:
                self._stream.flush()  # o que ficou no buffer vai para o devnull
            except OSError:
                pass

    def __getattr__(self, name):
        return getattr(self._stream, name)


def main() -> int:
    ap = argparse.ArgumentParser(description="Avaliador da Fábrica (MLflow local, scorers de código).")
    ap.add_argument("--dataset", required=True, type=Path)
    ap.add_argument("--predict", required=True, help="comando: stdin lista de inputs, stdout lista de saídas")
    ap.add_argument("--record", default="factory/evals.jsonl", type=Path)
    ap.add_argument("--no-record", action="store_true")
    ap.add_argument("--timeout", type=int, default=300, help="teto do predict em segundos")
    args = ap.parse_args()
    for name in ("stdout", "stderr"):
        stream = getattr(sys, name)
        if stream is not None:
            # id de caso não ASCII num console ASCII não vira UnicodeEncodeError
            try:
                stream.reconfigure(errors="backslashreplace")
            except (AttributeError, ValueError):
                pass
            setattr(sys, name, SafeStream(stream))

    started = time.monotonic()
    project = Path.cwd().name
    line = {
        "at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "project": project,
        "dataset": str(args.dataset),
        "predict": args.predict,
        "tracking_uri": TRACKING_URI,
    }
    code = 2
    try:
        cases, line["dataset_sha256"] = load_dataset(args.dataset)
        outputs = run_predict(args.predict, [c["inputs"] for c in cases], args.timeout)
        line.update(evaluate(cases, outputs, f"fabrica/{project}"))
        line["passed"] = all(r["pass"] for r in line["rows"])
        code = 0 if line["passed"] else 1
    except EvalError as e:
        line.update({"passed": False, "error": str(e)})
    except Exception as e:  # erro inesperado da avaliação: falha fechado
        line.update({"passed": False, "error": f"{type(e).__name__}: {e}"})
    line["seconds"] = round(time.monotonic() - started, 1)

    # grava antes de imprimir qualquer coisa: execução sem registro não passa
    if not args.no_record:
        try:
            args.record.parent.mkdir(parents=True, exist_ok=True)
            # binário: olhar o último byte não decodifica (último caractere multibyte não quebra)
            with args.record.open("ab+") as f:
                f.seek(0, os.SEEK_END)
                # arquivo editado à mão sem quebra final: não colar na linha anterior
                if f.tell():
                    f.seek(-1, os.SEEK_END)
                    if f.read(1) != b"\n":
                        f.write(b"\n")
                f.write((json.dumps(line, ensure_ascii=False, default=str) + "\n").encode("utf-8"))
        except (OSError, ValueError) as e:  # ValueError: texto que não codifica em UTF-8
            code = 2
            print(f"ERRO  registro não gravado em {args.record}: {e}", file=sys.stderr, flush=True)
    for row in line.get("rows", []):
        mark = "PASS" if row["pass"] else "FAIL"
        why = "; ".join(f"{k}={s['value']} ({s['rationale']})" for k, s in row["scores"].items())
        print(f"{mark}  {row['id']}  {why}", flush=True)
    if "error" in line:
        print(f"ERRO  {line['error']}", file=sys.stderr, flush=True)

    print(f"EVAL={'PASS' if code == 0 else 'FAIL'} run_id={line.get('run_id', '-')} "
          f"metrics={json.dumps(line.get('metrics', {}), sort_keys=True)} seconds={line['seconds']}", flush=True)
    return code


if __name__ == "__main__":
    sys.exit(main())
