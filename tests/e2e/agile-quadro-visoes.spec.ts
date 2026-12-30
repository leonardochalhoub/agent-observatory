// Tarefa 381: os dois botões do quadro da Agile, "Quadro geral" e "Por épico", e o agrupamento por responsável pelo Filtros.
// Mede só o contrato: os nomes nos três idiomas, a ativa (aria-pressed), o teclado, a posição nas larguras 1272 × 649 e 390 × 844,
// o texto de 14 px, os alvos de 44 px, o vão de 8 px, a tinta (78% em repouso, 100% no passar e no foco), o peso 650 e o sublinhado de 2 px da ativa,
// e o contorno de 2 px com afastamento de 2 px no foco.
// Dados inventados ("Loja Aurora", épicos "Vitrine no ar" e "Carrinho sem pressa", pessoas "Vitrinista" e "Caixa"). As rotas de /api/agile,
// /api/agile/trabalho e /api/agile/sprints são simuladas. Relógio: 24/12/2026 12:00 em São Paulo.
// A tinta é medida como a pessoa vê: a alfa da cor do texto vezes a opacidade de cada elemento até a raiz.
import type { Locator, Page } from "@playwright/test";
import { type App, expect, test } from "./app";

test.use({ timezoneId: "America/Sao_Paulo" });

const AGORA = new Date("2026-12-24T12:00:00-03:00");
const FABRICA = "loja-aurora";

type Lingua = "pt" | "es" | "en";
interface Tela {
  largura: number;
  altura: number;
}
interface Caixa {
  x: number;
  y: number;
  width: number;
  height: number;
}
const DESKTOP: Tela = { largura: 1272, altura: 649 };
const CELULAR: Tela = { largura: 390, altura: 844 };
const TELAS = [DESKTOP, CELULAR];
const NOMES: Record<Lingua, { geral: string; epico: string }> = {
  pt: { geral: "Quadro geral", epico: "Por épico" },
  es: { geral: "Tablero general", epico: "Por épica" },
  en: { geral: "Full board", epico: "By epic" },
};

const EPICOS = [
  { chave: "EP-1", factory: FABRICA, nome: "Vitrine no ar", objetivo: "A vitrine muda a cada estação.", cor: "rosa" },
  { chave: "EP-2", factory: FABRICA, nome: "Carrinho sem pressa", objetivo: "Conta o que falta antes de faltar.", cor: "ocre" },
];

/** Uma história como `/api/agile` a entrega (os campos que o quadro lê). */
function historia(numero: number, titulo: string, epico: string, coluna: "planejada" | "andamento", bot: string, lugar: number) {
  const codigo = coluna === "planejada" ? "criado" : "andamento";
  return {
    numero, chave: `LAU-${numero}`, titulo, epico, factory: FABRICA, coluna, esperaVoce: false, bot,
    pontos: null, comentarios: 0, comecouEm: null, mexidaEm: "2026-12-24T11:00:00-03:00", terminadaEm: null, lugar, revisao: false,
    estado: { codigo, texto: coluna === "planejada" ? "Planejada" : "Em andamento" }, desde: "2026-12-20T12:00:00-03:00", pedidaEm: "2026-12-18T09:00:00-03:00",
    medidoMin: null, comparacao: null,
  };
}
/** EP-1: 101 em andamento e 102 planejada (Vitrinista). EP-2: 103 planejada e 104 em andamento (Caixa). Com EP-2 e "Responsável", a faixa é só Caixa. */
const HISTORIAS = [
  historia(101, "Montar a vitrine de outono", "EP-1", "andamento", "Vitrinista", 1),
  historia(102, "Pendurar os cartazes", "EP-1", "planejada", "Vitrinista", 1),
  historia(103, "Conferir o troco do caixa", "EP-2", "planejada", "Caixa", 2),
  historia(104, "Fechar a conta da semana", "EP-2", "andamento", "Caixa", 2),
];

/** As rotas do Agile: a cena inventada, custos vazios e a Sprint 26 aberta sem histórias (a barra aparece e o chip de fora não). */
async function cena(page: Page) {
  await page.clock.setFixedTime(AGORA);
  await page.route(/\/api\/agile(\?.*)?$/, (rota) =>
    rota.fulfill({ json: { factories: [{ id: FABRICA, nome: "Loja Aurora", sigla: "LAU" }], epicos: EPICOS, historias: HISTORIAS, avisos: [], ordem: { versao: 1, lista: [] } } }),
  );
  await page.route(/\/api\/agile\/trabalho(\?.*)?$/, (rota) => rota.fulfill({ json: { custos: {} } }));
  await page.route(/\/api\/agile\/sprints(\?.*)?$/, (rota) =>
    rota.fulfill({ json: { factory: FABRICA, aberta: { ano: 2026, numero: 26, iniciouEm: "2026-12-22T18:00:00.000Z" }, proxima: null, revisoes: [], membros: [] } }),
  );
}

