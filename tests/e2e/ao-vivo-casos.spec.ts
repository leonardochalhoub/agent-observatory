// Tabela de casos do ao vivo: o teste manda os eventos (EventSource falso) e muda o que a rota devolve.
import type { Page } from "@playwright/test";
import { type App, expect, node, openRun, test } from "./app";

type Estado = { tree?: (t: any) => void; runs?: (r: any) => void };

async function prepara(page: Page, app: App, st: Estado, pedidos: { tree: number; runs: number }) {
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
  await page.route("**/api/runs/*/tree", async (route) => {
    pedidos.tree++;
    const t = await (await route.fetch()).json();
    st.tree?.(t);
    await route.fulfill({ json: t });
  });
  await page.route(/\/api\/runs(\?.*)?$/, async (route) => {
    pedidos.runs++;
    const r = await (await route.fetch()).json();
    st.runs?.(r);
    await route.fulfill({ json: r });
  });
}

const manda = (page: Page, tipo: string, data?: string) =>
  page.evaluate(([tipo, data]) => (window as any).__fontes.at(-1).dispatchEvent(Object.assign(new Event(tipo!), { data })), [tipo, data] as const);
let n = 0;
const aviso = (runIds: number[]) => JSON.stringify({ ts: `t${++n}`, runIds });
// a pílula (execução e lista): "vivo" é a conexão boa; a primeira queda com dado de menos de 30 s é "recente"
const rotulo = (page: Page) => page.locator(".ao-pilula");
const visibilidade = (page: Page, v: string) =>
  page.evaluate((v) => {
    (window as any).__vis = v;
    document.dispatchEvent(new Event("visibilitychange"));
  }, v);

const ALVO = "agent-sup-a";
const doAlvo = (t: any) => t.nodes.find((x: any) => x.externalId === ALVO);
const rodando = (t: any) => {
  const a = doAlvo(t);
  a.status = "running";
  a.own.endedAt = null;
};
const agenteNovo = (t: any) => {
  const a = doAlvo(t);
  t.nodes.push({ ...a, id: 9501, externalId: "novo-worker", name: "novo worker" });
  t.edges.push({ ...t.edges.find((e: any) => e.to === a.id), to: 9501 });
};
const custoMaior = (t: any) => {
  doAlvo(t).own.nanoUsd += 7_000_000_000;
};

/** Cada tela: abre a aba, conta agentes e lê o estado e o custo do agente alvo. */
const TELAS = [
  {
    nome: "grafo",
    abre: async (_p: Page) => {},
    agentes: (p: Page) => p.getByTestId("node"),
    estado: (p: Page) => node(p, ALVO),
    custo: (p: Page) => node(p, ALVO).getByTestId("node-own-usd"),
  },
  {
    nome: "linha do tempo",
    abre: (p: Page) => p.getByTestId("tab-linha").click(),
    agentes: (p: Page) => p.getByTestId("lane"),
    estado: (p: Page) => p.locator(`[data-testid="lane"][data-external-id="${ALVO}"]`),
    custo: (p: Page) => p.locator(`[data-testid="lane"][data-external-id="${ALVO}"] [data-field="usd"] dd`),
  },
  {
    nome: "tabela",
    abre: (p: Page) => p.getByTestId("tab-tabela").click(),
    agentes: (p: Page) => p.getByTestId("linha-agente"),
    // as linhas saem na ordem de `nodes`: o índice do alvo é o da árvore
    estado: (p: Page, i: number) => p.getByTestId("linha-agente").nth(i).locator('[data-coluna="estado"]'),
    custo: (p: Page, i: number) => p.getByTestId("linha-agente").nth(i).locator('[data-coluna="custo"]'),
  },
] as const;

