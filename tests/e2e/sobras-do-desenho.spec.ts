// F71 sobras-do-desenho (folha 5): com o painel aberto a página cabe, as fichas ficam em uma linha, a barra usa "Mais", o aviso de cartões fora da vista e quem trabalhou sem equipe. Cena em desenho-cena.ts; equipe em arvore (imagem.ts). Dados inventados (Loja Aurora).
import type { Page } from "@playwright/test";
import { expect, node, test, type App } from "./app";
import { abreTarefa, arvore, ESTADOS, grupo } from "./imagem";
import { abre, botoesCobertos, caixa, no, rolaPagina } from "./desenho-cena";

/** Abre o painel de um agente. O padrão é o SUPERVISOR: é uma execução que existe no banco; o painel de um WORKER inventado fica carregando e o texto escondido do esqueleto estica a página. */
async function abrePainel(page: Page, id = "tree-main") {
  await node(page, id).click();
  await expect(page.getByTestId("agent-card")).toBeVisible();
}

/** Letra na tela: a fonte em px de CSS vezes o zoom do desenho (a conta que o usuário vê). */
const letraNaTela = (page: Page, seletor: string) =>
  page.evaluate((s) => {
    const zoom = new DOMMatrix(getComputedStyle(document.querySelector(".react-flow__viewport")!).transform).a;
    return parseFloat(getComputedStyle(document.querySelector(s)!).fontSize) * zoom;
  }, seletor);

/** Uma tarefa com um supervisor e `n` WORKERS (arvore), a 1272 × 649 do dono. */
async function tarefaSem(page: Page, start: () => Promise<App>, opts: { n: number; chefe?: (typeof ESTADOS)[number]; muda?: (t: any) => void; idioma?: string }) {
  await page.setViewportSize({ width: 1272, height: 649 });
  await arvore(page, opts.n, { chefe: opts.chefe, muda: opts.muda });
  const app = await start();
  if (opts.idioma) await page.context().addCookies([{ name: "obs-idioma-escolhido", value: opts.idioma, url: new URL("/", app.url("/")).href }]);
  await abreTarefa(page, app, [grupo(1, app.runId("tree-main"))]);
  await expect(node(page, "tree-main")).toBeVisible();
}

for (const [w, h] of [[900, 662], [984, 662], [1200, 649], [1272, 649]] as const)
  test(`A-16a: ${w} × ${h}, painel aberto: a página tem a altura da janela e não rola`, async ({ page, start }) => {
    const app = await start();
    await abre(page, app, w, h);
    await abrePainel(page);
    // 900 é o limite de "de 900 px para cima" (R-23); 662 e 649 são as alturas da janela deste teste: sem rolagem vertical
    await expect.poll(() => rolaPagina(page)).toBeLessThanOrEqual(0);
  });

for (const [w, h] of [[984, 662], [1200, 649]] as const)
  test(`A-16b: ${w} × ${h}, painel aberto: as fichas do alto ficam em uma linha`, async ({ page, start }) => {
    const app = await start();
    await abre(page, app, w, h);
    await abrePainel(page);
    const topos = await page.locator(".tarefa-faixa > li").evaluateAll((ls) => ls.filter((l) => l.getClientRects().length).map((l) => l.getBoundingClientRect().top));
    // mais de uma ficha, para a comparação valer; 1 px de folga de arredondamento: fichas numa linha têm o mesmo topo
    expect(topos.length).toBeGreaterThan(1);
    expect(Math.max(...topos) - Math.min(...topos)).toBeLessThanOrEqual(1);
  });

for (const [w, h] of [[984, 662], [1200, 649]] as const)
  test(`A-16c: ${w} × ${h}, painel aberto: + − Centralizar tudo e Mais numa linha, legenda sem encostar, Mais abre o resto e a página não cresce`, async ({ page, start }) => {
    const app = await start();
    await abre(page, app, w, h);
    await abrePainel(page);
    const barra = page.locator(".graph-bar");
    const botao = (nome: string) => (nome === "Mais" ? barra.locator(".barra-mais") : barra.getByRole("button", { name: nome, exact: true }));
    const primeiros = ["Aproximar", "Afastar", "Centralizar tudo", "Mais"];
    const linha = await Promise.all(primeiros.map((n) => caixa(botao(n))));
    // 1 px: folga de arredondamento; botões de uma linha têm o mesmo topo (como em A-16b)
    for (const c of linha) expect(Math.abs(c.y - linha[0]!.y), "uma linha").toBeLessThanOrEqual(1);
    // legenda na barra, a 8 px ou mais de cada botão (a folga da CB-3 em tarefa-cabe.spec.ts)
    await expect(page.getByTestId("graph-legend")).toHaveAttribute("data-lugar", "barra");
    const legenda = await caixa(page.getByTestId("graph-legend"));
    for (const c of linha) expect(Math.max(c.x - (legenda.x + legenda.width), legenda.x - (c.x + c.width)), "folga da legenda").toBeGreaterThanOrEqual(8);
    await botao("Mais").click();
    await expect(botao("Mais")).toHaveAttribute("aria-expanded", "true");
    await expect(page.getByTestId("baixar-imagem")).toBeVisible();
    await expect.poll(() => rolaPagina(page)).toBeLessThanOrEqual(0);
    await expect.poll(() => botoesCobertos(page)).toEqual([]);
  });

