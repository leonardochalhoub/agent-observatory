// F11 folha 2c: na lista de Execuções, os soltos de antes do registro vão para o fim, num grupo só e recolhido.
import type { Page } from "@playwright/test";
import { expect, test } from "./app";

const ANTES = "lançado por script, antes do registro de nascimento";

async function comAntigos(page: Page) {
  await page.route("**/api/runs*", async (route) => {
    const url = route.request().url();
    const body = await (await route.fetch({ url: url.split("?")[0] })).json();
    const seed = (body.runs ?? []).find((r: any) => !r.child && r.kind === "main");
    const solto = (i: number, motivo: string) => ({
      ...seed, id: 7000 + i, externalId: `s${i}`, label: `Executor solto ${i}`, repo: "painel", taskId: null, workers: 0,
      startedAt: new Date(Date.UTC(2026, 11, i < 3 ? 19 : 21, 12) - i * 60_000).toISOString(), solto: motivo,
    });
    const grupo = (dia: string, motivo: string, ids: number[]) => ({ key: `painel|${dia}`, repo: "painel", dia, startedAt: solto(ids[0]!, motivo).startedAt, motivos: [{ motivo, n: ids.length }], runs: ids.map((i) => solto(i, motivo)) });
    const runs = [{ ...seed, id: 7100, externalId: "sup", label: "Supervisor real", repo: "painel", taskId: null, workers: 0, startedAt: new Date(Date.UTC(2026, 11, 21, 15)).toISOString() }];
    const pagina = { runs, count: 1, all: 1, grupos: [grupo("2026-12-21", "pai desconhecido", [3])], antigos: [grupo("2026-12-20", ANTES, [0, 1]), grupo("2026-12-19", ANTES, [2])] };
    if (new URL(url).searchParams.has("limit")) await route.fulfill({ json: pagina });
    else await route.fulfill({ json: { ...body, runs } });
  });
}

test("SF-3: o solto de depois do registro fica no topo e os antigos vão para o fim, num grupo recolhido com a contagem", async ({ page, start }) => {
  const app = await start();
  await comAntigos(page);
  await page.goto(app.url("/execucoes"));
  const antigos = page.getByTestId("run-grupo-antigos");
  await expect(antigos).toHaveCount(1);
  await expect(antigos.getByTestId("run-grupo-antigos-titulo")).toHaveText("De antes de 21/12/2026: 3 WORKERS sem SUPERVISOR conhecido");
  await expect(antigos).not.toHaveAttribute("open", "");
  // o alarme (depois do registro) vem antes da lista; o grupo dos antigos vem depois dela
  const ordem = await page.evaluate(() => {
    const topo = [...document.querySelectorAll('[data-testid="run-grupo"]')].find((e) => !e.closest('[data-testid="run-grupo-antigos"]'))!;
    const y = (e: Element) => e.getBoundingClientRect().top + window.scrollY;
    return [y(topo), y(document.querySelector('[data-testid="run-list"] ul.run-lista')!), y(document.querySelector('[data-testid="run-grupo-antigos"]')!)];
  });
  expect(ordem[0]).toBeLessThan(ordem[1]!);
  expect(ordem[1]).toBeLessThan(ordem[2]!);
});

test("SF-4: abrir o grupo dos antigos mostra os grupos por dia como antes e nenhum worker some", async ({ page, start }) => {
  const app = await start();
  await comAntigos(page);
  await page.goto(app.url("/execucoes"));
  await page.getByTestId("run-grupo-antigos-titulo").click();
  const dentro = page.getByTestId("run-grupo-antigos").getByTestId("run-grupo");
  await expect(dentro).toHaveCount(2);
  await expect(dentro.nth(0).getByTestId("run-grupo-titulo")).toHaveText("2 WORKERS sem SUPERVISOR · painel · 20/12");
  await expect(dentro.nth(1).getByTestId("run-grupo-titulo")).toHaveText("1 WORKER sem SUPERVISOR · painel · 19/12");
});
