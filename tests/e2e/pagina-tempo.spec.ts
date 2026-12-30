// Tarefa 415: a página "por que levou esse tempo". A resposta da rota é inventada (Loja Aurora).
import type { Page } from "@playwright/test";
import type { Composicao, Parte } from "../../src/server/composicao";
import { longa, respostas, TAREFA, TAREFA_CITADA, type RespostaDeEsperas } from "../fixtures/pagina-tempo";
import { expect, node, test, type App } from "./app";
import { abreTarefa, arvore, ESTADOS, grupo } from "./imagem";

const FOTOS = process.env.OBS415_FOTOS;

async function abre(page: Page, app: App, resposta: RespostaDeEsperas | number, [width, height]: [number, number] = [1272, 649]) {
  await page.setViewportSize({ width, height });
  await page.unroute("**/api/tarefas/*/esperas");
  await page.route("**/api/tarefas/*/esperas", (r) => (typeof resposta === "number" ? r.fulfill({ status: resposta, json: { erro: "x" } }) : r.fulfill({ json: resposta })));
  await page.goto(app.url(`/tarefas/${TAREFA}/tempo`));
}
const caixa = async (page: Page, seletor: string) => (await page.locator(seletor).first().boundingBox())!;

test("análise pronta no computador: resposta antes do gráfico, motivos à vista, trechos, filtro e ampliação", async ({ page, start }) => {
  const app = await start();
  await abre(page, app, respostas().longa);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Por que levou esse tempo?");
  await expect(page.getByRole("link", { name: "Voltar à tarefa" })).toHaveAttribute("href", `/tarefas/${TAREFA}`);
  await expect(page.getByTestId("pt-total")).toHaveText(/Relógio do pedido ao fim: 36\s+h 00\s+min/);
  await expect(page.getByTestId("pt-resposta")).toContainText("(97%) ficaram sem motivo registrado.");
  await expect(page.getByTestId("pt-parcial")).toContainText("Maior causa conhecida (parcial): Esperando você, 38");
  await expect(page.getByTestId("pt-sugestao")).toContainText("a espera pela sua resposta tomou 38");

  // do maior para o menor dentro de cada grupo, sem motivo zerado, trabalho separado de espera
  const nomes = (id: string) => page.getByTestId(id).locator(".pt-motivo").evaluateAll((e) => e.map((x) => x.getAttribute("data-motivo")));
  expect(await nomes("pt-sem-motivo")).toEqual(["sem-motivo"]);
  expect(await nomes("pt-espera")).toEqual(["pessoa", "outra-tarefa"]);
  expect(await nomes("pt-trabalho")).toEqual(["conversa-com-bot", "agente"]);
  await expect(page.locator('.pt-motivo[data-motivo="pessoa"]')).toContainText("<1%");
  // sem motivo é o maior: vem antes dos grupos, fora de Espera, com a barra hachurada
  await expect(page.locator(".pt-motivo").first()).toHaveAttribute("data-motivo", "sem-motivo");
  await expect(page.locator(".pt-motivo[data-motivo=sem-motivo] .pt-barra i")).toHaveCSS("background-image", /gradient/);

  for (const m of await page.locator(".pt-motivo").all()) {
    const c = (await m.boundingBox())!;
    expect(c.y + c.height, "motivo sem rolar").toBeLessThanOrEqual(649);
  }
  const [faixa, motivos, trechos] = [await caixa(page, ".pt-faixa"), await caixa(page, "section[aria-labelledby=pt-h-motivos]"), await caixa(page, "section[aria-labelledby=pt-h-trechos]")];
  expect(faixa.height).toBe(32);
  expect(faixa.width).toBeGreaterThan(motivos.width + trechos.width - 1);
  expect(motivos.x + motivos.width).toBeLessThanOrEqual(trechos.x);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);

  const linhas = page.getByTestId("pt-trechos").locator("tbody tr");
  await expect(linhas).toHaveCount(400);
  await expect(page.getByTestId("pt-trechos").getByRole("link", { name: `Tarefa ${TAREFA_CITADA}` })).toHaveAttribute("href", `/tarefas/${TAREFA_CITADA}/tempo`);
  const pessoa = page.locator('.pt-motivo[data-motivo="pessoa"]');
  await pessoa.focus();
  await page.keyboard.press("Enter");
  await expect(linhas).toHaveCount(2);
  await expect(linhas.first()).toContainText("você");
  await page.getByRole("button", { name: "Ver todos" }).click();
  await expect(linhas).toHaveCount(400);

  // centenas de trechos curtos: o intervalo misto se amplia pelo teclado, e a visão geral fica
  const misto = page.locator('.pt-faixa [data-motivo="misto"]').first();
  await misto.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("pt-zoom")).toBeVisible();
  await expect(page.locator(".pt-faixa").first()).toBeVisible();
  await page.getByRole("button", { name: "Fechar ampliação" }).click();
  await expect(page.getByTestId("pt-zoom")).toHaveCount(0);

  await expect(page.locator(".pt-rodape a").nth(0)).toHaveAttribute("href", new RegExp(`tarefa=${TAREFA}&periodo=6meses`));
  await expect(page.locator(".pt-rodape a").nth(1)).toHaveAttribute("href", /visao=licoes/);

  if (FOTOS)
    for (const tema of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme: tema });
      await page.screenshot({ path: `${FOTOS}/pagina-${tema}-1272.png` });
    }
});

