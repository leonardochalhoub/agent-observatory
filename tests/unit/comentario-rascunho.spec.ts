// Rascunho do supervisor (spec 320 v1, parte 2): as regras do rascunho (R-10, R-13), o comando `npm run rascunho` (A-7), a redação (B-3)
// e a história com o rascunho aguardando, que não entra como fala (B-4, R-11). Tarefa 77 e textos inventados ("Loja Aurora").
// O comando roda como o supervisor roda (tsx, na pasta do repo) com OBS_AGILE numa pasta temporária. Nenhum bot é acordado.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { historia } from "../../src/server/agile/conversas";
import { cenaDoComentario } from "./comentario-orca-falso";
import { REPO, tmp } from "./helpers";

type Cena = Awaited<ReturnType<typeof cenaDoComentario>>;
let cena: Cena;

/** A lib pura do rascunho; sem o módulo, cada teste que a usa falha no seu próprio lugar. */
async function lib(): Promise<any> {
  const mod: any = await import("../../src/lib/rascunho").catch(() => ({}));
  expect(typeof mod.validaRascunho, "src/lib/rascunho.ts exporta validaRascunho").toBe("function");
  return mod;
}

beforeEach(async () => {
  cena = await cenaDoComentario();
});
afterEach(() => vi.unstubAllEnvs());

const LINK = "[Ver o pedido](https://loja-aurora.invalid/pedido/12)";
/** Um texto de exatamente `n` letras que começa com o link (conta por ponto de código, como o painel). */
const comLetras = (n: number) => {
  const inicio = `${LINK} `;
  return inicio + "a".repeat(n - [...inicio].length);
};

/** Roda `npm run rascunho` com o texto num arquivo: `{codigo, erro}`. Só o painel da cena recebe a linha. */
function comando(texto: string, numero = "77") {
  // sem o arquivo do comando, a recusa de um caso seria só falta do arquivo: o teste precisa do comando de verdade
  expect(existsSync(join(REPO, "scripts/rascunho.ts")), "scripts/rascunho.ts existe").toBe(true);
  const arq = join(tmp(), "rascunho.md");
  writeFileSync(arq, texto);
  try {
    execFileSync("npx", ["tsx", "scripts/rascunho.ts", numero, arq], {
      cwd: REPO,
      env: { ...process.env, OBS_AGILE: cena.agile },
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    });
    return { codigo: 0, erro: "" };
  } catch (e) {
    const falha = e as { status?: number; stderr?: string };
    return { codigo: falha.status ?? -1, erro: String(falha.stderr ?? "") };
  }
}

const linhas = () => (existsSync(cena.painel) ? readFileSync(cena.painel, "utf8").trimEnd().split("\n").filter(Boolean).map((l) => JSON.parse(l)) : []);
const rascunhos = () => linhas().filter((l) => l.tipo === "rascunho");

test("R-10 (B-1, A-7): o comando guarda um rascunho de até 600 letras com link com nome, como linha 'rascunho' de quem é supervisor", () => {
  const texto = comLetras(600);
  const r = comando(texto);
  expect(r.codigo, r.erro).toBe(0);
  expect(rascunhos()).toHaveLength(1);
  expect(rascunhos()[0]).toMatchObject({ v: 1, tipo: "rascunho", quem: "supervisor", tarefa: 77, texto });
});

test("R-10 (B-1, A-7): o comando recusa com o motivo e sem gravar: 601 letras, sem link com nome, vazio, link que não é permitido", () => {
  const casos: [string, string][] = [
    ["longo", comLetras(601)],
    ["sem-link", "Loja Aurora: pedido 12 pronto, sem link nenhum."],
    ["sem-link", "Loja Aurora: https://loja-aurora.invalid/pedido/12 solto, sem nome."],
    ["vazio", "   \n  "],
    ["link-nao-permitido", "Loja Aurora: [Abrir](javascript:alert(1)) e o resto."],
    ["link-nao-permitido", `Loja Aurora: ${LINK} e [Abrir](//loja-aurora.invalid/x)`],
  ];
  for (const [motivo, texto] of casos) {
    const r = comando(texto);
    expect(r.codigo, motivo).toBe(1);
    expect(r.erro, motivo).toContain(`recusado: ${motivo}`);
    expect(r.erro, "a recusa não repete o texto").not.toContain("Loja Aurora");
  }
  expect(rascunhos(), "nada gravado").toHaveLength(0);
});

