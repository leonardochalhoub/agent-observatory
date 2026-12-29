// SPEC_F87 relatorios-tela (parte 2): a visão Relatórios da aba Agile, no navegador de teste, com a cena inventada.
// RL-1 a RL-11 cobrem A-1 a A-15 (item G da spec). Os números vêm de tests/fixtures/agile-relatorios/esperado.json
// (saída de contas.mjs), e cada número tem a conta ao lado, em comentário. Dados inventados: agile-epicos-cena.ts mais cena.json.
// Premissas da rota nova (/api/agile/trabalho): corpo { passagens, custos, epicos } e a hora dos dados no cabeçalho `x-dados-de`
// (é assim que `useBusca` lê o `certo`). Sem ela, a tela usa o relógio do navegador e a idade não fica parada na pausa.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import type { Locator, Page } from "@playwright/test";
import { type App, expect, test } from "./app";
import { type Agile, EPICOS, FACTORIES, HISTORIAS, type Historia, resposta } from "./agile-epicos-cena";

test.use({ timezoneId: "America/Sao_Paulo" });
test.describe.configure({ timeout: 240_000 });
expect.configure({ timeout: 15_000 });

// ---------- a cena e o gabarito ----------

const PASTA = fileURLToPath(new URL("../fixtures/agile-relatorios/", import.meta.url));
const lerJson = <T>(nome: string): T => JSON.parse(readFileSync(PASTA + nome, "utf8")) as T;

type Passagem = [number, number | null, string];
type Passagens = Record<string, Passagem[]>;
interface Dia { dia: string | null; concluida: number; andamento: number; esperando: number; planejada: number }
interface Entrega { dia: string; historias: number; pontos: number }
interface Cena { agora: number; extra: { epicos: Agile["epicos"]; historias: Historia[] }; trabalho: { passagens: Passagens; custos: Record<string, number>; epicos: unknown } }
interface Gabarito { todas: { porSituacao: { dias: Dia[] }; porDia: { dias: Entrega[] } }; padaria: { porSituacao: { dias: Dia[] }; porDia: { dias: Entrega[] } } }

const cena = lerJson<Cena>("cena.json");
const gabarito = lerJson<Gabarito>("esperado.json");
const textos = lerJson<Record<string, [string, string]>>("agile-relatorios.json");

/** 2026-12-24 12:00 em São Paulo (15:00Z). Todo "agora" da tela sai daqui. */
const AGORA_MS = cena.agora;
const AGORA = new Date(AGORA_MS);
const DIA = 864e5;
const ms = (iso: string) => Date.parse(iso);

const CENA_EPICOS: Agile["epicos"] = [...EPICOS, ...cena.extra.epicos];
const CENA_HISTORIAS: Historia[] = [...HISTORIAS, ...cena.extra.historias];

const TITULOS = {
  situacoes: "Histórias em cada situação",
  entregas: "Entregas por dia",
  custo: "Quanto custa cada tamanho",
  pedido: "Do pedido ao fim",
  aberto: "Há quanto tempo está aberto",
  falta: "Onde está o que falta",
} as const;

// Factories e histórias extras de cada teste (inventadas).
const LOJA_VAZIA = { id: "loja-vazia", nome: "Loja Vazia", sigla: "LOJ" };
const MERCEARIA = { id: "mercearia", nome: "Mercearia", sigla: "MER" };
/** Uma pronta só, sem aberta nenhuma: "Nenhuma história aberta." e "Nenhum ponto aberto.". */
const MER_90: Historia = { numero: 90, chave: "MER-90", titulo: "Ajustar a balança", epico: null, factory: "mercearia", coluna: "concluida", esperaVoce: false, bot: "Caixa", pontos: { valor: 1, origem: "medido", porque: "trabalho medido", etapas: null }, comentarios: 0, comecouEm: "2026-12-20T09:00:00-03:00", mexidaEm: "2026-12-20T09:30:00-03:00", terminadaEm: "2026-12-20T09:30:00-03:00" };
/** Sem passagem nenhuma (recém-criada): fica fora de 1, 2, 4 e 5 (R-11). */
const SEM_91: Historia = { numero: 91, chave: "SEM-91", titulo: "Escrever o aviso da porta", epico: null, factory: "sem-factory", coluna: "planejada", esperaVoce: false, bot: "Aprendiz", pontos: null, comentarios: 0, comecouEm: null, mexidaEm: "2026-12-24T09:00:00-03:00", terminadaEm: null };
/** Três épicos a mais, cada um com 1 ponto aberto: com dez épicos abertos, a lista para em oito (A-7). */
const EXTRA_EPICOS: Agile["epicos"] = [
  { chave: "EP-9", factory: "oficina", nome: "Estante sem bagunça", objetivo: "Cada ferramenta tem lugar.", cor: "ardosia" },
  { chave: "EP-10", factory: "oficina", nome: "Caixa de corte", objetivo: "A lâmina tem dono.", cor: "pedra" },
  { chave: "EP-11", factory: "biblioteca", nome: "Catálogo do mês", objetivo: "Cada livro tem uma casa.", cor: "rosa" },
];
const aberta = (numero: number, chave: string, epico: string, factory: string): Historia => ({ numero, chave, titulo: `Tarefa ${chave}`, epico, factory, coluna: "planejada", esperaVoce: false, bot: "Aprendiz", pontos: { valor: 1, origem: "medido", porque: "trabalho medido", etapas: null }, comentarios: 0, comecouEm: null, mexidaEm: "2026-12-20T09:00:00-03:00", terminadaEm: null });
const EXTRA_HISTORIAS: Historia[] = [aberta(101, "OFI-101", "EP-9", "oficina"), aberta(102, "OFI-102", "EP-10", "oficina"), aberta(103, "BIB-103", "EP-11", "biblioteca")];

// ---------- o servidor de faz de conta ----------

/** O que o servidor tem agora. Cada teste troca só o que mexe, antes do próximo `goto`. */
interface Dados { agile: Agile; passagens: Passagens; custos: Record<string, number>; falha: boolean; falhaAgile: boolean }

const cenaAgile = (variante: Partial<Agile> = {}): Agile => resposta({ epicos: CENA_EPICOS, historias: CENA_HISTORIAS, ...variante });
const dadosCena = (): Dados => ({ agile: cenaAgile(), passagens: cena.trabalho.passagens, custos: cena.trabalho.custos, falha: false, falhaAgile: false });

