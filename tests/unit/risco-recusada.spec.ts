// Folha risco-recusada: o custo medido das tentativas que a Fábrica recusou. Dados INVENTADOS:
// "padaria-aurora", "horta-vizinha", sessões "sessao-…" e "exec-…". Nenhum dado real.
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { loadConfig } from "../../src/server/config";
import { openDb, type Db } from "../../src/server/db";
import { derive } from "../../src/server/derive";
import { montaContas } from "../../src/server/tokenomics";
import { config, tmp } from "./helpers";

const FA = "fabrica:factory/runs.jsonl";
const T1 = "T-20261220-folha-a";
const gate = (key: string, body: string | null) => ({ key, name: "run", body: body ?? null });
const registro = (key: string, body: string) => ({ key, name: "registro", body });
const json = (v: unknown) => JSON.stringify(v);

describe("RRC-1 (B-1): só accepted === false conta; as sessões são as do registro da mesma linha", () => {
  test("a linha recusada dá os executores; accepted true, accepted ausente e registro sem executor ficam de fora", async () => {
    const { sessoesRecusadas } = await import("../../src/server/recusadas");
    const eventos = [
      gate(`${FA}:aaaa1111:${T1}`, json({ verify: "fail", accepted: false })),
      registro(`${FA}:registro:aaaa1111:${T1}`, json({ supervisor_sessao: { claude: "sup-1" }, executores: [{ sessao: "exec-1" }, { sessao: "exec-2" }] })),
      gate(`${FA}:bbbb2222:T-20261220-folha-b`, json({ verify: "pass", accepted: true })),
      registro(`${FA}:registro:bbbb2222:T-20261220-folha-b`, json({ executores: [{ sessao: "exec-3" }] })),
      gate(`${FA}:cccc3333:T-20261220-folha-c`, json({ verify: "pass" })), // sem accepted: não é recusa
      registro(`${FA}:registro:cccc3333:T-20261220-folha-c`, json({ executores: [{ sessao: "exec-4" }] })),
    ];
    // exec-1 e exec-2: a linha aaaa1111 tem accepted false e o registro dela lista os dois
    expect(sessoesRecusadas(eventos).sort()).toEqual(["exec-1", "exec-2"]);
  });
});

describe("RRC-2 (B-1): a mesma linha em dois escopos (dois repositórios) conta uma vez", () => {
  test("escopo com prefixo e escopo sem prefixo casam pelo sha e pela tarefa; sessão repetida sai uma vez", async () => {
    const { sessoesRecusadas } = await import("../../src/server/recusadas");
    const eventos = [
      gate(`fabrica:projeto-1a2b3c4d:factory/runs.jsonl:aaaa1111:${T1}`, json({ accepted: false })),
      registro(`fabrica:projeto-1a2b3c4d:factory/runs.jsonl:registro:aaaa1111:${T1}`, json({ executores: [{ sessao: "exec-1" }, { sessao: "exec-2" }, { sessao: "exec-1" }] })),
      gate(`${FA}:aaaa1111:${T1}`, json({ accepted: false })),
      registro(`${FA}:registro:aaaa1111:${T1}`, json({ executores: [{ sessao: "exec-1" }] })),
    ];
    // exec-1 aparece em três lugares (duas vezes no mesmo registro, uma no outro escopo): sai uma vez
    expect(sessoesRecusadas(eventos).sort()).toEqual(["exec-1", "exec-2"]);
  });
});

describe("RRC-3 (B-1, entrada): corpo ilegível é ignorado, sem lançar", () => {
  test("JSON quebrado, corpo nulo, executores que não são lista ou sem sessão não ligam nada", async () => {
    const { sessoesRecusadas } = await import("../../src/server/recusadas");
    const eventos = [
      gate(`${FA}:dddd4444:${T1}`, "não é JSON"),
      registro(`${FA}:registro:dddd4444:${T1}`, '{"executores": [ {"sessao": "exec-9"} '), // truncado
      gate(`${FA}:eeee5555:T-20261220-folha-e`, null),
      gate(`${FA}:ffff6666:T-20261220-folha-f`, json({ accepted: false })),
      registro(`${FA}:registro:ffff6666:T-20261220-folha-f`, json({ executores: "x" })),
      gate(`${FA}:gggg7777:T-20261220-folha-g`, json({ accepted: false })),
      registro(`${FA}:registro:gggg7777:T-20261220-folha-g`, json({ executores: [null, { pasta: "/x" }] })),
    ];
    expect(sessoesRecusadas(eventos)).toEqual([]);
  });
});

