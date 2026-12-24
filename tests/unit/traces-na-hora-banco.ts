// traces-na-hora: banco inventado (Loja Aurora, Agenda Sol, Horto Lua) e as quinze buscas cujo resultado foi gravado
// com o `listTraces` anterior à mudança, em tests/fixtures/traces-na-hora.json.
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { openDb, type Db } from "../../src/server/db";

/** Quarta-feira, 16/12/2026, 12:00 em São Paulo (15:00 UTC, UTC-3). */
export const AGORA = new Date("2026-12-16T15:00:00.000Z");

export const VITRINE = "Vitrine nova da Loja Aurora";
export const LEMBRETE = "Lembrete da Agenda Sol";

type Extra = { kind?: string; source?: string; role?: string | null; name?: string; title?: string | null; task?: string | null; fim?: string | null; outcome?: string | null };

/** Uma execução; `inicio` nulo é sessão sem horário. Sem `fim` dito, dura `id` minutos. */
export function execucao(db: Db, id: number, repo: string, inicio: string | null, o: Extra = {}) {
  const copia = repo.startsWith("cvg-");
  const fim = o.fim !== undefined ? o.fim : inicio && new Date(Date.parse(inicio) + id * 60_000).toISOString();
  db.raw
    .prepare("INSERT INTO run (id, external_id, source, kind, role, name, title, project, cwd, task_id, started_at, ended_at, outcome) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)")
    .run(id, `r${id}`, o.source ?? "claude-code", o.kind ?? "main", o.role ?? null, o.name ?? `Agente ${id}`, o.title ?? null, copia ? `-tmp-${repo}` : repo, copia ? `/tmp/${repo}` : `/home/fake/${repo}`, o.task ?? null, inicio, fim, o.outcome === undefined ? "done" : o.outcome);
}

/** Uma chamada de `entrada` tokens de entrada e 10 de saída. */
export function chamada(db: Db, run: number, msg: string, ts: string, modelo: string, entrada: number) {
  db.raw
    .prepare(
      `INSERT INTO usage (source, message_id, run_id, ts, provider, model, effort, input, output, cache_write_short, cache_write_long, cache_read, src_path, src_line, read_at, origins)
       VALUES ('claude-code',?,?,?,'anthropic',?,'low',?,10,0,0,0,'f.jsonl',1,'x','{}')`,
    )
    .run(msg, run, ts, modelo, entrada);
}

