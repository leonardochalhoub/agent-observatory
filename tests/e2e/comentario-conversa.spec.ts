// Comentário na tarefa, na tela (folha de tela da spec 320 v1): a aba Conversa de /tarefas/77 escreve, recarrega e mostra uma vez, em texto puro, e o aviso aparece como o servidor respondeu.
// Textos inventados ("Loja Aurora", "Bot Inventado A"). A história vem do banco semeado e o aviso passa pelo `orca` falso de comentario-orca.ts.
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Page } from "@playwright/test";
import { expect, test } from "./app";
import { resposta as agileResposta } from "./agile-epicos-cena";
import { grupo } from "./imagem";
import { orcaDeTela, semeia } from "./comentario-orca";

test.use({ viewport: { width: 1272, height: 800 } });

const zeros = { input: 0, output: 0, cacheWriteShort: 0, cacheWriteLong: 0, cacheRead: 0, total: 0 };
/** `GET /api/tarefas/77`: a tarefa com um despacho, no formato da tela de arquitetura. */
const tarefa = () => ({
  tarefa: {
    numero: 77, titulo: "Vitrine da Loja Aurora", resumo: "Resumo inventado.", estado: "in_progress", bot: "Bot Inventado A",
    criadaEm: "2026-12-22T12:00:00Z", atualizadaEm: "2026-12-22T15:00:00Z", despachos: [grupo(1, null)], execucoes: [] as number[],
    total: { tokens: zeros, nanoUsd: null, missing: 0, calls: 0, startedAt: null, endedAt: null, durationMs: null, agents: 0 },
  },
  despachos: [grupo(1, null)],
});

async function abre(page: Page, start: any, falha = false) {
  const dir = mkdtempSync(join(tmpdir(), "obs-comentario-e2e-"));
  const orca = orcaDeTela(dir);
  orca.falha(falha);
  const db = join(dir, "obs.db");
  semeia(db, "Pedido inventado da Loja Aurora.");
  const agile = join(dir, "agile");
  mkdirSync(agile);
  const app = await start({
    // a configuração da rodada aponta para o `orca` falso (as leituras dele falham; a semente fica)
    prepare: (fx: string) => {
      const p = join(fx, "observatory.json");
      writeFileSync(p, JSON.stringify({ ...JSON.parse(readFileSync(p, "utf8")), orca_bin: orca.bin, avisar_bot: true }));
    },
    env: { OBS_DB: db, OBS_AGILE: agile },
  });
  await page.route("**/api/tarefas/77", (r) => r.fulfill({ json: tarefa() }));
  await page.route("**/api/tarefas/77/spec*", (r) => r.fulfill({ json: { tipo: "nenhuma" } }));
  await page.route(/\/api\/agile(\?.*)?$/, (r) => r.fulfill({ json: { ...agileResposta(), ordem: { versao: 0, lista: [] } } }));
  await page.goto(app.url("/tarefas/77?aba=conversa"));
  return { app, orca };
}

const campo = (page: Page) => page.getByRole("textbox", { name: "Seu comentário" });
const caixa = (page: Page) => page.getByRole("checkbox", { name: "Avisar o bot" });
const falas = (page: Page) => page.locator(".conversa-fio > li");

test("A-1: escreve sem avisar, recarrega e vê o comentário uma vez, depois do do bot, em texto puro; nenhum aviso sai", async ({ page, start }) => {
  const { orca } = await abre(page, start);
  // a semente do banco aparece na aba: o comentário do bot, a primeira fala
  await expect(falas(page).first()).toContainText("Pedido inventado da Loja Aurora.");
  await caixa(page).uncheck();
  await campo(page).fill("Loja Aurora: <b>negrito</b> e 'aspas'.");
  await page.getByRole("button", { name: "Comentar" }).click();
  await expect(page.getByText("Guardado.", { exact: true })).toBeVisible();
  await page.reload();
  const meu = falas(page).filter({ hasText: "Loja Aurora: <b>negrito</b> e 'aspas'." });
  await expect(meu, "uma vez").toHaveCount(1);
  await expect(meu.locator("b").filter({ hasText: "negrito" }), "sem HTML interpretado").toHaveCount(0);
  await expect(falas(page).first(), "mais recentes primeiro: o meu vem antes do comentário do bot").toContainText("Loja Aurora: <b>negrito</b>");
  await expect(page.getByTestId("tarefa-trilho").getByRole("tab", { name: /^Conversa/ })).toHaveAccessibleName("Conversa, 2 comentários");
  expect(orca.pedidos(), "sem aviso, nada enviado ao bot").toHaveLength(0);
});

