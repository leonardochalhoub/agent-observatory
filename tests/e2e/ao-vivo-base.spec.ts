// Ao vivo, parte 3 (folha ao-vivo-base): a pílula nas sete telas, com o relógio falso do Playwright.
// Nenhum teste espera tempo real: o relógio anda com page.clock.runFor. Dados inventados (Loja Aurora etc.).
// Conta do tempo: a busca sai a cada máximo(tempo escolhido, mínimo da tela); 10% de folga em cima disso.
import type { Page } from "@playwright/test";
import { type App, expect, test } from "./app";

// as sete telas; a execução leva o id na hora (app.runId)
const TELAS = ["/factories", "/factories/sem-factory", "/tarefas", "/execucoes", "/?run=", "/agile", "/ingestao"] as const;
// nome do tempo: o escolhido ganha "✓ " na frente (CSS), e "5 s" não pode casar com "15 s"
const tempo = (page: Page, t: string) => page.getByRole("radio", { name: new RegExp(`(^|✓ )${t}$`) });
// hora dos números que as rotas trocadas dizem em x-dados-de: 15:00:00Z é 12:00:00 em Brasília (14:59:00Z é 11:59:00)
const H1 = "2027-01-02T14:59:00.000Z";
const H2 = "2027-01-02T15:00:00.000Z";
const FACTORIES = /\/api\/factories(\?|$)/;
// "concluídas" de "Sem factory", no rodapé da seção
const concluidas = (page: Page) => page.getByTestId("factory-fora").locator(".factory-numeros dd").nth(2);
// animações CSS andando agora (transição de botão não conta)
const andando = (page: Page) => page.evaluate(() => document.getAnimations().filter((a) => a instanceof CSSAnimation && a.playState === "running").length);

// relógio em 2 de janeiro de 2027, 12:00 de Brasília (fixo: as datas trazem o ano, A-6)
const RELOGIO = new Date("2027-01-02T15:00:00.000Z");

async function prepara(page: Page, app: App) {
  // EventSource falso: o teste manda os avisos e a aba escondida
  await page.addInitScript(() => {
    const w = window as any;
    w.__fontes = [];
    w.__vis = "visible";
    Object.defineProperty(document, "visibilityState", { get: () => w.__vis });
    w.EventSource = class extends EventTarget {
      constructor() {
        super();
        w.__fontes.push(this);
      }
      close() {}
    };
  });
  // contador de pedidos às rotas de dados
  const pedidos = { n: 0, urls: [] as string[], de: (rota: string) => pedidos.urls.filter((u) => u.includes(rota)).length };
  await page.route("**/api/**", async (route) => {
    pedidos.n++;
    pedidos.urls.push(route.request().url());
    await route.continue();
  });
  await page.clock.install({ time: RELOGIO });
  return pedidos;
}

// cada aviso tem um ts próprio (o repetido é descartado) e um runId (lista vazia não avisa ninguém)
let avisos = 0;
const manda = (page: Page) =>
  page.evaluate((ts) => (window as any).__fontes.at(-1)?.dispatchEvent(Object.assign(new Event("change"), { data: JSON.stringify({ ts, runIds: [1] }) })), `aviso-${++avisos}`);
const pilula = (page: Page) => page.locator(".ao-pilula");
const painel = (page: Page) => page.locator(".ao-painel");

async function abrePainel(page: Page) {
  // clicar na pílula com o painel aberto o fecharia
  if (!(await painel(page).isVisible())) await page.locator(".ao-vivo > button").click();
  await expect(painel(page)).toBeVisible();
}

