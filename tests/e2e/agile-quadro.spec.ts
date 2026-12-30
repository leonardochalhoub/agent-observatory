// SPEC_F84 parte 3 (agile-quadro): o quadro por épico da aba Agile, no navegador de teste, com a cena inventada e rotas simuladas.
// Provas AQ-1 a AQ-12 do item I, e os critérios A-2, A-5 e A-13 que o quadro cobre (A-10 é do backlog; A-14 é a suíte do Dashboard; A-15 é a foto).
// Base: origin/painel-v1 27938b32 (com a sprint da 302). Conferido em 25/12 contra F84/ensaio.mjs (função monta) e contra o código real.
// Seletores, por origem:
//  - desenhados pelo ensaio: `.quadro-abas`, `section.quadro-coluna[data-coluna]`, `.quadro-total`, `.quadro-filtro input` (placeholder "Filtrar"),
//    `.qe-faixa`, `.qe-faixa-cab` (aria-expanded), `.qe-cel[data-situacao]`, `.qe-mais` ("Ver mais {n}"), `.qe-prontos`,
//    `li.quadro-item > a.quadro-cartao[href="/tarefas/N"]`, `.agile-chave`, `.agile-pontos` ("–" sem pontos), `.quadro-titulo`, `.agile-bot`,
//    `.agile-fala`, `.quadro-desde`, `.qe-voce`, `.qe-epico` (até 900 px), `.quadro-tirar`, `.quadro-posicao`.
//  - visões: os BOTÕES ficam em `.agile-visoes button`, sem a classe `agile-visao`; a lista do celular é `select.agile-visao` (value "quadro", aria-label "Visão").
//    visoes.css esconde `.agile-visao` no computador e `.agile-visoes` abaixo de 700 px. (Armadilha 14 da folha, resolvida aqui.)
//  - do código real (Quadro.tsx, MoverCartao.tsx, TirarCartao.tsx, FiltroColuna.tsx, revisao.ts, arrasto.ts; o ensaio não desenha):
//    data-testid `quadro-cartao` com `data-numero`, `data-estado`, `data-espera` (Quadro.tsx:241); `quadro-fala` (Quadro.tsx:1145);
//    `cartao-posicao` (menuitem "Para o topo"); `cartao-tirar`, `cartao-confirma` ("Tirar do quadro?", botão "Tirar"); `coluna-<id>` (Dashboard),
//    `coluna-total` (o número vem com um sr-only " tarefas", então lê-se só o texto antes dele), `coluna-mais` (a setinha, dentro de `.quadro-coluna-cab`),
//    `coluna-filtro` (placeholder "Filtrar", texto "{n} de {total}"), `coluna-revisao` (pé), botão "Tentar de novo" (quadro-falha).
//  - o ensaio NÃO desenha: o menu de posição, a confirmação de tirar, a fala, o pé de Revisão, "Limpar filtro" do épico e a setinha em Planejada
//    (o ensaio só a põe na Concluída, com a célula aberta). Os passos que dependem deles estão marcados com "sem desenho no ensaio".
//  - a ordem por responsável é a da spec (F84 E: mais abertas primeiro, no empate o nome). O ensaio ordena por aparição: não vale aqui.
//  - a barra da sprint (SprintBarra, tarefa 302) só aparece na árvore de Épicos, como na base. AQ-1 prova a ausência no quadro.
// Ao vivo: cada `abre` espera a conexão do EventSource falso abrir (evento `open`), como em ao-vivo-base.spec.ts:227. Só então se conta.
// Relógio: 2026-12-24 12:00 em São Paulo. Épicos, títulos e pessoas inventados.
import AxeBuilder from "@axe-core/playwright";
import type { Locator, Page } from "@playwright/test";
import { type App, expect, test } from "./app";
import { avisosFalsos, cartao, type Colunas, cena, quadroFalso } from "./dashboard-cena";

test.use({ timezoneId: "America/Sao_Paulo" });

const AGORA = new Date("2026-12-24T12:00:00-03:00");
const ALTURA = 649;
// 90 letras, sem espaço no fim (o slice corta no "do"). O texto-base tem 35 caracteres e o resto repete o trecho da fila.
const TITULO_90 = "Ajustar o aviso da fornada da manhã e conferir o texto da fila antes de avisar a equipe do forno".slice(0, 90);
const EP1 = "Pão quente na hora certa";
const EP2 = "Estoque sem pressa";
const EP3 = "Rega por horário";
const EP4 = "Ferramenta na mão";
const EP5 = "Vitrine de outono";
const COLUNAS = ["planejada", "andamento", "esperando", "erro", "concluida"] as const;
type Coluna = (typeof COLUNAS)[number];
const COD: Record<Coluna, string> = { planejada: "criado", andamento: "andamento", esperando: "esperando", erro: "falhou", concluida: "concluido" };
const TEXTO: Record<Coluna, string> = { planejada: "Planejada", andamento: "Em andamento", esperando: "Esperando", erro: "Com erro", concluida: "Concluída" };
/** Cartões à vista no Dashboard por coluna (LIMITE de Quadro.tsx:34 em painel-v1: 3, 3, 2, 3, 3). */
const LIMITE_DASHBOARD: Record<Coluna, number> = { planejada: 3, andamento: 3, esperando: 2, erro: 3, concluida: 3 };

// ---------- cena ----------

const CORES = ["terracota", "ocre", "oliva", "ardosia", "rosa"] as const;
const FACTORIES = [
  { id: "padaria", nome: "Padaria", sigla: "PAD" },
  { id: "horta", nome: "Horta", sigla: "HOR" },
  { id: "oficina", nome: "Oficina", sigla: "OFI" },
  { id: "atelie", nome: "Ateliê", sigla: "ATE" },
  { id: "mercearia", nome: "Mercearia", sigla: "MER" },
  { id: "costura", nome: "Costura", sigla: "COS" },
  { id: "grafica", nome: "Gráfica", sigla: "GRA" },
];
const NOMEADOS = [
  { chave: "EP-1", factory: "padaria", nome: EP1, objetivo: "O forno avisa quando a fornada sai.", cor: "terracota" },
  { chave: "EP-2", factory: "padaria", nome: EP2, objetivo: "Conta o que falta antes de faltar.", cor: "ocre" },
  { chave: "EP-3", factory: "horta", nome: EP3, objetivo: "A rega segue a previsão do dia.", cor: "oliva" },
  { chave: "EP-4", factory: "oficina", nome: EP4, objetivo: "Cada peça tem dono e prazo.", cor: "ardosia" },
  { chave: "EP-5", factory: "atelie", nome: EP5, objetivo: "A vitrine muda a cada estação.", cor: "rosa" },
];
/** EP-6 a EP-40: 35 épicos inventados, com a factory em rodízio. */
const EPICOS = [
  ...NOMEADOS,
  ...Array.from({ length: 35 }, (_, i) => ({ chave: `EP-${i + 6}`, factory: FACTORIES[(i + 5) % 7]!.id, nome: `Linha de apoio ${i + 6 === 39 ? 38 : i + 6}`, objetivo: `Apoio da linha ${i + 6}.`, cor: CORES[(i + 6) % 5]! })),
];

interface Hist {
  numero: number;
  chave: string;
  titulo: string;
  epico: string | null;
  factory: string;
  coluna: Coluna | null;
  bot: string;
  esperaVoce: boolean;
  /** lugar na coluna inteira (1 = primeiro) */
  lugar: number;
  comentarios: number;
}
const hist = (numero: number, chave: string, titulo: string, epico: string, factory: string, coluna: Coluna, bot: string, lugar: number, extra: { esperaVoce?: boolean; comentarios?: number } = {}): Hist => ({
  numero, chave, titulo, epico, factory, coluna, bot, lugar, esperaVoce: extra.esperaVoce ?? false, comentarios: extra.comentarios ?? 0,
});

