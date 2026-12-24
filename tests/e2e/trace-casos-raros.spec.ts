// F65 trace-casos-raros: sem resposta, em andamento, sem passos, falha de leitura e trace muito grande (R-19 a R-22),
// e três desvios vistos na prévia: "Com erro N" (R-10), as cinco linhas com o botão do contexto (A-1) e a frase de lista vazia.
// Dados inventados ("Loja Aurora") pelas rotas mockadas de trace-na-ordem-cena.ts.
import type { Page } from "@playwright/test";
import { cena, ENTREGOU, ferramenta, io, msg, passosDe58, RECEBEU, TRACE_ID, trace } from "./trace-na-ordem-cena";
import { expect, test } from "./app";

const GRANDE = 5_310;
const pagina = (app: { url: (p: string) => string }, query = "") => app.url(`/traces/${TRACE_ID}${query}`);
const painel = (page: Page) => page.getByTestId("painel");
const passo = (page: Page, n: number) => page.locator(`[data-testid="passo"][data-id="f${n}"]`);
const linhas = (page: Page) => page.getByTestId("lista-passos").getByRole("option").count();
/** O número do primeiro e do último passo desenhados. */
const desenhados = (page: Page) => page.getByTestId("passo").evaluateAll((es) => [es[0], es[es.length - 1]].map((e) => Number(e!.getAttribute("data-id")!.slice(1))));

/** 5.310 passos; o único erro está no passo 5.000. O passo n tem o id `f<n>` e lê `passo-0000n.ts`. */
function passosGrandes() {
  const passos = Array.from({ length: GRANDE }, (_, i) => {
    const n = i + 1;
    return n === 5_000
      ? ferramenta(`f${n}`, n * 10, { tipo: "rodou", texto: "npm test" }, true, "Bash")
      : ferramenta(`f${n}`, n * 10, { tipo: "leu", arquivo: `passo-${String(n).padStart(5, "0")}.ts`, pasta: "src/vitrine" });
  });
  return { recebeu: RECEBEU, entregou: ENTREGOU, contexto: [], passos, total: GRANDE, ferramentas: GRANDE, erros: 1 };
}

async function abrirGrande(page: Page, url: string) {
  await page.setViewportSize({ width: 1272, height: 649 });
  await cena(page, { passos: passosGrandes() });
  await page.goto(url);
  await expect(page.getByTestId("passo").first()).toBeVisible();
}

test("TCR-1 (guarda): JUIZ só com contexto, trace em andamento e trace sem passos, cada um com a sua frase", async ({ page, start }) => {
  const app = await start();
  const vazio = { recebeu: null, entregou: null, contexto: [{ id: "e1", nome: "context", caracteres: 30 }], passos: [], total: 0, ferramentas: 0, erros: 0 };
  await cena(page, { passos: vazio, trace: { ...trace, papel: "juiz", errors: 0 }, io: () => ({ kind: "modelo", input: [msg("context", "Regras internas da Loja Aurora")], output: [] }) });
  await page.goto(pagina(app));
  await expect(page.locator('[data-bloco="entregou"]')).toContainText("Sem resposta registrada.");
  await expect(painel(page)).not.toContainText("Regras internas");
  await expect(page.getByRole("button", { name: /^Contexto do Orca \(30 caracteres\)$/ })).toHaveAttribute("aria-expanded", "false");
  await expect(page.getByText("Este agente ainda não fez nenhum passo.")).toBeVisible();

  await cena(page, { passos: passosDe58(), trace: { ...trace, status: "running" } });
  await page.reload();
  await expect(page.getByTestId("pilula-estado")).toContainText(/em andamento/i);
  await expect(page.locator('[data-bloco="entregou"] [data-testid="bloco-rotulo"]')).toHaveText("Última resposta");
});

test("TCR-2 (guarda): falha do trace, dos passos e do /io mostra a frase e 'Tentar de novo', que recupera sem perder a lista", async ({ page, start }) => {
  const app = await start();
  let falhasDoIo = 1;
  await cena(page, { io: (p) => (falhasDoIo-- > 0 ? "falha" : io(p)) });
  for (const rota of [`**/api/traces/${TRACE_ID}`, `**/api/traces/${TRACE_ID}/passos`]) {
    let falhas = 1;
    await page.route(rota, (route) => (falhas-- > 0 ? route.fulfill({ status: 500, json: { erro: "falha interna" } }) : route.fallback()));
  }
  await page.goto(pagina(app));
  const de_novo = page.getByRole("button", { name: "Tentar de novo" });
  await expect(page.getByText("Não foi possível ler este trace.")).toBeVisible();
  await de_novo.click();
  await expect(page.getByText("Não foi possível ler os passos deste trace.")).toBeVisible();
  await de_novo.click();
  await page.getByTestId("passo").first().click();
  await expect(painel(page).getByRole("alert")).toContainText("Não foi possível ler a entrada e a saída deste passo.");
  await expect(page.getByTestId("passo").first()).toBeVisible();
  await painel(page).getByRole("button", { name: "Tentar de novo" }).click();
  await expect(painel(page)).toContainText("Entrada do passo m1");
});

