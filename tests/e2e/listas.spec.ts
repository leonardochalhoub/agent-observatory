// Folha B listas-tela (tarefa 243): cada cartão e cada parte com lista abre a lista com o mesmo número, o mesmo período
// e a mesma factory; "Ver a fonte" é irmão do link; o rodapé da lista é o total do cartão. Dados fictícios (fixtures do servidor).
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Page } from "@playwright/test";
import { type App, expect, type StartOpts, test } from "./app";
import { abreTelaEm } from "./idioma-tela";

const cartao = (page: Page, id: "custo" | "tarefas" | "execucoes" | "aceite") => page.getByTestId(`indicador-${id}`);
const numero = (page: Page, id: "custo" | "tarefas" | "execucoes" | "aceite") => cartao(page, id).locator(".indicador-numero");
const bloco = (page: Page, id: "agentes" | "bots" | "aberto" | "conversas" | "total" | "semVinculo") => page.getByTestId(`tempo-${id}`);
const numeroDaParte = (page: Page, id: "agentes" | "bots" | "aberto" | "conversas" | "total" | "semVinculo") => bloco(page, id).locator(".tempo-numero");
const lista = (page: Page) => page.getByTestId("lista");
const rodape = (page: Page) => page.getByTestId("total-lista");
/** O número do cartão, sem o botão "Ver a fonte" que fica dentro de `.indicador-numero`. */
const textoDoNumero = (page: Page, id: "custo" | "tarefas" | "execucoes" | "aceite") =>
  numero(page, id).evaluate((el) => [...el.childNodes].filter((n) => n.nodeType === Node.TEXT_NODE || (n as HTMLElement).tagName === "A").map((n) => n.textContent).join("").trim());
const semRolagemDeLado = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

/** Factories inventadas (Aurora e Brisa) nos repositórios das fixtures, como em factory-no-painel.spec.ts. */
function comFactories(start: (o?: StartOpts) => Promise<App>): Promise<App> {
  let arquivo = "";
  const env: Record<string, string> = {};
  return start({
    env,
    prepare: (dir: string) => {
      arquivo = join(dir, "factories.yaml");
      writeFileSync(arquivo, "- id: aurora\n  nome: Factory Aurora\n  resumo: Inventada.\n  repos: [f-tree]\n- id: brisa\n  nome: Factory Brisa\n  resumo: Inventada.\n  repos: [f-brisa]\n");
      env.OBS_FACTORIES = arquivo;
    },
  });
}

/** A factory com trabalho no mês, pelo próprio `/api/dashboard` (nenhum id inventado). */
async function fabricaComTrabalho(app: { json: (u: string) => Promise<any> }): Promise<string> {
  const d = await app.json("/api/dashboard?periodo=mes");
  const ids = Object.keys(d.porFactory ?? {}).filter((f) => f !== "sem-factory" && d.porFactory[f].execucoes.total > 0);
  expect(ids.length, "a fixture tem factory com trabalho no mês").toBeGreaterThan(0);
  return ids[0]!;
}

test("LT-1: cada cartão com lista tem o número como link para /lista/<tipo>, com o período e a factory do endereço", async ({ page, start }) => {
  const app = await comFactories(start);
  const f = await fabricaComTrabalho(app);
  await page.goto(app.url(`/?periodo=mes&factory=${f}`));
  await expect(numero(page, "execucoes")).toHaveText(/\d/);
  const esperado = { custo: "/lista/custo", execucoes: "/lista/agentes", tarefas: "/lista/tarefas", aceite: "/lista/aceite" } as const;
  for (const [id, caminho] of Object.entries(esperado) as [keyof typeof esperado, string][]) {
    // sem número ("–", sem etapas no período) não há lista para abrir (B-11): sem link
    if ((await textoDoNumero(page, id)) === "–") {
      await expect(numero(page, id).getByRole("link"), `${id}: sem número, sem link`).toHaveCount(0);
      continue;
    }
    const link = numero(page, id).getByRole("link");
    await expect(link, `${id}: link do número`).toHaveAttribute("href", new RegExp(`${caminho}\\?.*periodo=mes.*factory=${f}`));
  }
});