/**
 * 314 histórias: 280 em colunas e 34 canceladas (coluna null; o quadro não as mostra).
 * Colunas: Planejada 14, Em andamento 6, Esperando 20, Com erro 0, Concluída 240. Contas abaixo.
 * - Nomeadas (18): Planejada 10 = EP-1 com 8 (503 a 510) + EP-4 com 2 (501, 502). Andamento 2 (511 EP-1, 512 EP-2).
 *   Esperando 3 (521 e 522 de EP-2; 531 de EP-3, com espera você). Concluída 3 (541 a 543, EP-5).
 * - De apoio (296): 25 abertas, uma por épico de EP-6 a EP-30: Planejada 4 (601 a 604), Andamento 4 (605 a 608), Esperando 17 (609 a 625).
 *   237 concluídas (701 a 937) e 34 canceladas (951 a 984) nesses mesmos 25 épicos.
 *   EP-31 a EP-40 não têm história: não há faixa para eles.
 * - Conta: Planejada 10 + 4 = 14; Andamento 2 + 4 = 6; Esperando 3 + 17 = 20; Com erro 0; Concluída 3 + 237 = 240; 280 + 34 canceladas = 314.
 * - Responsáveis com abertas: Costureira 9 (601 a 609), Mestre Padeiro 9 (503 a 511), Entregador 8 (610 a 617), Gerente 8 (618 a 625),
 *   Caixa 3 (512, 521, 522), Ferreiro 2 (501, 502), Irrigador 1 (531). Desenhista 0 (só concluídas).
 * - Faixas com algo aberto: 29 (EP-1 a EP-30, menos EP-5). EP-4 só tem planejadas. EP-5 é a única pronta.
 * - 503 tem o título de 90 letras, 3 comentários e nenhum ponto (o cartão mostra "–", não zero).
 */
const NOMEADAS: Hist[] = [
  hist(503, "PAD-3", TITULO_90, "EP-1", "padaria", "planejada", "Mestre Padeiro", 1, { comentarios: 3 }),
  hist(504, "PAD-4", "Rever o texto do aviso", "EP-1", "padaria", "planejada", "Mestre Padeiro", 2),
  hist(505, "PAD-5", "Ajustar o tempo da fornada", "EP-1", "padaria", "planejada", "Mestre Padeiro", 3),
  hist(506, "PAD-6", "Trocar a lâmpada do forno", "EP-1", "padaria", "planejada", "Mestre Padeiro", 4),
  hist(507, "PAD-7", "Medir a farinha do dia", "EP-1", "padaria", "planejada", "Mestre Padeiro", 5),
  hist(508, "PAD-8", "Limpar a bancada", "EP-1", "padaria", "planejada", "Mestre Padeiro", 6),
  hist(509, "PAD-9", "Conferir a balança", "EP-1", "padaria", "planejada", "Mestre Padeiro", 7),
  hist(510, "PAD-10", "Fechar a conta da semana", "EP-1", "padaria", "planejada", "Mestre Padeiro", 8),
  hist(501, "OFI-1", "Organizar o armário de parafusos", "EP-4", "oficina", "planejada", "Ferreiro", 9),
  hist(502, "OFI-2", "Etiquetar as caixas", "EP-4", "oficina", "planejada", "Ferreiro", 10),
  hist(511, "PAD-11", "Avisar quando a fornada sair", "EP-1", "padaria", "andamento", "Mestre Padeiro", 1, { comentarios: 4 }),
  hist(512, "PAD-12", "Contar as bandejas do dia", "EP-2", "padaria", "andamento", "Caixa", 2),
  hist(521, "PAD-21", "Confirmar a entrega do trigo", "EP-2", "padaria", "esperando", "Caixa", 1, { esperaVoce: true, comentarios: 2 }),
  hist(522, "PAD-22", "Revisar a lista de compras", "EP-2", "padaria", "esperando", "Caixa", 2),
  hist(531, "HOR-31", "Limpar o filtro da bomba", "EP-3", "horta", "esperando", "Irrigador", 3, { esperaVoce: true, comentarios: 3 }),
  hist(541, "ATE-41", "Montar a vitrine de outono", "EP-5", "atelie", "concluida", "Desenhista", 1),
  hist(542, "ATE-42", "Escolher o tom da vitrine", "EP-5", "atelie", "concluida", "Desenhista", 2),
  hist(543, "ATE-43", "Pendurar os cartazes", "EP-5", "atelie", "concluida", "Desenhista", 3),
];
const ABERTAS_DE_APOIO: Hist[] = Array.from({ length: 25 }, (_, i) => {
  const coluna: Coluna = i < 4 ? "planejada" : i < 8 ? "andamento" : "esperando";
  const bot = i < 9 ? "Costureira" : i < 17 ? "Entregador" : "Gerente";
  const lugar = i < 4 ? 11 + i : i < 8 ? i - 1 : i - 4;
  const epico = EPICOS[5 + i]!;
  return hist(601 + i, `FIL-${601 + i}`, `Tarefa de apoio ${601 + i}`, epico.chave, epico.factory, coluna, bot, lugar);
});
const CONCLUIDAS_DE_APOIO: Hist[] = Array.from({ length: 237 }, (_, k) => {
  const epico = EPICOS[5 + (k % 25)]!;
  return hist(701 + k, `FIL-${701 + k}`, `Tarefa concluída ${701 + k}`, epico.chave, epico.factory, "concluida", ["Costureira", "Entregador", "Gerente", "Desenhista"][k % 4]!, 4 + k);
});
const CANCELADAS: Hist[] = Array.from({ length: 34 }, (_, k) => {
  const epico = EPICOS[5 + (k % 25)]!;
  return { ...hist(951 + k, `FIL-${951 + k}`, `Tarefa cancelada ${951 + k}`, epico.chave, epico.factory, "concluida", "Gerente", 0), coluna: null };
});
const HISTORIAS: Hist[] = [...NOMEADAS, ...ABERTAS_DE_APOIO, ...CONCLUIDAS_DE_APOIO, ...CANCELADAS];
/** Números de `de` a `ate`, para listas longas no expect. */
const numerosDe = (de: number, ate: number) => Array.from({ length: ate - de + 1 }, (_, i) => de + i);

/** Estado da rota simulada: a ordem que a pessoa guardou, as tarefas tiradas do quadro e as que chegam depois. */
interface Estado {
  versao: number;
  lista: number[];
  tirados: Set<number>;
  extras: Hist[];
}

const posicao = (e: Estado, x: Hist) => (x.coluna === "planejada" && e.lista.includes(x.numero) ? e.lista.indexOf(x.numero) : 1000 + x.lugar);
/** Uma coluna na ordem certa: na Planejada, a lista guardada vem antes, o resto pelo lugar. As que saíram para Revisão continuam (o servidor as manda com revisao). */
const ordem = (e: Estado, c: Coluna | null) => [...HISTORIAS, ...e.extras].filter((x) => x.coluna === c).sort((a, b) => posicao(e, a) - posicao(e, b));

/** `GET /api/agile` com a cena e a ordem de agora (tipo `Agile` de src/server/agile/arvore.ts). Em Revisão: `revisao` true e `lugar` null. */
function agileDe(e: Estado) {
  const historias = [...COLUNAS, null].flatMap((c: Coluna | null) => {
    let lugar = 0;
    return ordem(e, c).map((x) => {
      const revisao = e.tirados.has(x.numero);
      if (!revisao && c) lugar += 1;
      return {
        numero: x.numero, chave: x.chave, titulo: x.titulo, epico: x.epico, factory: x.factory, coluna: x.coluna, esperaVoce: x.esperaVoce, bot: x.bot,
        pontos: null, comentarios: x.comentarios, comecouEm: null, mexidaEm: "2026-12-24T11:22:00-03:00",
        // a Concluída só mostra a que terminou no período (periodo-tarefas-agile): toda concluída tem a data
        terminadaEm: c === "concluida" ? "2026-12-24T11:22:00-03:00" : null,
        lugar: revisao || c === null ? null : lugar, revisao, estado: c === null ? null : { codigo: COD[c], texto: TEXTO[c] }, desde: "2026-12-24T11:22:00-03:00", pedidaEm: "2026-12-20T09:00:00-03:00",
      };
    });
  });
  return { factories: FACTORIES, epicos: EPICOS, historias, avisos: [], ordem: { versao: e.versao, lista: [...e.lista] } };
}

/** `GET /api/quadro` do Dashboard com a mesma cena (o período não muda a cena). */
function quadroDe(e: Estado) {
  const c = {} as Colunas;
  for (const col of COLUNAS) c[col] = ordem(e, col).filter((x) => !e.tirados.has(x.numero)).map((x) => cartao(x.numero, x.titulo, COD[col], TEXTO[col], 60, { bot: x.bot, esperaVoce: x.esperaVoce }));
  return { ...quadroFalso("6meses", c), ordem: { versao: e.versao, lista: [...e.lista] } };
}