describe("RRC-4 (B-1): a derivação grava a lista em meta, sem repetir", () => {
  test("derive grava meta 'recusadas' com as sessões da linha recusada", () => {
    const dir = tmp();
    const cfg = loadConfig(config(dir));
    const db: Db = openDb(join(dir, "obs.db"));
    const sup = Number(
      db.raw.prepare("INSERT INTO run (external_id, source, kind, cwd, project, started_at, ended_at, name) VALUES ('sup-1', 'claude-code', 'main', '/t/orca/workspaces/padaria-aurora', 'padaria-aurora', '2026-12-20T11:00:00Z', '2026-12-20T14:00:00Z', 'sup')").run().lastInsertRowid,
    );
    const evento = db.raw.prepare("INSERT INTO event (run_id, type, name, ts, ref, body, src_path, src_line, read_at, key) VALUES (?, ?, ?, NULL, NULL, ?, 'factory/runs.jsonl', ?, '2026-12-25', ?)");
    evento.run(sup, "gate", "run", json({ accepted: false }), 1, `${FA}:aaaa1111:${T1}`);
    evento.run(sup, "registro", "registro", json({ supervisor_sessao: { claude: "sup-1" }, executores: [{ sessao: "sessao-recusada-1" }, { sessao: "sessao-recusada-2" }, { sessao: "sessao-recusada-1" }] }), 2, `${FA}:registro:aaaa1111:${T1}`);
    derive(db, cfg, null);
    const linha = db.raw.prepare("SELECT value FROM meta WHERE key = 'recusadas'").get() as { value: string } | undefined;
    expect(linha).toBeDefined();
    expect(JSON.parse(linha!.value).sort()).toEqual(["sessao-recusada-1", "sessao-recusada-2"]);
    db.raw.close();
  });
});