test("A-1 (padrão): a caixa 'Avisar o bot' vem marcada; enviar com ela avisa uma vez e diz 'Guardado e avisado ao bot.'", async ({ page, start }) => {
  const { orca } = await abre(page, start);
  await expect(caixa(page)).toBeChecked();
  await campo(page).fill("Loja Aurora: revisar o pedido 12.");
  await page.getByRole("button", { name: "Comentar" }).click();
  await expect(page.getByText("Guardado e avisado ao bot.", { exact: true })).toBeVisible();
  const pedidos = orca.pedidos();
  expect(pedidos, "uma chamada").toHaveLength(1);
  expect(pedidos[0]!.argv).toEqual(["orchestration", "send", "--to", "bot:bot-inv-a", "--item", "77", "--type", "handoff", "--subject", "Comentário do dono no item 77", "--body-file", "-"]);
  expect(pedidos[0]!.corpo).toContain("Loja Aurora: revisar o pedido 12.");
});

test("A-5 (tela): com o Orca falhando, o comentário fica, a tela diz 'não avisado' com o motivo, e nada é tentado de novo", async ({ page, start }) => {
  const { orca } = await abre(page, start, true);
  await campo(page).fill("Loja Aurora: o aviso vai falhar.");
  await page.getByRole("button", { name: "Comentar" }).click();
  await expect(page.getByText("Guardado, não avisado: o Orca não aceitou o aviso.", { exact: true })).toBeVisible();
  expect(orca.pedidos(), "uma tentativa só").toHaveLength(1);
  await page.reload();
  await expect(falas(page).filter({ hasText: "Loja Aurora: o aviso vai falhar." })).toHaveCount(1);
});

test("B-2/B-3 (tela): texto maior que 2.000 letras não se perde: a frase de recusa aparece e o campo guarda o texto", async ({ page, start }) => {
  const { orca } = await abre(page, start);
  const grande = "Loja Aurora ".repeat(200).slice(0, 2001);
  await caixa(page).uncheck();
  await campo(page).fill(grande);
  await page.getByRole("button", { name: "Comentar" }).click();
  await expect(page.getByText("Não guardado: o texto vai de 1 a 2.000 letras.", { exact: true })).toBeVisible();
  await expect(campo(page)).toHaveValue(grande);
  expect(orca.pedidos()).toHaveLength(0);
});

test("CD-P0: a resposta de um comentário preserva a edição posterior", async ({ page, start }) => {
  await abre(page, start);
  let libera!: () => void;
  const resposta = new Promise<void>((resolve) => { libera = resolve; });
  await page.route("**/api/tarefas/77/comentarios", async (route) => {
    if (route.request().method() !== "POST") return route.fallback();
    await resposta;
    await route.fulfill({ json: { versao: 1, avisado: false, motivo: null } });
  });
  const enviado = "Comentário inicial fictício.";
  const rascunho = "Nova edição feita durante o envio.";
  await caixa(page).uncheck();
  await campo(page).fill(enviado);
  const pedido = page.waitForRequest((req) => req.method() === "POST" && req.url().endsWith("/77/comentarios"));
  await page.getByRole("button", { name: "Comentar" }).click();
  expect((await pedido).postDataJSON()).toEqual({ texto: enviado, avisar: false });
  try {
    await campo(page).fill(rascunho);
  } finally {
    libera();
  }
  await expect(page.getByText("Guardado.", { exact: true })).toBeVisible();
  await expect(campo(page)).toHaveValue(rascunho);
});