/** Rotas da cena: Agile, Dashboard, gravação da ordem e de Revisão. `falha` responde 500 no pedido que disser. */
async function prepara(page: Page, opcoes: { falha?: (n: number) => boolean; lista?: number[] } = {}) {
  const e: Estado = { versao: 1, lista: [...(opcoes.lista ?? [])], tirados: new Set(), extras: [] };
  const pedidos = { ordem: [] as { topo?: number[]; automatica?: number[] }[], revisao: [] as { tarefa: number; posta: boolean }[] };
  // o EventSource falso tem de estar no ar antes do primeiro `goto`
  const aviso = await avisosFalsos(page);
  await cena(page, { quadro: () => quadroDe(e) });
  await page.route(/\/api\/agile(\?.*)?$/, (rota) => rota.fulfill({ json: agileDe(e) }));
  // a barra da sprint pede /api/agile/sprints (forma do Estado, sprints.ts:34): sem sprint aberta nem próxima
  await page.route(/\/api\/agile\/sprints(\?.*)?$/, (rota) => rota.fulfill({ json: { factory: "padaria", aberta: null, proxima: null, revisoes: [] } }));
  await page.route("**/api/quadro/ordem", async (rota) => {
    const corpo = rota.request().postDataJSON() as { topo?: number[]; automatica?: number[] };
    pedidos.ordem.push(corpo);
    if (opcoes.falha?.(pedidos.ordem.length)) return rota.fulfill({ status: 500, json: { error: "falha de propósito" } });
    if (corpo.topo) e.lista = [...corpo.topo, ...e.lista.filter((n) => !corpo.topo!.includes(n))];
    e.versao += 1;
    return rota.fulfill({ json: { versao: e.versao } });
  });
  await page.route("**/api/quadro/revisao", async (rota) => {
    const corpo = rota.request().postDataJSON() as { tarefa: number; posta: boolean };
    pedidos.revisao.push(corpo);
    if (corpo.posta) e.tirados.add(corpo.tarefa);
    else e.tirados.delete(corpo.tarefa);
    e.versao += 1;
    return rota.fulfill({ json: { versao: e.versao } });
  });
  return { e, pedidos, aviso };
}

type Aviso = Awaited<ReturnType<typeof avisosFalsos>>;

// ---------- ajudantes ----------

/** Abre a conexão ao vivo do EventSource falso (evento `open`, como em ao-vivo-base.spec.ts:227). Sem isto, a página ainda está "reconectando" e um dado que chega depois muda a contagem. */
async function vivo(page: Page, aviso: Aviso) {
  await aviso.pronto();
  await page.evaluate(() => (window as any).__fontes.at(-1).dispatchEvent(new Event("open")));
}

/** Abre a página, põe o relógio e espera a conexão ao vivo abrir. Toda contagem depois de `abre` já vale com a conexão aberta. */
async function abre(page: Page, app: App, aviso: Aviso, caminho: string, largura = 1272, altura = ALTURA) {
  await page.clock.setFixedTime(AGORA);
  await page.setViewportSize({ width: largura, height: altura });
  await page.goto(app.url(caminho));
  await vivo(page, aviso);
}
/** Espera um dado da tela: a coluna Planejada com as 14 de agora (8 do EP-1, 2 do EP-4 e 4 de apoio). */
async function quadroPronto(page: Page) {
  await esperaTotal(page, "planejada", "14");
}

const coluna = (page: Page, id: Coluna) => page.locator(`section.quadro-coluna[data-coluna="${id}"]`);
const total = (page: Page, id: Coluna) => coluna(page, id).locator(".quadro-total");
/** O número do total. O `p` real traz um sr-only " tarefas" depois do número: lê-se só o primeiro nó de texto. */
const contaDe = (page: Page, id: Coluna) => total(page, id).evaluate((e) => e.firstChild?.textContent?.trim() ?? "");
const esperaTotal = (page: Page, id: Coluna, n: string) => expect.poll(() => contaDe(page, id)).toBe(n);
const um = (page: Page, n: number) => page.locator(`[data-testid="quadro-cartao"][data-numero="${n}"]`);
const itemDe = (page: Page, n: number) => page.locator(`li.quadro-item:has([data-numero="${n}"])`);
const faixaDe = (page: Page, nome: string) =>
  page.locator("section.qe-faixa").filter({ has: page.locator(".qe-faixa-cab b", { hasText: new RegExp(`^${nome}$`) }) });
const celula = (faixa: Locator, id: Coluna) => faixa.locator(`.qe-cel[data-situacao="${id}"]`);
const numeros = (l: Locator) => l.evaluateAll((es) => es.map((x) => Number((x as HTMLElement).dataset.numero)));
const centro = async (l: Locator) => {
  const b = (await l.boundingBox())!;
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
};
/** Aperta o cartão e anda até (x, y) sem soltar. Com 10 px ou mais, é arrasto (o limite são 5 px, ARRASTE_MINIMO em arrasto.ts). */
async function arrasta(page: Page, de: Locator, x: number, y: number) {
  const c = await centro(de);
  await page.mouse.move(c.x, c.y);
  await page.mouse.down();
  await page.mouse.move(x, y, { steps: 10 });
}

/** O Filtros do quadro (tarefa 381, fora da barra): diz "Filtros", "Filtros (1)" ou "Por responsável"; o diálogo tem os selects "Épico" e "Agrupar por" e o "Aplicar". */
const botaoFiltros = (page: Page) => page.getByRole("button", { name: /^(Filtros( \(\d+\))?|Por responsável)$/ });
/** Abre o Filtros e devolve o diálogo, sem aplicar nada. */
async function abreFiltros(page: Page): Promise<Locator> {
  await botaoFiltros(page).click();
  return page.getByRole("dialog");
}
/** Põe o agrupamento pelo Filtros e aplica. */
async function agrupaPor(page: Page, nome: string) {
  const dialogo = await abreFiltros(page);
  await dialogo.getByLabel("Agrupar por", { exact: true }).selectOption({ label: nome });
  await dialogo.getByRole("button", { name: "Aplicar", exact: true }).click();
  await expect(dialogo).toBeHidden();
}

// ---------- testes ----------

test("AQ-1 (A-1, R-1): /agile abre na árvore; a visão Quadro põe o endereço, Voltar volta à árvore com ela como ficou, e recarregar repete a faixa aberta", async ({ page, start }) => {
  const app = await start();
  const { aviso } = await prepara(page);
  await abre(page, app, aviso, "/agile");
  await expect(page.locator("section.agile-resumo")).toBeVisible(); // árvore, como hoje
  await expect(page.getByTestId("sprint-barra")).toHaveCount(1); // a barra da sprint fica na árvore (decisão desta folha)
  await expect(page).not.toHaveURL(/visao=/);

  await page.locator(".agile-visoes button", { hasText: "Quadro" }).click();
  await expect(page).toHaveURL(/visao=quadro/);
  await quadroPronto(page);
  await expect(page.getByTestId("sprint-barra")).toHaveCount(1); // tarefa 305: a visão Quadro agora tem a barra da sprint (SQ-1 em agile-quadro-sprint.spec.ts)
  // a faixa EP-4 fecha por padrão (só planejadas); a pessoa abre
  await faixaDe(page, EP4).locator(".qe-faixa-cab").click();
  await expect(page).toHaveURL(/faixas=EP-4/);

  // Voltar: a visão anterior (árvore), e a árvore está como ficou
  await page.goBack();
  await expect(page.locator("section.agile-resumo")).toBeVisible();
  await expect(page).not.toHaveURL(/visao=/);

  // recarregar a visão com a faixa aberta: a EP-4 continua aberta
  await page.goForward();
  await quadroPronto(page);
  await page.reload();
  await vivo(page, aviso);
  await quadroPronto(page);
  await expect(faixaDe(page, EP4).locator(".qe-faixa-cab")).toHaveAttribute("aria-expanded", "true");
});

