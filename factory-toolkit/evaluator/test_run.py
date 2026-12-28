"""Testes do avaliador: caso honesto passa, sabotado reprova, predict quebrado falha fechado."""
import json
import os
import subprocess
import sys
from pathlib import Path

RUN = Path(__file__).with_name("run.py")

# predict de brinquedo: dobra x; SABOTA=<x> erra só esse caso; CONTA=n devolve n saídas
PREDICT = (
    f"{sys.executable} -c \"import json,os,sys; xs=json.load(sys.stdin); "
    "s=os.environ.get('SABOTA'); out=[{'dobro': i['x']*2 + (1 if str(i['x'])==s else 0), 'lista': [i['x']]} for i in xs]; "
    "n=os.environ.get('CONTA'); print('aviso qualquer'); print(json.dumps(out[:int(n)] if n else out)); "
    "os.environ.get('PREDICT_STDERR') and sys.stderr.buffer.write(b'aten\\xe7\\xe3o')\""
)


def write_dataset(tmp: Path) -> Path:
    cases = [
        {"inputs": {"x": 1}, "expectations": {"expected": {"dobro": 2, "lista.0": 1}}, "tags": {"id": "um"}},
        {"inputs": {"x": 5}, "expectations": {"expected": {"dobro": 10}}, "source": "inventado", "tags": {"id": "cinco"}},
    ]
    path = tmp / "golden.jsonl"
    path.write_text("".join(json.dumps(c) + "\n" for c in cases))
    return path


def run(tmp: Path, **env) -> tuple[subprocess.CompletedProcess, list]:
    proj = tmp / "proj"
    proj.mkdir(exist_ok=True)
    dataset = write_dataset(proj)
    record = proj / "factory" / "evals.jsonl"
    full_env = {**os.environ, "FABRICA_MLFLOW_URI": f"file://{tmp / 'mlruns'}", **env}
    proc = subprocess.run([sys.executable, str(RUN), "--dataset", "golden.jsonl", "--predict", PREDICT],
                          cwd=proj, env=full_env, capture_output=True, text=True,
                          timeout=120)
    lines = [json.loads(x) for x in record.read_text().splitlines()] if record.exists() else []
    return proc, lines


def test_honesto_passa_e_registra(tmp_path):
    proc, lines = run(tmp_path)
    assert proc.returncode == 0, proc.stdout + proc.stderr
    assert "EVAL=PASS" in proc.stdout
    [line] = lines
    assert line["passed"] is True and line["run_id"]
    assert line["metrics"]["expected_values/mean"] == 1.0
    assert [r["id"] for r in line["rows"]] == ["um", "cinco"]
    assert all(r["scores"]["expected_values"]["value"] == "yes" for r in line["rows"])
    # nada do MLflow dentro do projeto: só o dataset e o registro
    assert sorted(p.name for p in (tmp_path / "proj").iterdir()) == ["factory", "golden.jsonl"]


def test_sabotado_reprova_com_caminho(tmp_path):
    proc, lines = run(tmp_path, SABOTA="5")
    assert proc.returncode == 1, proc.stdout + proc.stderr
    [line] = lines
    assert line["passed"] is False and line["run_id"]
    rows = {r["id"]: r for r in line["rows"]}
    assert rows["um"]["pass"] is True
    assert rows["cinco"]["pass"] is False
    assert rows["cinco"]["scores"]["expected_values"]["value"] == "no"
    assert "dobro: 11 (esperado 10)" in rows["cinco"]["scores"]["expected_values"]["rationale"]


def test_contagem_errada_falha_fechado(tmp_path):
    proc, lines = run(tmp_path, CONTA="1")
    assert proc.returncode == 2
    [line] = lines
    assert line["passed"] is False and "1 saídas para 2 casos" in line["error"]
    assert "run_id" not in line


def test_predict_com_erro_falha_fechado(tmp_path):
    dataset = write_dataset(tmp_path)
    proc = subprocess.run([sys.executable, str(RUN), "--dataset", str(dataset), "--predict", "exit 3",
                           "--no-record"], cwd=tmp_path, capture_output=True, text=True, timeout=60,
                          env={**os.environ, "FABRICA_MLFLOW_URI": f"file://{tmp_path / 'mlruns'}"})
    assert proc.returncode == 2 and "predict saiu com 3" in proc.stderr
    assert not (tmp_path / "factory").exists()


