// F75 partida-tela: a visão "Ponto de partida" de /desempenho, com a resposta inventada (anexo B da tarefa 274). Todo dado é inventado.
// Antes da implementação esta suíte fica vermelha: é a prova do contrato. Cada número esperado tem a conta escrita ao lado.
import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./app";
import { RESPOSTA, type DesempenhoAprendeu } from "./aprendeu-cena";

test.describe.configure({ timeout: 90_000 });
expect.configure({ timeout: 10_000 });

/** Formato da resposta (anexo B e contrato), o mesmo de `src/server/partida.ts`: `primeira` é a contagem de partes, e a tela mostra a porcentagem. */
type Receita = { versao: string; licao: string | null; estado: "em-teste" | "em-uso" | "saiu"; desde: string; com: number; sem: number; quedaMin: number | null; motivo: string | null };
type Linha = { grupo: string; modelo: string | null; esforco: string | null; partes: number; primeira: number; metadeMin: number | null; oitoMin: number | null; vezes: number; receita: Receita | null };
type ComPartida = DesempenhoAprendeu & { partida: { linhas: Linha[]; fora: number } };

/**
 * Dez tipos. Tela-M e banco-XS têm 7 partes: ficam de fora (A-1). Fora de ordem de propósito: quem ordena é a tela.
 * Cada tipo tem as partes e a lista de tempos (min, uma por parte com linha aceita; rodadas refeitas somadas, D4).
 * `primeira` é a porcentagem de partes aceitas na 1ª tentativa, arredondada.
 * Tempo: a posição é ceil(p × n) na lista crescente de tempos (p = 0,5 para metade, 0,8 para 8 de 10), sem interpolar.
 */