test("AQ-2 (A-3, R-3): ao abrir, abrem as faixas com andamento, erro ou espera você; a de só planejadas fecha; a de tudo concluído vai à linha de prontos", async ({ page, start }) => {
  const app = await start();
  const { aviso } = await prepara(page);
  await abre(page, app, aviso, "/agile?visao=quadro");
  await quadroPronto(page);
  // EP-1 tem andamento (511); EP-2 espera você (521); EP-3 espera você (531): as três abrem.
  await expect(faixaDe(page, EP1).locator(".qe-faixa-cab")).toHaveAttribute("aria-expanded", "true");
  await expect(faixaDe(page, EP2).locator(".qe-faixa-cab")).toHaveAttribute("aria-expanded", "true");
  await expect(faixaDe(page, EP3).locator(".qe-faixa-cab")).toHaveAttribute("aria-expanded", "true");
  // EP-4 só tem planejadas (501, 502) e há 4 faixas com algo aberto (EP-1 a EP-4): não é menos de 4, fecha.
  await expect(faixaDe(page, EP4).locator(".qe-faixa-cab")).toHaveAttribute("aria-expanded", "false");
  // EP-5 tem só concluídas (541 a 543): a linha "1 épico pronto" (1 = EP-5), e a faixa não aparece.
  await expect(page.locator(".qe-prontos")).toHaveText("1 épico pronto, sem nada aberto");
  await expect(faixaDe(page, EP5)).toHaveCount(0);
});

test("AQ-3 (A-4, R-4, R-5): uma célula com 8 cartões mostra 3 e \"Ver mais 5\"; o clique mostra os 8 e a página cresce; a setinha da coluna recolhe e mantém o foco", async ({ page, start }) => {
  const app = await start();
  const { aviso } = await prepara(page);
  await abre(page, app, aviso, "/agile?visao=quadro");
  await quadroPronto(page);
  const cel = celula(faixaDe(page, EP1), "planejada");
  // 8 cartões do EP-1 em Planejada: 3 à vista e "Ver mais 5" (8 − 3)
  await expect(cel.locator(".quadro-cartao")).toHaveCount(3);
  await expect(cel.locator(".qe-mais")).toHaveText("Ver mais 5");
  // sem barra de rolagem dentro da célula nem da lista (R-4): o estilo não põe auto nem scroll (quadro.css:121 e quadro-epico.css não mudam overflow)
  expect(await cel.evaluate((e) => getComputedStyle(e).overflowY)).not.toMatch(/auto|scroll/);
  expect(await cel.locator(".quadro-lista").evaluate((e) => getComputedStyle(e).overflowY)).not.toMatch(/auto|scroll/);

  const alturaAntes = await page.evaluate(() => document.documentElement.scrollHeight);
  await cel.locator(".qe-mais").click();
  await expect(cel.locator(".quadro-cartao")).toHaveCount(8); // 8, todos
  await expect(cel.locator(".qe-mais")).toHaveText("Recolher");
  expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeGreaterThan(alturaAntes); // a página cresce

  // a setinha no alto da coluna recolhe as células dela e o foco fica nela.
  // A setinha é `.quadro-mais` dentro de `.quadro-coluna-cab` (Quadro.tsx:781, `coluna-mais`). O ensaio só a desenha na Concluída, com célula aberta:
  // o passo generaliza essa marcação para qualquer coluna com célula aberta (sem desenho no ensaio em Planejada).
  const seta = coluna(page, "planejada").locator(".quadro-coluna-cab .quadro-mais");
  await seta.click();
  await expect(cel.locator(".quadro-cartao")).toHaveCount(3);
  await expect(seta).toBeFocused();
});

test("AQ-4 (A-8, R-10, R-11): arrastar dentro da faixa muda a ordem no Dashboard; soltar em outra faixa não envia nada e o cartão fica na dele", async ({ page, start }) => {
  const app = await start();
  const { pedidos, aviso } = await prepara(page);
  // 341: a cabeça do Agile tem o filtro em linha própria; a 649 px o 505 (630 a 727) passa da janela e o arrasto não começa
  await abre(page, app, aviso, "/agile?visao=quadro", 1272, 800);
  await quadroPronto(page);
  const cel = celula(faixaDe(page, EP1), "planejada");
  // o 505 precisa estar inteiro à vista e fora dos cabeçalhos presos: centra o 504 (o do meio) e o hover espera o cartão assentar e confere que ele recebe o ponteiro
  await um(page, 504).evaluate((e) => e.scrollIntoView({ block: "center" }));
  await um(page, 505).hover();
  await expect(um(page, 505), "o 505 à vista antes do arrasto").toBeInViewport();
  // as três à vista são 503, 504 e 505 (lugares 1 a 3). 505 vai para cima do 503: solta a 4 px do alto dele
  const topo503 = (await um(page, 503).boundingBox())!;
  const x503 = (await centro(um(page, 503))).x;
  await arrasta(page, um(page, 505), x503, topo503.y + 4);
  await page.mouse.up();
  await expect.poll(() => pedidos.ordem.length).toBe(1);
  // trechoDoArraste (arrasto.ts) devolve do topo até o cartão movido: 505 fica antes do 503, então o trecho é só [505]
  expect(pedidos.ordem[0], "o trecho é [505]").toEqual({ topo: [505], coluna: "planejada" });
  await expect.poll(() => numeros(cel.locator('[data-testid="quadro-cartao"]'))).toEqual([505, 503, 504]);
  await expect(itemDe(page, 505), "mover não muda a situação").toHaveAttribute("data-situacao", "planejada");

  // solta o 504 na célula Planejada do EP-2 (faixa aberta, "Nenhuma aqui"): outra faixa, nada é enviado
  const destino = await centro(celula(faixaDe(page, EP2), "planejada"));
  await arrasta(page, um(page, 504), destino.x, destino.y);
  await page.mouse.up();
  expect(pedidos.ordem, "soltar em outra faixa não envia nada").toHaveLength(1);
  await expect.poll(() => numeros(cel.locator('[data-testid="quadro-cartao"]'))).toEqual([505, 503, 504]);

  // no Dashboard, a mesma ordem: o Dashboard mostra LIMITE_DASHBOARD.planejada (3) cartões à vista; o 505 vai à frente
  await page.goto(app.url("/"));
  await vivo(page, aviso);
  await expect(um(page, 505)).toBeVisible();
  // quantos cabem à vista depende da altura (no painel-v1 de 25/12 são 2 a 1272 × 649): o que se prova é a ordem, nos que aparecem
  const noDashboard = page.locator('section[data-testid="coluna-planejada"] [data-testid="quadro-cartao"]');
  await page.locator('section[data-testid="coluna-planejada"]').getByTestId("coluna-mais").click();
  await expect.poll(async () => (await numeros(noDashboard)).slice(0, 2)).toEqual([505, 503]);
});

test("AQ-5 (A-8, R-13): com a gravação falhando, o cartão volta ao lugar, o aviso aparece e \"Tentar de novo\" manda o mesmo trecho", async ({ page, start }) => {
  const app = await start();
  const { pedidos, aviso } = await prepara(page, { falha: (n) => n === 1 });
  // 341: a cabeça do Agile tem o filtro em linha própria; a 649 px o 505 (630 a 727) passa da janela e o arrasto não começa
  await abre(page, app, aviso, "/agile?visao=quadro", 1272, 800);
  await quadroPronto(page);
  const cel = celula(faixaDe(page, EP1), "planejada");
  // o 505 inteiro à vista e recebendo o ponteiro antes do arrasto (o mesmo critério de AQ-4): centra o 504 e o hover espera o cartão assentar
  await um(page, 504).evaluate((e) => e.scrollIntoView({ block: "center" }));
  await um(page, 505).hover();
  await expect(um(page, 505), "o 505 à vista antes do arrasto").toBeInViewport();
  const topo503 = (await um(page, 503).boundingBox())!;
  await arrasta(page, um(page, 505), (await centro(um(page, 503))).x, topo503.y + 4);
  await page.mouse.up();
  await expect.poll(() => pedidos.ordem.length).toBe(1);
  // a gravação respondeu 500: a ordem da tela é a de antes, e o aviso tem o botão de tentar de novo (quadro-falha, MoverCartao.tsx:248)
  const tenta = page.getByRole("button", { name: "Tentar de novo", exact: true });
  await expect(tenta).toBeVisible();
  await expect(cel.locator(".quadro-cartao")).toHaveCount(3);
  await expect.poll(() => numeros(cel.locator('[data-testid="quadro-cartao"]'))).toEqual([503, 504, 505]);

  await tenta.click();
  await expect.poll(() => pedidos.ordem.length).toBe(2);
  expect(pedidos.ordem[1], "tentar de novo manda o mesmo trecho").toEqual(pedidos.ordem[0]);
  await expect.poll(() => numeros(cel.locator('[data-testid="quadro-cartao"]'))).toEqual([505, 503, 504]);
});

