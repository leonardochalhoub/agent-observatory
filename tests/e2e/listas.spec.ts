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
const horasCartaoSemDados = (valor: string) => valor.trim() === "–" || /^sem dados?$/i.test(valor.trim());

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

test("LT-3: conversas com lista abre horas; aberto nunca tem link e zero real preserva lista (B-2)", async ({ page, start }) => {
  const app = await comFactories(start);
  const f = await fabricaComTrabalho(app);
  await page.goto(app.url("/?periodo=mes"));
  await expect(numeroDaParte(page, "agentes")).toHaveText(/\d/);
  await expect(numeroDaParte(page, "agentes").locator("a")).toHaveAttribute("href", /\/lista\/horas\?.*parte=agentes/);
  await expect(numeroDaParte(page, "conversas").locator("a")).toHaveAttribute("href", /\/lista\/horas\?.*parte=conversas/);
  await expect(bloco(page, "aberto").getByRole("link")).toHaveCount(0);
  await page.goto(app.url(`/?periodo=mes&factory=${f}`));
  await expect(numeroDaParte(page, "conversas")).toContainText("0");
  await expect(bloco(page, "conversas").locator(".tempo-numero a")).toHaveAttribute("href", /\/lista\/horas\?.*parte=conversas.*factory=/);
  await bloco(page, "agentes").locator(".tempo-numero a").click();
  await expect(lista(page)).toBeVisible();
  await expect(rodape(page)).toContainText(/Total: (<\s?1|[\d.,]+) h/);
});

test("LT-15: A-5: cartões e listas pelo caminho normal reproduzem as mesmas horas e custos, com e sem factory", async ({ page, start }) => {
  const app = await comFactories(start);
  const f = await fabricaComTrabalho(app);
  const periodos = ["dia", "semana", "mes", "intervalo"] as const;
  for (const periodo of periodos) for (const factory of [null, f] as const) {
    const query = new URLSearchParams({ periodo, ...(periodo === "intervalo" ? { de: "2026-12-01", ate: "2026-12-12" } : {}), ...(factory ? { factory } : {}) });
    const sufixo = `?${query}`;
    await page.goto(app.url(`/${sufixo}`));
    await expect(page.getByTestId("indicadores")).toHaveAttribute("aria-busy", "false");
    await expect(bloco(page, "aberto").getByRole("link")).toHaveCount(0);
    const pares = ["agentes", "conversas", "total", "semVinculo"] as const;
    const seletorMedida = (parte: typeof pares[number]) => parte === "semVinculo" ? ".tempo-sem-vinculo-valor" : ".tempo-numero";
    const seletorNome = (parte: typeof pares[number]) => parte === "semVinculo" ? ".tempo-sem-vinculo-texto" : ".tempo-nome";
    const hrefs = new Map<string, string | null>();
    for (const parte of pares) {
      const link = bloco(page, parte).locator(`${seletorMedida(parte)} a`);
      hrefs.set(parte, (await link.count()) === 0 ? null : await link.getAttribute("href"));
    }
    for (const parte of pares) {
      const grupo = bloco(page, parte);
      const numero = grupo.locator(seletorMedida(parte));
      const nome = grupo.locator(seletorNome(parte));
      const href = hrefs.get(parte);
      const semDados = horasCartaoSemDados(await numero.innerText());
      if (semDados) {
        expect(href, `${periodo}/${factory ?? "todas"}/${parte}: sem dados, sem link`).toBeNull();
        continue;
      }
      expect(href, `${periodo}/${factory ?? "todas"}/${parte}: link de lista`).toBeTruthy();
      const params = new URL(app.url(href!)).searchParams;
      expect(params.get("periodo")).toBe(periodo);
      expect(params.get("parte")).toBe(parte);
      if (periodo === "intervalo") { expect(params.get("de")).toBe("2026-12-01"); expect(params.get("ate")).toBe("2026-12-12"); }
      if (parte === "semVinculo" && factory) expect(params.has("factory")).toBe(false);
      else expect(params.get("factory")).toBe(factory);
      const horasCartao = (await numero.innerText()).trim();
      const custoCartaoCompleto = (await nome.innerText()).trim();
      const custoCartao = custoCartaoCompleto.match(/US\$\s*[\d.,]+/i)?.[0] ?? custoCartaoCompleto.match(/(?:custo não calculado|sem dados|custo não registrado)/i)?.[0];
      expect(custoCartao, `${factory ?? "todas"}/${parte}: custo expresso no cartão`).toBeTruthy();
      if (periodo === "mes") {
        await page.goto(app.url(href!));
        await expect(page.getByTestId("lista")).toBeVisible();
        await expect(rodape(page), `${periodo}/${factory ?? "todas"}/${parte} horas`).toContainText(`Total: ${horasCartao} h`);
        await expect(rodape(page), `${factory ?? "todas"}/${parte} custo`).toContainText(custoCartao!);
        await page.goto(app.url(`/${sufixo}`));
        await expect(page.getByTestId("indicadores")).toHaveAttribute("aria-busy", "false");
      }
    }
  }
  await page.goto(app.url("/lista/horas?parte=bots&periodo=mes"));
  await expect(lista(page)).toBeVisible(); // compatibilidade do endereço antigo
  const totalBots = await rodape(page).innerText();
  await page.goto(app.url("/lista/horas?parte=conversas&periodo=mes"));
  await expect(lista(page)).toBeVisible();
  await expect(rodape(page)).toHaveText(totalBots);
  await page.goto(app.url("/lista/horas?parte=todas&periodo=mes"));
  await expect(lista(page)).toBeVisible();
  const totalTodas = await rodape(page).innerText();
  await page.goto(app.url("/lista/horas?parte=total&periodo=mes"));
  await expect(lista(page)).toBeVisible();
  await expect(rodape(page)).toHaveText(totalTodas);
});