def test_valor_exato_nao_aceita_tipo_diferente(tmp_path):
    sys.path.insert(0, str(RUN.parent))
    from run import check_expected

    assert check_expected({"a": 1}, {"a": 1})[0]
    assert not check_expected({"a": True}, {"a": 1})[0]
    assert not check_expected({"a": []}, {"a.0": 1})[0]
    assert not check_expected({}, {"a": None})[0]


def test_comparacao_exata_familia_e_valor():
    sys.path.insert(0, str(RUN.parent))
    from run import check_expected, loads_exact

    def ok(got: str, want: str) -> bool:
        return check_expected(loads_exact(got), loads_exact(want))[0]

    assert not ok('{"v": 1.0}', '{"v": 1.0000000000000001}')  # precisão além do float
    assert not ok('{"v": 1.0000000000000001}', '{"v": 1.0}')
    assert ok('{"v": 1.0000000000000001}', '{"v": 1.0000000000000001}')
    assert not ok('{"v": true}', '{"v": 1}') and not ok('{"v": false}', '{"v": 0}')  # bool não é número
    assert not ok('{"v": 1}', '{"v": true}')
    assert ok('{"v": 1}', '{"v": 1.0}') and ok('{"v": 1.50}', '{"v": 1.5}')  # mesmo valor decimal
    assert ok('{"v": -0}', '{"v": 0}') and ok('{"v": -0.0}', '{"v": 0}')  # zero é zero
    assert not ok('{"v": "1"}', '{"v": 1}') and not ok('{"v": 1}', '{"v": "1"}')  # string não é número
    assert not ok('{"v": null}', '{"v": 0}') and not ok('{"v": ""}', '{"v": null}')
    assert ok('{"v": {"a": 1, "b": 2}}', '{"v": {"b": 2, "a": 1}}')  # ordem de chave não importa
    assert not ok('{"v": {"a": 1, "b": 2}}', '{"v": {"a": 1}}')  # chave a mais reprova
    assert not ok('{"v": {"a": 1}}', '{"v": {"a": 1, "b": 2}}')  # chave a menos reprova
    assert not ok('{"v": [1, 2]}', '{"v": [2, 1]}')  # lista compara na ordem
    assert not ok('{"v": [1, 2]}', '{"v": [1, 2, 3]}')
    assert not ok('{"v": [true]}', '{"v": [1]}') and not ok('{"v": {"a": 1.0}}', '{"v": {"a": 1.0000000000000001}}')


def test_json_sem_nan_infinity_nem_chave_repetida():
    import pytest
    sys.path.insert(0, str(RUN.parent))
    from run import loads_exact

    for bad in ('{"v": NaN}', '{"v": Infinity}', '{"v": -Infinity}', '{"v": 1, "v": 2}'):
        with pytest.raises(ValueError):
            loads_exact(bad)


def test_caminho_so_com_indice_ascii_canonico():
    sys.path.insert(0, str(RUN.parent))
    from run import MISSING, get_path

    assert get_path({"l": [10, 20]}, "l.1") == 20
    assert get_path({"l": [10, 20]}, "l.01") is MISSING
    assert get_path({"l": [10, 20]}, "l.\u00b2") is MISSING  # "²" é isdigit mas não é índice


def test_input_chega_exato_ao_predict():
    sys.path.insert(0, str(RUN.parent))
    from run import dumps_exact, loads_exact, run_predict

    text = '{"x":1.0000000000000001,"y":[true,null,"1",-0.0,1E+2]}'
    assert dumps_exact(loads_exact(text)) == text
    echo = f"{sys.executable} -c \"import sys; print('[' + sys.stdin.read() + ']')\""
    [out] = run_predict(echo, [loads_exact(text)], 30)
    assert dumps_exact(out) == "[" + text + "]"


def test_saida_do_predict_com_nan_falha_fechado(tmp_path):
    import pytest
    sys.path.insert(0, str(RUN.parent))
    from run import EvalError, run_predict

    with pytest.raises(EvalError):
        run_predict("echo '[{\"v\": NaN}]'", [{}], 30)
    with pytest.raises(EvalError):
        run_predict("echo '[{\"v\": 1, \"v\": 2}]'", [{}], 30)