/** Serve `/api/agile` e a rota nova `/api/agile/trabalho` (o mock de `/api/agile` não a pega). Devolve os pedidos recebidos. */
async function serve(page: Page, dados: Dados): Promise<{ trabalho: { url: string; em: number }[]; agile: number }> {
  const pedidos = { trabalho: [] as { url: string; em: number }[], agile: 0 };
  await page.route(/\/api\/agile(\?.*)?$/, (rota) => {
    pedidos.agile++;
    if (dados.falhaAgile) return rota.fulfill({ status: 500, json: { erro: "falha de teste" } });
    return rota.fulfill({ json: dados.agile });
  });
  await page.route(/\/api\/agile\/trabalho(\?.*)?$/, (rota) => {
    pedidos.trabalho.push({ url: rota.request().url(), em: performance.now() });
    if (dados.falha) return rota.fulfill({ status: 500, json: { erro: "falha de teste" } });
    return rota.fulfill({ json: { passagens: dados.passagens, custos: dados.custos, epicos: cena.trabalho.epicos }, headers: { "x-dados-de": AGORA.toISOString() } });
  });
  return pedidos;
}

/** Abre a visão e espera os seis cartões. O botão "Tabela" já está no HTML antes do React: nada se clica antes disto. */
async function abre(page: Page, app: App, caminho: string, largura = 1272): Promise<void> {
  await page.setViewportSize({ width: largura, height: 800 });
  await page.goto(app.url(caminho));
  await expect(page.locator(".rel-cartao")).toHaveCount(6);
}

// ---------- textos e leitura ----------

type Lingua = "pt" | "es" | "en";
const POS: Record<Lingua, number> = { pt: 0, es: 0, en: 1 };
/** O texto na língua: em português a chave é o texto; es e en vêm de agile-relatorios.json. */
function tx(lingua: Lingua, chave: string, v: Record<string, string | number> = {}): string {
  const base = lingua === "pt" ? chave : textos[chave]?.[POS[lingua]];
  if (base === undefined) throw new Error(`sem tradução: ${chave}`);
  return Object.entries(v).reduce((s, [k, x]) => s.replaceAll(`{${k}}`, String(x)), base);
}

const cartao = (page: Page, titulo: string) => page.getByRole("region", { name: titulo, exact: true });
const botaoTabela = (page: Page, titulo: string) => cartao(page, titulo).getByRole("button", { name: `Tabela: ${titulo}`, exact: true });
const celula = (tab: Locator, linha: number, coluna: number) => tab.locator("tbody tr").nth(linha).locator("td").nth(coluna);
/** O texto de cada célula de cada linha do corpo da tabela. */
const linhas = (tab: Locator) => tab.locator("tbody tr").evaluateAll((trs) => trs.map((tr) => Array.from(tr.children, (c) => (c.textContent ?? "").trim())));
const atributos = (loc: Locator, nome: string) => loc.evaluateAll((els, n) => els.map((e) => e.getAttribute(n) ?? ""), nome);
const ddmm = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
/** A tabela de situações, do mais novo para o mais velho: "agora" e o fim de cada dia (esperado.json, porSituacao). */
const tabelaSituacoes = (dias: Dia[]) => dias.map((d) => [d.dia === null ? "agora" : ddmm(d.dia), String(d.concluida), String(d.andamento), String(d.esperando), String(d.planejada)]);
/** A tabela de entregas, do mais novo para o mais velho: a linha de hoje diz "hoje" (esperado.json, porDia). */
const tabelaEntregas = (dias: Entrega[]) => [...dias].reverse().map((d, i) => [i === 0 ? "hoje" : ddmm(d.dia), String(d.historias), String(d.pontos)]);
/** A frase do relatório 2 com a cena toda (23 dias fechados, sem hoje): mediana 0 (14 dos 23 são zero); p90 1 (posição 22 × 0,9 = 19,8 → 1 e 1);
 *  p99 1,78 → "1,8" (posição 22 × 0,99 = 21,78 → 1 e 2 → 1 + 0,78); e os pontos no fim. */
const FRASE_ENTREGAS = "Na mediana, 0 histórias por dia; p90 de 1 e p99 de 1,8. Dias contados: 23. Os pontos dizem se foram grandes ou pequenas.";

/** A-14 e A-15, medidos na página: nada rola para o lado, cartão dentro da tela, palavra inteira, nada cortado, texto a 4,5:1 e, se `alvos`, botão e link de 44 px. */
function auditoria(page: Page, alvos: boolean): Promise<string[]> {
  return page.evaluate((comAlvos) => {
    const erros: string[] = [];
    const raiz = document.querySelector(".rel");
    if (!raiz) return ["sem o quadro de relatórios (.rel)"];
    if (document.documentElement.scrollWidth > innerWidth) erros.push("rola para o lado");
    for (const c of Array.from(raiz.querySelectorAll("section.rel-cartao"))) {
      const r = c.getBoundingClientRect();
      if (r.left < -0.5 || r.right > innerWidth + 0.5) erros.push(`cartão fora da tela: ${c.querySelector("h2")?.textContent}`);
    }
    // palavra inteira: uma palavra que quebra no meio ocupa mais de uma linha
    const anda = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT);
    for (let n = anda.nextNode(); n; n = anda.nextNode()) {
      for (const m of (n.textContent ?? "").matchAll(/\S+/g)) {
        const pos = m.index ?? 0;
        const faixa = document.createRange();
        faixa.setStart(n, pos);
        faixa.setEnd(n, pos + m[0].length);
        if (faixa.getClientRects().length > 1) erros.push(`palavra partida: ${m[0]}`);
      }
    }
    // nada corta: um texto que some atrás da borda ou vira reticências
    // fora o `.sr-only`, escondido de propósito (é o texto do "–" para o leitor de tela, pedido pela marcação)
    for (const e of Array.from(raiz.querySelectorAll<HTMLElement>("*:not(.sr-only)"))) {
      const s = getComputedStyle(e);
      const temTexto = Array.from(e.childNodes).some((n) => n.nodeType === Node.TEXT_NODE && (n.textContent ?? "").trim() !== "");
      if (temTexto && s.display !== "inline" && e.scrollWidth > e.clientWidth + 1 && (s.overflowX === "hidden" || s.textOverflow === "ellipsis")) erros.push(`corta: ${(e.textContent ?? "").trim().slice(0, 30)}`);
    }
    // contraste: a cor do texto contra o primeiro fundo opaco que estiver acima dele
    const cor = (t: string): number[] | null => {
      const m = t.match(/rgba?\(([^)]+)\)/);
      if (!m) return null;
      const p = m[1].split(/[\s,\/]+/).filter(Boolean).map(Number);
      return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1];
    };
    const luz = ([r, g, b]: number[]): number => {
      const k = (v: number) => {
        const x = v / 255;
        return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
      };
      return 0.2126 * k(r) + 0.7152 * k(g) + 0.0722 * k(b);
    };
    const fundo = (e: Element): number[] => {
      for (let x: Element | null = e; x; x = x.parentElement) {
        const c = cor(getComputedStyle(x).backgroundColor);
        if (c && c[3] > 0.99) return c;
      }
      return [255, 255, 255, 1];
    };
    for (const e of Array.from(raiz.querySelectorAll("*"))) {
      if (!Array.from(e.childNodes).some((n) => n.nodeType === Node.TEXT_NODE && (n.textContent ?? "").trim() !== "")) continue;
      const t = cor(getComputedStyle(e).color);
      if (!t) continue;
      const a = luz(t);
      const b = luz(fundo(e));
      const razao = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      if (razao < 4.5) erros.push(`contraste ${razao.toFixed(2)}: ${(e.textContent ?? "").trim().slice(0, 30)}`);
    }
    if (comAlvos) {
      for (const e of Array.from(raiz.querySelectorAll<HTMLElement>("button, a"))) {
        // link esticado (::after absoluto, inset 0, no CSS pronto): o alvo é o bloco que o posiciona, não a linha de texto
        const depois = getComputedStyle(e, "::after");
        const esticado = depois.content !== "none" && depois.position === "absolute" && depois.top === "0px" && depois.bottom === "0px";
        const r = ((esticado && e.offsetParent) || e).getBoundingClientRect();
        if (r.width < 44 || r.height < 44) erros.push(`alvo ${Math.round(r.width)}x${Math.round(r.height)}: ${(e.textContent ?? "").trim().slice(0, 30)}`);
      }
    }
    return erros;
  }, alvos);
}