/** Abre o quadro no tamanho e no idioma pedidos, e espera a primeira história na tela. */
async function abre(page: Page, app: App, tela: Tela, lingua: Lingua = "pt") {
  await page.context().addCookies([{ name: "obs-idioma-escolhido", value: lingua, url: app.origin }]);
  await page.setViewportSize({ width: tela.largura, height: tela.altura });
  await page.goto(app.url("/agile?visao=quadro"));
  await expect(page.locator('[data-testid="quadro-cartao"]').first()).toBeVisible();
}

const visao = (page: Page, nome: string) => page.getByRole("button", { name: nome, exact: true });
const geral = (page: Page) => visao(page, NOMES.pt.geral);
const porEpico = (page: Page) => visao(page, NOMES.pt.epico);
/** O botão de filtros: "Filtros", "Filtros (1)" com um filtro, e "Por responsável" com o agrupamento por responsável. */
const filtros = (page: Page) => page.getByRole("button", { name: /^(Filtros( \(\d+\))?|Por responsável)$/ });
const cartoes = (page: Page) => page.locator('[data-testid="quadro-cartao"]');
const faixas = (page: Page) => page.locator("section.qe-faixa .qe-faixa-cab b");
const numeros = (page: Page) =>
  cartoes(page).evaluateAll((es) => es.map((e) => Number((e as HTMLElement).dataset.numero)).sort((a, b) => a - b));

/** Abre o Filtros, escolhe o épico e o agrupamento pedidos (null não mexe) e aplica. */
async function aplicaFiltros(page: Page, epico: string | null, agrupar: string | null) {
  await filtros(page).click();
  const dialogo = page.getByRole("dialog");
  if (epico !== null) await dialogo.getByLabel("Épico", { exact: true }).selectOption(epico);
  if (agrupar !== null) await dialogo.getByLabel("Agrupar por", { exact: true }).selectOption({ label: agrupar });
  await dialogo.getByRole("button", { name: "Aplicar", exact: true }).click();
  await expect(dialogo).toBeHidden();
}

/** A caixa do elemento, depois de ele aparecer. */
async function caixa(l: Locator): Promise<Caixa> {
  await expect(l).toBeVisible();
  return (await l.boundingBox())!;
}
/** Os dois botões, o da esquerda primeiro. */
async function par(page: Page): Promise<[Caixa, Caixa]> {
  const [a, b] = [await caixa(geral(page)), await caixa(porEpico(page))];
  return a.x <= b.x ? [a, b] : [b, a];
}
/** A tinta que a pessoa vê: a alfa da cor do texto vezes a opacidade de cada elemento até a raiz (aceita rgb, rgba e color(srgb …)). */
const tinta = (l: Locator) =>
  l.evaluate((el) => {
    const alfa = (cor: string): number => {
      const m = cor.match(/^(rgba?|color)\(\s*(?:srgb\s+)?([^)]*)\)$/);
      if (!m) return NaN;
      const nums = m[2]!.split(/[\s,/]+/).filter(Boolean);
      return nums.length === 4 ? Number(nums[3]) : nums.length === 3 ? 1 : NaN;
    };
    let a = alfa(getComputedStyle(el).color);
    for (let e: Element | null = el; e; e = e.parentElement) a *= Number(getComputedStyle(e).opacity);
    return a;
  });
const fundo = (l: Locator) => l.evaluate((el) => getComputedStyle(el).backgroundColor);

for (const tela of TELAS) {
  test(`VQ-1 (${tela.largura} × ${tela.altura}): "Por épico" abre ativa com as faixas; "Quadro geral" tira as faixas e "Por épico" as põe de volta`, async ({ page, start }) => {
    const app = await start();
    await cena(page);
    await abre(page, app, tela);
    await expect(geral(page)).toHaveAttribute("aria-pressed", "false");
    await expect(porEpico(page)).toHaveAttribute("aria-pressed", "true");
    await expect(faixas(page)).toHaveText(["Vitrine no ar", "Carrinho sem pressa"]);

    await geral(page).click();
    await expect(geral(page)).toHaveAttribute("aria-pressed", "true");
    await expect(porEpico(page)).toHaveAttribute("aria-pressed", "false");
    await expect(page.locator(".qe-faixa-cab")).toHaveCount(0);
    await expect(cartoes(page)).toHaveCount(4);

    await porEpico(page).click();
    await expect(porEpico(page)).toHaveAttribute("aria-pressed", "true");
    await expect(geral(page)).toHaveAttribute("aria-pressed", "false");
    await expect(faixas(page)).toHaveText(["Vitrine no ar", "Carrinho sem pressa"]);
  });
}

