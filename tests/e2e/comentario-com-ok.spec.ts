// Rascunho do supervisor na tela (spec 320 v1, parte 2, A-8): a aba Conversa de /tarefas/77 mostra "Aguardando seu ok", publica ou não publica,
// e confere o aviso de cada caso. Textos inventados ("Loja Aurora", "Bot Inventado A"). Os rascunhos entram como linhas do painel na pasta de OBS_AGILE;
// o aviso passa pelo `orca` falso de comentario-orca.ts, que só anota (nenhum bot é acordado).
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Page } from "@playwright/test";
import { expect, test } from "./app";
import { resposta as agileResposta } from "./agile-epicos-cena";
import { grupo } from "./imagem";
import { orcaDeTela, semeia } from "./comentario-orca";

test.use({ viewport: { width: 1272, height: 800 } });

const PEDIDO_ID = "11111111-1111-4111-8111-111111111111";
const OUTRO_ID = "22222222-2222-4222-8222-222222222222";
const TEXTO_DO_PEDIDO = "Loja Aurora: pedido 12 pronto para revisão. [Ver o pedido](https://loja-aurora.invalid/pedido/12)";
const TEXTO_DO_OUTRO = "Loja Aurora: segunda opção, ainda sem decisão. [Abrir](javascript:alert(1))";
const ARGV_DO_PUBLICAR = ["orchestration", "send", "--to", "bot:bot-inv-a", "--item", "77", "--type", "handoff", "--subject", "Rascunho publicado no item 77", "--body-file", "-"];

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

/** Uma linha do painel no formato que o painel grava (rascunho do supervisor). */
const rascunho = (id: string, texto: string) =>
  `${JSON.stringify({ v: 1, id, em: "2026-12-26T10:00:00.000Z", quem: "supervisor", tipo: "rascunho", tarefa: 77, texto })}\n`;

async function abre(page: Page, start: any, falha = false) {
  const dir = mkdtempSync(join(tmpdir(), "obs-com-ok-e2e-"));
  const orca = orcaDeTela(dir);
  orca.falha(falha);
  const db = join(dir, "obs.db");
  semeia(db, "Pedido inventado da Loja Aurora.");
  const agile = join(dir, "agile");
  mkdirSync(agile);
  writeFileSync(join(agile, "painel.jsonl"), rascunho(PEDIDO_ID, TEXTO_DO_PEDIDO) + rascunho(OUTRO_ID, TEXTO_DO_OUTRO));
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

const falas = (page: Page) => page.locator(".conversa-fio > li");
/** O item do rascunho cujo texto contém `trecho` (a caixa do rascunho na aba). */
const itemDo = (page: Page, trecho: string) => page.locator(".rascunhos .rascunho-item").filter({ hasText: trecho });
const aguardando = (page: Page) => page.getByText("Aguardando seu ok", { exact: true });

test("A-8 (B-4, B-5, B-8): sem o seu ok não aparece como publicado; Publicar põe a fala do supervisor uma vez, com o link em outra aba, e avisa o bot", async ({ page, start }) => {
  const { orca } = await abre(page, start);
  await expect(aguardando(page), "os dois rascunhos esperam o seu ok").toHaveCount(2);
  await expect(falas(page).filter({ hasText: "pedido 12 pronto" }), "antes do ok, não é fala").toHaveCount(0);

  const publicar = itemDo(page, "pedido 12 pronto").getByRole("button", { name: "Publicar", exact: true });
  // dois cliques seguidos: um envio só
  await publicar.dblclick();
  await expect(page.getByText("Publicado e avisado ao bot.", { exact: true })).toBeVisible();

  const minha = falas(page).filter({ hasText: "pedido 12 pronto" });
  await expect(minha, "uma vez").toHaveCount(1);
  await expect(minha.locator(".conversa-quem b"), "o nome já vem em negrito, sem outro b").toHaveText("Supervisor");
  const link = minha.getByRole("link", { name: "Ver o pedido" });
  await expect(link).toHaveAttribute("href", "https://loja-aurora.invalid/pedido/12");
  await expect(link).toHaveAttribute("target", "_blank");
  await expect(itemDo(page, "pedido 12 pronto"), "publicado sai da caixa").toHaveCount(0);
  await expect(aguardando(page)).toHaveCount(1);

  expect(orca.pedidos(), "um aviso, com argv exato").toHaveLength(1);
  expect(orca.pedidos()[0]!.argv).toEqual(ARGV_DO_PUBLICAR);
  expect(orca.pedidos()[0]!.corpo, "o aviso não leva o texto do rascunho").not.toContain("pedido 12");

  await page.reload();
  await expect(falas(page).filter({ hasText: "pedido 12 pronto" }), "depois de recarregar, uma vez").toHaveCount(1);
  await expect(aguardando(page)).toHaveCount(1);
});

test("A-8 (B-5, B-6, B-9): Não publicar deixa em espera, sem aviso; o link inválido escrito no arquivo sai como texto", async ({ page, start }) => {
  const { orca } = await abre(page, start);
  await itemDo(page, "segunda opção").getByRole("button", { name: "Não publicar", exact: true }).click();
  await expect(page.getByText("Em espera: o rascunho não foi publicado.", { exact: true })).toBeVisible();
  expect(orca.pedidos(), "sem aviso").toHaveLength(0);

  await page.reload();
  const parado = itemDo(page, "segunda opção");
  await expect(parado).toHaveAttribute("data-estado", "em-espera");
  await expect(parado.getByRole("button"), "sem botões").toHaveCount(0);
  await expect(falas(page).filter({ hasText: "segunda opção" }), "não é fala").toHaveCount(0);
  await expect(page.locator('a[href^="javascript"]'), "javascript não vira link").toHaveCount(0);
  await expect(parado).toContainText("[Abrir](javascript:alert(1))");
});

test("A-8 (B-5): com o Orca falhando, Publicar grava a fala e diz 'Publicado, não avisado: o Orca não aceitou o aviso.'", async ({ page, start }) => {
  const { orca } = await abre(page, start, true);
  await itemDo(page, "pedido 12 pronto").getByRole("button", { name: "Publicar", exact: true }).click();
  await expect(page.getByText("Publicado, não avisado: o Orca não aceitou o aviso.", { exact: true })).toBeVisible();
  expect(orca.pedidos(), "uma tentativa só").toHaveLength(1);
  await page.reload();
  await expect(falas(page).filter({ hasText: "pedido 12 pronto" })).toHaveCount(1);
});