for (const tela of TELAS) {
  test.describe(`ao vivo: ${tela.nome}`, () => {
    async function monta(page: Page, app: App, muda?: (t: any) => void) {
      const st: Estado = { tree: muda };
      const pedidos = { tree: 0, runs: 0 };
      await prepara(page, app, st, pedidos);
      const id = app.runId("sup-main");
      const i = (await app.json(`/api/runs/${id}/tree`)).nodes.findIndex((x: any) => x.externalId === ALVO);
      await openRun(page, app, "sup-main");
      await tela.abre(page);
      await expect(tela.agentes(page)).toHaveCount(3);
      await manda(page, "open");
      return { st, pedidos, id, i };
    }

    test("agente novo aparece sem recarregar", async ({ page, start }) => {
      const app = await start();
      const m = await monta(page, app);
      m.st.tree = agenteNovo;
      await manda(page, "change", aviso([m.id]));
      await expect(tela.agentes(page)).toHaveCount(4);
    });

    test("fim de um agente", async ({ page, start }) => {
      const app = await start();
      const m = await monta(page, app, rodando);
      const estado = tela.estado(page, m.i);
      const emAndamento = async () => (tela.nome === "grafo" ? (await estado.getAttribute("data-status")) === "running" : (await estado.innerText()).includes("em andamento"));
      expect(await emAndamento()).toBe(true);
      m.st.tree = undefined;
      await manda(page, "change", aviso([m.id]));
      await expect.poll(emAndamento).toBe(false);
    });

    test("custo que muda", async ({ page, start }) => {
      const app = await start();
      const m = await monta(page, app);
      const custo = tela.custo(page, m.i);
      const antes = await custo.innerText();
      m.st.tree = custoMaior;
      await manda(page, "change", aviso([m.id]));
      await expect(custo).not.toHaveText(antes);
    });

    test("conexão que cai e volta", async ({ page, start }) => {
      const app = await start();
      const m = await monta(page, app);
      await expect(rotulo(page)).toHaveAttribute("data-estado", "vivo");
      await manda(page, "error");
      await expect(rotulo(page)).toHaveAttribute("data-estado", "recente");
      m.st.tree = agenteNovo;
      await expect.poll(() => page.evaluate(() => (window as any).__fontes.length)).toBe(2);
      await manda(page, "open");
      await expect(rotulo(page)).toHaveAttribute("data-estado", "vivo");
      await expect(tela.agentes(page)).toHaveCount(4);
    });

    test("evento repetido não busca de novo", async ({ page, start }) => {
      const app = await start();
      const m = await monta(page, app);
      const dado = aviso([m.id]);
      const antes = m.pedidos.tree;
      await manda(page, "change", dado);
      await expect.poll(() => m.pedidos.tree).toBeGreaterThan(antes);
      await page.waitForTimeout(500);
      const depois = m.pedidos.tree;
      await manda(page, "change", dado);
      await page.waitForTimeout(500);
      expect(m.pedidos.tree).toBe(depois);
      await expect(rotulo(page)).toHaveAttribute("data-estado", "vivo");
      await expect(page.locator(".ao-hora")).toHaveText(/^\d\d:\d\d:\d\d$/);
    });

    test("aba em segundo plano busca só ao voltar", async ({ page, start }) => {
      const app = await start();
      const m = await monta(page, app);
      await visibilidade(page, "hidden");
      m.st.tree = agenteNovo;
      const antes = m.pedidos.tree;
      await manda(page, "change", aviso([m.id]));
      await page.waitForTimeout(500);
      expect(m.pedidos.tree).toBe(antes);
      await visibilidade(page, "visible");
      await expect(tela.agentes(page)).toHaveCount(4);
    });

    test("aviso de outro run não muda a página", async ({ page, start }) => {
      const app = await start();
      const m = await monta(page, app);
      m.st.tree = agenteNovo;
      const antes = m.pedidos.tree;
      await manda(page, "change", aviso([999_999]));
      await page.waitForTimeout(500);
      expect(m.pedidos.tree).toBe(antes);
      await expect(tela.agentes(page)).toHaveCount(3);
      // o do próprio run, sim: prova que o canal está ligado
      await manda(page, "change", aviso([m.id]));
      await expect(tela.agentes(page)).toHaveCount(4);
    });
  });
}

test.describe("ao vivo: lista", () => {
  async function monta(page: Page, app: App) {
    const st: Estado = {};
    const pedidos = { tree: 0, runs: 0 };
    await prepara(page, app, st, pedidos);
    await page.goto(app.url("/execucoes"));
    const itens = page.getByTestId("run-item");
    await expect(itens.first()).toBeVisible();
    await manda(page, "open");
    const total = await itens.count();
    // a lista paginada vem ordenada e com as contagens do servidor: a nova entra no topo e conta
    const novo = (r: any) => {
      r.runs.unshift({ ...r.runs.find((x: any) => x.externalId === "sup-main"), id: 9601, label: "Execução ao vivo", startedAt: "2027-01-01T00:00:00.000Z" });
      if (typeof r.all === "number") {
        r.all++;
        r.count++;
      }
    };
    return { st, pedidos, itens, total, novo };
  }

  test("execução nova aparece, com a hora do último dado", async ({ page, start }) => {
    const m = await monta(page, await start());
    await expect(rotulo(page)).toHaveAttribute("data-estado", "vivo");
    m.st.runs = m.novo;
    await manda(page, "change", aviso([9601]));
    await expect(m.itens).toHaveCount(m.total + 1);
    await expect(m.itens.first()).toContainText("Execução ao vivo");
    await expect(rotulo(page)).toHaveAttribute("data-estado", "vivo");
    await expect(page.locator(".ao-hora")).toHaveText(/^\d\d:\d\d:\d\d$/);
  });

  test("conexão que cai e volta", async ({ page, start }) => {
    const m = await monta(page, await start());
    await manda(page, "error");
    await expect(rotulo(page)).toHaveAttribute("data-estado", "recente");
    m.st.runs = m.novo;
    await expect.poll(() => page.evaluate(() => (window as any).__fontes.length)).toBe(2);
    await manda(page, "open");
    await expect(rotulo(page)).toHaveAttribute("data-estado", "vivo");
    await expect(m.itens).toHaveCount(m.total + 1);
  });

  test("aba em segundo plano busca só ao voltar", async ({ page, start }) => {
    const m = await monta(page, await start());
    await visibilidade(page, "hidden");
    m.st.runs = m.novo;
    const antes = m.pedidos.runs;
    await manda(page, "change", aviso([9601]));
    await page.waitForTimeout(500);
    expect(m.pedidos.runs).toBe(antes);
    await visibilidade(page, "visible");
    await expect(m.itens).toHaveCount(m.total + 1);
  });

  test("FinOps monta a pílula na faixa e abre o canal ao vivo", async ({ page, start }) => {
    const app = await start();
    await prepara(page, app, {}, { tree: 0, runs: 0 });
    await page.goto(app.url("/finops"));
    await expect(page.getByTestId("finops-total")).toBeVisible();
    await expect(page.getByTestId("faixa").locator(".ao-pilula")).toBeVisible();
    await expect.poll(() => page.evaluate(() => (window as any).__fontes.length)).toBe(1);
  });
});
