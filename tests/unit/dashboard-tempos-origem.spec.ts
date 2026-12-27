// F18a tempos-origem (A-1 a A-4): sessões, itens e despachos inteiramente sintéticos; listas ficam na folha seguinte.
// Minutos vêm da janela tool_use → tool_result; H = 60.000 ms. Custo é calculado pelo uso tokenizado no fixture.
import { join } from "node:path";
import { writeFileSync } from "node:fs";
import { afterEach, expect, test, vi } from "vitest";
import { dashboard } from "../../src/server/dashboard";
import { donasDe, SEM_FACTORY, type Declaracao } from "../../src/server/factories";
import { trabalhoDeAgente } from "../../src/server/tokenomics";
import { asstRow, config, ingest, tmp, userRow, writeLines } from "./helpers";

const MIN = 60_000;
const MODEL = "claude-sonnet-5-5";
const AGORA = new Date("2026-12-22T22:00:00.000Z");
const DECLARACAO = { declaradas: [{ id: "aurora", nome: "Aurora", resumo: "fixture", repos: ["aurora-app"] }, { id: "horta", nome: "Horta", resumo: "fixture", repos: ["horta-app"] }], avisos: [] } as unknown as Declaracao;
const T = (min: number) => new Date(AGORA.getTime() - min * MIN).toISOString();

/** tool_use mantém a sessão ativa; a duração medida termina somente no tool_result correspondente. */
const chamada = (sid: string, ref: string, ts: string): any => ({
  ...asstRow(sid, ts, `${ref}-msg`, MODEL, 1000, 100),
  message: { id: `${ref}-msg`, type: "message", role: "assistant", model: MODEL, content: [{ type: "tool_use", id: ref, name: "Bash", input: { command: "fixture" } }], usage: { input_tokens: 1000, output_tokens: 100, cache_creation_input_tokens: 0, cache_creation: { ephemeral_5m_input_tokens: 0, ephemeral_1h_input_tokens: 0 }, cache_read_input_tokens: 0 } },
});
const resultado = (sid: string, ref: string, ts: string): any => ({ type: "user", uuid: `${sid}-${ref}-result`, sessionId: sid, cwd: "/home/fake/p", gitBranch: "main", timestamp: ts, message: { role: "user", content: [{ type: "tool_result", tool_use_id: ref, content: "ok" }] } });
function sessao(sid: string, mins: number, cwd: string) {
  return [userRow(sid, T(mins + 1), "pedido sintético"), chamada(sid, `${sid}-tool`, T(mins + 1)), resultado(sid, `${sid}-tool`, T(1))].map((r) => ({ ...r, cwd }));
}

// tarefa 11: despacho comprovado liga sessão 1; sessão 2 tem cwd igual mas nenhum despacho. Sessão 3 é agente da Aurora.
const tarefas = vi.hoisted(() => ({ itens: [] as any[] }));
vi.mock("../../src/server/tarefas", async (importOriginal) => ({ ...(await importOriginal<any>()), tarefasDoOrca: () => tarefas.itens }));
afterEach(() => { tarefas.itens = []; vi.unstubAllEnvs(); });