test("LT-2: o rodapé de cada lista é o total do cartão de origem, por período e por factory (colisao, real)", async ({ page, start }) => {
  const app = await comFactories(start);
  const f = await fabricaComTrabalho(app);
  for (const periodo of ["semana", "mes"] as const) {
    for (const factory of [null, f] as const) {
      const sufixo = `?periodo=${periodo}${factory ? `&factory=${factory}` : ""}`;
      await page.goto(app.url(`/${sufixo}`));
      await expect(numero(page, "execucoes")).toHaveText(/\d/);
      await expect(numero(page, "aceite")).toHaveText(/%|–/);
      const cards = {
        custo: (await textoDoNumero(page, "custo")).replace(/^≈\s*/, ""),
        agentes: await textoDoNumero(page, "execucoes"),
        tarefas: await textoDoNumero(page, "tarefas"),
        aceite: await textoDoNumero(page, "aceite"),
      };
      const caso = `${periodo} ${factory ?? "todas"}`;
      // custo: a lista de custo e a de agentes são as mesmas linhas de sessão, cada uma com o seu cartão (colisao)
      await numero(page, "custo").getByRole("link").click();
      await expect(lista(page), caso).toBeVisible();
      await expect(rodape(page), `${caso} custo`).toContainText(`Total: ${cards.agentes} sessões · `);
      await expect(rodape(page), `${caso} custo`).toContainText(cards.custo);
      await page.goBack();
      await numero(page, "execucoes").getByRole("link").click();
      await expect(rodape(page), `${caso} agentes`).toContainText(`Total: ${cards.agentes} sessões`);
      await page.goBack();
      await numero(page, "tarefas").getByRole("link").click();
      await expect(rodape(page), `${caso} tarefas`).toContainText(`Total: ${cards.tarefas} tarefas`);
      await page.goBack();
      if (cards.aceite !== "–") {
        await numero(page, "aceite").getByRole("link").click();
        const [a, t] = (await rodape(page).textContent())!.match(/Total: (\d+) de (\d+) aceitas/)!.slice(1).map(Number);
        expect(`${Math.round((a! / t!) * 100)}%`, `${caso} aceite`).toBe(cards.aceite);
        await page.goBack();
      }
    }
  }
});

test("LT-3: partes com lista abrem horas; aberto nunca tem link e bots sem atividade com factory não têm link (B-2)", async ({ page, start }) => {
  const app = await comFactories(start);
  const f = await fabricaComTrabalho(app);
  await page.goto(app.url("/?periodo=mes"));
  await expect(numeroDaParte(page, "agentes")).toHaveText(/\d/);
  await expect(numeroDaParte(page, "agentes").getByRole("link")).toHaveAttribute("href", /\/lista\/horas\?.*parte=agentes/);
  await expect(numeroDaParte(page, "bots").getByRole("link")).toHaveAttribute("href", /\/lista\/horas\?.*parte=bots/);
  await expect(bloco(page, "aberto").getByRole("link")).toHaveCount(0);
  await expect(bloco(page, "aberto")).toContainText("sem lista com este número ainda");
  await page.goto(app.url(`/?periodo=mes&factory=${f}`));
  await expect(numeroDaParte(page, "bots")).toHaveText("–");
  await expect(numeroDaParte(page, "bots").getByRole("link")).toHaveCount(0);
  await numeroDaParte(page, "agentes").getByRole("link").click();
  await expect(lista(page)).toBeVisible();
  await expect(rodape(page)).toContainText(/Total: (<\s?1|[\d.,]+) h/);
});

test("LT-15: A-5: cartões e listas pelo caminho normal reproduzem as mesmas horas e custos, com e sem factory", async ({ page, start }) => {
  const app = await comFactories(start);
  const f = await fabricaComTrabalho(app);
  for (const factory of [null, f] as const) {
    const query = new URLSearchParams({ periodo: "mes", ...(factory ? { factory } : {}) });
    const sufixo = `?${query}`;
    await page.goto(app.url(`/${sufixo}`));
    const d = await app.json(`/api/dashboard${sufixo}`);
    const esperado = d.origens;
    await expect(bloco(page, "aberto").getByRole("link")).toHaveCount(0);
    const pares = [["agentes", "agentes"], ["conversas", "conversas"], ["total", "total"], ["semVinculo", "semVinculo"]] as const;
    for (const [parte, card] of pares) {
      const link = page.getByTestId(`tempo-${card}`).getByRole("link");
      await expect(link, `${parte}: link do cartão`).toHaveAttribute("href", new RegExp(`/lista/horas\\?.*parte=${parte}`));
      const params = new URL(app.url(await link.getAttribute("href")!)).searchParams;
      expect(params.get("periodo")).toBe("mes");
      if (parte === "semVinculo" && factory) expect(params.has("factory")).toBe(false);
      else expect(params.get("factory")).toBe(factory);
      const href = await link.getAttribute("href");
      await page.goto(app.url(href!));
      const parcela = parte === "conversas" && !factory
        ? { ms: esperado.conversasVinculadas.ms + esperado.semVinculo.ms, custoCentavos: esperado.conversasVinculadas.custoCentavos === null || esperado.semVinculo.custoCentavos === null ? null : esperado.conversasVinculadas.custoCentavos + esperado.semVinculo.custoCentavos }
        : parte === "semVinculo" ? esperado.semVinculo : parte === "conversas" ? esperado.conversasVinculadas : esperado[parte];
      const horas = await numeroDaParte(page, card as any).innerText();
      const cartaoHoras = await numeroDaParte(page, card as any).innerText();
      await expect(rodape(page), `${factory ?? "todas"}/${parte} horas`).toContainText(`Total: ${horas.replace(/\D/g, "")} h`);
      expect(cartaoHoras).toBe(horas);
      const custo = parcela.custoCentavos === null ? "custo não calculado" : new Intl.NumberFormat("pt-BR", { style: "currency", currency: "USD" }).format(parcela.custoCentavos / 100);
      await expect(rodape(page), `${factory ?? "todas"}/${parte} custo`).toContainText(custo);
      await page.goto(app.url(`/${sufixo}`));
    }
  }
  await page.goto(app.url("/lista/horas?parte=bots&periodo=mes"));
  await expect(lista(page)).toBeVisible(); // compatibilidade do endereço antigo
});