const LINHAS_DEZ: Linha[] = [
  // partes 9, 9 com tempo, 9 na 1ª: 9/9 = 100%. Tempos 7,8,10,12,14,15,19,22,27. ceil(4,5)=5 → 14; ceil(7,2)=8 → 22.
  { grupo: "ferramenta-S", modelo: "claude-haiku-5-5", esforco: "medium", partes: 9, primeira: 9, vezes: 9, metadeMin: 14, oitoMin: 22, receita: null },
  // partes 7: fora (A-1).
  { grupo: "tela-M", modelo: "claude-haiku-5-5", esforco: "medium", partes: 7, primeira: 5, vezes: 5, metadeMin: 8, oitoMin: 13, receita: null },
  // partes 15, 15 com tempo, 12 na 1ª: 12/15 = 80%. Tempos 3,5,6,7,8,9,10,11,12,13,14,16,18,21,25. ceil(7,5)=8 → 11; ceil(12)=12 → 16.
  {
    grupo: "tela-S", modelo: "claude-haiku-5-5", esforco: "medium", partes: 15, primeira: 12, vezes: 12, metadeMin: 11, oitoMin: 16,
    receita: { versao: "v2", licao: "Tela pequena começa com o teste do arquivo.", estado: "em-teste", desde: "2026-12-18T12:00:00.000Z", com: 6, sem: 5, quedaMin: null, motivo: null },
  },
  // partes 8, uma sem aceite: 7 com tempo, 6 na 1ª: 6/8 = 75%. Tempos 1,2,3,4,6,9,13. ceil(3,5)=4 → 4; ceil(5,6)=6 → 9.
  { grupo: "texto-XS", modelo: "claude-haiku-5-5", esforco: "medium", partes: 8, primeira: 6, vezes: 6, metadeMin: 4, oitoMin: 9, receita: null },
  // partes 7: fora (A-1).
  { grupo: "banco-XS", modelo: "claude-sonnet-5-6", esforco: "low", partes: 7, primeira: 4, vezes: 4, metadeMin: 9, oitoMin: 15, receita: null },
  // partes 11, 11 com tempo, 7 na 1ª: 7/11 = 63,6% → 64%. Tempos 9,11,14,15,18,20,23,26,31,40,58. ceil(5,5)=6 → 20; ceil(8,8)=9 → 31.
  {
    grupo: "banco-S", modelo: "claude-sonnet-5-6", esforco: "high", partes: 11, primeira: 7, vezes: 7, metadeMin: 20, oitoMin: 31,
    receita: { versao: "v2", licao: "Banco com migração pede o SUPERVISOR logo de início.", estado: "saiu", desde: "2026-12-22T12:00:00.000Z", com: 0, sem: 0, quedaMin: null, motivo: "foi recusada mais vezes" },
  },
  // partes 13, 13 com tempo, 9 na 1ª: 9/13 = 69,2% → 69%. Tempos 4,6,7,8,9,10,12,13,15,17,19,22,30. ceil(6,5)=7 → 12; ceil(10,4)=11 → 19.
  {
    grupo: "dado-S", modelo: "claude-haiku-5-5", esforco: "medium", partes: 13, primeira: 9, vezes: 9, metadeMin: 12, oitoMin: 19,
    receita: { versao: "v2", licao: "Dado pequeno segue sem JUIZ quando não há risco.", estado: "em-uso", desde: "2026-12-16T12:00:00.000Z", com: 40, sem: 40, quedaMin: 9, motivo: null },
  },
  // partes 14, uma sem aceite: 13 com tempo, 10 na 1ª: 10/14 = 71,4% → 71%. Tempos 6,8,10,11,13,14,16,18,20,24,28,35,41.
  // ceil(6,5)=7 → 16; ceil(10,4)=11 → 28. (A parte de 41 min soma a rodada 1, de 25, e a -d, de 16.)
  {
    grupo: "texto-M", modelo: "claude-haiku-5-5", esforco: "high", partes: 14, primeira: 10, vezes: 10, metadeMin: 16, oitoMin: 28,
    receita: { versao: "v2", licao: "Texto grande é dividido antes de começar.", estado: "em-teste", desde: "2026-12-19T12:00:00.000Z", com: 4, sem: 7, quedaMin: null, motivo: null },
  },
  // partes 12, uma sem aceite: 11 com tempo, 9 na 1ª: 9/12 = 75%. Tempos 5,6,7,9,10,12,13,15,18,21,30. ceil(5,5)=6 → 12; ceil(8,8)=9 → 18.
  { grupo: "dado-XS", modelo: "claude-haiku-5-5", esforco: "medium", partes: 12, primeira: 9, vezes: 9, metadeMin: 12, oitoMin: 18, receita: null },
  // partes 10, uma sem aceite: 9 com tempo, 6 na 1ª: 6/10 = 60%. Tempos 2,3,4,5,6,8,9,11,14. ceil(4,5)=5 → 6; ceil(7,2)=8 → 11.
  // Modelo não registrado: a conversa do WORKER não existe (B), então não há modelo nem esforço.
  { grupo: "tela-XS", modelo: null, esforco: null, partes: 10, primeira: 6, vezes: 0, metadeMin: 6, oitoMin: 11, receita: null },
];

/** Ordem da tela: partes de 15 para 8. Max do "8 de 10" = 31 (banco-S), que é a barra cheia. */
const ORDEM_OITO = ["tela-S", "texto-M", "dado-S", "dado-XS", "banco-S", "tela-XS", "ferramenta-S", "texto-XS"];
const MAXIMO = 31;

const DEZ: ComPartida = { ...RESPOSTA, partida: { linhas: LINHAS_DEZ, fora: 0 } };
const COM_FORA: ComPartida = { ...RESPOSTA, partida: { linhas: LINHAS_DEZ, fora: 20 } };
const QUATRO: ComPartida = { ...RESPOSTA, partida: { linhas: LINHAS_DEZ.filter((l) => ["tela-S", "texto-M", "dado-S", "dado-XS"].includes(l.grupo)), fora: 0 } };
const UMA: ComPartida = { ...RESPOSTA, partida: { linhas: LINHAS_DEZ.filter((l) => l.grupo === "tela-S"), fora: 0 } };
const ZERO: ComPartida = { ...RESPOSTA, partida: { linhas: [], fora: 0 } };
const SEM_RECEITAS: ComPartida = { ...RESPOSTA, partida: { linhas: LINHAS_DEZ.map((l) => ({ ...l, receita: null })), fora: 0 } };
/** Grupo fora dos nomes conhecidos e linha sem grupo: não viram linha da tabela (D, entrada e legado). */
const ESTRANHAS: Linha[] = [
  { grupo: "zzz-Q", modelo: "claude-haiku-5-5", esforco: "medium", partes: 9, primeira: 50, vezes: 50, metadeMin: 5, oitoMin: 8, receita: null },
  { grupo: "", modelo: "claude-haiku-5-5", esforco: "medium", partes: 9, primeira: 50, vezes: 50, metadeMin: 5, oitoMin: 8, receita: null },
];
const COM_ESTRANHAS: ComPartida = { ...RESPOSTA, partida: { linhas: [...LINHAS_DEZ, ...ESTRANHAS], fora: 0 } };

