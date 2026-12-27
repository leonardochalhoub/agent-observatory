// Tarefa 243, parte 3 (faixa-da-factory): a faixa com a factory em todas as páginas, a setinha, a lista, a escolha no endereço.
// Os nomes de factory vêm do próprio servidor (/api/factories); a resposta de /api/caminho é sintética, com a forma do contrato.
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Page } from "@playwright/test";
import { expect, test } from "./app";

/** A-10: as larguras de 360 a 1920 px que a spec pede. */
const LARGURAS = [360, 390, 720, 768, 776, 784, 984, 1248, 1272, 1920];
/** As páginas do menu desta folha (Tokenomics entra quando a tarefa 240 chegar ao painel-v1). */
const MENU = ["/", "/factories", "/agile", "/desempenho", "/tarefas", "/execucoes", "/traces", "/finops", "/ingestao"];
const TITULO = "Canteiro novo com um título comprido o bastante para não caber num passo do caminho";
const TAREFA = { tipo: "tarefa", nome: TITULO, href: "/tarefas/10" };
const FACTORY = { tipo: "factory", nome: "Factory Aurora", href: "/factories/aurora" };
const ABAS = {
  tarefas: { href: "/tarefas?factory=aurora", n: 13, por: "Factory Aurora" },
  execucoes: { href: "/execucoes?tarefa=10", n: 2, por: `Tarefa ${TITULO}` },
  traces: { href: "/traces?tarefa=10", n: 12, por: `Tarefa ${TITULO}` },
};

type Fabrica = { id: string; nome: string };

/** O servidor da prova não declara factory nenhuma: cada caso sobe com duas inventadas ("f-tree" é um repositório das fixtures). */
function comFactories(start: any) {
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

/** As factories declaradas no servidor da prova, na ordem da aba Factories. */
async function fabricas(app: any): Promise<Fabrica[]> {
  return (await app.json("/api/factories")).factories as Fabrica[];
}

const faixa = (page: Page) => page.getByTestId("faixa");
const nome = (page: Page) => page.getByTestId("faixa-nome");
const seta = (page: Page) => page.getByTestId("faixa-seta");
const lista = (page: Page) => page.getByTestId("faixa-lista");
const opcoes = (page: Page) => lista(page).getByRole("option");
const abas = (page: Page) => page.getByRole("navigation", { name: "Principal" }).getByRole("link");

/** Abre uma página com /api/caminho sintético (para as páginas de dentro: tarefa, execução, trace). */
async function abre(browser: any, app: any, rota: string, { largura = 1248, altura = 790 }: { largura?: number; altura?: number } = {}) {
  const ctx = await browser.newContext({ viewport: { width: largura, height: altura } });
  const page: Page = await ctx.newPage();
  await page.route("**/api/caminho?*", (r) => r.fulfill({ json: { passos: [FACTORY, TAREFA], abas: ABAS } }));
  await page.goto(app.url(rota));
  return page;
}

/** Clica onde o alvo está, mesmo coberto pela lista aberta: é o que o dedo de quem usa faz. */
async function clicaNoPonto(page: Page, alvo: ReturnType<Page["locator"]>) {
  const c = (await alvo.boundingBox())!;
  await page.mouse.click(c.x + c.width / 2, c.y + c.height / 2);
}

/** Só a rolagem lateral: a página e a barra do topo não passam da janela. */
const semRolagemLateral = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);

