// Especialista de cada execução, gravado no banco a cada derivação (a tabela está em src/lib/papel.ts).
// O papel não é gravado: runTree o calcula pela posição a cada leitura.
import { candidatos, resolve, tipoDoPedido, type Declarado, type Entrada, type Fonte, type Tipo } from "../lib/papel";
import type { PedidoDaOrca } from "./derive";
import type { Db } from "./db";

/** A chamada Agent/Task do pai que criou o subagente (casada pelo tool_use_id). */
const CALL = `SELECT body, src_path, src_line, read_at FROM event
  WHERE ref = ? AND type = 'tool_call' AND name IN ('Agent', 'Task') AND run_id <> ? ORDER BY id LIMIT 1`;

interface Local {
  path: string | null;
  line: number | null;
  lido: string | null;
}

function declaradoOf(v: unknown): Declarado[] | null {
  if (typeof v !== "string") return null;
  try {
    const list = JSON.parse(v);
    return Array.isArray(list) ? list.filter((d) => d && typeof d.papel === "string" && typeof d.especialista === "string") : null;
  } catch {
    return null; // registro que não lê como JSON não declara nada
  }
}

function subagentTypeOf(body: unknown): string | null {
  try {
    const tipo = JSON.parse(String(body))?.subagent_type;
    return typeof tipo === "string" ? tipo : null;
  } catch {
    return null;
  }
}

/** Pedido do verificador (mensagens do juiz): a folha que ele cita é a do registro dele. */
const PEDIDO = `SELECT run_id, body FROM event WHERE type = 'message' AND name = 'user'
  AND run_id IN (SELECT id FROM run WHERE role = 'judge') ORDER BY ts, id`;
const CITADA = /^You are an adversarial verifier\.[\s\S]*?You are reviewing a change for task (T-\d{8}-[\p{L}\p{N}_-]+)/u;

/** Linha do medidor (`factory/runs.jsonl`) de uma folha: o que ela declara e onde está a linha. */
interface Folha {
  declarado: Declarado[];
  local: Local;
}
interface Registro extends Folha {
  papel: string;
  /** tipo do juiz, pelo pedido que cita a folha */
  tipo?: Tipo;
}

/**
 * Grava especialista,catálogo e a fonte de cada valor (fontes = NULL quando nenhum tem valor) e o papel gravado: `supervisor`,
 * `worker` (a Orca entregou o pedido) ou NULL. `registrados`: fonte 5, por id da execução. `pedidos`: fonte 6 e o papel entregue.
 */
