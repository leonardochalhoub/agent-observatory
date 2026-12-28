// T-20261225-tipos-servidor: tabela de tipos (B-1, B-2), medidas por tipo (B-3), classificação (B-4), falta de dado (B-5) e a rota /api/tipos (B-6).
// Tudo inventado: tests/fixtures/tipos/tabela.json e casos.json. Medida por `quantil` de src/lib/medidas.ts: posição (n - 1) x p, entre o valor abaixo e o de cima.
import { readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, test, vi } from "vitest";
import { GET } from "../../src/app/api/tipos/route";
import { openDb } from "../../src/server/db";
import { caminhoDaTabela, classificar, lerTabela, porTipo, type Caso, type Linha, type Unidade } from "../../src/server/tipos";
import { REPO, tmp } from "./helpers";

const FIXT = join(REPO, "tests/fixtures/tipos");
const tabelaPath = join(FIXT, "tabela.json");
const casos: Caso[] = JSON.parse(readFileSync(join(FIXT, "casos.json"), "utf8"));
const tabela = () => JSON.parse(readFileSync(tabelaPath, "utf8")) as { versao: number; tipos: any[] };
const ORDEM = ["tela-inventada", "dados-inventados", "contrato-inventado", "geral-inventado", "tarefa-tela"];
const AGORA = "2026-12-25T18:00:00.000Z";

// uma cópia da tabela com uma mudança, numa pasta nova
function variante(mudar: (t: any) => void): string {
  const t = tabela();
  mudar(t);
  const arq = join(tmp(), "tabela.json");
  writeFileSync(arq, JSON.stringify(t));
  return arq;
}

// os números saem de contas à mão, com folga de 1 em 10^6 (valores até 2 x 10^9)
const perto = (a: number | null, b: number) => {
  expect(a).not.toBeNull();
  expect(Math.abs((a as number) - b)).toBeLessThanOrEqual(1e-6 * Math.max(1, Math.abs(b)));
};

const resumo = porTipo(lerTabela(tabelaPath), casos);
const linha = (id: string): Linha => resumo.tipos.find((l) => l.tipo.id === id)!;

test("B-1 o caminho padrão é ~/fabrica/tipos/tipos.json; OBS_TIPOS troca; a tabela é lida na ordem do arquivo", () => {
  expect(caminhoDaTabela({})).toBe(join(homedir(), "fabrica", "tipos", "tipos.json"));
  expect(caminhoDaTabela({ OBS_TIPOS: "/x/tipos.json" })).toBe("/x/tipos.json");
  expect(lerTabela(tabelaPath).map((t) => t.id)).toEqual(ORDEM);
});

test("B-2 tipo sem um campo é recusado, dizendo qual (falta de subcampo com ponto; reconhecer sem critério conta como falta)", () => {
  const recusas: [string, (t: any) => void][] = [
    ["tela-inventada: falta testes.tela", (t) => delete t.tipos[0].testes.tela],
    ["geral-inventado: falta nome.es", (t) => delete t.tipos[3].nome.es],
    ["tarefa-tela: falta mudou_em", (t) => delete t.tipos[4].mudou_em],
    ["dados-inventados: falta reconhecer.caminhos", (t) => delete t.tipos[1].reconhecer.caminhos],
    ["contrato-inventado: falta reconhecer", (t) => (t.tipos[2].reconhecer = { texto: t.tipos[2].reconhecer.texto, papel: [], especialistas: [], caminhos: [] })],
  ];
  for (const [erro, mudar] of recusas) expect(() => lerTabela(variante(mudar)), erro).toThrow(erro);
});

test("B-3 tela-inventada, dez casos: a conta à mão de tempo, tokens, custo e testes", () => {
  const l = linha("tela-inventada");
  expect(l.casos).toBe(10);
  // tempo, ordenado: 600 660 720 780 840 900 960 1020 1080 1200
  // mediana = (840 + 900) / 2 = 870; p90 = 1080 + 0,1 x 120 = 1092; p99 = 1080 + 0,91 x 120 = 1189,2; maior 1200
  expect(l.tempo?.casos).toBe(10);
  perto(l.tempo!.mediana, 870);
  perto(l.tempo!.p90, 1092);
  perto(l.tempo!.p99, 1189.2);
  expect(l.tempo?.maior).toBe(1200);
  // tokens, ordenados: 38000 42000 45000 48000 50000 52000 55000 61000 70000 90000
  // mediana = (50000 + 52000) / 2 = 51000; p90 = 70000 + 0,1 x 20000 = 72000; p99 = 70000 + 0,91 x 20000 = 88200; maior 90000
  perto(l.tokens!.mediana, 51000);
  perto(l.tokens!.p90, 72000);
  perto(l.tokens!.p99, 88200);
  expect(l.tokens?.maior).toBe(90000);
  // custo em nano dólar, ordenado: 1e8 2e8 3e8 4e8 5e8 6e8 7e8 8e8 9e8 2e9
  // mediana = (5e8 + 6e8) / 2 = 5,5e8; p90 = 9e8 + 0,1 x 1,1e9 = 1,01e9; p99 = 9e8 + 0,91 x 1,1e9 = 1,901e9; maior 2e9
  expect(l.custoSemDado).toBe(0);
  perto(l.custo!.mediana, 550000000);
  perto(l.custo!.p90, 1010000000);
  perto(l.custo!.p99, 1901000000);
  expect(l.custo?.maior).toBe(2000000000);
  // testes, ordenados: 3 3 4 4 5 5 5 6 7 12
  // mediana = 5; p90 = 7 + 0,1 x 5 = 7,5; p99 = 7 + 0,91 x 5 = 11,55; maior 12
  perto(l.testes!.mediana, 5);
  perto(l.testes!.p90, 7.5);
  perto(l.testes!.p99, 11.55);
  expect(l.testes?.maior).toBe(12);
});

