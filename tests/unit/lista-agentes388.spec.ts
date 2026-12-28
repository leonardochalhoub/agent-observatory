// A-1 a A-4: registros inventados e reduzidos aos campos técnicos necessários; sem conteúdo pessoal.
import { afterEach, expect, test, vi } from "vitest";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { GET } from "../../src/app/api/lista/route";
import { dashboard } from "../../src/server/dashboard";
import { repositorios } from "../../src/server/metrics";
import * as metrics from "../../src/server/metrics";
import { donasDe } from "../../src/server/factories";
import { papeisDoGrafo } from "../../src/server/papeis";
import { identidade, linhaPapel } from "../../src/server/agentes";
import { config, ingest, tmp, writeLines, userRow, asstRow } from "./helpers";

const AGORA = new Date("2026-12-28T12:00:00.000Z");
const at = (n: number) => new Date(Date.UTC(2026, 11, 28, 12, n)).toISOString();

// O reply do runtime real pode usar a base persistente do dev; esta rota abre a base isolada indicada pelo teste.
vi.mock("../../src/server/runtime", async (importOriginal) => {
  const real: any = await importOriginal();
  const { openDb } = await import("../../src/server/db");
  const conexoes = new Map<string, any>();
  const db = (p: string) => conexoes.get(p) ?? conexoes.set(p, openDb(p)).get(p);
  return { ...real, now: () => AGORA, reply: (make: any) => Response.json(make(db(process.env.OBS_DB!))) };
});
afterEach(() => vi.unstubAllEnvs());

const pedido = async (query: string) => {
  const response = GET(new Request(`http://localhost/api/lista?${query}`)) as Response;
  expect(response.status, query).toBe(200);
  return response.json() as Promise<any>;
};
const idDaLinha = (l: any) => l.sessaoId ?? l.agente;

test.each([
  ["parágrafo na mesma linha", "Papel: worker Eva | agentspec:test:test-generator Faça o trabalho."],
  ["identificador entre sinais", "Papel: worker Eva | <agentspec:test:test-generator>"],
  ["ponto final", "Papel: worker Eva | agentspec:test:test-generator."],
  ["ponto e vírgula", "Papel: worker Eva | agentspec:test:test-generator; comentário"],
])("linhaPapel preserva nome Eva com %s", (_caso, mensagem) => {
  expect(linhaPapel(mensagem)).toEqual({ nome: "Eva", especialidade: "agentspec:test:test-generator" });
});

test.each(["especialista", "agentspec"])("identidade registra especialidade inválida ausente: %s", (especialidade) => {
  expect(identidade("fixture", null, `Papel: worker Eva | ${especialidade}`, new Map())).toMatchObject({ nome: "Eva", especialidade: null, motivoEspecialidade: expect.any(String) });
});

test.each(["de parte", "para parte"])("linhaPapel rejeita nome com preposição: %s", (nome) => {
  expect(identidade("fixture", null, `Papel: supervisor ${nome} | agentspec:test:test-generator`, new Map())).toMatchObject({ nome: null, motivoNome: expect.any(String), especialidade: "agentspec:test:test-generator" });
});

test("identidade usa o vínculo da Factory para nome e especialidade", () => {
  const vinculos = new Map([["fixture", { nome: "Eva", especialista: "task-architect" }]]);
  expect(identidade("fixture", null, "Faça a prova.", vinculos)).toMatchObject({ nome: "Eva", especialidade: "task-architect" });
});

test("linhaPapel preserva o nome completo Provas E2", () => {
  expect(linhaPapel("Papel: worker Provas E2 | agentspec:test:test-generator")).toEqual({ nome: "Provas E2", especialidade: "agentspec:test:test-generator" });
});