test("VQ-2 (1272 × 649): pelo teclado, Shift+Tab e Tab andam entre \"Quadro geral\" e \"Por épico\"; Enter e Espaço trocam a ativa", async ({ page, start }) => {
  const app = await start();
  await cena(page);
  await abre(page, app, DESKTOP);
  await porEpico(page).focus();
  await page.keyboard.press("Shift+Tab");
  await expect(geral(page)).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(geral(page)).toHaveAttribute("aria-pressed", "true");
  await expect(porEpico(page)).toHaveAttribute("aria-pressed", "false");
  await page.keyboard.press("Tab");
  await expect(porEpico(page)).toBeFocused();
  await page.keyboard.press("Space");
  await expect(porEpico(page)).toHaveAttribute("aria-pressed", "true");
  await expect(geral(page)).toHaveAttribute("aria-pressed", "false");
});

for (const lingua of ["pt", "es", "en"] as const) {
  test(`VQ-3 (${lingua}): os botões são "${NOMES[lingua].geral}" e "${NOMES[lingua].epico}", sem ✓ no nome, e "${NOMES[lingua].epico}" abre ativa`, async ({ page, start }) => {
    const app = await start();
    await cena(page);
    await abre(page, app, DESKTOP, lingua);
    await expect(visao(page, NOMES[lingua].geral)).toHaveText(NOMES[lingua].geral);
    await expect(visao(page, NOMES[lingua].epico)).toHaveText(NOMES[lingua].epico);
    await expect(visao(page, NOMES[lingua].geral)).toHaveAttribute("aria-pressed", "false");
    await expect(visao(page, NOMES[lingua].epico)).toHaveAttribute("aria-pressed", "true");
  });
}

test("VQ-4 (1272 × 649): Filtros > Agrupar por > Responsável diz \"Por responsável\" no Filtros e tira as duas visões; clicar numa encerra o agrupamento e mantém o épico", async ({ page, start }) => {
  const app = await start();
  await cena(page);
  await abre(page, app, DESKTOP);
  await aplicaFiltros(page, "EP-2", "Responsável");
  await expect(visao(page, "Por responsável")).toBeVisible();
  await expect(geral(page)).toHaveAttribute("aria-pressed", "false");
  await expect(porEpico(page)).toHaveAttribute("aria-pressed", "false");
  await expect(faixas(page)).toHaveText(["Caixa"]);
  await expect.poll(() => numeros(page)).toEqual([103, 104]);

  // clicar numa das duas encerra o agrupamento e o épico do Filtros continua
  await geral(page).click();
  await expect(geral(page)).toHaveAttribute("aria-pressed", "true");
  await expect(porEpico(page)).toHaveAttribute("aria-pressed", "false");
  await expect(page.locator(".qe-faixa-cab")).toHaveCount(0);
  await expect.poll(() => numeros(page)).toEqual([103, 104]);
  await expect(visao(page, "Filtros (1)")).toBeVisible();

  // de volta ao "Por responsável" e depois "Por épico": o épico segue, e a faixa é o épico escolhido
  await aplicaFiltros(page, null, "Responsável");
  await expect(visao(page, "Por responsável")).toBeVisible();
  await porEpico(page).click();
  await expect(porEpico(page)).toHaveAttribute("aria-pressed", "true");
  await expect(faixas(page)).toHaveText(["Carrinho sem pressa"]);
  await expect.poll(() => numeros(page)).toEqual([103, 104]);
  await expect(visao(page, "Filtros (1)")).toBeVisible();
});

test("VQ-5 (1272 × 649): o par fica abaixo da barra da Sprint e antes das iniciais", async ({ page, start }) => {
  const app = await start();
  await cena(page);
  await abre(page, app, DESKTOP);
  const barra = await caixa(page.getByTestId("sprint-barra"));
  const botoes = await par(page);
  const iniciais = await caixa(page.getByRole("group", { name: "Responsável", exact: true }));
  expect(Math.min(botoes[0].y, botoes[1].y), "abaixo da Sprint").toBeGreaterThanOrEqual(barra.y + barra.height - 0.5);
  expect(Math.max(botoes[0].x + botoes[0].width, botoes[1].x + botoes[1].width), "antes das iniciais").toBeLessThanOrEqual(iniciais.x + 0.5);
});