// ---------- os testes ----------

test("RL-1 (A-1, A-8, R-1): /agile?visao=relatorios tem seis cartões na ordem, e o botão Relatórios fica entre Linha do tempo e Como trabalhamos", async ({ page, start }) => {
  const app = await start();
  await page.clock.setFixedTime(AGORA);
  await serve(page, dadosCena());
  await abre(page, app, "/agile?visao=relatorios");
  // A-1: os seis títulos, na ordem da R-1
  await expect(page.locator(".rel-cartao h2")).toHaveText([TITULOS.situacoes, TITULOS.entregas, TITULOS.custo, TITULOS.pedido, TITULOS.aberto, TITULOS.falta]);
  // A-1: Relatórios depois de Linha do tempo (quando ela já existe) e antes de Como trabalhamos
  const nomes = await page.locator(".agile-visoes button").allTextContents();
  const meio = nomes.indexOf("Relatórios");
  expect(meio, nomes.join(" | ")).toBeGreaterThan(-1);
  expect(nomes.indexOf("Como trabalhamos"), nomes.join(" | ")).toBeGreaterThan(meio);
  if (nomes.includes("Linha do tempo")) expect(nomes.indexOf("Linha do tempo"), nomes.join(" | ")).toBeLessThan(meio);
  // A-1: o select (VisoesDaAgile, para a tela estreita) tem a mesma ordem da lista de botões
  const opcoes = await page.locator("select.agile-visao option").allTextContents();
  expect(opcoes.indexOf("Relatórios"), opcoes.join(" | ")).toBe(meio);
  expect(opcoes.indexOf("Como trabalhamos"), opcoes.join(" | ")).toBeGreaterThan(meio);
  await expect(page.getByRole("button", { name: "Relatórios", exact: true })).toHaveAttribute("aria-pressed", "true");
  // A-8: o botão Tabela existe em dois cartões, cada um com o nome do seu relatório
  await expect(page.getByRole("button", { name: /^Tabela: / })).toHaveCount(2);
  await expect(botaoTabela(page, TITULOS.situacoes)).toHaveAttribute("aria-pressed", "false");
  await expect(botaoTabela(page, TITULOS.entregas)).toHaveAttribute("aria-pressed", "false");
});

test("RL-2 (A-2, A-8, A-9, R-2): histórias em cada situação: legenda de agora, escala até 25, tabela de 24 linhas, zero na base e Enter", async ({ page, start }) => {
  const app = await start();
  await page.clock.setFixedTime(AGORA);
  await serve(page, dadosCena());
  await abre(page, app, "/agile?visao=relatorios");
  const c1 = cartao(page, TITULOS.situacoes);
  // A-2: a legenda de agora (esperado.json, todas.porSituacao.dias[0]): planejada 4, esperando 4, andamento 4, concluída 10 (22 histórias)
  await expect(c1.locator("li[data-situacao='planejada']")).toHaveText("Planejada 4");
  await expect(c1.locator("li[data-situacao='esperando']")).toHaveText("Esperando 4");
  await expect(c1.locator("li[data-situacao='andamento']")).toHaveText("Em andamento 4");
  await expect(c1.locator("li[data-situacao='concluida']")).toHaveText("Concluída 10");
  // A-2: a escala para em 25. Maior total = 22 (10 + 4 + 4 + 4 em agora); grade(22, 6): passo 5, topo ceil(22/5)*5 = 25
  await expect(c1.locator(".rel-grade span")).toHaveText(["0", "5", "10", "15", "20", "25"]);
  // A-8: a linha de baixo diz 0 (o atributo data-zero sai vazio, sem valor)
  await expect(c1.locator(".rel-grade[data-zero]")).toHaveText("0");
  // A-8: Enter liga a tabela e o botão diz que está ligado; o gráfico sai. Antes do clique, espera o dado da legenda
  await expect(c1.locator("li[data-situacao='concluida']")).toHaveText("Concluída 10");
  const botao = botaoTabela(page, TITULOS.situacoes);
  await botao.focus();
  await page.keyboard.press("Enter");
  await expect(botao).toHaveAttribute("aria-pressed", "true");
  await expect(c1.getByRole("table")).toBeVisible();
  // A-2: 24 linhas, de "agora" até 01/12, iguais a esperado.json (todas.porSituacao.dias)
  //   agora 10, 4, 4, 4 · 23/12 10, 3, 3, 4 · 22/12 9, 4, 0, 6 (uma pronta a menos porque a 51 foi reaberta) · 21/12 10, 2, 0, 5
  //   A-9: as canceladas (19 e 20) não contam: 09/12 planejada 2 (21 e 70), não 3; 10/12 planejada 1 (70), não 2
  const tab = c1.getByRole("table");
  expect(await linhas(tab)).toEqual(tabelaSituacoes(gabarito.todas.porSituacao.dias));
  await expect(tab.locator("tbody tr")).toHaveCount(24);
  await expect(celula(tab, 23, 0)).toHaveText("01/12");
  // A-2, A-9 e a frase do dia 22: linha 0 = agora; 1 = 23/12; 2 = 22/12; 3 = 21/12; 15 = 09/12; 14 = 10/12
  //   colunas: 0 dia, 1 concluída, 2 andamento, 3 esperando, 4 planejada
  await expect(celula(tab, 2, 0)).toHaveText("22/12");
  await expect(celula(tab, 2, 1)).toHaveText("9"); // 22/12: 9 prontas
  await expect(celula(tab, 3, 0)).toHaveText("21/12");
  await expect(celula(tab, 3, 1)).toHaveText("10"); // 21/12: 10 prontas, uma a mais que 22/12 (a 51 foi reaberta)
  await expect(celula(tab, 15, 0)).toHaveText("09/12");
  await expect(celula(tab, 15, 4)).toHaveText("2"); // 09/12 planejada: 21 e 70; a 19 e a 20 (canceladas) não contam
  await expect(celula(tab, 14, 0)).toHaveText("10/12");
  await expect(celula(tab, 14, 4)).toHaveText("1"); // 10/12 planejada: só a 70
});