export function deriveAgentes(db: Db, registrados: Map<number, string> = new Map(), supervisoresNascidos: Set<number> = new Set(), pedidos: Map<number, PedidoDaOrca> = new Map()): void {
  const runs = db.raw.prepare("SELECT id, external_id, source, kind, role, name, task_id, tool_use_id, declarado, agente_aberto, src_path, src_line, read_at FROM run ORDER BY id").all() as any[];
  const porId = new Map<number, any>(runs.map((r) => [r.id, r]));
  // registro do medidor por folha: a última linha declarada de cada id (a ordem é a de ingestão)
  const folhas = new Map<string, Folha>();
  for (const r of runs) {
    const declarado = r.kind === "fabrica_role" && r.task_id ? declaradoOf(r.declarado) : null;
    if (declarado) folhas.set(r.task_id, { declarado, local: { path: r.src_path, line: r.src_line, lido: r.read_at } });
  }
  // aresta de origem `loop`: cada executor aponta ao supervisor que o ligou, e o supervisor lista os que ligou
  const supervisorDe = new Map<number, number>();
  const executoresDe = new Map<number, number[]>();
  for (const e of db.raw.prepare("SELECT from_id, to_id FROM edge WHERE origin = 'loop' ORDER BY to_id").all() as { from_id: number; to_id: number }[]) {
    supervisorDe.set(e.to_id, e.from_id);
    executoresDe.set(e.from_id, [...(executoresDe.get(e.from_id) ?? []), e.to_id]);
  }
  // linha do runs.jsonl que cita a sessão Claude do supervisor (evento `registro`): vale a mais recente, na ordem `ts, id`
  const supervisorLinha = new Map<string, Registro>();
  for (const e of db.raw.prepare("SELECT body, src_path, src_line, read_at FROM event WHERE type = 'registro' ORDER BY ts, id").all() as any[]) {
    try {
      const corpo = JSON.parse(String(e.body));
      const sessao = corpo?.supervisor_sessao?.claude;
      if (typeof sessao !== "string") continue;
      const declarado = declaradoOf(JSON.stringify(corpo.agentes ?? [])) ?? [];
      supervisorLinha.set(sessao, { papel: "supervisor", declarado, local: { path: e.src_path, line: e.src_line, lido: e.read_at } });
    } catch {
      continue; // corpo que não lê como JSON não declara nada
    }
  }
  // sessão principal que chamou a skill da Fábrica
  const comSkill = new Set<number>();
  for (const e of db.raw.prepare("SELECT run_id, body FROM event WHERE type = 'tool_call' AND name = 'Skill'").all() as { run_id: number; body: string }[])
    try {
      if (JSON.parse(String(e.body))?.skill === "fabrica") comSkill.add(e.run_id);
    } catch {
      continue;
    }
  // a folha citada no pedido do verificador (a primeira mensagem que cita uma), com o tipo do juiz que esse pedido declara
  const citada = new Map<number, { task: string; tipo: Tipo }>();
  for (const m of db.raw.prepare(PEDIDO).all() as { run_id: number; body: string }[]) {
    const achada = citada.has(m.run_id) ? undefined : String(m.body).match(CITADA)?.[1];
    if (achada) citada.set(m.run_id, { task: achada, tipo: tipoDoPedido(String(m.body)) });
  }
  // a folha é o task_id sem o sufixo numérico (`T-AAAAMMDD-fol-c2-1235` → `T-AAAAMMDD-fol-c2`)
  const folha = (task: string | null | undefined): Folha | undefined => {
    const id = task?.replace(/-\d+$/, "");
    return id ? folhas.get(id) : undefined;
  };
  const com = (papel: string, f: Folha | undefined, tipo?: Tipo): Registro | undefined => (f ? { papel, ...f, tipo } : undefined);
  /** Registro da execução pela prova: executor (folha própria), supervisor (folhas que ligou) ou juiz (folha citada, com o tipo dele). */
  const registroDe = (r: any): Registro | undefined => {
    if (r.kind === "fabrica_role") return undefined; // a própria linha já declara (`declarado`)
    if (r.role === "judge") {
      const c = citada.get(r.id);
      return com("juiz", folha(c?.task), c?.tipo);
    }
    if (supervisorDe.has(r.id)) return com("worker", folha(r.task_id));
    // a linha que cita a sessão vem antes da regra do loop
    const linha = r.kind === "main" ? supervisorLinha.get(r.external_id) : undefined;
    if (linha) return linha;
    const ligados = executoresDe.get(r.id);
    if (!ligados) return undefined;
    // folha aberta (executor sem linha) não apaga as fechadas; a linha citada é a da primeira que tem
    const lidas = ligados.map((id) => folha(porId.get(id)?.task_id)).filter((f): f is Folha => !!f);
    if (!lidas.length) return undefined;
    return { papel: "supervisor", declarado: lidas.flatMap((f) => f.declarado), local: lidas[0]!.local };
  };
  /** Supervisor também com 0 workers: sessão em `supervisor_sessao`, nascimento de supervisor, quem abriu executor ou `main` com a skill da Fábrica. */
  const ehSupervisor = (r: any) =>
    r.kind === "main" && r.source === "claude-code" && (supervisorLinha.has(r.external_id) || supervisoresNascidos.has(r.id) || executoresDe.has(r.id) || comSkill.has(r.id));
  const papelSave = db.raw.prepare("UPDATE run SET papel = ? WHERE id = ?");
  const call = db.raw.prepare(CALL);
  const save = db.raw.prepare("UPDATE run SET especialista = ?, catalogo = ?, fontes = ? WHERE id = ?");
  for (const r of runs) {
    const chamada = r.kind === "subagent" && r.tool_use_id ? (call.get(r.tool_use_id, r.id) as any) : undefined;
    const registro = registroDe(r);
    const entrada: Entrada = {
      kind: r.kind,
      source: r.source,
      role: r.role ?? null,
      name: r.name ?? null,
      subagentType: chamada ? subagentTypeOf(chamada.body) : null,
      declarado: declaradoOf(r.declarado),
      registro: registro ? { papel: registro.papel, declarado: registro.declarado, tipo: registro.tipo } : null,
      registrado: registrados.get(r.id) ?? null,
      agentSetting: r.kind === "main" ? r.agente_aberto ?? null : null,
      pedido: pedidos.get(r.id)?.especialista ?? null,
    };
    const c = resolve(candidatos(entrada));
    // a fonte (1) está na chamada do pai; a (3) de um registro ligado, na linha do registro; as demais, na própria execução
    const local = (fonte: Fonte): Local =>
      fonte === "1" && chamada
        ? { path: chamada.src_path, line: chamada.src_line, lido: chamada.read_at }
        : fonte === "3" && registro
          ? registro.local
          : { path: r.src_path, line: r.src_line, lido: r.read_at };
    const item = (fonte: Fonte | null) => (fonte === null ? null : { fonte, ...local(fonte) });
    const fontes = c.especialistaFonte === null ? null : JSON.stringify({ especialista: item(c.especialistaFonte) });
    save.run(c.especialista, c.catalogo, fontes, r.id);
    const pedido = pedidos.get(r.id);
    papelSave.run(ehSupervisor(r) || pedido?.papel === "supervisor" ? "supervisor" : pedido ? "worker" : null, r.id);
  }
}