def test_registro_que_falha_nao_vira_pass(tmp_path):
    factory = tmp_path / "proj" / "factory"
    factory.mkdir(parents=True)
    factory.chmod(0o555)
    try:
        proc, _ = run(tmp_path)
    finally:
        factory.chmod(0o755)
    assert proc.returncode == 2, proc.stdout + proc.stderr
    assert "EVAL=FAIL" in proc.stdout and "EVAL=PASS" not in proc.stdout
    assert "registro não gravado" in proc.stderr


def test_registro_sem_quebra_final_nao_corrompe(tmp_path):
    factory = tmp_path / "proj" / "factory"
    factory.mkdir(parents=True)
    (factory / "evals.jsonl").write_text('{"anterior": 1}')
    proc, lines = run(tmp_path)
    assert proc.returncode == 0, proc.stdout + proc.stderr
    assert lines[0] == {"anterior": 1} and lines[1]["passed"] is True


def run_piped(tmp: Path, redirect: str, **env) -> tuple[int, list]:
    """Roda com a saída num leitor que fecha antes de ler (`| head -c 0`); devolve o exit do run.py."""
    proj = tmp / "proj"
    proj.mkdir()
    write_dataset(proj)
    full_env = {**os.environ, "FABRICA_MLFLOW_URI": f"file://{tmp / 'mlruns'}", **env}
    cmd = (f"{sys.executable} {RUN} --dataset golden.jsonl --predict "
           f"\"{PREDICT.replace(chr(34), chr(92) + chr(34))}\" {redirect} | head -c 0; exit ${{PIPESTATUS[0]}}")
    proc = subprocess.run(["bash", "-c", cmd], cwd=proj, env=full_env, capture_output=True, text=True,
                          timeout=120)
    lines = [json.loads(x) for x in (proj / "factory" / "evals.jsonl").read_text().splitlines()]
    assert "Traceback" not in proc.stderr and "Exception ignored" not in proc.stderr, proc.stderr
    return proc.returncode, lines


def test_pipe_fechado_nao_perde_registro(tmp_path):
    code, [line] = run_piped(tmp_path, "")
    assert code == 0
    assert line["passed"] is True and line["run_id"]


def test_stdout_e_stderr_fechados_mantem_codigo_da_reprovacao(tmp_path):
    code, [line] = run_piped(tmp_path, "2>&1", SABOTA="5")
    assert code == 1
    assert line["passed"] is False and line["run_id"]


def test_registro_terminado_em_multibyte_sem_quebra(tmp_path):
    factory = tmp_path / "proj" / "factory"
    factory.mkdir(parents=True)
    (factory / "evals.jsonl").write_text('{"nota": "é"}', encoding="utf-8")
    proc, lines = run(tmp_path)
    assert proc.returncode == 0, proc.stdout + proc.stderr
    assert lines[0] == {"nota": "é"} and lines[1]["passed"] is True


def test_mais_de_100_casos_todos_pontuados(tmp_path):
    # search_traces pagina em 100 no MLflow antigo: todo caso precisa voltar pontuado
    proj = tmp_path / "proj"
    proj.mkdir()
    cases = [{"inputs": {"x": i}, "expectations": {"expected": {"dobro": 2 * i}}, "tags": {"id": f"c{i}"}}
             for i in range(120)]
    (proj / "golden.jsonl").write_text("".join(json.dumps(c) + "\n" for c in cases))
    proc = subprocess.run([sys.executable, str(RUN), "--dataset", "golden.jsonl", "--predict", PREDICT],
                          cwd=proj, capture_output=True, text=True, timeout=300,
                          env={**os.environ, "FABRICA_MLFLOW_URI": f"file://{tmp_path / 'mlruns'}"})
    assert proc.returncode == 0, proc.stdout[-2000:] + proc.stderr[-2000:]
    [line] = [json.loads(x) for x in (proj / "factory" / "evals.jsonl").read_text().splitlines()]
    assert len(line["rows"]) == 120 and all(r["pass"] for r in line["rows"])