test("VQ-6 (390 × 844): o par à esquerda e Filtros à direita, com 16 px de margem nos dois lados, acima da coluna", async ({ page, start }) => {
  const app = await start();
  await cena(page);
  await abre(page, app, CELULAR);
  const [esq, dir] = await par(page);
  const fil = await caixa(filtros(page));
  const coluna = await caixa(page.getByRole("group", { name: "Escolher coluna", exact: true }));
  expect(esq.x, "margem à esquerda").toBeCloseTo(16, 0);
  expect(fil.x + fil.width, "margem à direita").toBeCloseTo(CELULAR.largura - 16, 0);
  expect(fil.x, "Filtros à direita do par").toBeGreaterThanOrEqual(dir.x + dir.width - 0.5);
  expect(fil.y < esq.y + esq.height && esq.y < fil.y + fil.height, "na mesma linha").toBe(true);
  expect(Math.max(esq.y + esq.height, dir.y + dir.height, fil.y + fil.height), "acima da coluna").toBeLessThanOrEqual(coluna.y + 0.5);
});

test("VQ-8 (390 × 844): a lista de visões divide a linha com a busca, até a margem de 16 px; a 1272 ela não aparece", async ({ page, start }) => {
  const app = await start();
  await cena(page);
  await abre(page, app, CELULAR);
  const lista = await caixa(page.locator("select.agile-visao"));
  const busca = await caixa(page.locator(".agile-busca"));
  expect(busca.x, "margem à esquerda").toBeCloseTo(16, 0);
  expect(lista.x + lista.width, "margem à direita").toBeCloseTo(CELULAR.largura - 16, 0);
  expect(lista.y, "na mesma linha").toBeCloseTo(busca.y, 0);
  await page.setViewportSize({ width: DESKTOP.largura, height: DESKTOP.altura });
  await expect(page.locator("select.agile-visao")).toBeHidden();
});

for (const tela of TELAS) {
  test(`VQ-7 (${tela.largura} × ${tela.altura}): texto de 14 px, alvos de 44 px, vão de 8 px; tinta de 78% em repouso e 100% no passar e no foco; peso 650 e sublinhado de 2 px na ativa; contorno de 2 px com afastamento de 2 px no foco`, async ({ page, start }) => {
    const app = await start();
    await cena(page);
    await abre(page, app, tela);
    for (const b of [geral(page), porEpico(page)]) {
      await expect(b).toHaveCSS("font-size", "14px");
      const c = await caixa(b);
      expect(c.width, "largura do alvo").toBeGreaterThanOrEqual(44);
      expect(c.height, "altura do alvo").toBeGreaterThanOrEqual(44);
    }
    const [esq, dir] = await par(page);
    expect(dir.x - (esq.x + esq.width), "vão entre os botões").toBeCloseTo(8, 0);

    // a ativa ("Por épico" ao abrir): peso 650 e a borda de baixo de 2 px, visível
    await expect(porEpico(page)).toHaveCSS("font-weight", "650");
    await expect(porEpico(page)).toHaveCSS("border-bottom-width", "2px");
    await expect(porEpico(page)).toHaveCSS("border-bottom-style", "solid");
    await expect(porEpico(page)).not.toHaveCSS("border-bottom-color", "rgba(0, 0, 0, 0)");

    // repouso: tinta a 78%; no passar, 100% e sem fundo
    await page.mouse.move(0, 0);
    await expect.poll(() => tinta(geral(page)), "tinta em repouso").toBeCloseTo(0.78, 2);
    await geral(page).hover();
    await expect.poll(() => tinta(geral(page)), "tinta no passar").toBeCloseTo(1, 2);
    await expect.poll(() => fundo(geral(page)), "fundo no passar").toBe("rgba(0, 0, 0, 0)");

    // foco pelo teclado: contorno de 2 px com afastamento de 2 px, e tinta cheia
    await porEpico(page).focus();
    await page.keyboard.press("Shift+Tab");
    await expect(geral(page)).toBeFocused();
    await expect(geral(page)).toHaveCSS("outline-width", "2px");
    await expect(geral(page)).toHaveCSS("outline-offset", "2px");
    await expect(geral(page)).toHaveCSS("outline-style", "solid");
    await expect.poll(() => tinta(geral(page)), "tinta no foco").toBeCloseTo(1, 2);

    // a ativa muda com o clique: "Quadro geral" leva o peso e o sublinhado, "Por épico" volta a 78%
    await geral(page).click();
    await expect(geral(page)).toHaveCSS("font-weight", "650");
    await expect(geral(page)).toHaveCSS("border-bottom-width", "2px");
    await page.mouse.move(0, 0);
    await expect.poll(() => tinta(porEpico(page)), "tinta da que não está ativa").toBeCloseTo(0.78, 2);
  });
}
