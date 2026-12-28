// F12d soltos-explicados: os executores sem pai saem da lista como linhas próprias e entram numa linha recolhida
// "N workers soltos · <projeto> · <dia>", que abre a lista deles com o motivo. Dados fictícios no formato do servidor.
import { expect, test } from "./app";
import type { Page } from "@playwright/test";

const MOTIVO_A = "lançado por script, antes do registro de nascimento";
const MOTIVO_B = "pai desconhecido";
// o que a tela mostra para cada motivo do servidor (tabela de Runs.tsx)
const MOTIVO_A_EXIBIDO = "começou antes de o painel registrar quem chama quem";
const MOTIVO_B_EXIBIDO = "não ficou registrado quem chamou";

async function comGrupo(page: Page) {
  await page.route("**/api/runs*", async (route) => {
    const url = route.request().url();
    const body = await (await route.fetch({ url: url.split("?")[0] })).json();
    const seed = (body.runs ?? []).find((r: any) => !r.child && r.kind === "main");
    const solto = (i: number, motivo: string) => ({
      ...seed, id: 7000 + i, externalId: `s${i}`, label: `Executor solto ${i}`, repo: "painel", taskId: null, workers: 0,
      startedAt: new Date(Date.UTC(2026, 11, 20, 12) - i * 60_000).toISOString(), solto: motivo,
    });
    const runs = [{ ...seed, id: 7100, externalId: "sup", label: "Supervisor real", repo: "painel", taskId: null, workers: 0, startedAt: new Date(Date.UTC(2026, 11, 21, 12)).toISOString() }];
    const grupo = {
      key: "painel|2026-12-20", repo: "painel", dia: "2026-12-20", startedAt: solto(0, MOTIVO_A).startedAt,
      motivos: [{ motivo: MOTIVO_A, n: 2 }, { motivo: MOTIVO_B, n: 1 }],
      runs: [solto(0, MOTIVO_A), solto(1, MOTIVO_A), solto(2, MOTIVO_B)],
    };
    if (new URL(url).searchParams.has("limit")) await route.fulfill({ json: { runs, count: 1, all: 1, grupos: [grupo] } });
    else await route.fulfill({ json: { ...body, runs } });
  });
}

test("SG-1: os soltos são uma linha recolhida com o total, o projeto e o dia; a lista só mostra as linhas com pai", async ({ page, start }) => {
  const app = await start();
  await comGrupo(page);
  await page.goto(app.url("/execucoes"));
  await expect(page.getByTestId("run-grupo")).toHaveCount(1);
  await expect(page.getByTestId("run-grupo-titulo")).toHaveText("3 WORKERS sem SUPERVISOR · painel · 20/12");
  await expect(page.getByTestId("run-item").filter({ visible: true })).toHaveCount(1);
  await expect(page.getByTestId("run-grupo-motivo")).toBeHidden();
});

test("SG-2: abrir o grupo mostra o motivo e as linhas, cada uma com o motivo dela", async ({ page, start }) => {
  const app = await start();
  await comGrupo(page);
  await page.goto(app.url("/execucoes"));
  await expect(page.getByTestId("run-grupo")).toHaveCount(1);
  await page.getByTestId("run-grupo-titulo").click();
  await expect(page.getByTestId("run-grupo-motivo")).toContainText(`2: ${MOTIVO_A_EXIBIDO}`);
  await expect(page.getByTestId("run-grupo-motivo")).toContainText(`1: ${MOTIVO_B_EXIBIDO}`);
  await expect(page.getByTestId("run-item").filter({ visible: true })).toHaveCount(4);
  await expect(page.getByTestId("run-projeto").filter({ hasText: MOTIVO_B_EXIBIDO })).toHaveCount(1);
});

test("SG-3: a 390 o grupo aberto cabe sem rolagem horizontal", async ({ page, start }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  const app = await start();
  await comGrupo(page);
  await page.goto(app.url("/execucoes"));
  await expect(page.getByTestId("run-grupo")).toHaveCount(1);
  await page.getByTestId("run-grupo-titulo").click();
  await expect(page.getByTestId("run-grupo-motivo")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
});
