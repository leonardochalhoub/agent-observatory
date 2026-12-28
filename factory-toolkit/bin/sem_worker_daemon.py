#!/usr/bin/env python3
"""Acompanha o primeiro WORKER de cada SUPERVISOR registrado na Factory."""
import datetime, fcntl, glob, json, os, signal, subprocess, sys, time

ORCA = os.environ.get("ORCA_CLI_COMMAND") or "orca"
CASA = os.path.expanduser("~")
D = f"{CASA}/.local/state/professor"
TRAVA, LOG, MEMO = f"{D}/log/sem-worker.trava", f"{D}/log/sem-worker.log", f"{D}/log/sem-worker.json"
NASC = os.environ.get("CVG_NASCIMENTOS") or f"{CASA}/.local/state/fabrica/nascimentos.jsonl"
PROJ = f"{CASA}/.claude/projects"
BOTS = (os.environ.get("FABRICA_BOTS") or "Bot Professor").split(",")  # nomes separados por vírgula
EU = f"bot:{BOTS[0]}"
CHAT = os.environ.get("FABRICA_VIGIA_CHAT", "")
AVISO, AGE, VOLTA, ORCA_S, PERTO = 90, 180, 2, 60, 15 * 60
MOTORES_SUPERVISOR = ("claude", "codex")  # motores cujo SUPERVISOR precisa de WORKER em 90 s


def diz(*x):
    print(time.strftime("%d/%m %H:%M:%S"), *x, flush=True)


def orca(*args, t=60):
    d = json.loads(subprocess.run([ORCA, *args, "--json"], capture_output=True, text=True, timeout=t).stdout)
    if not d.get("ok", True):
        raise RuntimeError(str(d.get("error"))[:300])
    return d["result"]


def hora(iso):
    return datetime.datetime.fromisoformat(iso.replace("Z", "+00:00")).timestamp()


def nascimentos():
    sup, exe = [], []
    if not os.path.exists(NASC):  # máquina nova: nenhum SUPERVISOR registrado ainda
        return sup, exe
    for l in open(NASC):
        try:
            r = json.loads(l); r["t"] = hora(r["hora"])
        except (ValueError, KeyError, TypeError):
            continue
        (sup if r.get("papel") == "supervisor" else exe).append(r)
    return sup, exe


def sessao_de(trabalho, sup):
    """O nascimento do SUPERVISOR deste trabalho: o da mesma pasta, ou o mais perto do começo. Reaberto vale o antigo."""
    desde, pasta = trabalho["desde"], trabalho.get("pasta") or ""
    novos = [s for s in sup if -5 <= s["t"] - desde <= PERTO]
    da_pasta = [s for s in novos if os.path.basename(s["pasta"]) == pasta]
    if da_pasta or novos:
        return min(da_pasta or novos, key=lambda s: abs(s["t"] - desde))
    velhos = [s for s in sup if s["t"] < desde and os.path.basename(s["pasta"]) == pasta]
    return max(velhos, key=lambda s: s["t"], default=None)


def supervisor_por_worker_show(dispatch_id, detalhe, supervisores):
    """Nascimento Supervisor ligado ao dispatch por uma sessão Orca exata."""
    dispatch = detalhe.get("dispatch") or {}
    if dispatch.get("id") != dispatch_id:
        return None
    worker = detalhe.get("worker") or {}
    session_ids = {
        effect.get("sessionId")
        for effect in worker.get("effects") or []
        if isinstance(effect, dict) and isinstance(effect.get("sessionId"), str)
        and effect.get("sessionId")
    }
    matches = [s for s in supervisores
               if s.get("papel") == "supervisor" and s.get("orca")
               and s.get("orca") in session_ids]
    return matches[0] if len(matches) == 1 else None


def primeiro_worker(s, exe):
    """A hora do primeiro WORKER desta sessão, ou None."""
    t = [e["t"] for e in exe if e["t"] >= s["t"] - 5 and ((s.get("sessao") and e.get("pai") == s["sessao"]) or (s.get("orca") and e.get("orca") == s["orca"]))]
    for a in glob.glob(f"{PROJ}/*/{s['sessao']}/subagents/agent-*.jsonl") if s.get("sessao") else []:
        try:
            t.append(hora(json.loads(open(a).readline())["timestamp"]))
        except (ValueError, KeyError, OSError):
            t.append(os.path.getmtime(a))
    return min((x for x in t if x >= s["t"] - 5), default=None)  # sessão antiga registrada de novo: só vale o que veio depois


