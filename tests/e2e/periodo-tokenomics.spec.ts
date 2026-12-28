// Periodo finops-tokenomics (Tokenomics): o grupo Período da base na faixa, Semana sem nada no endereço, intervalo no endereço (periodo=intervalo&de&ate),
// entrada ruim que não muda nada, o link de Tokenomics pelo href do menu e o aviso do link inválido. Nomes de tests/e2e/periodo-tela.ts.
import { expect, test } from "./app";
import { botao, campo, grupo, idioma, ORDEM, painel, personalizado, type Lingua } from "./periodo-tela";

const LINGUAS: Lingua[] = ["pt", "es", "en"];

for (const l of LINGUAS) {
  test(`PT-1 (${l}): Tokenomics mostra o grupo Período com os cinco botões na ordem, e Semana marcada (B-1, B-2, B-8)`, async ({ page, start }) => {
    const app = await start();
    await page.context().addCookies([{ ...idioma(l), url: app.url("/") }]);
    await page.setViewportSize({ width: 1248, height: 790 });
    await page.goto(app.url("/tokenomics"));
    await expect(grupo(page, l).getByRole("button")).toHaveText(ORDEM(l));
    await expect(botao(page, l, "semana")).toHaveAttribute("aria-pressed", "true");
  });
}

test("PT-2 (B-3): trocar para 6 meses põe periodo=6meses no endereço, e recarregar mantém o período", async ({ page, start }) => {
  const app = await start();
  await page.setViewportSize({ width: 1248, height: 790 });
  await page.goto(app.url("/tokenomics"));
  await botao(page, "pt", "6meses").click();
  await expect(page).toHaveURL(/[?&]periodo=6meses(&|$)/);
  await page.reload();
  await expect(botao(page, "pt", "6meses")).toHaveAttribute("aria-pressed", "true");
});

test("PT-3 (B-5): data que não existe mostra erro, desabilita Aplicar e não muda o endereço", async ({ page, start }) => {
  const app = await start();
  await page.setViewportSize({ width: 1248, height: 790 });
  await page.goto(app.url("/tokenomics"));
  const antes = page.url();
  await personalizado(page, "pt").click();
  await campo(page, "pt", "de").fill("30/02/2026");
  await campo(page, "pt", "ate").fill("10/12/2026");
  await expect(painel(page, "pt").getByText("Data inválida. Use dd/mm/aaaa.")).toBeVisible();
  await expect(painel(page, "pt").getByRole("button", { name: "Aplicar", exact: true })).toBeDisabled();
  expect(page.url()).toBe(antes);
});

test("PT-4 (B-4): um intervalo válido põe periodo=intervalo&de&ate no endereço da Tokenomics", async ({ page, start }) => {
  const app = await start();
  await page.setViewportSize({ width: 1248, height: 790 });
  await page.goto(app.url("/tokenomics"));
  await personalizado(page, "pt").click();
  await campo(page, "pt", "de").fill("02/12/2026");
  await campo(page, "pt", "ate").fill("10/12/2026");
  await painel(page, "pt").getByRole("button", { name: "Aplicar", exact: true }).click();
  await expect(page).toHaveURL(/[?&]periodo=intervalo/);
  await expect(page).toHaveURL(/de=2026-12-02/);
  await expect(page).toHaveURL(/ate=2026-12-10/);
});

test("PT-5 (B-6): ?periodo=ano mostra Semana marcada e o aviso do link inválido (role status, pelo texto)", async ({ page, start }) => {
  const app = await start();
  await page.setViewportSize({ width: 1248, height: 790 });
  await page.goto(app.url("/tokenomics?periodo=ano"));
  await expect(botao(page, "pt", "semana")).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("status").filter({ hasText: "Período do link inválido; mostrando Semana." })).toBeVisible();
});

test("PT-6 (B-3): o link de Tokenomics no menu leva o período pelo href (achado pelo href, não pelo texto)", async ({ page, start }) => {
  const app = await start();
  await page.setViewportSize({ width: 1248, height: 790 });
  await page.goto(app.url("/finops?periodo=mes"));
  const link = page.locator('a[href*="/tokenomics"]').first();
  await expect(link).toHaveAttribute("href", /periodo=mes/);
});