/** Serve a resposta inventada e guarda os pedidos; `null` vira falha 500. */
async function abre(page: Page, url: string, resposta: ComPartida | null = DEZ, largura = 1272, altura = 649) {
  await page.unrouteAll();
  const pedidos: URLSearchParams[] = [];
  await page.route("**/api/desempenho?*", (rota) => {
    pedidos.push(new URL(rota.request().url()).searchParams);
    return resposta === null ? rota.fulfill({ status: 500, body: "{}" }) : rota.fulfill({ json: resposta });
  });
  await page.setViewportSize({ width: largura, height: altura });
  await page.goto(url);
  return pedidos;
}
const idioma = (page: Page, url: string, lingua: "es" | "en") => page.context().addCookies([{ name: "obs-idioma-escolhido", value: lingua, url }]);

const linhas = (page: Page) => page.getByTestId("partida-linha");
const linha = (page: Page, grupo: string) => page.locator(`[data-testid=partida-linha][data-grupo="${grupo}"]`);
const ordem = (page: Page) => linhas(page).evaluateAll((es) => es.map((e) => e.getAttribute("data-grupo")));
const botoesY = (page: Page) => page.locator('[data-testid^="visao-"]').evaluateAll((es) => es.map((e) => Math.round(e.getBoundingClientRect().y)));
const sobraLateral = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const rolagem = (page: Page) => page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
/** Fração da barra: a parte cheia (i) e a posição do traço da metade (u), em relação à trilha. */
const barra = (loc: Locator) => loc.getByTestId("partida-barra");
const cheia = (loc: Locator) => barra(loc).locator("i").evaluate((e) => e.getBoundingClientRect().width / e.parentElement!.getBoundingClientRect().width);
const tique = (loc: Locator) => barra(loc).locator("u").evaluate((e) => {
  const t = e.parentElement!.getBoundingClientRect();
  return (e.getBoundingClientRect().left + e.getBoundingClientRect().width / 2 - t.left) / t.width;
});
/** Razão de contraste WCAG entre a cor do texto e o primeiro fundo opaco acima dele. */
const contraste = (loc: Locator) => loc.first().evaluate((el) => {
  const lum = (c: string) => {
    const [r, g, b] = (c.match(/[\d.]+/g) ?? []).slice(0, 3).map((v) => { const s = Number(v) / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; });
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
  };
  let fundo = "rgb(255, 255, 255)";
  for (let e: Element | null = el; e; e = e.parentElement) {
    const c = getComputedStyle(e).backgroundColor;
    if (!/rgba\(0, 0, 0, 0\)|transparent/.test(c)) { fundo = c; break; }
  }
  const a = lum(getComputedStyle(el).color), b = lum(fundo);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
});

test("PP-1: dez tipos, dois com 7 partes: oito linhas na ordem de partes, e o número na visão é 8", async ({ page, start }) => {
  const app = await start();
  await abre(page, app.url("/desempenho?visao=partida"), DEZ);
  // conta: 10 tipos menos tela-M e banco-XS (7 partes cada) = 8 linhas; ordem por partes: 15, 14, 13, 12, 11, 10, 9, 8
  await expect(linhas(page)).toHaveCount(8);
  expect(await ordem(page)).toEqual(ORDEM_OITO);
  await expect(page.getByTestId("visao-partida")).toHaveText(/Ponto de partida\s*8$/);
});