def inventario_workers(supervisor_dispatch_ids):
    """Mapeia cada Supervisor ativo ao primeiro Worker Orca direto conhecido.

    Retorna None quando qualquer alvo não fornece runId/taskId; nesse caso não
    há evidência suficiente para consultar com segurança um inventário.
    """
    if not supervisor_dispatch_ids:
        return {}

    targets = {}
    for supervisor_id in dict.fromkeys(supervisor_dispatch_ids):
        detail = orca("orchestration", "worker-show", "--dispatch", supervisor_id, "--full")
        dispatch = detail.get("dispatch") or {}
        run_id, task_id = dispatch.get("runId"), dispatch.get("taskId")
        if not (isinstance(run_id, str) and run_id and isinstance(task_id, str) and task_id):
            return None
        targets[supervisor_id] = (run_id, task_id)

    by_run = {}
    for supervisor_id, (run_id, task_id) in targets.items():
        by_run.setdefault(run_id, {}).setdefault(task_id, []).append(supervisor_id)

    result = {supervisor_id: None for supervisor_id in targets}
    for run_id, task_owners in by_run.items():
        cursor = None
        seen_cursors = set()
        candidate_ids = []
        while True:
            args = ["orchestration", "worker-list", "--run", run_id, "--full"]
            if cursor:
                args.extend(("--cursor", cursor))
            page_result = orca(*args)
            for item in page_result.get("workers") or []:
                projection = item.get("projection") or {}
                parent = projection.get("parent") or {}
                dispatch_id = item.get("dispatchId")
                if (item.get("runId", run_id) == run_id and dispatch_id
                        and parent.get("taskId") in task_owners):
                    candidate_ids.append(dispatch_id)

            page = page_result.get("page") or {}
            next_cursor = page.get("nextCursor")
            if not page.get("hasMore") or not next_cursor or next_cursor in seen_cursors:
                break
            seen_cursors.add(next_cursor)
            cursor = next_cursor

        earliest = {}
        for dispatch_id in dict.fromkeys(candidate_ids):
            detail = orca("orchestration", "worker-show", "--dispatch", dispatch_id, "--full")
            dispatch = detail.get("dispatch") or {}
            projection = detail.get("projection") or {}
            parent = projection.get("parent") or {}
            supervisor_id = dispatch.get("creatorDispatchId")
            owners = task_owners.get(parent.get("taskId")) or []
            owner = supervisor_id if supervisor_id in owners else None
            if (owner and projection.get("role") == "worker"
                    and isinstance(dispatch.get("createdAt"), str) and dispatch.get("createdAt")
                    and isinstance(dispatch.get("id"), str) and dispatch.get("id")):
                value = (dispatch["createdAt"], dispatch["id"])
                if owner not in earliest or value < earliest[owner]:
                    earliest[owner] = value
        for owner, (_, child_id) in earliest.items():
            result[owner] = child_id
    return result


def na_fila(pasta):
    """Minutos do pedido mais antigo desta pasta parado na fila da máquina (vaga.py sem filho), ou None."""
    achados = []
    for p in glob.glob("/proc/[0-9]*"):
        try:
            c = open(f"{p}/cmdline").read().split("\0")
            if not any(x.endswith("/vaga.py") for x in c[:3]) or not os.readlink(f"{p}/cwd").startswith(pasta):
                continue
            if not open(f"{p}/task/{os.path.basename(p)}/children").read().strip():
                achados.append((time.time() - os.stat(p).st_ctime) / 60)
        except OSError:
            continue
    return max(achados, default=None)


def dura(s):
    return f"{s:.0f} segundos" if s < 120 else f"{s / 60:.0f} minutos"


def decide(segundos, tem, nivel):
    if tem:
        return None
    return 2 if segundos >= AGE and nivel < 2 else 1 if segundos >= AVISO and nivel < 1 else None


def recado(t, segundos, fila):
    corpo = (f"Você abriu há {dura(segundos)} e ainda não tem WORKER. Regra do dono, de 23/12: todo SUPERVISOR tem ao menos um WORKER "
             "em até 90 segundos.\n\n")
    if fila:
        corpo += (f"O seu pedido está na fila da máquina, e eu vou abrir a vaga. Enquanto isso, chame pela ferramenta Agent, "
                  "que não usa vaga, um WORKER especialista para o que dá para adiantar: o contrato da próxima parte, os testes ou a revisão.\n\n")
    else:
        corpo += ("Chame agora um WORKER especialista pela ferramenta Agent, que não usa vaga, para o que você está fazendo sozinho: leitura, "
                  "contrato, testes ou experimento. Se as partes não dependem uma da outra, chame os WORKERS juntos.\n\n")
    return corpo + "Se algo impede, responda em uma linha dizendo o quê."