export function semeia(dir: string): { db: Db; declaracao: string } {
  const db = openDb(join(dir, "obs.db"));
  const hoje = (h: string) => `2026-12-16T${h}:00.000Z`;
  const SONNET = "claude-sonnet-5-5";
  const HAIKU = "claude-haiku-5-5";

  execucao(db, 1, "loja-aurora", hoje("10:00"), { kind: "fabrica_role", source: "fabrica", role: "supervisor", name: "supervisor", title: "Vitrine com fotos", task: "T-20261216-vitrine" });
  execucao(db, 2, "loja-aurora", hoje("10:00"), { name: "Supervisor da vitrine" });
  execucao(db, 3, "cvg-wt-aur1", hoje("10:10"), { name: "worker", task: "T-20261216-vitrine", outcome: "failed" });
  execucao(db, 4, "cvg-wt-aur1", hoje("10:20"), { name: "agent" });
  execucao(db, 5, "cvg-judge-aur1", hoje("10:30"), { name: "judge", role: "judge" });
  execucao(db, 6, "loja-aurora", "2026-12-14T13:00:00.000Z", { name: "Worker do preço" });
  execucao(db, 7, "agenda-sol", "2026-12-14T14:00:00.000Z", { name: "Supervisor do lembrete" });
  // 02:00 UTC do dia 16 é 23:00 do dia 15 em São Paulo: fica fora de "dia"
  execucao(db, 8, "agenda-sol", hoje("02:00"), { name: "Worker do lembrete", outcome: null });
  execucao(db, 9, "loja-aurora", "2026-12-02T12:00:00.000Z", { name: "Conversa sobre o estoque" });
  execucao(db, 10, "horto-lua", "2026-09-10T12:00:00.000Z", { name: "Agente do horto" });
  execucao(db, 11, "agenda-sol", "2026-03-05T12:00:00.000Z", { name: "Agente antigo" });
  execucao(db, 12, "loja-aurora", null, { name: "Sessão sem horário", outcome: null });
  execucao(db, 13, "loja-aurora", hoje("11:00"), { name: "Worker do carrinho", outcome: null });
  execucao(db, 14, "agenda-sol", hoje("12:00"), { name: "Agente do calendário", source: "codex" });

  const liga = (de: number, para: number, tipo = "spawn") => db.raw.prepare("INSERT INTO edge (from_id, to_id, kind, evidence, inferred, origin) VALUES (?,?,?,'x',0,'x')").run(de, para, tipo);
  liga(2, 3); liga(3, 4); liga(3, 5, "participated"); liga(2, 6); liga(7, 8); liga(2, 13);
  db.raw.prepare("INSERT INTO judgment (run_id, verdict, passes, judge_type, judge_temperature) VALUES (5,'UPHELD',1,'código',null)").run();

  // a 3 usa dois modelos: o filtro por modelo acha os dois
  chamada(db, 2, "m2", hoje("10:01"), SONNET, 900);
  chamada(db, 3, "m3a", hoje("10:11"), SONNET, 500);
  chamada(db, 3, "m3b", hoje("10:12"), SONNET, 400);
  chamada(db, 3, "m3c", hoje("10:13"), HAIKU, 300);
  chamada(db, 4, "m4", hoje("10:21"), HAIKU, 200);
  chamada(db, 5, "m5", hoje("10:31"), HAIKU, 100);
  // sem preço na tabela: custo nulo
  chamada(db, 6, "m6", "2026-12-14T13:01:00.000Z", "modelo-sem-preco", 5000);
  chamada(db, 7, "m7", "2026-12-14T14:01:00.000Z", SONNET, 700);
  chamada(db, 8, "m8", hoje("02:01"), HAIKU, 800);
  chamada(db, 9, "m9", "2026-12-02T12:01:00.000Z", SONNET, 1500);
  chamada(db, 10, "m10", "2026-09-10T12:01:00.000Z", HAIKU, 50);
  chamada(db, 11, "m11", "2026-03-05T12:01:00.000Z", SONNET, 60);
  // mesmos tokens e custo da 4: empate decidido pelo id. A 12 não tem chamada: sem dado
  chamada(db, 13, "m13", hoje("11:01"), HAIKU, 200);
  chamada(db, 14, "m14", hoje("12:01"), "gpt-inventado", 450);

  const evento = (run: number, chave: string, tipo: string, nome: string, o: { ref?: string; erro?: number; corpo?: string } = {}) =>
    db.raw
      .prepare("INSERT INTO event (run_id, ts, type, name, body, ref, error, src_path, src_line, read_at, key) VALUES (?,?,?,?,?,?,?,'f.jsonl',1,'x',?)")
      .run(run, hoje("10:02"), tipo, nome, o.corpo ?? "x", o.ref ?? null, o.erro ?? 0, chave);
  const ferramenta = (run: number, n: number, erro = 0) => {
    evento(run, `c${run}-${n}`, "tool_call", "Bash", { ref: `t${run}-${n}` });
    evento(run, `r${run}-${n}`, "tool_result", "Bash", { ref: `t${run}-${n}`, erro });
  };
  ferramenta(2, 1);
  ferramenta(3, 1, 1); ferramenta(3, 2, 1); ferramenta(3, 3);
  ferramenta(4, 1); ferramenta(4, 2);
  ferramenta(9, 1, 1);
  ferramenta(10, 1, 1);
  evento(3, "g3", "gate", "gate");
  evento(8, "x8", "context", "context");
  db.raw.prepare("INSERT INTO decision (run_id, who, what, evidence_ref, ts, src_path, src_line, read_at, key) VALUES (2,'dono','UPHELD','ref',?,'f.jsonl',1,'x','d2')").run(hoje("10:03"));
  const pedido = (run: number, ref: string) => evento(run, `p${run}`, "message", "user", { corpo: `You are working inside Orca. Use --dispatch-id ${ref} here.\n=== TASK ===\nfaça` });
  pedido(2, "ctx_a1");
  pedido(7, "ctx_b2");

  const despacho = (ref: string, startedAt: string) => ({ ref, latest: null, title: `Despacho ${ref}`, state: "completed", startedAt, settledAt: null });
  const tarefa = (number: number, title: string, dispatches: unknown[]) => ({ number, title, description: null, status: "in_progress", bot: "bot-a", createdAt: "2026-12-01T12:00:00.000Z", updatedAt: hoje("12:00"), dispatches });
  db.raw.prepare("INSERT INTO meta (key, value) VALUES ('orca', ?)").run(
    JSON.stringify({ items: [tarefa(41, VITRINE, [despacho("ctx_a1", hoje("10:00"))]), tarefa(42, LEMBRETE, [despacho("ctx_b2", "2026-12-14T14:00:00.000Z")]), tarefa(43, "Cupom ainda sem ninguém", [])] }),
  );

  const declaracao = join(dir, "factories.yaml");
  writeFileSync(declaracao, "- { id: aurora, nome: Factory Aurora, resumo: Loja inventada., repos: [loja-aurora] }\n- { id: sol, nome: Factory Sol, resumo: Agenda inventada., repos: [agenda-sol] }\n");
  return { db, declaracao };
}

