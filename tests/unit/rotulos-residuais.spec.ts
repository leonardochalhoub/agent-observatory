// F10b rotulos-residuais: rótulos de máquina que sobraram viram títulos limpos, o subtítulo do bot não repete "bot" e o
// filtro por projeto e o FinOps usam o repositório resolvido. Fixtures sintéticas, sem texto real.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";
import * as fmt from "../../src/components/format";
import { labelOf } from "../../src/server/label";
import { finops, listRuns } from "../../src/server/metrics";
import { asstRow, config, ingest, tmp, userRow, writeLines } from "./helpers";

const nome = (name: string | null, source = "claude-code", pedido: string | null = null) => labelOf({ name, title: null, source, startedAt: null }, pedido, "proj");
const subtitulo = (x: unknown) => (fmt as any).subtitulo?.(x);
const r = (o: object) => ({ repo: "vagas", source: "claude-code", kind: "main", role: null, model: null, workers: 0, ...o }) as any;

test("R-1 id com data sem hífen e sufixos de processo saem do título; sobram as palavras", () => {
  expect(nome("T-20261219 nav-pendencias Converge task")).toBe("Nav pendencias");
  expect(nome("Lista densa Converge task T-20261217")).toBe("Lista densa");
  expect(nome("Curriculo release C2 Exit Check failure")).toBe("Curriculo release");
  expect(nome("Papeis tela Exit Check typecheck failure")).toBe("Papeis tela");
  expect(nome("Demo seed empresa Exit Check")).toBe("Demo seed empresa");
});

test("R-2 'Exit Check' no meio vira 'Conferência final'; título humano e o que a regra já tratava seguem iguais", () => {
  expect(nome("Exit Check do Playwright")).toBe("Conferência final do Playwright");
  expect(nome("Lista de execuções em linguagem humana")).toBe("Lista de execuções em linguagem humana");
  expect(nome("T-20261231-gami-selo-c2 Exit Check failure")).toBe("Tarefa da fábrica: gami selo");
  // título só de processo não deixa nome: cai na origem
  expect(nome("Converge task")).toBe("Claude · proj");
});

test("R-3 pedido 'You are …' de juiz vira nome de juiz; outro 'You are …' não deixa nome", () => {
  expect(nome(null, "codex", "You are a guideline judge. For each case, decide whether the response satisfies the rule.")).toBe("Juiz: confere as diretrizes");
  expect(nome(null, "codex", "You are an adversarial verifier. Be strict.")).toBe("Juiz: confere a entrega");
  expect(nome(null, "codex", "You are a helpful assistant that writes poems.")).toBe("Codex · proj");
});

test("R-4 subtítulo do bot não repete 'bot': o repositório do bot sai e o papel vem sem o prefixo", () => {
  expect(subtitulo(r({ kind: "bot", repo: "bot software-engineer", role: "Tech Lead Software Engineer" }))).toBe("Tech Lead Software Engineer · Claude");
  expect(subtitulo(r({ kind: "bot", repo: "bot software-engineer", role: "Tech Lead", model: "claude-sonnet-5-5" }))).toBe("Tech Lead · Sonnet 5.5");
  expect(subtitulo(r({ kind: "bot", role: "Tech Lead" }))).toBe("vagas · Tech Lead · Claude");
  expect(subtitulo(r({ kind: "bot", repo: "bot x", role: null }))).toBe("Claude");
});

test("R-5 filtro por projeto e FinOps usam o repositório resolvido; a soma não muda", async () => {
  const dir = tmp();
  const fab = join(dir, "fab-real");
  mkdirSync(join(fab, "factory"), { recursive: true });
  const at = "2026-12-12T10:00:00.000Z";
  writeFileSync(join(fab, "factory", "runs.jsonl"), JSON.stringify({ task_id: "T-20261231-gami-selo", task: "gami-selo", started_at: at, ts: at, state: "DONE" }) + "\n");
  const sess = (s: string, cwd: string, titulo: string) => [
    { type: "ai-title", sessionId: s, aiTitle: titulo },
    { ...userRow(s, at, "vai"), cwd }, { ...asstRow(s, at, `${s}-a`, "claude-haiku-5-5", 1000, 1000), cwd },
  ];
  writeLines(join(dir, "claude", "-tmp-x-cvg-wt-aaa", "conhecida.jsonl"), sess("conhecida", "/tmp/x/cvg-wt-aaa", "T-20261231-gami-selo-c2 Exit Check failure"));
  writeLines(join(dir, "claude", "-tmp-x-cvg-wt-bbb", "orfa.jsonl"), sess("orfa", "/tmp/x/cvg-wt-bbb", "T-20261231-nao-existe-c1 Exit Check failure"));
  const { db } = await ingest(config(dir, { factory_repos: [fab] }));
  const f: any = finops(db, { period: "intervalo", from: "2026-12-12", to: "2026-12-13", now: new Date("2026-12-14T12:00:00Z") });
  expect(f.projects).toEqual(expect.arrayContaining(["fab-real", "cópia temporária"]));
  expect(f.projects.length).toBe(2);
  const nanos = (k: string) => f.byProject.find((x: any) => x.key === k)?.metric.nanoUsd ?? 0;
  expect(nanos("fab-real")).toBeGreaterThan(0);
  expect(nanos("cópia temporária")).toBeGreaterThan(0);
  expect(nanos("fab-real") + nanos("cópia temporária")).toBe(f.total.nanoUsd);
  const filtrada: any = listRuns(db, { project: "fab-real" });
  expect(filtrada.map((x: any) => x.externalId)).toEqual(["conhecida"]);
  const so: any = finops(db, { period: "intervalo", from: "2026-12-12", to: "2026-12-13", now: new Date("2026-12-14T12:00:00Z"), project: "fab-real" });
  expect(so.total.nanoUsd).toBe(nanos("fab-real"));
  db.close();
});
