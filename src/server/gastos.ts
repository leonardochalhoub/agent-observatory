// Gastos do primeiro nível da aba Tokenomics ("Cada centavo tem dono"): as chamadas do período, por dia, factory, papel e quem.
// Reusa o `Map` de chamadas de `montaContas` (sem consulta nova às chamadas); só lê as execuções `fabrica_role`, que ficam de fora dele.
import type { Gastos, Linha, Papel } from "../lib/gastos";
import type { Db } from "./db";
import { SEM_FACTORY } from "./factories";
import { callsByRun, type Call } from "./metrics";
import { papeisDoGrafo, type Papel as PapelDoGrafo } from "./papeis";
import { repoOf } from "./label";

interface RunDaConta {
  id: number;
  role: string | null;
  papel: string | null;
  kind: string;
  especialista: string | null;
  cwd: string | null;
  project: string | null;
}

/** Papel de tela: bot vence; sub-worker é worker (quem foi delegado por quem também foi); o resto de fora é agente. */
function papelDe(kind: string, papel: PapelDoGrafo | undefined): Papel {
  if (kind === "bot") return "bot";
  if (papel === "juiz" || papel === "supervisor") return papel;
  if (papel === "worker" || papel === "sub-worker") return "worker";
  return "agente";
}

/** A última parte de `run.especialista` (depois do último `:`); vazio ou ausente é `null`. */
function quemDe(especialista: string | null): string | null {
  const ultimo = (especialista ?? "").split(":").pop()?.trim() ?? "";
  return ultimo === "" ? null : ultimo;
}

/**
 * As linhas do primeiro nível e o instante da chamada mais nova. `chamadas` é o `Map` de `montaContas`; `dona` é a factory
 * de cada execução (sem factory, `SEM_FACTORY` ou ausente); `diaDe` é o dia de São Paulo de um instante (`diaBR`).
 */
export function gastosDaResposta(db: Db, chamadas: Map<number, Call[]>, dona: Map<number, string>, diaDe: (ms: number) => string): Gastos {
  const todas = new Map(chamadas);
  const fabrica = (db.raw.prepare("SELECT id FROM run WHERE kind = 'fabrica_role'").all() as unknown as { id: number }[]).map((r) => r.id);
  for (const [id, lista] of callsByRun(db, fabrica)) todas.set(id, lista);

  const runs = db.raw.prepare("SELECT id, role, papel, kind, especialista, cwd, project FROM run").all() as unknown as RunDaConta[];
  const papeis = papeisDoGrafo(db, runs);
  const porId = new Map(runs.map((r) => [r.id, r]));

  const grupos = new Map<string, Linha>();
  let corte: number | null = null;
  for (const [id, lista] of todas) {
    const run = porId.get(id);
    if (!run) continue;
    const factory = dona.get(id);
    const factoryDaLinha = factory === undefined || factory === SEM_FACTORY ? null : factory;
    const papel = papelDe(run.kind, papeis.get(id));
    const quem = run.kind === "bot" ? repoOf(run.cwd, run.project ?? "") : quemDe(run.especialista);
    for (const c of lista) {
      const ms = c.ts === null ? NaN : Date.parse(c.ts);
      if (Number.isNaN(ms)) continue;
      const dia = diaDe(ms);
      const chave = JSON.stringify([dia, factoryDaLinha, papel, quem]);
      const linha = grupos.get(chave) ?? { dia, factory: factoryDaLinha, papel, quem, nano: 0, chamadas: 0, semPreco: 0 };
      if (c.nanoUsd !== null) linha.nano += c.nanoUsd;
      // sem preço é chamada sem preço que não é "sem tokens" (o mesmo critério de `missing` do FinOps)
      else if (!c.noTokens) linha.semPreco++;
      linha.chamadas++;
      grupos.set(chave, linha);
      corte = corte === null ? ms : Math.max(corte, ms);
    }
  }
  return { corte: corte === null ? null : new Date(corte).toISOString(), linhas: [...grupos.values()], chegada: null };
}
