// A2: contrato de tempos e equipes. Os valores servidos pelo endpoint são fixtures sintéticas.
// Página real: src/app/tokenomics/page.tsx; APIs reais: /api/tokenomics e /api/factories;
// configuração de equipes/salários: config/tokenomics.json. Vizinho local e em origin/painel-v1:
// tests/e2e/tokenomics-padrao.spec.ts (o spec mesma-conta não existe neste commit).
// Valores de evidência inventados: atividade 37,7 h = 135.720.000 ms, execução 25,9 h,
// conversa aberta 38,6 h. Equipe A: 3 pessoas, 02/12 a 17/02, 85 dias úteis, R$ 30.000/mês.
// Equipe B: 8 pessoas, 22/10 a 18/02, 86 dias úteis, R$ 56.000/mês. Segunda a sexta,
// feriados não excluídos e início útil contado como dia 1; bordas sintéticas: 1 dia útil e <0,1 mês.
// Nada deste teste acessa banco: as rotas são servidas por fixture inventada DADOS_TRES/fabricasDe.
import type { Page } from "@playwright/test";
import { expect, test, type App } from "./app";
import { DADOS_TRES, fabricasDe } from "./tokenomics-dados";
import { rotaTokenomics } from "./tokenomics-leitura";

// GET /api/tokenomics sempre inclui a leitura independente usada pela página.
// O corpo continua inteiramente sintético; nulls representam camadas não necessárias a este cenário.
const DADOS_A2A = {
  ...DADOS_TRES,
  leitura: {
    de: "2026-10-22",
    ate: "2027-02-18",
    em: "2027-02-19T12:00:00.000Z",
    topo: null,
    camadasRaiz: null,
    camadas: null,
  },
};

// A janela está disponível, mas as leituras cumulativas não avançam: código novo = 0.
// `codigo` é a chave que contaDoCodigo realmente recebe; uma resposta sem a chave é outra cena.
const DADOS_SEM_CODIGO = {
  ...DADOS_A2A,
  codigo: Object.fromEntries(DADOS_TRES.factories.map((f) => [f.id, {
    "2026-10-21": [120, 30],
    "2027-02-18": [120, 30],
  }])),
};

function dadosComCarga(horas: number) {
  const tarefa = DADOS_TRES.tarefas[0];
  return {
    ...DADOS_A2A,
    tarefas: [{
      ...tarefa,
      inicio: "2026-10-22",
      fim: "2026-10-22",
      pessoa: { baixo: horas, provavel: horas, alto: horas, a: [horas, horas, horas], b: [horas, horas, horas], porque: "Fixture sintética A2a." },
    }],
  };
}

type RespostaA2a =
  | typeof DADOS_A2A
  | typeof DADOS_SEM_CODIGO
  | ReturnType<typeof dadosComCarga>
  | (typeof DADOS_A2A & { codigo: null });

test.use({ timezoneId: "America/Sao_Paulo" });
test.describe.configure({ timeout: 240_000 });
expect.configure({ timeout: 15_000 });

async function abre(page: Page, app: App, idioma: "pt" | "es" | "en", tema: "claro" | "escuro", largura: number, resposta: RespostaA2a = DADOS_A2A) {
  await page.context().addCookies([{ name: "obs-idioma-escolhido", value: idioma, url: app.origin }]);
  await page.context().addCookies([{ name: "obs-tema", value: tema === "escuro" ? "dark" : "light", url: app.origin }]);
  await page.emulateMedia({ colorScheme: tema === "escuro" ? "dark" : "light" });
  await page.setViewportSize({ width: largura, height: 700 });
  await rotaTokenomics(page, (r) => r.fulfill({ json: resposta }));
  await page.route(/\/api\/factories(\?.*)?$/, (r) => r.fulfill({ json: fabricasDe(new URL(r.request().url()).searchParams.get("periodo") ?? "semana") }));
  await page.goto(app.url("/tokenomics?periodo=6meses"));
  await expect(page.locator('[data-bloco="equipe"]')).toBeVisible();
}