test("PP-2: cada linha bate com a conta à parte: partes, 1ª tentativa, metade, 8 de 10, barra e modelo", async ({ page, start }) => {
  const app = await start();
  await abre(page, app.url("/desempenho?visao=partida"), DEZ);
  // [tipo, modelo, partes, 1ª %, metade, 8 de 10, barra (oito/31), traço (metade/31)]; contas na LINHAS_DEZ acima
  const esperado: [string, string, number, number, number, number][] = [
    ["Tela, pequena", "Haiku 5.5 medium", 15, 80, 11, 16],
    ["Texto, média", "Haiku 5.5 high", 14, 71, 16, 28],
    ["Dado, pequena", "Haiku 5.5 medium", 13, 69, 12, 19],
    ["Dado, mínima", "Haiku 5.5 medium", 12, 75, 12, 18],
    ["Banco, pequena", "Sonnet 5.6 high", 11, 64, 20, 31],
    ["Tela, mínima", "não registrado", 10, 60, 6, 11],
    ["Ferramenta, pequena", "Haiku 5.5 medium", 9, 100, 14, 22],
    ["Texto, mínima", "Haiku 5.5 medium", 8, 75, 4, 9],
  ];
  for (const [i, [tipo, modelo, partes, primeira, metade, oito]] of esperado.entries()) {
    const grupo = ORDEM_OITO[i]!;
    const l = linha(page, grupo);
    await expect(l.getByTestId("partida-tipo")).toHaveText(tipo);
    await expect(l.getByTestId("partida-modelo")).toContainText(modelo);
    await expect(l.getByTestId("partida-partes")).toHaveText(String(partes));
    await expect(l.getByTestId("partida-primeira")).toHaveText(`${primeira}%`);
    await expect(l.getByTestId("partida-metade")).toHaveText(`${metade} min`);
    await expect(l.getByTestId("partida-oito")).toHaveText(`${oito} min`);
    // escala: 0 até 31 min; a parte cheia é oito/31 e o traço é metade/31 (tolerância de 1%, pixel de trilha)
    expect(Math.abs((await cheia(l)) - oito / MAXIMO), `${grupo}: barra`).toBeLessThan(0.01);
    expect(Math.abs((await tique(l)) - metade / MAXIMO), `${grupo}: traço`).toBeLessThan(0.01);
  }
  // modelo em negrito, só quando há modelo registrado; "não registrado" sem negrito (B)
  await expect(linha(page, "dado-S").getByTestId("partida-modelo").locator("b")).toHaveText("Haiku 5.5");
  await expect(linha(page, "tela-XS").getByTestId("partida-modelo").locator("b")).toHaveCount(0);
});

test("PP-3: receita em teste, em uso e saiu, com a lição ao clique; sem receita a linha não fala em ganho", async ({ page, start }) => {
  const app = await start();
  await abre(page, app.url("/desempenho?visao=partida"), DEZ);
  // em teste: tela-S, desde 18/12, 6 com ela e 5 sem (conta: 6 + 5 = 11 partes desde o dia 18; as 4 anteriores não entram)
  await expect(linha(page, "tela-S").getByTestId("partida-receita")).toContainText("em teste desde 18/12: 6 com ela, 5 sem");
  // em uso: dado-S, desde 16/12, 9 min a menos (o estado "em-uso" é decidido pelo servidor, D2; a cena só o expõe)
  await expect(linha(page, "dado-S").getByTestId("partida-receita")).toContainText("desde 16/12, 9 min a menos");
  // saiu: banco-S, em 22/12, com o motivo
  await expect(linha(page, "banco-S").getByTestId("partida-receita")).toContainText("saiu em 22/12: foi recusada mais vezes");
  // sem receita: nenhum botão de receita e nenhuma frase de ganho
  await expect(linha(page, "tela-XS").getByTestId("partida-receita")).toHaveCount(0);
  await expect(linha(page, "tela-XS")).not.toContainText("a menos");
  await expect(page.getByTestId("partida-tabela")).not.toContainText("ganho");
  // a lição abre ao clique, como nas outras visões
  const receita = linha(page, "dado-S").getByTestId("partida-receita");
  await expect(receita).toHaveAttribute("aria-expanded", "false");
  await receita.click();
  await expect(receita).toHaveAttribute("aria-expanded", "true");
  await expect(linha(page, "dado-S").getByTestId("partida-licao")).toHaveText("Dado pequeno segue sem JUIZ quando não há risco.");
});

