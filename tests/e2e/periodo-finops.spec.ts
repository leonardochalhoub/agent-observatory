// Periodo finops-tokenomics (FinOps): o grupo Período da base na faixa, Semana sem nada no endereço, intervalo De e Até no endereço,
// erros do painel que não mudam nada, o aviso do link inválido, e o botão "Mais páginas" livre a 1248 px. Nomes de tests/e2e/periodo-tela.ts (pt, es, en).
import { expect, openFinops, test } from "./app";
import { botao, campo, grupo, idioma, ORDEM, painel, personalizado, type Lingua } from "./periodo-tela";

const LINGUAS: Lingua[] = ["pt", "es", "en"];

for (const l of LINGUAS) {
  test(`PFI-1 (${l}): FinOps mostra o grupo Período com os cinco botões na ordem, e Semana marcada (B-1, B-2, B-8)`, async ({ page, start }) => {
    const app = await start();
    await page.context().addCookies([{ ...idioma(l), url: app.url("/") }]);
    await page.setViewportSize({ width: 1248, height: 790 });
    await openFinops(page, app);
    await expect(grupo(page, l).getByRole("button")).toHaveText(ORDEM(l));
    await expect(botao(page, l, "semana")).toHaveAttribute("aria-pressed", "true");
    // a barra antiga de De e Até sai: nenhum campo `period-from` ou `period-to` na tela
    await expect(page.getByTestId("period-from")).toHaveCount(0);
    await expect(page.getByTestId("period-to")).toHaveCount(0);
  });
}

test("PFI-2 (B-3): trocar para Mês põe periodo=mes no endereço, e recarregar mantém o período", async ({ page, start }) => {
  const app = await start();
  await page.setViewportSize({ width: 1248, height: 790 });
  await openFinops(page, app);
  await botao(page, "pt", "mes").click();
  await expect(page).toHaveURL(/[?&]periodo=mes(&|$)/);
  await page.reload();
  await expect(botao(page, "pt", "mes")).toHaveAttribute("aria-pressed", "true");
});

test("PFI-3 (B-4): um intervalo válido põe periodo=intervalo&de&ate no endereço, marca Personalizado e fecha o painel", async ({ page, start }) => {
  const app = await start();
  await page.setViewportSize({ width: 1248, height: 790 });
  await openFinops(page, app);
  await personalizado(page, "pt").click();
  await campo(page, "pt", "de").fill("02/12/2026");
  await campo(page, "pt", "ate").fill("10/12/2026");
  await painel(page, "pt").getByRole("button", { name: "Aplicar", exact: true }).click();
  await expect(page).toHaveURL(/[?&]periodo=intervalo/);
  await expect(page).toHaveURL(/de=2026-12-02/);
  await expect(page).toHaveURL(/ate=2026-12-10/);
  await expect(painel(page, "pt")).toHaveCount(0);
  await expect(personalizado(page, "pt")).toHaveAttribute("aria-pressed", "true");
});

test("PFI-4 (B-5): data que não existe e De depois de Até mostram erro, desabilitam Aplicar e não mudam o endereço", async ({ page, start }) => {
  const app = await start();
  await page.setViewportSize({ width: 1248, height: 790 });
  await openFinops(page, app);
  const antes = page.url();
  await personalizado(page, "pt").click();
  await campo(page, "pt", "de").fill("30/02/2026");
  await campo(page, "pt", "ate").fill("10/12/2026");
  await expect(painel(page, "pt").getByText("Data inválida. Use dd/mm/aaaa.")).toBeVisible();
  await expect(painel(page, "pt").getByRole("button", { name: "Aplicar", exact: true })).toBeDisabled();
  await campo(page, "pt", "de").fill("12/12/2026");
  await campo(page, "pt", "ate").fill("02/12/2026");
  await expect(painel(page, "pt").getByText("De não pode ser depois de Até.")).toBeVisible();
  expect(page.url()).toBe(antes);
});

test("PFI-5 (B-6): ?periodo=ano mostra Semana marcada e o aviso do link inválido (role status, pelo texto)", async ({ page, start }) => {
  const app = await start();
  await page.setViewportSize({ width: 1248, height: 790 });
  await page.goto(app.url("/finops?periodo=ano"));
  await expect(botao(page, "pt", "semana")).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("status").filter({ hasText: "Período do link inválido; mostrando Semana." })).toBeVisible();
});

test("PFI-6 (B-7): a 1248 px o grupo fica numa linha de 40 px e não cobre o botão Mais páginas", async ({ page, start }) => {
  const app = await start();
  await page.setViewportSize({ width: 1248, height: 790 });
  await openFinops(page, app);
  const g = await grupo(page, "pt").boundingBox();
  expect(g!.height).toBeLessThanOrEqual(40);
  const mais = page.locator("button.mais");
  await mais.click();
  await expect(page.locator("#mais-paginas")).toBeVisible();
});
