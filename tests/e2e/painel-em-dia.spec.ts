// Folha painel-em-dia, R-4 a R-8: com a leitura do painel parada, nenhuma tela diz "ao vivo". O selo, o quadro e a faixa dizem de que hora são os dados.
// EventSource falso: o teste manda os sinais do servidor. Dados inventados (Loja Aurora). 17:18:05Z é 14:18:05 em São Paulo (UTC-3).
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { test } from "./app";
import { expect, grupo } from "./imagem";

const PARADA = JSON.stringify({ parada: "2027-01-02T17:18:05.000Z" });
const EM_DIA = "1";
const pilula = (page: Page) => page.locator(".ao-pilula");

async function prepara(page: Page) {
  await page.addInitScript(() => {
    const w = window as any;
    w.__fontes = [];
    w.EventSource = class extends EventTarget {
      constructor() {
        super();
        w.__fontes.push(this);
      }
      close() {}
    };
  });
}

/** Um sinal do servidor na conexão aberta; espera a página ter aberto uma. */
async function manda(page: Page, tipo: "open" | "vivo", data?: string) {
  await expect.poll(() => page.evaluate(() => (window as any).__fontes.length)).toBeGreaterThan(0);
  await page.evaluate(([t, d]) => (window as any).__fontes.at(-1).dispatchEvent(Object.assign(new Event(t!), { data: d })), [tipo, data] as const);
}

test("PE-7 o selo troca \"Ao vivo\" por \"Atrasado\", com a hora da última volta, e volta sozinho; pausado continua pausado", async ({ page, start }) => {
  const app = await start();
  await prepara(page);
  await page.setViewportSize({ width: 1272, height: 649 });
  await page.goto(app.url("/factories"));
  await expect(pilula(page)).toHaveAttribute("data-estado", "vivo");
  await expect(page.locator(".ao-hora")).toBeVisible();

  await manda(page, "vivo", PARADA);
  await expect(pilula(page)).toHaveAttribute("data-estado", "atrasado");
  await expect(page.locator(".ao-rotulo")).toHaveText("Atrasado");
  await expect(page.locator(".ao-texto")).toHaveText("dados de 14:18:05");
  await expect(page.locator(".ao-vivo > button")).toHaveAccessibleName(/^Atrasado, dados de 14:18:05\./);
  await expect(page.locator(".ao-vivo [role=status]")).toHaveText("Atrasado");
  await expect(page.getByRole("button", { name: "Tentar agora" })).toHaveCount(0); // pedir de novo não adianta
  await expect(page.locator(".stale")).toHaveCount(0); // o selo já diz

  await manda(page, "vivo", EM_DIA);
  await expect(pilula(page)).toHaveAttribute("data-estado", "vivo");
  await expect(page.locator(".ao-rotulo")).toHaveText("Ao vivo");

  await manda(page, "vivo", PARADA);
  await expect(pilula(page)).toHaveAttribute("data-estado", "atrasado");
  await page.locator(".ao-vivo > button").click();
  await page.locator(".ao-pausa").click();
  await expect(pilula(page)).toHaveAttribute("data-estado", "pausado");
});

test("PE-8 o quadro do Dashboard diz a mesma hora na pílula sem crescer a página", async ({ page, start }) => {
  const app = await start();
  await prepara(page);
  await page.setViewportSize({ width: 1272, height: 649 });
  await page.goto(app.url("/"));
  // folha ao-vivo-em-todas: a faixa abriga a pílula de atualização do quadro
  const aviso = page.locator("[data-testid=faixa] .ao-pilula");
  await manda(page, "open");
  await expect(aviso).toHaveText(/^Ao vivo/);
  const altura = () => page.evaluate(() => document.documentElement.scrollHeight);
  const antes = await altura();

  await manda(page, "vivo", PARADA);
  await expect(aviso).toHaveText(/^Atrasado\s*dados de 14:18:05$/);
  await expect(page.locator(".stale")).toHaveCount(0);
  expect(await altura()).toBe(antes);

  await manda(page, "vivo", EM_DIA);
  await expect(aviso).toHaveText(/^Ao vivo/);
});

const zeros = { input: 0, output: 0, cacheWriteShort: 0, cacheWriteLong: 0, cacheRead: 0, total: 0 };
/** `GET /api/tarefas/77`, o mesmo formato de `conversa-na-tarefa.spec.ts`. */
const despachos = [grupo(1, null)];
const TAREFA = {
  despachos,
  tarefa: {
    numero: 77, titulo: "Vitrine da Loja Aurora", resumo: "Resumo inventado.", estado: "needs_you", bot: "Bot Inventado A",
    criadaEm: "2026-12-22T12:00:00Z", atualizadaEm: "2026-12-22T15:00:00Z", despachos, execucoes: [] as number[],
    total: { tokens: zeros, nanoUsd: null, missing: 0, calls: 0, startedAt: null, endedAt: null, durationMs: null, agents: 0 },
  },
};

test("PE-9 a página da tarefa, que não tem selo, mostra a hora na pílula do topo, legível nos dois temas, e volta a 'Ao vivo' sozinha", async ({ page, start }) => {
  const app = await start();
  await prepara(page);
  await page.route("**/api/tarefas/77", (r) => r.fulfill({ json: TAREFA }));
  await page.setViewportSize({ width: 1272, height: 649 });
  await page.goto(app.url("/tarefas/77"));
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Vitrine da Loja Aurora");
  await expect(page.locator(".stale")).toHaveCount(0);

  // R-4: a pílula do topo diz a hora dos dados; a faixa antiga de atraso não existe nesta página
  await manda(page, "vivo", PARADA);
  await expect(pilula(page)).toHaveAttribute("data-estado", "atrasado");
  await expect(page.locator(".ao-texto")).toHaveText("dados de 14:18:05");
  for (const tema of ["light", "dark"]) {
    await page.evaluate((x) => document.documentElement.setAttribute("data-theme", x), tema);
    const { violations } = await new AxeBuilder({ page }).include(".ao-vivo").withRules(["color-contrast"]).analyze();
    expect(violations.map((v) => v.id), tema).toEqual([]);
  }

  await manda(page, "vivo", EM_DIA);
  await expect(pilula(page)).toHaveAttribute("data-estado", "vivo");
  await expect(page.locator(".ao-rotulo")).toHaveText("Ao vivo");
});