test("PP-4: vinte partes sem tipo ficam fora de toda linha e o rodapé diz quantas", async ({ page, start }) => {
  const app = await start();
  await abre(page, app.url("/desempenho?visao=partida"), COM_FORA);
  await expect(page.getByTestId("partida-fora")).toHaveText("20 partes de antes ficaram fora: a Factory ainda não gravava o tipo.");
  await expect(linhas(page)).toHaveCount(8);
  // conta: 15 + 14 + 13 + 12 + 11 + 10 + 9 + 8 = 92 partes nas linhas; se as 20 entrassem, daria 112
  const soma = await page.getByTestId("partida-partes").evaluateAll((es) => es.reduce((a, e) => a + Number(e.textContent), 0));
  expect(soma).toBe(92);
});

test("PP-5: 1272 com quatro linhas cabe em 649 px; 984 e 390 sem rolagem para o lado; a 390 os quatro botões ocupam duas linhas inteiras", async ({ page, start }) => {
  const app = await start();
  // a 1272 os quatro botões ficam numa linha só, e a aba inteira cabe na altura
  await abre(page, app.url("/desempenho?visao=partida"), QUATRO, 1272, 649);
  expect(await rolagem(page), "sem rolagem vertical a 1272 × 649").toBeLessThanOrEqual(0);
  expect(await sobraLateral(page)).toBe(0);
  await expect(page.locator('[data-testid^="visao-"]')).toHaveCount(4);
  expect(new Set(await botoesY(page)).size, "a 1272: uma linha de botões").toBe(1);

  await abre(page, app.url("/desempenho?visao=partida"), DEZ, 984, 662);
  expect(await sobraLateral(page)).toBe(0);
  const tabela984 = (await page.getByTestId("partida-tabela").boundingBox())!;
  expect(tabela984.x + tabela984.width).toBeLessThanOrEqual(984);

  // a 390 são duas linhas de dois botões, sem passar da largura
  await abre(page, app.url("/desempenho?visao=partida"), DEZ, 390, 844);
  expect(await sobraLateral(page)).toBe(0);
  const ys = await botoesY(page);
  expect(new Set(ys).size, "a 390: duas linhas de botões").toBe(2);
  expect(ys.filter((y) => y === ys[0]).length, "a 390: dois botões por linha").toBe(2);
  expect(await page.locator('[data-testid^="visao-"]').evaluateAll((es) => es.every((e) => e.getBoundingClientRect().right <= innerWidth))).toBe(true);
  const tabela390 = (await page.getByTestId("partida-tabela").boundingBox())!;
  expect(tabela390.x + tabela390.width).toBeLessThanOrEqual(390);
  expect(await page.getByTestId("partida-tabela").evaluate((e) => e.scrollWidth <= e.clientWidth + 1), "nada cortado na tabela").toBe(true);
});

test("PP-5b: contraste de 4,5:1 ou mais nos textos da tabela, no claro e no escuro", async ({ page, start }) => {
  const app = await start();
  for (const esquema of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: esquema });
    await abre(page, app.url("/desempenho?visao=partida"), DEZ);
    for (const testid of ["partida-modelo", "partida-partes", "partida-primeira", "partida-metade", "partida-oito", "partida-receita", "partida-fora"]) {
      const sel = page.getByTestId(testid);
      if ((await sel.count()) === 0) continue;
      expect(await contraste(sel), `${esquema} ${testid}`).toBeGreaterThanOrEqual(4.5);
    }
  }
});

test("PP-6: sem linha, a frase do anexo C; com uma linha, a visão continua certa", async ({ page, start }) => {
  const app = await start();
  await abre(page, app.url("/desempenho?visao=partida"), ZERO);
  await expect(page.getByTestId("partida-vazio")).toHaveText("Nenhum tipo de trabalho tem 8 partes neste período.");
  await expect(linhas(page)).toHaveCount(0);
  await expect(page.getByTestId("visao-partida")).toHaveText(/Ponto de partida\s*0$/);

  await abre(page, app.url("/desempenho?visao=partida"), UMA);
  await expect(linhas(page)).toHaveCount(1);
  // conta: só tela-S (16 min de 8 de 10): a barra vai até o fim, e o traço fica em 11/16 = 68,75%
  expect(Math.abs((await cheia(linha(page, "tela-S"))) - 1), "barra cheia").toBeLessThan(0.01);
  expect(Math.abs((await tique(linha(page, "tela-S"))) - 11 / 16), "traço em 11 de 16").toBeLessThan(0.01);
  await expect(page.getByTestId("partida-rodape")).toContainText("Barras de 0 a 16 min");
});