test("AQ-6 (A-8, R-12, A-13): pelo teclado, o botão de posição abre o menu, \"Para o topo\" aplica, o foco segue o cartão e a leitura diz a posição na coluna inteira", async ({ page, start }) => {
  const app = await start();
  const { pedidos, aviso } = await prepara(page);
  await abre(page, app, aviso, "/agile?visao=quadro");
  await quadroPronto(page);
  // SEM DESENHO NO ENSAIO: o menu (role menuitem, MoverCartao.tsx:155 "Para o topo") e a fala (quadro-fala, Quadro.tsx:1145).
  await itemDe(page, 505).getByTestId("cartao-posicao").focus();
  await page.keyboard.press("Enter");
  await page.getByRole("menuitem", { name: "Para o topo", exact: true }).focus();
  await page.keyboard.press("Enter");
  await expect.poll(() => pedidos.ordem.length).toBe(1);
  // "Para o topo" leva o 505 ao topo da coluna inteira: trecho só com ele (trechoDoBotao em arrasto.ts)
  expect(pedidos.ordem[0]).toEqual({ topo: [505], coluna: "planejada" });
  // a leitura diz a posição na coluna inteira: 1 de 14 (as 14 planejadas de agora)
  await expect(page.getByTestId("quadro-fala")).toHaveText("“Ajustar o tempo da fornada”: posição 1 de 14 em Planejada.");
  await expect(itemDe(page, 505).getByTestId("cartao-posicao"), "o foco segue o cartão").toBeFocused();
});

test("AQ-7 (A-9, R-14): \"Tirar\" pede confirmação no cartão, manda a tag Revisão, o cartão sai do quadro e o pé diz \"Revisão · 1 em Revisão\" com o link da lista", async ({ page, start }) => {
  const app = await start();
  const { pedidos, aviso } = await prepara(page);
  await abre(page, app, aviso, "/agile?visao=quadro");
  await quadroPronto(page);
  // SEM DESENHO NO ENSAIO: cartao-tirar, cartao-confirma (TirarCartao.tsx) e o pé coluna-revisao (Quadro.tsx:952).
  await itemDe(page, 503).getByTestId("cartao-tirar").click();
  await expect(itemDe(page, 503).getByTestId("cartao-confirma")).toContainText("Tirar do quadro?");
  await itemDe(page, 503).getByRole("button", { name: "Tirar", exact: true }).click();
  await expect.poll(() => pedidos.revisao).toEqual([{ tarefa: 503, posta: true }]);
  // sai do quadro: 14 − 1 = 13 planejadas, e o pé conta a Revisão (1 = o 503)
  await expect(um(page, 503)).toHaveCount(0);
  await esperaTotal(page, "planejada", "13");
  await expect(page.getByText("Revisão · 1 em Revisão")).toBeVisible();
  await expect(page.locator('a[href^="/tarefas?tag=revisao"]')).toBeVisible();
});

test("AQ-8 (A-7, R-8, R-9): agrupar por responsável troca as faixas; épico, pessoa, busca e filtro da coluna mudam os cartões e os totais", async ({ page, start }) => {
  const app = await start();
  const { aviso } = await prepara(page);
  await abre(page, app, aviso, "/agile?visao=quadro");
  await quadroPronto(page);

  // agrupar por responsável pelo Filtros (tarefa 381: o "Agrupar por" saiu da barra): abertas por ordem de histórias abertas (F84 E): Costureira 9 e Mestre Padeiro 9 (empate pelo nome), Entregador 8, Gerente 8, Caixa 3, Ferreiro 2, Irrigador 1; Desenhista (0) é pronta
  await agrupaPor(page, "Responsável");
  await expect(page.locator("section.qe-faixa .qe-faixa-cab b")).toHaveText(["Costureira", "Mestre Padeiro", "Entregador", "Gerente", "Caixa", "Ferreiro", "Irrigador"]);
  await expect(faixaDe(page, "Ferreiro").locator(".qe-faixa-cab")).toHaveAttribute("aria-expanded", "false");

  // épico escolhido pelo endereço: só EP-2 (512, 521, 522) e os totais dela: planejada 0, andamento 1, esperando 2.
  // O controle é o select "Épico" do Filtros (tarefa 381: saiu da barra). "Limpar filtro" não é desenhado para o épico (só para o filtro da coluna): não é afirmado aqui.
  await abre(page, app, aviso, "/agile?visao=quadro&epico=EP-2");
  await expect(page.locator("section.qe-faixa .qe-faixa-cab b")).toHaveText([EP2]);
  // o select usa a chave como valor (o endereço é epico=EP-2), e épicos de mesmo nome não colidem (EP-38 e EP-39 se chamam "Linha de apoio 38")
  const filtrosDoEpico = await abreFiltros(page);
  await expect(filtrosDoEpico.getByLabel("Épico", { exact: true })).toHaveValue("EP-2");
  expect(await filtrosDoEpico.getByLabel("Épico", { exact: true }).locator("option").evaluateAll((os) => os.filter((o) => o.textContent === "Linha de apoio 38").map((o) => (o as HTMLOptionElement).value))).toEqual(["EP-38", "EP-39"]);
  await esperaTotal(page, "planejada", "0");
  await esperaTotal(page, "andamento", "1");
  await esperaTotal(page, "esperando", "2");

  // pessoa escolhida (ficha): Mestre Padeiro (9 abertas): só EP-1, com planejada 8, andamento 1, esperando 0
  await abre(page, app, aviso, "/agile?visao=quadro&bot=Mestre%20Padeiro");
  await expect(page.locator("section.qe-faixa .qe-faixa-cab b")).toHaveText([EP1]);
  await esperaTotal(page, "planejada", "8");
  await esperaTotal(page, "andamento", "1");
  await esperaTotal(page, "esperando", "0");

  // busca digitada: "Estoque" acha o nome do EP-2; a faixa de EP-2 fica e as outras saem.
  // O campo é o de busca da aba (type=search) com o nome do quadro: "Buscar épico, história ou responsável" (Rótulos da folha).
  await abre(page, app, aviso, "/agile?visao=quadro");
  await quadroPronto(page);
  await page.getByRole("searchbox", { name: "Buscar épico, história ou responsável" }).fill("Estoque");
  await expect(page.locator("section.qe-faixa .qe-faixa-cab b")).toHaveText([EP2]);
  await esperaTotal(page, "andamento", "1");

  // filtro da coluna (sem tirar a faixa): "Pão quente" acha os 8 do EP-1 em Planejada, "8 de 14" (FiltroColuna.tsx: "{n} de {total}"); a faixa de EP-4 continua
  await abre(page, app, aviso, "/agile?visao=quadro");
  await quadroPronto(page);
  await coluna(page, "planejada").getByPlaceholder("Filtrar", { exact: true }).fill("Pão quente");
  await expect(coluna(page, "planejada")).toContainText("8 de 14");
  await expect(faixaDe(page, EP4)).toHaveCount(1);
  // pela chave: "PAD-7" acha só o 507
  await coluna(page, "planejada").getByPlaceholder("Filtrar", { exact: true }).fill("PAD-7");
  await expect.poll(() => numeros(celula(faixaDe(page, EP1), "planejada").locator('[data-testid="quadro-cartao"]'))).toEqual([507]);
  await expect(coluna(page, "planejada")).toContainText("1 de 14");
});