def test_id_nao_ascii_em_console_ascii_mantem_codigo(tmp_path):
    proj = tmp_path / "proj"
    proj.mkdir()
    case = {"inputs": {"x": 1}, "expectations": {"expected": {"dobro": 2}}, "tags": {"id": "ação"}}
    (proj / "golden.jsonl").write_text(json.dumps(case) + "\n")
    env = {**os.environ, "FABRICA_MLFLOW_URI": f"file://{tmp_path / 'mlruns'}", "PYTHONIOENCODING": "ascii"}
    proc = subprocess.run([sys.executable, str(RUN), "--dataset", "golden.jsonl", "--predict", PREDICT],
                          cwd=proj, capture_output=True, env=env, timeout=120)
    assert proc.returncode == 0, proc.stdout + proc.stderr
    assert b"EVAL=PASS" in proc.stdout and b"Traceback" not in proc.stderr
    [line] = [json.loads(x) for x in (proj / "factory" / "evals.jsonl").read_text(encoding="utf-8").splitlines()]
    assert line["passed"] is True and line["rows"][0]["id"] == "ação"


def test_stderr_do_predict_fora_de_utf8_nao_derruba(tmp_path):
    proc, lines = run(tmp_path, PREDICT_STDERR="1")
    assert proc.returncode == 0, proc.stdout + proc.stderr
    assert lines[0]["passed"] is True


def test_hash_registrado_e_dos_bytes_avaliados(tmp_path, monkeypatch):
    # o dataset muda depois da 1ª abertura: o hash gravado tem de ser o do que foi avaliado
    import hashlib
    import pathlib
    sys.path.insert(0, str(RUN.parent))
    import run as run_mod

    proj = tmp_path / "proj"
    proj.mkdir()
    dataset = write_dataset(proj)
    avaliado = dataset.read_bytes()
    trocado = json.dumps({"inputs": {"x": 7}, "expectations": {"expected": {"dobro": 14}},
                          "tags": {"id": "sete"}}).encode() + b"\n"
    aberturas = []
    original_open = pathlib.Path.open

    def open_que_troca(self, *a, **k):
        if self.resolve() == dataset.resolve():
            if aberturas:  # 2ª leitura em diante vê outro conteúdo
                os.truncate(dataset, 0)
                with original_open(self, "r+b") as f:
                    f.write(trocado)
            aberturas.append(1)
        return original_open(self, *a, **k)

    monkeypatch.setattr(pathlib.Path, "open", open_que_troca)
    monkeypatch.setattr(run_mod, "TRACKING_URI", f"file://{tmp_path / 'mlruns'}")
    monkeypatch.setattr(sys, "stdout", sys.stdout)  # main() troca stdout/stderr: restaurar depois
    monkeypatch.setattr(sys, "stderr", sys.stderr)
    monkeypatch.setattr(sys, "argv", ["run.py", "--dataset", "golden.jsonl", "--predict", PREDICT])
    monkeypatch.chdir(proj)
    assert run_mod.main() == 0
    [line] = [json.loads(x) for x in (proj / "factory" / "evals.jsonl").read_text().splitlines()]
    assert line["dataset_sha256"] == hashlib.sha256(avaliado).hexdigest()
    assert [r["id"] for r in line["rows"]] == ["um", "cinco"]
    assert len(aberturas) == 1


def test_dataset_fora_de_utf8_falha_fechado(tmp_path):
    proj = tmp_path / "proj"
    proj.mkdir()
    (proj / "golden.jsonl").write_bytes(b'{"inputs": {"x": 1}, "tags": {"id": "a\xe7\xe3o"}}\n')
    proc = subprocess.run([sys.executable, str(RUN), "--dataset", "golden.jsonl", "--predict", PREDICT],
                          cwd=proj, capture_output=True, text=True, timeout=60,
                          env={**os.environ, "FABRICA_MLFLOW_URI": f"file://{tmp_path / 'mlruns'}"})
    assert proc.returncode == 2 and "não é UTF-8" in proc.stderr
    [line] = [json.loads(x) for x in (proj / "factory" / "evals.jsonl").read_text().splitlines()]
    assert line["passed"] is False and "dataset_sha256" not in line