test("no celular: uma coluna, e resumo, sugestão, linha e maior motivo antes da dobra", async ({ page, start }) => {
  const app = await start();
  await abre(page, app, respostas().longa, [390, 844]);
  await expect(page.getByTestId("pt-resposta")).toBeVisible();
  for (const s of ['[data-testid="pt-resposta"]', '[data-testid="pt-sugestao"]', ".pt-faixa", ".pt-motivo"]) {
    const c = await caixa(page, s);
    expect(c.y + c.height, s).toBeLessThanOrEqual(844);
    expect(c.x, s).toBeGreaterThanOrEqual(16);
  }
  const [motivos, trechos] = [await caixa(page, "section[aria-labelledby=pt-h-motivos]"), await caixa(page, "section[aria-labelledby=pt-h-trechos]")];
  expect(trechos.y).toBeGreaterThanOrEqual(motivos.y + motivos.height);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  if (FOTOS)
    for (const tema of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme: tema });
      await page.screenshot({ path: `${FOTOS}/pagina-${tema}-390.png` });
    }
});

test("o que falta é dito, sem zeros nem gráfico, em até 1 s", async ({ page, start }) => {
  const app = await start();
  const r = respostas();
  // `page.route` desliga o cache do navegador (cada visita baixava a página inteira de novo): aqui a resposta
  // inventada entra pelo `fetch` da própria página, e o relógio vai do início da navegação até a frase aparecer
  await page.addInitScript((padrao) => {
    const real = window.fetch;
    window.fetch = (alvo, opcoes) => {
      const corpo = sessionStorage.getItem("obs415") ?? padrao;
      return corpo !== "rede" && /\/api\/tarefas\/\d+\/esperas/.test(String(alvo)) ? Promise.resolve(Response.json(JSON.parse(corpo))) : real(alvo, opcoes);
    };
    new MutationObserver((_, observador) => {
      if (!document.querySelector("[data-testid=pt-indisponivel]")) return;
      (window as { apareceu?: number }).apareceu = performance.now();
      observador.disconnect();
    }).observe(document, { childList: true, subtree: true });
  }, JSON.stringify(r.semAnalise));
  await page.setViewportSize({ width: 1272, height: 649 });
  const url = app.url(`/tarefas/${TAREFA}/tempo`);
  // a primeira visita compila no servidor e enche o cache; o relógio vale das seguintes
  await page.goto(url);
  await expect(page.getByTestId("pt-indisponivel")).toBeVisible();
  const casos: [RespostaDeEsperas, string][] = [
    [r.semAnalise, "A análise desta tarefa está sendo preparada."],
    [r.aberta, "A tarefa está em andamento"],
    [r.desligada, "A gravação das análises está desligada."],
    [r.semRelogio, "Falta a hora do pedido ou da conclusão."],
  ];
  for (const [resposta, frase] of casos) {
    await page.evaluate((corpo) => sessionStorage.setItem("obs415", corpo), JSON.stringify(resposta));
    await page.goto(url);
    await expect(page.getByTestId("pt-indisponivel")).toContainText(frase);
    const ms = await page.evaluate(() => (window as { apareceu?: number }).apareceu!);
    test.info().annotations.push({ type: "ms", description: `${Math.round(ms)} ${frase}` });
    expect(ms, frase).toBeLessThan(1_000);
    await expect(page.getByTestId("pt-indisponivel")).toContainText("Análise ainda indisponível");
    await expect(page.locator(".pt-faixa, [data-testid=pt-trechos], [data-testid=pt-total]")).toHaveCount(0);
  }
  await page.evaluate(() => sessionStorage.setItem("obs415", "rede"));
  await abre(page, app, 404);
  await expect(page.getByText("Tarefa não encontrada")).toBeVisible();
  await abre(page, app, 500);
  await expect(page.getByRole("button", { name: "Tentar de novo" })).toBeVisible();
});

