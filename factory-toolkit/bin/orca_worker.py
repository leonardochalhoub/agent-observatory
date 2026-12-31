"""Evidence from Orca's official orchestration records for a WORKER settlement."""
import json
import os
import re
import shlex
import subprocess


class EvidenciaInvalida(ValueError):
    """The Orca record cannot prove this worker's attribution."""


def _resultado(argv, cli, timeout=20):
    comando = shlex.split(cli) if cli else ["orca"]
    if not comando:
        raise EvidenciaInvalida("CLI oficial do Orca indisponível")
    try:
        r = subprocess.run([*comando, *argv, "--json"], capture_output=True, text=True, timeout=timeout)
        envelope = json.loads(r.stdout)
    except (OSError, subprocess.SubprocessError, ValueError, TypeError):
        raise EvidenciaInvalida("não foi possível ler a fonte oficial do Orca") from None
    if r.returncode != 0 or not isinstance(envelope, dict) or envelope.get("ok") is not True:
        raise EvidenciaInvalida("a fonte oficial do Orca recusou a consulta")
    resultado = envelope.get("result")
    if not isinstance(resultado, (dict, list)):
        raise EvidenciaInvalida("resposta incompleta da fonte oficial do Orca")
    return resultado


def _sessao(worker):
    ids = [e.get("sessionId") for e in worker.get("effects", [])
           if isinstance(e, dict) and e.get("kind") == "terminal" and isinstance(e.get("sessionId"), str)]
    return ids[0] if len(ids) == 1 else ""


def _terminal_session(worker):
    effects = worker.get("effects", [])
    if not isinstance(effects, list):
        raise EvidenciaInvalida("efeitos terminais ausentes no registro oficial")
    ids = [e["sessionId"] for e in effects if isinstance(e, dict)
           and e.get("kind") == "terminal" and isinstance(e.get("sessionId"), str) and e["sessionId"]]
    if len(ids) > 1:
        raise EvidenciaInvalida("sessão terminal ambígua no registro oficial")
    return ids[0] if ids else ""


def _cadeia(dispatch_id, initial, run_id, cli, creator=None):
    """Load the official follow-up chain, newest first, then return it oldest first."""
    rows = []
    seen = set()
    current_id, current = dispatch_id, initial
    while True:
        d, w = current.get("dispatch"), current.get("worker")
        if (not isinstance(d, dict) or not isinstance(w, dict) or d.get("id") != current_id
                or d.get("runId") != run_id):
            raise EvidenciaInvalida("elo da retomada ausente, divergente ou em outro run Orca")
        if current_id in seen:
            raise EvidenciaInvalida("cadeia circular de retomada Orca")
        seen.add(current_id)
        if creator is not None and d.get("creatorDispatchId") != creator:
            raise EvidenciaInvalida("criador do WORKER mudou na cadeia de retomada")
        rows.append((current_id, current, d, w))
        previous_id = d.get("followUpOf")
        if previous_id is None:
            break
        if not isinstance(previous_id, str) or not re.fullmatch(r"ctx_[A-Za-z0-9_-]+", previous_id):
            raise EvidenciaInvalida("elo followUpOf inválido na cadeia Orca")
        if previous_id in seen:
            raise EvidenciaInvalida("cadeia circular de retomada Orca")
        current_id = previous_id
        current = _resultado(["orchestration", "worker-show", "--dispatch", current_id, "--full"], cli)
    return list(reversed(rows))


def _efeito_terminal(worker, action):
    effects = worker.get("effects", [])
    matches = [e for e in effects if isinstance(e, dict) and e.get("kind") == "terminal"
               and e.get("action") == action] if isinstance(effects, list) else []
    if len(matches) != 1:
        raise EvidenciaInvalida("efeito oficial de terminal não prova a retomada")
    return matches[0]


