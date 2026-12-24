// Servidor do Vigia: lê o estado (`estado.json`) e grava a chave de ligar (`ligado.json`) numa pasta de teste própria.
// Nunca toca a pasta real: FABRICA_VIGIA_DIR aponta para um temporário novo em cada teste. Dados inventados (Loja Aurora).
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, test } from "vitest";
import { gravaLigado, leVigia, pastaDoVigia } from "../../src/server/vigia";

const SESSENTA_S = 60_000;
let pasta: string;
let agora: Date;
const antes = process.env.FABRICA_VIGIA_DIR;

beforeEach(() => {
  pasta = mkdtempSync(join(tmpdir(), "vigia-servidor-"));
  process.env.FABRICA_VIGIA_DIR = pasta;
  agora = new Date("2026-12-24T20:00:00.000Z");
});
afterEach(() => {
  if (antes === undefined) delete process.env.FABRICA_VIGIA_DIR;
  else process.env.FABRICA_VIGIA_DIR = antes;
  rmSync(pasta, { recursive: true, force: true });
});

const escreve = (nome: string, conteudo: string) => writeFileSync(join(pasta, nome), conteudo);
const batidaEm = (ms: number) => new Date(agora.getTime() + ms).toISOString();
const estado = (extra: Record<string, unknown> = {}) =>
  JSON.stringify({
    estado: "olhando",
    desde: agora.toISOString(),
    batida: agora.toISOString(),
    ultima_acao: "Loja Aurora: teste repetido",
    custo_hoje: 0.031,
    custo_total: 0.2,
    custo_hora: 0.047,
    ...extra,
  });

test("VS-1 (B-1, legado, entrada) sem pasta, ou com ligado.json sem booleano, o Vigia aparece desligado e a leitura não cria nada", () => {
  const sem = join(pasta, "nao-existe");
  expect(leVigia(agora, sem)).toMatchObject({ ligado: false, situacao: "desligado", desde: null });
  expect(existsSync(sem)).toBe(false);
  for (const conteudo of ["{quebrado", JSON.stringify({ ligado: "sim" }), JSON.stringify({})]) {
    escreve("ligado.json", conteudo);
    expect(leVigia(agora, pasta)).toMatchObject({ ligado: false, situacao: "desligado" });
  }
});

test("VS-2 (B-2, B-3) ligado com batida de até 60 s mostra o estado do arquivo; com mais de 60 s vira sem sinal, sem custo por hora", () => {
  escreve("ligado.json", JSON.stringify({ ligado: true, desde: agora.toISOString() }));
  escreve("estado.json", estado({ estado: "agindo" }));
  expect(leVigia(agora, pasta)).toMatchObject({ ligado: true, situacao: "agindo", ultimaAcao: "Loja Aurora: teste repetido", custoHoje: 0.031, custoHora: 0.047 });
  expect(leVigia(new Date(agora.getTime() + SESSENTA_S + 1000), pasta)).toMatchObject({ ligado: true, situacao: "sem sinal", custoHora: null, custoHoje: 0.031 });
});

test("VS-3 (B-3, entrada) estado.json quebrado, com estado fora de olhando/agindo ou sem batida: sem sinal, sem lançar erro", () => {
  escreve("ligado.json", JSON.stringify({ ligado: true, desde: agora.toISOString() }));
  for (const conteudo of ["{quebrado", estado({ estado: "desligado" }), JSON.stringify({ batida: 5 })]) {
    escreve("estado.json", conteudo);
    expect(() => leVigia(agora, pasta)).not.toThrow();
    expect(leVigia(agora, pasta)).toMatchObject({ ligado: true, situacao: "sem sinal", custoHora: null });
  }
  escreve("estado.json", "{quebrado");
  expect(leVigia(agora, pasta).custoHoje).toBeNull();
});

test("VS-4 (B-10, tempo) batida no futuro conta como agora; batida de exatos 60 s ainda vale; 60,001 s já é sem sinal", () => {
  escreve("ligado.json", JSON.stringify({ ligado: true, desde: agora.toISOString() }));
  escreve("estado.json", estado({ batida: batidaEm(30_000) }));
  expect(leVigia(agora, pasta)).toMatchObject({ situacao: "olhando" });
  escreve("estado.json", estado({ batida: batidaEm(-SESSENTA_S) }));
  expect(leVigia(agora, pasta)).toMatchObject({ situacao: "olhando" });
  escreve("estado.json", estado({ batida: batidaEm(-SESSENTA_S - 1) }));
  expect(leVigia(agora, pasta)).toMatchObject({ situacao: "sem sinal" });
});

test("VS-5 (B-4, B-5) gravar desligado grava {ligado, desde} e a leitura mostra desligado; gravar ligado religa", () => {
  gravaLigado(false, agora, pasta);
  expect(JSON.parse(readFileSync(join(pasta, "ligado.json"), "utf8"))).toEqual({ ligado: false, desde: agora.toISOString() });
  expect(leVigia(agora, pasta)).toMatchObject({ ligado: false, situacao: "desligado" });
  const depois = new Date(agora.getTime() + 5000);
  gravaLigado(true, depois, pasta);
  expect(leVigia(depois, pasta)).toMatchObject({ ligado: true, situacao: "sem sinal", desde: depois.toISOString() });
});

test("VS-6 (B-6, colisao) dois cliques seguidos deixam o valor do último, e o arquivo é JSON inteiro a cada passo", () => {
  gravaLigado(false, agora, pasta);
  gravaLigado(true, agora, pasta);
  expect(JSON.parse(readFileSync(join(pasta, "ligado.json"), "utf8")).ligado).toBe(true);
  gravaLigado(false, agora, pasta);
  expect(JSON.parse(readFileSync(join(pasta, "ligado.json"), "utf8")).ligado).toBe(false);
  expect(leVigia(agora, pasta).ligado).toBe(false);
});

test("VS-7 (B-7, escrita atômica) a gravação troca o arquivo inteiro, não deixa temporário e usa modo 0600 (pasta nova, 0700)", () => {
  escreve("ligado.json", "x".repeat(100_000));
  gravaLigado(true, agora, pasta);
  expect(readdirSync(pasta)).toEqual(["ligado.json"]);
  expect(JSON.parse(readFileSync(join(pasta, "ligado.json"), "utf8")).ligado).toBe(true);
  const nova = join(pasta, "nova");
  gravaLigado(false, agora, nova);
  if (process.platform !== "win32") {
    expect(statSync(join(nova, "ligado.json")).mode & 0o777).toBe(0o600);
    expect(statSync(nova).mode & 0o777).toBe(0o700);
  }
});

test("VS-8 (B-9, falha) se a pasta não pode existir, gravar lança o erro e não cria nada", () => {
  const arquivo = join(pasta, "um-arquivo");
  writeFileSync(arquivo, "");
  expect(() => gravaLigado(true, agora, arquivo)).toThrow();
  expect(readFileSync(arquivo, "utf8")).toBe("");
});

test("VS-9 (real) sem FABRICA_VIGIA_DIR a pasta é a de ~/.local/state/fabrica/vigia; resolver o caminho não grava nada", () => {
  expect(pastaDoVigia({})).toBe(join(homedir(), ".local", "state", "fabrica", "vigia"));
  expect(pastaDoVigia({ FABRICA_VIGIA_DIR: pasta })).toBe(pasta);
  expect(readdirSync(pasta)).toEqual([]);
});
