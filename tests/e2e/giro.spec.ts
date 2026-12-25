// F18a giro: só quem está em andamento gira, devagar e no sentido horário; no máximo 6, só à vista, e dá para pausar.
import type { Page } from "@playwright/test";
import { expect, node, openRun, test } from "./app";

const estado = (codigo: string, texto: string) => ({ codigo, texto, motivo: null, prova: "registro de teste" });
const ANDANDO = estado("andamento", "Em andamento");
const PRONTO = estado("concluido", "Concluído");

/** Um supervisor e `n` workers em andamento, mais dois concluídos; `muda` altera a árvore a cada pedido. */
const simula = (page: Page, n: number, muda: (t: any) => void = () => {}) =>
  page.route("**/api/runs/*/tree", async (route) => {
    const tree = await (await route.fetch()).json();
    const boss = tree.nodes.find((x: any) => x.id === tree.root);
    const filho = (id: number, e: object, minuto: number) => ({
      ...boss, id, externalId: `x${id}`, name: `etapa ${id}`, hasChildren: false, judgment: null, papel: "worker", role: null, estado: e,
      own: { ...boss.own, startedAt: `2026-12-22T18:${String(minuto).padStart(2, "0")}:00Z`, endedAt: null },
    });
    const filhos = [...Array.from({ length: n }, (_, i) => filho(5000 + i, ANDANDO, i)), filho(6000, PRONTO, 40), filho(6001, PRONTO, 41)];
    const t = { ...tree, nodes: [{ ...boss, estado: n ? ANDANDO : PRONTO }, ...filhos], edges: filhos.map((w) => ({ from: tree.root, to: w.id, kind: "spawn" })) };
    muda(t);
    await route.fulfill({ json: t });
  });

/** Animações em execução no documento, com a caixa de cada uma. */
const girando = (page: Page) =>
  page.evaluate(() =>
    // os anéis da pílula ao vivo não são o giro das caixas
    document.getAnimations().filter((a) => a.playState === "running" && !(a.effect as KeyframeEffect).target!.closest(".ao-vivo")).map((a) => {
      const alvo = (a.effect as KeyframeEffect).target as HTMLElement;
      const t = a.effect!.getTiming();
      return { nome: (a as CSSAnimation).animationName, caixa: alvo.closest(".react-flow__node")?.querySelector<HTMLElement>(".grafo-no")?.dataset.externalId ?? alvo.tagName, duracao: t.duration, voltas: t.iterations === Infinity ? "sem fim" : t.iterations, curva: getComputedStyle(alvo).animationTimingFunction };
    }));
const aneis = (page: Page) => page.getByTestId("anel");
const botao = (page: Page, nome: string) => page.getByTestId("graph-controls").getByRole("button", { name: nome, exact: true });

for (const [w, h] of [[1248, 790], [984, 662]] as const)
  test(`GI-1: ${w}×${h}: só quem está em andamento gira, uma volta a cada 10 s, no sentido horário`, async ({ page, start }) => {
    const app = await start();
    await page.setViewportSize({ width: w, height: h });
    await simula(page, 3);
    await openRun(page, app, "tree-main");
    await botao(page, "Centralizar tudo").click();
    await expect.poll(async () => (await girando(page)).length).toBe(4);
    for (const g of await girando(page)) {
      expect(g).toMatchObject({ nome: "giro", duracao: 10_000, voltas: "sem fim", curva: "linear" });
      await expect(node(page, g.caixa)).toHaveAttribute("data-estado", "andamento");
    }
    await expect(aneis(page)).toHaveCount(4);
    await expect(page.locator('.react-flow__node.caixa-concluido [data-testid="anel"]')).toHaveCount(0);
    // parado em 2,5 s, um quarto de volta: 90° no sentido horário (o anti-horário trocaria os sinais)
    const matriz = await page.evaluate(() => {
      const a = document.getAnimations().find((x) => (x as CSSAnimation).animationName === "giro")!;
      a.pause();
      a.currentTime = 2500;
      const m = new DOMMatrix(getComputedStyle((a.effect as KeyframeEffect).target!).transform);
      return [m.a, m.b, m.c, m.d].map((v) => Math.round(v * 1000) / 1000 + 0);
    });
    expect(matriz).toEqual([0, 1, -1, 0]);
  });