test("A2 B-1..B-6: B-2/B-3 datas de referência e meses pagos com equipes selecionadas", async ({ page, start }) => {
  const app = await start();
  for (const c of [{ pessoas: 3, horas: 10.54625, dias: 85, fim: "17/02/2027", fracao: "64/21" }, { pessoas: 8, horas: 56.24666666666667, dias: 86, fim: "18/02/2027", fracao: "65/21" }] as const) {
    await abre(page, app, "pt", "claro", 1272, dadosComCarga(c.horas));
    const bloco = page.locator('[data-bloco="equipe"]');
    const opcaoEquipe = bloco.getByRole("button", { name: new RegExp(`^${c.pessoas} pessoas$`, "i") });
    await opcaoEquipe.click();
    await expect(opcaoEquipe).toHaveAttribute("aria-pressed", "true");
    const texto = (await bloco.innerText()).toLocaleLowerCase();
    expect(texto).toContain("22/10/2026");
    expect(texto).toContain(`${c.dias} dias úteis`);
    expect(texto).toContain(c.fim);
    const mesesPagos = texto.match(/([\d.,]+) meses pagos × custo mensal de r\$ ([\d.,]+)/);
    expect(mesesPagos).not.toBeNull();
    const [numerador, denominador] = c.fracao.split("/").map(Number);
    const numero = (s: string) => Number(s.replaceAll(".", "").replace(",", "."));
    // no máximo 2 casas na tela
    expect(mesesPagos![1]).toMatch(/^\d+(,\d{1,2})?$/);
    expect(numero(mesesPagos![1])).toBeCloseTo(numerador / denominador, 2);
    expect(texto).toContain("calendário de segunda a sexta");
    const total = numero(mesesPagos![1]) * numero(mesesPagos![2]);
    const exibido = texto.match(/r\$ ([\d.,]+) no período/);
    expect(exibido).not.toBeNull();
    // o total em dinheiro sai dos meses inteiros: a diferença é só o arredondamento dos meses na tela
    expect(Math.abs(total - numero(exibido![1]))).toBeLessThanOrEqual(numero(mesesPagos![2]) * 0.005 + 1);
    await expect(bloco.locator("[data-total=mes]")).toBeVisible();
    await expect(bloco.locator("[data-descontos]")).toBeVisible();
  }
});

test("A2 B-1..B-6: B-4 ausência e bordas arredondadas nos três idiomas", async ({ page, start }) => {
  const app = await start();
  const esperado = {
    pt: { codigo: "Sem código novo no período", semDado: "sem dado", motivo: "Falta o registro do código por dia.", menos: "menos de 0,1 mês", prazo: "85 dias úteis" },
    es: { codigo: "Sin código nuevo en el período", semDado: "sin datos", motivo: "Falta el registro del código por día.", menos: "menos de 0,1 mes", prazo: "85 días hábiles" },
    en: { codigo: "No new code in this period", semDado: "no data", motivo: "The per-day code record is missing.", menos: "less than 0.1 month", prazo: "85 working days" },
  } as const;
  for (const idioma of ["pt", "es", "en"] as const) {
    // Sem código: série cumulativa válida, sem crescimento no período.
    await abre(page, app, idioma, "claro", 1272, DADOS_SEM_CODIGO);
    const codigoSemMudanca = page.locator('[data-bloco="engenheiro"] [data-n="codigo"]');
    await expect(codigoSemMudanca).toContainText(esperado[idioma].codigo);
    await expect(codigoSemMudanca).not.toContainText(/(?:0[,.]0×|0[,.]0\s*(?:a|–|-)\s*0[,.]0)/i);

    // Sem registro de código (`codigo` null): "sem dado" com o motivo, nunca a frase do zero medido.
    await abre(page, app, idioma, "claro", 1272, { ...DADOS_A2A, codigo: null });
    const codigoVazio = page.locator('[data-bloco="engenheiro"] [data-n="codigo"]');
    await expect(codigoVazio).toContainText(esperado[idioma].semDado);
    await expect(codigoVazio).toContainText(esperado[idioma].motivo);
    await expect(codigoVazio).not.toContainText(esperado[idioma].codigo);
    await expect(page.locator('[data-bloco="equipe"]')).toBeVisible();

    // Trabalho muito pequeno: o dado lido é a estimativa provável da pessoa na tarefa.
    await abre(page, app, idioma, "claro", 1272, dadosComCarga(1));
    const equipe = page.locator('[data-bloco="equipe"]');
    await expect(equipe).toContainText(esperado[idioma].menos);

    // O dado de 10,54625 h corresponde a 85 dias brutos; contratação e rampa somam quatro meses fixos.
    // Com estes parâmetros não existe cena de equipe de um dia só via resposta da API.
    await abre(page, app, idioma, "claro", 1272, dadosComCarga(10.54625));
    const prazo = page.locator('[data-bloco="equipe"]');
    await expect(prazo).toContainText(esperado[idioma].prazo);
  }
});

