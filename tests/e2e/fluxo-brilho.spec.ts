// o que só o navegador prova no quadro ao vivo.
// A resposta de /api/factories/fluxo é inventada (Loja Aurora), no formato de `vivas` (lugar, desde, deduzida, modo).
import type { Browser, Locator, Page } from "@playwright/test";
import { type App, expect, test } from "./app";

const IDS = ["pedido", "spec", "aprova", "plano", "implementa", "verifica", "evidencia", "pr", "release", "retorno", "supervisor"];
const item = (n: number) => ({ texto: `Loja Aurora ${n}`, href: `/tarefas/${n}`, worker: null, especialista: null, desde: "2026-12-28T13:00:00Z" });
const numeros = (n: number) => Array.from({ length: n }, (_, i) => 1 + i);

type Lugar = { tipo: "etapa"; etapa: string } | { tipo: "seta"; de: string; ate: string };
interface Viva { tarefa: number; lugar: Lugar; modo?: string }

/** A resposta da conta: as etapas com os itens, `vivas` com um lugar só por tarefa, e a lição do retorno. */
function corpo(vivas: Viva[], itens: Record<string, number[]> = {}, licoes = 0) {
  const etapas = Object.fromEntries(
    IDS.map((id) => {
      const nums = id === "retorno" ? [] : (itens[id] ?? []);
      return [id, { n: id === "retorno" ? licoes : nums.length, parcial: false, itens: nums.map(item) }];
    }),
  );
  return {
    periodo: { chave: "semana", rotulo: "21/12/2026 a 27/12/2026" },
    registro: "lido",
    passagens: "lido",
    etapas,
    vivas: vivas.map((v) => ({ tarefa: v.tarefa, lugar: v.lugar, desde: "2026-12-28T13:00:00Z", deduzida: false, modo: v.modo ?? null })),
  };
}
const naEtapa = (etapa: string, n: number): Viva[] => numeros(n).map((tarefa) => ({ tarefa, lugar: { tipo: "etapa", etapa } }));

const factory = (id: string) => ({ id, nome: `Factory ${id}`, resumo: "Loja.", repos: [id], estado: "parada", agentesAgora: 0, ultimaAtividade: null, tarefas: [], concluidas: 0, execucoes: 0, nanoUsd: null, semPreco: 0, tokens: null, partes: [], listas: { execucoes: 0, traces: 0 } });
const LISTA = { periodo: { chave: "semana", rotulo: "21/12/2026 a 27/12/2026" }, avisos: [], factories: [factory("aurora")], sem: factory("sem-factory") };

async function abre(browser: Browser, app: App, dados: () => unknown, largura = 1272): Promise<Page> {
  const contexto = await browser.newContext({ viewport: { width: largura, height: 649 } });
  const page = await contexto.newPage();
  await page.route(/\/api\/factories\?/, (r) => r.fulfill({ json: LISTA }));
  await page.route("**/api/factories/fluxo*", (r) => r.fulfill({ json: dados() }));
  await page.goto(app.url("/factories"));
  // as caixas só existem depois da resposta da API: sem esta espera, as leituras do DOM rodam antes do desenho
  await expect(page.getByTestId("fluxo-etapa-pedido")).toBeAttached();
  return page;
}
async function recarrega(page: Page) {
  await page.reload();
  await expect(page.getByTestId("fluxo-etapa-pedido")).toBeAttached();
}
const brilhoDe = (page: Page, etapa: string): Locator => page.getByTestId(`fluxo-etapa-${etapa}`).getByTestId("fluxo-brilho");

/** O anel da caixa com tarefa viva, lido no navegador: a faixa, a borda da etapa, o fundo e o anel do cartão em andamento. */
function anel(page: Page, etapa: string) {
  return page.evaluate((id) => {
    const caixa = document.querySelector(`[data-testid="fluxo-etapa-${id}"]`) as HTMLElement;
    const papel = caixa.querySelector(".fluxo-papel") as HTMLElement | null;
    const estilo = getComputedStyle(caixa);
    return {
      anelDoCartao: caixa.querySelector(".anel") !== null,
      borda: estilo.borderTopColor,
      bordaLargura: parseFloat(estilo.borderTopWidth),
      fundo: estilo.backgroundImage,
      // o recuo do miolo (left computado, sem arredondar) mais a borda da caixa: a faixa desde a borda de fora
      faixa: papel ? parseFloat(getComputedStyle(papel).left) + parseFloat(estilo.borderLeftWidth) : null,
      combinacao: (caixa.dataset.cores ?? "").split(",")[0],
    };
  }, etapa);
}

/** As duas cores da combinação `k` no tema atual, escritas como o navegador as escreve (rgb). */
function cores(page: Page, k: string) {
  return page.evaluate((n) => {
    const sonda = document.createElement("i");
    document.body.append(sonda);
    const cor = (lado: string) => {
      sonda.style.color = `var(--brilho-${n}-${lado})`;
      return getComputedStyle(sonda).color;
    };
    const duas = [cor("a"), cor("b")];
    sonda.remove();
    return duas;
  }, k);
}