// a pausa é a da pílula (folha ao-vivo-em-todas): o botão do movimento saiu do desenho
const pausaNaPilula = async (page: Page) => {
  if (!(await page.locator(".ao-painel").isVisible())) await page.locator(".ao-vivo > button").first().click();
  await page.locator(".ao-pausa").click();
  await page.keyboard.press("Escape");
};

test("GI-2: sem ninguém em andamento nada se move, e a barra do desenho não tem botão de pausa", async ({ page, start }) => {
  const app = await start();
  await simula(page, 0);
  await openRun(page, app, "tree-main");
  await expect(aneis(page)).toHaveCount(0);
  expect(await girando(page)).toEqual([]);
  await expect(page.getByTestId("graph-controls").getByRole("button", { name: /Pausar movimento|Retomar movimento/ })).toHaveCount(0);
});

test("GI-3: no máximo 6 giram, com o supervisor e os que começaram por último; os outros têm o anel parado", async ({ page, start }) => {
  const app = await start();
  await page.setViewportSize({ width: 1440, height: 900 });
  await simula(page, 10);
  await openRun(page, app, "tree-main");
  await botao(page, "Centralizar tudo").click();
  await expect(aneis(page)).toHaveCount(11);
  await expect.poll(async () => (await girando(page)).map((g) => g.caixa).sort()).toEqual(["tree-main", "x5005", "x5006", "x5007", "x5008", "x5009"]);
});

test("GI-4: caixa fora da vista não gira; quando volta, gira", async ({ page, start }) => {
  const app = await start();
  await page.setViewportSize({ width: 1248, height: 790 });
  await simula(page, 4);
  await openRun(page, app, "tree-main");
  await botao(page, "Centralizar tudo").click();
  await expect.poll(async () => (await girando(page)).length).toBe(5);
  for (let i = 0; i < 8; i++) await botao(page, "Aproximar").click();
  const avista = () =>
    page.evaluate(() => {
      const c = document.querySelector(".grafo-area")!.getBoundingClientRect();
      return [...document.querySelectorAll<HTMLElement>(".anel")].filter((a) => {
        const r = a.getBoundingClientRect();
        return r.right > c.left && r.left < c.right && r.bottom > c.top && r.top < c.bottom;
      }).length;
    });
  await expect.poll(async () => (await avista()) < 5, { message: "o zoom tira caixas da vista" }).toBe(true);
  await expect.poll(async () => (await girando(page)).length === (await avista())).toBe(true);
  await botao(page, "Centralizar tudo").click();
  await expect.poll(async () => (await girando(page)).length).toBe(5);
});

test("GI-5: pausar pela pílula para tudo onde está; recarregar volta ao vivo (R-7); retomar continua", async ({ page, start }) => {
  const app = await start();
  await simula(page, 2);
  await openRun(page, app, "tree-main");
  await botao(page, "Centralizar tudo").click();
  await expect.poll(async () => (await girando(page)).length).toBe(3);
  const angulo = () => page.evaluate(() => getComputedStyle(document.querySelector(".anel[data-gira] > span")!).transform);
  await pausaNaPilula(page);
  await expect(page.locator(".ao-pilula")).toHaveAttribute("data-estado", "pausado");
  await expect.poll(async () => (await girando(page)).length).toBe(0);
  // a pausa só vale no quadro seguinte ao clique: espera por ela antes de ler o ângulo
  await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.ready)).then(() => undefined));
  const parado = await angulo();
  expect(parado).not.toBe("none");
  await page.waitForTimeout(300);
  expect(await angulo(), "parado onde estava").toBe(parado);
  // a pausa não sobrevive a recarregar: a página volta ao vivo e os anéis giram de novo
  await page.reload();
  await expect(page.locator(".ao-pilula")).toHaveAttribute("data-estado", "vivo");
  await expect(aneis(page)).toHaveCount(3);
  await expect.poll(async () => (await girando(page)).length).toBe(3);
});