// A2b (B-1, B-7 e B-8; B-5/B-6 onde pertinente). Independe da A2a: `abreA2b` não espera o bloco de equipe e os
// títulos começam com "A2b", então `-g "A2b B-"` não pega os da A2a. Mira os blocos que o patch A2b mexe: topo
// (Tempo de atividade, Tokens processados), beaba e horas24 (Horas de execução, Conversa aberta) e o painel
// "Saiu no período" de camadas-grafico. Fixtures sintéticas: DADOS_A2A e a resposta de camadas abaixo.
// As camadas chegam na própria resposta de /api/tokenomics (`leitura`), lidas pelo topo e pelo gráfico.
async function abreA2b(page: Page, app: App, largura: number, idioma: "pt" | "es" | "en", tema: "claro" | "escuro", camadas: object | null = null) {
  await page.context().addCookies([{ name: "obs-idioma-escolhido", value: idioma, url: app.origin }]);
  await page.context().addCookies([{ name: "obs-tema", value: tema === "escuro" ? "dark" : "light", url: app.origin }]);
  await page.emulateMedia({ colorScheme: tema === "escuro" ? "dark" : "light" });
  await page.setViewportSize({ width: largura, height: 700 });
  await rotaTokenomics(page, (r) => r.fulfill({ json: { ...DADOS_A2A, leitura: { ...DADOS_A2A.leitura, camadasRaiz: camadas, camadas } } }));
  await page.route(/\/api\/factories(\?.*)?$/, (r) => r.fulfill({ json: fabricasDe(new URL(r.request().url()).searchParams.get("periodo") ?? "semana") }));
  await page.goto(app.url("/tokenomics?periodo=6meses"));
}

test("A2b B-1/B-5: os três tempos, Horas de execução e Conversa aberta têm nome e definição próprios nos três idiomas", async ({ page, start }) => {
  const app = await start();
  // Simplificação deliberada: os valores de referência (37,7 h, 25,9 h, 38,6 h) não são afirmados aqui. Eles dependem
  // de /api/dashboard e das contas da Tokenomics; sem rota sintética completa, o número viria do banco de fixture.
  // Upgrade: rotear /api/dashboard com tempo.ms = 135720000 e afirmar os valores na prova do navegador.
  const casos = [
    {
      idioma: "pt", tema: "claro", largura: 1272,
      somada: "Execução somada", execucao: "Horas de execução", aberta: "Conversa aberta",
      defExecucao: "Horas de execução somam o tempo de trabalho de cada agente, inclusive quando trabalham em paralelo.",
      defAberta: "Conversa aberta conta do começo ao fim de cada conversa registrada, incluindo pausas no recorte.",
    },
    {
      idioma: "es", tema: "escuro", largura: 390,
      somada: "Ejecución sumada", execucao: "Horas de ejecución", aberta: "Conversación abierta",
      defExecucao: "Las horas de ejecución suman el tiempo de trabajo de cada agente, incluso cuando trabajan en paralelo.",
      defAberta: "Conversación abierta cuenta desde el inicio hasta el final de cada conversación registrada, incluidas las pausas del período.",
    },
    {
      idioma: "en", tema: "claro", largura: 1272,
      somada: "Summed execution", execucao: "Execution hours", aberta: "Open conversation",
      defExecucao: "Execution hours add up each agent’s working time, including when agents work in parallel.",
      defAberta: "Open conversation counts from the start to the end of each recorded conversation, including idle time in the selected period.",
    },
  ] as const;
  for (const c of casos) {
    await abreA2b(page, app, c.largura, c.idioma, c.tema);
    await expect(page.getByTestId("tokenomics-topo-horas").locator("dt")).toHaveText(c.execucao);
    await expect(page.getByTestId("tokenomics-topo-horas").locator("li").first()).toContainText(c.somada);
    await expect(page.getByRole("heading", { name: c.execucao, exact: true })).toBeVisible();
    await expect(page.getByTestId("duas-contas")).toContainText(c.aberta);
    await expect(page.getByText(c.defExecucao, { exact: true })).toBeVisible();
    await expect(page.getByText(c.defAberta)).toBeVisible();
  }
});