test("FD-1 (B-1, R-1, A-1): a faixa tem 40 px, encostada na barra do topo, e a factory é o primeiro item, em todas as páginas", async ({ page, start }) => {
  const app = await comFactories(start);
  for (const rota of [...MENU, "/tarefas/10", "/traces/3"]) {
    await page.route("**/api/caminho?*", (r) => r.fulfill({ json: { passos: [FACTORY, TAREFA], abas: ABAS } }));
    await page.goto(app.url(rota));
    await expect(faixa(page), rota).toHaveCount(1);
    const m = await page.evaluate(() => {
      const f = document.querySelector('[data-testid="faixa"]')!.getBoundingClientRect();
      const t = document.querySelector("header.top")!.getBoundingClientRect();
      const primeiro = document.querySelector('[data-testid="faixa"] [data-testid="faixa-nome"], [data-testid="faixa"] [data-testid="faixa-seta"]')!;
      return { alto: Math.round(f.height), junto: Math.round(f.top - t.bottom), primeiro: primeiro.getAttribute("data-testid") };
    });
    // 40: a altura da faixa (A-1); junto 0: encostada na barra do topo; o nome é o primeiro botão da faixa
    expect(m, rota).toEqual({ alto: 40, junto: 0, primeiro: "faixa-nome" });
  }
  // sem escolha, a faixa diz "Todas as factories"
  await page.route("**/api/caminho?*", (r) => r.fulfill({ json: { passos: [], abas: null } }));
  await page.goto(app.url("/tarefas"));
  await expect(nome(page)).toHaveText("Todas as factories");
});

test("FD-2 (B-2, R-2): o nome e a setinha são dois botões; o Tab passa pelo nome e depois pela setinha", async ({ page, start }) => {
  const app = await comFactories(start);
  await page.goto(app.url("/tarefas"));
  // o nome abre a página da factory (Todas, sem factory escolhida, aponta para a aba Factories)
  await expect(nome(page)).toHaveAttribute("href", /\/factories/);
  await expect(seta(page)).toHaveAttribute("aria-haspopup", "listbox");
  await expect(seta(page)).toHaveAttribute("aria-expanded", "false");
  await nome(page).focus();
  await page.keyboard.press("Tab");
  await expect(seta(page)).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(nome(page)).toBeFocused();
});

test("FD-3 (B-3, R-5): Ingestão mantém a faixa sem seletor de factory/período e conserva o AoVivo", async ({ page, start }) => {
  const app = await comFactories(start);
  await page.goto(app.url("/ingestao"));
  await expect(nome(page)).toHaveText("Todas as factories");
  await expect(faixa(page).locator(".faixa-nota")).toHaveText("A leitura vale para todas as factories.");
  // B-3: a faixa de leitura não monta controles da factory nem o grupo Período.
  await expect(faixa(page).locator('.faixa-pilula, [data-testid="faixa-seta"], .periodo, [role="group"][aria-label="Período"], [data-testid^="periodo-"]')).toHaveCount(0);
  // A frase e o nome seguem texto sem interação; os controles do AoVivo ficam em outro invólucro.
  await expect(faixa(page).locator(".faixa-nome, .faixa-nota").locator("a, button, [tabindex]")).toHaveCount(0);
  await expect(faixa(page).locator(".ao-vivo > button")).toBeVisible();
  await expect(faixa(page).locator(".ao-vivo > button .ao-pilula")).toBeVisible();
});

test("FD-4 (B-4, R-6): a lista tem Todas no alto, as factories da aba Factories, Sem factory no fim; a escolhida está marcada e quem trabalha tem o anel", async ({ page, start }) => {
  const app = await comFactories(start);
  const ids = (await fabricas(app)).map((f) => f.id);
  const trabalhando: string[] = (await app.json("/api/faixa")).trabalhando;
  await page.goto(app.url("/tarefas"));
  await seta(page).click();
  await expect(lista(page)).toBeVisible();
  expect(await opcoes(page).evaluateAll((l: Element[]) => l.map((o) => o.getAttribute("data-id")))).toEqual(["todas", ...ids, "sem-factory"]);
  await expect(opcoes(page).first()).toHaveAttribute("aria-selected", "true");
  // o anel: uma linha com data-viva para cada factory com agente trabalhando agora (de /api/faixa)
  const vivas = await page.locator('[data-testid="faixa-lista"] [role="option"][data-viva="true"]').evaluateAll((l: Element[]) => l.map((o) => o.getAttribute("data-id")));
  expect([...vivas].sort()).toEqual([...trabalhando].sort());
  // com uma factory escolhida, só ela fica marcada
  await page.keyboard.press("Escape");
  await page.goto(app.url(`/tarefas?factory=${ids[0]}`));
  await seta(page).click();
  await expect(page.locator(`[role="option"][data-id="${ids[0]}"][aria-selected="true"]`)).toHaveCount(1);
  await expect(page.locator('[role="option"][aria-selected="true"]')).toHaveCount(1);
});

