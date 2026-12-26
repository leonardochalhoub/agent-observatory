// F19 ultimas-operacoes: as 10 últimas à vista, filtros no próprio card e "Ver tudo" em páginas de 50, na mesma conta do período.
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { type App, expect, test } from "./app";

const card = (page: Page) => page.getByTestId("finops-operacoes");
const linhas = (page: Page) => card(page).locator("tbody tr");
const nomes = (page: Page) => card(page).locator("tbody th a");
const conta = (page: Page) => card(page).getByTestId("operacoes-soma");
const lista = (page: Page, nome: string) => card(page).getByRole("combobox", { name: nome });
const busca = (page: Page) => card(page).getByPlaceholder("título ou projeto");
const botao = (page: Page, nome: string | RegExp) => card(page).getByRole("button", { name: nome, exact: typeof nome === "string" });
const real = (nano: number) => `≈ US$ ${(nano / 1e9).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** A operação `i`: uma por minuto, a 1 a mais recente; custa i dólares. */
const op = (i: number, x: object = {}) => ({
  id: 9000 + i, agente: `agente-${i}`, titulo: `Tarefa ${String(i).padStart(3, "0")}`, quando: new Date(Date.UTC(2026, 11, 10, 15, 0) - i * 60_000).toISOString(), projeto: "loja", papel: "worker",
  modelos: ["claude-haiku-5-5"], cobranca: "subscription", tokens: 1000 * i, nanoUsd: i * 1e9, missing: 0, calls: 2, ...x,
});
type Op = ReturnType<typeof op> & { porModelo?: object };

/** O período com estas operações; o total da página é a soma delas. `falha` faz a lista responder com erro enquanto for verdadeiro. */
async function cena(page: Page, porPeriodo: Record<string, Op[]>, falha = { ligada: false }) {
  const pedidos: string[] = [];
  let atual: Op[] = [];
  await page.route(/\/api\/finops\?/, async (route) => {
    const q = new URL(route.request().url()).searchParams;
    if (q.get("more") === "operacoes") {
      pedidos.push(q.toString());
      return falha.ligada ? route.fulfill({ status: 500, json: {} }).catch(() => {}) : route.fulfill({ json: { rows: atual } }).catch(() => {});
    }
    atual = porPeriodo[q.get("period") ?? ""] ?? porPeriodo.mes!;
    const soma = (f: (o: Op) => number) => atual.reduce((s, o) => s + f(o), 0);
    const body = await (await route.fetch()).json();
    body.total = { ...body.total, nanoUsd: atual.some((o) => o.nanoUsd !== null) ? soma((o) => o.nanoUsd ?? 0) : null, missing: soma((o) => o.missing), calls: soma((o) => o.calls), agents: atual.length };
    await route.fulfill({ json: body }).catch(() => {});
  });
  return pedidos;
}
const abrir = async (page: Page, app: App) => {
  await page.goto(app.url("/finops"));
  await expect(card(page)).toBeVisible();
};

test("UO-1: com o servidor de verdade, abre com as 10 mais recentes, na conta do período, e cada uma leva à sua execução", async ({ page, start }) => {
  const app = await start();
  // a página abre em Semana (padrão desde 886e40e7): a conta é da mesma semana
  const { rows } = await app.json("/api/finops?period=semana&more=operacoes");
  const { total } = await app.json("/api/finops?period=semana");
  expect(rows.length).toBeGreaterThan(10);
  const pedidos: string[] = [];
  page.on("request", (r) => r.url().includes("more=operacoes") && pedidos.push(r.url()));
  await abrir(page, app);
  await expect(card(page).getByRole("heading", { name: "Últimas operações" })).toBeVisible();
  await expect(nomes(page)).toHaveText(rows.slice(0, 10).map((o: Op) => o.titulo));
  await expect(conta(page)).toContainText(`10 de ${rows.length} · ${real(total.nanoUsd)} no período`);
  expect(pedidos, "a lista vem uma vez só").toHaveLength(1);
  await expect(page.getByTestId("finops-tabela-agent"), "a tabela por agente deu lugar a esta").toHaveCount(0);
  const destino = `/?run=${rows[0].id}`;
  await expect(nomes(page).first()).toHaveAttribute("href", destino);
  await nomes(page).first().click();
  await page.waitForURL((u) => u.search === `?run=${rows[0].id}`);
});

test("UO-2: busca, projeto, papel e ordem valem juntos, a conta acompanha, e Limpar filtros volta tudo e devolve o foco à busca", async ({ page, start }) => {
  const app = await start();
  const ops = Array.from({ length: 40 }, (_, i) => op(i + 1, { ...(i % 2 && { projeto: "agenda" }), ...(i % 4 === 1 && { papel: "juiz", titulo: `Revisão ${i + 1}` }) }));
  await cena(page, { mes: ops });
  await abrir(page, app);
  const total = real(820e9);
  await expect(conta(page)).toHaveText(`10 de 40 · ${total} no período`);
  await expect(botao(page, "Limpar filtros")).toHaveCount(0);
  await busca(page).pressSequentially("revisao");
  await expect(busca(page), "digitar não perde o campo").toBeFocused();
  await expect(conta(page)).toHaveText(`10 de 10 · ${real(200e9)} neste filtro · ${total} no período`);
  await lista(page, "Ordem").selectOption("caras");
  await expect(nomes(page).first()).toHaveText("Revisão 38");
  await lista(page, "Papel").selectOption("worker");
  await expect(card(page)).toContainText("Nenhuma operação passa nesses filtros.");
  await expect(linhas(page)).toHaveCount(0);
  await busca(page).fill("");
  await lista(page, "Projeto").selectOption("agenda");
  await expect(conta(page)).toHaveText(`10 de 10 · ${real(220e9)} neste filtro · ${total} no período`);
  await botao(page, "Limpar filtros").click();
  await expect(busca(page)).toBeFocused();
  for (const nome of ["Projeto", "Papel"]) await expect(lista(page, nome)).toHaveValue("");
  await expect(conta(page)).toHaveText(`10 de 40 · ${total} no período`);
  await expect(lista(page, "Ordem"), "a ordem não é filtro").toHaveValue("caras");
});

test("UO-3: filtro com uma opção só não aparece; falta de custo é dita na linha e na conta, e só então há como tirá-la", async ({ page, start }) => {
  const app = await start();
  const ops = [op(1), op(2, { nanoUsd: null, missing: 3 }), op(3, { missing: 1 })];
  await cena(page, { mes: ops, semana: [op(1), op(2)] });
  await abrir(page, app);
  await page.getByTestId("periodo-mes").click(); // os dados do teste são do Mês; a página abre em Semana
  await expect(card(page).getByRole("combobox")).toHaveCount(1);
  await expect(linhas(page).nth(1).locator("td").last()).toHaveText("custo não calculado");
  await expect(linhas(page).nth(1).locator("td").last().locator("[title]")).toHaveAttribute("title", "falta o custo de 3 chamadas");
  await expect(linhas(page).nth(2).locator("td").last()).toHaveText(`parcial ${real(3e9)}`);
  await expect(conta(page)).toHaveText(`3 de 3 · ${real(4e9)} no período (1 sem custo calculado)`);
  await card(page).getByLabel("Só com custo calculado").check();
  await expect(conta(page)).toHaveText(`2 de 2 · ${real(4e9)} neste filtro · ${real(4e9)} no período`);
  await expect(card(page).getByText("sem dado")).toHaveCount(0);
  await page.getByTestId("periodo-semana").click();
  await expect(conta(page)).toContainText(real(3e9));
  await expect(card(page).getByLabel("Só com custo calculado"), "nenhuma sem custo: o filtro some").toHaveCount(0);
});

test("UO-4: 10, 25, 50 e Ver tudo em páginas de 50; Voltar e Esc retornam às primeiras com o foco no botão que abriu", async ({ page, start }) => {
  const app = await start();
  await cena(page, { mes: Array.from({ length: 120 }, (_, i) => op(i + 1)) });
  await abrir(page, app);
  await expect(botao(page, "10")).toHaveAttribute("aria-pressed", "true");
  for (const n of [25, 50]) {
    await botao(page, String(n)).click();
    await expect(linhas(page)).toHaveCount(n);
  }
  await botao(page, "10").click();
  await botao(page, "Ver tudo (120)").click();
  await expect(linhas(page)).toHaveCount(50);
  await expect(conta(page)).toContainText("1–50 de 120");
  await expect(botao(page, "← Voltar às 10 primeiras")).toBeFocused();
  await expect(botao(page, "Anterior")).toBeDisabled();
  await botao(page, "Próxima").click();
  await expect(nomes(page).first()).toHaveText("Tarefa 051");
  await botao(page, "Próxima").click();
  await expect(conta(page)).toContainText("101–120 de 120");
  await expect(linhas(page)).toHaveCount(20);
  await expect(botao(page, "Próxima")).toBeDisabled();
  await lista(page, "Ordem").selectOption("caras");
  await expect(conta(page), "mudar a ordem volta à primeira página").toContainText("1–50 de 120");
  await botao(page, "← Voltar às 10 primeiras").click();
  await expect(linhas(page)).toHaveCount(10);
  await expect(botao(page, "Ver tudo (120)")).toBeFocused();
  await botao(page, "Ver tudo (120)").click();
  await busca(page).fill("tarefa 0");
  await page.keyboard.press("Escape");
  await expect(botao(page, "← Voltar às 10 primeiras"), "com texto na busca, Esc é do campo").toBeVisible();
  await busca(page).fill("");
  await page.keyboard.press("Escape");
  await expect(linhas(page)).toHaveCount(10);
});

test("UO-5: com um modelo escolhido, a linha e a conta são só a parte dele, e a fonte também", async ({ page, start }) => {
  const app = await start();
  const parte = (nanoUsd: number, tokens: number) => ({ nanoUsd, tokens, missing: 0, calls: 1 });
  await cena(page, { mes: [op(1), op(9, { modelos: ["claude-opus-5-5", "claude-haiku-5-5"], porModelo: { "claude-opus-5-5": parte(7e9, 700), "claude-haiku-5-5": parte(2e9, 200) } })] });
  await abrir(page, app);
  await expect(conta(page)).toHaveText(`2 de 2 · ${real(10e9)} no período`);
  await lista(page, "Modelo").selectOption("claude-opus-5-5");
  await expect(conta(page)).toHaveText(`1 de 1 · ${real(7e9)} neste filtro · ${real(10e9)} no período`);
  await expect(linhas(page).locator("td.numero")).toHaveText(["700", real(7e9)]);
  await expect(linhas(page).getByTitle("a operação também usou claude-haiku-5-5")).toHaveText("Opus 5.5");
  const pedido = page.waitForRequest(/\/api\/provenance\?/);
  await linhas(page).locator("td").last().locator("[data-metric]").click();
  const q = new URL((await pedido).url()).searchParams;
  expect([q.get("agent"), q.get("model"), q.get("field")]).toEqual(["agente-9", "claude-opus-5-5", "usd"]);
  await lista(page, "Modelo").selectOption("claude-haiku-5-5");
  await expect(conta(page)).toHaveText(`2 de 2 · ${real(3e9)} neste filtro · ${real(10e9)} no período`);
});

test("UO-6: as escolhas seguem de um período para o outro; a que não existe no novo não filtra nada e volta com ele", async ({ page, start }) => {
  const app = await start();
  const mes = Array.from({ length: 30 }, (_, i) => op(i + 1, i % 2 ? { projeto: "agenda" } : {}));
  await cena(page, { mes, semana: [op(1), op(2, { projeto: "outro" })] });
  await abrir(page, app);
  await page.getByTestId("periodo-mes").click(); // os dados do teste são do Mês; a página abre em Semana
  await botao(page, "25").click();
  await lista(page, "Ordem").selectOption("caras");
  await lista(page, "Projeto").selectOption("agenda");
  await expect(conta(page)).toContainText("15 de 15");
  await page.getByTestId("periodo-semana").click();
  await expect(lista(page, "Projeto")).toHaveValue("");
  await expect(conta(page)).toHaveText(`2 de 2 · ${real(3e9)} no período`);
  await expect(nomes(page)).toHaveText(["Tarefa 002", "Tarefa 001"]);
  await page.getByTestId("periodo-mes").click();
  await expect(lista(page, "Projeto")).toHaveValue("agenda");
  await expect(conta(page)).toContainText("15 de 15");
});

test("UO-7: período vazio diz isso; lista que não carrega diz isso, com Tentar de novo, e o resto da página segue", async ({ page, start }) => {
  const app = await start();
  const falha = { ligada: true };
  await cena(page, { mes: [op(1), op(2)], semana: [] }, falha);
  await abrir(page, app);
  await expect(card(page)).toContainText("Não foi possível carregar as operações.");
  await expect(page.getByTestId("finops-total")).toBeVisible();
  falha.ligada = false;
  await botao(page, "Tentar de novo").click();
  await page.getByTestId("periodo-mes").click(); // os dados do teste são do Mês; a página abre em Semana
  await expect(linhas(page)).toHaveCount(2);
  await page.getByTestId("periodo-semana").click();
  await expect(card(page)).toContainText("Nenhuma execução neste período.");
  await expect(card(page).locator("table, select, input")).toHaveCount(0);
});

test("UO-8: a 1248, 984 e 390, nos dois temas: nada sai do card, números à direita, nome longo inteiro, também no title, contraste e alvos", async ({ browser, start }) => {
  test.setTimeout(90_000);
  const app = await start();
  const LONGO = "Um pedido com um título muito comprido, que não cabe em uma linha só e por isso precisa quebrar em outra sem empurrar o valor";
  const ops = [op(1, { titulo: LONGO, projeto: "um-projeto-com-nome-bem-comprido-para-a-coluna", tokens: 9_876_543_210, nanoUsd: 123_456e9 }), op(2, { nanoUsd: null, missing: 2, papel: "juiz" }), op(3, { modelos: ["gpt-6.3-astra"], cobranca: "unknown" }), ...Array.from({ length: 20 }, (_, i) => op(i + 4))];
  await Promise.all((["light", "dark"] as const).flatMap((tema) => [1248, 984, 390].map(async (w) => {
    const context = await browser.newContext({ colorScheme: tema, viewport: { width: w, height: 790 } });
    const page = await context.newPage();
    await cena(page, { mes: ops });
    await abrir(page, app);
    await expect(linhas(page)).toHaveCount(10);
    const r = `${tema} ${w}`;
    const largos = () => page.evaluate(() => (document.documentElement.scrollWidth <= innerWidth ? [] : [...document.querySelectorAll<HTMLElement>("body *")].filter((e) => e.checkVisibility() && e.getBoundingClientRect().right > innerWidth + 0.5).map((e) => `${e.tagName}.${e.getAttribute("class")} ${Math.round(e.getBoundingClientRect().right)}: ${(e.textContent ?? "").slice(0, 40)}`)));
    await expect.poll(largos, `${r}: quem alarga a página`).toEqual([]);
    const m = await card(page).evaluate((c) => {
      const [fora, caixa] = [c.getBoundingClientRect(), (e: Element) => e.getBoundingClientRect()];
      const nome = c.querySelector<HTMLElement>("tbody th a")!;
      const irmaos = [...c.parentElement!.children], daqui = irmaos.slice(irmaos.indexOf(c));
      // a beirada do texto: o botão do número tem margem negativa, e a caixa dele passa do texto
      const texto = (e: Element) => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect(); };
      const valores = [...c.querySelectorAll("tbody tr")].map((l) => texto(l.querySelector("td:last-child > :last-child")!).right);
      return {
        saem: [...c.querySelectorAll("*")].filter((e) => e.checkVisibility() && caixa(e).right > fora.right + 0.5).length,
        cortado: nome.scrollWidth > nome.clientWidth, title: nome.title,
        desalinho: Math.max(...valores) - Math.min(...valores),
        baixos: [...c.querySelectorAll('select, input[type="search"], button:not(.num)')].filter((e) => caixa(e).height < (innerWidth < 900 ? 44 : 24) - 0.5).length,
        cabecalho: [...c.querySelectorAll("thead th")].filter((e) => e.checkVisibility()).length,
        // os blocos de baixo ficam à mesma distância que os outros cards da página
        respiros: [...new Set(daqui.slice(1).map((e, i) => Math.round(caixa(e).top - caixa(daqui[i]!).bottom)))],
      };
    });
    expect(m, r).toMatchObject({ saem: 0, cortado: false, title: LONGO, baixos: 0, cabecalho: w < 900 ? 0 : 6, respiros: [16] });
    expect(m.desalinho, `${r}: valores na mesma beirada`).toBeLessThanOrEqual(1);
    // no celular, a segunda linha de cada operação diz quando, onde, com que modelo e quantos tokens; o modelo não some
    if (w < 900) await expect(linhas(page).nth(2).locator("th > span")).toHaveText(/^10\/12 11:57.*loja.*gpt-6\.3-astra.*3\smil\stokens$/);
    const { violations } = await new AxeBuilder({ page }).include('[data-testid="finops-operacoes"]').withRules(["color-contrast", "label", "select-name", "button-name", "table-duplicate-name", "td-headers-attr", "empty-table-header"]).analyze();
    expect(violations.flatMap((v) => v.nodes.map((n) => `${v.id}: ${n.html}`)), r).toEqual([]);
    await context.close();
  })));
});