test("A2b B-7: total inventado de tokens cabe em uma linha a 390 px", async ({ page, start }) => {
  const app = await start();
  const camadas = {
    nivel: "tudo", caminho: [{ nivel: "tudo", id: "tudo", nome: "Tudo" }],
    total: { chamadas: 1, ferramentas: 0, nova: 999999999999, gravada: 999999999999, relida: 999999999999, sai: 999999999999, raciocinio: null, nanoUsd: null, semPreco: 0 },
    linhas: [], quantas: 0, pagina: null, paginas: null, noTempo: [],
  };
  for (const c of [{ largura: 390, idioma: "es", tema: "escuro" }, { largura: 1272, idioma: "en", tema: "claro" }] as const) {
    await abreA2b(page, app, c.largura, c.idioma, c.tema, camadas);
    const cartao = page.getByTestId("tokenomics-topo-tokens");
    await expect(cartao).toBeVisible();
    await expect(cartao.locator("dd").first()).toContainText(c.idioma === "es" ? "3.999.999.999.996" : "3,999,999,999,996");
    const g = await cartao.locator("dd").first().evaluate((el) => { const r = document.createRange(); r.selectNodeContents(el); return { linhas: new Set(Array.from(r.getClientRects()).map((x) => Math.round(x.top))).size, scroll: el.scrollWidth, cliente: el.clientWidth }; });
    expect(g.linhas).toBe(1);
    expect(g.scroll).toBeLessThanOrEqual(g.cliente);
  }
});

test("A2b B-8: Saiu no período tem escala própria rotulada desde zero, com altura proporcional", async ({ page, start }) => {
  const app = await start();
  const camadas = {
    nivel: "tudo", caminho: [{ nivel: "tudo", id: "tudo", nome: "Tudo" }],
    total: { chamadas: 3, ferramentas: 0, nova: 80, gravada: 20, relida: 40, sai: 909, raciocinio: null, nanoUsd: null, semPreco: 0 },
    linhas: [], quantas: 0, pagina: null, paginas: null,
    noTempo: [
      { chave: "2026-12-18", entra: 1000, sai: 900, chamadas: 1 },
      { chave: "2026-12-19", entra: 1000000, sai: 9, chamadas: 1 },
      { chave: "2026-12-20", entra: 500, sai: 0, chamadas: 1 },
    ],
  };
  const casos = [
    { largura: 1272, idioma: "pt", tema: "claro", rotulo: "Escala própria: de 0 a 900 tokens" },
    { largura: 390, idioma: "es", tema: "escuro", rotulo: "Escala propia: de 0 a 900 tokens" },
    { largura: 390, idioma: "en", tema: "claro", rotulo: "Separate scale: 0 to 900 tokens" },
  ] as const;
  for (const c of casos) {
    await abreA2b(page, app, c.largura, c.idioma, c.tema, camadas);
    const saiu = page.locator('[data-grafico="saiu"]');
    await expect(saiu).toContainText(c.rotulo);
    const barras = saiu.locator("[data-dia]");
    await expect(barras).toHaveCount(3);
    const altura = async (i: number) => Number((await barras.nth(i).evaluate((el) => el.querySelector<HTMLElement>(".camadas-grafico-barra")!.style.height)).replace("%", ""));
    expect(await altura(0)).toBeCloseTo(100, 5); // 900 / 900
    expect(await altura(1)).toBeCloseTo(1, 5); // 9 / 900, sem piso em px
    expect(await altura(2)).toBe(0); // 0 / 900
  }
});