def _provar_recurso(rows, session):
    """Prove resource ownership and terminal continuity across a follow-up chain."""
    resources = []
    for did, record, dispatch, worker in rows:
        resource = record.get("terminalResource")
        if not isinstance(resource, dict):
            raise EvidenciaInvalida("recurso terminal ausente na cadeia de retomada")
        rid, handle = resource.get("id"), resource.get("terminalHandle")
        if not isinstance(rid, str) or not rid or not isinstance(handle, str) or not handle:
            raise EvidenciaInvalida("recurso terminal incompleto na cadeia de retomada")
        resources.append((did, worker, resource))

    handles = {resource["terminalHandle"] for _, _, resource in resources}
    if len(handles) != 1:
        raise EvidenciaInvalida("handle terminal diverge na cadeia de retomada")
    handle = next(iter(handles))
    ids = [resource["id"] for _, _, resource in resources]
    recreated = any(left != right for left, right in zip(ids, ids[1:]))

    for key in ("worktreeId", "endpointIncarnation"):
        values = [resource.get(key) for _, _, resource in resources]
        present = [value for value in values if value is not None]
        if present and (len(present) != len(values) or any(not isinstance(v, str) or not v for v in values)
                        or len(set(values)) != 1):
            raise EvidenciaInvalida("worktree ou encarnação do terminal diverge na retomada")
        if recreated and (len(present) != len(values) or any(not isinstance(v, str) or not v for v in values)):
            raise EvidenciaInvalida("recadastro sem worktree e encarnação comprovados")

    for i in range(1, len(resources)):
        _, _, previous = resources[i - 1]
        _, _, current = resources[i]
        if previous["id"] == current["id"]:
            left, right = previous.get("endpointId"), current.get("endpointId")
            if left is not None and right is not None and left != right:
                raise EvidenciaInvalida("endpoint do mesmo recurso terminal diverge")

    segments = []
    for item in resources:
        if not segments or segments[-1][-1][2]["id"] != item[2]["id"]:
            if any(segment[0][2]["id"] == item[2]["id"] for segment in segments):
                raise EvidenciaInvalida("recurso terminal reaparece fora da ordem da retomada")
            segments.append([item])
        else:
            segments[-1].append(item)

    for index, segment in enumerate(segments):
        segment_ids = [item[0] for item in segment]
        for did, _, resource in segment:
            if resource.get("originDispatchId") != segment_ids[0]:
                raise EvidenciaInvalida("origem do recurso terminal diverge da cadeia oficial")
        if len(segment) > 1 or index > 0:
            latest = segment[-1][2]
            prior = latest.get("priorOwnerDispatchIds")
            if (not isinstance(prior, list) or any(not isinstance(x, str) or not x for x in prior)
                    or len(prior) != len(set(prior))):
                raise EvidenciaInvalida("ordem dos donos anteriores do terminal não confere")
            owner = latest.get("ownerDispatchId")
            if owner == segment_ids[-1]:
                if prior != segment_ids[:-1]:
                    raise EvidenciaInvalida("dono atual do terminal diverge da sequência oficial")
            elif (owner in segment_ids or prior[:len(segment_ids)] != segment_ids):
                raise EvidenciaInvalida("dono atual do terminal contradiz a sequência oficial")

    if recreated:
        first_effect = _efeito_terminal(rows[0][3], "created")
        if first_effect.get("id") != handle or _terminal_session(rows[0][3]) != session:
            raise EvidenciaInvalida("origem não prova criação do terminal retomado")
        for i in range(1, len(resources)):
            if resources[i - 1][2]["id"] == resources[i][2]["id"]:
                continue
            reused = _efeito_terminal(resources[i][1], "reused")
            if reused.get("id") != handle:
                raise EvidenciaInvalida("recadastro não prova reaproveitamento do mesmo terminal")


def _resolver_cadeia(rows):
    session = _terminal_session(rows[0][3])
    if not session:
        raise EvidenciaInvalida("origem da retomada não prova sessão terminal")
    for _, _, _, worker in rows:
        current = _terminal_session(worker)
        if current and current != session:
            raise EvidenciaInvalida("sessão terminal diverge na cadeia de retomada")
    _provar_recurso(rows, session)
    return session


def _sessao_retornada(dispatch_id, record, run_id, cli, creator=None):
    d = record.get("dispatch")
    direct = _terminal_session(record.get("worker", {}))
    if not isinstance(d, dict) or d.get("followUpOf") is None:
        if not direct:
            raise EvidenciaInvalida("sessão terminal ausente no registro oficial")
        return direct
    return _resolver_cadeia(_cadeia(dispatch_id, record, run_id, cli, creator=creator))