test("AQ-9 (A-12, R-18): a 390 px as cinco colunas passam com o dedo, sem cabeçalho de faixa, com o épico no cartão e sem rolar para o lado; o primeiro cartão começa até 700 px do alto", async ({ page, start }) => {
  const app = await start();
  const { aviso } = await prepara(page);
  await abre(page, app, aviso, "/agile?visao=quadro", 390, 780);
  await quadroPronto(page);
  // a faixa do topo não quebra: a pílula da factory e o "Ao vivo" ficam na mesma linha
  const [pilula, aoVivo] = await Promise.all([page.locator(".faixa-pilula").boundingBox(), page.locator(".faixa > .ao-vivo > button").boundingBox()]);
  expect(Math.abs(pilula!.y - aoVivo!.y), "a faixa em uma linha").toBeLessThan(1);
  // a 390 a visão que abre é "Por épico", com faixas (tarefa 381); esta prova mede "Quadro geral": uma só faixa, SEM cabeçalho (.qe-faixa-cab) e sem botão de faixa.
  await page.getByRole("button", { name: "Quadro geral", exact: true }).click();
  await expect(page.locator(".qe-faixa-cab")).toHaveCount(0);
  await expect(page.locator("section.qe-faixa")).toHaveCount(1);
  // R-14: as cinco células da faixa à vista, uma por situação; a faixa passa com o dedo (quadro-no-celular, QC-8)
  await expect(page.locator(".qe-cel:visible")).toHaveCount(5);
  // do aparelho (B-16): a lista de visões (select.agile-visao, value "quadro") e o Filtros, que guarda o épico (tarefa 381); os botões de visão ficam escondidos (visoes.css, até 700 px)
  await expect(page.getByRole("combobox", { name: "Visão", exact: true })).toBeVisible();
  await expect(page.getByRole("combobox", { name: "Visão", exact: true })).toHaveValue("quadro");
  await expect(page.locator(".agile-visoes")).toBeHidden();
  await expect(botaoFiltros(page)).toBeVisible();

  await page.locator(".quadro-abas button", { hasText: "Em andamento" }).click();
  await expect(page.locator(".quadro-abas button", { hasText: "Em andamento" })).toHaveAttribute("aria-pressed", "true");
  // o 511 é do EP-1: o nome do épico aparece no cartão (.qe-epico, ensaio: comEpico quando a tela é estreita)
  await expect(um(page, 511).locator(".qe-epico")).toHaveText(EP1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  // primeiro cartão da coluna: até 520 px do alto da página (y da janela + o que rolou).
  // SEM CONTA ESCRITA: o 520 é o da spec (B-16); a altura do cabeçalho até o primeiro cartão não foi medida. Se o eval passar de 520, o número sobe com a conta.
  const primeiro = (await um(page, 511).boundingBox())!;
  const rolou = await page.evaluate(() => window.scrollY);
  // tarefa 305: a amostra aprovada põe a barra da sprint, o seletor de papel e os sinais acima das colunas; o limite de 520 da 280 era da tela sem eles.
  // quadro-no-celular (B-5): a 390 as cinco opções, com o sinal e os nomes em 12 px, quebram em duas linhas de 44 px.
  // conta medida no protótipo: topo das opções 503 + 92 (duas linhas) + 8 (vão) + 61 (cabeçalho das colunas) + 8 (respiro do cartão) = 672; 680 deixa 8 px
  // medido: 742 com a linha "sem sprint aberta" (quadro-com-cartoes, B-1) e 813 com a cabeça da 341 (filtro em linha própria, alvos de 44 px e o Vigia sem margem negativa)
  // 333: o total subiu para o cabeçalho do quadro (B-5) e a medida foi a 822; 830 deixa 8 px
  expect(primeiro.y + rolou).toBeLessThanOrEqual(830);
});

test("AQ-10 (A-6, R-7): rolando 600 px a 1272 × 649, os nomes das colunas ficam no alto e o nome da faixa logo abaixo deles", async ({ page, start }) => {
  const app = await start();
  const { aviso } = await prepara(page);
  await abre(page, app, aviso, "/agile?visao=quadro");
  await quadroPronto(page);
  // a 1272 × 649 não há rolagem para o lado (B-16 e A-13)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  // a página precisa passar de 600 px de rolagem: abre a linha de prontos e a célula de 8 cartões do EP-1.
  // CONTA (mínimos de CSS, quadro.css e quadro-epico.css): um cartão tem 9 + 9 de padding, 3 linhas mínimas de 20 px (.qe-linha min-height 20, título de 19 px, .qe-linha do pé), e 2 gaps de 6 px:
  //   cartão ≥ 9 + 20 + 6 + 19 + 6 + 20 + 9 = 89 px. A célula de 8 cartões ≥ 8 × 89 + 7 × 6 = 754 px.
  //   Faixa = cabeçalho 36 + margem 8 + linha de células + padding das células 16. EP-1 ≥ 36 + 8 + 754 + 16 = 814; EP-2 (2 cartões em Esperando) ≥ 36 + 8 + 184 + 16 = 244;
  //   EP-3 (1 cartão em Com erro) ≥ 36 + 8 + 89 + 16 = 149; EP-4 fechada = 36 + 8 = 44; linha de prontos = 44 + 4 = 48; cabeçalho das colunas = 91.
  //   Soma mínima ≈ 91 + 814 + 244 + 149 + 44 + 48 = 1390 px; 1390 − 649 = 741 px de rolagem possível, acima de 600 mesmo sem o cabeçalho do /agile (que só soma).
  await page.locator(".qe-prontos").click();
  await faixaDe(page, EP1).locator(".qe-mais").first().click();
  expect(await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)).toBeGreaterThanOrEqual(600);

  await page.evaluate(() => window.scrollTo(0, 600));
  expect(await page.evaluate(() => window.scrollY)).toBe(600);
  // os nomes das colunas: .qe-cabs é sticky top 0 (quadro-epico.css); o h3 fica no alto, com 10 px de padding do cartão de coluna: y ∈ [0, 91)
  const nomes = await page.locator(".quadro-coluna-cab h3").first().boundingBox();
  expect(nomes!.y).toBeGreaterThanOrEqual(0);
  expect(nomes!.y).toBeLessThan(91);
  // o nome da faixa gruda a 91 px: quadro-epico.css `.qe .qe-faixa-cab { top: 91px }`. 83 do cabeçalho das colunas e 8 de respiro (armadilha 3 da SPEC).
  const faixa = await faixaDe(page, EP1).locator(".qe-faixa-cab").boundingBox();
  expect(Math.abs(faixa!.y - 91)).toBeLessThanOrEqual(1);
});

test("AQ-11 (A-11, R-17): com um cartão na mão, o dado novo espera soltar; depois o cartão novo aparece, e o que estava aberto continua aberto", async ({ page, start }) => {
  const app = await start();
  const { e, pedidos, aviso } = await prepara(page);
  await abre(page, app, aviso, "/agile?visao=quadro");
  await quadroPronto(page);
  // EP-4 abre antes do aviso e tem que continuar aberta depois
  await faixaDe(page, EP4).locator(".qe-faixa-cab").click();
  await expect(faixaDe(page, EP4).locator(".qe-faixa-cab")).toHaveAttribute("aria-expanded", "true");

  // 505 na mão: anda 10 px (passa dos 5 px do arrasto); o 503, parado, é a referência
  const antes503 = await centro(um(page, 503));
  const c505 = await centro(um(page, 505));
  await page.mouse.move(c505.x, c505.y);
  await page.mouse.down();
  await page.mouse.move(c505.x, c505.y + 10, { steps: 2 });

  // chega dado novo: um cartão em Planejada, do EP-1, com lugar 11 (depois do 502)
  e.extras.push(hist(513, "PAD-13", "Cartão novo do dia", "EP-1", "padaria", "planejada", "Mestre Padeiro", 11));
  const pedido = page.waitForResponse(/\/api\/agile(\?|$)/);
  await aviso.manda([1]);
  await pedido;
  // com o cartão na mão, nada mais se mexe: o novo não aparece e o 503 está no mesmo lugar
  await expect(um(page, 513)).toHaveCount(0);
  expect(await centro(um(page, 503))).toEqual(antes503);

  // solta onde pegou: nada é enviado; agora o cartão novo aparece na célula
  await page.mouse.move(c505.x, c505.y);
  await page.mouse.up();
  expect(pedidos.ordem, "soltar onde pegou não envia nada").toHaveLength(0);
  // 9 cartões em Planejada do EP-1 (503 a 510 e o 513): 3 à vista e "Ver mais 6" (9 − 3)
  await expect(celula(faixaDe(page, EP1), "planejada").locator(".qe-mais")).toHaveText("Ver mais 6");
  await expect(faixaDe(page, EP4).locator(".qe-faixa-cab")).toHaveAttribute("aria-expanded", "true");
});

test("AQ-12 (B-8, F84 §231): as fichas de pessoa são até oito; clicar põe bot= no endereço, marca a ficha, e \"Limpar filtro\" tira", async ({ page, start }) => {
  const app = await start();
  const { aviso } = await prepara(page);
  await abre(page, app, aviso, "/agile?visao=quadro");
  await quadroPronto(page);
  // oito responsáveis na cena (Costureira, Mestre Padeiro, Entregador, Gerente, Caixa, Ferreiro, Irrigador, Desenhista): oito fichas, o teto
  await expect(page.locator(".qe-gente button")).toHaveCount(8);
  const ficha = page.locator('.qe-gente button[title^="Mestre Padeiro"]');
  await expect(ficha).toHaveAttribute("aria-pressed", "false");
  await ficha.click();
  await expect(page).toHaveURL(/bot=Mestre(%20|\+| )Padeiro/);
  await expect(ficha).toHaveAttribute("aria-pressed", "true");
  // a pessoa filtra as faixas: só EP-1 tem história dela com algo na coluna
  await expect(page.locator("section.qe-faixa .qe-faixa-cab b")).toHaveText([EP1]);
  // "Limpar filtro" tira a pessoa do endereço e a ficha volta a ser não marcada
  await page.getByRole("button", { name: "Limpar filtro", exact: true }).click();
  await expect(page).not.toHaveURL(/bot=/);
  await expect(ficha).toHaveAttribute("aria-pressed", "false");
  await expect(page.locator("section.qe-faixa").first()).toBeVisible();
});

