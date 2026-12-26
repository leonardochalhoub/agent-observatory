// Folha agenda-na-hora (R-10, R-11): a Agenda e a sprint leem a árvore da resposta pronta, sem montá-la a cada pedido.
// Testes do supervisor, commitados antes do bind. Dados inventados ("Loja Aurora"). A pasta do registro é nova a cada caso.
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { GET, POST as POST_RITUAIS } from "../../src/app/api/agile/rituais/route";
import { POST as POST_SPRINTS } from "../../src/app/api/agile/sprints/route";
import { estadoDosRituais } from "../../src/server/agile/rituais";
import { BASE } from "../../src/server/prontas";

// as contas da árvore e a fila de respostas prontas, trocadas por fakes: cada caso diz quem foi chamado
const fakes = vi.hoisted(() => ({ arvore: vi.fn(), naHora: undefined as any, prontas: undefined as any }));

vi.mock("../../src/server/agile/arvore", async (importOriginal) => {
  const real: any = await importOriginal();
  return { ...real, arvore: (...a: unknown[]) => fakes.arvore(...a) };
});
vi.mock("../../src/server/runtime", async (importOriginal) => {
  const real: any = await importOriginal();
  return { ...real, runtime: () => ({ db: {}, naHora: fakes.naHora, prontas: fakes.prontas }), avisaGravacao: vi.fn() };
});

const ORIGEM = "http://127.0.0.1:4317";
const AGORA = "2026-12-22T15:00:00-03:00"; // Sprint 26
const FABRICA = "loja-aurora";

const historia = (numero: number, factory: string, coluna: string | null, pontos: number | null) => ({
  numero,
  factory,
  coluna,
  pontos: pontos === null ? null : { valor: pontos, origem: "estimado", porque: null, etapas: null },
});

// sem pontos e vivas da factory: 101 e 102. Fora da conta: 103 concluída, 104 cancelada, 105 com pontos, 201 de outra factory.
const ARVORE = {
  factories: [],
  epicos: [],
  avisos: [],
  ordem: { versao: 0, lista: {} },
  faixas: {},
  historias: [
    historia(101, FABRICA, "planejada", null),
    historia(102, FABRICA, "andamento", null),
    historia(103, FABRICA, "concluida", null),
    historia(104, FABRICA, null, null),
    historia(105, FABRICA, "planejada", 3),
    historia(201, "horta", "planejada", null),
  ],
};

const pronta = (arvore: unknown) => ({ status: 200, corpo: JSON.stringify(arvore), em: Date.now(), versao: 1 });
const agenda = () => new Request(`${ORIGEM}/api/agile/rituais?factory=${FABRICA}`);
const pede = (rota: string, corpo: unknown) =>
  new Request(`${ORIGEM}${rota}`, { method: "POST", headers: { origin: ORIGEM, "content-type": "application/json" }, body: JSON.stringify(corpo) });

let dir = "";
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "agenda-na-hora-"));
  writeFileSync(join(dir, "factories.yaml"), "- id: loja-aurora\n  nome: Loja Aurora\n  resumo: Vitrines inventadas\n  repos:\n    - repo-aurora\n");
  writeFileSync(join(dir, "factory.jsonl"), JSON.stringify({ tipo: "factory", id: FABRICA, sigla: "LAU" }) + "\n");
  vi.stubEnv("OBS_AGILE", dir);
  vi.stubEnv("OBS_FACTORIES", join(dir, "factories.yaml"));
  vi.stubEnv("PORT", "4317");
  vi.stubEnv("OBS_NOW", AGORA);
  fakes.arvore.mockReset();
  fakes.arvore.mockReturnValue(ARVORE);
  fakes.naHora = { pede: vi.fn(async () => pronta(ARVORE)) };
  fakes.prontas = { pede: vi.fn(async () => pronta(ARVORE)) };
});
afterEach(() => {
  vi.unstubAllEnvs();
  rmSync(dir, { recursive: true, force: true });
});

