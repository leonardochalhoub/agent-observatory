// T-20261222-tokenomics-mesma-conta (A1, casos B-2 aprovados): a especialidade que o servidor da Tokenomics entrega, num banco temporário
// com dados inventados. Nomes inventados: fábrica "ceramica" (Cerâmica Aurora); especialistas "loja-aurora:code-reviewer" e
// "loja-brisa:code-reviewer" (mesmo nome curto, identificadores completos distintos); pedido colado "pedido inventado do vaso lilás".
// Regra desta prova (confirmada pela coordenação): a API devolve o identificador completo do nome conhecido; nome desconhecido ou
// ausente vira "especialidade não declarada" nas agregações da Tokenomics (Centavo, camadas, chamadas); o texto colado nunca aparece.
// Traces fica fora daqui: o TR-1 de tests/unit/traces-api.spec.ts já exige `null` para a ausência.
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { type Execucao, montaCamadas } from "../../src/server/camadas";
import { openDb, type Db } from "../../src/server/db";
import { type Chamada, chamadasRecentes, lerFiltro } from "../../src/server/gastos";
import { montaContas } from "../../src/server/tokenomics";

const dir = mkdtempSync(join(tmpdir(), "mesma-conta-"));
const AGORA = new Date("2026-12-23T18:00:00Z");
const DE = "2026-12-21";
const ATE = "2026-12-23";
const DIA = "2026-12-22"; // dia civil de São Paulo em que caem todas as chamadas
const CANARIO = "pedido inventado do vaso lilás";
const NAO_DECLARADA = "especialidade não declarada";
const CUSTO = 2_000_000_000; // uma chamada com 1 milhão de tokens de entrada no modelo da tabela: US$ 2, em nano-dólar
const anteriores: Record<string, string | undefined> = {};

// execução: [id, especialista gravado (null = ausente), chamadas]
const EXECUCOES: [number, string | null, number][] = [
  [1, "agentspec:architect:genai-architect", 1], // B-2a: nome conhecido completo
  [2, `${CANARIO}: test-generator`, 1], // B-2b: pedido colado antes dos dois pontos
  [3, "Papel inventado para a cerâmica: desconhecida", 1], // B-2c: nome que a tabela não conhece
  [4, null, 1], // B-2d: ausente; o pedido abaixo não vira nome
  [5, "loja-aurora:code-reviewer", 1], // B-2e: mesmo nome curto...
  [6, "loja-brisa:code-reviewer", 3], // ...e outro identificador completo, com outro custo
  [7, "loja-aurora:cronista-do-vaso", 1], // B-2f: só o catálogo (fixture) conhece
];

let db: Db;
let conta: ReturnType<typeof montaContas>["gastos"];
let lista: Chamada[];
let camadas: Execucao[];

const quemDa = (trace: number) => lista.find((c) => c.trace === trace)?.quem;
const camadaDa = (id: number) => {
  const linha = camadas.find((l) => l.id === id);
  expect(linha, `execução ${id} na camada`).toBeDefined();
  return linha!;
};

beforeAll(() => {
  // a declaração de factories e as estimativas vêm de arquivos desta pasta, nunca do usuário
  writeFileSync(
    join(dir, "factories.yaml"),
    ["- id: ceramica", "  nome: Cerâmica Aurora", "  resumo: Factory de teste.", "  repos: [ceramica]", ""].join("\n"),
  );
  writeFileSync(join(dir, "indice.jsonl"), JSON.stringify({ nome: "cronista-do-vaso", especialidade: "crônica inventada", fonte: "teste" }) + "\n");
  for (const k of ["OBS_FACTORIES", "FABRICA_DESEMPENHO_DIR", "OBS_AGENTES"]) anteriores[k] = process.env[k];
  process.env.OBS_FACTORIES = join(dir, "factories.yaml");
  process.env.FABRICA_DESEMPENHO_DIR = dir;
  process.env.OBS_AGENTES = join(dir, "indice.jsonl");

  db = openDb(join(dir, "obs.db"));
  const run = db.raw.prepare("INSERT INTO run (id, external_id, source, kind, role, papel, especialista, project, cwd, started_at, ended_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)");
  for (const [id, especialista] of EXECUCOES) {
    run.run(id, `r${id}`, "claude-code", "subagent", null, null, especialista, "ceramica", "/t/orca/workspaces/ceramica", "2026-12-21T02:00:00Z", "2026-12-23T06:00:00Z");
  }
  // o pedido da execução 4 traz o texto colado: nunca pode virar o nome dela
  db.raw
    .prepare("INSERT INTO event (run_id, ts, type, name, body, src_path, src_line, read_at, key) VALUES (?,?,?,?,?,?,?,?,?)")
    .run(4, "2026-12-22T14:00:00Z", "message", "user", `${CANARIO}: test-generator`, "teste.jsonl", 1, "2026-12-23T18:00:00Z", "pedido-4");

  const uso = db.raw.prepare(
    "INSERT INTO usage (source, message_id, run_id, ts, provider, model, input, output, cache_write_short, cache_write_long, cache_read, reasoning, speed, geo, effort, request_id, purpose, src_path, src_line, read_at, origins) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
  );
  let n = 0;
  for (const [id, , chamadas] of EXECUCOES) {
    for (let i = 0; i < chamadas; i++) {
      n++;
      const ts = `${DIA}T15:${String(n).padStart(2, "0")}:00Z`;
      uso.run("teste", `m${n}`, id, ts, "anthropic", "claude-sonnet-5-6", 1_000_000, 0, 0, 0, 0, null, null, null, null, null, null, "teste.jsonl", n, "2026-12-23T18:00:00Z", "[]");
    }
  }

  // as três saídas do servidor, pelas funções que as rotas chamam
  conta = montaContas(db, AGORA).gastos;
  lista = chamadasRecentes(db, AGORA, lerFiltro(new URL("http://127.0.0.1:4317/api/tokenomics/chamadas?" + new URLSearchParams({ de: DE, ate: ATE, corte: "2026-12-23T18:00:00Z", quantas: "10" }).toString()))!).chamadas;
  const camada = montaCamadas(db, { periodo: "intervalo", de: DE, ate: ATE, agora: AGORA, camada: "fceramica.fora" });
  expect(camada, "a camada da factory").toBeDefined();
  camadas = camada!.linhas as Execucao[];
});