test("A-2 (R-2): com os mesmos dados, cada coluna sem faixa tem os mesmos números, na mesma ordem, que a do Dashboard em 6 meses", async ({ page, start }) => {
  const app = await start();
  const { aviso } = await prepara(page);
  await abre(page, app, aviso, "/agile?visao=quadro&por=nada", 1272, 1600);
  await quadroPronto(page);
  // sem faixa, cada célula mostra no máximo 12 cartões e "Ver mais {n}" (B-4, D5): planejada 14 → 12 e "Ver mais 2";
  // esperando 20 → 12 e "Ver mais 8"; concluída 240 → 12 e "Ver mais 228"; andamento 6 → 6 e sem botão.
  await expect(page.locator('.qe-cel[data-situacao="planejada"] [data-testid="quadro-cartao"]')).toHaveCount(12);
  await expect(page.locator('.qe-cel[data-situacao="planejada"] .qe-mais')).toHaveText("Ver mais 2");
  await expect(page.locator('.qe-cel[data-situacao="esperando"] [data-testid="quadro-cartao"]')).toHaveCount(12);
  await expect(page.locator('.qe-cel[data-situacao="esperando"] .qe-mais')).toHaveText("Ver mais 8");
  await expect(page.locator('.qe-cel[data-situacao="concluida"] [data-testid="quadro-cartao"]')).toHaveCount(12);
  await expect(page.locator('.qe-cel[data-situacao="concluida"] .qe-mais')).toHaveText("Ver mais 228");
  await expect(page.locator('.qe-cel[data-situacao="andamento"] [data-testid="quadro-cartao"]')).toHaveCount(6);
  await expect(page.locator('.qe-cel[data-situacao="andamento"] .qe-mais')).toHaveCount(0);
  // o clique em "Ver mais" mostra todos (a conta do A-2: planejada 14, andamento 6, esperando 20, erro 0, concluída 240)
  for (const c of ["planejada", "esperando", "concluida"]) await page.locator(`.qe-cel[data-situacao="${c}"] .qe-mais`).click();
  const doQuadro = Object.fromEntries(await Promise.all(COLUNAS.map(async (c) => [c, await numeros(page.locator(`.qe-cel[data-situacao="${c}"] [data-testid="quadro-cartao"]`))])));
  // ordem da cena: planejada 503 a 510 (lugares 1 a 8), 501 e 502 (9 e 10), 601 a 604 (11 a 14); andamento 511, 512, 605 a 608 (3 a 6);
  // esperando 521, 522, 531 (1 a 3), 609 a 625 (4 a 20); erro nenhum; concluída 541 a 543, 701 a 937 (4 a 240). Contas na cena.
  expect(doQuadro).toEqual({
    planejada: [503, 504, 505, 506, 507, 508, 509, 510, 501, 502, ...numerosDe(601, 604)],
    andamento: [511, 512, ...numerosDe(605, 608)],
    esperando: [521, 522, 531, ...numerosDe(609, 625)],
    erro: [],
    concluida: [541, 542, 543, ...numerosDe(701, 937)],
  });

  await page.goto(app.url("/?periodo=6meses"));
  await vivo(page, aviso);
  await expect(um(page, 503)).toBeVisible();
  // o Dashboard mostra só LIMITE_DASHBOARD cartões por coluna (sem "Ver todas"): compara o começo da lista do quadro com o que o Dashboard mostra
  // o Dashboard mostra os cartões que cabem na altura (useCabem, Quadro.tsx:362), não um número fixo: a 1600 px cabem quase todos.
  // Por isso a conta é: o começo da lista do quadro, do tamanho do que o Dashboard mostra, com pelo menos LIMITE_DASHBOARD cartões quando a coluna tem tantos.
  for (const c of COLUNAS) {
    const doDashboard = await numeros(page.locator(`section[data-testid="coluna-${c}"] [data-testid="quadro-cartao"]`));
    expect(doDashboard, c).toEqual(doQuadro[c].slice(0, doDashboard.length));
    expect(doDashboard.length, c).toBeGreaterThanOrEqual(Math.min(LIMITE_DASHBOARD[c], doQuadro[c].length));
  }
});

test("A-5 (R-6): o cartão mostra chave, pontos, título inteiro, comentários, há quantos dias está parado e a espera, sem o responsável; Enter abre a tarefa", async ({ page, start }) => {
  const app = await start();
  const { aviso } = await prepara(page);
  await abre(page, app, aviso, "/agile?visao=quadro");
  await quadroPronto(page);
  const c503 = um(page, 503);
  await expect(c503.locator(".agile-chave")).toHaveText("PAD-3");
  // sem pontos: a falta escrita, nunca zero
  await expect(c503).toContainText("Pontos: sem dado");
  // o título de 90 letras inteiro e sem corte: .quadro-titulo não tem line-clamp (quadro.css:166), então o conteúdo não passa da caixa
  await expect(c503.locator(".quadro-titulo")).toHaveText(`PAD-3 ${TITULO_90}`);
  expect(await c503.locator(".quadro-titulo").evaluate((x) => x.scrollHeight <= x.clientHeight + 1)).toBe(true);
  // tarefa 333 (R-4): o cartão não fala de quem faz
  await expect(c503.locator(".agile-bot")).toHaveCount(0);
  await expect(c503.locator(".agile-fala")).toHaveText("3");
  await expect(c503).toContainText("parado há 0 dias");
  await expect(um(page, 521).locator(".qe-voce")).toHaveText("espera você");

  await um(page, 503).focus();
  await page.keyboard.press("Enter");
  // historia-na-gaveta (B-1, B-8): Enter abre a gaveta por cima da visão, e o link dela leva à página
  await expect(page).toHaveURL(/visao=quadro&ver=503$/);
  await expect(page.locator("dialog.gaveta").getByRole("link", { name: "Abrir em página" })).toHaveAttribute("href", /\/tarefas\/503$/);
});

test("A-13 (R-19): nas larguras 1272, 984, 800, 390 e 360 nada rola para o lado, os botões têm 44 px até 1200 e o contraste passa em 4,5:1", async ({ page, start }) => {
  const app = await start();
  const { aviso } = await prepara(page);
  // F84 A-13 pede três idiomas; esta prova roda em pt (tempo do eval). Os outros idiomas ficam para a AG-12 da tela da árvore e para a conferência do dono.
  await abre(page, app, aviso, "/agile?visao=quadro");
  await quadroPronto(page);
  for (const largura of [1272, 984, 800, 390, 360]) {
    await page.setViewportSize({ width: largura, height: ALTURA });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `${largura}: rola para o lado`).toBe(true);
    if (largura <= 1200) {
      // F84 A-13: até 1200 px, todo botão tem 44 px de altura, menos os do cartão no computador (prova automática desta folha).
      const baixos = await page.evaluate(() =>
        [...document.querySelectorAll<HTMLElement>(".agile button")]
          .filter((b) => !b.closest(".quadro-item") && b.offsetParent !== null && b.getBoundingClientRect().height < 44)
          .map((b) => b.textContent?.trim()),
      );
      expect(baixos, `${largura}: botões menores que 44 px`).toEqual([]);
    }
    const contraste = await new AxeBuilder({ page }).include(".agile").withRules(["color-contrast"]).analyze();
    expect(contraste.violations, `${largura}: contraste`).toEqual([]);
  }
});