def mesmo_modelo(lancado, admitido):
    """O apelido do lançamento casa com o id completo admitido da mesma família; outra família ou versão, nunca."""
    if lancado == admitido:
        return True
    return (lancado in ("haiku", "sonnet", "opus") and isinstance(admitido, str)
            and re.fullmatch(rf"claude-{lancado}-\d+-\d+(?:-\d{{8}})?", admitido) is not None)


def _effective(worker):
    options = worker.get("startOptions")
    if not isinstance(options, dict):
        return {}, {}, {}
    launch, runtime = options.get("launch"), options.get("runtime")
    launch = launch if isinstance(launch, dict) else {}
    runtime = runtime if isinstance(runtime, dict) else {}
    effective = launch.get("effective")
    return options, effective if isinstance(effective, dict) else {}, runtime


def _resultado_textual(value):
    """Collect only scalar result values internally; never return or print worker text."""
    if isinstance(value, str):
        try:
            parsed = json.loads(value)
        except ValueError:
            return [value]
        return _resultado_textual(parsed)
    if isinstance(value, dict):
        return [s for child in value.values() for s in _resultado_textual(child)]
    if isinstance(value, list):
        return [s for child in value for s in _resultado_textual(child)]
    return []


def _task_spec(run_id, task_id, cli, commit):
    result = _resultado(["orchestration", "task-list", "--run", run_id, "--full"], cli)
    rows = result if isinstance(result, list) else result.get("tasks")
    if not isinstance(rows, list):
        raise EvidenciaInvalida("task-list oficial sem lista de tarefas")
    matches = [t for t in rows if isinstance(t, dict) and t.get("id") == task_id]
    if len(matches) != 1:
        raise EvidenciaInvalida("taskId do despacho não é único no registro oficial")
    task = matches[0]
    spec = task.get("spec")
    if not isinstance(spec, str):
        raise EvidenciaInvalida("spec original do WORKER ausente no registro oficial")
    # O despacho pode repetir; a autoria vem da primeira linha da task exata, nunca de texto posterior.
    linha = spec.splitlines()[0] if spec.splitlines() else ""
    papel = re.fullmatch(r"Papel:\s*worker\s+([^|\r\n]+?)\s*\|\s*(agentspec:[A-Za-z0-9_.-]+:[A-Za-z0-9_.-]+|[A-Za-z0-9_][A-Za-z0-9_.-]*?)\.?\s*", linha)
    if not papel:
        raise EvidenciaInvalida("primeira linha do spec original não declara WORKER especialista")
    committed = any(re.search(rf"(?<![0-9a-f]){re.escape(commit)}(?![0-9a-f])", text, re.I)
                    for text in _resultado_textual(task.get("result")))
    if not committed:
        raise EvidenciaInvalida("SHA completo não consta no resultado oficial da tarefa do WORKER")
    return papel.group(1).strip(), papel.group(2)