test("RL-3 (A-3, A-8, R-3): entregas por dia: 24 colunas, 31 com o primeiro pedido há 60 dias, 12 só com a Padaria; mediana sem hoje; Espaço", async ({ page, start }) => {
  const app = await start();
  await page.clock.setFixedTime(AGORA);
  const dados = dadosCena();
  await serve(page, dados);
  // A-3: a base: 24 colunas (01/12 a 24/12); a frase é a de FRASE_ENTREGAS (mediana 0, p90 1, p99 1,8, 23 dias fechados, sem hoje)
  await abre(page, app, "/agile?visao=relatorios");
  const c2 = cartao(page, TITULOS.entregas);
  await expect(c2.locator(".rel-cab p")).toHaveText(FRASE_ENTREGAS);
  await expect(c2.locator(".rel-colunas").first().locator(":scope > span")).toHaveCount(24);
  // A-8: a linha de baixo diz 0 nas duas escalas (data-zero sem valor)
  await expect(c2.locator(".rel-grade[data-zero]")).toHaveText(["0", "0"]);
  // A-8: Espaço liga e desliga; a tabela troca o gráfico
  const botao = botaoTabela(page, TITULOS.entregas);
  await botao.focus();
  await page.keyboard.press(" ");
  await expect(botao).toHaveAttribute("aria-pressed", "true");
  await expect(c2.locator(".rel-colunas").first()).toBeHidden();
  // A-3 e R-3: esperado.json (todas.porDia): 13/12 = 2 histórias e 2 pontos; 19/12 = 1 e 8; 23/12 = 1 e 8; hoje, sem contar na mediana
  const tab = c2.getByRole("table");
  expect(await linhas(tab)).toEqual(tabelaEntregas(gabarito.todas.porDia.dias));
  await expect(tab.locator("tbody tr")).toHaveCount(24);
  await expect(tab.locator("tbody tr").filter({ hasText: "13/12" })).toHaveText(/13\/12\s*2\s*2/);
  await page.keyboard.press(" ");
  await expect(botao).toHaveAttribute("aria-pressed", "false");

  // A-3: só com a Padaria: 12 colunas, e a frase com 1 história na mediana. Padaria: 11 dias fechados, em ordem 0 0 0 0 0 1 1 1 1 1 2:
  //   mediana 1 (a 6ª); p90: posição 10 × 0,9 = 9 → 1; p99: posição 10 × 0,99 = 9,9 → 1 e 2 → 1 + 0,9 = 1,9; 11 dias contados
  dados.agile = cenaAgile();
  await abre(page, app, "/agile?visao=relatorios&factory=padaria");
  await expect(c2.locator(".rel-cab p")).toHaveText("Na mediana, 1 história por dia; p90 de 1 e p99 de 1,9. Dias contados: 11. Os pontos dizem se foram grandes ou pequenas.");
  await expect(c2.locator(".rel-colunas").first().locator(":scope > span")).toHaveCount(12);
  await botao.click();
  await expect(c2.getByRole("table").locator("tbody tr")).toHaveCount(12);
  expect(await linhas(c2.getByRole("table"))).toEqual(tabelaEntregas(gabarito.padaria.porDia.dias));

  // A-3: primeiro pedido há 60 dias: 31 colunas (o máximo, 30 dias antes de hoje, mais hoje)
  dados.passagens = { ...cena.trabalho.passagens, "70": [[AGORA_MS - 60 * DIA, null, "planejada"]] };
  await abre(page, app, "/agile?visao=relatorios");
  await expect(c2.locator(".rel-colunas").first().locator(":scope > span")).toHaveCount(31);
});

test("RL-4 (A-4, A-8, R-4): quanto custa cada tamanho: a mediana das prontas com custo, quantas são, sem 13 e 21; barras na mesma margem", async ({ page, start }) => {
  const app = await start();
  await page.clock.setFixedTime(AGORA);
  await serve(page, dadosCena());
  await abre(page, app, "/agile?visao=relatorios");
  const c3 = cartao(page, TITULOS.custo);
  const tamanhos = c3.locator(".rel-linhas li");
  // A-4: sem 13 e 21 (não há pronta com esses pontos). Só tamanhos com pronta com custo maior que zero
  await expect(tamanhos.locator(".agile-pontos")).toHaveText(["1", "2", "3", "5", "8"]);
  await expect(tamanhos).toHaveCount(5);
  // A-4, o maior de cada um (com menos de dez, não há p90 nem p99): 0,60; 2,75; 3,20; 9,75; 14,20 O usd() do painel marca estimativa com ≈.
  await expect(tamanhos.locator(".rel-cauda")).toHaveText(["o maior ≈ US$ 0,60", "o maior ≈ US$ 2,75", "o maior ≈ US$ 3,20", "o maior ≈ US$ 9,75", "o maior ≈ US$ 14,20"]);
  // A-4, conta: tamanho 1 = mediana de 81 (US$ 0,40) e 82 (US$ 0,60) = US$ 0,50, 2 histórias
  //   tamanho 2 = 83 (US$ 1,50) e 62 (US$ 2,75): 2,125, arredondado a US$ 2,13 (esperado.json, porTamanho: 2125000000), 2 histórias
  //   tamanho 3 = 13 (US$ 2,25) e 84 (US$ 3,20): 2,725 = US$ 2,73, 2 histórias (D3: mediana, não média)
  //   tamanho 5 = 21 (US$ 5,50) e 85 (US$ 9,75): 7,625 = US$ 7,63, 2 histórias
  //   tamanho 8 = 51 (US$ 14,20); a 86, de 8 pontos, não tem custo e não entra: US$ 14,20, 1 história (não zero)
  const CUSTOS: [string, string][] = [["US$ 0,50", "2 histórias"], ["US$ 2,13", "2 histórias"], ["US$ 2,73", "2 histórias"], ["US$ 7,63", "2 histórias"], ["US$ 14,20", "1 história"]];
  for (const [i, [dinheiro, quantas]] of CUSTOS.entries()) {
    await expect(tamanhos.nth(i).locator(".rel-pista")).toContainText(dinheiro);
    await expect(tamanhos.nth(i).locator(".rel-pista")).toContainText(quantas);
  }
  // A-8: nas barras, o comprimento começa na mesma margem (uma só posição de início)
  const margens = await c3.locator(".rel-pista i").evaluateAll((els) => new Set(els.map((e) => Math.round(e.getBoundingClientRect().left))).size);
  expect(margens).toBe(1);
});

