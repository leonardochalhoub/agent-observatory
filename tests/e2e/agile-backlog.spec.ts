// SPEC_F84 parte 4 (agile-backlog): o backlog da aba Agile, no navegador de teste, com a mesma cena inventada e as mesmas rotas simuladas de agile-quadro.spec.ts.
// Provas BL-1 a BL-4 do item I, e os critérios A-10, A-12 e A-13 que o backlog cobre (A-8 vale aqui para mover; o resto é do quadro).
// Marcação: `section.bl-grupo > .bl-cab`, `a.bl-linha[href="/tarefas/<número>"]` com `.bl-lugar`, `.agile-chave`, `.bl-titulo`;
// `aside.bl-lado` (a lista ao lado); e os data-testid do Dashboard (`cartao-posicao`), como no quadro.
// Números: cada um tem a conta ao lado. Épicos, títulos e pessoas inventados. Relógio: 2026-12-24 12:00 em São Paulo.
// Dúvidas (ver a entrega): (1) a linha do backlog não tem data-numero, então a leitura é pelo href; (2) a lista de épicos do celular
// é a mesma `aside.bl-lado`, reestilizada; (3) o ensaio soma "0 pontos" quando nenhuma história tem pontos, e este teste não confere
// essa soma (falta de dado não vira zero); (4) a busca "Buscar" filtra o backlog, como A-10 pede ("também com filtro").
import AxeBuilder from "@axe-core/playwright";
import type { Locator, Page } from "@playwright/test";
import { type App, expect, test } from "./app";
import { cena, type Colunas, cartao, quadroFalso } from "./dashboard-cena";

test.use({ timezoneId: "America/Sao_Paulo" });

const AGORA = new Date("2026-12-24T12:00:00-03:00");
const ALTURA = 649;
// 90 letras: o texto-base tem 35 caracteres; padEnd completa até exatamente 90
const TITULO_90 = "Ajustar o aviso da fornada da manhã".padEnd(90, " e o texto da fila");
const EP1 = "Pão quente na hora certa";
const EP2 = "Estoque sem pressa";
const EP3 = "Rega por horário";
// 50 letras: o tamanho do maior nome de épico real
const EP4 = "Ferramenta na mão de quem precisa, sem fila alguma";
const EP5 = "Vitrine de outono";
const COLUNAS = ["planejada", "andamento", "esperando", "erro", "concluida"] as const;
type Coluna = (typeof COLUNAS)[number];
const COD: Record<Coluna, string> = { planejada: "criado", andamento: "andamento", esperando: "esperando", erro: "falhou", concluida: "concluido" };
const TEXTO: Record<Coluna, string> = { planejada: "Planejada", andamento: "Em andamento", esperando: "Esperando", erro: "Com erro", concluida: "Concluída" };

// ---------- cena (a mesma de agile-quadro.spec.ts) ----------

const EPICOS = [
  { chave: "EP-1", factory: "padaria", nome: EP1, objetivo: "O forno avisa quando a fornada sai.", cor: "terracota" },
  { chave: "EP-2", factory: "padaria", nome: EP2, objetivo: "Conta o que falta antes de faltar.", cor: "ocre" },
  { chave: "EP-3", factory: "horta", nome: EP3, objetivo: "A rega segue a previsão do dia.", cor: "oliva" },
  { chave: "EP-4", factory: "oficina", nome: EP4, objetivo: "Cada peça tem dono e prazo.", cor: "ardosia" },
  { chave: "EP-5", factory: "atelie", nome: EP5, objetivo: "A vitrine muda a cada estação.", cor: "rosa" },
];
const FACTORIES = [
  { id: "padaria", nome: "Padaria", sigla: "PAD" },
  { id: "horta", nome: "Horta", sigla: "HOR" },
  { id: "oficina", nome: "Oficina", sigla: "OFI" },
  { id: "atelie", nome: "Ateliê", sigla: "ATE" },
];