async function cena(opcoes: { ligado?: boolean; semDados?: boolean; parada?: boolean; semPreco?: boolean; trocaFactory?: boolean; rateioReal?: boolean } = {}) {
  const dir = tmp();
  writeFileSync(join(dir, "factories.yaml"), "- { id: aurora, nome: Aurora, resumo: fixture, repos: [aurora-app] }\n- { id: horta, nome: Horta, resumo: fixture, repos: [horta-app] }\n");
  writeLines(join(dir, "factory.jsonl"), [
    { tipo: "epico", chave: "EP-11", factory: opcoes.trocaFactory ? "horta" : "aurora", nome: "Épico sintético", objetivo: "o", pronto_quando: "p" },
    { tipo: "historia", numero: 11, epico: "EP-11" },
  ]);
  vi.stubEnv("OBS_FACTORIES", join(dir, "factories.yaml"));
  vi.stubEnv("OBS_AGILE", dir);
  vi.stubEnv("FACTORY_SPECS_DIR", join(dir, "specs"));
  if (!opcoes.semDados) {
    writeLines(join(dir, "claude", "p", "conversa-vinculada.jsonl"), sessao("vinculada", 10, "/home/fake/linked"));
    writeLines(join(dir, "claude", "p", "conversa-solta.jsonl"), sessao("solta", 15, "/home/fake/avulsa"));
    writeLines(join(dir, "claude", "p", "agente.jsonl"), sessao("agente", 20, "/home/fake/orca/workspaces/aurora-app/canteiro"));
    if (opcoes.rateioReal) {
      const horta = sessao("agente-horta", 31, "/home/fake/orca/workspaces/horta-app/canteiro");
      const assistant = horta.find((r: any) => r.type === "assistant") as any;
      assistant.message.usage.input_tokens = 2000;
      assistant.message.usage.output_tokens = 100;
      writeLines(join(dir, "claude", "p", "agente-horta.jsonl"), horta);
    }
    if (opcoes.semPreco) writeLines(join(dir, "claude", "p", "sem-preco.jsonl"), [{ ...asstRow("sem-preco", T(3), "sem-preco-a", "modelo-sem-preco", 1, 1), cwd: "/home/fake/avulsa" }]);
    if (opcoes.parada) writeLines(join(dir, "claude", "p", "espera.jsonl"), [userRow("espera", T(180), "esperando pessoa"), asstRow("espera", T(180), "espera-a", MODEL, 1, 1)]);
  }
  const { db } = await ingest(config(dir));
  const runs = db.raw.prepare("SELECT id, cwd FROM run ORDER BY id").all() as { id: number; cwd: string }[];
  const id = (cwd: string) => runs.find((r) => r.cwd === cwd)?.id;
  const ligado = id("/home/fake/linked");
  const agente = id("/home/fake/orca/workspaces/aurora-app/canteiro");
  // Tarefa Orca sintética com prova explícita: despacho ctx-fixture contém a execução da conversa ligada.
  const execucoes = [ligado, ...(opcoes.trocaFactory && agente !== undefined ? [agente] : [])].filter((n): n is number => n !== undefined);
  tarefas.itens = opcoes.ligado === false || ligado === undefined ? [] : [{ numero: 11, titulo: "Tarefa sintética", estado: "done", bot: "bot-a", criadaEm: T(30), atualizadaEm: T(1), terminadaEm: T(1), pergunta: null, espera: null, despachos: [{ ref: "ctx-fixture", latest: null, titulo: "Despacho sintético", estado: "done", inicio: T(30), fim: T(1), motivo: null, execucoes }], execucoes }];
  const contas = donasDe(db);
  return { db, dona: contas.dona, peloProjeto: contas.peloProjeto };
}

test("A-1: três origens somam globalmente factories e sem vínculo sem sobreposição", async () => {
  const { db, dona, peloProjeto } = await cena();
  // Prechecks antes do contrato novo: base por cwd = agente Aurora + duas conversas sem factory; despacho move a ligada.
  expect([...peloProjeto.values()].sort()).toEqual(["aurora", SEM_FACTORY, SEM_FACTORY].sort());
  expect(Object.values(trabalhoDeAgente(db, { from: new Date("2026-12-21T03:00:00Z"), to: new Date("2026-12-28T03:00:00Z") }, dona)).reduce((s, ms) => s + ms, 0)).toBe(45 * MIN);
  expect(dona.size).toBe(3);
  expect([...dona.values()].sort()).toEqual(["aurora", "aurora", SEM_FACTORY].sort());
  const d: any = dashboard(db, "semana", AGORA, DECLARACAO, dona);
  expect(d.origens).toMatchObject({ agentes: { ms: 20 * MIN }, conversasVinculadas: { ms: 10 * MIN }, semVinculo: { ms: 15 * MIN }, total: { ms: 45 * MIN } });
  expect(d.origens.total.ms).toBe(Object.values(d.porFactory).reduce((s: number, f: any) => s + f.origens.total.ms, 0) + d.origens.semVinculo.ms);
  db.close();
});

test("A-2: só despacho registrado vincula conversa à factory; título/cwd parecidos não provam vínculo", async () => {
  const { db, dona, peloProjeto } = await cena({ trocaFactory: true });
  // O projeto base é Aurora; o despacho move essa sessão para Horta sem mudar sua origem de agente. A conversa avulsa segue conversa.
  expect([...peloProjeto.values()].sort()).toEqual(["aurora", SEM_FACTORY, SEM_FACTORY].sort());
  expect([...dona.values()].sort()).toEqual(["horta", "horta", SEM_FACTORY].sort());
  const d: any = dashboard(db, "semana", AGORA, DECLARACAO, dona);
  expect(d.porFactory.horta.origens.agentes.ms).toBe(20 * MIN); // base Aurora + factory do despacho Horta, ainda agentes
  expect(d.porFactory.horta.origens.conversasVinculadas.ms).toBe(10 * MIN); // base sem factory + despacho comprovado, conversa
  expect(d.origens.semVinculo.ms).toBe(15 * MIN); // conversa sem despacho continua conversa sem factory
  db.close();
});

