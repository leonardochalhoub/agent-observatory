// Tokenomics, folha 24h: as 24 horas do recorte, o título, as duas contas, De e Até e o tamanho. Dados INVENTADOS
// ("Padaria Aurora", "Horta Vizinha"). O servidor fica de pé; a resposta de /api/tokenomics e de /api/factories é
// interceptada, com o fixture de tokenomics-dados.ts e as horas abaixo. Fuso: America/Sao_Paulo.
// Relógio: geradoEm = 24/12/2026 às 12h00 (-03:00), que é a janela de tokenomics-dados.ts. Janela da resposta: 18/12 a 24/12. A Semana (calendário, de segunda) é 21/12 a 24/12, porque 24/12 é quinta.
import type { Page, Route } from "@playwright/test";
import { expect, test, type App } from "./app";
import { quadroFalso } from "./dashboard-cena";
import { DADOS } from "./tokenomics-dados";
import { comFabricas, escolheNoTopo } from "./tokenomics-topo";
import { rotaTokenomics } from "./tokenomics-leitura";

test.use({ timezoneId: "America/Sao_Paulo", hasTouch: true });
test.describe.configure({ timeout: 240_000 });
expect.configure({ timeout: 15_000 });

// Intervalo 21/12 a 24/12 (quatro dias), para os números que somam só esses dias.
const INTERVALO = "/tokenomics?periodo=intervalo&de=2026-12-21&ate=2026-12-24";

// Minutos de agente por hora, por factory e dia (sem a linha "todas", como a API manda).
// Padaria Aurora: 30 min em cada hora de 21/12 a 24/12, zerada em 22/12 às 3h e 4h. Horta Vizinha: 20 min, as mesmas zeradas.
// 24/12: só as horas 0h a 11h já passaram (o relógio é 12h00, então a hora das 12h tem zero minuto passado); as de 12h a 23h são zero.
const hora = (min: number, zeros: number[] = []) => Array.from({ length: 24 }, (_, h) => (zeros.includes(h) ? 0 : min));
const passadas = (min: number) => Array.from({ length: 24 }, (_, h) => (h <= 11 ? min : 0));
const HORAS = {
  padaria: { "2026-12-21": hora(30), "2026-12-22": hora(30, [3, 4]), "2026-12-23": hora(30), "2026-12-24": passadas(30) },
  horta: { "2026-12-21": hora(20), "2026-12-22": hora(20, [3, 4]), "2026-12-23": hora(20), "2026-12-24": passadas(20) },
};
// Conversa aberta por dia (a linha "todas" de cada dia): 10 h em cada um dos quatro dias = 40 h
const ABERTA = ["2026-12-21", "2026-12-22", "2026-12-23", "2026-12-24"].map((dia) => ({ dia, factory: "todas", horasAgente: 1, horasRelogio: 1, media: 1, pico: 1, usd: 1, horasAbertas: 10 }));

const fabrica = (id: string, nome: string) => ({ id, nome, resumo: "", repos: [], estado: "trabalhando", agentesAgora: 1, ultimaAtividade: "2026-12-24T14:55:00Z", execucoes: 5, concluidas: 1, tarefas: [], partes: [], listas: { execucoes: 0, traces: 0 } });
const fabricas = (periodo: string) => ({
  periodo: { chave: periodo, rotulo: periodo },
  avisos: [],
  factories: [fabrica("padaria", "Padaria Aurora"), fabrica("horta", "Horta Vizinha")],
  sem: { ...fabrica("sem-factory", "Sem factory"), estado: "parada", agentesAgora: 0, ultimaAtividade: null, execucoes: 0, concluidas: 0 },
});

async function abre(page: Page, app: App, o: { largura?: number; altura?: number; janelaDe?: string; caminho?: string } = {}) {
  await page.context().addCookies([{ name: "obs-idioma-escolhido", value: "pt", url: app.origin }]);
  await page.setViewportSize({ width: o.largura ?? 1272, height: o.altura ?? 649 });
  const janela = { ...DADOS.janela, ...(o.janelaDe ? { de: o.janelaDe } : {}) };
  await rotaTokenomics(page, (r) => r.fulfill({ json: { ...DADOS, janela, horasDoDia: HORAS, dias: ABERTA } }));
  await page.route(/\/api\/factories(\?.*)?$/, (r: Route) => r.fulfill({ json: fabricas(new URL(r.request().url()).searchParams.get("periodo") ?? "semana") }));
  // A prova é da posição do quadro. O resumo do painel vem do servidor de teste.
  await page.route(/\/api\/quadro(\?.*)?$/, (r) => {
    const periodo = new URL(r.request().url()).searchParams.get("periodo") ?? "semana";
    return r.fulfill({ json: {
      ...quadroFalso(periodo, { planejada: [], andamento: [], esperando: [], erro: [], concluida: [] }),
      total: 0, canceladas: 0, concluidasFora: 0, concluidasAntes: 0,
    } });
  });
  await page.goto(app.url(o.caminho ?? "/tokenomics?periodo=semana"));
  await expect(page.getByTestId("h24-titulo")).toBeVisible();
}