test("B-1 só as tarefas vivas brilham: a planejada não, a em andamento e a que espera o gate humano sim", async ({ browser, start }) => {
  const app = await start();
  const page = await abre(browser, app, () =>
    corpo(
      [
        { tarefa: 2, lugar: { tipo: "etapa", etapa: "implementa" } },
        { tarefa: 3, lugar: { tipo: "etapa", etapa: "aprova" }, modo: "humano" },
      ],
      { pedido: [1], implementa: [2], aprova: [3] },
    ),
  );
  await expect(brilhoDe(page, "implementa")).toHaveCount(1);
  await expect(brilhoDe(page, "aprova")).toHaveCount(1);
  await expect(brilhoDe(page, "pedido")).toHaveCount(0);
});

test("B-2 oito tarefas vivas em oito lugares têm oito combinações diferentes, e as mesmas depois de recarregar", async ({ browser, start }) => {
  const app = await start();
  const lugares: Lugar[] = [
    { tipo: "etapa", etapa: "spec" },
    { tipo: "etapa", etapa: "aprova" },
    { tipo: "etapa", etapa: "plano" },
    { tipo: "etapa", etapa: "implementa" },
    { tipo: "etapa", etapa: "verifica" },
    { tipo: "etapa", etapa: "evidencia" },
    { tipo: "etapa", etapa: "pr" },
    { tipo: "seta", de: "pedido", ate: "spec" },
  ];
  const page = await abre(browser, app, () => corpo(lugares.map((lugar, i) => ({ tarefa: 701 + i, lugar }))));
  const cores = (): Promise<string[]> =>
    page.evaluate((): string[] => {
      const lista = [...document.querySelectorAll('[data-testid^="fluxo-etapa-"], [data-testid="fluxo-seta"]')];
      return lista.map((el) => (el as HTMLElement).dataset.cores ?? "").filter((c) => c !== "");
    });
  // a seta tem um elemento por trecho: conta-se a cor, não o elemento
  const unicos = [...new Set(await cores())].sort();
  expect(unicos).toHaveLength(8);
  expect(unicos.every((c) => c.split(",").length === 1)).toBe(true);
  await recarrega(page);
  expect([...new Set(await cores())].sort()).toEqual(unicos);
});

test("B-3 com 1, 2, 4 e 8 tarefas na mesma etapa, a força cresce e todas as cores entram na mistura", async ({ browser, start }) => {
  const app = await start();
  let quantas = 1;
  const page = await abre(browser, app, () => corpo(naEtapa("implementa", quantas), { implementa: numeros(quantas) }));
  let anterior = 0;
  for (const n of [1, 2, 4, 8]) {
    quantas = n;
    await recarrega(page);
    const atributo = await page.getByTestId("fluxo-etapa-implementa").getAttribute("data-cores");
    expect(atributo, `data-cores com ${n} tarefas`).not.toBeNull();
    const cores = atributo!.split(",");
    expect(cores).toHaveLength(n);
    expect(new Set(cores).size).toBe(n);
    const brilho = brilhoDe(page, "implementa");
    const mistura = (await brilho.getAttribute("style")) ?? "";
    for (const k of cores) expect(mistura).toContain(`var(--brilho-${k}-a)`);
    const ganho = await brilho.evaluate((el) => Number(getComputedStyle(el).getPropertyValue("--ganho")));
    expect(ganho).toBeCloseTo(1 + 0.15 * (n - 1), 3);
    expect(ganho).toBeGreaterThan(anterior);
    anterior = ganho;
  }
});

test("B-4 a seta acende só entre as duas etapas, no sentido do movimento, na ida e na volta", async ({ browser, start }) => {
  const app = await start();
  const page = await abre(browser, app, () =>
    corpo([
      { tarefa: 9, lugar: { tipo: "seta", de: "spec", ate: "aprova" } },
      { tarefa: 10, lugar: { tipo: "seta", de: "verifica", ate: "implementa" } },
    ]),
  );
  await expect.poll(() => page.locator('[data-testid="fluxo-seta"]').count()).toBeGreaterThan(0);
  const acesas = await page.locator('[data-testid="fluxo-seta"]').evaluateAll((els) =>
    [...new Set(els.map((e) => `${(e as HTMLElement).dataset.de}>${(e as HTMLElement).dataset.ate}:${(e as HTMLElement).dataset.sentido}`))].sort(),
  );
  expect(acesas).toEqual(["implementa>verifica:volta", "spec>aprova:ida"]);
});