test("PP-7: em espanhol e em inglês, os títulos, o modelo em negrito e WORKER em maiúsculas", async ({ page, start }) => {
  const app = await start();
  const url = app.url("/desempenho?visao=partida");
  await idioma(page, app.url("/"), "es");
  await abre(page, url, DEZ);
  await expect(page.getByTestId("visao-partida")).toContainText("Punto de partida");
  const cabecalhoEs = page.getByTestId("partida-cabecalho");
  for (const t of ["Tipo de trabajo", "Empieza con", "Partes hechas", "Aceptadas a la primera", "Tiempo hasta quedar lista", "la mitad en", "8 de cada 10 en"]) {
    await expect(cabecalhoEs).toContainText(t);
  }
  await expect(page.getByTestId("partida-nota")).toContainText("WORKER");
  await expect(linha(page, "tela-S").getByTestId("partida-tipo")).toHaveText("Pantalla, pequeña");

  await page.context().clearCookies();
  await idioma(page, app.url("/"), "en");
  await abre(page, url, DEZ);
  await expect(page.getByTestId("visao-partida")).toContainText("Starting point");
  const cabecalhoEn = page.getByTestId("partida-cabecalho");
  for (const t of ["Type of work", "Starts with", "Parts done", "Accepted on 1st try", "Time until done", "half within", "8 in 10 within"]) {
    await expect(cabecalhoEn).toContainText(t);
  }
  await expect(page.getByTestId("partida-nota")).toContainText("WORKER");
  await expect(linha(page, "tela-S").getByTestId("partida-tipo")).toHaveText("Screen, small");
  await expect(linha(page, "dado-S").getByTestId("partida-modelo").locator("b")).toHaveText("Haiku 5.5");
  // nenhum texto em português sobra na tabela
  for (const t of ["Começa com", "Partes feitas", "Tempo até ficar pronta"]) {
    await expect(page.getByTestId("partida-tabela")).not.toContainText(t);
  }
});

test("PP-8: a visão entra pela URL, troca pelo botão sem perder o período e o pedido leva o período", async ({ page, start }) => {
  const app = await start();
  const pedidos = await abre(page, app.url("/desempenho"), DEZ);
  await page.getByTestId("visao-partida").click();
  await expect(page).toHaveURL(/visao=partida/);
  await expect(page.getByTestId("visao-partida")).toHaveAttribute("aria-pressed", "true");
  await page.getByTestId("periodo-semana").click();
  await expect.poll(() => pedidos.some((p) => p.get("periodo") === "semana")).toBe(true);
  await expect(linhas(page)).toHaveCount(8);
});

test("PP-9: grupo desconhecido ou sem grupo não vira linha e não derruba a aba", async ({ page, start }) => {
  const app = await start();
  await abre(page, app.url("/desempenho?visao=partida"), COM_ESTRANHAS);
  await expect(linhas(page)).toHaveCount(8);
  expect(await ordem(page)).toEqual(ORDEM_OITO);
  await expect(page.getByTestId("visao-partida")).toBeVisible();
});

test("PP-10: falha na leitura das lições: a tabela aparece sem receitas, com as linhas", async ({ page, start }) => {
  const app = await start();
  await abre(page, app.url("/desempenho?visao=partida"), SEM_RECEITAS);
  await expect(linhas(page)).toHaveCount(8);
  await expect(page.getByTestId("partida-receita")).toHaveCount(0);
  await expect(page.getByTestId("partida-tabela")).not.toContainText("ganho");
});

test("PP-11: resposta com erro 500 mostra o estado de erro da página, como nas outras visões", async ({ page, start }) => {
  const app = await start();
  await abre(page, app.url("/desempenho?visao=partida"), null);
  await expect(page.getByRole("button", { name: "Tentar de novo" })).toBeVisible();
  await expect(page.getByTestId("partida-tabela")).toHaveCount(0);
});