test("R-10 (B-1): sem o número da tarefa ou sem o arquivo, o comando não grava", () => {
  expect(comando(comLetras(120), "abc").codigo).not.toBe(0);
  expect(comando(comLetras(120), "0").codigo).not.toBe(0);
  expect(rascunhos()).toHaveLength(0);
});

test("R-10 (B-1): as regras da tela e do comando são as mesmas (lib pura)", async () => {
  const { validaRascunho } = await lib();
  expect(validaRascunho(comLetras(600)).ok).toBe(true);
  expect(validaRascunho(comLetras(601))).toEqual({ ok: false, motivo: "longo" });
  expect(validaRascunho("sem link")).toEqual({ ok: false, motivo: "sem-link" });
  expect(validaRascunho("[ ](https://loja-aurora.invalid/x)")).toEqual({ ok: false, motivo: "link-nao-permitido" });
  expect(validaRascunho("").ok).toBe(false);
});

test("R-13 (B-2): link só pode ser http, https ou caminho do próprio painel; o resto não passa", async () => {
  const { enderecoPermitido } = await lib();
  expect(enderecoPermitido("https://loja-aurora.invalid/a")).toBe(true);
  expect(enderecoPermitido("http://loja-aurora.invalid/a")).toBe(true);
  expect(enderecoPermitido("/tarefas/77")).toBe(true);
  for (const ruim of ["javascript:alert(1)", "data:text/html,x", "//loja-aurora.invalid/x", "/\\loja-aurora.invalid", "ftp://loja-aurora.invalid", "https://"]) {
    expect(enderecoPermitido(ruim), ruim).toBe(false);
  }
});

test("R-13 (B-2): na tela, só link permitido vira link; o link inválido sai como texto", async () => {
  const { linhasDoRascunho } = await lib();
  const [linha] = linhasDoRascunho("Loja Aurora: [Tarefa](/tarefas/77) e [Abrir](javascript:alert(1)).");
  const links = linha!.filter((p: { tipo: string }) => p.tipo === "link");
  expect(links).toEqual([{ tipo: "link", texto: "Tarefa", href: "/tarefas/77" }]);
  const texto = linha!.map((p: { texto: string }) => p.texto).join("");
  expect(texto, "o texto do link inválido continua visível").toContain("[Abrir](javascript:alert(1))");
});

test("B-3: a chave inventada no rascunho sai redigida no arquivo, e o texto não vai em argumento", () => {
  const r = comando(`Loja Aurora, chave sk-ant-sintetico0000000000 no texto. ${LINK}`);
  expect(r.codigo, r.erro).toBe(0);
  expect(rascunhos()[0]!.texto).toContain("[REDIGIDO:anthropic]");
  expect(readFileSync(cena.painel, "utf8")).not.toContain("sk-ant-sintetico");
});

test("B-4 (R-11): rascunho sem decisão aparece em rascunhos como 'aguardando' e não entra na história como fala", async () => {
  const texto = `Loja Aurora: pedido 12 pronto. ${LINK}`;
  writeFileSync(cena.painel, JSON.stringify({ v: 1, id: "11111111-1111-4111-8111-111111111111", em: "2026-12-26T10:00:00.000Z", quem: "supervisor", tipo: "rascunho", tarefa: 77, texto }) + "\n");
  const h = historia(cena.db, 77)!;
  expect(h.rascunhos).toEqual([{ id: "11111111-1111-4111-8111-111111111111", em: "2026-12-26T10:00:00.000Z", texto, estado: "aguardando" }]);
  expect(h.conversa.acontecimentos.filter((a) => a.autor.tipo === "supervisor"), "sem o seu ok, nada da história").toHaveLength(0);
});