test("RL-5 (A-5, R-5, R-15): do pedido ao fim: linha Todas, uma por factory com pronta, p90 e p99 só a partir de dez (senão, o maior), legenda também no celular", async ({ page, start }) => {
  const app = await start();
  await page.clock.setFixedTime(AGORA);
  await serve(page, dadosCena());
  await abre(page, app, "/agile?visao=relatorios");
  const c4 = cartao(page, TITULOS.pedido);
  const tab = c4.getByRole("table");
  // A-5: Todas primeiro, e as factories com pronta na ordem de /api/agile (Oficina, Biblioteca e Sem factory não têm pronta: sem linha)
  await expect(tab.locator("tbody tr")).toHaveCount(5);
  await expect(tab.locator("tbody tr td:first-child")).toHaveText(["Todas", "Padaria", "Horta", "Correio", "Ateliê"]);
  // Colunas: 0 factory, 1 prontas, 2 metade até, 3 p90 até, 4 p99 até, 5 faixas. Com menos de dez, a 3 e a 4 viram uma só ("o maior"),
  // e as faixas caem para a 4. Por isso as faixas são lidas pela classe rel-divide, e não pela posição.
  // A-5, Todas: 10 prontas; mediana 91800000 ms = 25,5 h = 1 d 1 h; p90 329220000 ms = 91,45 h = 3 d 19 h; p99 677682000 ms = 188,2 h = 7 d 20 h
  await expect(celula(tab, 0, 1)).toHaveText("10");
  await expect(celula(tab, 0, 2)).toHaveText("1 d 1 h");
  await expect(celula(tab, 0, 3)).toHaveText("3 d 19 h");
  await expect(celula(tab, 0, 4)).toHaveText("7 d 20 h");
  // A-5, faixas de Todas: até 1 h = 2 (81, 82); de 1 h a 1 dia = 3; mais de 1 dia = 5. Cada faixa leva os três números no title
  const faixasDe = (linha: number) => tab.locator("tbody tr").nth(linha).locator("td.rel-divide [title]").evaluateAll((els) => els.map((e) => e.getAttribute("title") ?? ""));
  const todas = await faixasDe(0);
  expect(todas.length, "faixas com title na linha Todas").toBeGreaterThan(0);
  for (const t of todas) expect(t).toMatch(/até 1 h: 2[\s\S]*de 1 h a 1 dia: 3[\s\S]*mais de 1 dia: 5/);
  // A-5, Padaria: 7 prontas; mediana 82800000 ms = 23 h; faixas 2, 3, 2. Com menos de dez, o "o maior" no lugar do p90 e do p99: 286200000 ms = 79,5 h = 3 d 7 h
  await expect(celula(tab, 1, 0)).toHaveText("Padaria");
  await expect(celula(tab, 1, 1)).toHaveText("7");
  await expect(celula(tab, 1, 2)).toHaveText("23 h");
  await expect(celula(tab, 1, 3)).toHaveText("o maior: 3 d 7 h");
  const padaria = await faixasDe(1);
  expect(padaria.length, "faixas com title na linha Padaria").toBeGreaterThan(0);
  for (const t of padaria) expect(t).toMatch(/até 1 h: 2[\s\S]*de 1 h a 1 dia: 3[\s\S]*mais de 1 dia: 2/);
  // A-5: Horta (79 h = 3 d 7 h), Correio (199 h = 8 d 7 h) e Ateliê (27 h = 1 d 3 h): uma pronta cada, o "o maior" no lugar do p90 e do p99
  await expect(celula(tab, 2, 2)).toHaveText("3 d 7 h");
  await expect(celula(tab, 2, 3)).toHaveText("o maior: 3 d 7 h");
  await expect(celula(tab, 3, 2)).toHaveText("8 d 7 h");
  await expect(celula(tab, 3, 3)).toHaveText("o maior: 8 d 7 h");
  await expect(celula(tab, 4, 2)).toHaveText("1 d 3 h");
  await expect(celula(tab, 4, 3)).toHaveText("o maior: 1 d 3 h");
  // A-5: embaixo da tabela, a frase que explica o "o maior"; no celular (390 px) ela continua
  const NOTA = "Com menos de 10 prontas, no lugar do p90 e do p99 vai o maior tempo.";
  await expect(c4.locator(".rel-legenda")).toContainText(NOTA);
  await page.setViewportSize({ width: 390, height: 800 });
  await expect(c4.locator(".rel-legenda")).toContainText(NOTA);
  await expect(c4.locator(".rel-legenda")).toBeVisible();
});