test("A-16d: 1272 × 649, painel aberto: a barra fica como está, sem Mais", async ({ page, start }) => {
  const app = await start();
  await abre(page, app, 1272, 649);
  await abrePainel(page);
  // 820 = 819 do limite do "Mais" + 1: a caixa do desenho com o painel aberto tem que passar disso (conta: 1272 − 52 − 380 − 16 ≈ 824)
  expect((await caixa(page.getByTestId("graph"))).width).toBeGreaterThanOrEqual(820);
  await expect(page.locator(".barra-mais")).toBeHidden();
  for (const nome of ["Centralizar tudo", "Ir ao SUPERVISOR"]) await expect(page.getByRole("button", { name: nome, exact: true })).toBeVisible();
  await expect(page.getByTestId("workers-toggle")).toBeVisible();
  await expect(page.getByTestId("baixar-imagem")).toBeVisible();
  await expect.poll(() => botoesCobertos(page)).toEqual([]);
});

test("A-17a: 1272 × 649, 16 WORKERS: o aviso diz quantos cartões estão fora, muda ao arrastar e some quando todos cabem", async ({ page, start }) => {
  const app = await start();
  await abre(page, app, 1272, 649);
  const aviso = page.locator(".graph-fora");
  // 10 é a conta de A-17: cartões com o centro fora da vista, a 1272 × 649
  await expect(aviso).toHaveText("Mais 10 cartões: arraste o desenho");
  const chao = await caixa(page.locator(".react-flow__pane"));
  // arrasta 500 px para a esquerda, a partir de 0,5 da largura e 0,9 da altura do chão (1220 px = 1272 − 52 de largura, o ponto fica dentro)
  await page.mouse.move(chao.x + chao.width * 0.5, chao.y + chao.height * 0.9);
  await page.mouse.down();
  await page.mouse.move(chao.x + chao.width * 0.5 - 500, chao.y + chao.height * 0.9, { steps: 10 });
  await page.mouse.up();
  await expect(aviso).not.toHaveText("Mais 10 cartões: arraste o desenho");
  await page.getByRole("button", { name: "Centralizar tudo", exact: true }).click();
  await expect(aviso).toBeHidden();
});

for (const [w, h] of [[984, 662], [1200, 649], [1272, 649]] as const)
  for (const aberto of [false, true])
    // a 984 com o painel aberto esta cena não deixa canto nenhum livre (os quatro têm cartão): aí o aviso fica no alto à direita, e a escolha é provada na unidade
    if (!(w === 984 && aberto)) test(`A-17b: ${w} × ${h}, painel ${aberto ? "aberto" : "fechado"}: o aviso não encosta em nenhum cartão`, async ({ page, start }) => {
      const app = await start();
      await abre(page, app, w, h);
      if (aberto) await abrePainel(page);
      await expect(page.locator(".graph-fora")).toBeVisible();
      const aviso = await caixa(page.locator(".graph-fora"));
      const cartoes = await page.locator(".react-flow__node").evaluateAll((ns) => ns.map((n) => n.getBoundingClientRect().toJSON()));
      // o aviso tem 232 × 24 px, a 8 px da borda; encostar aqui é sobrepor (quem só toca a borda não conta)
      for (const c of cartoes) {
        const sobrepoe = aviso.x < c.x + c.width && aviso.x + aviso.width > c.x && aviso.y < c.y + c.height && aviso.y + aviso.height > c.y;
        expect(sobrepoe, `cartão em x=${c.x}, y=${c.y}`).toBe(false);
      }
    });

test("A-17c: 1272 × 649: um clique no aviso chega ao desenho por baixo dele", async ({ page, start }) => {
  const app = await start();
  await abre(page, app, 1272, 649);
  const aviso = await caixa(page.locator(".graph-fora"));
  // pointer-events: none no aviso: o centro dele acerta o desenho, não o aviso (232 / 2 e 24 / 2 px)
  const alvo = await page.evaluate(([x, y]) => {
    const e = document.elementFromPoint(x, y);
    return { noDesenho: !!e?.closest(".graph"), noAviso: !!e?.closest(".graph-fora") };
  }, [aviso.x + aviso.width / 2, aviso.y + aviso.height / 2]);
  expect(alvo).toEqual({ noDesenho: true, noAviso: false });
});

