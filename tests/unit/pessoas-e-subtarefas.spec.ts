// Folha pessoas-e-subtarefas-dados: GET e POST de /api/agile/pessoas e /api/agile/subtarefas, com a pasta de OBS_AGILE temporária.
// Gente e loja inventadas ("Loja Aurora"). O nome e o contato levam um sufixo sorteado a cada rodada: se aparecerem fora
// de pessoas.json (log, resposta, outro arquivo, repositório), foi o código que os escreveu.
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { chmodSync, existsSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { oQueFalta } from "../../src/lib/relatorios";
import { arvore } from "../../src/server/agile/arvore";
import { openDb, type Db } from "../../src/server/db";
import { BASE, criaProntas, ESPERA_MS } from "../../src/server/prontas";
import { REPO, tmp } from "./helpers";

// `naHora` e `prontas` ficam fora (undefined) nos testes antigos: a árvore sai da conta feita aqui, como antes.
const cena = vi.hoisted(() => ({ db: null as any, tarefas: [] as any[], aviso: 0, naHora: undefined as any, prontas: undefined as any, arvoreChamadas: 0 }));
vi.mock("../../src/server/runtime", async (importOriginal) => ({
  ...(await importOriginal<any>()),
  runtime: () => ({ db: cena.db, naHora: cena.naHora, prontas: cena.prontas }),
  avisaGravacao: () => void (cena.aviso += 1),
}));
// conta a montagem da árvore; quem chama segue com a conta de verdade
vi.mock("../../src/server/agile/arvore", async (importOriginal) => {
  const real: any = await importOriginal();
  return { ...real, arvore: (...a: unknown[]) => ((cena.arvoreChamadas += 1), real.arvore(...a)) };
});
vi.mock("../../src/server/tarefas", async (importOriginal) => ({ ...(await importOriginal<any>()), tarefasDoOrca: () => cena.tarefas }));

const ORIGEM = "http://127.0.0.1:4317";
const SORTE = randomUUID().slice(0, 8);
const NOME = `Marina Invent ${SORTE}`;
const CONTATO = `marina.${SORTE}@loja-aurora.example`;
const PAPEL = `Curadora ${SORTE}`;
const OUTRA = { nome: `Otavio Invent ${SORTE}`, papel: "Fornecedor", contato: null };

let dir = "";
let db: Db;
let saida: string[] = [];

beforeEach(() => {
  dir = tmp();
  const base = tmp();
  db = openDb(join(base, "obs.db"));
  cena.db = db;
  cena.aviso = 0;
  cena.naHora = undefined;
  cena.prontas = undefined;
  cena.arvoreChamadas = 0;
  writeFileSync(join(base, "factories.yaml"), "- id: loja-aurora\n  nome: Loja Aurora\n  resumo: Vitrines inventadas\n  repos:\n    - loja-aurora-site\n");
  vi.stubEnv("OBS_AGILE", dir);
  vi.stubEnv("OBS_FACTORIES", join(base, "factories.yaml"));
  vi.stubEnv("FABRICA_DESEMPENHO_DIR", base);
  vi.stubEnv("OBS_NOW", "2026-12-26T15:00:00.000Z");
  vi.stubEnv("PORT", "4317");
  writeFileSync(
    join(dir, "factory.jsonl"),
    [
      { tipo: "factory", id: "loja-aurora", sigla: "LAU" },
      { tipo: "epico", chave: "EP-7", factory: "loja-aurora", nome: "Aurora", objetivo: "Vitrines", pronto_quando: "No ar", cor: "terracota" },
      { tipo: "historia", numero: 601, epico: "EP-7", pontos: 5, origem: "estimado", porque: "parecida com a 599" },
    ]
      .map((l) => JSON.stringify(l) + "\n")
      .join(""),
  );
  cena.tarefas = [
    { numero: 601, titulo: "Vitrine da Aurora", estado: "planned", bot: "bot-a", criadaEm: "2026-12-20T10:00:00Z", atualizadaEm: "2026-12-20T10:00:00Z", terminadaEm: null, pergunta: null, espera: null, revisao: null, despachos: [], execucoes: [] },
  ];
  saida = [];
  for (const m of ["log", "info", "warn", "error", "debug"] as const) vi.spyOn(console, m).mockImplementation((...a: unknown[]) => void saida.push(a.map(String).join(" ")));
  for (const s of [process.stdout, process.stderr]) {
    const escreve = s.write.bind(s);
    vi.spyOn(s, "write").mockImplementation(((c: any, ...r: any[]) => (saida.push(String(c)), (escreve as any)(c, ...r))) as any);
  }
});
afterEach(() => {
  chmodSync(dir, 0o700);
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  db.close();
});

/** A rota, por caminho em variável: sem ela o teste falha dizendo qual falta, e os outros arquivos seguem. */
async function rota(nome: "pessoas" | "subtarefas"): Promise<{ GET: (r: Request) => Response | Promise<Response>; POST: (r: Request) => Promise<Response> }> {
  const caminho = `../../src/app/api/agile/${nome}/route`;
  const mod: any = await import(/* @vite-ignore */ caminho).catch(() => ({}));
  expect(typeof mod.GET, `src/app/api/agile/${nome}/route.ts exporta GET`).toBe("function");
  expect(typeof mod.POST, `src/app/api/agile/${nome}/route.ts exporta POST`).toBe("function");
  return mod;
}
async function le(nome: "pessoas" | "subtarefas", consulta = ""): Promise<Response> {
  return (await rota(nome)).GET(new Request(`${ORIGEM}/api/agile/${nome}${consulta}`));
}
async function manda(nome: "pessoas" | "subtarefas", corpo: unknown, cabecalhos: Record<string, string> = {}): Promise<{ status: number; corpo: any }> {
  const headers = { "content-type": "application/json", origin: ORIGEM, ...cabecalhos };
  const r = await (await rota(nome)).POST(new Request(`${ORIGEM}/api/agile/${nome}`, { method: "POST", headers, body: JSON.stringify(corpo) }));
  return { status: r.status, corpo: await r.json() };
}
const cria = (extra: object = {}) => manda("pessoas", { acao: "criar", nome: NOME, papel: PAPEL, contato: CONTATO, ...extra });
const sub = (extra: object = {}) => manda("subtarefas", { acao: "criar", historia: 601, nome: "Fotografar a vitrine", ...extra });

const arq = (nome: string) => join(dir, nome);
const bytes = (nome: string) => (existsSync(arq(nome)) ? readFileSync(arq(nome), "utf8") : "");
/** Nomes dos arquivos da pasta cujo texto contém o trecho. */
const ondeAparece = (trecho: string) => readdirSync(dir).filter((f) => bytes(f).includes(trecho));

test("B-1 cria e lista: número, contato opcional, arquivo 0600 só na pasta da aba, sem cache e com aviso", async () => {
  expect(await (await le("pessoas")).json()).toEqual({ pessoas: [] });
  const a = await cria();
  expect(a).toEqual({ status: 200, corpo: { pessoa: { id: 1, nome: NOME, papel: PAPEL, contato: CONTATO } } });
  const b = await manda("pessoas", { acao: "criar", nome: OUTRA.nome, papel: OUTRA.papel });
  expect(b.corpo).toEqual({ pessoa: { id: 2, ...OUTRA } });
  const r = await le("pessoas");
  expect(r.headers.get("cache-control")).toBe("no-store");
  expect(await r.json()).toEqual({ pessoas: [a.corpo.pessoa, b.corpo.pessoa] });
  expect(statSync(arq("pessoas.json")).mode & 0o777).toBe(0o600);
  expect(ondeAparece(SORTE)).toEqual(["pessoas.json"]);
  expect(cena.aviso).toBe(2);
});

test("B-2 muda reescrevendo o arquivo inteiro por troca atômica: outro inode, 0600, nada do valor velho e sem temporário", async () => {
  await cria();
  chmodSync(arq("pessoas.json"), 0o644);
  const antes = statSync(arq("pessoas.json")).ino;
  const r = await manda("pessoas", { acao: "mudar", id: 1, nome: "Marina Nova", papel: "Cliente", contato: null });
  expect(r).toEqual({ status: 200, corpo: { pessoa: { id: 1, nome: "Marina Nova", papel: "Cliente", contato: null } } });
  expect(statSync(arq("pessoas.json")).ino).not.toBe(antes);
  expect(statSync(arq("pessoas.json")).mode & 0o777).toBe(0o600);
  expect(ondeAparece(SORTE)).toEqual([]);
  expect(readdirSync(dir).sort()).toEqual(["factory.jsonl", "pessoas.json"]);
});

test("B-2a edição concorrente: precondição antiga conflita sem mudar bytes nem avisar", async () => {
  await cria();
  const esperado = { nome: NOME, papel: PAPEL, contato: CONTATO };
  cena.aviso = 0;
  const aceita = await manda("pessoas", { acao: "mudar", id: 1, esperado, nome: "Marina Atualizada", papel: "Curadoria", contato: null });
  expect(aceita.status, "vermelho inicial: API atual ainda não aceita esperado").toBe(200);
  expect(aceita.corpo.pessoa).toEqual({ id: 1, nome: "Marina Atualizada", papel: "Curadoria", contato: null });
  const depois = bytes("pessoas.json");
  expect(cena.aviso).toBe(1);

  const conflito = await manda("pessoas", { acao: "mudar", id: 1, esperado, nome: "Marina Desatualizada", papel: "Cliente", contato: "obsoleto@loja-aurora.example" });
  expect(conflito.status).toBe(409);
  expect(bytes("pessoas.json")).toBe(depois);
  expect(cena.aviso).toBe(1);
  expect(await (await le("pessoas")).json()).toEqual({ pessoas: [aceita.corpo.pessoa] });
});

test("B-3 (A-1) apagar pede confirmação dizendo as subtarefas; confirmado, nome e contato somem e o número não volta", async () => {
  await cria();
  await manda("pessoas", { acao: "criar", nome: "Otavio", papel: "Fornecedor" });
  await sub({ pessoa: 1 });
  await sub({ nome: "Medir a prateleira", pessoa: 2 });
  const afetadas = [{ id: 1, historia: 601, nome: "Fotografar a vitrine" }];
  const antes = bytes("pessoas.json");
  const pede = await manda("pessoas", { acao: "apagar", id: 1 });
  expect(pede.status).toBe(409);
  expect(pede.corpo).toMatchObject({ motivo: "confirmar", subtarefas: afetadas });
  expect(bytes("pessoas.json"), "sem confirmar, nada muda").toBe(antes);

  const feito = await manda("pessoas", { acao: "apagar", id: 1, confirmar: true });
  expect(feito).toEqual({ status: 200, corpo: { apagada: 1, subtarefas: afetadas } });
  expect(ondeAparece(NOME)).toEqual([]);
  expect(ondeAparece(CONTATO)).toEqual([]);
  expect(ondeAparece(PAPEL)).toEqual([]);
  expect((await (await le("subtarefas")).json()).subtarefas.map((s: any) => s.pessoa)).toEqual([null, 2]);
  expect((await manda("pessoas", { acao: "criar", nome: "Nina", papel: "Cliente" })).corpo.pessoa.id).toBe(3);
  await manda("pessoas", { acao: "apagar", id: 3, confirmar: true });
  expect((await manda("pessoas", { acao: "criar", nome: "Bia", papel: "Cliente" })).corpo.pessoa.id, "nem o último número é reaproveitado").toBe(4);
  expect((await (await le("subtarefas")).json()).subtarefas[0].pessoa).toBeNull();
});

test("B-4 pessoas: origem ou tipo errado 403, corpo inválido 400, número desconhecido 404; arquivo igual e sem aviso", async () => {
  await cria();
  const antes = bytes("pessoas.json");
  cena.aviso = 0;
  const novo = { acao: "criar", nome: "Nina", papel: "Cliente" };
  expect((await manda("pessoas", novo, { origin: "http://evil.example" })).status).toBe(403);
  expect((await manda("pessoas", novo, { "content-type": "text/plain" })).status).toBe(403);
  const ruins: unknown[] = [
    null,
    [],
    { acao: "outra" },
    { acao: "criar", nome: "Nina" },
    { ...novo, nome: "" },
    { ...novo, nome: " Nina" },
    { ...novo, nome: "n".repeat(71) },
    { ...novo, papel: "p".repeat(71) },
    { ...novo, contato: "" },
    { ...novo, contato: 5 },
    { ...novo, contato: "c".repeat(201) },
    { ...novo, extra: 1 },
    { ...novo, id: 9 },
    { acao: "mudar", id: 1, nome: "Nina", papel: "Cliente" },
    { acao: "apagar", id: "1", confirmar: true },
    { acao: "apagar", id: 1, confirmar: "sim" },
  ];
  for (const c of ruins) expect((await manda("pessoas", c)).status, JSON.stringify(c)).toBe(400);
  for (const c of [{ acao: "apagar", id: 9, confirmar: true }, { acao: "mudar", id: 9, nome: "Nina", papel: "Cliente", contato: null }]) {
    const r = await manda("pessoas", c);
    expect([r.status, r.corpo.motivo], JSON.stringify(c)).toEqual([404, "pessoa-desconhecida"]);
  }
  expect(bytes("pessoas.json")).toBe(antes);
  expect(cena.aviso).toBe(0);
});

test("B-5 arquivo estragado ou pasta sem escrita: 500, nada é sobrescrito e o log diz só o código", async () => {
  await cria();
  const bom = bytes("pessoas.json");
  chmodSync(dir, 0o500);
  expect((await manda("pessoas", { acao: "criar", nome: "Nina", papel: "Cliente" })).status).toBe(500);
  chmodSync(dir, 0o700);
  expect(bytes("pessoas.json")).toBe(bom);

  const estragado = bom.slice(0, -5);
  writeFileSync(arq("pessoas.json"), estragado);
  const respostas = [await (await le("pessoas")).text()];
  expect((await le("pessoas")).status).toBe(500);
  for (const c of [{ acao: "criar", nome: "Nina", papel: "Cliente" }, { acao: "apagar", id: 1, confirmar: true }]) {
    const r = await manda("pessoas", c);
    expect(r.status, c.acao).toBe(500);
    respostas.push(JSON.stringify(r.corpo));
  }
  expect(bytes("pessoas.json")).toBe(estragado);
  expect(saida.length).toBeGreaterThan(0);
  for (const texto of [...saida, ...respostas]) {
    expect(texto).not.toContain(SORTE);
    expect(texto).not.toContain(dir);
  }
});

test("B-6 (A-2) os dados da pessoa não saem: log, outras respostas, outros arquivos e repositório", async () => {
  await cria();
  await sub({ pessoa: 1, pontos: 2, escala: "fib", prazo: "2026-12-30" });
  await le("pessoas");
  await manda("pessoas", { acao: "mudar", id: 1, nome: NOME, papel: PAPEL, contato: CONTATO });
  await manda("pessoas", { acao: "criar", nome: NOME, papel: "" });
  const fora = [await (await le("subtarefas")).text(), JSON.stringify(arvore(db))];
  for (const texto of [...saida, ...fora]) expect(texto).not.toContain(SORTE);
  expect(ondeAparece(SORTE)).toEqual(["pessoas.json"]);
  const doRepo = execFileSync("git", ["ls-files", "-co", "--exclude-standard", "-z"], { cwd: REPO, encoding: "utf8" }).split("\0").filter(Boolean);
  expect(doRepo.length).toBeGreaterThan(100);
  // o kit tem links para pastas: o conteúdo delas já está na lista, arquivo por arquivo
  expect(doRepo.filter((f) => existsSync(join(REPO, f)) && statSync(join(REPO, f)).isFile() && readFileSync(join(REPO, f)).includes(SORTE))).toEqual([]);
});

test("B-7 subtarefa: cria com os padrões, muda, lista por história; o arquivo só cresce e aponta a pessoa por número", async () => {
  await cria();
  const a = await sub();
  expect(a).toEqual({
    status: 200,
    corpo: { subtarefa: { id: 1, historia: 601, nome: "Fotografar a vitrine", prazo: null, pontos: null, escala: null, situacao: "planejada", pessoa: null } },
  });
  const primeira = bytes("subtarefas.jsonl");
  expect(statSync(arq("subtarefas.jsonl")).mode & 0o777).toBe(0o600);
  const nova = { nome: "Fotografar tudo", prazo: "2026-12-30", pontos: 3, escala: "fib", situacao: "andamento", pessoa: 1 };
  const m = await manda("subtarefas", { acao: "mudar", id: 1, ...nova });
  expect(m).toEqual({ status: 200, corpo: { subtarefa: { id: 1, historia: 601, ...nova } } });
  expect(bytes("subtarefas.jsonl").startsWith(primeira)).toBe(true);
  expect(bytes("subtarefas.jsonl").length).toBeGreaterThan(primeira.length);
  const b = await sub({ nome: "Medir a prateleira", situacao: "concluida" });
  expect(b.corpo.subtarefa.id).toBe(2);
  const todas = { subtarefas: [m.corpo.subtarefa, b.corpo.subtarefa] };
  expect(await (await le("subtarefas")).json()).toEqual(todas);
  expect(await (await le("subtarefas", "?historia=601")).json()).toEqual(todas);
  expect((await le("subtarefas", "?historia=601")).headers.get("cache-control")).toBe("no-store");
  expect(await (await le("subtarefas", "?historia=999")).json()).toEqual({ subtarefas: [] });
  expect((await le("subtarefas", "?historia=abc")).status).toBe(400);
  expect(bytes("subtarefas.jsonl")).not.toContain(SORTE);
  // linha estragada é pulada; a próxima gravação começa em linha nova
  writeFileSync(arq("subtarefas.jsonl"), bytes("subtarefas.jsonl") + "{meia");
  expect((await sub({ nome: "Pintar o fundo" })).corpo.subtarefa.id).toBe(3);
  expect((await (await le("subtarefas")).json()).subtarefas).toHaveLength(3);
});

test("B-8 subtarefas: recusas com 403, 400 ou 404, sem gravar nem avisar", async () => {
  await cria();
  await sub();
  const antes = bytes("subtarefas.jsonl");
  cena.aviso = 0;
  const nova = { acao: "criar", historia: 601, nome: "Medir" };
  expect((await manda("subtarefas", nova, { origin: "http://evil.example" })).status).toBe(403);
  const inteira = { acao: "mudar", id: 1, nome: "Medir", prazo: null, pontos: null, escala: null, situacao: "planejada", pessoa: null };
  const { prazo: _, ...semPrazo } = inteira;
  const ruins: unknown[] = [
    null,
    { acao: "apagar", id: 1 },
    { acao: "criar", historia: 601 },
    { acao: "criar", nome: "Medir" },
    { ...nova, historia: "601" },
    { ...nova, nome: "" },
    { ...nova, nome: "n".repeat(121) },
    { ...nova, prazo: "30/12/2026" },
    { ...nova, prazo: "2027-02-30" },
    { ...nova, pontos: 4, escala: "fib" },
    { ...nova, pontos: 3 },
    { ...nova, escala: "fib" },
    { ...nova, situacao: "feita" },
    { ...nova, pessoa: "Marina" },
    { ...nova, extra: 1 },
    { ...inteira, historia: 601 },
    semPrazo,
  ];
  for (const c of ruins) expect((await manda("subtarefas", c)).status, JSON.stringify(c)).toBe(400);
  const sumidos: [object, string][] = [
    [{ ...nova, historia: 999 }, "historia-desconhecida"],
    [{ ...nova, pessoa: 9 }, "pessoa-desconhecida"],
    [{ ...inteira, pessoa: 9 }, "pessoa-desconhecida"],
    [{ ...inteira, id: 9 }, "subtarefa-desconhecida"],
  ];
  for (const [c, motivo] of sumidos) {
    const r = await manda("subtarefas", c);
    expect([r.status, r.corpo.motivo], JSON.stringify(c)).toEqual([404, motivo]);
  }
  expect(bytes("subtarefas.jsonl")).toBe(antes);
  expect(cena.aviso).toBe(0);
});

test("B-9 (A-3) história de 5 pontos com três subtarefas: o épico continua somando 5 e a árvore não muda", async () => {
  const antes = JSON.stringify(arvore(db));
  for (const nome of ["Fotografar", "Medir", "Pintar"]) expect((await sub({ nome, pontos: 3, escala: "fib" })).status).toBe(200);
  expect((await (await le("subtarefas", "?historia=601")).json()).subtarefas).toHaveLength(3);
  const depois = arvore(db);
  expect(oQueFalta(depois.historias, depois.epicos)).toEqual([{ epico: "EP-7", total: 5, falta: 5 }]);
  expect(JSON.stringify(depois)).toBe(antes);
});

// Folha subtarefa-na-hora (B-1, B-2): criar subtarefa lê a resposta guardada (`naHora`); a árvore só é refeita se a história não estiver nela.
// Caso real: a conta nova de `/api/agile` demora mais que ESPERA_MS (a aba travava 8 a 16 s quando a árvore saía aqui).
const AGILE = `${BASE}/api/agile`;
const SUB_601 = { id: 1, historia: 601, nome: "Fotografar a vitrine", prazo: null, pontos: null, escala: null, situacao: "planejada", pessoa: null };

// SNH-1 (B-1): com a conta nova lenta, criar sai na hora com a resposta guardada e não monta a árvore aqui
test("SNH-1 B-1 criar subtarefa com a conta nova lenta sai na hora com a resposta guardada e não monta a árvore", async () => {
  await cria();
  const guardada = JSON.stringify(arvore(db));
  let lenta = false;
  // a conta de `/api/agile` sai na hora até o caso; depois disso nunca termina (passa da espera)
  const calcula = (): Promise<{ status: number; corpo: string }> => (lenta ? new Promise(() => {}) : Promise.resolve({ status: 200, corpo: guardada }));
  cena.naHora = criaProntas(calcula, () => {}, Date.now, true);
  cena.prontas = criaProntas(calcula, () => {});
  await cena.naHora.pede(AGILE);
  await cena.prontas.pede(AGILE);
  // a guardada começou antes do pedido; depois, uma gravação deixa a conta de `prontas` velha
  await new Promise((ok) => setTimeout(ok, 5));
  lenta = true;
  cena.prontas.mudou();
  cena.naHora.mudou();
  cena.arvoreChamadas = 0;
  const comeco = Date.now();
  const r = await sub();
  expect(r).toEqual({ status: 200, corpo: { subtarefa: SUB_601 } });
  expect(cena.arvoreChamadas, "a árvore não é montada na linha desta resposta").toBe(0);
  expect(Date.now() - comeco, "sem esperar a conta nova").toBeLessThan(ESPERA_MS);
});

// SNH-2 (B-2): sem a história na guardada, a árvore é refeita uma vez; com a coluna nula, a história segue recusada sem refazer
test("SNH-2 B-2 sem a história na guardada a árvore é refeita uma vez; com coluna nula segue recusada sem refazer", async () => {
  await cria();
  // os corpos são montados antes da contagem: a árvore só conta o que a rota chamar
  const cheia = arvore(db);
  const historia = cheia.historias.find((h) => h.numero === 601)!;
  const semHistoria = JSON.stringify({ ...cheia, historias: [] });
  const comColunaNula = JSON.stringify({ ...cheia, historias: [{ ...historia, coluna: null }] });
  const pronta = (corpo: string) => ({ status: 200, corpo, em: Date.now(), versao: 0 });

  cena.naHora = { pede: vi.fn(async () => pronta(semHistoria)) };
  cena.arvoreChamadas = 0;
  const nova = await sub();
  expect(nova).toEqual({ status: 200, corpo: { subtarefa: SUB_601 } });
  expect(cena.arvoreChamadas, "história ausente da guardada: árvore refeita uma vez").toBe(1);

  cena.naHora = { pede: vi.fn(async () => pronta(comColunaNula)) };
  cena.arvoreChamadas = 0;
  const avisos = cena.aviso;
  const recusada = await sub({ nome: "Medir a prateleira" });
  expect([recusada.status, recusada.corpo.motivo]).toEqual([404, "historia-desconhecida"]);
  expect(cena.arvoreChamadas, "história presente com coluna nula: não refaz").toBe(0);
  expect(cena.aviso - avisos, "sem gravar nem avisar").toBe(0);
});