const codigoCodex = (id: string, minuto: number, modelo: string, esforco: string) => [
  { type: "session_meta", timestamp: at(minuto), payload: { session_id: id, cwd: `/tmp/projeto-${id}`, git: { branch: "main" } } },
  { type: "turn_context", timestamp: at(minuto + 1), payload: { model: modelo, effort: esforco } },
  { type: "response_item", timestamp: at(minuto + 2), payload: { type: "message", role: "user", content: `=== TASK ===\nPapel: worker Codex${id.slice(-2)} | agentspec:test:test-generator` } },
  { type: "response_item", timestamp: at(minuto + 3), payload: { type: "message", role: "assistant", content: "ok" } },
  { type: "token_usage_record", timestamp: at(minuto + 3), payload: { response_id: `${id}-response`, model: modelo, usage: { input_tokens: 11, cached_input_tokens: 2, cache_write_input_tokens: 1, output_tokens: 4, total_tokens: 15, reasoning_output_tokens: 0 } } },
];

async function cena(comMedidor = false) {
  const dir = tmp();
  const repo = join(dir, "repo");
  const claude = join(dir, "claude");
  const fabrica = join(repo, "factory");
  mkdirSync(fabrica, { recursive: true });
  const birthCwd = join(repo, "cvg-wt-factory-agent");

  // Claude logs use actual custom-title and message record forms. Only session 0 has an explicit birth association.
  const preambuloOrca = [
    "You are working inside Orca, a multi-agent IDE. You are a dispatched worker.",
    "Your coordinator's Orca session ID is: orca_session_id:00000000-0000-4000-8000-000000000001",
    "Your task ID is: task_000000000000",
    "Your Orca session ID is: orca_session_id:00000000-0000-4000-8000-000000000002",
    "Configured model=claude-sonnet-4-5 effort=high.",
    "",
  ].join("\n");
  for (let i = 0; i < 10; i++) {
    const id = `claude-${i}`;
    const cwd = i === 0 ? birthCwd : comMedidor && i === 1 ? join(repo, "cvg-wt-worker") : comMedidor && i === 4 ? join(repo, "cvg-wt-loop") : i === 6 ? join(dir, ".orca", "bots", "sintetico") : join(dir, `projeto-${i}`);
    const records: any[] = [
      { type: "custom-title", sessionId: id, timestamp: at(i), customTitle: i === 3 ? "Título livre de teste" : i === 4 ? "Executor sintético #4" : `Tarefa de teste ${i}` },
    ];
    if (i !== 3 && i !== 4 && i !== 6) records.push(userRow(id, at(i), i === 0
      ? `${preambuloOrca}=== TASK ===\nTarefa de teste 0`
      : comMedidor && (i === 5 || i === 7) ? "=== TASK ===\nTarefa sintética sem papel" : i === 2 ? "=== TASK ===\nPapel: worker QuaseNome agentspec:test:test-generator" : `=== TASK ===\nPapel: worker Claude${i} | agentspec:test:test-generator`));
    if (i === 4) records.push(userRow(id, at(i), "Executando tarefa simulada"));
    records.push({ ...asstRow(id, at(i + 1), `${id}-a`, i < 5 || i === 8 ? "claude-sonnet-4-5" : "claude-haiku-4-5", 11, 4), cwd, effort: i === 8 ? "low" : "high" });
    if (i === 8) records.push({ ...asstRow(id, at(i + 2), `${id}-b`, "claude-haiku-4-5", 12, 5), cwd, effort: "max" });
    if (i !== 3 && i !== 4 && i !== 6) records[1] = { ...records[1], cwd };
    const projectDir = join(claude, i === 0 ? "sintese" : `projeto-${i}`);
    writeLines(join(projectDir, `${id}.jsonl`), records);
  }

  const codex = join(dir, "codex");
  mkdirSync(codex, { recursive: true });
  for (let i = 0; i < 10; i++) {
    const id = `codex-${String(i).padStart(2, "0")}`;
    // Filenames and turn/usage records follow the rollout format consumed by the Codex adapter.
    const records = codigoCodex(id, i, i < 5 ? "gpt-6-mini" : "gpt-6-nano", i < 5 ? "medium" : "xhigh");
    if (i === 9) records.splice(2, 0,
      { type: "turn_context", timestamp: at(i + 2), payload: { model: "gpt-6-mini", effort: "high" } },
      { type: "token_usage_record", timestamp: at(i + 2), payload: { response_id: `${id}-response-before`, model: "gpt-6-mini", usage: { input_tokens: 9, cached_input_tokens: 1, cache_write_input_tokens: 0, output_tokens: 3, total_tokens: 12, reasoning_output_tokens: 0 } } },
    );
    if (i === 9) records.splice(records.length - 1, 0,
      { type: "turn_context", timestamp: at(i + 3), payload: { model: "gpt-6-nano", effort: "xhigh" } },
    );
    writeLines(join(codex, `rollout-2026-12-28T12-${String(i).padStart(2, "0")}-00-00000000-0000-4000-8000-${String(i).padStart(12, "0")}.jsonl`), records);
  }

  const nascimento = join(dir, "nascimentos.jsonl");
  writeFileSync(nascimento, JSON.stringify({ pasta: birthCwd, sessao: "claude-0", papel: "executor", pai: "supervisor-sintetico", nome: "AgenteFactory", especialista: "agentspec:test:test-generator", esforco: "high" }) + "\n");
  if (comMedidor) writeLines(join(repo, "factory", "runs.jsonl"), [
    {
      task: "T-20261228-worker-unico",
      supervisor_sessao: { claude: "claude-0" },
      executores: [{ sessao: "claude-4", pasta: join(repo, "cvg-wt-loop") }],
      agentes: [{ papel: "worker", nome: "Worker de teste unitário", especialista: "agentspec:test:test-generator" }],
    },
    {
      task: "T-20261228-workers-sem-vinculo",
      supervisor_sessao: { claude: "claude-0" },
      executores: [{ sessao: "claude-5", pasta: join(repo, "cvg-wt-sem-nome-a") }, { sessao: "claude-7", pasta: join(repo, "cvg-wt-sem-nome-b") }],
      agentes: [{ papel: "worker", nome: "Worker sem vínculo individual" }],
    },
    {
      task: "T-20261228-worker-vinculo-explicito",
      supervisor_sessao: { claude: "claude-0" },
      executores: [{ sessao: "claude-1", pasta: join(repo, "cvg-wt-worker") }],
      agentes: [{ papel: "worker", nome: "Worker de teste", sessao: "claude-1", especialista: "agentspec:test:test-generator" }],
    },
  ]);
  const factories = join(dir, "factories.yaml");
  writeFileSync(factories, "- id: sintese\n  nome: Factory sintética\n  resumo: teste\n  repos: [sintese]\n");
  const configPath = config(dir, { codex_roots: [codex], factory_repos: [repo], nascimentos: nascimento });
  const { db, dbPath } = await ingest(configPath);
  if (comMedidor) {
    const parent = db.raw.prepare("SELECT id FROM run WHERE external_id = 'claude-0'").get() as { id: number };
    const child = db.raw.prepare("SELECT id FROM run WHERE external_id = 'claude-2'").get() as { id: number };
    db.raw.prepare("INSERT INTO edge (from_id, to_id, kind, evidence, inferred, origin) VALUES (?, ?, 'spawn', 'fixture sintética: chamada do pai', 0, 'claude-code')").run(parent.id, child.id);
    expect(db.raw.prepare("SELECT count(*) AS n FROM edge WHERE from_id = ? AND to_id = ? AND kind = 'spawn'").get(parent.id, child.id)).toMatchObject({ n: 1 });
    const registros = db.raw.prepare("SELECT body FROM event WHERE type = 'registro'").all() as { body: string }[];
    const parseados = registros.map(({ body }) => JSON.parse(body));
    expect(parseados).toEqual(expect.arrayContaining([
      expect.objectContaining({ executores: [{ sessao: "claude-4", pasta: join(repo, "cvg-wt-loop") }], agentes: [{ papel: "worker", nome: "Worker de teste unitário", especialista: "agentspec:test:test-generator" }] }),
      expect.objectContaining({ executores: [{ sessao: "claude-5", pasta: join(repo, "cvg-wt-sem-nome-a") }, { sessao: "claude-7", pasta: join(repo, "cvg-wt-sem-nome-b") }], agentes: [{ papel: "worker", nome: "Worker sem vínculo individual" }] }),
      expect.objectContaining({ executores: [{ sessao: "claude-1", pasta: join(repo, "cvg-wt-worker") }], agentes: [{ papel: "worker", nome: "Worker de teste", sessao: "claude-1", especialista: "agentspec:test:test-generator" }] }),
    ]));
  }
  const testConfig = JSON.parse(readFileSync(configPath, "utf8"));
  expect(testConfig.nascimentos).toBe(nascimento);
  const chamadas = db.raw.prepare(`
    SELECT r.external_id AS sessao, u.model, u.effort
    FROM usage u JOIN run r ON r.id = u.run_id
    WHERE r.external_id IN ('claude-8', 'codex-09')
    ORDER BY r.external_id, u.ts, u.id
  `).all() as any[];
  expect(chamadas.filter((c) => c.sessao === "claude-8").map(({ model, effort }) => [model, effort])).toEqual([
    ["claude-sonnet-4-5", "low"], ["claude-haiku-4-5", "max"],
  ]);
  expect(chamadas.filter((c) => c.sessao === "codex-09").map(({ model, effort }) => [model, effort])).toEqual([
    ["gpt-6-mini", "high"], ["gpt-6-nano", "xhigh"],
  ]);
  vi.stubEnv("OBS_DB", dbPath);
  vi.stubEnv("OBS_CONFIG", configPath);
  vi.stubEnv("OBS_FACTORIES", factories);
  // Passa primeiro pela rota: afirma status e cardinalidade antes das verificações dos campos.
  const inicial = await pedido("tipo=agentes&periodo=dia");
  expect(inicial.linhas).toHaveLength(20);
  const aberturaClaude0 = db.raw.prepare("SELECT body FROM event WHERE run_id = (SELECT id FROM run WHERE external_id = 'claude-0') AND name = 'user'").get() as any;
  expect(aberturaClaude0.body).not.toMatch(/(?:^|\n)Papel:/);
  const nascimentoConfigurado = JSON.parse(readFileSync(testConfig.nascimentos, "utf8"));
  return { dir, db, inicial, nascimentoConfigurado };
}