describe("RRC-5 (B-2): risco.recusadas tem uma tentativa por sessão recusada com chamada no período", () => {
  const dir = mkdtempSync(join(tmpdir(), "risco-recusada-"));
  const AGORA = new Date("2026-12-24T21:00:00Z"); // 24/12 às 18h em São Paulo
  const SONNET = "claude-sonnet-5-6"; // US$ 2 de entrada e US$ 10 de saída por milhão de tokens
  const anteriores: Record<string, string | undefined> = {};
  let resposta: ReturnType<typeof montaContas>;

  beforeAll(() => {
    // a declaração de factories e as estimativas vêm de arquivos desta pasta, nunca do usuário
    writeFileSync(
      join(dir, "factories.yaml"),
      [
        "- id: padaria",
        "  nome: Padaria Aurora",
        "  resumo: Factory de teste.",
        "  repos: [padaria-aurora]",
        "- id: horta",
        "  nome: Horta Vizinha",
        "  resumo: Factory de teste.",
        "  repos: [horta-vizinha]",
        "",
      ].join("\n"),
    );
    for (const k of ["OBS_FACTORIES", "FABRICA_DESEMPENHO_DIR"]) anteriores[k] = process.env[k];
    process.env.OBS_FACTORIES = join(dir, "factories.yaml");
    process.env.FABRICA_DESEMPENHO_DIR = dir;

    const db = openDb(join(dir, "obs.db"));
    const run = db.raw.prepare("INSERT INTO run (id, external_id, source, kind, role, papel, especialista, project, cwd, started_at, ended_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)");
    const padaria = "/t/orca/workspaces/padaria-aurora";
    const horta = "/t/orca/workspaces/horta-vizinha";
    run.run(11, "sessao-r1", "claude-code", "main", null, null, null, "padaria-aurora", padaria, "2026-12-20T12:00:00Z", "2026-12-20T13:00:00Z");
    run.run(12, "sessao-r2", "claude-code", "main", null, null, null, "padaria-aurora", padaria, "2026-12-22T10:00:00Z", "2026-12-22T11:30:00Z");
    run.run(13, "sessao-r3", "claude-code", "main", null, null, null, "horta-vizinha", horta, "2026-12-25T02:00:00Z", "2026-12-25T03:00:00Z");
    run.run(14, "sessao-sem-chamada", "claude-code", "main", null, null, null, "padaria-aurora", padaria, "2026-12-21T10:00:00Z", "2026-12-21T11:00:00Z");
    run.run(15, "sessao-antiga", "claude-code", "main", null, null, null, "padaria-aurora", padaria, "2026-12-10T10:00:00Z", "2026-12-10T11:00:00Z");

    const uso = db.raw.prepare(
      "INSERT INTO usage (source, message_id, run_id, ts, provider, model, input, output, cache_write_short, cache_write_long, cache_read, reasoning, speed, geo, effort, request_id, purpose, src_path, src_line, read_at, origins) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
    );
    let n = 0;
    const chamada = (runId: number, ts: string, model: string, input: number, output: number) =>
      uso.run("teste", `m${++n}`, runId, ts, "anthropic", model, input, output, 0, 0, 0, null, null, null, null, null, null, "teste.jsonl", n, "2026-12-24T21:00:00Z", "[]");
    chamada(11, "2026-12-20T12:10:00Z", SONNET, 100_000, 10_000);
    chamada(11, "2026-12-20T12:20:00Z", SONNET, 100_000, 10_000);
    chamada(12, "2026-12-22T10:00:00Z", SONNET, 200_000, 0);
    chamada(12, "2026-12-22T11:00:00Z", "modelo-sem-preco", 1_000, 0); // fora da tabela: sem preço
    chamada(13, "2026-12-25T02:30:00Z", SONNET, 100_000, 10_000); // 23h30 de 24/12 em São Paulo
    chamada(15, "2026-12-10T12:00:00Z", SONNET, 100_000, 10_000); // antes de 12/12: fora da janela

    // a lista da Fábrica: uma sessão sem chamada, uma antiga e uma que não existe no banco
    db.raw.prepare("INSERT INTO meta VALUES ('recusadas', ?)").run(
      json(["sessao-r1", "sessao-r2", "sessao-r3", "sessao-sem-chamada", "sessao-antiga", "sessao-inexistente"]),
    );
    resposta = montaContas(db, AGORA);
    db.raw.close();
  });

  afterAll(() => {
    for (const [k, v] of Object.entries(anteriores)) (v === undefined ? delete process.env[k] : (process.env[k] = v));
    rmSync(dir, { recursive: true, force: true });
  });

  test("uma tentativa por sessão com chamada no período: dia da última chamada, factory e custo", () => {
    // sessao-r1: 2 × (100 000 × US$ 2 + 10 000 × US$ 10) por milhão = 2 × 300 000 000 nano = 600 000 000
    // sessao-r2: 200 000 × US$ 2 por milhão = 400 000 000, mas a segunda chamada não tem preço: nano null
    // sessao-r3: 100 000 × US$ 2 + 10 000 × US$ 10 por milhão = 300 000 000; 25/12 02h30 UTC = 24/12 em SP
    // sem chamada, antiga (10/12, fora de 12/12) e inexistente: não entram
    expect(resposta.risco.recusadas).toHaveLength(3);
    expect(resposta.risco.recusadas).toEqual(
      expect.arrayContaining([
        { dia: "2026-12-20", factory: "padaria", nano: 600_000_000 },
        { dia: "2026-12-22", factory: "padaria", nano: null },
        { dia: "2026-12-24", factory: "horta", nano: 300_000_000 },
      ]),
    );
  });
});

describe("RRC-6 (B-2, falha): sem a chave em meta, recusadas é null; com lista vazia, é []", () => {
  test("banco sem meta 'recusadas' dá null, nunca lista vazia no lugar de dado faltando; meta [] dá []", () => {
    const dir = tmp();
    const vazio = openDb(join(dir, "vazio.db"));
    expect(montaContas(vazio, new Date("2026-12-24T21:00:00Z")).risco.recusadas).toBeNull();
    vazio.raw.prepare("INSERT INTO meta VALUES ('recusadas', '[]')").run();
    expect(montaContas(vazio, new Date("2026-12-24T21:00:00Z")).risco.recusadas).toEqual([]);
    vazio.raw.close();
  });
});