test("LT-4: \"Ver a fonte\" está em todo número com lista e é irmão do link, nunca filho dele (B-3)", async ({ page, start }) => {
  const app = await comFactories(start);
  await page.goto(app.url("/?periodo=mes"));
  await expect(numero(page, "execucoes")).toHaveText(/\d/);
  for (const id of ["custo", "execucoes"] as const) {
    const botao = cartao(page, id).getByTestId("ver-fonte");
    await expect(botao, `${id}: Ver a fonte`).toBeVisible();
    expect(await botao.evaluate((e) => e.closest("a") === null), `${id}: o botão não está dentro do link`).toBe(true);
  }
  for (const id of ["agentes", "bots", "aberto"] as const) {
    const botao = bloco(page, id).getByTestId("ver-fonte");
    await expect(botao, `${id}: Ver a fonte`).toBeVisible();
    expect(await botao.evaluate((e) => e.closest("a") === null), `${id}: o botão não está dentro do link`).toBe(true);
  }
  await cartao(page, "custo").getByTestId("ver-fonte").click();
  await expect(page.getByTestId("provenance")).toContainText("Regra: Equivalente em API");
});

test("LT-5: o cabeçalho da lista tem a volta com período e factory, o título, o \"Ver a fonte\" e a origem (B-4, B-6)", async ({ page, start }) => {
  const app = await comFactories(start);
  const f = await fabricaComTrabalho(app);
  await page.goto(app.url(`/lista/custo?periodo=mes&factory=${f}`));
  await expect(lista(page)).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(lista(page).getByTestId("ver-fonte")).toBeVisible();
  await expect(page.getByTestId("lista-origem")).toContainText("Equivalente em API");
  await expect(page.getByTestId("lista-voltar")).toHaveAttribute("href", new RegExp(`periodo=mes.*factory=${f}`));
  await page.getByTestId("lista-voltar").click();
  await expect(page).toHaveURL(new RegExp(`/\\?.*periodo=mes.*factory=${f}`));
  await expect(page.getByTestId("indicador-custo")).toBeVisible();
});

test("LT-6: tipo ou parte que não existe diz \"Esta lista não existe.\" e não chama a lista (entrada)", async ({ page, start }) => {
  const app = await comFactories(start);
  for (const caminho of ["/lista/nada?periodo=mes", "/lista/horas?periodo=mes", "/lista/horas?parte=outra&periodo=mes"]) {
    await page.goto(app.url(caminho));
    await expect(page.getByTestId("lista-inexistente"), caminho).toBeVisible();
    await expect(page.getByTestId("lista-inexistente"), caminho).toContainText("Esta lista não existe.");
  }
});

test("LT-7: endereço sem período nem factory abre com semana e \"Todas as factories\", como o Dashboard (legado)", async ({ page, start }) => {
  const app = await comFactories(start);
  await page.goto(app.url("/lista/custo"));
  await expect(lista(page)).toBeVisible();
  await expect(page.getByTestId("lista-sub")).toContainText("semana");
  await expect(page.getByTestId("lista-sub")).toContainText("Todas as factories");
});

test("LT-8: sem número, o cartão não é link (tempo): o link aparece quando o número chega", async ({ page, start }) => {
  const app = await comFactories(start);
  let falha = true;
  await page.route(/\/api\/dashboard\?/, (route) => (falha ? route.fulfill({ status: 500, body: "{}" }) : route.continue()));
  await page.goto(app.url("/?periodo=mes"));
  await expect(cartao(page, "custo")).toBeVisible();
  await expect(numero(page, "custo").getByRole("link")).toHaveCount(0);
  falha = false;
  await page.reload();
  await expect(numero(page, "custo").getByRole("link")).toHaveCount(1);
});

