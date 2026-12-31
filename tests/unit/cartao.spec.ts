// Um comando valida antes de mover cartão ou criar trabalho (T-20261231-cartao-comando).
// Cada caso roda `scripts/cartao.ts` como processo, com um `orca` falso no PATH e as pastas de painel, de factories e de casa
// temporárias. O orca real não roda: o falso anota cada chamada e responde pelo cenário das variáveis ORCA_FALSO_*.
import { spawnSync } from "node:child_process";
import { accessSync, constants, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { delimiter, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, expect, test, vi } from "vitest";

vi.setConfig({ testTimeout: 60_000 });

const REPO = fileURLToPath(new URL("../../", import.meta.url));
const SCRIPT = join(REPO, "scripts", "cartao.ts");
const TSX = join(REPO, "node_modules", ".bin", "tsx");

// O orca falso: anota a chamada (um campo por TAB, uma chamada por linha) e responde conforme o subcomando.
const ORCA_FALSO = String.raw`#!/bin/sh
for a in "$@"; do printf '%s\t' "$a"; done >> "$ORCA_FALSO_LOG"
printf '\n' >> "$ORCA_FALSO_LOG"
case "$3" in
  show) resposta="$ORCA_FALSO_SHOW"; codigo="$ORCA_FALSO_SHOW_SAIDA" ;;
  add) resposta="$ORCA_FALSO_ADD"; codigo="$ORCA_FALSO_ESCRITA_SAIDA" ;;
  *) resposta="$ORCA_FALSO_ESCRITA"; codigo="$ORCA_FALSO_ESCRITA_SAIDA" ;;
esac
printf '%s\n' "$resposta"
printf 'falha em %s\n' "$HOME" >&2
exit "$codigo"
`;

const FABRICAS = ["- id: loja-aurora", "  nome: Loja Aurora", "  repos:", "    - loja-aurora-repo", "- id: horta-sol", "  nome: Horta do Sol", "  repos:", "    - horta-sol-repo", ""].join("\n");

/** Resposta de `show`: a história 42 com a situação e a versão dadas. */
const mostra = (situacao: string, versao = 3): string => JSON.stringify({ ok: true, result: { item: { number: 42, status: situacao, version: versao } } });
/** Resposta de `add` com o número criado. */
const criada = (numero: number): string => JSON.stringify({ ok: true, result: { item: { number: numero, status: "planned", version: 1 } } });
/** Recusa do orca (`ok: false`), como a de uma história que não existe. */
const NAO_ACHOU = JSON.stringify({ ok: false, error: { code: "not_found" } });
/** O padrão do orca falso: a história 42 planejada na versão 3, e as escritas dando certo. */
const PADRAO: Record<string, string> = {
  ORCA_FALSO_SHOW: mostra("planned"),
  ORCA_FALSO_SHOW_SAIDA: "0",
  ORCA_FALSO_ADD: criada(77),
  ORCA_FALSO_ESCRITA: JSON.stringify({ ok: true, result: {} }),
  ORCA_FALSO_ESCRITA_SAIDA: "0",
};

interface Ambiente {
  casa: string;
  agile: string;
  bin: string;
  log: string;
  factories: string;
  vazia: string;
}

const temps: string[] = [];
afterAll(() => {
  for (const d of temps.splice(0)) rmSync(d, { recursive: true, force: true });
});

/** Uma casa nova por caso: painel e registro vazios, duas factories declaradas, nenhuma pasta de factories e o orca falso. */
function ambiente(): Ambiente {
  const casa = mkdtempSync(join(tmpdir(), "cartao-"));
  temps.push(casa);
  const amb: Ambiente = { casa, agile: join(casa, "agile"), bin: join(casa, "bin"), log: join(casa, "orca.log"), factories: join(casa, "factories.yaml"), vazia: join(casa, "vazia") };
  mkdirSync(amb.agile);
  mkdirSync(amb.bin);
  mkdirSync(amb.vazia);
  writeFileSync(amb.factories, FABRICAS);
  writeFileSync(join(amb.bin, "orca"), ORCA_FALSO, { mode: 0o755 });
  // sem o bit de execução, o PATH pularia o falso e acharia o orca real: falha aqui, antes de qualquer caso
  accessSync(join(amb.bin, "orca"), constants.X_OK);
  return amb;
}

/** Roda o comando como o painel roda (tsx, na pasta do repo), com o orca falso no PATH e as pastas do caso. `orca` troca as respostas padrão. */
function cartao(amb: Ambiente, args: string[], orca: Record<string, string> = {}) {
  const r = spawnSync(TSX, [SCRIPT, ...args], {
    cwd: REPO,
    encoding: "utf8",
    timeout: 60_000,
    env: {
      ...process.env,
      HOME: amb.casa,
      PATH: [amb.bin, dirname(process.execPath), "/usr/bin", "/bin"].join(delimiter),
      OBS_AGILE: amb.agile,
      OBS_FACTORIES: amb.factories,
      OBS_FACTORY_ROOTS: amb.vazia,
      ORCA_FALSO_LOG: amb.log,
      ...PADRAO,
      ...orca,
    },
  });
  return { codigo: r.status, saida: r.stdout, erro: r.stderr };
}

/** As linhas JSON de um arquivo da pasta do painel; sem o arquivo, nenhuma. */
const linhas = (arquivo: string): any[] => (existsSync(arquivo) ? readFileSync(arquivo, "utf8").split("\n").filter((l) => l.trim() !== "").map((l) => JSON.parse(l)) : []);
const painel = (amb: Ambiente): any[] => linhas(join(amb.agile, "painel.jsonl"));
const subtarefas = (amb: Ambiente): any[] => linhas(join(amb.agile, "subtarefas.jsonl"));
/** Cada chamada que chegou ao orca falso, com os argumentos na ordem. */
const chamadas = (amb: Ambiente): string[][] =>
  existsSync(amb.log) ? readFileSync(amb.log, "utf8").split("\n").filter((l) => l !== "").map((l) => l.split("\t").slice(0, -1)) : [];
/** Só as chamadas que escrevem no orca. */
const escritas = (amb: Ambiente): string[][] => chamadas(amb).filter((c) => ["add", "set", "done", "cancel"].includes(c[2]));

const EPICO = ["epico", "--factory", "loja-aurora", "--nome", "Vitrine", "--objetivo", "Mostrar a vitrine", "--cor", "ocre"];

test("B-1: épico novo grava com quem agente e imprime a chave EP-1", () => {
  const amb = ambiente();
  const r = cartao(amb, EPICO);
  expect(r.codigo, r.erro).toBe(0);
  expect(r.saida).toBe("EP-1\n");
  expect(painel(amb)).toEqual([expect.objectContaining({ tipo: "epico", chave: "EP-1", factory: "loja-aurora", nome: "Vitrine", objetivo: "Mostrar a vitrine", cor: "ocre", quem: "agente" })]);
});

test("B-1: com --historia, a troca de épico da história vai ao painel junto, com antes vazio", () => {
  const amb = ambiente();
  const r = cartao(amb, [...EPICO, "--historia", "42"]);
  expect(r.codigo, r.erro).toBe(0);
  expect(painel(amb).map((l) => l.tipo)).toEqual(["epico", "epico-da-tarefa"]);
  expect(painel(amb)[1]).toMatchObject({ tarefa: 42, valor: "EP-1", antes: null, depois: "EP-1", quem: "agente" });
});

const CASOS_EPICO_INVALIDO: [string, string[]][] = [
  ["factory não declarada", ["epico", "--factory", "nao-existe", "--nome", "Vitrine", "--objetivo", "x", "--cor", "ocre"]],
  ["nome vazio", ["epico", "--factory", "loja-aurora", "--nome", "", "--objetivo", "x", "--cor", "ocre"]],
  ["nome com espaço nas pontas", ["epico", "--factory", "loja-aurora", "--nome", " Vitrine", "--objetivo", "x", "--cor", "ocre"]],
  ["objetivo com mais de 300 letras", ["epico", "--factory", "loja-aurora", "--nome", "Vitrine", "--objetivo", "x".repeat(301), "--cor", "ocre"]],
  ["cor fora da lista", ["epico", "--factory", "loja-aurora", "--nome", "Vitrine", "--objetivo", "x", "--cor", "azul"]],
  ["--historia que não é número", ["epico", "--factory", "loja-aurora", "--nome", "Vitrine", "--objetivo", "x", "--cor", "ocre", "--historia", "0"]],
];
test.each(CASOS_EPICO_INVALIDO)("B-1: recusa e não grava quando %s", (_caso, args) => {
  const amb = ambiente();
  const r = cartao(amb, args);
  expect(r.codigo).toBe(2);
  expect(painel(amb)).toEqual([]);
});

test("colisão: nome repetido na mesma factory sai 2, sem contar acento nem maiúscula; outra factory aceita o mesmo nome", () => {
  const amb = ambiente();
  expect(cartao(amb, EPICO).codigo).toBe(0);
  const repetido = cartao(amb, ["epico", "--factory", "loja-aurora", "--nome", "VÍTRINE", "--objetivo", "x", "--cor", "ocre"]);
  expect(repetido.codigo).toBe(2);
  const outra = cartao(amb, ["epico", "--factory", "horta-sol", "--nome", "Vitrine", "--objetivo", "x", "--cor", "ocre"]);
  expect(outra.codigo, outra.erro).toBe(0);
  expect(outra.saida).toBe("EP-2\n");
  expect(painel(amb).filter((l) => l.tipo === "epico")).toHaveLength(2);
});

test("legado: painel.jsonl gravado antes, sem o campo quem, continua lido: o nome repetido sai 2 e a chave segue", () => {
  const amb = ambiente();
  const antigo = { v: 1, id: "11111111-1111-4111-8111-111111111111", em: "2026-12-01T10:00:00.000Z", tipo: "epico", chave: "EP-1", factory: "loja-aurora", nome: "Vitrine", objetivo: "Mostrar a vitrine", cor: "ocre" };
  writeFileSync(join(amb.agile, "painel.jsonl"), `${JSON.stringify(antigo)}\n`);
  expect(cartao(amb, ["epico", "--factory", "loja-aurora", "--nome", "vitrine", "--objetivo", "x", "--cor", "ocre"]).codigo).toBe(2);
  const novo = cartao(amb, ["epico", "--factory", "loja-aurora", "--nome", "Balcão", "--objetivo", "x", "--cor", "ocre"]);
  expect(novo.codigo, novo.erro).toBe(0);
  expect(novo.saida).toBe("EP-2\n");
});

test("B-2: história nova vai ao orca com title, done-means, status planned, description e json; liga ao épico e imprime o número", () => {
  const amb = ambiente();
  expect(cartao(amb, EPICO).codigo).toBe(0);
  const r = cartao(amb, ["historia", "--titulo", "Trocar a vitrine", "--pronto-quando", "Vitrine no ar", "--epico", "EP-1", "--descricao", "Texto livre"]);
  expect(r.codigo, r.erro).toBe(0);
  expect(r.saida).toBe("77\n");
  expect(chamadas(amb)).toEqual([["bot", "item", "add", "--title", "Trocar a vitrine", "--done-means", "Vitrine no ar", "--status", "planned", "--description", "Texto livre", "--json"]]);
  expect(painel(amb).at(-1)).toMatchObject({ tipo: "epico-da-tarefa", tarefa: 77, valor: "EP-1", antes: null, depois: "EP-1", quem: "agente" });
});

test("B-2: épico que não existe sai 2 e o orca não é chamado", () => {
  const amb = ambiente();
  const r = cartao(amb, ["historia", "--titulo", "Trocar a vitrine", "--pronto-quando", "Vitrine no ar", "--epico", "EP-9"]);
  expect(r.codigo).toBe(2);
  expect(chamadas(amb)).toEqual([]);
});

test("falha: se o orca não confirma a criação, nenhuma história fica ligada ao épico, e o erro não traz caminho", () => {
  const amb = ambiente();
  expect(cartao(amb, EPICO).codigo).toBe(0);
  const r = cartao(amb, ["historia", "--titulo", "Trocar a vitrine", "--pronto-quando", "Vitrine no ar", "--epico", "EP-1"], { ORCA_FALSO_ESCRITA_SAIDA: "1" });
  expect(r.codigo).toBe(1);
  expect(painel(amb).filter((l) => l.tipo === "epico-da-tarefa")).toEqual([]);
  expect(r.erro).not.toContain(amb.casa);
});

test("B-3: história aberta: lê com show, grava a subtarefa com prazo, pontos e escala e imprime o id", () => {
  const amb = ambiente();
  const r = cartao(amb, ["tarefa", "--historia", "42", "--nome", "Vitrine da semana", "--prazo", "2027-01-15", "--pontos", "2", "--escala", "fib"]);
  expect(r.codigo, r.erro).toBe(0);
  expect(r.saida).toBe("1\n");
  expect(chamadas(amb)).toEqual([["bot", "item", "show", "42", "--json"]]);
  expect(subtarefas(amb)).toEqual([{ id: 1, historia: 42, nome: "Vitrine da semana", prazo: "2027-01-15", pontos: 2, escala: "fib", situacao: "planejada", pessoa: null }]);
});

const CASOS_TAREFA_RECUSADA: [string, Record<string, string>][] = [
  ["história fechada", { ORCA_FALSO_SHOW: mostra("done") }],
  ["história que o orca não acha", { ORCA_FALSO_SHOW: NAO_ACHOU, ORCA_FALSO_SHOW_SAIDA: "1" }],
];
test.each(CASOS_TAREFA_RECUSADA)("B-3: recusa e não grava quando a %s", (_caso, orca) => {
  const amb = ambiente();
  const r = cartao(amb, ["tarefa", "--historia", "42", "--nome", "Vitrine da semana"], orca);
  expect(r.codigo).toBe(2);
  expect(subtarefas(amb)).toEqual([]);
});

const CASOS_TAREFA_INVALIDA: [string, string[]][] = [
  ["pontos sem escala", ["--pontos", "2"]],
  ["escala que não existe", ["--pontos", "2", "--escala", "xyz"]],
  ["prazo que não é data", ["--prazo", "15/01/2027"]],
];
test.each(CASOS_TAREFA_INVALIDA)("B-3: recusa e não grava quando %s", (_caso, extra) => {
  const amb = ambiente();
  const r = cartao(amb, ["tarefa", "--historia", "42", "--nome", "Vitrine da semana", ...extra]);
  expect(r.codigo).toBe(2);
  expect(subtarefas(amb)).toEqual([]);
});

const CASOS_MOVER: [string, string[], string, string[]][] = [
  ["done com --note", ["mover", "42", "done", "--note", "Entregue"], mostra("in_progress"), ["bot", "item", "done", "42", "--expected-version", "3", "--note", "Entregue"]],
  ["in-progress vira set com in_progress", ["mover", "42", "in-progress"], mostra("planned"), ["bot", "item", "set", "42", "--status", "in_progress", "--expected-version", "3"]],
  ["waiting com --note", ["mover", "42", "waiting", "--note", "Falta o logo"], mostra("in_progress"), ["bot", "item", "set", "42", "--status", "waiting", "--expected-version", "3", "--note", "Falta o logo"]],
  ["canceled com --reason", ["mover", "42", "canceled", "--reason", "Saiu do escopo"], mostra("planned"), ["bot", "item", "cancel", "42", "--expected-version", "3", "--reason", "Saiu do escopo"]],
];
test.each(CASOS_MOVER)("B-4: %s lê a versão com show e manda a mudança com ela", (_caso, args, show, esperada) => {
  const amb = ambiente();
  const r = cartao(amb, args, { ORCA_FALSO_SHOW: show });
  expect(r.codigo, r.erro).toBe(0);
  expect(chamadas(amb)).toEqual([["bot", "item", "show", "42", "--json"], esperada]);
});

const CASOS_MOVER_RECUSADOS: [string, string[], string][] = [
  ["situação desconhecida", ["mover", "42", "pronto"], mostra("planned")],
  ["waiting sem --note", ["mover", "42", "waiting"], mostra("planned")],
  ["canceled sem --reason", ["mover", "42", "canceled"], mostra("planned")],
  ["done sem --note", ["mover", "42", "done"], mostra("in_progress")],
  ["a mesma situação", ["mover", "42", "planned"], mostra("planned")],
  ["done indo para waiting", ["mover", "42", "waiting", "--note", "x"], mostra("done")],
  ["canceled indo para done", ["mover", "42", "done", "--note", "x"], mostra("canceled")],
];
test.each(CASOS_MOVER_RECUSADOS)("B-5: recusa e não escreve no orca quando %s", (_caso, args, show) => {
  const amb = ambiente();
  const r = cartao(amb, args, { ORCA_FALSO_SHOW: show });
  expect(r.codigo).toBe(2);
  expect(escritas(amb)).toEqual([]);
});

test("colisão de versão: o orca recusa a mudança com a versão antiga; o script sai 1 e diz que o orca recusou", () => {
  const amb = ambiente();
  const r = cartao(amb, ["mover", "42", "done", "--note", "Entregue"], {
    ORCA_FALSO_SHOW: mostra("in_progress", 3),
    ORCA_FALSO_ESCRITA: JSON.stringify({ ok: false, error: { code: "version_conflict" } }),
    ORCA_FALSO_ESCRITA_SAIDA: "1",
  });
  expect(r.codigo).toBe(1);
  expect(r.erro).toContain("recusou");
  expect(chamadas(amb)[1]).toEqual(["bot", "item", "done", "42", "--expected-version", "3", "--note", "Entregue"]);
});

test("falha: orca que sai 1 faz o script sair 1, e o erro não traz caminho de usuário", () => {
  const amb = ambiente();
  const r = cartao(amb, ["mover", "42", "done", "--note", "Entregue"], { ORCA_FALSO_ESCRITA_SAIDA: "1" });
  expect(r.codigo).toBe(1);
  expect(r.erro).toContain("falhou");
  expect(r.erro).not.toContain(amb.casa);
  expect(r.erro).not.toContain(homedir());
});

const CASOS_ENTRADA: [string, string[]][] = [
  ["sem comando", []],
  ["comando que não existe", ["apaga"]],
  ["epico sem --cor", ["epico", "--factory", "loja-aurora", "--nome", "Vitrine", "--objetivo", "x"]],
  ["mover com argumento a mais", ["mover", "42", "planned", "extra"]],
  ["opção que não existe", ["historia", "--titulo", "t", "--pronto-quando", "p", "--epico", "EP-1", "--zzz", "1"]],
];
test.each(CASOS_ENTRADA)("entrada: %s sai 2, sem chamar o orca nem gravar", (_caso, args) => {
  const amb = ambiente();
  const r = cartao(amb, args);
  expect(r.codigo).toBe(2);
  expect(chamadas(amb)).toEqual([]);
  expect(painel(amb)).toEqual([]);
});