test("TCR-3 (guarda): com 5.310 passos a primeira tela sai em até 1 s, com no máximo 400 linhas, e a busca acha o passo 5.000", async ({ page, start }) => {
  const app = await start();
  await page.addInitScript(() => {
    const olha = new MutationObserver(() => {
      if (!document.querySelector('[data-testid="passo"]')) return;
      (window as unknown as { primeiraTela: number }).primeiraTela = performance.now();
      olha.disconnect();
    });
    olha.observe(document, { childList: true, subtree: true });
  });
  await abrirGrande(page, pagina(app));
  // a melhor de três aberturas: mede a página, e não a carga momentânea da máquina
  const tempos: number[] = [];
  for (let i = 0; i < 3; i++) {
    if (i > 0) await page.reload();
    await page.waitForFunction(() => "primeiraTela" in window);
    tempos.push(await page.evaluate(() => (window as unknown as { primeiraTela: number }).primeiraTela));
  }
  expect(Math.min(...tempos)).toBeLessThanOrEqual(1_000);
  expect(await linhas(page)).toBeLessThanOrEqual(400);
  await page.getByRole("button", { name: "Buscar nos passos" }).click();
  await page.getByRole("searchbox", { name: "Buscar nos passos" }).fill("npm test");
  await expect(page.getByTestId("passo")).toHaveCount(1);
  await expect(passo(page, 5_000)).toBeVisible();
});

test("TCR-4: 'Ir ao próximo erro' chega ao passo 5.000 sem passar de 400 linhas, e dali se vai aos passos de antes e de depois", async ({ page, start }) => {
  const app = await start();
  await abrirGrande(page, pagina(app));
  await page.getByRole("button", { name: "Ir ao próximo erro" }).click();
  await expect(passo(page, 5_000)).toHaveAttribute("aria-selected", "true");
  await expect(passo(page, 5_000)).toBeInViewport();
  expect(await linhas(page)).toBeLessThanOrEqual(400);
  const [primeiro] = await desenhados(page);
  await page.getByRole("button", { name: "Mostrar passos anteriores" }).click();
  await expect.poll(async () => (await desenhados(page))[0]).toBeLessThan(primeiro!);
  expect(await linhas(page)).toBeLessThanOrEqual(400);
});

test("TCR-5: o endereço do passo 5.000 abre com a linha dele à vista, sem passar de 400 linhas", async ({ page, start }) => {
  const app = await start();
  await abrirGrande(page, pagina(app, "?span=f5000"));
  await expect(passo(page, 5_000)).toHaveAttribute("aria-selected", "true");
  await expect(passo(page, 5_000)).toBeInViewport();
  expect(await linhas(page)).toBeLessThanOrEqual(400);
});

test("TCR-6: no trace grande as setas passam do último passo desenhado, End vai ao passo 5.310 e Home volta ao começo", async ({ page, start }) => {
  const app = await start();
  await abrirGrande(page, pagina(app));
  const [, ultimo] = await desenhados(page);
  await passo(page, ultimo!).click();
  await page.keyboard.press("ArrowDown");
  await expect(passo(page, ultimo! + 1)).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("ArrowDown");
  await expect(passo(page, ultimo! + 2)).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("End");
  await expect(passo(page, GRANDE)).toHaveAttribute("aria-selected", "true");
  await expect(passo(page, GRANDE)).toBeInViewport();
  expect(await linhas(page)).toBeLessThanOrEqual(400);
  await page.keyboard.press("Home");
  await expect(page.getByTestId("passo-todo")).toHaveAttribute("aria-selected", "true");
  await expect(passo(page, 1)).toBeInViewport();
  expect(await linhas(page)).toBeLessThanOrEqual(400);
});

test("TCR-7: 'Mostrar mais passos' avança na lista sem passar de 400 linhas", async ({ page, start }) => {
  const app = await start();
  await abrirGrande(page, pagina(app));
  for (let i = 0; i < 3; i++) {
    const [, antes] = await desenhados(page);
    await page.getByRole("button", { name: "Mostrar mais passos" }).click();
    await expect.poll(async () => (await desenhados(page))[1]).toBeGreaterThan(antes!);
    expect(await linhas(page)).toBeLessThanOrEqual(400);
  }
});