test("B-3 dados-inventados, seis casos: mediana e maior; p90 e p99 nulos (menos de dez)", () => {
  const l = linha("dados-inventados");
  // tempo, ordenado: 300 360 420 480 540 600; mediana = (420 + 480) / 2 = 450; maior 600
  expect(l.tempo?.casos).toBe(6);
  perto(l.tempo!.mediana, 450);
  expect(l.tempo?.p90).toBeNull();
  expect(l.tempo?.p99).toBeNull();
  expect(l.tempo?.maior).toBe(600);
  // testes, ordenados: 1 2 2 2 3 4; mediana = (2 + 2) / 2 = 2; maior 4
  perto(l.testes!.mediana, 2);
  expect(l.testes?.p90).toBeNull();
  expect(l.testes?.maior).toBe(4);
});

test("B-3 geral-inventado, dois casos: a mediana é a média dos dois", () => {
  const l = linha("geral-inventado");
  // tempo 200 e 400: mediana 300; maior 400. tokens 20000 e 40000: mediana 30000; maior 40000
  perto(l.tempo!.mediana, 300);
  expect(l.tempo?.maior).toBe(400);
  perto(l.tokens!.mediana, 30000);
  expect(l.tokens?.maior).toBe(40000);
});

test("B-3 limite: com nove casos não há p90 nem p99; com dez, há", () => {
  const T = lerTabela(tabelaPath);
  const telas = casos.filter((c) => c.id.startsWith("tela-"));
  // os dez primeiros casos de tela, ordem do arquivo: tempo 900 600 1200 780 1020 660 840 1080 720 960
  const nove = porTipo(T, telas.slice(0, 9)).tipos.find((l) => l.tipo.id === "tela-inventada")!;
  expect(nove.tempo?.casos).toBe(9);
  expect(nove.tempo?.p90).toBeNull();
  expect(nove.tempo?.p99).toBeNull();
  const dez = porTipo(T, telas).tipos.find((l) => l.tipo.id === "tela-inventada")!;
  expect(dez.tempo?.p90).not.toBeNull();
  expect(dez.tempo?.p99).not.toBeNull();
});

test("B-4 a primeira linha do mesmo nível em que todo critério não vazio casa; senão, nenhuma", () => {
  const T = lerTabela(tabelaPath);
  const u = (x: Partial<Unidade>): Unidade => ({ nivel: "etapa", papeis: [], especialistas: [], arquivos: [], ...x });
  // tela-inventada e geral-inventado casam; a primeira vence
  expect(classificar(T, u({ papeis: ["worker"], especialistas: ["especialista-telas"], arquivos: ["src/components/x.tsx"] }))).toBe("tela-inventada");
  // AND: papel e especialista de telas, mas arquivo de servidor; só o caminho src/ casa
  expect(classificar(T, u({ papeis: ["worker"], especialistas: ["especialista-telas"], arquivos: ["src/server/q.ts"] }))).toBe("geral-inventado");
  // componente de tela e especialista de dados: nenhum critério de dados casa por inteiro
  expect(classificar(T, u({ papeis: ["worker"], especialistas: ["especialista-dados"], arquivos: ["src/components/y.tsx"] }))).toBe("geral-inventado");
  expect(classificar(T, u({ papeis: ["worker"], especialistas: ["especialista-dados"], arquivos: ["src/server/z.ts"] }))).toBe("dados-inventados");
  expect(classificar(T, u({ papeis: ["supervisor"], arquivos: ["cvg/tasks/t.md"] }))).toBe("contrato-inventado");
  // só docs: nenhuma linha de etapa casa
  expect(classificar(T, u({ papeis: ["worker"], especialistas: ["especialista-docs"], arquivos: ["docs/guia.md"] }))).toBeNull();
  // tarefa só casa com linha de tarefa; a linha de etapa de dados não serve
  expect(classificar(T, { nivel: "tarefa", papeis: ["worker", "supervisor"], especialistas: ["especialista-telas"], arquivos: ["src/components/a.tsx", "src/server/b.ts"] })).toBe("tarefa-tela");
  expect(classificar(T, { nivel: "tarefa", papeis: ["worker"], especialistas: ["especialista-dados"], arquivos: ["src/server/c.ts"] })).toBeNull();
});