/** As doze combinações de filtro, ordem e página: o filtro do `listTraces` e o mesmo pedido pela URL. */
export const COMBINACOES: { nome: string; filtro: Record<string, unknown>; url: string }[] = [
  { nome: "01 sem filtro", filtro: {}, url: "" },
  { nome: "02 primeira página", filtro: { limit: 5 }, url: "limit=5" },
  { nome: "03 página seguinte", filtro: { limit: 5, offset: 5 }, url: "limit=5&offset=5" },
  { nome: "04 tokens crescente", filtro: { sort: "tokens", dir: "asc", limit: 6 }, url: "sort=tokens&dir=asc&limit=6" },
  { nome: "05 custo decrescente", filtro: { sort: "custo" }, url: "sort=custo" },
  { nome: "06 nome, do quarto ao sétimo", filtro: { sort: "nome", dir: "asc", offset: 3, limit: 4 }, url: "sort=nome&dir=asc&offset=3&limit=4" },
  { nome: "07 dois papéis", filtro: { papel: "worker,juiz" }, url: "papel=worker,juiz" },
  { nome: "08 hoje", filtro: { periodo: "dia" }, url: "periodo=dia" },
  { nome: "09 semana por duração", filtro: { periodo: "semana", sort: "duracao" }, url: "periodo=semana&sort=duracao" },
  { nome: "10 mês, projeto e erro", filtro: { periodo: "mes", projeto: "loja-aurora", erro: true, sort: "erros" }, url: "periodo=mes&projeto=loja-aurora&erro=1&sort=erros" },
  { nome: "11 tarefa pelo título e modelo", filtro: { tarefa: VITRINE, modelo: "claude-haiku-5-5", sort: "spans" }, url: `tarefa=${encodeURIComponent(VITRINE)}&modelo=claude-haiku-5-5&sort=spans` },
  { nome: "12 texto, estado e seis meses", filtro: { q: "AURORA", estado: "done", periodo: "6meses", sort: "ferramentas", dir: "asc" }, url: "q=AURORA&estado=done&periodo=6meses&sort=ferramentas&dir=asc" },
];

/** Os três recortes: o alvo de `sessoesDe` (o caminho de hoje), o filtro da tabela e a URL. */
export const RECORTES = [
  { nome: "13 recorte por execução", alvo: { tipo: "run", id: 3 } as const, url: "run=3" },
  { nome: "14 recorte por tarefa", alvo: { tipo: "tarefa", numero: 41 } as const, url: "tarefa=41" },
  { nome: "15 recorte por factory", alvo: { tipo: "factory", id: "sol" } as const, url: "factory=sol" },
];