const periodo = (page: Page, nome: string) => page.getByRole("group", { name: "Período" }).getByRole("button", { name: nome });
const painel = (page: Page) => page.getByTestId("painel-hora");

test("T24-1 (B-1, B-3): Hoje tem 24 barras; as horas que passaram valem a soma das factories ÷ 60", async ({ page, start }) => {
  const app = await start();
  await abre(page, app);
  await periodo(page, "Hoje").click();
  await expect(page.locator(".h24-barra")).toHaveCount(24);
  // 24/12 às 12h00: 0h a 11h passaram, 12 horas, cada uma com minuto de agente; a hora das 12h tem 0 min passados e não conta. 12 de 12 = "12,0 de 12,0"
  await expect(page.getByTestId("h24-titulo")).toHaveText("Houve agente trabalhando em 12,0 de 12,0 horas.");
  // 9h: Padaria 30 min + Horta 20 min = 50 min de agente; 50 ÷ 60 = 0,83, com uma casa: 0,8
  await page.locator('.h24-barra[data-hora="9"]').hover();
  await expect(painel(page)).toHaveText("24/12, 9h: 0,8 agentes trabalhando. Padaria Aurora: 30 min · Horta Vizinha: 20 min");
});

test("T24-2 (B-2): Semana tem uma linha por dia do calendário (21/12 a 24/12, quatro linhas de 24 células); a cor sai da média, e zero é a faixa 0", async ({ page, start }) => {
  const app = await start();
  await abre(page, app);
  // Semana = segunda 21/12 a hoje 24/12 (quinta): 4 dias x 24 células = 96. Sem linha de 25/12 a 27/12, que são futuros.
  await expect(page.locator(".h24-linha")).toHaveCount(4);
  await expect(page.locator(".h24-cel")).toHaveCount(96);
  // 22/12 às 3h: zero nas duas factories, então faixa 0
  await expect(page.locator('[data-dia="2026-12-22"][data-hora="3"]')).toHaveClass(/\bf0\b/);
  // 22/12 às 9h: 50 min de agente ÷ 60 = 0,83, faixa 1 (0 a 1)
  await expect(page.locator('[data-dia="2026-12-22"][data-hora="9"]')).toHaveClass(/\bf1\b/);
});

test("T24-3 (B-3): o título conta horas que passaram com agente, em uma casa; 'dia típico' saiu da página", async ({ page, start }) => {
  const app = await start();
  await abre(page, app, { caminho: INTERVALO });
  // 21/12, 22/12 e 23/12: 24 horas cada; 24/12: 12 horas (0h a 11h). Total 84,0. Sem minuto de agente: 22/12 às 3h e 4h (2). Com agente: 84 - 2 = 82,0.
  await expect(page.getByTestId("h24-titulo")).toHaveText("Houve agente trabalhando em 82,0 de 84,0 horas.");
  await expect(page.locator("body")).not.toContainText(/dia típico/i);
});

test("T24-4 (B-4): mouse, foco, setas e clique no dia levam a página a ele; a seleção sobrevive quando a grade de quatro linhas (Semana) vira uma", async ({ page, start }) => {
  const app = await start();
  await abre(page, app);
  // mouse: a célula de 23/12 às 9h diz o dia, a hora, os agentes e de qual factory (23/12 tem 30 e 20 min em cada hora)
  await page.locator('[data-dia="2026-12-23"][data-hora="9"]').hover();
  await expect(painel(page)).toHaveText("23/12, 9h: 0,8 agentes trabalhando. Padaria Aurora: 30 min · Horta Vizinha: 20 min");
  // teclado: foco na célula e seta à direita vai para as 10h; seta para baixo vai para a linha de 24/12
  await page.locator('[data-dia="2026-12-23"][data-hora="9"]').focus();
  await page.keyboard.press("ArrowRight");
  await expect(painel(page)).toContainText("23/12, 10h:");
  await page.keyboard.press("ArrowDown");
  await expect(painel(page)).toContainText("24/12, 10h:");
  // clique no rótulo do dia 23/12: o recorte vira esse dia, com uma linha só (a seleção antiga não quebra a página)
  await page.locator(".h24-rotulo", { hasText: "23/12" }).click();
  await expect(page).toHaveURL(/periodo=intervalo&de=2026-12-23&ate=2026-12-23/);
  await expect(page.locator(".h24-linha")).toHaveCount(1);
});

