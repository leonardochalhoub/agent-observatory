// Quem espera o teste do GitHub (espera-do-github): o SUPERVISOR deixou em segundo plano um comando de espera do GitHub e encerrou o turno.
// Só lê o banco. Uma consulta para todos os SUPERVISORES e uma para os avisos de fim; o relógio vem de fora (`agora`).
import type { Db } from "./db";

/** Um comando em segundo plano conta como espera até o aviso de fim ou até 60 min, o que vier antes. */
const LIMITE_MS = 60 * 60_000;

const HORA = new Intl.DateTimeFormat("en-GB", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
/** Hora de São Paulo no formato HH:MM, como o título dos nós (src/lib/caixa.ts). */
export const horaSP = (ms: number): string => HORA.format(ms);

/** `n` marcadores `?` separados por vírgula, para a consulta SQL. */
const marcas = (n: number): string => Array.from({ length: n }, () => "?").join(",");

/** O texto do comando, a partir do corpo JSON do `tool_call`; pode vir cortado, então não se exige JSON válido. */
function comandoDo(corpo: string): string | null {
  const m = /"command"\s*:\s*"((?:[^"\\]|\\.)*)"?/.exec(corpo);
  return m ? m[1]! : null;
}

/** Comando que espera o GitHub: `--espera-checks`, `gh run watch`, ou `gh pr checks` com `--watch`. */
function esperaOGithub(comando: string): boolean {
  return comando.includes("--espera-checks") || comando.includes("gh run watch") || (comando.includes("gh pr checks") && comando.includes("--watch"));
}

/**
 * Início da espera do GitHub de cada SUPERVISOR de `ids`: o comando `Bash` em segundo plano (`run_in_background` verdadeiro),
 * com até 60 min e sem aviso de fim com o mesmo `tool-use-id`. Havendo mais de um aberto, vale o mais antigo.
 * Comando sem `ref` não tem como casar com o aviso de fim, então não conta.
 */
export function esperasDoGithub(db: Db, ids: number[], agora: number): Map<number, number> {
  const saida = new Map<number, number>();
  if (ids.length === 0) return saida;

  const linhas = db.raw
    .prepare(`SELECT run_id AS run, ref, ts, body FROM event WHERE run_id IN (${marcas(ids.length)}) AND type = 'tool_call' AND name = 'Bash' AND body LIKE '%run_in_background%' ORDER BY id`)
    .all(...ids) as unknown as { run: number; ref: string | null; ts: string | null; body: string | null }[];

  const candidatos: { run: number; ref: string; inicio: number }[] = [];
  for (const l of linhas) {
    if (l.ref === null || l.ts === null || l.body === null) continue;
    const inicio = Date.parse(l.ts);
    if (Number.isNaN(inicio) || agora - inicio > LIMITE_MS) continue;
    if (!/"run_in_background"\s*:\s*true/.test(l.body)) continue;
    const comando = comandoDo(l.body);
    if (comando === null || !esperaOGithub(comando)) continue;
    candidatos.push({ run: l.run, ref: l.ref, inicio });
  }
  if (candidatos.length === 0) return saida;

  // avisos de fim (`<task-notification>`) dos mesmos SUPERVISORES, em context/blob ou message/user, numa consulta só
  const pais = [...new Set(candidatos.map((c) => c.run))];
  const avisos = db.raw
    .prepare(`SELECT run_id AS run, body FROM event WHERE run_id IN (${marcas(pais.length)}) AND ((type = 'context' AND name = 'blob') OR (type = 'message' AND name = 'user')) AND body LIKE '%<task-notification>%'`)
    .all(...pais) as unknown as { run: number; body: string | null }[];
  const fechados = new Set<string>();
  const ID_DO_AVISO = /<tool-use-id>([^<]*)<\/tool-use-id>/g;
  for (const a of avisos)
    for (const m of (a.body ?? "").matchAll(ID_DO_AVISO)) fechados.add(`${a.run}\u0000${m[1]!.trim()}`);

  for (const c of candidatos) {
    if (fechados.has(`${c.run}\u0000${c.ref}`)) continue;
    const antes = saida.get(c.run);
    if (antes === undefined || c.inicio < antes) saida.set(c.run, c.inicio);
  }
  return saida;
}