test("LT-4: metadados preservam a fonte do tempo e a lista de horas tem Ver a fonte fora do link (B-3)", async ({ page, start }) => {
  const app = await comFactories(start);
  await page.goto(app.url("/?periodo=mes"));
  await expect(numero(page, "execucoes")).toHaveText(/\d/);
  await cartao(page, "custo").locator(".indicador-info").click();
  await expect(cartao(page, "custo").getByRole("region").locator("dd")).toContainText(["Equivalente em API"]);
  await page.keyboard.press("Escape");
  const faixa = page.getByTestId("tempos-faixa");
  await expect(faixa.getByTestId("fonte-tempos")).toHaveCount(0);
  const info = faixa.locator(".indicador-info");
  await expect(info).toBeVisible();
  expect(await info.evaluate((e) => e.closest("a") === null)).toBe(true);
  await info.click();
  const fonteTempos = faixa.getByRole("region").getByRole("link", { name: "Abrir lista de Tempo dos agentes", exact: true });
  await expect(fonteTempos).toHaveAttribute("href", "/lista/horas?parte=agentes&periodo=mes");
  await fonteTempos.click();
  await expect(page).toHaveURL(app.url("/lista/horas?parte=agentes&periodo=mes"));
  const fonteLista = lista(page).getByTestId("ver-fonte");
  await expect(fonteLista).toBeVisible();
  expect(await fonteLista.evaluate((e) => e.closest("a") === null)).toBe(true);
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
  const regras = { tarefas: "Cartões da coluna Concluída com término no período", aceite: "Primeira tentativa de cada folha no período, aceita ou não" } as const;
  const fontes = {
    tarefas: "Tarefas do Orca e registros da factory",
    aceite: "Registros de tentativas da factory",
  } as const;
  for (const id of ["tarefas", "aceite"] as const) {
    await cartao(page, id).locator(".indicador-info").click();
    const meta = cartao(page, id).getByRole("region");
    await expect(meta.locator("dd"), id).toContainText([regras[id]]);
    await expect(meta.locator("dd"), id).toContainText([fontes[id]]);
    await page.keyboard.press("Escape");
    await expect(meta, id).toHaveCount(0);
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