test("RL-6 (A-6, R-6): há quanto tempo está aberto: 12 abertas por idade, as cinco mais antigas com link para a tarefa", async ({ page, start }) => {
  const app = await start();
  await page.clock.setFixedTime(AGORA);
  await serve(page, dadosCena());
  await abre(page, app, "/agile?visao=relatorios");
  const c5 = cartao(page, TITULOS.aberto);
  // A-6: 12 abertas: 14, 12, 16, 15, 17, 22, 31, 32, 41, 52, 61, 70 (as concluídas e as canceladas não entram)
  await expect(c5.locator(".rel-cab p")).toHaveText("12 histórias abertas, contadas desde o pedido.");
  // A-6: faixas pela idade (dias desde o pedido): até 1 dia = 17 (0,1), 41 (0,9), 52 (0,1) → 3; 2 a 3 dias = 12 (2,1), 14 (2,1) → 2;
  //      4 a 7 dias = 15 (3,2), 16 (3,2), 32 (3,1), 31 (5,1), 61 (5,1) → 5; mais de 7 = 22 (11,8), 70 (23,1) → 2
  const barras = c5.locator(".rel-linhas li");
  const faixas: [string, string][] = [["até 1 dia", "3"], ["2 a 3 dias", "2"], ["4 a 7 dias", "5"], ["mais de 7 dias", "2"]];
  await expect(barras).toHaveCount(4);
  for (const [i, [rotulo, n]] of faixas.entries()) {
    await expect(barras.nth(i)).toContainText(rotulo);
    await expect(barras.nth(i).locator("b")).toHaveText(n);
  }
  // A-8: as barras começam na mesma margem
  const margens = await c5.locator(".rel-pista i").evaluateAll((els) => new Set(els.map((e) => Math.round(e.getBoundingClientRect().left))).size);
  expect(margens).toBe(1);
  // A-6: as cinco mais antigas, pela idade e, no empate, o número menor: 70 (23 d 3 h), 22 (11 d 18 h), 31 e 61 (5 d 3 h, 31 primeiro), 15 (3 d 4 h)
  expect(await atributos(c5.locator("a[href^='/tarefas/']"), "href")).toEqual(["/tarefas/70", "/tarefas/22", "/tarefas/31", "/tarefas/61", "/tarefas/15"]);
  await expect(c5.locator("li").filter({ has: page.locator("a[href='/tarefas/70']") })).toContainText("23 d 3 h");
  await expect(c5.locator("li").filter({ has: page.locator("a[href='/tarefas/70']") })).toContainText("SEM-70");
  // A-6: o clique abre a história 70 na gaveta (HG-1 de historia-na-gaveta.spec.ts); o endereço guarda `ver=70`
  await c5.locator("a[href='/tarefas/70']").click();
  await expect(page).toHaveURL(/ver=70/);
  await expect(page.getByRole("dialog")).toHaveAttribute("aria-label", /^SEM-70: /);
});

test("RL-7 (A-7, R-7): onde está o que falta: até oito épicos com ponto aberto, do maior para o menor, com link para o épico", async ({ page, start }) => {
  const app = await start();
  await page.clock.setFixedTime(AGORA);
  const dados = dadosCena();
  await serve(page, dados);
  await abre(page, app, "/agile?visao=relatorios");
  const c6 = cartao(page, TITULOS.falta);
  // A-7, conta (faltam = total − concluídas): EP-7 13 de 13 (ATE-61); EP-1 10 de 33 (33 − 23); EP-3 8 de 13; EP-2 5 de 5 (PAD-16); EP-6 3 de 11;
  //   EP-4 2 de 2 (OFI-31); EP-5 1 de 1 (BIB-41). EP-8 (ATE-62, pronta) não tem falta e não aparece
  expect(await atributos(c6.locator("a[href^='/agile/epicos/']"), "href")).toEqual(["/agile/epicos/EP-7", "/agile/epicos/EP-1", "/agile/epicos/EP-3", "/agile/epicos/EP-2", "/agile/epicos/EP-6", "/agile/epicos/EP-4", "/agile/epicos/EP-5"]);
  // A-7: sete épicos abertos (EP-8 de fora); o texto de cada um é "faltam" a partir de dois, e "falta" com um
  await expect(c6.locator("li")).toHaveCount(7);
  await expect(c6.locator("li")).toContainText(["faltam 13 de 13", "faltam 10 de 33", "faltam 8 de 13", "faltam 5 de 5", "faltam 3 de 11", "faltam 2 de 2", "falta 1 de 1"]);
  await expect(c6.locator("a[href='/agile/epicos/EP-8']")).toHaveCount(0);
  await expect(c6.locator("a", { hasText: "Vitrine de outono" })).toHaveAttribute("href", "/agile/epicos/EP-7");

  // A-7: com dez épicos abertos (EP-9, EP-10 e EP-11 com 1 cada), a lista para em oito. Empate em 1: o EP-5 antes do EP-9; EP-10 e EP-11 ficam de fora
  dados.agile = cenaAgile({ epicos: [...CENA_EPICOS, ...EXTRA_EPICOS], historias: [...CENA_HISTORIAS, ...EXTRA_HISTORIAS] });
  await abre(page, app, "/agile?visao=relatorios");
  expect(await atributos(c6.locator("a[href^='/agile/epicos/']"), "href")).toEqual(["/agile/epicos/EP-7", "/agile/epicos/EP-1", "/agile/epicos/EP-3", "/agile/epicos/EP-2", "/agile/epicos/EP-6", "/agile/epicos/EP-4", "/agile/epicos/EP-5", "/agile/epicos/EP-9"]);
  await expect(c6.locator("li")).toHaveCount(8);
});