// RIT-1 (B-1, R-10): com a resposta pronta, a Agenda lê dela: não monta a árvore, conta as da pronta (3, com a 106) e leva a hora dela.
test("RIT-1 B-1 com a resposta pronta, a Agenda não monta a árvore, sai com a contagem da pronta e com a hora dela", async () => {
  const comMais = { ...ARVORE, historias: [...ARVORE.historias, historia(106, FABRICA, "planejada", null)] };
  fakes.naHora.pede = vi.fn(async () => pronta(comMais));
  const r = await GET(agenda());
  expect(r.status).toBe(200);
  expect(fakes.naHora.pede).toHaveBeenCalledWith(`${BASE}/api/agile`);
  expect(fakes.arvore).not.toHaveBeenCalled();
  expect(r.headers.get("x-dados-de")).not.toBeNull();
  expect(await r.json()).toEqual(estadoDosRituais(FABRICA, new Date(AGORA), 3));
});

// RIT-2 (legado): sem resposta pronta (testes e antes da primeira conta), vale o caminho de hoje: a árvore é montada uma vez, conta 2.
test("RIT-2 legado sem resposta pronta, a Agenda monta a árvore uma vez e conta 2", async () => {
  fakes.naHora = undefined;
  const r = await GET(agenda());
  expect(r.status).toBe(200);
  expect(fakes.arvore).toHaveBeenCalledTimes(1);
  expect(await r.json()).toEqual(estadoDosRituais(FABRICA, new Date(AGORA), 2));
});

// RIT-3 (falha): a resposta pronta que não sai faz a Agenda montar a árvore aqui, com a mesma contagem.
test("RIT-3 falha: se a resposta pronta não sai, a Agenda monta a árvore aqui e responde igual", async () => {
  fakes.naHora = { pede: vi.fn(async () => { throw new Error("linha saiu"); }) };
  const r = await GET(agenda());
  expect(r.status).toBe(200);
  expect(fakes.arvore).toHaveBeenCalledTimes(1);
  expect(await r.json()).toEqual(estadoDosRituais(FABRICA, new Date(AGORA), 2));
});

// RIT-4 (B-2, R-11): iniciar não monta a árvore; entrar e fechar pedem a conta nova (prontas), nunca a guardada, e não a montam aqui.
test("RIT-4 B-2 iniciar não monta a árvore; entrar e fechar a sprint pedem a conta nova e não a montam aqui", async () => {
  const inicia = await POST_SPRINTS(pede("/api/agile/sprints", { acao: "iniciar", factory: FABRICA }));
  expect(inicia.status).toBe(200);
  expect(fakes.arvore).not.toHaveBeenCalled();

  const entra = await POST_SPRINTS(pede("/api/agile/sprints", { acao: "entrar", factory: FABRICA, historia: 101 }));
  expect(entra.status).toBe(200);
  expect(fakes.arvore).not.toHaveBeenCalled();
  expect(fakes.prontas.pede).toHaveBeenCalledWith(`${BASE}/api/agile`);
  expect(fakes.naHora.pede).not.toHaveBeenCalled();

  const fecha = await POST_SPRINTS(pede("/api/agile/sprints", { acao: "fechar", factory: FABRICA }));
  expect(fecha.status).toBe(200);
  expect(fakes.arvore).not.toHaveBeenCalled();
});

// RIT-5 (B-2, R-11): a escrita da Agenda (aqui, cancelar um ritual) lê a conta nova, nunca a guardada, e não monta a árvore aqui.
test("RIT-5 B-2 a escrita da Agenda pede a conta nova e não monta a árvore", async () => {
  const r = await POST_RITUAIS(pede("/api/agile/rituais", { acao: "cancelar", factory: FABRICA, chave: "Refinamento" }));
  expect(r.status).not.toBe(500);
  expect(fakes.arvore).not.toHaveBeenCalled();
  expect(fakes.prontas.pede).toHaveBeenCalledWith(`${BASE}/api/agile`);
  expect(fakes.naHora.pede).not.toHaveBeenCalled();
});

// RIT-6 (entrada): factory que o registro não tem segue 404, com ou sem resposta pronta.
test("RIT-6 entrada: factory que o registro não tem segue 404", async () => {
  const r = await GET(new Request(`${ORIGEM}/api/agile/rituais?factory=nao-existe`));
  expect(r.status).toBe(404);
});