def vivos():
    """Os trabalhos vivos: os meus pela lista de trabalhos; os dos outros bots pelos itens Em andamento (a Orca só mostra a cada bot os dele)."""
    supervisores, _ = nascimentos()
    if not supervisores:
        return []
    r = {w["dispatchId"]: {"id": w["dispatchId"], "titulo": w["title"], "pasta": w.get("workspace") or "", "desde": w["startedAt"] / 1000, "bot": BOTS[0], "agente": w.get("agent")}
         for w in orca("bot", "work", "list", "--bot", BOTS[0])["items"]
         if w["state"] == "working" and w.get("dispatchId")}
    for b in BOTS[1:]:
        for i in orca("bot", "item", "list", "--bot", b, "--status", "in-progress", "--limit", "60")["items"]:
            for l in orca("bot", "item", "show", str(i["number"]))["item"].get("links") or []:
                if (l.get("kind") == "dispatch" and l.get("state") == "working" and l.get("ref")):
                    r.setdefault(l["ref"], {"id": l["ref"], "titulo": l["title"], "pasta": "", "desde": l["startedAt"] / 1000, "bot": b, "agente": l["agent"]})
    vivos_correlacionados = []
    for dispatch_id, alvo in r.items():
        try:
            detalhe = orca("orchestration", "worker-show", "--dispatch", dispatch_id, "--full")
        except Exception:
            continue
        nascimento = supervisor_por_worker_show(dispatch_id, detalhe, supervisores)
        if nascimento is not None:
            alvo["nascimento"] = nascimento
            vivos_correlacionados.append(alvo)
    return vivos_correlacionados


def volta(memo, seco=False):
    sup, exe = nascimentos()
    alvos = vivos()
    elegiveis = {t["id"]: t["nascimento"] for t in alvos}
    snapshot = inventario_workers(list(elegiveis)) if elegiveis else {}
    for t in alvos:
        s = elegiveis.get(t["id"])
        # Compatibilidade com instalações legadas que ainda não registram nenhum
        # nascimento de Supervisor; com registro presente, só vale o dispatch exato.
        if not s and sup:
            continue
        segundos = time.time() - t["desde"]
        tem = primeiro_worker(s, exe) if s else None
        if snapshot and snapshot.get(t["id"]):
            tem = tem if tem else t["desde"]
        if not tem and not seco and AVISO - 8 <= segundos < AVISO:  # a consulta à Orca terminou antes da hora: espera os 90 e olha de novo
            time.sleep(AVISO - segundos); sup, exe = nascimentos()
            detalhe = orca("orchestration", "worker-show", "--dispatch", t["id"], "--full")
            s, segundos = supervisor_por_worker_show(t["id"], detalhe, sup), time.time() - t["desde"]
            if not s:
                continue
            tem = primeiro_worker(s, exe) if s else None
            if snapshot and snapshot.get(t["id"]):
                tem = tem if tem else t["desde"]
        nivel = decide(segundos, tem, memo.get(t["id"], 0))
        if seco:
            print(f"{t['titulo'][:46]:46} {segundos / 60:5.1f} min  {(s or {}).get('nome') or 'SEM REGISTRO':12} "
                  f"{'WORKER aos %.1f min' % ((tem - t['desde']) / 60) if tem else 'SEM WORKER'}  {'faria: %s' % nivel if nivel else ''}")
        if not nivel or seco:
            continue
        fila = na_fila(s["pasta"]) if s else None
        diz(f"SEM_WORKER nivel={nivel} {t['id']} {dura(segundos)}, {'na fila há %.0f min' % fila if fila else 'fora da fila'}: {t['titulo']}")
        memo[t["id"]] = nivel
        json.dump(memo, open(MEMO + ".novo", "w")); os.replace(MEMO + ".novo", MEMO)
        if nivel == 1:
            try:
                orca("orchestration", "send", "--to", f"dispatch:{t['id']}", "--type", "handoff", "--subject", "Você está sem WORKER: chame um agora", "--body", recado(t, segundos, fila))
            except Exception as e:
                diz("recado ao SUPERVISOR falhou:", repr(e)[:200])
            continue  # o recado já foi para ele; a mim, só se passar de 3 minutos
        try:
            destino = ["--to", EU, "--chat", CHAT] if CHAT else ["--to", EU]
            orca("orchestration", "send", *destino, "--type", "handoff", "--subject", f"SUPERVISOR sem WORKER há {dura(segundos)}: {t['titulo']}"[:120],
                 "--body", f"Trabalho {t['id']}, do bot {t['bot']}, na pasta {t['pasta']}. " + (f"O pedido dele espera vaga há {fila:.0f} min: abra a vaga para ele. " if fila else "Ele não está na fila da máquina. ") + "Já passaram 3 minutos: abra a vaga ou troque o SUPERVISOR.")
        except Exception:  # ligado de dentro do meu próprio chat, a Orca não deixa mandar: a linha nivel=2 acorda quem vigia este log
            diz(f"ACORDA {t['id']}: SUPERVISOR sem WORKER há {dura(segundos)}")