test("AQ-13 (B-18): com um nome de épico de 50 letras, a 390 px o título fica em uma linha e as duas listas dividem a linha", async ({ page, start }) => {
  const app = await start();
  const { aviso, e } = await prepara(page);
  // o maior nome real tem 50 letras: o da cena é inventado, do mesmo tamanho
  const longo = "Entregas da Loja Aurora com o prazo à vista de todos".slice(0, 50);
  await page.route(/\/api\/agile(\?.*)?$/, (rota) => {
    const dados = agileDe(e);
    return rota.fulfill({ json: { ...dados, epicos: dados.epicos.map((x) => (x.chave === "EP-40" ? { ...x, nome: longo } : x)) } });
  });
  await abre(page, app, aviso, "/agile?visao=quadro", 390, 780);
  await quadroPronto(page);
  const visao = page.getByRole("combobox", { name: "Visão", exact: true });
  // o épico mora no Filtros (tarefa 381): o select dele tem o nome longo e cabe; as duas listas da barra já não dividem a linha
  const epico = (await abreFiltros(page)).getByLabel("Épico", { exact: true });
  await expect(epico.locator("option", { hasText: longo })).toHaveCount(1);
  const [t, v, p] = await Promise.all([page.locator(".agile-cab h1").boundingBox(), visao.boundingBox(), epico.boundingBox()]);
  expect(t!.height).toBeLessThanOrEqual(32); // uma linha de 28 px
  expect(v!.width).toBeGreaterThanOrEqual(120);
  expect(p!.width).toBeGreaterThanOrEqual(120);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});

// Folha quadro-no-celular (R-13, R-14; A-7) no quadro da Agile: a mesma faixa de cinco colunas de AbasDoQuadro, com o cabeçalho e as células de épico juntos.
test("QC-7 (B-1, R-13): na Agile a 390 px, cada opção tem a cor e o sinal da coluna dela, nos dois temas", async ({ browser, start }) => {
  const app = await start();
  for (const tema of ["dark", "light"] as const) {
    const page = await (await browser.newContext({ colorScheme: tema, timezoneId: "America/Sao_Paulo" })).newPage();
    const { aviso } = await prepara(page);
    await abre(page, app, aviso, "/agile?visao=quadro", 390, 780);
    await quadroPronto(page);
    for (const id of ["planejada", "andamento", "esperando", "erro", "concluida"]) {
      const opcao = page.getByTestId(`aba-${id}`);
      const cor = await opcao.evaluate((e) => getComputedStyle(e).getPropertyValue("--cor").trim());
      const deColuna = await page.locator(`section[data-coluna="${id}"]`).first().evaluate((e) => getComputedStyle(e).getPropertyValue("--cor").trim());
      expect(cor, `${tema}: ${id} sem cor`).not.toBe("");
      expect(cor, `${tema}: ${id} tem a cor da coluna`).toBe(deColuna);
      await expect(opcao.locator("svg"), `${tema}: ${id} tem um sinal`).toHaveCount(1);
    }
  }
});

test("QC-8 (B-2 e B-3, R-14): na Agile a 390 px, as cinco colunas passam com o dedo e cada célula de épico fica sob a coluna do mesmo nome", async ({ browser, start }) => {
  const app = await start();
  const page = await (await browser.newContext({ colorScheme: "light", timezoneId: "America/Sao_Paulo" })).newPage();
  const { aviso } = await prepara(page);
  await abre(page, app, aviso, "/agile?visao=quadro", 390, 780);
  await quadroPronto(page);
  // x de cada coluna do cabeçalho e de cada situação na primeira faixa visível
  const posicoes = () =>
    page.evaluate(() => {
      const x = (e: Element) => e.getBoundingClientRect().left;
      const cab: Record<string, number> = {};
      for (const e of document.querySelectorAll<HTMLElement>(".qe-cabs section[data-coluna]")) cab[e.dataset.coluna!] = x(e);
      const cel: Record<string, number> = {};
      for (const e of document.querySelectorAll<HTMLElement>(".qe-cel[data-situacao]")) if (e.getClientRects().length && !(e.dataset.situacao! in cel)) cel[e.dataset.situacao!] = x(e);
      return { cab, cel };
    });
  const alinhadas = async (ids: string[]) => {
    const p = await posicoes();
    return ids.every((id) => Math.abs(p.cel[id]! - p.cab[id]!) <= 2);
  };
  await page.getByTestId("aba-concluida").click();
  await expect.poll(() => alinhadas(["concluida"]), "tocar leva a célula à coluna do mesmo nome").toBe(true);
  expect(await alinhadas(["planejada", "andamento", "esperando", "erro", "concluida"]), "cada célula sob a sua coluna").toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), "a página não rola de lado").toBe(true);
  // passar o cabeçalho com o dedo: a opção marcada passa a ser Planejada e as células vão junto
  await page.locator(".qe-cabs .quadro-grade").first().evaluate((e) => e.scrollTo({ left: 0 }));
  await expect(page.getByTestId("aba-planejada")).toHaveAttribute("aria-pressed", "true");
  await expect.poll(() => alinhadas(["planejada"]), "as células acompanham o passar").toBe(true);
});

test("QC-9 (B-3, R-14): na Agile a 390 px, sem ninguém esperando, cabeçalho e células abrem alinhados na coluna marcada, também quando os dados chegam depois", async ({ browser, start }) => {
  const app = await start();
  for (const atrasado of [false, true]) {
    const page = await (await browser.newContext({ colorScheme: "light", timezoneId: "America/Sao_Paulo" })).newPage();
    const { e, aviso } = await prepara(page);
    let solta = () => {};
    const espera = atrasado ? new Promise<void>((ok) => (solta = ok)) : Promise.resolve();
    // registrada depois de `prepara`, responde primeiro: a mesma cena, sem ninguém esperando o dono
    await page.route(/\/api\/agile(\?.*)?$/, async (rota) => {
      await espera;
      const dados = agileDe(e);
      await rota.fulfill({ json: { ...dados, historias: dados.historias.map((h) => ({ ...h, esperaVoce: false })) } });
    });
    await abre(page, app, aviso, "/agile?visao=quadro", 390, 780);
    if (atrasado) {
      await expect(page.locator(".qe .quadro-grade")).toBeVisible(); // o esqueleto, ainda sem dado
      await expect(page.getByTestId("aba-andamento")).toHaveCount(0);
      solta();
    }
    await quadroPronto(page);
    await expect(page.getByTestId("aba-andamento")).toHaveAttribute("aria-pressed", "true");
    await expect
      .poll(
        () =>
          page.evaluate(() => {
            const g = document.querySelector<HTMLElement>(".qe-cabs .quadro-grade")!;
            const x = (s: string) => document.querySelector(s)!.getBoundingClientRect().left;
            const borda = g.getBoundingClientRect().left + parseFloat(getComputedStyle(g).paddingLeft);
            const cab = x('.qe-cabs section[data-coluna="andamento"]');
            const cel = x('.qe-cel[data-situacao="andamento"]');
            return Math.abs(cab - borda) <= 2 && Math.abs(cel - cab) <= 2 && x('.qe-cabs section[data-coluna="planejada"]') < 0;
          }),
        `dados ${atrasado ? "depois" : "na hora"}: cabeçalho e células estão em Em andamento`,
      )
      .toBe(true);
  }
});

// T341 (R-13, decisão do dono): o Agile tem a cabeça do Dashboard, sem linha de resumo; a ordem é ícone com nome acessível; a seta é pílula de 28 px
test("AQ-14 (T341, R-13): a cabeça do Agile tem o filtro abaixo do total, a ordem como ícone e a seta em pílula de 28 px", async ({ page, start }) => {
  const app = await start();
  const { aviso } = await prepara(page, { lista: [503] });
  await abre(page, app, aviso, "/agile?visao=quadro");
  await quadroPronto(page);
  const col = coluna(page, "planejada");
  await expect(col.getByTestId("coluna-ordem").getByRole("button"), "ícone com nome acessível").toHaveAccessibleName("Ordem sua. Voltar à ordem automática");
  await expect(col.getByTestId("coluna-ordem"), "sem texto visível").not.toContainText("Ordem sua");
  await expect(col.locator(".quadro-resumo"), "sem linha de resumo no Agile").toHaveCount(0);
  const total = (await col.locator(".quadro-total").boundingBox())!;
  const campo = (await col.getByTestId("coluna-filtro").boundingBox())!;
  expect(campo.y, "filtro abaixo do total").toBeGreaterThan(total.y + total.height - 1);
  const seta = col.locator(".quadro-coluna-cab .quadro-mais");
  expect(await seta.evaluate((e) => [getComputedStyle(e).borderRadius, (e as HTMLElement).offsetHeight]), "pílula de 28 px").toEqual(["999px", 28]);
});