test("FD-5 (B-5, R-8, A-2): só com o teclado a lista anda, escolhe e fecha; o mouse em cima não abre; ela tem 368 px e cabe na tela", async ({ page, start }) => {
  const app = await comFactories(start);
  const [primeira, ...resto] = await fabricas(app);
  const ids = [primeira, ...resto].map((f) => f.id);
  await page.goto(app.url("/tarefas"));
  // passar o mouse não abre (R-8)
  await seta(page).hover();
  await page.waitForTimeout(300);
  await expect(lista(page)).toBeHidden();
  // ↓ abre na setinha com foco
  await seta(page).focus();
  await page.keyboard.press("ArrowDown");
  await expect(lista(page)).toBeVisible();
  await expect(seta(page)).toHaveAttribute("aria-expanded", "true");
  const ativo = () => lista(page).evaluate((l: Element) => l.getAttribute("aria-activedescendant"));
  await page.keyboard.press("End");
  expect(await ativo()).toBe("op-sem-factory");
  await page.keyboard.press("Home");
  expect(await ativo()).toBe("op-todas");
  await page.keyboard.press("ArrowDown");
  expect(await ativo()).toBe(`op-${ids[0]}`);
  // a primeira letra do nome (sem "Factory ") anda até a opção que começa com ela
  const letra = primeira.nome.replace(/^Factory /, "").charAt(0).toLowerCase();
  await page.keyboard.type(letra);
  expect(await lista(page).evaluate((l: Element) => document.getElementById(l.getAttribute("aria-activedescendant")!)!.textContent!.replace(/^Factory /, "").charAt(0).toLowerCase())).toBe(letra);
  // 368: a largura da lista (anexo C); a lista cabe na janela, com 8 px ou mais de folga
  const caixa = await lista(page).boundingBox();
  expect(Math.round(caixa!.width)).toBe(368);
  expect(caixa!.x).toBeGreaterThanOrEqual(8);
  expect(caixa!.x + caixa!.width).toBeLessThanOrEqual(1248 - 8);
  // Enter escolhe, fecha e devolve o foco à setinha
  await page.keyboard.press("Enter");
  await expect(lista(page)).toBeHidden();
  await expect(seta(page)).toBeFocused();
  await expect(page).toHaveURL(/factory=/);
  // Esc fecha sem escolher e o foco volta à setinha
  await seta(page).focus();
  await page.keyboard.press("Space");
  await expect(lista(page)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(lista(page)).toBeHidden();
  await expect(seta(page)).toBeFocused();
});

test("FD-6 (B-6, R-11, D3): a escolha fica no endereço, passa pelas abas, sobrevive a recarregar e volta com o Voltar do navegador", async ({ page, start }) => {
  const app = await comFactories(start);
  const [primeira] = await fabricas(app);
  await page.goto(app.url("/tarefas"));
  const antes = page.url();
  await seta(page).click();
  await opcoes(page).filter({ hasText: primeira.nome }).click();
  await expect(page).toHaveURL(new RegExp(`factory=${primeira.id}`));
  // recarregar mantém a factory
  await page.reload();
  await expect(nome(page)).toContainText(primeira.nome);
  // as abas do menu levam a factory: FactoryOps Dashboard, FinOps, Execuções e Traces (Ingestão fica no menu de três pontos)
  for (const aba of ["FactoryOps Dashboard", "FinOps", "Execuções", "Traces"]) {
    await abas(page).filter({ hasText: new RegExp(`^${aba}`) }).first().click();
    await expect(page).toHaveURL(new RegExp(`factory=${primeira.id}`));
  }
  // a marca não é link e o clique no telescópio não troca de página
  await expect(page.locator(".marca a")).toHaveCount(0);
  await page.getByTestId("marca-telescopio").click();
  await expect(page).toHaveURL(new RegExp(`factory=${primeira.id}`));
  // o Voltar do navegador volta à página anterior, que ainda tem a factory
  await page.goBack();
  await expect(page).toHaveURL(new RegExp(`factory=${primeira.id}`));
  // Ingestão: a factory vai no endereço e a página a ignora (FD-3 cobre o texto)
  await page.goto(app.url(`/ingestao?factory=${primeira.id}`));
  await expect(page.locator("main")).toBeVisible();
  expect(antes).toContain("/tarefas");
});

test("FD-7 (B-7, R-12): dentro de uma tarefa, de um trace ou de uma execução, escolher abre a lista da outra factory na mesma aba; em Factories, abre a página dela", async ({ page, start }) => {
  const app = await comFactories(start);
  const [primeira] = await fabricas(app);
  // tarefa: vai para Tarefas da factory escolhida
  await page.route("**/api/caminho?*", (r) => r.fulfill({ json: { passos: [FACTORY, TAREFA], abas: ABAS } }));
  await page.goto(app.url("/tarefas/10"));
  await seta(page).click();
  await opcoes(page).filter({ hasText: primeira.nome }).click();
  await expect(page).toHaveURL(new RegExp(`/tarefas\\?factory=${primeira.id}$`));
  // trace: vai para Traces da factory escolhida
  await page.goto(app.url("/traces/3"));
  await seta(page).click();
  await opcoes(page).filter({ hasText: primeira.nome }).click();
  await expect(page).toHaveURL(new RegExp(`/traces\\?factory=${primeira.id}$`));
  // execução: vai para Execuções da factory escolhida
  await page.goto(app.url("/?run=2"));
  await seta(page).click();
  await opcoes(page).filter({ hasText: primeira.nome }).click();
  await expect(page).toHaveURL(new RegExp(`/execucoes\\?factory=${primeira.id}$`));
  // em Factories, escolher abre a página da factory
  await page.goto(app.url("/factories"));
  await seta(page).click();
  await opcoes(page).filter({ hasText: primeira.nome }).click();
  await expect(page).toHaveURL(new RegExp(`/factories/${primeira.id}$`));
});

test("FD-8 (B-8, R-4, A-3): em 1272 × 649, o Dashboard e a página da tarefa cabem na janela, com todas e com uma factory", async ({ browser, start }) => {
  const app = await comFactories(start);
  const [primeira] = await fabricas(app);
  // 649: a altura da janela do dono (F2). scrollHeight nunca é menor que a janela: igual quer dizer sem rolagem vertical.
  for (const rota of ["/", "/tarefas/10"]) {
    for (const query of ["", `?factory=${primeira.id}`]) {
      const page = await abre(browser, app, `${rota}${query}`, { largura: 1272, altura: 649 });
      expect(await page.evaluate(() => document.documentElement.scrollHeight), `${rota}${query}`).toBe(649);
      await page.context().close();
    }
  }
});

test("FD-9 (B-9, R-18, A-10): nenhuma página do menu rola para o lado de 360 a 1920 px, com todas as factories", async ({ browser, start }) => {
  const app = await comFactories(start);
  // 9 cargas; a largura muda na mesma página
  const page = await abre(browser, app, "/", { altura: 800 });
  for (const rota of MENU) {
    await page.goto(app.url(rota));
    await expect(page.locator("main"), rota).toBeVisible();
    for (const largura of [360, 390, 720, 984, 1248, 1272, 1920]) {
      await page.setViewportSize({ width: largura, height: 800 });
      await expect.poll(() => semRolagemLateral(page), { message: `${rota} a ${largura}` }).toBe(true);
    }
  }
  await page.context().close();
});

test("FD-10 (B-9, R-18, A-10): de 768 a 784 px, nenhuma página rola para o lado, com todas e com uma factory (o rodapé: F10, rodape.css)", async ({ browser, start }) => {
  const app = await comFactories(start);
  const [primeira] = await fabricas(app);
  // 18 cargas (9 páginas x 2 estados); de 768 a 784 px hoje passam de 4 a 16 px (F10)
  const page = await abre(browser, app, "/", { largura: 768, altura: 800 });
  for (const query of ["", `?factory=${primeira.id}`]) {
    for (const rota of MENU) {
      await page.goto(app.url(`${rota}${query}`));
      await expect(page.locator("main"), rota).toBeVisible();
      for (const largura of [768, 776, 784]) {
        await page.setViewportSize({ width: largura, height: 800 });
        await expect.poll(() => semRolagemLateral(page), { message: `${rota}${query} a ${largura}` }).toBe(true);
      }
    }
  }
  await page.context().close();
});

test("FD-11 (B-10, A-1): cada página do menu tem exatamente um h1, nem nenhuma nem duas", async ({ page, start }) => {
  const app = await comFactories(start);
  for (const rota of MENU) {
    await page.goto(app.url(rota));
    await expect(page.locator("h1"), rota).toHaveCount(1);
    await expect(page.locator("h1"), rota).not.toHaveText("");
  }
});

test("FD-12 (B-11, Caminho.tsx): em inglês, o passo de execução sai traduzido e a aba diz 'only from Task', sem o texto em português", async ({ browser, start }) => {
  const app = await comFactories(start);
  const ctx = await browser.newContext({ viewport: { width: 1248, height: 790 } });
  await ctx.addCookies([{ name: "obs-idioma-escolhido", value: "en", url: app.origin }]);
  const page: Page = await ctx.newPage();
  const EXECUCAO = { tipo: "execucao", nome: "de 21/12 às 21:10", href: "/?run=2" };
  await page.route("**/api/caminho?*", (r) => r.fulfill({ json: { passos: [FACTORY, TAREFA, EXECUCAO], abas: ABAS } }));
  await page.goto(app.url("/traces/3"));
  // a página em inglês: o caminho se chama "Path"
  await expect(page.getByRole("navigation", { name: "Path" }).getByRole("listitem").nth(2)).not.toContainText("de 21/12");
  // o aria-label da aba recortada: "{aba} {n}, only from {por}", com o tipo traduzido e o nome da tarefa
  await expect(page.locator("header.top nav a").nth(4)).toHaveAttribute("aria-label", new RegExp(`only from Task ${TITULO.slice(0, 20)}`));
  await ctx.close();
});

test("FD-13 (B-12, bordas entrada e legado): factory malformada, desconhecida ou comprida não quebra a faixa; os endereços antigos abrem", async ({ page, start }) => {
  const app = await comFactories(start);
  // 64 letras é o limite do endereço: mais que isso é ignorado; "<b>" não vira tag
  await page.goto(app.url("/tarefas?factory=%3Cb%3E"));
  await expect(nome(page)).toHaveText("Todas as factories");
  await expect(faixa(page).locator("b")).toHaveCount(0);
  await page.goto(app.url(`/tarefas?factory=${"a".repeat(65)}`));
  await expect(nome(page)).toHaveText("Todas as factories");
  // id desconhecido: a página abre e a faixa mostra o id
  await page.goto(app.url("/tarefas?factory=nao-existe"));
  await expect(page.locator("main")).toBeVisible();
  await expect(faixa(page)).toContainText("nao-existe");
  // legado: os endereços antigos continuam abrindo
  for (const rota of ["/tarefas?factory=x", "/execucoes?tarefa=10", "/traces?run=5", "/tarefas?factory=sem-factory"]) {
    await page.goto(app.url(rota));
    await expect(page.locator("main"), rota).toBeVisible();
    await expect(page.getByText("Não foi possível"), rota).toHaveCount(0);
  }
});

test("FD-14 (B-13, bordas falha e colisão): sem /api/faixa a lista abre e escolhe do mesmo jeito; três trocas seguidas valem a última", async ({ page, start }) => {
  const app = await comFactories(start);
  await page.route("**/api/faixa*", (r) => r.abort());
  await page.goto(app.url("/tarefas"));
  await seta(page).click();
  await expect(lista(page)).toBeVisible();
  // sem o número e sem o anel, quando /api/faixa não responde
  await expect(page.locator('[data-testid="faixa-lista"] [data-viva="true"]')).toHaveCount(0);
  await opcoes(page).filter({ hasText: "Sem factory" }).click();
  await expect(page).toHaveURL(/factory=sem-factory/);
  // colisão: três escolhas seguidas, sem esperar; vale a última
  await page.unroute("**/api/faixa*");
  await page.goto(app.url("/tarefas"));
  for (const escolha of ["sem-factory", "todas", "sem-factory"]) {
    await seta(page).click();
    await opcoes(page).filter({ hasText: escolha === "todas" ? "Todas as factories" : "Sem factory" }).click();
  }
  await expect(page).toHaveURL(/factory=sem-factory/);
});

test("FD-15 (B-14): uma lista por vez, e o clique fora só fecha a lista, sem acionar o que está embaixo", async ({ page, start }) => {
  const app = await comFactories(start);
  // 1000 px: o botão de idioma existe (nas telas largas ele vira o controle aberto na barra)
  await page.setViewportSize({ width: 1000, height: 720 });
  await page.goto(app.url("/tarefas"));
  await seta(page).click();
  await expect(lista(page)).toBeVisible();
  // abrir o seletor de idioma fecha a lista da factory
  await clicaNoPonto(page, page.locator(".idioma-botao"));
  await expect(lista(page)).toBeHidden();
  await page.keyboard.press("Escape");
  // clicar fora (no link FinOps, que está embaixo) só fecha: a página não muda
  await seta(page).click();
  await expect(lista(page)).toBeVisible();
  await clicaNoPonto(page, abas(page).filter({ hasText: "FinOps" }));
  await expect(lista(page)).toBeHidden();
  await page.waitForTimeout(300);
  await expect(page).toHaveURL(/\/tarefas$/);
});

test("FD-16 (B-15, celular 390 px): ‹ só com passo de cima; alvos de 44 px; a lista cabe na tela com 8 px de folga e as linhas de 48 px", async ({ browser, start }) => {
  const app = await comFactories(start);
  // a raiz (Dashboard) sem passo de cima: não há ‹
  const raiz = await abre(browser, app, "/", { largura: 390, altura: 800 });
  await raiz.route("**/api/caminho?*", (r) => r.fulfill({ json: { passos: [], abas: null } }));
  await raiz.goto(app.url("/"));
  await expect(raiz.getByRole("button", { name: "Voltar" })).toHaveCount(0);
  await raiz.context().close();
  // a tarefa tem a factory acima: o ‹ existe e tem 44 px
  const page = await abre(browser, app, "/tarefas/10", { largura: 390, altura: 800 });
  const volta = page.getByRole("button", { name: "Voltar" });
  await expect(volta).toBeVisible();
  for (const alvo of [volta, seta(page), nome(page)]) expect((await alvo.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  expect(await semRolagemLateral(page)).toBe(true);
  await seta(page).click();
  const caixa = await lista(page).boundingBox();
  // 8: a folga mínima das bordas (designer, seção 2); a lista cabe em 390 px
  expect(caixa!.x).toBeGreaterThanOrEqual(8);
  expect(caixa!.x + caixa!.width).toBeLessThanOrEqual(390 - 8);
  // 48: a linha de toque da lista no celular (designer, seção 4)
  for (const linha of await opcoes(page).all()) expect((await linha.boundingBox())!.height).toBeGreaterThanOrEqual(48);
  await page.context().close();
});

test("FD-17 (B-13, falha): com /api/faixa sem responder, a lista abre já com os nomes", async ({ page, start }) => {
  const app = await comFactories(start);
  // o pedido fica pendurado: nunca responde nem falha
  await page.route("**/api/faixa*", () => {});
  await page.goto(app.url("/tarefas"));
  await seta(page).click();
  // 3 s: muito abaixo dos 10 s do prazo do pedido
  await expect(lista(page)).toBeVisible({ timeout: 3000 });
  // 4 opções: Todas, Aurora, Brisa e Sem factory
  await expect(opcoes(page)).toHaveCount(4);
});