interface Hist {
  numero: number;
  chave: string;
  titulo: string;
  epico: string | null;
  factory: string;
  coluna: Coluna;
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
 * Dezoito histórias. Contas da cena:
 * - Planejada 10 = EP-1 com 8 (503 a 510) + EP-4 com 2 (501, 502). Andamento 2. Esperando 2. Com erro 1. Concluída 3.
 * - Backlog: só as 10 planejadas. EP-1 tem 8 histórias (503 a 510); EP-4 tem 2 (501, 502). Ordem: EP-1 primeiro (lugar 1 é o 503).
 */
const HISTORIAS: Hist[] = [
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
  hist(531, "HOR-31", "Limpar o filtro da bomba", "EP-3", "horta", "erro", "Irrigador", 1, { comentarios: 3 }),
  hist(541, "ATE-41", "Montar a vitrine de outono", "EP-5", "atelie", "concluida", "Desenhista", 1),
  hist(542, "ATE-42", "Escolher o tom da vitrine", "EP-5", "atelie", "concluida", "Desenhista", 2),
  hist(543, "ATE-43", "Pendurar os cartazes", "EP-5", "atelie", "concluida", "Desenhista", 3),
];

/** Estado da rota simulada: a ordem que a pessoa guardou, as tarefas em Revisão e as que chegam depois. */
interface Estado {
  versao: number;
  lista: number[];
  tirados: Set<number>;
  extras: Hist[];
}

const posicao = (e: Estado, x: Hist) => (x.coluna === "planejada" && e.lista.includes(x.numero) ? e.lista.indexOf(x.numero) : 1000 + x.lugar);
/** Uma coluna na ordem certa: na Planejada, a lista guardada vem antes, o resto pelo lugar. */
const ordem = (e: Estado, c: Coluna) => [...HISTORIAS, ...e.extras].filter((x) => x.coluna === c).sort((a, b) => posicao(e, a) - posicao(e, b));

/** `GET /api/agile` com a cena e a ordem de agora. Em Revisão: `revisao` true e `lugar` null (sem lugar na fila). */
function agileDe(e: Estado) {
  const historias = COLUNAS.flatMap((c) => {
    let lugar = 0;
    return ordem(e, c).map((x) => {
      const revisao = e.tirados.has(x.numero);
      if (!revisao) lugar += 1;
      return {
        numero: x.numero, chave: x.chave, titulo: x.titulo, epico: x.epico, factory: x.factory, coluna: x.coluna, esperaVoce: x.esperaVoce, bot: x.bot,
        pontos: null, comentarios: x.comentarios, comecouEm: null, mexidaEm: "2026-12-24T11:22:00-03:00", terminadaEm: null,
        lugar: revisao ? null : lugar, revisao, estado: { codigo: COD[x.coluna] }, desde: "2026-12-24T11:22:00-03:00", pedidaEm: "2026-12-20T09:00:00-03:00",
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
async function prepara(page: Page, opcoes: { falha?: (n: number) => boolean } = {}) {
  const e: Estado = { versao: 1, lista: [], tirados: new Set(), extras: [] };
  const pedidos = { ordem: [] as { topo?: number[] }[], revisao: [] as { tarefa: number; posta: boolean }[] };
  await cena(page, { quadro: () => quadroDe(e) });
  await page.route(/\/api\/agile(\?.*)?$/, (rota) => rota.fulfill({ json: agileDe(e) }));
  await page.route("**/api/quadro/ordem", async (rota) => {
    const corpo = rota.request().postDataJSON() as { topo?: number[] };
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
  return { e, pedidos };
}

// ---------- ajudantes ----------

async function abre(page: Page, app: App, caminho: string, largura = 1272, altura = ALTURA, lingua = "pt") {
  await page.context().addCookies([{ name: "obs-idioma-escolhido", value: lingua, url: app.url("/") }]);
  await page.clock.setFixedTime(AGORA);
  await page.setViewportSize({ width: largura, height: altura });
  await page.goto(app.url(caminho));
}

/** A linha do backlog de uma história, pelo link da tarefa (a linha não tem data-numero). O caminho muda com o idioma (`/tarefas/` em pt, `/tareas/` em es, endereco.ts): vale o número no fim. */
const linha = (page: Page, n: number) => page.locator(`a.bl-linha[href$="/${n}"]`);
const itemBl = (page: Page, n: number) => page.locator(`li.quadro-item:has(a.bl-linha[href$="/${n}"])`);
const grupos = (page: Page) => page.locator("section.bl-grupo .bl-cab b");
const secao = (page: Page, i: number) => page.locator("section.bl-grupo").nth(i);
/** Os números das linhas do backlog, na ordem da tela. */
const numerosBl = (page: Page) =>
  page.locator("a.bl-linha").evaluateAll((es) => es.map((x) => Number((x.getAttribute("href") ?? "").split("/").pop())));
const centro = async (l: Locator) => {
  const b = (await l.boundingBox())!;
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
};
/** Aperta a linha e anda até (x, y) sem soltar. Com 10 px ou mais, é arrasto (o limite são 5 px). */
async function arrasta(page: Page, de: Locator, x: number, y: number) {
  const c = await centro(de);
  await page.mouse.move(c.x, c.y);
  await page.mouse.down();
  await page.mouse.move(x, y, { steps: 10 });
}

// ---------- testes ----------

test("BL-1 (A-10, R-15, R-16): o backlog lista só as planejadas fora de Revisão, por épico, com o lugar da coluna inteira, também com filtro", async ({ page, start }) => {
  const app = await start();
  const { e } = await prepara(page);
  await abre(page, app, "/agile?visao=backlog");
  await expect(linha(page, 503)).toBeVisible(); // o dado da tela: a primeira planejada
  // 10 planejadas: EP-1 com 503 a 510 (8) e EP-4 com 501 e 502 (2). As 8 das outras colunas não entram.
  expect(await numerosBl(page)).toEqual([503, 504, 505, 506, 507, 508, 509, 510, 501, 502]);
  // grupos na ordem do lugar da primeira de cada: EP-1 (lugar 1) antes de EP-4 (lugar 9)
  await expect(grupos(page)).toHaveText([EP1, EP4]);
  await expect(secao(page, 0).locator(".bl-cab")).toContainText("8 histórias"); // 503 a 510: 8
  await expect(secao(page, 1).locator(".bl-cab")).toContainText("2 histórias"); // 501 e 502: 2
  // o lugar é o da coluna inteira: 1 a 10, na ordem da lista
  await expect(page.locator("a.bl-linha .bl-lugar")).toHaveText(["1", "2", "3", "4", "5", "6", "7", "8", "9", "10"]);
  await expect(linha(page, 503).locator(".bl-lugar")).toHaveAttribute("title", "posição 1 de 10");

  // com filtro, o lugar continua o da coluna inteira: "Ferramenta" acha 501 (lugar 9) e 502 (lugar 10), e não 1 e 2
  await page.getByPlaceholder("Buscar", { exact: true }).fill("Ferramenta");
  await expect.poll(() => numerosBl(page)).toEqual([501, 502]);
  await expect(page.locator("a.bl-linha .bl-lugar")).toHaveText(["9", "10"]);
  await page.getByPlaceholder("Buscar", { exact: true }).fill("");
  await expect.poll(() => numerosBl(page)).toHaveLength(10); // volta às 10

  // Revisão sai da lista e do lugar: 503 em Revisão, 9 planejadas (10 − 1), e 504 passa a lugar 1
  e.tirados.add(503);
  await page.reload();
  await expect(linha(page, 504)).toBeVisible();
  await expect(linha(page, 503)).toHaveCount(0);
  expect(await numerosBl(page)).toEqual([504, 505, 506, 507, 508, 509, 510, 501, 502]);
  await expect(page.locator("a.bl-linha .bl-lugar")).toHaveText(["1", "2", "3", "4", "5", "6", "7", "8", "9"]);
  await expect(secao(page, 0).locator(".bl-cab")).toContainText("7 histórias"); // 504 a 510: 7
});

test("BL-2 (A-8, A-10, R-10, R-12): arrastar dentro do épico muda a ordem; soltar em outro épico não envia nada; \"Para o topo\" num épico do fim leva o épico ao começo com o lugar 1", async ({ page, start }) => {
  const app = await start();
  const { pedidos } = await prepara(page);
  await abre(page, app, "/agile?visao=backlog");
  await expect(linha(page, 503)).toBeVisible(); // dado da tela antes do primeiro clique

  // 505 (lugar 3) para cima do 503 (lugar 1), dentro do EP-1: solta a 4 px do alto do 503
  const topo503 = (await linha(page, 503).boundingBox())!;
  await arrasta(page, linha(page, 505), (await centro(linha(page, 503))).x, topo503.y + 4);
  await page.mouse.up();
  await expect.poll(() => pedidos.ordem.length).toBe(1);
  expect(pedidos.ordem[0]!.topo?.[0], "o trecho começa pelo 505").toBe(505);
  await expect.poll(() => numerosBl(page)).toEqual([505, 503, 504, 506, 507, 508, 509, 510, 501, 502]);
  await expect(linha(page, 505).locator(".bl-lugar")).toHaveText("1");

  // 501 (EP-4) solto sobre o 505 (EP-1): outro épico, nada é enviado e a ordem fica como estava
  const alvo = await centro(linha(page, 505));
  await arrasta(page, linha(page, 501), alvo.x, alvo.y);
  await page.mouse.up();
  expect(pedidos.ordem, "outro épico não envia nada").toHaveLength(1);
  await expect.poll(() => numerosBl(page)).toEqual([505, 503, 504, 506, 507, 508, 509, 510, 501, 502]);

  // "Para o topo" no 501, do último épico: o 501 vira o lugar 1, e o EP-4 passa a ser o primeiro grupo
  await itemBl(page, 501).getByTestId("cartao-posicao").focus();
  await page.keyboard.press("Enter");
  await page.getByRole("menuitem", { name: "Para o topo", exact: true }).focus();
  await page.keyboard.press("Enter");
  await expect.poll(() => pedidos.ordem.length).toBe(2);
  expect(pedidos.ordem[1], "\"Para o topo\" manda só o 501").toEqual({ topo: [501], coluna: "planejada" });
  await expect(grupos(page)).toHaveText([EP4, EP1]);
  // EP-4 primeiro: 501 (lugar 1) e 502 (lugar 10); depois EP-1 com 505 à frente (lugar 2), como antes
  expect(await numerosBl(page)).toEqual([501, 502, 505, 503, 504, 506, 507, 508, 509, 510]);
  await expect(linha(page, 501).locator(".bl-lugar")).toHaveText("1");
  await expect(itemBl(page, 501).getByTestId("cartao-posicao"), "o foco segue a linha").toBeFocused();
});

test("BL-3 (A-10, R-16, A-12): no computador, a lista ao lado soma as planejadas por épico e o clique mostra só aquele épico; no celular, a lista de épicos aparece", async ({ page, start }) => {
  const app = await start();
  await prepara(page);
  await abre(page, app, "/agile?visao=backlog");
  await expect(linha(page, 503)).toBeVisible(); // dado da tela antes do primeiro clique

  const lado = page.locator("aside.bl-lado");
  const todos = lado.getByRole("button", { name: "Todos os épicos" });
  const ep1 = lado.getByRole("button", { name: EP1 });
  const ep4 = lado.getByRole("button", { name: EP4 });
  await expect(todos).toHaveAttribute("aria-pressed", "true");
  await expect(todos.locator("span").last()).toHaveText("10"); // 8 do EP-1 + 2 do EP-4
  await expect(ep1.locator("span").last()).toHaveText("8"); // 503 a 510
  await expect(ep4.locator("span").last()).toHaveText("2"); // 501 e 502

  // o clique no EP-4 mostra só ele: 501 e 502, com os lugares da coluna inteira (9 e 10)
  await ep4.click();
  await expect(ep4).toHaveAttribute("aria-pressed", "true");
  await expect(todos).toHaveAttribute("aria-pressed", "false");
  await expect(grupos(page)).toHaveText([EP4]);
  expect(await numerosBl(page)).toEqual([501, 502]);
  await expect(page.locator("a.bl-linha .bl-lugar")).toHaveText(["9", "10"]);

  await todos.click();
  await expect(todos).toHaveAttribute("aria-pressed", "true");
  await expect(grupos(page)).toHaveText([EP1, EP4]);

  // no celular (390 px), a lista ao lado some (backlog.css) e a escolha é o select do aparelho
  await page.setViewportSize({ width: 390, height: ALTURA });
  await expect(lado).toBeHidden();
  const escolha = page.getByRole("combobox", { name: "Épico", exact: true });
  await escolha.selectOption("EP-4");
  await expect.poll(() => numerosBl(page)).toEqual([501, 502]);
  // título em uma linha e as duas listas com largura, mesmo com o nome de 50 letras
  expect((await page.locator(".agile-cab h1").boundingBox())!.height).toBeLessThanOrEqual(32);
  expect((await escolha.boundingBox())!.width).toBeGreaterThanOrEqual(120);
  expect((await page.getByRole("combobox", { name: "Visão", exact: true }).boundingBox())!.width).toBeGreaterThanOrEqual(120);
});

test("BL-4 (A-13, R-19): nos três idiomas e nas larguras 1272, 984 e 390, nada corta nem rola para o lado, todo botão tem nome e o contraste passa em 4,5:1", async ({ page, start }) => {
  const app = await start();
  await prepara(page);
  for (const lingua of ["pt", "es", "en"] as const) {
    await abre(page, app, "/agile?visao=backlog", 1272, ALTURA, lingua);
    await expect(linha(page, 503)).toBeVisible(); // dado da tela antes de medir
    for (const largura of [1272, 984, 390]) {
      await page.setViewportSize({ width: largura, height: ALTURA });
      const aviso = `${lingua} ${largura}`;
      const sobra = await page.evaluate(() => {
        const W = document.documentElement.clientWidth, sai: string[] = [], corta: string[] = [];
        for (const e of document.querySelectorAll<HTMLElement>(".agile *")) {
          const r = e.getBoundingClientRect();
          if (r.width && r.right > W + 1) sai.push(e.getAttribute("class") ?? e.tagName);
          if (r.width && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflowX !== "visible" && !e.matches(".quadro-cartao, input, .sr-only, svg"))
            corta.push((e.textContent ?? "").slice(0, 40));
        }
        return { rola: Math.max(0, document.documentElement.scrollWidth - W), sai: sai.slice(0, 5), corta: corta.slice(0, 5) };
      });
      expect(sobra, aviso).toEqual({ rola: 0, sai: [], corta: [] });

      if (largura <= 1200) {
        // botões fora do cartão: 44 px de altura (o cartão no computador é exceção)
        const baixos = await page.evaluate(() =>
          [...document.querySelectorAll<HTMLElement>(".agile button")]
            .filter((b) => !b.closest(".quadro-item") && b.offsetParent !== null && b.getBoundingClientRect().height < 44)
            .map((b) => b.textContent?.trim()),
        );
        expect(baixos, `${aviso}: botões menores que 44 px`).toEqual([]);
      }

      const axe = await new AxeBuilder({ page }).include(".agile").withRules(["color-contrast", "button-name"]).analyze();
      expect(axe.violations, aviso).toEqual([]);
    }
  }
});

test("BL-E5252: abas e épicos usam o estilo do Agile no Backlog escuro", async ({ page, start }) => {
  const app = await start();
  await page.emulateMedia({ colorScheme: "dark" });
  await prepara(page);
  await abre(page, app, "/agile?visao=backlog");
  await expect(linha(page, 503)).toBeVisible();
  const abas = page.locator(".agile-visoes");
  const epicos = abas.getByRole("button", { name: "Épicos", exact: true });
  const selecionada = abas.getByRole("button", { name: "Backlog", exact: true });
  const lado = page.locator("aside.bl-lado");
  const epic = lado.getByRole("button", { name: EP1 });
  await expect(selecionada).toHaveAttribute("aria-pressed", "true");
  await expect(epicos).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  await expect(selecionada).toHaveCSS("box-shadow", "none");
  await expect(epic).toHaveCSS("border-top-width", "0px");
  await expect(epic).toHaveCSS("padding-top", "6px");
  await epic.click();
  await expect(grupos(page)).toHaveText([EP1]);
  await epicos.click();
  await expect(lado).toHaveCount(0);
  await expect(epicos).toHaveAttribute("aria-pressed", "true");
  await expect(selecionada).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
});