test("A-1: vinte sessões, valores de identidade por precedência e campos registrados", async () => {
  const { db, inicial: { linhas }, nascimentoConfigurado } = await cena();
  const porId = new Map(linhas.map((l: any) => [idDaLinha(l), l]));
  const dbRuns = db.raw.prepare("SELECT id, external_id, role, papel FROM run").all() as any[];
  const papeis = papeisDoGrafo(db, dbRuns);
  const papelPorSessao = new Map(dbRuns.map((r) => [r.external_id, papeis.get(r.id)]));
  expect([...porId.keys()].sort()).toEqual([...Array.from({ length: 10 }, (_, i) => `claude-${i}`), ...Array.from({ length: 10 }, (_, i) => `codex-${String(i).padStart(2, "0")}`)].sort());
  const expectedClaude = [
    { nome: "AgenteFactory", origem: "factory", motivoNome: null },
    { nome: "Claude1", origem: "mensagem", motivoNome: null },
    { nome: null, origem: null, motivoNome: expect.any(String) },
    { nome: null, origem: null, motivoNome: expect.any(String) },
    { nome: null, origem: null, motivoNome: expect.any(String) },
    { nome: "Claude5", origem: "mensagem", motivoNome: null },
    { nome: "sintetico", origem: "bot", motivoNome: null },
    { nome: "Claude7", origem: "mensagem", motivoNome: null },
    { nome: "Claude8", origem: "mensagem", motivoNome: null },
    { nome: "Claude9", origem: "mensagem", motivoNome: null },
  ];
  for (let i = 0; i < 10; i++) {
    const id = `claude-${i}`;
    const modelos = i === 8 ? ["claude-sonnet-4-5", "claude-haiku-4-5"] : [i < 5 ? "claude-sonnet-4-5" : "claude-haiku-4-5"];
    const esforcos = i === 8 ? ["low", "max"] : ["high"];
    const motivoEspecialidade = i === 2 || i === 3 || i === 4 || i === 6 ? expect.any(String) : null;
    expect.soft(porId.get(id), id).toMatchObject({ ...expectedClaude[i], tituloTarefa: i === 3 ? "Título livre de teste" : i === 4 ? "Executor sintético #4" : `Tarefa de teste ${i}`, papel: papelPorSessao.get(id), especialidade: i === 2 || i === 3 || i === 4 || i === 6 ? null : "agentspec:test:test-generator", motivoEspecialidade, motivoModelo: null, motivoEsforco: null, modelos, esforcos });
  }
  expect(porId.get("claude-0")).toMatchObject({ especialidade: nascimentoConfigurado.especialista });
  for (let i = 0; i < 10; i++) {
    const id = `codex-${String(i).padStart(2, "0")}`;
    const modelos = i === 9 ? ["gpt-6-mini", "gpt-6-nano"] : [i < 5 ? "gpt-6-mini" : "gpt-6-nano"];
    const esforcos = i === 9 ? ["high", "xhigh"] : [i < 5 ? "medium" : "xhigh"];
    expect.soft(porId.get(id), id).toMatchObject({ nome: `Codex${String(i).padStart(2, "0")}`, origem: "mensagem", motivoNome: null, tituloTarefa: "=== TASK ===", papel: papelPorSessao.get(id), especialidade: "agentspec:test:test-generator", motivoEspecialidade: null, motivoModelo: null, motivoEsforco: null, modelos, esforcos });
  }
  db.close();
});