test("TCR-8: falha ao ler o contexto tem frase e 'Tentar de novo', nunca 'não registrado' nem um contexto pela metade", async ({ page, start }) => {
  const app = await start();
  let falhas = 1;
  await cena(page, {
    passos: { ...passosDe58(), contexto: [{ id: "e1", nome: "context", caracteres: 20 }, { id: "e2", nome: "context", caracteres: 20 }] },
    io: (p) => (p === "e2" && falhas-- > 0 ? "falha" : { kind: "modelo", input: [msg("context", `Contexto ${p} da Loja Aurora`)], output: [] }),
  });
  await page.goto(pagina(app));
  await page.getByRole("button", { name: /^Contexto do Orca/ }).click();
  await expect(painel(page).getByRole("alert")).toContainText("Não foi possível ler o contexto.");
  await expect(painel(page)).not.toContainText("Contexto e1 da Loja Aurora");
  await expect(page.getByTestId("passo").first()).toBeVisible();
  await painel(page).getByRole("button", { name: "Tentar de novo" }).click();
  await expect(painel(page)).toContainText("Contexto e1 da Loja Aurora");
  await expect(painel(page)).toContainText("Contexto e2 da Loja Aurora");
});

test("TCR-9: o filtro diz 'Com erro N', com o número de erros do cabeçalho", async ({ page, start }) => {
  const app = await start();
  const p = passosDe58();
  p.erros = 2;
  (p.passos[11]!.filhos as unknown[])[0] = ferramenta("f12-1", 60_000, { tipo: "rodou", texto: "npm run build" }, true, "Bash");
  await cena(page, { passos: p });
  await page.goto(pagina(app));
  await expect(page.getByTestId("pilula-erros")).toContainText("2");
  await page.getByRole("button", { name: "Com erro 2", exact: true }).click();
  await expect(page.getByTestId("passo")).toHaveCount(2);
});

test("TCR-10: a 1272 × 649, com o cabeçalho cheio, o caminho de quatro passos e o botão do contexto, cada texto tem 5 linhas inteiras e há 10 linhas de passo à vista", async ({ page, start }) => {
  const app = await start();
  await page.setViewportSize({ width: 1272, height: 649 });
  await cena(page, {
    passos: { ...passosDe58(), contexto: [{ id: "e1", nome: "context", caracteres: 5_000 }] },
    trace: { ...trace, name: "Vitrine nova da Loja Aurora com preços, estoque e fotos dos produtos da estação", especialista: "agentspec:python:python-developer" },
  });
  // registrada depois da cena: vale no lugar do caminho curto dela
  const passoDoCaminho = (tipo: string, nome: string) => ({ tipo, nome, href: "/traces" });
  await page.route("**/api/caminho?*", (route) =>
    route.fulfill({ json: { abas: null, passos: [passoDoCaminho("factory", "Factory da Loja Aurora"), passoDoCaminho("tarefa", "Vitrine nova"), passoDoCaminho("execucao", "Execução da manhã"), passoDoCaminho("trace", "Agente da Loja Aurora")] } }));
  await page.goto(pagina(app));
  await expect(page.getByTestId("caminho")).toContainText("Execução da manhã");
  await expect(page.getByRole("button", { name: /^Contexto do Orca/ })).toBeVisible();
  for (const bloco of ["recebeu-tarefa", "entregou"]) {
    const texto = page.locator(`[data-bloco="${bloco}"] [data-testid="bloco-texto"]`);
    await expect.poll(() => texto.evaluate((e) => e.getBoundingClientRect().height), { message: bloco }).toBe(5 * 22);
  }
  expect(await page.getByTestId("botoes-painel").evaluate((e) => e.getBoundingClientRect().bottom <= e.closest('[data-testid="painel"]')!.getBoundingClientRect().bottom)).toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight)).toBe(true);
  const inteiras = await page.getByTestId("lista-passos").evaluate((lista) => {
    const l = lista.getBoundingClientRect();
    return [...lista.querySelectorAll('[role="option"]')].filter((e) => e.getBoundingClientRect().top >= l.top && e.getBoundingClientRect().bottom <= l.bottom).length;
  });
  expect(inteiras).toBeGreaterThanOrEqual(10);
});

test("TCR-11: 'Este agente ainda não fez nenhum passo.' fica dentro da caixa da lista", async ({ page, start }) => {
  const app = await start();
  await cena(page, { passos: { recebeu: RECEBEU, entregou: ENTREGOU, contexto: [], passos: [], total: 0, ferramentas: 0, erros: 0 } });
  await page.goto(pagina(app));
  const frase = page.getByText("Este agente ainda não fez nenhum passo.");
  await expect(frase).toBeVisible();
  const caixa = (await page.getByTestId("lista-passos").boundingBox())!;
  const texto = (await frase.boundingBox())!;
  expect(texto.y).toBeGreaterThanOrEqual(caixa.y);
  expect(texto.y + texto.height).toBeLessThanOrEqual(caixa.y + caixa.height);
});
