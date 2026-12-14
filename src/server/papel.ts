// Papel e especialista de cada execução, gravados no banco a cada derivação (a tabela está em src/lib/papel.ts).
import { candidatos, resolve, type Declarado, type Entrada, type Fonte } from "../lib/papel";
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

/** Grava papel, especialista, catálogo e a fonte de cada valor (fontes = NULL quando nenhum tem valor). */
export function deriveAgentes(db: Db): void {
  const runs = db.raw.prepare("SELECT id, source, kind, role, name, tool_use_id, declarado, src_path, src_line, read_at FROM run").all() as any[];
  const call = db.raw.prepare(CALL);
  const save = db.raw.prepare("UPDATE run SET papel = ?, especialista = ?, catalogo = ?, fontes = ? WHERE id = ?");
  for (const r of runs) {
    const chamada = r.kind === "subagent" && r.tool_use_id ? (call.get(r.tool_use_id, r.id) as any) : undefined;
    const entrada: Entrada = {
      kind: r.kind,
      source: r.source,
      role: r.role ?? null,
      name: r.name ?? null,
      subagentType: chamada ? subagentTypeOf(chamada.body) : null,
      declarado: declaradoOf(r.declarado),
    };
    const c = resolve(candidatos(entrada));
    // a fonte (1) está na chamada do pai; as demais, na própria execução
    const local = (fonte: Fonte): Local =>
      fonte === "1" && chamada ? { path: chamada.src_path, line: chamada.src_line, lido: chamada.read_at } : { path: r.src_path, line: r.src_line, lido: r.read_at };
    const item = (fonte: Fonte | null) => (fonte === null ? null : { fonte, ...local(fonte) });
    const fontes =
      c.papelFonte === null && c.especialistaFonte === null
        ? null
        : JSON.stringify({ papel: item(c.papelFonte), especialista: item(c.especialistaFonte) });
    save.run(c.papel, c.especialista, c.catalogo, fontes, r.id);
  }
}