test("B-5 o brilho não preenche a caixa: o miolo com tarefa tem o fundo e a cor do nome da caixa sem tarefa", async ({ browser, start }) => {
  const app = await start();
  const page = await abre(browser, app, () => corpo(naEtapa("implementa", 2), { implementa: [1, 2], plano: [4] }));
  // o anel é o fundo da caixa com tarefa (B-9): o que não pode preencher é o miolo, o papel
  const estilos = await page.evaluate(() =>
    ['[data-testid="fluxo-etapa-implementa"] .fluxo-papel', '[data-testid="fluxo-etapa-plano"]'].map((seletor) => {
      const alvo = document.querySelector(seletor) as HTMLElement;
      return { fundo: getComputedStyle(alvo).backgroundColor, nome: getComputedStyle(alvo.closest(".fluxo-no")!.querySelector("strong")!).color };
    }),
  );
  expect(estilos[0]).toEqual(estilos[1]);
});

test("B-6 com o movimento reduzido ou pausado, o brilho não gira", async ({ browser, start }) => {
  const app = await start();
  const page = await abre(browser, app, () => corpo(naEtapa("implementa", 1), { implementa: [1] }));
  const brilho = brilhoDe(page, "implementa");
  await expect(brilho).toHaveCount(1);
  expect(await brilho.evaluate((el) => getComputedStyle(el).animationName)).toBe("fluxo-gira");
  // o pausar é o do painel Ao vivo, fechado por padrão: abre o painel antes de clicar
  await page.getByTestId("faixa").locator(".ao-vivo > button").click();
  await expect(page.locator(".ao-painel")).toBeVisible();
  await page.locator("button.ao-pausa").first().click();
  await expect(page.getByTestId("fluxo")).toHaveAttribute("data-pausado", "sim");
  expect(await brilho.evaluate((el) => getComputedStyle(el).animationName)).toBe("none");
  await page.locator("button.ao-pausa").first().click();
  await page.emulateMedia({ reducedMotion: "reduce" });
  expect(await brilho.evaluate((el) => getComputedStyle(el).animationName)).toBe("none");
});

test("B-7 release sem lição nova: a caixa das lições diz 'sem lição nova' e nenhuma seta de volta acende", async ({ browser, start }) => {
  const app = await start();
  const page = await abre(browser, app, () => corpo([], {}, 0));
  await expect(page.getByTestId("fluxo-etapa-retorno")).toContainText("sem lição nova");
  await expect(page.locator('[data-testid="fluxo-seta"][data-de="retorno"]')).toHaveCount(0);
});

test("B-8 no celular, com o brilho, a página não ganha rolagem lateral", async ({ browser, start }) => {
  const app = await start();
  const page = await abre(browser, app, () => corpo(naEtapa("implementa", 8), { implementa: numeros(8) }), 390);
  await expect(page.getByTestId("fluxo-etapa-implementa")).toHaveAttribute("data-cores", /.+/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
});

test("B-9 anel: a caixa com tarefa viva tem uma faixa sólida na cor da tarefa, sem o anel do cartão em andamento nem a borda da etapa, nos dois temas", async ({ browser, start }) => {
  // como a amostra aprovada: o fundo da caixa é o degradê da tarefa. A espessura é o caso B-10; o halo é o de brilho-css B-3
  const app = await start();
  const page = await abre(browser, app, () => corpo(naEtapa("implementa", 1), { implementa: [1] }));
  for (const tema of ["light", "dark"] as const) {
    await page.evaluate((t) => document.documentElement.setAttribute("data-theme", t), tema);
    const a = await anel(page, "implementa");
    expect.soft(a.anelDoCartao, `${tema}: o anel do cartão em andamento não entra na caixa da factory`).toBe(false);
    expect.soft(a.borda === "rgba(0, 0, 0, 0)" || a.bordaLargura === 0, `${tema}: a borda da etapa não aparece por cima da faixa (medida: ${a.bordaLargura} px, ${a.borda})`).toBe(true);
    expect.soft(a.fundo, `${tema}: a faixa é um degradê sólido, e não só o halo`).toContain("conic-gradient");
    const [ca, cb] = await cores(page, a.combinacao);
    expect.soft(a.fundo, `${tema}: a faixa tem a primeira cor da tarefa`).toContain(ca);
    expect.soft(a.fundo, `${tema}: a faixa tem a segunda cor da tarefa`).toContain(cb);
  }
});

test("B-10 anel: a faixa cresce 0,36 px a cada tarefa a mais, de 2,5 px com uma a 5,02 px com oito, nos dois temas", async ({ browser, start }) => {
  const app = await start();
  let quantas = 1;
  const page = await abre(browser, app, () => corpo(naEtapa("implementa", quantas), { implementa: numeros(quantas) }));
  for (const tema of ["light", "dark"] as const) {
    for (const n of [1, 8]) {
      quantas = n;
      await recarrega(page);
      await page.evaluate((t) => document.documentElement.setAttribute("data-theme", t), tema);
      const { faixa } = await anel(page, "implementa");
      const esperada = 2.5 + 0.36 * (n - 1);
      expect.soft(Math.abs((faixa ?? NaN) - esperada), `${tema}, ${n} tarefa(s): faixa de ${esperada.toFixed(2)} px (medida: ${faixa} px)`).toBeLessThan(0.25);
    }
  }
});
