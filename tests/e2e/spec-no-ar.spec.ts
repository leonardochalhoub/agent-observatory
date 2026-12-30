// Folha spec-sem-repetir: com o pedido da spec no ar, o aviso ao vivo e a batida de 10 s não mandam pedido novo nem abortam o primeiro (B-1). Toda spec aqui é INVENTADA.
import { mkdtempSync } from "node:fs";
import { registerHooks } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "./app";
import { grupo } from "./imagem";

// o leitor alcança as tabelas de idioma, que importam .json sem atributo: o Next aceita, e o Node do Playwright pede `type: json`
registerHooks({ load: (url, contexto, segue) => segue(url, url.endsWith(".json") ? { ...contexto, importAttributes: { type: "json" } } : contexto) });
const { lerSpec } = await import("../../src/lib/spec");

const OBJETIVO = "Mostrar a vitrine inventada da Loja Aurora.";
const TEXTO = [
  "# Vitrine nova da Loja Aurora", "",
  "- **Tarefa:** 77", "- **Versão:** 2", "- **Data:** 23/12/2026 23:27", "- **Autor:** Autor inventado", "- **Factory:** Loja Aurora",
  "- **Pontos:** 8", "- **Prazo:** 1 h previstas, teto de 2 h", "- **Risco:** nenhum", "",
  'Como ler: **P** é palavra sua, **D** é decisão nossa, **F** é fonte. "DEVE" é obrigação.', "",
  "## 1. Pedido", '- **P1** · você, 23/12/2026 22:27, chat de teste: "Quero ler a spec aqui mesmo."', "",
  "## 2. Objetivo", OBJETIVO, "",
  "## 3. Escopo", "Dentro: a vitrine. Fora: o caixa.", "",
  "## 4. Requisitos", "**A vitrine**", "- **R-1.** A loja **DEVE** mostrar o item 1. [P1, D1, F1] Prova: A-1.", "",
  "## 5. Critérios de aceite", "- **A-1.** A vitrine abre.", "",
  "## 6. Partes e prazo", "| Parte | O que entrega |", "|---|---|", "| vitrine | a lista inventada de itens da loja |", "",
  "## 7. Decisões", "- **D1** · 23/12/2026: a vitrine mostra sessenta itens.", "",
  "## 8. Referências", "- **F1** · medida, 23/12/2026 22:59: a loja inventada tem sessenta itens.", "",
  "## 9. Versões", "- **v2** · 23/12/2026: segunda.", "",
].join("\n");
const VERSOES = [{ n: 1, data: "2026-12-23T23:10:00Z" }, { n: 2, data: "2026-12-24T06:44:00Z" }];
const lida = lerSpec(TEXTO);
if (lida.tipo !== "spec") throw new Error("a spec inventada saiu do formato");
const RESPOSTA = { ...lida, versao: 2, versoes: VERSOES };

const TAREFA = {
  tarefa: {
    numero: 77, titulo: "Vitrine da loja", resumo: "Resumo inventado da tarefa.", estado: "in_progress", bot: "bot-a",
    criadaEm: "2026-12-22T12:00:00Z", atualizadaEm: "2026-12-22T15:00:00Z", despachos: [grupo(1, null)], execucoes: [] as number[],
    total: { tokens: { input: 0, output: 0, cacheWriteShort: 0, cacheWriteLong: 0, cacheRead: 0, total: 0 }, nanoUsd: null, missing: 0, calls: 0, startedAt: null, endedAt: null, durationMs: null, agents: 0 },
  },
  despachos: [grupo(1, null)],
};

test("SNR-1: com a spec no ar, a batida de 10 s não manda pedido novo nem aborta o primeiro, e a resposta dele aparece", async ({ page, start }) => {
  test.setTimeout(60_000);
  const app = await start({ env: { FACTORY_SPECS_DIR: mkdtempSync(join(tmpdir(), "obs-spec-")) } });
  await page.route("**/api/tarefas/77", (r) => r.fulfill({ json: TAREFA }));
  const pedidos: string[] = [];
  const abortados: string[] = [];
  page.on("requestfailed", (r) => {
    if (r.url().includes("/api/tarefas/77/spec")) abortados.push(r.url());
  });
  // o primeiro pedido segura a resposta; os seguintes saem logo
  let solta!: () => void;
  const segura = new Promise<void>((ok) => (solta = ok));
  await page.route("**/api/tarefas/77/spec*", async (r) => {
    pedidos.push(new URL(r.request().url()).search);
    if (pedidos.length === 1) await segura;
    await r.fulfill({ json: RESPOSTA }).catch(() => undefined);
  });
  await page.goto(app.url("/tarefas/77?aba=spec"));
  // a batida de 10 s passa com o primeiro pedido ainda no ar
  await page.waitForTimeout(13_000);
  expect(pedidos).toHaveLength(1);
  expect(abortados).toEqual([]);
  solta();
  await expect(page.getByTestId("spec-doc")).toContainText(OBJETIVO);
  expect(pedidos).toHaveLength(1);
});