test("A-3: zero real, ausência de dados e falta de vínculo têm estados distintos", async () => {
  const comDados = await cena({ semPreco: true });
  const vazio = await cena({ semDados: true });
  const semDespacho = await cena({ ligado: false });
  const a: any = dashboard(comDados.db, "semana", AGORA, DECLARACAO, comDados.dona);
  const b: any = dashboard(vazio.db, "semana", AGORA, DECLARACAO, vazio.dona);
  const c: any = dashboard(semDespacho.db, "semana", AGORA, DECLARACAO, semDespacho.dona);
  expect(a.porFactory.aurora.origens.semVinculo.ms).toBe(0); // zero medido: há atividade, mas não nessa parcela/factory
  expect(b.origens.semVinculo.cobertura.estado).toBe("sem-dados"); // banco sem sessão no recorte
  expect(c.origens.semVinculo.cobertura.estado).toBe("sem-vinculo"); // existe conversa, não existe despacho comprovando tarefa
  expect(a.origens.semVinculo.custoCentavos).toBeNull();
  expect(a.porFactory.aurora.origens.semVinculo.custoCentavos).toBeNull();
  expect(typeof a.origens.agentes.custoCentavos).toBe("number");
  expect(typeof a.origens.conversasVinculadas.custoCentavos).toBe("number");
  expect(typeof a.porFactory.aurora.origens.agentes.custoCentavos).toBe("number");
  expect(typeof a.porFactory.aurora.origens.conversasVinculadas.custoCentavos).toBe("number");
  for (const x of [comDados, vazio, semDespacho]) x.db.close();
});

test("A-2/B-4: rateio real reconcilia horas e centavos globalmente, por origem e factory", async () => {
  const { db, dona } = await cena({ rateioReal: true });
  const d: any = dashboard(db, "semana", AGORA, DECLARACAO, dona);
  expect(d.origens.total).toMatchObject({ ms: 76 * MIN, custoCentavos: 1 });
  expect(d.origens.agentes.ms).toBe(51 * MIN);
  expect(d.origens.conversasVinculadas.ms).toBe(10 * MIN);
  expect(d.origens.semVinculo.ms).toBe(15 * MIN);
  expect(d.origens.total.ms).toBe(Object.values(d.porFactory).reduce((sum: number, f: any) => sum + f.origens.total.ms, 0) + d.origens.semVinculo.ms);
  expect(d.origens.total.custoCentavos).toBe(Object.values(d.porFactory).reduce((sum: number, f: any) => sum + f.origens.total.custoCentavos, 0) + d.origens.semVinculo.custoCentavos);
  for (const f of Object.values(d.porFactory) as any[]) {
    expect(f.origens.total.ms).toBe(f.origens.agentes.ms + f.origens.conversasVinculadas.ms + f.origens.semVinculo.ms);
    expect(f.origens.total.custoCentavos).toBe(f.origens.agentes.custoCentavos + f.origens.conversasVinculadas.custoCentavos + f.origens.semVinculo.custoCentavos);
  }
  for (const origem of ["agentes", "conversasVinculadas"] as const) {
    expect(d.origens[origem].ms).toBe(Object.values(d.porFactory).reduce((sum: number, f: any) => sum + f.origens[origem].ms, 0) + d.origens.semVinculo[origem].ms);
    expect(d.origens[origem].custoCentavos).toBe(Object.values(d.porFactory).reduce((sum: number, f: any) => sum + f.origens[origem].custoCentavos, 0) + d.origens.semVinculo[origem].custoCentavos);
  }
  db.close();
});

test("A-4: períodos fecham horas e centavos; espera sem tool_result não soma", async () => {
  const { db, dona } = await cena({ parada: true });
  for (const periodo of ["dia", "semana", "mes", "intervalo"] as const) {
    const d: any = dashboard(db, periodo, AGORA, DECLARACAO, dona, periodo === "intervalo" ? { from: "2026-12-22", to: "2026-12-22" } : undefined);
    expect(d.origens.total.ms).toBe(d.origens.agentes.ms + d.origens.conversasVinculadas.ms + d.origens.semVinculo.ms);
    expect(d.origens.total.custoCentavos).toBe(d.origens.agentes.custoCentavos + d.origens.conversasVinculadas.custoCentavos + d.origens.semVinculo.custoCentavos);
    expect(d.origens.total.ms).toBe(45 * MIN); // tool_result delimita 20 + 10 + 15 min; espera aberta de 180 min não entra
  }
  db.close();
});