test("A-2: customTitle, executor sintético, título separado e ausência com motivo", async () => {
  const { db, inicial: { linhas } } = await cena(true);
  const porId = new Map(linhas.map((l: any) => [idDaLinha(l), l]));
  expect.soft(porId.get("claude-2")).toMatchObject({ tipoSessao: "subagente", nome: null, origem: null, motivoNome: expect.any(String) });
  expect.soft(porId.get("claude-4")).toMatchObject({ tipoSessao: "executor-laco", nome: "Worker de teste unitário", origem: "factory", tituloTarefa: "Executor sintético #4", papel: "worker" });
  for (const id of ["claude-5", "claude-7"]) expect.soft(porId.get(id)).toMatchObject({ nome: null, motivoNome: expect.any(String) });
  expect.soft(porId.get("claude-6")).toMatchObject({ tipoSessao: "conversa-bot", nome: "sintetico", origem: "bot" });
  expect.soft(porId.get("claude-3")).toMatchObject({ tipoSessao: "conversa-solta", nome: null, origem: null, motivoNome: expect.any(String), tituloTarefa: "Título livre de teste", papel: "agente" });
  for (const l of linhas) if (typeof l.nome === "string") expect(l.nome).not.toBe(l.tituloTarefa);
  db.close();
});

test("A-3: trocas de modelo e esforço preservam ordem, grafia e uma linha por sessão", async () => {
  const { db, inicial: { linhas } } = await cena();
  expect(linhas).toHaveLength(20);
  expect(new Set(linhas.map(idDaLinha)).size).toBe(20);
  const trocada = linhas.find((l: any) => idDaLinha(l) === "claude-8");
  expect(trocada).toMatchObject({ modelos: ["claude-sonnet-4-5", "claude-haiku-4-5"], esforcos: ["low", "max"] });
  const codex = linhas.find((l: any) => idDaLinha(l) === "codex-09");
  expect(codex).toMatchObject({ modelos: ["gpt-6-mini", "gpt-6-nano"], esforcos: ["high", "xhigh"] });
  db.close();
});