test("T24-5 (B-5): duas contas lado a lado; com a factory do seletor do alto, a conversa aberta é 'sem dado' porque a API não manda linha por factory", async ({ page, start }) => {
  const app = await comFabricas(start);
  await abre(page, app, { caminho: INTERVALO });
  // intervalo 21/12 a 24/12. Agente: Padaria 2.460 min + Horta 1.640 min = 4.100 min ÷ 60 = 68,3 h
  //   Padaria: 720 (21/12) + 660 (22/12: 22 h com minuto) + 720 (23/12) + 360 (24/12: 12 h x 30) = 2.460
  //   Horta:   480 + 440 + 480 + 240 (24/12: 12 h x 20) = 1.640
  // conversa aberta: 10 h em cada um dos quatro dias = 40,0 h, como no Dashboard
  await expect(page.getByTestId("duas-contas")).toContainText("Horas de execução: 68,3 h");
  await expect(page.getByTestId("duas-contas")).toContainText("Conversa aberta: 40,0 h");
  // só a Padaria (pelo seletor do alto): 2.460 ÷ 60 = 41,0 h de agente; sem linha da Padaria na conversa aberta, o número não sai
  await escolheNoTopo(page, "padaria");
  await expect(page.getByTestId("duas-contas")).toContainText("Horas de execução: 41,0 h");
  await expect(page.getByTestId("duas-contas")).toContainText("Conversa aberta: sem dado");
});

test("T24-6 (B-6): sem rolagem para o lado em 1272 × 649, 984 × 662 e 390 × 844; o toque mostra o painel", async ({ page, start }) => {
  const app = await start();
  await abre(page, app, { caminho: INTERVALO });
  for (const [largura, altura] of [[1272, 649], [984, 662], [390, 844]] as const) {
    await page.setViewportSize({ width: largura, height: altura });
    const sobra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(sobra, `rolagem lateral em ${largura} px`).toBeLessThanOrEqual(0);
    await expect(page.locator(".h24-linha").first()).toBeVisible();
  }
  // 390 px: toque (tap) numa célula de 23/12 às 9h: o painel diz a hora
  await page.locator('[data-dia="2026-12-23"][data-hora="9"]').tap();
  await expect(painel(page)).toContainText("23/12, 9h:");
});

test("T24-7 (B-7): Mês antes de 12/12 mostra 'sem registro' (não zero) e diz 'desde 12/12'", async ({ page, start }) => {
  const app = await start();
  // a janela da resposta começa em 10/12: 10 e 11/12 são antes das factories
  await abre(page, app, { janelaDe: "2026-12-10" });
  await periodo(page, "Mês").click();
  await expect(page.getByText("A conta começa em 12/12, o primeiro dia das factories.")).toBeVisible();
  // 10/12 e 11/12: 24 células cada, todas sem registro (classe fs, valor vazio): 2 x 24 = 48
  await expect(page.locator('.h24-cel.fs[data-dia="2026-12-10"], .h24-cel.fs[data-dia="2026-12-11"]')).toHaveCount(48);
  await expect(page.locator('[data-dia="2026-12-10"][data-hora="5"]')).toHaveAttribute("data-valor", "");
  await expect(page.locator('[data-dia="2026-12-10"][data-hora="5"]')).not.toHaveClass(/\bf0\b/);
});

test("B-4: mapa 24h mantém legenda única por faixa e a categoria sem registro separada em celular", async ({ page, start }) => {
  const app = await start();
  await abre(page, app, { largura: 390, altura: 844, janelaDe: "2026-12-10" });
  await periodo(page, "Mês").click();
  const legenda = page.locator(".h24-chave");
  await expect(legenda.locator("i.f0")).toHaveCount(1);
  await expect(legenda.locator("i.f1")).toHaveCount(1);
  await expect(legenda.locator("i.f2")).toHaveCount(1);
  await expect(legenda.locator("i.f3")).toHaveCount(1);
  await expect(legenda.locator("i.f4")).toHaveCount(1);
  await expect(legenda.locator("i.f5")).toHaveCount(1);
  await expect(legenda.locator("i.fs")).toHaveCount(1);
  await expect(legenda).toContainText("sem registro");
  await expect(page.locator('[data-dia="2026-12-10"][data-hora="5"]')).toHaveClass(/\bfs\b/);
  await expect(page.locator('[data-dia="2026-12-22"][data-hora="9"]')).toHaveClass(/\bf1\b/);
  const box = await legenda.boundingBox();
  expect(box).not.toBeNull();
  expect(box!.x + box!.width).toBeLessThanOrEqual(390);
});