def historico():
    sup, exe = nascimentos()
    linhas = []
    for s in sup:
        t = primeiro_worker(s, exe)
        linhas.append((s["t"], (t - s["t"]) / 60 if t else None, s.get("nome") or "?", os.path.basename(s["pasta"])))
    m = sorted(x[1] for x in linhas if x[1] is not None)
    print(f"{len(linhas)} SUPERVISORES, {len(m)} com WORKER; mediana {m[len(m)//2]:.1f} min; até 90 s: {sum(x <= AVISO / 60 for x in m)}; mais: {sum(x > AVISO / 60 for x in m)}; sem nenhum: {len(linhas) - len(m)}")
    for a in linhas[-14:]:
        print(time.strftime("%d/%m %H:%M", time.localtime(a[0])), f"{a[2]:10} {a[3][:28]:28}", "sem WORKER" if a[1] is None else f"{a[1]:.1f} min")


def prova():
    assert decide(89, None, 0) is None and decide(90, None, 0) == 1 and decide(120, None, 1) is None
    assert decide(180, None, 1) == 2 and decide(900, None, 0) == 2 and decide(900, None, 2) is None and decide(900, 5.0, 0) is None
    sup = [{"t": 100, "pasta": "/w/a", "sessao": "x"}, {"t": 5000, "pasta": "/w/b", "sessao": "y"}, {"t": 5003, "pasta": "/w/c", "sessao": "z"}]
    assert sessao_de({"desde": 4998, "pasta": "c"}, sup)["sessao"] == "z"        # duas abertas juntas: vale a pasta
    assert sessao_de({"desde": 4998, "pasta": "spec/x"}, sup)["sessao"] == "y"   # a Orca mostrou o branch: vale a mais perto
    assert sessao_de({"desde": 9000, "pasta": "a"}, sup)["sessao"] == "x"        # reaberta: vale o registro antigo
    assert sessao_de({"desde": 9000, "pasta": "nova"}, sup) is None
    assert primeiro_worker({"t": 100, "sessao": "nao-existe-1", "orca": "o"}, [{"t": 90, "orca": "o"}, {"t": 160, "orca": "o"}]) == 160
    print("PROVA=OK")


def laco():
    t = open(TRAVA, "a+")
    try:
        fcntl.flock(t, fcntl.LOCK_EX | fcntl.LOCK_NB)
    except OSError:
        sys.exit("JA_RODA")
    t.truncate(0); t.write(str(os.getpid())); t.flush()
    memo = json.load(open(MEMO)) if os.path.exists(MEMO) else {}
    olhado, ultima = {}, 0
    while True:
        try:
            agora = time.time(); sup, exe = nascimentos()
            atrasados = {s["sessao"]: 2 if agora - s["t"] >= AGE else 1 for s in sup if s.get("sessao") and AVISO - 8 <= agora - s["t"] <= 3600}
            atrasados = {k: n for k, n in atrasados.items() if olhado.get(k, 0) < n and not primeiro_worker(next(s for s in sup if s.get("sessao") == k), exe)}
            if atrasados or agora - ultima >= ORCA_S:
                volta(memo); olhado.update(atrasados); ultima = agora
        except Exception as e:  # a Orca pode estar reiniciando
            diz("erro:", repr(e)[:200])
        time.sleep(VOLTA)


def roda():
    with open(TRAVA, "a") as t:
        try:
            fcntl.flock(t, fcntl.LOCK_EX | fcntl.LOCK_NB); return False
        except OSError:
            return True


if __name__ == "__main__":
    modo = sys.argv[1] if len(sys.argv) > 1 else "estado"
    if modo in ("prova", "historico", "laco"):
        globals()[modo]()
    elif modo == "uma":
        volta({}, "--seco" in sys.argv)
    elif modo == "para":
        if roda():
            os.kill(int(open(TRAVA).read()), signal.SIGTERM); time.sleep(1)
        print("SEM_WORKER=RODA" if roda() else "SEM_WORKER=PARADO")
    else:
        if modo == "liga" and not roda():
            subprocess.Popen([sys.executable, __file__, "laco"], stdin=subprocess.DEVNULL, stdout=open(LOG, "a"), stderr=subprocess.STDOUT, start_new_session=True)
            time.sleep(1.5)
        print("SEM_WORKER=RODA" if roda() else "SEM_WORKER=PARADO"); os.system(f"tail -n 5 {LOG} 2>/dev/null")