test("A-4: total acompanha o cartão Agentes com e sem factory", async () => {
  const { db } = await cena();
  const painel = dashboard(db, "dia", AGORA);
  expect(painel.porFactory.sintese.execucoes.total).toBeGreaterThan(0);
  const todas = await pedido("tipo=agentes&periodo=dia");
  expect(todas.total.n).toBe(painel.execucoes.total);
  const factory = await pedido("tipo=agentes&periodo=dia&factory=sintese");
  expect(factory.total.n).toBe(painel.porFactory.sintese.execucoes.total);
  expect(factory.linhas.every((l: any) => l.factoryId === "sintese")).toBe(true);
  db.close();
});

test("A-1/A-2: vínculo do medidor por sessão dá nome ao worker e não à conversa solta", async () => {
  const { db, inicial: { linhas } } = await cena(true);
  expect(linhas).toHaveLength(20);
  const porId = new Map(linhas.map((l: any) => [idDaLinha(l), l]));
  expect(porId.get("claude-1")).toMatchObject({ nome: "Worker de teste", origem: "factory", papel: "worker" });
  expect(porId.get("claude-3")).toMatchObject({ tipoSessao: "conversa-solta", nome: null, origem: null });
  const registros = db.raw.prepare("SELECT body FROM event WHERE type = 'registro'").all() as { body: string }[];
  expect(registros.map(({ body }) => JSON.parse(body))).toEqual(expect.arrayContaining([
    expect.objectContaining({ supervisor_sessao: { claude: "claude-0" }, executores: [{ sessao: "claude-4", pasta: expect.any(String) }], agentes: [{ papel: "worker", nome: "Worker de teste unitário", especialista: "agentspec:test:test-generator" }] }),
    expect.objectContaining({ executores: [{ sessao: "claude-5", pasta: expect.any(String) }, { sessao: "claude-7", pasta: expect.any(String) }], agentes: [{ papel: "worker", nome: "Worker sem vínculo individual" }] }),
    expect.objectContaining({ executores: [{ sessao: "claude-1", pasta: expect.any(String) }], agentes: [{ papel: "worker", nome: "Worker de teste", sessao: "claude-1", especialista: "agentspec:test:test-generator" }] }),
  ]));
  db.close();
});