test("GI-6: com movimento reduzido no sistema nada gira, o anel fica à vista, e a pausa não começa sozinha", async ({ page, start }) => {
  const app = await start();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await simula(page, 2);
  await openRun(page, app, "tree-main");
  await expect(aneis(page)).toHaveCount(3);
  // o sistema pedir menos movimento para as animações, não para os dados: a página segue ao vivo (B-6)
  await expect(page.locator(".ao-pilula")).toHaveAttribute("data-estado", "vivo");
  expect(await page.evaluate(() => document.documentElement.hasAttribute("data-pausado"))).toBe(false);
  expect(await girando(page)).toEqual([]);
  const anel = await aneis(page).first().evaluate((a) => {
    const [c, q] = [a.closest(".react-flow__node")!.getBoundingClientRect(), a.firstElementChild!];
    const r = a.getBoundingClientRect();
    return { mesmo: Math.max(Math.abs(c.x - r.x), Math.abs(c.y - r.y), Math.abs(c.width - r.width), Math.abs(c.height - r.height)), cores: getComputedStyle(q).backgroundImage.includes("conic-gradient") };
  });
  expect(anel.mesmo, "o anel cobre o contorno da caixa").toBeLessThanOrEqual(0.5);
  expect(anel.cores).toBe(true);
});

test("GI-7: a atualização ao vivo não recomeça a volta, e quem termina para", async ({ page, start }) => {
  await page.addInitScript(() => {
    const w = window as any;
    w.__fontes = [];
    w.EventSource = class extends EventTarget {
      constructor() {
        super();
        w.__fontes.push(this);
      }
      close() {}
    };
  });
  const app = await start();
  let custo = 0;
  let terminou = false;
  await simula(page, 2, (t) => {
    t.nodes[1].own = { ...t.nodes[1].own, nanoUsd: 1_000_000_000 + custo };
    if (terminou) t.nodes[2].estado = PRONTO;
  });
  await openRun(page, app, "tree-main");
  await botao(page, "Centralizar tudo").click();
  await expect.poll(async () => (await girando(page)).length).toBe(3);
  const inicio = () =>
    page.evaluate(() => {
      const a = document.getAnimations().find((x) => ((x.effect as KeyframeEffect).target as HTMLElement).closest(".react-flow__node")?.querySelector<HTMLElement>(".grafo-no")?.dataset.externalId === "x5000");
      return a?.startTime ?? null;
    });
  // a animação recém-criada já conta como "running", mas a hora de início só existe um quadro depois
  await expect.poll(inicio).not.toBeNull();
  const antes = await inicio();
  const avisa = () => page.evaluate((id) => (window as any).__fontes.at(-1).dispatchEvent(Object.assign(new Event("change"), { data: JSON.stringify({ ts: `t${Math.random()}`, runIds: [id] }) })), app.runId("tree-main"));
  custo = 7_000_000_000;
  await avisa();
  await expect(node(page, "x5000").getByTestId("node-own-usd")).toContainText("8,00");
  await expect.poll(async () => (await girando(page)).length).toBe(3);
  expect(await inicio(), "a mesma volta continua").toBe(antes);
  terminou = true;
  await avisa();
  await expect(node(page, "x5001")).toHaveAttribute("data-estado", "concluido");
  await expect.poll(async () => (await girando(page)).map((g) => g.caixa).sort()).toEqual(["tree-main", "x5000"]);
});

test("GI-8: o anel não atrapalha o clique e fica só no contorno", async ({ page, start }) => {
  const app = await start();
  await simula(page, 2);
  await openRun(page, app, "tree-main");
  await botao(page, "Centralizar tudo").click();
  await expect(aneis(page)).toHaveCount(3);
  const q = await aneis(page).nth(1).evaluate((a) => {
    const s = getComputedStyle(a);
    const quadrado = a.firstElementChild as HTMLElement;
    return { cliques: s.pointerEvents, corta: s.overflow, mascara: s.maskImage !== "none" && s.maskComposite.includes("exclude"), lado: quadrado.offsetWidth, diagonal: Math.hypot((a as HTMLElement).offsetWidth, (a as HTMLElement).offsetHeight), oculto: a.getAttribute("aria-hidden") };
  });
  expect([q.cliques, q.corta, q.mascara, q.oculto]).toEqual(["none", "hidden", true, "true"]);
  expect(q.lado, "o quadrado cobre os cantos em qualquer ângulo").toBeGreaterThanOrEqual(q.diagonal);
  const c = (await page.locator(".react-flow__node", { has: node(page, "x5000") }).boundingBox())!;
  await page.mouse.click(c.x + 1, c.y + c.height / 2);
  await expect(page.getByTestId("detail")).toBeVisible();
});
