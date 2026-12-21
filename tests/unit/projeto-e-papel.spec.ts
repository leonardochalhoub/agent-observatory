// F10 projeto-e-papel: o subtítulo do cartão diz o projeto real, o papel e o modelo. Fixtures sintéticas.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";
import * as fmt from "../../src/components/format";
import { listRuns } from "../../src/server/metrics";
import { asstRow, config, ingest, tmp, userRow, writeLines } from "./helpers";

// por namespace: na base falta a função e o teste falha na asserção, não em TypeError
const modeloCurto = (m: string | null) => (fmt as any).modeloCurto?.(m);
const subtitulo = (x: unknown) => (fmt as any).subtitulo?.(x);
const r = (o: object) => ({ repo: "vagas", source: "claude-code", kind: "main", role: null, model: null, workers: 0, ...o }) as any;

test("P-1 modelo curto: Haiku 5.5; o que não é Claude fica como veio", () => {
  expect(modeloCurto("claude-haiku-5-5")).toBe("Haiku 5.5");
  expect(modeloCurto("claude-sonnet-5-5")).toBe("Sonnet 5.5");
  expect(modeloCurto("claude-opus-5-5")).toBe("Opus 5.5");
  expect(modeloCurto("gpt-5.5-codex")).toBe("gpt-5.5-codex");
  expect(modeloCurto(null)).toBeNull();
});

test("P-2 subtítulo: projeto · papel · modelo", () => {
  expect(subtitulo(r({ kind: "fabrica_role", role: "executor", model: "claude-haiku-5-5" }))).toBe("vagas · executor da fábrica · Haiku 5.5");
  expect(subtitulo(r({ solto: "pai desconhecido", model: "claude-haiku-5-5" }))).toBe("vagas · executor da fábrica · Haiku 5.5 · pai desconhecido");
  expect(subtitulo(r({ role: "judge", source: "codex", model: "gpt-5.5-codex" }))).toBe("vagas · juiz · gpt-5.5-codex");
  expect(subtitulo(r({ role: "supervisor", model: "claude-sonnet-5-5" }))).toBe("vagas · supervisor · Sonnet 5.5");
  expect(subtitulo(r({ workers: 2, model: "claude-sonnet-5-5" }))).toBe("vagas · supervisor · Sonnet 5.5");
  expect(subtitulo(r({ kind: "bot", role: "Tech Lead" }))).toBe("vagas · Tech Lead · Claude"); // F10b: sem "bot" repetido
  expect(subtitulo(r({ model: "claude-sonnet-5-5" }))).toBe("vagas · Claude · Sonnet 5.5");
  expect(subtitulo(r({}))).toBe("vagas · Claude");
});

test("P-3 'cópia temporária' vira o repositório quando a folha é conhecida; sem repositório descobrível fica como está", async () => {
  const dir = tmp();
  const fab = join(dir, "fab-real");
  mkdirSync(join(fab, "factory"), { recursive: true });
  const at = "2026-12-31T23:00:00.000Z";
  writeFileSync(join(fab, "factory", "runs.jsonl"), JSON.stringify({ task_id: "T-20261231-gami-selo", task: "gami-selo", started_at: at, ts: at, state: "DONE" }) + "\n");
  const sess = (s: string, cwd: string, titulo: string) => [
    { type: "ai-title", sessionId: s, aiTitle: titulo },
    { ...userRow(s, at, "vai"), cwd }, { ...asstRow(s, at, `${s}-a`, "claude-haiku-5-5", 1, 1), cwd },
  ];
  writeLines(join(dir, "claude", "-tmp-x-cvg-wt-aaa", "conhecida.jsonl"), sess("conhecida", "/tmp/x/cvg-wt-aaa", "T-20261231-gami-selo-c2 Exit Check failure"));
  writeLines(join(dir, "claude", "-tmp-x-cvg-wt-bbb", "orfa.jsonl"), sess("orfa", "/tmp/x/cvg-wt-bbb", "T-20261231-nao-existe-c1 Exit Check failure"));
  const { db } = await ingest(config(dir, { factory_repos: [fab] }));
  const p: any = listRuns(db, { page: { limit: 50 } });
  const todas = [...p.runs, ...(p.grupos ?? []).flatMap((g: any) => g.runs), ...(p.antigos ?? []).flatMap((g: any) => g.runs)];
  expect(todas.find((x: any) => x.externalId === "conhecida").repo).toBe("fab-real");
  expect(todas.find((x: any) => x.externalId === "orfa").repo).toBe("cópia temporária");
  db.close();
});