test("B-5: em 390 px, eixo horário mostra rótulos completos e sem sobreposição horizontal", async ({ page, start }) => {
  const app = await start();
  await abre(page, app, { largura: 390, altura: 844 });
  await periodo(page, "Hoje").click();
  const labels = page.locator(".h24-eixo-barras span");
  await expect(labels).toHaveText(["0 h", "6 h", "12 h", "18 h"]);
  const boxes = await labels.evaluateAll((nodes) => nodes.map((n) => {
    const r = n.getBoundingClientRect();
    return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, text: n.textContent };
  }));
  for (const b of boxes) {
    expect(b.left).toBeGreaterThanOrEqual(0);
    expect(b.right).toBeLessThanOrEqual(390);
    expect(b.bottom - b.top).toBeGreaterThan(0);
  }
  for (let i = 1; i < boxes.length; i++) expect(boxes[i]!.left).toBeGreaterThan(boxes[i - 1]!.left);
});

test("T24-8 (B-8): De e Até na barra; o endereço antigo com de e ate continua abrindo; data inválida cai para Semana", async ({ page, start }) => {
  const app = await start();
  await abre(page, app, { caminho: INTERVALO });
  await page.locator("#f-de").fill("22/12/2026");
  await page.locator("#f-de").press("Enter");
  await page.locator("#f-ate").fill("23/12/2026");
  await page.locator("#f-ate").press("Enter");
  await expect(page).toHaveURL(/periodo=intervalo&de=2026-12-22&ate=2026-12-23/);
  await expect(page.getByTestId("recorte")).toContainText("de 22/12 a 23/12");
  // 22/12 e 23/12: duas linhas
  await expect(page.locator(".h24-linha")).toHaveCount(2);
  // endereço antigo, só com de e ate: abre no intervalo, com as mesmas duas linhas
  await abre(page, app, { caminho: "/tokenomics?de=2026-12-22&ate=2026-12-23" });
  await expect(page.locator(".h24-linha")).toHaveCount(2);
  // mês 13 não existe: cai para Semana, com as quatro linhas de 21/12 a 24/12
  await abre(page, app, { caminho: "/tokenomics?periodo=intervalo&de=2026-13-01&ate=2026-12-23" });
  await expect(page.locator(".h24-linha")).toHaveCount(4);
});

test("T24-9 (B-9): a ordem é a cena, as 24 horas e o quadro", async ({ page, start }) => {
  const app = await start();
  await abre(page, app, { caminho: INTERVALO });
  await expect(page.locator("#b2q")).toBeVisible();
  const ids = await page.evaluate(() => [...document.querySelectorAll("section[id]")].map((s) => s.id));
  expect(ids.indexOf("b1")).toBeGreaterThanOrEqual(0);
  expect(ids.indexOf("b2")).toBeGreaterThan(ids.indexOf("b1"));
  expect(ids.indexOf("b2q")).toBeGreaterThan(ids.indexOf("b2"));
});

test("T24-10 (B-2, B-8): na Semana, a grade começa no dia do campo De (segunda 21/12) e termina hoje (24/12); se a resposta começa depois da segunda, a grade começa no começo da resposta", async ({ page, start }) => {
  const app = await start();
  await abre(page, app);
  // 24/12 é quinta: a Semana do calendário é de segunda 21/12. O campo De mostra esse dia, e a primeira célula é desse dia
  await expect(page.getByText(/Dias civis de São Paulo de 21\/12/)).toBeVisible();
  await expect(page.locator(".h24-cel").first()).toHaveAttribute("data-dia", "2026-12-21");
  // a última célula é de hoje, 24/12 às 23h: 25/12 a 27/12 são futuros e não viram linha
  await expect(page.locator(".h24-cel").last()).toHaveAttribute("data-dia", "2026-12-24");
  await expect(page.locator('[data-dia="2026-12-25"]')).toHaveCount(0);
  // a resposta começa em 23/12 (depois da segunda): a grade e o campo De começam em 23/12, e são duas linhas (23/12 e 24/12)
  await abre(page, app, { janelaDe: "2026-12-23" });
  await expect(page.getByText(/Dias civis de São Paulo de 23\/12/)).toBeVisible();
  await expect(page.locator(".h24-linha")).toHaveCount(2);
  await expect(page.locator(".h24-cel").first()).toHaveAttribute("data-dia", "2026-12-23");
});