test("RL-8 (A-10, A-11, A-9, R-10, R-11): a factory escolhida segue nos seis; vazios dizem uma frase; história sem passagem não estraga nada", async ({ page, start }) => {
  const app = await start();
  await page.clock.setFixedTime(AGORA);
  const dados = dadosCena();
  await serve(page, dados);

  // A-10: só a Padaria. Histórias: 7 prontas, 2 em andamento, 2 esperando e 1 planejada (esperado.json, padaria.porSituacao.dias[0])
  await abre(page, app, "/agile?visao=relatorios&factory=padaria");
  const c1 = cartao(page, TITULOS.situacoes);
  await expect(c1.locator("li[data-situacao='concluida']")).toHaveText("Concluída 7");
  await expect(c1.locator("li[data-situacao='andamento']")).toHaveText("Em andamento 2");
  await expect(c1.locator("li[data-situacao='esperando']")).toHaveText("Esperando 2");
  await expect(c1.locator("li[data-situacao='planejada']")).toHaveText("Planejada 1");
  // A-10: a tabela do pedido ao fim tem uma linha só, a da Padaria (sem "Todas"): 7 prontas, 23 h
  const tab4 = cartao(page, TITULOS.pedido).getByRole("table");
  await expect(tab4.locator("tbody tr")).toHaveCount(1);
  await expect(celula(tab4, 0, 0)).toHaveText("Padaria");
  await expect(celula(tab4, 0, 1)).toHaveText("7");
  await expect(celula(tab4, 0, 2)).toHaveText("23 h");
  await expect(celula(tab4, 0, 3)).toHaveText("o maior: 3 d 7 h"); // 7 prontas: sem p90 nem p99; o maior 286200000 ms = 79,5 h
  // A-10: onde está o que falta, só dos épicos da Padaria: EP-1 (10 de 33) e EP-2 (5 de 5)
  const c6 = cartao(page, TITULOS.falta);
  await expect(c6.locator("li")).toHaveCount(2);
  await expect(c6.locator("li")).toContainText(["faltam 10 de 33", "faltam 5 de 5"]);

  // A-11: factory sem história: uma frase no lugar dos seis cartões
  dados.agile = cenaAgile({ factories: [...FACTORIES, LOJA_VAZIA] });
  await page.goto(app.url("/agile?visao=relatorios&factory=loja-vazia"));
  await expect(page.getByText("Ainda não há histórias em Loja Vazia.", { exact: true })).toBeVisible();
  await expect(page.locator(".rel-cartao")).toHaveCount(0);

  // A-11: sem nenhuma pronta (Oficina: OFI-31 esperando e OFI-32 planejada): 3 e 4 dizem "Nenhuma história pronta ainda."
  // e os outros mostram os números: 2 abertas (OFI-31, OFI-32) e EP-4 faltam 2 de 2
  dados.agile = cenaAgile();
  await abre(page, app, "/agile?visao=relatorios&factory=oficina");
  await expect(cartao(page, TITULOS.custo).getByText("Nenhuma história pronta ainda.", { exact: true })).toBeVisible();
  await expect(cartao(page, TITULOS.pedido).getByText("Nenhuma história pronta ainda.", { exact: true })).toBeVisible();
  await expect(cartao(page, TITULOS.aberto).locator(".rel-cab p")).toHaveText("2 histórias abertas, contadas desde o pedido.");
  await expect(cartao(page, TITULOS.falta).locator("li")).toContainText(["faltam 2 de 2"]);

  // A-11: sem nenhuma aberta (Mercearia: uma pronta, MER-90): 5 diz "Nenhuma história aberta." e 6 diz "Nenhum ponto aberto."
  dados.agile = cenaAgile({ factories: [...FACTORIES, MERCEARIA], historias: [...CENA_HISTORIAS, MER_90] });
  dados.passagens = { ...cena.trabalho.passagens, "90": [[ms("2026-12-20T12:00:00Z"), ms("2026-12-20T12:30:00Z"), "planejada"], [ms("2026-12-20T12:30:00Z"), null, "concluida"]] };
  await abre(page, app, "/agile?visao=relatorios&factory=mercearia");
  await expect(cartao(page, TITULOS.aberto).getByText("Nenhuma história aberta.", { exact: true })).toBeVisible();
  await expect(cartao(page, TITULOS.falta).getByText("Nenhum ponto aberto.", { exact: true })).toBeVisible();

  // A-11 e R-11: uma história a mais, sem passagem nenhuma: 1, 2, 4 e 5 com os mesmos números; as barras continuam lá
  dados.agile = cenaAgile({ historias: [...CENA_HISTORIAS, SEM_91] });
  dados.passagens = cena.trabalho.passagens;
  await abre(page, app, "/agile?visao=relatorios");
  await expect(c1.locator("li[data-situacao='planejada']")).toHaveText("Planejada 4");
  await expect(c1.locator("li[data-situacao='concluida']")).toHaveText("Concluída 10");
  await expect(c1.locator("svg path[data-situacao]")).toHaveCount(4);
  await expect(cartao(page, TITULOS.entregas).locator(".rel-cab p")).toHaveText(FRASE_ENTREGAS);
  await expect(celula(cartao(page, TITULOS.pedido).getByRole("table"), 0, 1)).toHaveText("10");
  await expect(cartao(page, TITULOS.aberto).locator(".rel-cab p")).toHaveText("12 histórias abertas, contadas desde o pedido.");
});

test("RL-9 (A-12, R-12): a história concluída aparece em até 30 s com a tabela aberta; com a pausa ligada, nada muda", async ({ page, start }) => {
  const app = await start();
  await page.clock.install({ time: AGORA });
  const dados = dadosCena();
  const pedidos = await serve(page, dados);
  await abre(page, app, "/agile?visao=relatorios");
  const c1 = cartao(page, TITULOS.situacoes);
  const c2 = cartao(page, TITULOS.entregas);
  const botao = botaoTabela(page, TITULOS.entregas);
  // espera o dado antes do clique
  await expect(c1.locator("li[data-situacao='concluida']")).toHaveText("Concluída 10");
  await botao.click();
  await expect(botao).toHaveAttribute("aria-pressed", "true");

  // durante a visita, a 12 (Avisar quando a fornada sair, pontos 8) é concluída às 11:00
  const p12 = cena.trabalho.passagens["12"];
  dados.agile = cenaAgile({ historias: CENA_HISTORIAS.map((h): Historia => (h.numero === 12 ? { ...h, coluna: "concluida", terminadaEm: "2026-12-24T11:00:00-03:00" } : h)) });
  dados.passagens = { ...cena.trabalho.passagens, "12": [...p12.slice(0, -1), [p12[3][0], AGORA_MS - 36e5, "andamento"], [AGORA_MS - 36e5, null, "concluida"]] };

  // com a pausa ligada: zero pedidos em 60 s e os números não mudam; a tabela continua aberta
  // a pausa mora no painel da pílula "ao vivo" (AoVivo.tsx): abre antes
  await page.getByRole("button", { name: /Abrir a pausa e os tempos/ }).click();
  await page.getByRole("button", { name: "Pausar atualização" }).click();
  const antes = pedidos.trabalho.length;
  await page.clock.runFor(60_000);
  expect(pedidos.trabalho.length).toBe(antes);
  await expect(c1.locator("li[data-situacao='concluida']")).toHaveText("Concluída 10");
  await expect(botao).toHaveAttribute("aria-pressed", "true");

  // retomada: em até 30 s, a 12 conta: concluídas 11 (10 + 12), em andamento 3 (4 − 12); a tabela de entregas leva a hoje 1 e 8
  await page.getByRole("button", { name: "Retomar atualização" }).click();
  await page.clock.runFor(30_000);
  await expect(c1.locator("li[data-situacao='concluida']")).toHaveText("Concluída 11");
  await expect(c1.locator("li[data-situacao='andamento']")).toHaveText("Em andamento 3");
  await expect(botao).toHaveAttribute("aria-pressed", "true");
  await expect(c2.getByRole("table").locator("tbody tr").first()).toContainText("hoje");
  expect(await linhas(c2.getByRole("table"))).toContainEqual(["hoje", "1", "8"]);
});