test("repositorios mantém a referência para sessão sem abertura e abertura longa com vínculo no fim", async () => {
  const { db } = await cena();
  const tarefa = "T-20261228-amostra-repo";
  db.raw.prepare("INSERT INTO run (external_id, source, kind, project, cwd, name, title) VALUES (?, 'claude-code', 'main', 'cópia temporária', ?, ?, ?)")
    .run("sessao-sem-abertura", "/tmp/cvg-wt-sem-abertura", "sem abertura", null);
  db.raw.prepare("INSERT INTO run (external_id, source, kind, project, cwd, name, title) VALUES (?, 'claude-code', 'main', 'cópia temporária', ?, ?, ?)")
    .run("sessao-com-abertura", "/tmp/cvg-wt-com-abertura", "abertura longa", null);
  db.raw.prepare("INSERT INTO run (external_id, source, kind, project, task_id) VALUES (?, 'fabrica', 'fabrica_role', ?, ?)")
    .run(`fabrica:${tarefa}:supervisor`, "projeto-amostra", tarefa);
  const ligada = db.raw.prepare("SELECT id FROM run WHERE external_id = 'sessao-com-abertura'").get() as { id: number };
  const pedidoLongo = `Pedido sintético longo sem identificadores pessoais. ${"contexto ".repeat(40)} Vínculo final ${tarefa}`;
  db.raw.prepare("INSERT INTO event (run_id, type, name, body, src_path, src_line, read_at, key) VALUES (?, 'message', 'user', ?, ?, 1, ?, ?)")
    .run(ligada.id, pedidoLongo, "/tmp/amostra.jsonl", AGORA.toISOString(), "pedido-longo-amostra");
  const linhas = db.raw.prepare("SELECT id, external_id FROM run WHERE external_id IN ('sessao-sem-abertura', 'sessao-com-abertura') ORDER BY external_id").all() as { id: number; external_id: string }[];
  const esperado = new Map<number, string>(linhas.map((r) => [r.id, r.external_id === "sessao-com-abertura" ? "projeto-amostra" : "cópia temporária"]));
  const resultado = repositorios(db);
  expect([...esperado].map(([id, repo]) => [id, resultado.get(id)])).toEqual([...esperado].map(([id, repo]) => [id, repo]));
  expect.soft(donasDe(db)).toMatchObject({ projetos: resultado });
  const repositoriosSpy = vi.spyOn(metrics, "repositorios");
  try {
    await pedido("tipo=agentes&periodo=dia&fresco=388-reuso");
    expect(repositoriosSpy).toHaveBeenCalledTimes(1);
  } finally {
    repositoriosSpy.mockRestore();
  }
  db.close();
});
