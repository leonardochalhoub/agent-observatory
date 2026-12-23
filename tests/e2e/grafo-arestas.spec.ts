// F4 grafo-arestas: seta em toda aresta, legenda que não cobre nó, aresta ativa mais grossa e com o estado no aria-label; só o anel de quem está em andamento se anima.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Page } from "@playwright/test";
import { expect, openRun, REPO, test, tipDefect, type App } from "./app";

async function abrir(page: Page, app: App, w = 1440, rodando?: string) {
  await page.setViewportSize({ width: w, height: 900 });
  if (rodando)
    await page.route("**/api/runs/*/tree", async (route) => {
      const tree = await (await route.fetch()).json();
      // só este nó está em andamento, no status e no estado que o servidor manda; os outros terminaram
      for (const n of tree.nodes) n.estado = { codigo: n.externalId === rodando ? "andamento" : "concluido", texto: "sintético", motivo: null, prova: "registro da execução" };
      tree.nodes.find((n: any) => n.externalId === rodando).status = "running";
      await route.fulfill({ json: tree });
    });
  await page.goto(app.url(`/?run=${app.runId("tree-main")}`));
  await expect(page.getByTestId("edge").first()).toBeAttached();
}

test("A-1: toda aresta desenhada tem ponta de seta", async ({ page, start }) => {
  const app = await start();
  await abrir(page, app);
  const sem = await page.locator(".react-flow__edge").evaluateAll((es) =>
    es.flatMap((e) => [...e.querySelectorAll("path.react-flow__edge-path")].filter((p) => !p.getAttribute("marker-end")).map(() => e.getAttribute("data-to"))));
  expect(sem).toEqual([]);
});

for (const w of [1440, 390])
  test(`A-2 a ${w} px: a legenda mostra delegou e retorno e não cobre nenhum nó`, async ({ page, start }) => {
    const app = await start();
    await abrir(page, app, w);
    // abaixo de 900 px a execução abre como árvore: o grafo abre pelo botão
    if (w < 900) await page.getByRole("button", { name: "Abrir o grafo", exact: true }).click();
    const legenda = page.getByTestId("graph-legend");
    await expect(legenda).toBeVisible();
    await expect(legenda).toContainText(/delegou/i);
    await expect(legenda).toContainText(/retorno/i);
    const l = (await legenda.boundingBox())!;
    const g = (await page.getByTestId("graph").boundingBox())!;
    for (const n of await page.locator(".react-flow__node").all()) {
      // o nó é recortado pela caixa do grafo: o que passa dela não é pintado
      const r = (await n.boundingBox())!;
      const [x, y] = [Math.max(r.x, g.x), Math.max(r.y, g.y)];
      const b = { x, y, width: Math.min(r.x + r.width, g.x + g.width) - x, height: Math.min(r.y + r.height, g.y + g.height) - y };
      if (b.width <= 0 || b.height <= 0) continue;
      expect(l.x < b.x + b.width && b.x < l.x + l.width && l.y < b.y + b.height && b.y < l.y + l.height).toBe(false);
    }
  });

test("A-3: a aresta para um agente em andamento é mais grossa e diz 'em andamento' no aria-label", async ({ page, start }) => {
  const app = await start();
  await abrir(page, app, 1440, "agent-tree-w1");
  const aresta = (to: string) => page.locator(`[data-testid="edge"][data-to="${to}"]`);
  const traco = (to: string) => aresta(to).locator("path.react-flow__edge-path").first().evaluate((p) => parseFloat(getComputedStyle(p).strokeWidth));
  expect(await traco("agent-tree-w1")).toBeGreaterThan(await traco("agent-tree-w2"));
  await expect(aresta("agent-tree-w1")).toHaveAttribute("aria-label", /em andamento/);
  await expect(aresta("agent-tree-w2")).not.toHaveAttribute("aria-label", /em andamento/);
});

// a exceção é uma só: o anel de quem está em andamento (F18a)
test("A-4: no grafo só o anel de quem está em andamento se anima; a aresta ativa não", async ({ page, start }) => {
  const app = await start();
  await abrir(page, app, 1440, "agent-tree-w1");
  const mexe = () => page.getByTestId("graph").evaluate((g) => [...g.querySelectorAll("*")].filter((e) => getComputedStyle(e).animationName !== "none").map((e) => `${e.parentElement!.className} em ${e.closest(".react-flow__node")?.querySelector<HTMLElement>(".grafo-no")?.dataset.externalId}`));
  await expect.poll(mexe).toEqual(["anel em agent-tree-w1"]);
  expect(readFileSync(join(REPO, "src/app/globals.css"), "utf8").match(/@keyframes [\w-]+/g)).toEqual(["@keyframes giro"]);
});

// tree-main fica para o E-ARCH (grafo.spec): com a face atual, parte das fileiras abre fora da caixa
for (const tema of ["light", "dark"] as const)
  test(`A-5 tema ${tema}: toda ponta é visível e se alarga para trás do ápice (ida e retorno)`, async ({ page, start }) => {
    const app = await start();
    await page.emulateMedia({ colorScheme: tema });
    for (const [run, min] of [["sup-main", 4], ["tree-bot-a", 3], ["codex-caller", 2], ["codex-exec", 1]] as const) {
      await openRun(page, app, run);
      const tracos = page.getByTestId("graph").locator("path.react-flow__edge-path");
      await expect.poll(() => tracos.count(), { message: run }).toBeGreaterThanOrEqual(min);
      await expect
        .poll(async () => {
          const defeitos: string[] = [];
          for (let i = 0; i < (await tracos.count()); i++) {
            const d = await tipDefect(tracos.nth(i));
            if (d) defeitos.push(`${run} #${i}: ${d}`);
          }
          return defeitos;
        }, { timeout: 30_000 })
        .toEqual([]);
    }
  });