test("RL-10 (A-14, A-15, R-14, R-15): quatro larguras, dois temas e três idiomas: nada cortado, palavra inteira, 44 px até 1200, números e nomes como manda", async ({ page, start }) => {
  const app = await start();
  await page.clock.setFixedTime(AGORA);
  await serve(page, dadosCena());
  for (const lingua of ["pt", "es", "en"] as const) {
    await page.context().clearCookies();
    await page.context().addCookies([{ name: "obs-idioma-escolhido", value: lingua, url: app.url("/") }]);
    await abre(page, app, "/agile?visao=relatorios");
    // A-14: os seis títulos no idioma da bandeira
    for (const titulo of Object.values(TITULOS)) await expect(cartao(page, tx(lingua, titulo))).toBeVisible();
    // A-14: nenhum texto em português (chaves sem {lugar}; o {lugar} a tradução troca)
    if (lingua !== "pt") {
      const corpo = await page.locator(".rel").innerText();
      for (const chave of Object.keys(textos).filter((k) => !k.includes("{"))) expect(corpo, `${lingua}: ${chave}`).not.toContain(chave);
      // os textos que a tela pega de outras tabelas (principal, agile, desempenho); em espanhol "Todas" é igual, por isso só em inglês
      if (lingua === "en") for (const chave of ["agora", "hoje", "Dia", "Histórias", "Pontos", "Todas", "Concluída", "Em andamento", "Esperando", "Planejada"]) expect(corpo, `en: ${chave}`).not.toContain(chave);
    }
    // A-14: os números seguem o idioma (US$ 14,20 em português; US$ 14.20 em inglês); épico com nome próprio fica em português
    if (lingua !== "es") {
      // o cartão tem o nome no idioma da tela
      await expect(cartao(page, tx(lingua, TITULOS.custo)).locator(".rel-linhas li").nth(4).locator(".rel-pista")).toContainText(lingua === "en" ? "US$ 14.20" : "US$ 14,20");
    }
    await expect(cartao(page, tx(lingua, TITULOS.falta)).locator("li").first()).toContainText(tx(lingua, "faltam {a} de {b}", { a: 13, b: 13 }));
    await expect(cartao(page, tx(lingua, TITULOS.falta)).getByRole("link", { name: "Vitrine de outono" })).toBeVisible();

    for (const tema of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme: tema });
      for (const largura of [1272, 984, 390, 360]) {
        await page.setViewportSize({ width: largura, height: 800 });
        // A-15: nada rola para o lado, nada corta, palavra inteira, texto a 4,5:1; até 1200 px, alvo de 44 px
        expect(await auditoria(page, largura <= 1200), `${lingua} ${tema} ${largura}`).toEqual([]);
      }
    }
  }

  // Bordas "entrada" do contrato (a cena não as tem): épico com <b> e 70 letras, título de 100 letras, factory de nome comprido
  const EPICO_LONGO = "Vitrine <b>de outono</b> com as folhas secas do parque e a luz bem baixa"; // 72 letras
  const TITULO_LONGO = "Escolher com calma o lugar de cada vaso na varanda grande antes que o frio chegue de vez neste ano"; // 98 letras
  const dados = dadosCena();
  dados.agile = cenaAgile({
    factories: FACTORIES.map((f) => (f.id === "padaria" ? { ...f, nome: "Padaria e Confeitaria Artesanal do Bairro das Laranjeiras" } : f)),
    epicos: CENA_EPICOS.map((e) => (e.chave === "EP-7" ? { ...e, nome: EPICO_LONGO } : e)),
    historias: CENA_HISTORIAS.map((h): Historia => (h.numero === 70 ? { ...h, titulo: TITULO_LONGO } : h)),
  });
  await page.unrouteAll();
  await serve(page, dados);
  await page.emulateMedia({ colorScheme: "light" });
  await page.context().clearCookies();
  await abre(page, app, "/agile?visao=relatorios");
  // o link do épico escreve a sigla antes do nome, com espaço (Relatorios.tsx, "Onde está o que falta")
  await expect(cartao(page, TITULOS.falta).getByRole("link", { name: `EP-7 ${EPICO_LONGO}`, exact: true })).toBeVisible();
  await expect(cartao(page, TITULOS.aberto).getByRole("link", { name: TITULO_LONGO, exact: true })).toBeVisible();
  for (const largura of [1272, 984, 390, 360]) {
    await page.setViewportSize({ width: largura, height: 800 });
    expect(await auditoria(page, largura <= 1200), `nomes compridos ${largura}`).toEqual([]);
  }
});

test("RL-11 (A-13, R-13): o primeiro pedido volta em até 1 s; com a rota nova ou o /api/agile com erro, aparece 'Tentar de novo', que resolve quando ela volta", async ({ page, start }) => {
  const app = await start();
  await page.clock.setFixedTime(AGORA);
  const dados = dadosCena();
  const pedidos = await serve(page, dados);
  await abre(page, app, "/agile?visao=relatorios");
  // A-13: o primeiro pedido chega e a tela pinta em até 1 s (medido do mock; o tempo do servidor real não é conferido aqui)
  await expect(cartao(page, TITULOS.situacoes)).toBeVisible({ timeout: 1000 });
  expect(performance.now() - pedidos.trabalho[0].em).toBeLessThan(1000);

  // A-13 e R-13: com a rota respondendo erro, a tela diz e oferece "Tentar de novo"
  dados.falha = true;
  await page.reload();
  await expect(page.getByText("Não foi possível carregar os dados.", { exact: true })).toBeVisible();
  const tentar = page.getByRole("button", { name: "Tentar de novo", exact: true });
  await expect(tentar).toBeVisible();
  // a rota volta: o botão resolve
  dados.falha = false;
  await tentar.click();
  await expect(cartao(page, TITULOS.situacoes)).toBeVisible();
  await expect(cartao(page, TITULOS.situacoes).locator("li[data-situacao='concluida']")).toHaveText("Concluída 10");

  // A-13 e R-13: /api/agile com erro e a rota nova bem. A aba pede as duas: sem nada guardado, o bloco de erro, com "Tentar de novo" das duas
  dados.falha = false;
  dados.falhaAgile = true;
  await page.reload();
  await expect(page.getByText("Não foi possível carregar os dados.", { exact: true })).toBeVisible();
  const tentarDeNovo = page.getByRole("button", { name: "Tentar de novo", exact: true });
  await expect(tentarDeNovo).toBeVisible();
  // a rota volta: o botão resolve, e os seis aparecem com os números da cena (a 10 concluídas, 22 histórias)
  dados.falhaAgile = false;
  await tentarDeNovo.click();
  await expect(cartao(page, TITULOS.situacoes)).toBeVisible();
  await expect(cartao(page, TITULOS.situacoes).locator("li[data-situacao='concluida']")).toHaveText("Concluída 10");
});
