#!/usr/bin/env python3
"""Vigia, parte 3 (T-20261224-vigia-chama): a chamada ao modelo, `claude -p --model haiku --safe-mode --system-prompt <vigia> --effort <nivel>`.

executa  um comando em grupo próprio, com o pedido no stdin. Desligar (parar) mata o grupo em até 1 s (A-4, B-9).
chama    o pedido ao modelo e a resposta na forma {necessario, motivo, ordem} (R-4, B-1, B-7).
Sem modelo de verdade nos testes: o `claude` é um script falso (FABRICA_VIGIA_CLAUDE)."""
import json, os, re, shutil, signal, subprocess, tempfile, time
from pathlib import Path

NIVEIS = ("low", "medium", "high", "xhigh", "max")  # B-2: a escada, do mais barato ao mais caro
PRAZO_S = 300  # chamada ao modelo que passa disto: texto fixo (B-7). Escolha: haiku em max leva mais que 2 min
ESPECIALISTA = Path(__file__).resolve().parent.parent / "skills/especialistas/vigia/SKILL.md"  # R-12
VAZIO = {"necessario": None, "motivo": None, "ordem": None, "custo": 0.0, "modelo": None, "modelo_errado": False,
         "erro": None}


class Desligou(Exception):
    """O painel foi desligado (ou o serviço recebeu TERM) no meio de uma chamada."""


def caminho_claude():
    """Caminho do `claude` (FABRICA_VIGIA_CLAUDE ou o do PATH). None sem modelo: SEM_MODELO=1 ou não achado (B-7)."""
    if os.environ.get("FABRICA_VIGIA_SEM_MODELO") == "1":
        return None
    return shutil.which(os.environ.get("FABRICA_VIGIA_CLAUDE") or "claude")


def mata_grupo(p):
    """TERM ao grupo da chamada; KILL se não sair em 0,3 s. Dentro de 1 s do desligar (A-4)."""
    try:
        os.killpg(p.pid, signal.SIGTERM)
    except OSError:
        pass
    fim = time.monotonic() + 0.3
    while p.poll() is None and time.monotonic() < fim:
        time.sleep(0.05)
    try:
        os.killpg(p.pid, signal.SIGKILL)
    except OSError:
        pass
    p.wait()


def executa(argv, entrada, parar, prazo_s):
    """(saída, erro) de um comando em grupo próprio, com `entrada` no stdin. Desligou se `parar()` virar verdadeiro."""
    with tempfile.TemporaryFile() as saida:
        try:
            p = subprocess.Popen(argv, stdin=subprocess.PIPE, stdout=saida, stderr=subprocess.DEVNULL,
                                 start_new_session=True)  # grupo próprio: desligar mata o grupo inteiro
        except (OSError, ValueError, IndexError) as e:
            return None, f"não rodou ({e})"
        try:
            p.stdin.write(entrada.encode())
            p.stdin.close()
        except OSError:
            pass
        fim = time.monotonic() + prazo_s
        while p.poll() is None:
            if parar():
                mata_grupo(p)
                raise Desligou()
            if time.monotonic() > fim:
                mata_grupo(p)
                return None, "passou do prazo"
            time.sleep(0.2)
        if p.returncode != 0:
            return None, f"rc {p.returncode}"
        saida.seek(0)
        return saida.read().decode(errors="replace"), None


def le_resposta(saida):
    """Campos da resposta do modelo. ValueError com o motivo se a forma não bate (B-7).

    O `claude -p --output-format json` traz o texto do modelo em `result`, cercado ou não por ```."""
    try:
        envelope = json.loads(saida)
    except ValueError:
        raise ValueError("saída sem JSON") from None
    texto = envelope.get("result") if isinstance(envelope, dict) else None
    if not isinstance(texto, str):
        raise ValueError("envelope sem result")
    cerca = re.search(r"\{.*\}", texto, re.S)
    try:
        dado = json.loads(cerca.group(0)) if cerca else None
    except ValueError:
        dado = None
    if not (isinstance(dado, dict) and type(dado.get("necessario")) is bool
            and isinstance(dado.get("motivo"), str) and isinstance(dado.get("ordem"), str)):
        raise ValueError("resposta do modelo fora da forma")
    modelos = envelope["modelUsage"] if isinstance(envelope.get("modelUsage"), dict) else {}
    custo = envelope.get("total_cost_usd")
    return {"necessario": dado["necessario"], "motivo": dado["motivo"], "ordem": dado["ordem"],
            "custo": float(custo) if type(custo) in (int, float) else 0.0,
            "modelo": ",".join(sorted(modelos)) or None,
            "modelo_errado": not any("haiku" in m for m in modelos)}  # B-7: sem haiku, marcado


def corpo_do_especialista():
    """O corpo de skills/especialistas/vigia/SKILL.md, sem o cabeçalho `---` (R-12, B-10). OSError se não lê."""
    texto = ESPECIALISTA.read_text(encoding="utf-8")
    return (texto.split("\n---\n", 1)[1] if texto.startswith("---\n") else texto).strip()


def chama(claude, nivel, pedido, parar):
    """Resposta do modelo ao `pedido`, no `nivel` (B-1). `erro` preenchido se a chamada falhou; não repete (B-7).

    O especialista vai no --system-prompt, com --safe-mode: a regra geral do CLAUDE.md do dono não viaja (R-12, B-10, B-11)."""
    try:
        especialista = corpo_do_especialista()
    except OSError as e:
        return VAZIO | {"erro": f"especialista ilegível ({e})"}
    argv = [claude, "-p", "--model", "haiku", "--safe-mode", "--system-prompt", especialista,
            "--effort", nivel, "--output-format", "json", "--tools", ""]
    saida, erro = executa(argv, pedido, parar, PRAZO_S)
    if erro:
        return VAZIO | {"erro": erro}
    try:
        return VAZIO | le_resposta(saida)
    except ValueError as e:
        return VAZIO | {"erro": str(e)}