afterAll(() => {
  db?.raw.close();
  for (const [k, v] of Object.entries(anteriores)) (v === undefined ? delete process.env[k] : (process.env[k] = v));
  rmSync(dir, { recursive: true, force: true });
});

describe("B-2 (A1): especialidade no servidor da Tokenomics", () => {
  test("fixture: as sete execuções e as nove chamadas entram nas três saídas", () => {
    expect(lista).toHaveLength(9);
    expect(camadas.map((l) => l.id).sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(conta.linhas.reduce((s, l) => s + l.chamadas, 0)).toBe(9);
  });

  test("B-2a: nome conhecido completo é aceito e chega inteiro à lista e à camada", () => {
    expect(quemDa(1)).toBe("agentspec:architect:genai-architect");
    expect(camadaDa(1).especialista).toBe("agentspec:architect:genai-architect");
  });

  test("B-2b: o pedido colado não aparece em nenhuma saída, e o nome depois dos dois pontos é aceito", () => {
    expect(quemDa(2)).toBe("test-generator");
    expect(camadaDa(2).especialista).toBe("test-generator");
    for (const saida of [conta.linhas, lista, camadas.map((l) => l.especialista)]) expect(JSON.stringify(saida)).not.toContain(CANARIO);
  });

  test("B-2c: nome que a tabela não conhece vira especialidade não declarada, e o nome não aparece na conta", () => {
    expect(quemDa(3)).toBe(NAO_DECLARADA);
    expect(camadaDa(3).especialista).toBe(NAO_DECLARADA);
    expect(JSON.stringify(conta.linhas)).not.toContain("desconhecida");
  });

  test("B-2d: nome ausente vira especialidade não declarada, e o pedido da execução não vira nome", () => {
    expect(quemDa(4)).toBe(NAO_DECLARADA);
    expect(camadaDa(4).especialista).toBe(NAO_DECLARADA);
  });

  test("B-2f: nome que só o catálogo conhece sai com o identificador completo", () => {
    expect(quemDa(7)).toBe("loja-aurora:cronista-do-vaso");
    expect(camadaDa(7).especialista).toBe("loja-aurora:cronista-do-vaso");
    expect(conta.linhas.filter((l) => l.quem === "loja-aurora:cronista-do-vaso").map((l) => [l.chamadas, l.nano])).toEqual([[1, CUSTO]]);
  });

  test("B-2e: dois especialistas completos de mesmo nome curto não se somam na conta", () => {
    const contas = conta.linhas
      .filter((l) => l.dia === DIA && (l.quem ?? "").endsWith("code-reviewer"))
      .map((l) => [l.quem, l.chamadas, l.nano])
      .sort((a, b) => String(a[0]).localeCompare(String(b[0])));
    expect(contas).toEqual([
      ["loja-aurora:code-reviewer", 1, CUSTO],
      ["loja-brisa:code-reviewer", 3, 3 * CUSTO],
    ]);
  });

  test("B-2e: na lista e na camada, cada execução mantém o próprio identificador, a chamada e o custo", () => {
    expect([quemDa(5), quemDa(6)]).toEqual(["loja-aurora:code-reviewer", "loja-brisa:code-reviewer"]);
    expect([camadaDa(5), camadaDa(6)].map((l) => [l.especialista, l.chamadas, l.nanoUsd])).toEqual([
      ["loja-aurora:code-reviewer", 1, CUSTO],
      ["loja-brisa:code-reviewer", 3, 3 * CUSTO],
    ]);
  });
});