test("LT-9: Tarefas e Aceitas têm \"Ver a fonte\" com a regra da amostra e a nota de origem, sem registros de chamada (B-3, P-1)", async ({ page, start }) => {
  const app = await comFactories(start);
  await page.goto(app.url("/?periodo=mes"));
  await expect(numero(page, "tarefas")).toHaveText(/\d/);
  const regras = { tarefas: "Regra: Cartões da coluna Concluída com término no período", aceite: "Regra: Primeira tentativa de cada folha no período, aceita ou não" } as const;
  for (const id of ["tarefas", "aceite"] as const) {
    await cartao(page, id).getByTestId("ver-fonte").click();
    await expect(page.getByTestId("provenance"), id).toContainText(regras[id]);
    await expect(page.getByTestId("provenance"), id).toContainText("As linhas estão na lista");
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("provenance"), id).toHaveCount(0);
  }
});

test("LT-10: os textos da lista e o link de volta saem no idioma escolhido, sem o banner de proposta (B-7, B-9)", async ({ browser, start }) => {
  const app = await comFactories(start);
  for (const [i, volta, total] of [
    ["en", "← Back to Dashboard", "Total:"],
    ["es", "← Volver al Dashboard", "Total:"],
  ] as const) {
    const page = await abreTelaEm(browser, app.url("/lista/custo?periodo=mes"), i, { pronta: (p) => expect(p.getByTestId("total-lista")).toBeVisible() });
    await expect(page.getByTestId("lista-voltar")).toContainText(volta);
    await expect(page.getByTestId("total-lista")).toContainText(total);
    await expect(page.getByText("Proposta", { exact: false })).toHaveCount(0);
    await page.context().close();
  }
});

test("LT-11: lista que não carrega mostra \"Tentar de novo\" e nenhum total zero (falha, B-11)", async ({ page, start }) => {
  const app = await comFactories(start);
  await page.route(/\/api\/lista\?/, (route) => route.fulfill({ status: 500, body: "{}" }));
  await page.goto(app.url("/lista/custo?periodo=mes"));
  await expect(page.getByRole("button", { name: "Tentar de novo" })).toBeVisible();
  await expect(page.getByTestId("total-lista")).toHaveCount(0);
});

test("LT-12: a lista no celular (390 px) não rola para o lado e o \"Ver a fonte\" tem 44 px de altura (B-7)", async ({ page, start }) => {
  const app = await comFactories(start);
  await page.setViewportSize({ width: 390, height: 780 });
  await page.goto(app.url("/lista/custo?periodo=mes"));
  await expect(lista(page)).toBeVisible();
  expect(await semRolagemDeLado(page)).toBe(true);
  const altura = await lista(page).getByTestId("ver-fonte").evaluate((e) => e.getBoundingClientRect().height);
  expect(altura).toBeGreaterThanOrEqual(44);
});

test("LT-13: a lista aberta pelo teclado: o link do número recebe o foco e Enter abre a lista (B-8)", async ({ page, start }) => {
  const app = await comFactories(start);
  await page.goto(app.url("/?periodo=mes"));
  await expect(numero(page, "custo")).toHaveText(/\d/);
  await numero(page, "custo").getByRole("link").focus();
  await page.keyboard.press("Enter");
  await expect(lista(page)).toBeVisible();
  await expect(page).toHaveURL(/\/lista\/custo\?/);
});

test("LT-14: com nome longo, a tabela cabe na largura: nenhuma coluna cortada a 984 e a 1248", async ({ page, start }) => {
  const app = await comFactories(start);
  const titulo = "Nome inventado bem comprido de uma execução da Loja Aurora ".repeat(3).trim();
  const linhas = [{ id: 1, agente: "a1", titulo, projeto: "loja-aurora", factoryId: "aurora", data: "2026-03-10T12:00:00.000Z", custo: 991_180_000_000 }];
  await page.route(/\/api\/lista\?/, (route) => route.fulfill({ json: { linhas, total: { n: 1, nanoUsd: 991_180_000_000 } } }));
  for (const largura of [984, 1248]) {
    await page.setViewportSize({ width: largura, height: 700 });
    await page.goto(app.url("/lista/custo?periodo=mes"));
    await expect(rodape(page)).toBeVisible();
    expect(await lista(page).locator(".rolagem").evaluate((e) => e.scrollWidth - e.clientWidth), `${largura} px: rolagem de lado na tabela`).toBeLessThanOrEqual(0);
  }
});