def evidencia(dispatch_id, supervisor_session, cli=None, worker_commit=None):
    """Return only verified metadata for a completed Orca dispatch and its exact task."""
    if not isinstance(dispatch_id, str) or not re.fullmatch(r"ctx_[A-Za-z0-9_-]+", dispatch_id):
        raise EvidenciaInvalida("identificador de despacho inválido")
    if not isinstance(supervisor_session, str) or not supervisor_session:
        raise EvidenciaInvalida("sessão supervisora ausente")
    if not isinstance(worker_commit, str) or not re.fullmatch(r"[0-9a-f]{40,64}", worker_commit, re.I):
        raise EvidenciaInvalida("SHA completo do commit do WORKER ausente")
    cli = cli if cli is not None else os.environ.get("ORCA_CLI_COMMAND", "orca")

    child = _resultado(["orchestration", "worker-show", "--dispatch", dispatch_id, "--full"], cli)
    d, w = child.get("dispatch"), child.get("worker")
    if not isinstance(d, dict) or not isinstance(w, dict) or d.get("id") != dispatch_id:
        raise EvidenciaInvalida("despacho oficial ausente ou divergente")
    task_id, run_id, parent_id = d.get("taskId"), d.get("runId"), d.get("creatorDispatchId")
    if not all(isinstance(x, str) and x for x in (task_id, run_id, parent_id)):
        raise EvidenciaInvalida("despacho sem tarefa, run ou supervisora de origem")
    if d.get("status") != "completed" or w.get("state") != "succeeded":
        raise EvidenciaInvalida("WORKER Orca não concluiu com sucesso")
    worker_chain = None
    if d.get("followUpOf") is None:
        child_session = _terminal_session(w)
        if not child_session:
            raise EvidenciaInvalida("sessão terminal ausente no registro oficial")
    else:
        worker_chain = _cadeia(dispatch_id, child, run_id, cli, creator=parent_id)
        child_session = _resolver_cadeia(worker_chain)
    options, effective, admitted = _effective(w)
    model, effort = admitted.get("model"), admitted.get("effort")
    if admitted.get("source") != "admitted" or not isinstance(model, str) or not model.strip():
        raise EvidenciaInvalida("sessão ou modelo admitido do WORKER ausente no registro oficial")
    if not isinstance(effort, str) or not effort.strip():
        raise EvidenciaInvalida("esforço admitido do WORKER ausente no registro oficial")
    if worker_chain is None:
        if not mesmo_modelo(effective.get("model"), model) or effective.get("effort") != effort:
            raise EvidenciaInvalida("modelo ou esforço admitido diverge do lançamento oficial")
    else:
        origin_effective = _effective(worker_chain[0][3])[1]
        if not mesmo_modelo(origin_effective.get("model"), model) or origin_effective.get("effort") != effort:
            raise EvidenciaInvalida("modelo ou esforço admitido diverge do lançamento oficial da origem")
        for _, _, _, resumed_worker in worker_chain[1:]:
            resumed_effective = _effective(resumed_worker)[1]
            if ((resumed_effective.get("model") is not None and not mesmo_modelo(resumed_effective.get("model"), model))
                    or (resumed_effective.get("effort") is not None and resumed_effective.get("effort") != effort)):
                raise EvidenciaInvalida("modelo ou esforço admitido diverge do lançamento oficial")

    parent = _resultado(["orchestration", "worker-show", "--dispatch", parent_id, "--full"], cli)
    pd, pw = parent.get("dispatch"), parent.get("worker")
    if not isinstance(pd, dict) or not isinstance(pw, dict) or pd.get("id") != parent_id:
        raise EvidenciaInvalida("despacho oficial da supervisora ausente ou divergente")
    if pd.get("runId") != run_id:
        raise EvidenciaInvalida("despacho pai pertence a outro run Orca")
    if pd.get("followUpOf") is None:
        if _terminal_session(pw) != supervisor_session:
            raise EvidenciaInvalida("despacho pertence a outra sessão supervisora")
    elif _sessao_retornada(parent_id, parent, run_id, cli) != supervisor_session:
        raise EvidenciaInvalida("despacho pertence a outra sessão supervisora")

    name, specialist = _task_spec(run_id, task_id, cli, worker_commit.lower())
    workspace_id = (w.get("startOptions") or {}).get("resolvedWorktreeId")
    folder = workspace_id.split("::", 1)[-1] if isinstance(workspace_id, str) and "::" in workspace_id else ""
    return {"dispatch": dispatch_id, "task_id": task_id, "run_id": run_id,
            "supervisor_session": supervisor_session, "worker_session": child_session,
            "worker": name, "especialista": specialist, "modelo": model.strip(),
            "esforco": effort, "pasta": folder,
            "agente": (effective.get("agent") or options.get("agent") or "")}


def commit_verificado(root, commit, aceito):
    """Canonicalize a worker SHA and prove it is included in the accepted tree."""
    if not isinstance(commit, str) or not re.fullmatch(r"[0-9a-f]{7,64}", commit, re.I):
        raise EvidenciaInvalida("SHA do commit do WORKER inválido")
    try:
        full = subprocess.run(["git", "rev-parse", "--verify", f"{commit}^{{commit}}"], cwd=root,
                              check=True, capture_output=True, text=True).stdout.strip().lower()
        subprocess.run(["git", "merge-base", "--is-ancestor", full, aceito], cwd=root,
                       check=True, capture_output=True, text=True)
    except (OSError, subprocess.SubprocessError):
        raise EvidenciaInvalida("commit do WORKER não existe ou não entrou no commit aceito") from None
    return full