test("B-4 o que não couber vai para sem tipo, com a contagem por nível; nenhum caso some", () => {
  expect(resumo.semTipo).toEqual({ etapa: 1, tarefa: 1 });
  // 10 + 6 + 1 + 2 + 1 (tarefa-tela) = 20 casados; 1 + 1 sem tipo; total 22
  const casados = resumo.tipos.reduce((s, l) => s + l.casos, 0);
  expect(casados + resumo.semTipo.etapa + resumo.semTipo.tarefa).toBe(casos.length);
  expect(casos.length).toBe(22);
});

test("B-5 custo e tokens sem dado saem da conta e são contados; zero nunca entra no lugar", () => {
  const l = linha("dados-inventados");
  // tokens: todos nulos -> medida nula e seis sem dado
  expect(l.tokens).toBeNull();
  expect(l.tokensSemDado).toBe(6);
  // custo: 1e8, 3e8, 2e8, 4e8 (dois nulos); mediana (2e8 + 3e8) / 2 = 2,5e8. Com zeros no lugar seria 1,5e8.
  expect(l.custoSemDado).toBe(2);
  perto(l.custo!.mediana, 250000000);
  expect(l.custo?.casos).toBe(4);
});

test("B-5 sem caso nenhum, toda medida é nula e a contagem é zero", () => {
  const vazio = porTipo(lerTabela(tabelaPath), []);
  expect(vazio.semTipo).toEqual({ etapa: 0, tarefa: 0 });
  for (const l of vazio.tipos) expect([l.casos, l.tempo, l.tokens, l.custo, l.testes]).toEqual([0, null, null, null, null]);
});

// --- rota: mesmo molde de desempenho-rota (runtime e banco de mentira; só o que a rota decide) ---

vi.mock("../../src/server/runtime", async (importOriginal) => {
  const real: any = await importOriginal();
  const { openDb: abre } = await import("../../src/server/db");
  return { ...real, now: () => new Date("2026-12-25T18:00:00.000Z"), reply: (make: any) => Response.json(make(abre(process.env.OBS_DB!))) };
});
afterEach(() => void vi.unstubAllEnvs());

function prepara(tabelaArquivo = tabelaPath) {
  const dir = tmp();
  vi.stubEnv("OBS_DB", join(dir, "obs.db"));
  vi.stubEnv("OBS_TIPOS", tabelaArquivo);
  vi.stubEnv("OBS_FACTORIES", join(dir, "factories.yaml"));
  vi.stubEnv("FABRICA_DESEMPENHO_DIR", dir);
  openDb(join(dir, "obs.db"));
}
const pede = (q = "") => GET(new Request(`http://localhost/api/tipos${q}`));

test("B-6 período e factory inválidos dão 400", async () => {
  prepara();
  for (const q of ["?periodo=ano", "?periodo=", "?factory=../x", "?factory=Loja%20Aurora"]) expect((await pede(q)).status, q).toBe(400);
});

test("B-6 sem caso no registro, a rota lista os cinco tipos na ordem da tabela, com tempo nulo e nunca zero", async () => {
  prepara();
  const res = await pede("?periodo=mes");
  expect(res.status).toBe(200);
  const corpo = (await res.json()) as any;
  expect(corpo.tipos.map((l: Linha) => l.tipo.id)).toEqual(ORDEM);
  expect(corpo.tipos.every((l: Linha) => l.casos === 0 && l.tempo === null)).toBe(true);
  expect(corpo.semTipo).toEqual({ etapa: 0, tarefa: 0 });
});

test("B-6 tabela ausente dá o aviso sem-tabela; tabela com campo faltando dá 422 dizendo o campo", async () => {
  prepara(join(tmp(), "nao-existe.json"));
  const ausente = (await (await pede("?periodo=mes")).json()) as any;
  expect(ausente.avisos).toEqual([{ tipo: "sem-tabela" }]);
  expect(ausente.tipos).toEqual([]);
  prepara(variante((t) => delete t.tipos[0].testes.tela));
  const recusada = await pede("?periodo=mes");
  expect(recusada.status).toBe(422);
  expect(((await recusada.json()) as any).erro).toBe("tela-inventada: falta testes.tela");
});

test("B-6 a rota está em ROTAS de respostas-worker, senão a linha à parte responde 'rota desconhecida'", () => {
  const fonte = readFileSync(join(REPO, "src/server/respostas-worker.ts"), "utf8");
  expect(fonte).toMatch(/import \{ GET as tipos \} from "@\/app\/api\/tipos\/route"/);
  expect(fonte).toMatch(/\["\/api\/tipos", tipos\]/);
});

test("B-7 intervalo sem as duas datas dá 400; com elas, a resposta diz de que dia a que dia", async () => {
  prepara();
  for (const q of ["?periodo=intervalo", "?periodo=intervalo&from=2026-12-01", "?periodo=intervalo&from=2026-13-01&to=2026-12-05"]) expect((await pede(q)).status, q).toBe(400);
  const r = await pede("?periodo=intervalo&from=2026-12-01&to=2026-12-05");
  expect(r.status).toBe(200);
  expect((await r.json()).intervalo).toEqual({ de: "2026-12-01", ate: "2026-12-05" });
});