test("A-18: 984 × 662: a letra não aumenta ao abrir o painel de um WORKER; a fileira dele tem dois cartões ou mais; o título do painel recebe o foco", async ({ page, start }) => {
  const app = await start();
  await abre(page, app, 984, 662);
  // menor fonte com texto, vezes o zoom: a letra na tela
  const menorLetra = () =>
    page.evaluate(() => {
      const v = document.querySelector<HTMLElement>(".react-flow__viewport")!;
      const zoom = new DOMMatrix(getComputedStyle(v).transform).a;
      const tamanhos = [...v.querySelectorAll<HTMLElement>("*")].filter((e) => [...e.childNodes].some((c) => c.nodeType === 3 && c.textContent!.trim())).map((e) => parseFloat(getComputedStyle(e).fontSize));
      return Math.min(...tamanhos) * zoom;
    });
  const antes = await menorLetra();
  await abrePainel(page, "x6030");
  // R-26: não aumenta (0,05 px de folga de arredondamento); encolher até o zoom mínimo é o reenquadre normal
  await page.waitForTimeout(800);
  expect(await menorLetra()).toBeLessThanOrEqual(antes + 0.05);
  // mesmo topo (±1 px) que o cartão x6030: pelo menos 2 cartões na fileira (5 por fileira a 984 px, conta da A-12)
  const alvo = await caixa(no(page, "x6030"));
  const naFileira = await page.locator(".react-flow__node").evaluateAll((ns, y) => ns.filter((n) => Math.abs(n.getBoundingClientRect().top - y) <= 1).length, alvo.y);
  expect(naFileira).toBeGreaterThanOrEqual(2);
  // o título do painel é o h2 com tabindex -1: recebe o foco e não tem contorno
  const titulo = page.locator('h2[tabindex="-1"]').first();
  await expect(titulo).toBeFocused();
  expect(await titulo.evaluate((e) => getComputedStyle(e).outlineStyle)).toBe("none");
});

test("A-19a: supervisor concluído sem WORKER diz 'fez tudo sozinho, sem WORKER', com letra de 13 a 15 px na tela", async ({ page, start }) => {
  await tarefaSem(page, start, { n: 0, chefe: ESTADOS[0] });
  await expect(page.getByTestId("node-equipe")).toHaveText("fez tudo sozinho, sem WORKER");
  // um cartão só: zoom 0,8 (openView). Letra na tela = fonte CSS × 0,8, entre 13 e 15 px
  const tela = await letraNaTela(page, '[data-testid="node-equipe"]');
  expect(tela).toBeGreaterThanOrEqual(13);
  expect(tela).toBeLessThanOrEqual(15);
});

test("A-19b: supervisor em andamento sem WORKER diz 'ainda sem WORKER', com letra de 13 a 15 px na tela", async ({ page, start }) => {
  await tarefaSem(page, start, { n: 0, chefe: ESTADOS[7] });
  await expect(page.getByTestId("node-equipe")).toHaveText("ainda sem WORKER");
  // mesma conta de A-19a: fonte × 0,8 entre 13 e 15 px
  const tela = await letraNaTela(page, '[data-testid="node-equipe"]');
  expect(tela).toBeGreaterThanOrEqual(13);
  expect(tela).toBeLessThanOrEqual(15);
});

test("A-19c: com um WORKER, nenhum dos dois textos aparece", async ({ page, start }) => {
  await tarefaSem(page, start, { n: 1, chefe: ESTADOS[0] });
  await expect(page.locator(".react-flow__node")).toHaveCount(2);
  await expect(page.getByTestId("node-equipe")).toHaveCount(0);
});

test("A-19d: WORKER da Factory sem SUPERVISOR registrado diz 'sem SUPERVISOR registrado'", async ({ page, start }) => {
  // raiz com papel worker e pasta de worktree do cvg (nome inventado): sem SUPERVISOR no registro
  await tarefaSem(page, start, { n: 0, muda: (t) => { t.nodes[0].papel = "worker"; t.nodes[0].cwd = "/tmp/cvg-wt-loja-aurora"; } });
  await expect(page.getByTestId("node-equipe")).toHaveText("sem SUPERVISOR registrado");
});

test("A-19e: conversa comum, sem equipe, não mostra nada", async ({ page, start }) => {
  // papel agente e sem pasta de worktree: uma conversa, não um trabalho da Factory
  await tarefaSem(page, start, { n: 0, muda: (t) => { t.nodes[0].papel = "agente"; t.nodes[0].cwd = null; } });
  await expect(page.locator(".react-flow__node")).toHaveCount(1);
  await expect(page.getByTestId("node-equipe")).toHaveCount(0);
});

for (const [idioma, texto] of [["pt", "fez tudo sozinho, sem WORKER"], ["es", "hizo todo solo, sin WORKER"], ["en", "did it all alone, no WORKER"]] as const)
  test(`A-19f (${idioma}): o texto de quem trabalhou sem equipe sai no idioma escolhido`, async ({ page, start }) => {
    await tarefaSem(page, start, { n: 0, chefe: ESTADOS[0], idioma });
    await expect(page.getByTestId("node-equipe")).toHaveText(texto);
  });