test.describe("ao vivo base: a pílula nas sete telas", () => {
  // AV-1 [R-1, R-2]: um dado que muda aparece sem recarregar; a hora da pílula acompanha
  test("AV-1 Factories: um aviso troca o número sem recarregar e a hora da pílula muda junto", async ({ page, start }) => {
    const app = await start();
    await prepara(page, app);
    let n = 7;
    let hora = H1;
    await page.route(FACTORIES, async (route) => {
      const j = await (await route.fetch()).json();
      j.sem.concluidas = n;
      await route.fulfill({ json: j, headers: { "x-dados-de": hora } });
    });
    await page.goto(app.url("/factories"));
    await expect(concluidas(page)).toHaveText(/^7 /);
    await expect(page.locator(".ao-hora")).toHaveText("11:59:00");
    await page.evaluate(() => ((window as any).__mesma = true));
    [n, hora] = [41, H2];
    // o primeiro aviso sobe na hora (tempo padrão, 2 s)
    await manda(page);
    await page.clock.runFor(2_200);
    await expect(concluidas(page)).toHaveText(/^41 /);
    await expect(page.locator(".ao-hora")).toHaveText("12:00:00");
    expect(await page.evaluate(() => (window as any).__mesma), "sem recarregar").toBe(true);
  });

  // AV-2 [R-5, R-6, R-7, A-4]: pausada, zero pedidos em 10 s, também na volta da aba, com aviso no meio e com a conexão caindo
  test("AV-2 pausada: zero pedidos, também na volta da aba e na queda da conexão; retomar pede em até 1 s; recarregar volta ao vivo", async ({ page, start }) => {
    const app = await start();
    const pedidos = await prepara(page, app);
    await page.goto(app.url("/factories"));
    await expect(page.locator(".ao-hora")).toBeVisible();
    // ao vivo os anéis andam: sem isto, "nada anda" passaria numa tela sem sinal
    await expect.poll(() => andando(page)).toBeGreaterThan(0);
    await abrePainel(page);
    await page.locator(".ao-pausa").click();
    await expect(pilula(page)).toHaveAttribute("data-estado", "pausado");
    await expect(page.locator(".ao-rotulo")).toHaveText("Pausado");
    // o botão diz, também no leitor de tela, que os agentes continuam (A-4 e R-5)
    await expect(page.locator(".ao-pausa")).toHaveAccessibleDescription("Para os dados e o movimento da tela. Os agentes continuam trabalhando.");
    await expect(page.getByText("Pausar movimento")).toHaveCount(0);
    await expect.poll(() => andando(page)).toBe(0);
    const parado = pedidos.n;
    await manda(page);
    await page.clock.runFor(10_000);
    expect(pedidos.n).toBe(parado);
    // a aba escondida e voltando: nada é pedido
    await page.evaluate(() => { (window as any).__vis = "hidden"; document.dispatchEvent(new Event("visibilitychange")); });
    await page.evaluate(() => { (window as any).__vis = "visible"; document.dispatchEvent(new Event("visibilitychange")); });
    await page.clock.runFor(2_000);
    expect(pedidos.n).toBe(parado);
    // a conexão cai pausada: 40 s (passa dos 35 s do vigia e das esperas de 1, 2, 4, 8, 16 s) sem pedido e sem conexão nova
    const conexoes = await page.evaluate(() => (window as any).__fontes.length);
    await page.evaluate(() => (window as any).__fontes.at(-1).dispatchEvent(new Event("error")));
    await page.clock.runFor(40_000);
    expect(pedidos.n).toBe(parado);
    expect(await page.evaluate(() => (window as any).__fontes.length)).toBe(conexoes);
    // trocar o período é ação de quem usa: pede uma vez, e depois nada
    const periodo = pedidos.de("/api/factories");
    await page.keyboard.press("Escape"); // fecha o painel, que pode cobrir os botões de período
    // Semana é o recorte inicial; escolher Mês dispara uma troca real.
    await page.getByTestId("periodo-mes").click();
    await expect.poll(() => pedidos.de("/api/factories")).toBe(periodo + 1);
    await page.clock.runFor(10_000);
    expect(pedidos.de("/api/factories")).toBe(periodo + 1);
    await expect(pilula(page)).toHaveAttribute("data-estado", "pausado");
    // retomar pede na hora: em até 1 s de relógio
    const semPausa = pedidos.n;
    await abrePainel(page);
    await page.locator(".ao-pausa").click();
    await page.clock.runFor(1_000);
    await expect.poll(() => pedidos.n).toBeGreaterThan(semPausa);
    // pausa de novo e recarrega: a pausa não sobrevive (R-7), a página volta ao vivo
    await abrePainel(page);
    await page.locator(".ao-pausa").click();
    await expect(pilula(page)).toHaveAttribute("data-estado", "pausado");
    await page.reload();
    await expect(pilula(page)).toHaveAttribute("data-estado", "vivo");
  });

  // AV-2b [R-5]: o pedido que saiu antes da pausa não troca a tela depois
  test("AV-2b a resposta que já tinha saído antes da pausa não troca a tela", async ({ page, start }) => {
    const app = await start();
    await prepara(page, app);
    let n = 0;
    let solta: (() => void) | null = null;
    await page.route(FACTORIES, async (route) => {
      const j = await (await route.fetch()).json();
      const primeira = ++n === 1;
      j.sem.concluidas = primeira ? 7 : 41;
      if (!primeira) await new Promise<void>((ok) => (solta = ok));
      await route.fulfill({ json: j, headers: { "x-dados-de": primeira ? H1 : H2 } }).catch(() => {}); // a tela pode ter desistido do pedido
    });
    await page.goto(app.url("/factories"));
    await expect(concluidas(page)).toHaveText(/^7 /);
    await manda(page);
    await expect.poll(() => solta !== null, "o segundo pedido está no ar").toBe(true);
    await abrePainel(page);
    await page.locator(".ao-pausa").click();
    await expect(pilula(page)).toHaveAttribute("data-estado", "pausado");
    solta!();
    // uma ida e volta ao servidor depois de soltar: a resposta presa já chegou à página
    await page.evaluate(() => fetch("/api/ingest").then((r) => r.text()));
    await page.clock.runFor(1_000);
    await expect(concluidas(page)).toHaveText(/^7 /);
    await expect(page.locator(".ao-hora")).toHaveText("11:59:00");
  });

  // AV-3 [R-8, A-5]: 30 s escolhidos em Tarefas aparecem marcados em Factories, também depois de recarregar, e a busca respeita 30 s (folga 10%)
  test("AV-3 30 s escolhidos em Tarefas valem em Factories e continuam depois de recarregar", async ({ page, start }) => {
    const app = await start();
    const pedidos = await prepara(page, app);
    await page.goto(app.url("/tarefas"));
    await abrePainel(page);
    await tempo(page, "30 s").click();
    await page.goto(app.url("/factories"));
    await abrePainel(page);
    await expect(tempo(page, "30 s")).toHaveAttribute("aria-checked", "true");
    await page.reload();
    await abrePainel(page);
    await expect(tempo(page, "30 s")).toHaveAttribute("aria-checked", "true");
    // 30 s contados da busca de abertura; com 10% de folga nada sai antes de 27 s (aqui 26) e sai até 33 s (26 + 7)
    await page.keyboard.press("Escape");
    await expect(page.locator(".ao-hora")).toBeVisible();
    // A lista e o fluxo têm rotas distintas e cada um respeita a janela.
    const lista = "/api/factories?";
    const fluxo = "/api/factories/fluxo?";
    const antes = [pedidos.de(lista), pedidos.de(fluxo)];
    await manda(page);
    await page.clock.runFor(26_000);
    expect([pedidos.de(lista), pedidos.de(fluxo)]).toEqual(antes);
    await page.clock.runFor(7_000);
    await expect.poll(() => [pedidos.de(lista), pedidos.de(fluxo)]).toEqual(antes.map((n) => n + 1));
  });

  // AV-4 [R-4, A-3]: resposta falhando; o conteúdo não muda de lugar (0 px) e a pílula diz desde quando são os dados
  test("AV-4 falha: o conteúdo fica no mesmo lugar, a pílula diz 'Sem atualizar', 'Tentar agora' recupera e a faixa antiga não aparece", async ({ page, start }) => {
    const app = await start();
    await prepara(page, app);
    let falha = false;
    let pedidos = 0;
    let falhas = 0;
    await page.route(FACTORIES, async (route) => {
      pedidos++;
      if (falha) {
        falhas++;
        return route.fulfill({ status: 500, body: "x" });
      }
      const j = await (await route.fetch()).json();
      await route.fulfill({ json: j, headers: { "x-dados-de": H2 } });
    });
    await page.goto(app.url("/factories"));
    await expect(page.locator(".ao-hora")).toHaveText("12:00:00");
    const faixa = page.getByTestId("factory-faixa");
    const topo = (await faixa.boundingBox())!.y;
    falha = true;
    await manda(page);
    await expect.poll(() => pedidos).toBeGreaterThan(1);
    // 35 s depois da hora dos dados: passou de 30 s (parado) e não chegou a 60 s (velho)
    await page.clock.runFor(35_000);
    await expect(pilula(page)).toHaveAttribute("data-estado", "parado");
    await expect(pilula(page)).toContainText("Sem atualizar");
    await expect(page.locator(".ao-hora")).toHaveText("12:00:00");
    await expect(page.locator(".ao-vivo [role=status]")).toHaveText("Sem atualizar");
    expect((await faixa.boundingBox())!.y).toBe(topo);
    // A repetição da falha mantém "Sem atualizar" e a última hora boa (AT-3 e AT-10).
    // 35 + 30 = 65 s, quando uma falha isolada já passaria para "velho".
    await manda(page);
    await page.clock.runFor(30_000);
    await expect.poll(() => falhas).toBeGreaterThanOrEqual(2);
    await expect(pilula(page)).toHaveAttribute("data-estado", "parado");
    await expect(pilula(page)).toContainText("Sem atualizar");
    await expect(page.locator(".ao-hora")).toHaveText("12:00:00");
    expect((await faixa.boundingBox())!.y).toBe(topo);
    await expect(page.locator(".stale")).toHaveCount(0);
    falha = false;
    await page.getByRole("button", { name: "Tentar agora" }).click();
    // em 35 s sem sinal a conexão falsa foi dada como morta: a nova precisa abrir para a queda deixar de contar
    await page.evaluate(() => (window as any).__fontes.at(-1).dispatchEvent(new Event("open")));
    await expect(pilula(page)).toHaveAttribute("data-estado", "vivo");
    await expect(page.locator(".ao-vivo [role=status]")).toHaveText("Dados atualizados");
  });

  // AV-4b [R-4]: na Ingestão, com o dado na tela, a falha de depois não tira nem empurra nada
  test("AV-4b Ingestão: falha depois do primeiro dado mantém os dados no mesmo lugar", async ({ page, start }) => {
    const app = await start();
    await prepara(page, app);
    let falha = false;
    let falhas = 0;
    await page.route(/\/api\/ingest$/, async (route) => {
      if (falha) {
        falhas++;
        return route.fulfill({ status: 500, body: "x" });
      }
      await route.fulfill({ json: await (await route.fetch()).json(), headers: { "x-dados-de": H2 } });
    });
    await page.goto(app.url("/ingestao"));
    const situacao = page.getByTestId("fontes-situacao");
    await expect(situacao).toBeVisible();
    const caminho = page.getByTestId("fontes-caminho");
    const topo = (await caminho.boundingBox())!.y;
    falha = true;
    await manda(page);
    await expect.poll(() => falhas).toBeGreaterThan(0);
    // 35 s depois da hora dos dados: "parado"
    await page.clock.runFor(35_000);
    await expect(pilula(page)).toHaveAttribute("data-estado", "parado");
    await expect(situacao).toBeVisible();
    await expect(page.locator('[data-testid="estado"][data-tipo="erro"]')).toHaveCount(0);
    expect((await caminho.boundingBox())!.y).toBe(topo);
  });

  // AV-5 [A-1]: as sete telas, cada uma com uma pílula, sem rolagem de lado a 1272 × 649, 984 × 662 e 390 × 844
  for (const [w, h] of [[1272, 649], [984, 662], [390, 844]] as const) {
    test(`AV-5 uma pílula por tela e sem rolagem de lado a ${w} × ${h}`, async ({ page, start }) => {
      const app = await start();
      await prepara(page, app);
      await page.setViewportSize({ width: w, height: h });
      for (const tela of TELAS) {
        await page.goto(app.url(tela === "/?run=" ? `${tela}${app.runId("tree-main")}` : tela));
        await expect(pilula(page), tela).toHaveCount(1);
        // uma factory: a pílula muda de lugar quando o dado chega; medir só depois
        if (tela.startsWith("/factories")) await expect(page.getByTestId("factory-faixa"), tela).toBeVisible();
        if (tela === "/?run=") await expect(page.getByTestId("cab-titulo"), tela).toBeVisible();
        await expect(pilula(page), tela).toBeVisible();
        await expect(page.locator(".aviso-conexao"), tela).toHaveCount(0);
        expect(await page.evaluate(() => document.documentElement.scrollWidth), tela).toBeLessThanOrEqual(w);
        // nunca abaixo dos botões de período (D15)
        if (tela.startsWith("/factories")) {
          const faixa = page.getByTestId("faixa");
          const periodo = faixa.getByRole("group", { name: "Período", exact: true });
          await expect(periodo, tela).toBeVisible();
          await expect(faixa.locator(".ao-pilula"), tela).toBeVisible();
          const botoes = (await periodo.boundingBox())!;
          expect((await pilula(page).boundingBox())!.y, tela).toBeLessThan(botoes.y + botoes.height);
        }
        // no celular, 32 px de pílula + 6 px de toque em cima e embaixo = 44: 5 px fora dela ainda é o botão
        if (w === 390) {
          const c = (await pilula(page).boundingBox())!;
          for (const y of [c.y - 5, c.y + c.height + 5])
            expect(await page.evaluate(([x, y]) => !!document.elementFromPoint(x!, y!)?.closest(".ao-vivo > button"), [c.x + c.width / 2, y]), `${tela}: toque em y ${y}`).toBe(true);
        }
        // A-1: a Agile continua sem rolar a 1272 × 649 (F6 da spec: 649 px antes e depois; a cena cheia é do AG-2)
        if (tela === "/agile" && w === 1272) expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeLessThanOrEqual(649);
      }
    });
  }

  // AV-6 [A-2, A-7]: os três idiomas a 390 e 360; a pílula numa linha e o painel dentro da janela
  for (const w of [390, 360] as const) {
    test(`AV-6 textos nos três idiomas cabem a ${w} px`, async ({ page, start }) => {
      const app = await start();
      await prepara(page, app);
      await page.setViewportSize({ width: w, height: 844 });
      for (const idioma of ["pt", "es", "en"] as const) {
        await page.context().addCookies([{ name: "obs-idioma-escolhido", value: idioma, url: app.origin }]);
        await page.goto(app.url("/factories"));
        await expect(page.locator(".ao-rotulo")).toHaveText({ pt: "Ao vivo", es: "En vivo", en: "Live" }[idioma]);
        // tarefa 327: a pílula é a da faixa (espera ela chegar lá) e tem 28 px
        const naFaixa = page.locator("[data-testid=faixa] .ao-pilula");
        await expect(naFaixa, idioma).toBeVisible();
        const caixa = await naFaixa.boundingBox();
        expect(caixa!.height, idioma).toBeLessThanOrEqual(28);
        await abrePainel(page);
        const pan = await painel(page).boundingBox();
        expect(pan!.x, idioma).toBeGreaterThanOrEqual(8);
        expect(pan!.x + pan!.width, idioma).toBeLessThanOrEqual(w - 8);
        await page.keyboard.press("Escape");
      }
    });
  }

  // AV-7 [A-7]: só com o teclado: Enter abre, o foco vai ao tempo escolhido, a seta troca e Esc fecha devolvendo o foco
  test("AV-7 teclado: Enter abre, seta troca o tempo, Esc fecha e devolve o foco", async ({ page, start }) => {
    const app = await start();
    await prepara(page, app);
    await page.goto(app.url("/factories"));
    // O portal monta o botão final na faixa após a abertura da página.
    const botao = page.getByTestId("faixa").locator(".ao-vivo > button");
    await expect(botao).toBeVisible();
    await botao.focus();
    await expect(botao).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(painel(page)).toBeVisible();
    await expect(tempo(page, "2 s")).toBeFocused();
    await page.keyboard.press("ArrowRight");
    await expect(tempo(page, "5 s")).toHaveAttribute("aria-checked", "true");
    await page.keyboard.press("Escape");
    await expect(painel(page)).toBeHidden();
    await expect(page.locator(".ao-vivo > button")).toBeFocused();
  });

  // AV-8: a pílula da faixa mantém os 300 s guardados e o pedido espera esse intervalo.
  test("AV-8 Dashboard com 300 s guardados: a pílula mostra a hora e respeita o intervalo", async ({ page, start }) => {
    const app = await start();
    const pedidos = await prepara(page, app);
    await page.addInitScript(() => localStorage.setItem("obs-atualizar", "300"));
    await page.goto(app.url("/"));
    await page.waitForLoadState("networkidle");
    await page.evaluate(() => (window as any).__fontes.at(-1).dispatchEvent(new Event("open")));
    const naFaixa = page.getByTestId("faixa").locator(".ao-pilula");
    await expect(naFaixa).toHaveText(/^Ao vivo\s*dados de \d\d:\d\d:\d\d$/);
    await abrePainel(page);
    await expect(tempo(page, "5 min")).toHaveAttribute("aria-checked", "true");
    await page.keyboard.press("Escape");
    const antes = pedidos.de("/api/quadro");
    await manda(page);
    // A janela de 2,2 s não basta para o valor guardado de 300 s.
    await page.clock.runFor(2_200);
    expect(pedidos.de("/api/quadro")).toBe(antes);
    // 2,2 + 300 s encerra a janela, mesmo se ela começou no aviso.
    await page.clock.runFor(300_000);
    await expect.poll(() => pedidos.de("/api/quadro")).toBeGreaterThan(antes);
  });
});