test("sem causa conhecida não há sugestão; em inglês todo texto sai em inglês", async ({ page, start }) => {
  const app = await start();
  await abre(page, app, respostas().semCausa);
  await expect(page.getByTestId("pt-resposta")).toContainText("ficaram sem motivo registrado.");
  await expect(page.locator("[data-testid=pt-sugestao], [data-testid=pt-parcial]")).toHaveCount(0);
  await page.context().addCookies([{ name: "obs-idioma-escolhido", value: "en", url: app.origin }]);
  await abre(page, app, respostas().longa);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Why did it take this long?");
  await expect(page.getByTestId("pt-resposta")).toContainText("have no recorded reason.");
  await expect(page.getByTestId("pt-sugestao")).toContainText("Answer sooner");
  await expect(page.locator(".pt-motivo[data-motivo=pessoa]")).toContainText("Waiting for you");
});

/** O quadro "Tempo e custo" inventado, com o mesmo relógio da análise. */
function quadroDaTarefa(totalMs: number): Composicao {
  const sem: Parte = { ms: null, noRelogioMs: null, somaMs: null, sessoes: 0, turnos: null, nanoUsd: null, chamadas: 0, semPreco: 0, motivo: "sem-conversa" };
  return {
    tarefa: 77,
    relogio: { inicio: longa().inicio, fim: longa().fim, aberta: false, totalMs, motivo: null },
    agentes: sem, comBots: sem, entreBots: sem, avisos: sem, ambiguos: sem,
    parado: { ms: totalMs, esperandoVoceMs: 0, esperandoOutroMs: 0, semRegistroMs: totalMs, motivo: null, motivoEspera: null },
    sobreposicoes: [], turnosAmbiguos: 0, depoisDoFimMs: 0,
  };
}

for (const [largura, altura, alvo] of [[1272, 649, 32], [390, 844, 44]] as const)
  test(`o i do Tempo parado abre a análise pelo mouse e pelo teclado, com o total da rota (${largura} × ${altura})`, async ({ page, start }) => {
    await page.setViewportSize({ width: largura, height: altura });
    const analise = longa();
    await page.route("**/api/tarefas/77/composicao", (r) => r.fulfill({ json: quadroDaTarefa(analise.totalMs!) }));
    await page.route("**/api/tarefas/77/esperas", (r) => r.fulfill({ json: { situacao: "pronta", analise } }));
    await arvore(page, 5);
    const app = await start();
    const tempo = { inicio: analise.inicio!, fim: analise.fim!, decorridoMs: analise.totalMs!, trabalhoMs: 0, esperaMs: 0, agenteMs: 0, pausas: [], reinicios: [] };
    await abreTarefa(page, app, [grupo(1, app.runId("tree-main"), { titulo: "Loja Aurora: carrinho novo", estado: "working", estadoAgente: ESTADOS[7], tempo })], {});
    await expect(node(page, "tree-main")).toBeVisible();
    const daTarefa = page.url();
    for (const modo of ["mouse", "teclado"] as const) {
      await page.getByTestId("composicao-abrir").click();
      await expect(page.getByTestId("composicao-relogio")).toContainText("36 h");
      const i = page.getByTestId("composicao").getByRole("link", { name: "Entender o tempo da tarefa" });
      const c = (await i.boundingBox())!;
      expect([c.width, c.height], "alvo do i").toEqual([alvo, alvo]);
      if (FOTOS && modo === "mouse")
        for (const tema of ["light", "dark"] as const) {
          await page.emulateMedia({ colorScheme: tema });
          await page.screenshot({ path: `${FOTOS}/quadro-i-${tema}-${largura}.png` });
        }
      if (modo === "mouse") await i.click();
      else {
        await i.focus();
        await page.keyboard.press("Enter");
      }
      await expect(page).toHaveURL(/\/tarefas\/77\/tempo$/);
      await expect(page.getByTestId("pt-total")).toHaveText(/Relógio do pedido ao fim: 36\s+h 00\s+min/);
      await page.goto(daTarefa);
    }
  });
