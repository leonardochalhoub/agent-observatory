// F17 factories-no-periodo: concluidas, listas e Sem factory seguem o período escolhido; os períodos saem da tabela de idioma.
// Dados sintéticos, com a forma dos registros reais; relógio fixo.
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, expect, test } from "vitest";
import { openDb, type Db } from "../../src/server/db";
import { tmp } from "./helpers";

const AGORA = new Date("2026-12-22T22:00:00.000Z"); // terça-feira, 19h em São Paulo
const YAML = `
- id: horta
  nome: Factory Horta
  resumo: O app da horta.
  repos: [horta-app]
- id: padaria
  nome: Factory Padaria
  resumo: O site da padaria.
  repos: [padaria-site]
`;
const min = (n: number) => new Date(AGORA.getTime() - n * 60_000).toISOString();
const dias = (n: number) => min(n * 24 * 60);

let db: Db;
let caminho: string;
beforeEach(() => {
  caminho = join(tmp(), "obs.db");
  db = openDb(caminho);
});

/** Uma execução (sem tokens, para não mexer no custo); começa em `ini` e termina em `fim`. */
function run(id: number, cwd: string, ini: string, fim: string = min(100)) {
  db.raw.prepare("INSERT INTO run (id, external_id, source, kind, role, project, cwd, started_at, ended_at, outcome, mtime) VALUES (?, ?, 'claude-code', 'main', NULL, '', ?, ?, ?, 'done', ?)")
    .run(id, `r${id}`, cwd, ini, fim, AGORA.getTime() - 100 * 60_000);
}
const pedido = (id: number, ref: string) =>
  db.raw.prepare("INSERT INTO event (run_id, ts, type, name, body, src_path, src_line, read_at, key) VALUES (?, ?, 'message', 'user', ?, 'fake.jsonl', 1, ?, ?)")
    .run(id, min(120), `You are working inside Orca. Use --dispatch-id ${ref} here.\n=== TASK ===\nfaça`, min(120), `e${id}`);
/** Tarefa do Orca: criada em `criada`, última mexida em `mexida`; `ref` é o despacho que a liga a uma execução (ou a nenhuma). */
const tarefa = (number: number, status: string, criada: string, mexida: string, ref: string | null) => ({
  number, title: `Tarefa ${number}`, description: null, status, bot: "bot-a", createdAt: criada, updatedAt: mexida,
  dispatches: ref ? [{ ref, latest: null, title: `Despacho ${ref}`, state: "completed", startedAt: criada, settledAt: mexida }] : [],
});
const orca = (items: any[]) => db.raw.prepare("INSERT OR REPLACE INTO meta (key, value) VALUES ('orca', ?)").run(JSON.stringify({ items }));

const modulo = async (): Promise<any> => import("../../src/server/factories");
const arquivo = (texto: string) => {
  const p = join(tmp(), "factories.yaml");
  writeFileSync(p, texto);
  return p;
};

test("FP-1 concluidas e tarefas seguem o período: dia, semana, mês e 6 meses cortam as mesmas tarefas que a lista da aba Tarefas", async () => {
  const { factories, lerDeclaracao } = await modulo();
  run(1, "/home/fake/horta-app", dias(2));
  pedido(1, "ctx_a");
  orca([
    tarefa(1, "done", dias(2), min(150), "ctx_a"), // concluída hoje, de manhã: entra em todo período
    tarefa(2, "done", dias(5), dias(4), "ctx_a"), // concluída sexta-feira, dia 18: fora de dia e de semana
    tarefa(3, "done", dias(40), dias(35), "ctx_a"), // concluída em 17/11: só nos 6 meses
    tarefa(4, "done", dias(200), dias(190), "ctx_a"), // concluída em junho: fora de todos
    tarefa(5, "in_progress", dias(1), min(30), "ctx_a"), // em andamento: entra em todo período
    tarefa(6, "done", dias(1), min(60), "ctx_nunca"), // concluída hoje, sem factory
  ]);
  const declaracao = lerDeclaracao(arquivo(YAML));
  const quando = (periodo: string) => factories(db, periodo, AGORA, declaracao);
  const de = (r: any, id: string) => [...r.factories, r.sem].find((f: any) => f.id === id);
  expect(["dia", "semana", "mes", "6meses"].map((p) => de(quando(p), "horta").concluidas)).toEqual([1, 1, 2, 3]);
  expect(["dia", "semana", "mes", "6meses"].map((p) => de(quando(p), "horta").tarefas.length)).toEqual([2, 2, 3, 4]);
  expect(["dia", "semana", "mes", "6meses"].map((p) => de(quando(p), "sem-factory").concluidas)).toEqual([1, 1, 1, 1]);
});

test("FP-2 as contagens das listas (execuções e traces) são do período em que começaram, como a lista que o atalho abre", async () => {
  const { factories, lerDeclaracao } = await modulo();
  run(1, "/home/fake/horta-app", dias(2));
  run(2, "/home/fake/horta-app", min(60));
  run(3, "/home/fake/horta-app", dias(40));
  const declaracao = lerDeclaracao(arquivo(YAML));
  const quando = (periodo: string) => factories(db, periodo, AGORA, declaracao).factories.find((f: any) => f.id === "horta").listas;
  expect(quando("dia")).toEqual({ execucoes: 1, traces: 1 });
  expect(quando("mes")).toEqual({ execucoes: 2, traces: 2 });
  expect(quando("6meses")).toEqual({ execucoes: 3, traces: 3 });
});

test("FP-3 os textos dos períodos vêm da tabela de idioma: a tabela tem as duas línguas, e a aba chama t() com a chave, sem o texto em português solto", () => {
  const tabela = JSON.parse(readFileSync(join(process.cwd(), "src/i18n/principal.json"), "utf8")) as Record<string, string[]>;
  for (const chave of ["agora", "hoje", "nesta semana", "neste mês", "em 6 meses"]) {
    expect(tabela[chave], `a chave "${chave}" na tabela principal: [espanhol, inglês]`).toHaveLength(2);
  }
  // a aba (componente e lógica dela) usa t("...") com a chave; o texto em português não aparece solto no código
  const codigo = ["src/components/Factories.tsx", "src/lib/factories.ts"].map((a) => readFileSync(join(process.cwd(), a), "utf8")).join("\n");
  for (const texto of ["agora", "hoje", "nesta semana", "neste mês", "em 6 meses"]) {
    expect(codigo, `t("${texto}") na aba`).toContain(`t("${texto}")`);
    expect(codigo.split(`t("${texto}")`).join(""), `"${texto}" solto no código`).not.toContain(`"${texto}"`);
  }
});
