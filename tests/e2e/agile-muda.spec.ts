// F85 folha 3 (agile-muda-campos): os campos Pontos e Épico da página da tarefa (aba Conversa), a lista, o histórico e o diálogo,
// com AM-1 a AM-4, AM-6 (falha ao guardar), AM-7 (só teclado), AM-8 (larguras e idiomas) e AM-9 (outra aba).
// Dados inventados: tarefa 77 "Vitrine da Loja Aurora" (Bot Inventado A), factory Padaria (padaria), épicos EP-1 e EP-2 de agile-epicos-cena.ts.
// As gravações de AM-1 a AM-8 são mocks do navegador: o servidor não recebe nada. AM-9 é a única com servidor de verdade, e grava
// só na pasta temporária que ela mesma cria (OBS_AGILE).
// Marcação: ~/.local/share/agent-observatory-specs/F85/ensaio.mjs (função monta). Textos: agile-muda.json. Relógio: 14:30 de São Paulo = 17:30Z.
import { mkdtempSync, readFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { type Page } from "@playwright/test";
import { expect, test } from "./app";
import { EPICOS, resposta } from "./agile-epicos-cena";
import { grupo } from "./imagem";

test.use({ timezoneId: "America/Sao_Paulo", viewport: { width: 1272, height: 800 } });
test.afterEach(async ({ page }) => page.unrouteAll({ behavior: "ignoreErrors" }));
test.describe.configure({ timeout: 240_000 });

// 14:30 de São Paulo = 17:30Z do dia 24/12/2026. Em texto de tela: "24/12 14:30".
const AGORA = new Date("2026-12-24T17:30:00Z");
const AGORA_ISO = "2026-12-24T17:30:00Z";
const ESCALA = ["1", "2", "3", "5", "8", "13", "21"]; // os sete valores da escala (R-1)
const LARGURAS: [number, number][] = [
  [1272, 649],
  [984, 662],
  [390, 844],
  [360, 740],
];
// Textos das telas por idioma (ensaio.mjs, tabela T e agile-muda.json)
const TEXTO = {
  pt: { pontos: "Pontos", epicos: "Épicos de Padaria", voltar: "Cancelar os meus pontos", novo: "Novo épico", falhaPontos: "Não consegui guardar os pontos.", falhaEpico: "Não consegui guardar o épico.", falhaCriar: "Não consegui criar o épico.", tenta: "Tentar de novo", cria: "Criar épico", fecha: "Fechar" },
  es: { pontos: "Puntos", epicos: "Épicas de Padaria", voltar: "Anular mis puntos", novo: "Nueva épica", falhaPontos: "No he podido guardar los puntos.", falhaEpico: "No he podido guardar la épica.", falhaCriar: "No he podido crear la épica.", tenta: "Reintentar", cria: "Crear épica", fecha: "Cerrar" },
  en: { pontos: "Points", epicos: "Padaria epics", voltar: "Cancel my points", novo: "New epic", falhaPontos: "I couldn't save the points.", falhaEpico: "I couldn't save the epic.", falhaCriar: "I couldn't create the epic.", tenta: "Try again", cria: "Create epic", fecha: "Close" },
} as const;
type Idioma = keyof typeof TEXTO;

// Tarefa 77: 3 pontos estimados e épico EP-1. Os valores da escala e a chave PAD-77 vêm dessa tarefa.
interface Estado {
  pontos: number | null; // o valor do dono que a tela mostra agora; null: sem valor do dono (R-4: o nosso não aparece)
  escala: "fib" | "cinco" | "fib5";
  primeiro: number | null; // o primeiro valor que o dono deu (R-11)
  dono: boolean; // há valor do dono (a frase "mudado por você" e o nosso aparecem)
  epico: string;
  criados: { chave: string; factory: string; nome: string; objetivo: string; cor: string }[];
  acontecimentos: any[];
  gravacoes: { tipo: string; corpo: any }[];
}
const zeros = { input: 0, output: 0, cacheWriteShort: 0, cacheWriteLong: 0, cacheRead: 0, total: 0 };
/** `GET /api/tarefas/77`: a mesma forma da tela de spec (conversa-na-tarefa.spec.ts). */
const tarefaJson = () => ({
  tarefa: {
    numero: 77, titulo: "Vitrine da Loja Aurora", resumo: "Resumo inventado.", estado: "in_progress", bot: "Bot Inventado A",
    criadaEm: "2026-12-22T12:00:00Z", atualizadaEm: "2026-12-22T15:00:00Z", despachos: [grupo(1, null)], execucoes: [] as number[],
    total: { tokens: zeros, nanoUsd: null, missing: 0, calls: 0, startedAt: null, endedAt: null, durationMs: null, agents: 0 },
  },
  despachos: [grupo(1, null)],
});
/** `GET /api/agile/historias/77` com os acontecimentos que o mock já guardou. */
const historiaJson = (e: Estado) => ({
  numero: 77, titulo: "Vitrine da Loja Aurora", descricao: null, prontoQuando: null, estado: "in_progress", bot: "Bot Inventado A",
  criadaEm: "2026-12-22T12:00:00Z", comecouEm: "2026-12-22T12:05:00Z", atualizadaEm: AGORA_ISO, terminadaEm: null, notaFinal: null,
  pergunta: null, espera: null, prs: [], marcos: {}, detalhes: null,
  conversa: { completa: true, comentarios: 0, doDono: 0, acontecimentos: e.acontecimentos },
});
/** A tarefa 77 na árvore: a factory Padaria, épico `e.epico`, pontos `e.pontos` (chave PAD-77: sigla PAD + número). */
const historia77 = (e: Estado) => ({
  numero: 77, chave: "PAD-77", titulo: "Vitrine da Loja Aurora", epico: e.epico, factory: "padaria", coluna: "andamento", esperaVoce: false, bot: "Bot Inventado A",
  // R-4: sem valor do dono, `pontos` é null (o nosso não vai ao navegador); com ele, leva a escala, o nosso (3) e o primeiro valor
  pontos: e.dono && e.pontos !== null ? { valor: e.pontos, escala: e.escala, origem: "estimado", porque: null, etapas: null, mudado: { em: AGORA_ISO, factory: 3 }, primeiro: e.primeiro === null ? null : { valor: e.primeiro, escala: "fib" } } : null, ...(e.epico !== "EP-1" ? { epicoMudado: { em: AGORA_ISO, factory: "EP-1" } } : {}), comentarios: 0, comecouEm: "2026-12-22T12:05:00Z", mexidaEm: AGORA_ISO, terminadaEm: null,
});
const arvoreJson = (e: Estado) => ({ ...resposta(), ordem: { versao: e.gravacoes?.length ?? 0, lista: [] }, faixas: {}, epicos: [...EPICOS, ...e.criados], historias: [...resposta().historias.filter((h) => h.numero !== 77), historia77(e)] });
const nomeDoEpico = (e: Estado, chave: string | null) => [...EPICOS, ...e.criados].find((x) => x.chave === chave)?.nome ?? chave;
/** Uma mudança do dono no histórico: `campo` é "pontos" ou "epico"; `de` e `para` são o que a tela mostrava. */
const mudanca = (e: Estado, campo: "pontos" | "epico", de: string | null, para: string | null, daFactory = false) => ({
  id: `m${e.acontecimentos.length + 1}`, em: AGORA_ISO, autor: { tipo: "dono", nome: null }, tipo: "mudanca", campo, de, para, daFactory,
});

/** Abre a tarefa 77 na aba Conversa com as rotas trocadas. `segura`, se der, segura a resposta de cada gravação (o selo já diz o novo). `falha` faz a gravação responder 500. */
async function abreTarefa(page: Page, app: { url: (p: string) => string }, o: { idioma?: Idioma; segura?: Promise<void>; largura?: number; altura?: number } = {}) {
  await page.clock.setFixedTime(AGORA);
  await page.context().addCookies([{ name: "obs-idioma-escolhido", value: o.idioma ?? "pt", url: app.url("/") }]);
  // a tarefa começa com o valor do dono (3, na escala atual): é o estado de A-2 a A-11; o caso sem valor do dono é AE-1 (agile-escala.spec.ts)
  const e: Estado = { pontos: 3, escala: "fib", primeiro: 3, dono: true, epico: "EP-1", criados: [], acontecimentos: [], gravacoes: [] };
  const falha = { pontos: false, epico: false, criar: false };
  await page.route("**/api/tarefas/77", (r) => r.fulfill({ json: tarefaJson() }));
  await page.route("**/api/tarefas/77/spec*", (r) => r.fulfill({ json: { tipo: "nenhuma" } }));
  await page.route("**/api/agile/historias/77", async (r) => {
    if (r.request().method() === "GET") return r.fulfill({ json: historiaJson(e) });
    const corpo = r.request().postDataJSON();
    if (o.segura) await o.segura;
    if ("pontos" in corpo ? falha.pontos : falha.epico) return r.fulfill({ status: 500, json: { erro: "não foi possível gravar" } });
    e.gravacoes.push({ tipo: "historia", corpo });
    if ("pontos" in corpo) {
      // cancelar (pontos null) tira o valor do dono: sem ele, o nosso some de novo (R-4); o primeiro valor fica (R-11)
      e.pontos = corpo.pontos;
      e.dono = corpo.pontos !== null;
      e.escala = corpo.escala ?? "fib";
      if (e.primeiro === null && corpo.pontos !== null) e.primeiro = corpo.pontos;
      e.acontecimentos.push(mudanca(e, "pontos", corpo.antes == null ? null : String(corpo.antes), corpo.depois == null ? null : String(corpo.depois), corpo.pontos === null));
    } else {
      e.epico = corpo.epico;
      e.acontecimentos.push(mudanca(e, "epico", nomeDoEpico(e, corpo.antes), nomeDoEpico(e, corpo.depois)));
    }
    return r.fulfill({ json: { versao: e.gravacoes.length } });
  });
  await page.route("**/api/agile/epicos", async (r) => {
    const corpo = r.request().postDataJSON();
    e.gravacoes.push({ tipo: "epico", corpo });
    if (falha.criar) return r.fulfill({ status: 500, json: { erro: "não foi possível gravar" } });
    // EPICOS vai até EP-7: o primeiro criado é EP-8 (7 + 1)
    const chave = `EP-${EPICOS.length + 1 + e.criados.length}`;
    e.criados.push({ chave, factory: corpo.factory, nome: corpo.nome, objetivo: corpo.objetivo, cor: corpo.cor });
    if (corpo.tarefa !== undefined) {
      e.epico = chave;
      e.acontecimentos.push(mudanca(e, "epico", nomeDoEpico(e, corpo.antes), corpo.nome));
    }
    return r.fulfill({ json: { versao: e.gravacoes.length } });
  });
  await page.route(/\/api\/agile(\?.*)?$/, (r) => r.fulfill({ json: arvoreJson(e) }));
  await page.setViewportSize({ width: o.largura ?? 1272, height: o.altura ?? 800 });
  await page.goto(app.url("/tarefas/77?aba=conversa"));
  await expect(page.locator(".conversa-detalhes")).toBeVisible();
  return { e, falha };
}

/** O campo Pontos e o campo Épico da coluna de detalhes (ensaio: botão .campo com o selo, e com data-cor-epico). */
const campoPontos = (page: Page) => page.locator(".conversa-detalhes button.campo").filter({ has: page.locator(".agile-pontos") });
const campoEpico = (page: Page) => page.locator(".conversa-detalhes button.campo[data-cor-epico]");
/** A lista aberta, pelo nome do que ela escolhe (aria-label). */
const lista = (page: Page, nome: string) => page.locator(`.agile-lista[aria-label="${nome}"]`);

test("AM-1 (A-1, A-2, A-6, R-1, R-2, R-6): 3 pontos abrem os sete valores com o 3 marcado; escolher 5 fecha, o selo diz 5 antes da resposta, e a frase e a linha do histórico aparecem", async ({ page, start }) => {
  const app = await start();
  let solta!: () => void;
  const segura = new Promise<void>((r) => (solta = r));
  const { e } = await abreTarefa(page, app, { segura });
  await campoPontos(page).click();
  const l = lista(page, TEXTO.pt.pontos);
  await expect(l).toBeVisible();
  // 7 valores (1, 2, 3, 5, 8, 13, 21): cada um com o título ou "nenhuma pronta ainda" e a chave; o 3 marcado
  const valores = l.locator("button[aria-current]");
  await expect(valores).toHaveCount(7);
  expect(await valores.locator(".agile-pontos").allInnerTexts()).toEqual(ESCALA);
  await expect(l.locator('button[aria-current="true"] .agile-pontos')).toHaveText("3");
  for (const b of await valores.all()) await expect(b.locator(".refere")).not.toBeEmpty();
  // tarefa 333: onde há uma pronta de referência, o nome dela começa pela sigla
  const comReferencia = valores.filter({ has: page.locator('[data-testid="sigla"]') });
  expect(await comReferencia.count()).toBeGreaterThan(0);
  for (const b of await comReferencia.all()) await expect(b.locator(".refere").locator('xpath=preceding-sibling::*[1][@data-testid="sigla"]')).toHaveText(/^[A-Z]+-\d+$/);
  // clique no 5: a lista fecha, e o selo já diz 5 enquanto a gravação ainda não respondeu
  await l.locator("button", { has: page.locator('.agile-pontos:text-is("5")') }).click();
  await expect(l).toBeHidden();
  await expect(campoPontos(page).locator(".agile-pontos")).toHaveText("5");
  // R-11 / A-11: o campo diz o atual e o primeiro valor que o dono deu: a tela mostra "5 (antes 3)" (o 3 é o primeiro, da abertura)
  await expect(campoPontos(page)).toContainText("(antes 3)");
  solta();
  // a resposta chegou: "mudado por você, 24/12 14:30" (AGORA = 17:30Z = 14:30 de São Paulo)
  await expect(page.getByText("mudado por você, 24/12 14:30")).toBeVisible();
  // a escala vai na gravação (R-10): 5 é da atual ("fib"); o antes é o valor do dono de antes (3)
  expect(e.gravacoes.at(-1)?.corpo).toEqual({ pontos: 5, escala: "fib", antes: 3, depois: 5 });
  // histórico: a linha "Você mudou os pontos de 3 para 5", no filtro Histórico, e fora de Comentários
  await page.reload();
  await page.getByRole("button", { name: /^Histórico/ }).click();
  await expect(page.locator(".conversa-fio")).toContainText(/Você mudou os pontos de 3 para\s*5/);
  await page.getByRole("button", { name: /^Comentários/ }).click();
  await expect(page.locator(".conversa-fio")).not.toContainText("mudou os pontos");
});

test("AM-2 (A-7, R-4): depois de mudar, a lista tem 'Cancelar os meus pontos'; clicar tira o valor do dono (linha nova) e o campo diz que não há valor", async ({ page, start }) => {
  const app = await start();
  const { e } = await abreTarefa(page, app);
  await campoPontos(page).click();
  await lista(page, TEXTO.pt.pontos).locator("button", { has: page.locator('.agile-pontos:text-is("5")') }).click();
  await expect(page.getByText("mudado por você, 24/12 14:30")).toBeVisible();
  await campoPontos(page).click();
  const voltar = lista(page, TEXTO.pt.pontos).locator(".fim button.acao");
  await expect(voltar).toHaveText(TEXTO.pt.voltar);
  await voltar.click();
  // cancelar manda pontos nulos e escala nula; antes é 5 e depois é nulo (não há valor do dono). Sem valor, o nosso não aparece: "–"
  expect(e.gravacoes.at(-1)?.corpo).toEqual({ pontos: null, escala: null, antes: 5, depois: null });
  await expect(campoPontos(page).locator(".agile-pontos")).toHaveText("–");
  await expect(page.getByText(/mudado por você/)).toHaveCount(0);
});

test("AM-3 (A-3, R-3): o campo Épico lista só os épicos da Padaria, na ordem da árvore, com o atual marcado; escolher EP-2 mostra o nome na hora", async ({ page, start }) => {
  const app = await start();
  const { e } = await abreTarefa(page, app);
  await campoEpico(page).click();
  const l = lista(page, TEXTO.pt.epicos);
  await expect(l).toBeVisible();
  // Padaria tem EP-1 e EP-2 (2 épicos): só esses, o EP-1 marcado, e "Novo épico" preso no pé
  const itens = l.locator("button[aria-current]");
  await expect(itens).toHaveCount(2);
  await expect(itens.nth(1)).toContainText("Estoque sem pressa"); // a ordem da árvore: EP-1 e depois EP-2
  await expect(l.locator('button[aria-current="true"]')).toContainText("Pão quente na hora certa");
  await expect(l.locator(".fim")).toContainText(TEXTO.pt.novo);
  // tarefa 333: o nome de cada épico começa pela sigla, na lista e no campo
  await expect(itens.nth(0).getByTestId("sigla")).toHaveText("EP-1");
  await expect(itens.nth(1).getByTestId("sigla")).toHaveText("EP-2");
  await expect(itens.nth(1)).toHaveText(/^\s*EP-2\s*Estoque sem pressa/);
  await expect(campoEpico(page).getByTestId("sigla")).toHaveText("EP-1");
  await l.locator("button", { hasText: "Estoque sem pressa" }).click();
  await expect(l).toBeHidden();
  await expect(campoEpico(page)).toContainText("Estoque sem pressa");
  await expect(page.getByText("mudado por você, 24/12 14:30")).toHaveCount(2); // a dos pontos (do dono) e a do épico
  expect(e.gravacoes.at(-1)?.corpo).toEqual({ epico: "EP-2", antes: "EP-1", depois: "EP-2" });
  await page.reload();
  await page.getByRole("button", { name: /^Histórico/ }).click();
  await expect(page.locator(".conversa-fio")).toContainText("Você mudou o épico de “Pão quente na hora certa” para “Estoque sem pressa”");
});

test("AM-4 (A-4, R-4): 'Novo épico' pela tarefa fecha o diálogo, põe a tarefa no épico criado, e o campo diz o nome novo", async ({ page, start }) => {
  const app = await start();
  const { e } = await abreTarefa(page, app);
  await campoEpico(page).click();
  await lista(page, TEXTO.pt.epicos).locator(".fim button.acao").click();
  const dialogo = page.getByRole("dialog");
  await expect(dialogo).toBeVisible();
  await dialogo.getByLabel("Nome do épico").fill("Boreal pronto");
  await dialogo.getByRole("button", { name: TEXTO.pt.cria }).click();
  await expect(dialogo).toBeHidden();
  // criado na tarefa: o corpo leva a factory do lugar e a tarefa 77 com o épico que ela tinha (EP-1)
  expect(e.gravacoes.at(-1)).toEqual({ tipo: "epico", corpo: expect.objectContaining({ factory: "padaria", nome: "Boreal pronto", tarefa: 77, antes: "EP-1" }) });
  await expect(campoEpico(page)).toContainText("Boreal pronto");
});

test("AM-6 falha (A-9, R-9): sem gravar, o valor de antes volta com 'Tentar de novo'; o diálogo fica aberto com o que foi escrito", async ({ page, start }) => {
  const app = await start();
  const { falha } = await abreTarefa(page, app);
  // 1) pontos: o selo volta a 3 e o aviso aparece no campo
  falha.pontos = true;
  await campoPontos(page).click();
  await lista(page, TEXTO.pt.pontos).locator("button", { has: page.locator('.agile-pontos:text-is("5")') }).click();
  await expect(campoPontos(page).locator(".agile-pontos")).toHaveText("3");
  await expect(page.locator(".campo-falha")).toContainText(TEXTO.pt.falhaPontos);
  falha.pontos = false;
  await page.locator(".campo-falha").getByRole("button", { name: TEXTO.pt.tenta }).click();
  await expect(campoPontos(page).locator(".agile-pontos")).toHaveText("5");
  await expect(page.locator(".campo-falha")).toHaveCount(0);
  // 2) épico: o nome volta ao de antes, com o aviso
  falha.epico = true;
  await campoEpico(page).click();
  await lista(page, TEXTO.pt.epicos).locator("button", { hasText: "Estoque sem pressa" }).click();
  await expect(campoEpico(page)).toContainText("Pão quente na hora certa");
  await expect(page.locator(".campo-falha")).toContainText(TEXTO.pt.falhaEpico);
  // 3) criar épico: o diálogo não fecha e o nome que foi escrito continua lá
  falha.criar = true;
  await campoEpico(page).click();
  await lista(page, TEXTO.pt.epicos).locator(".fim button.acao").click();
  const dialogo = page.getByRole("dialog");
  await dialogo.getByLabel("Nome do épico").fill("Boreal pronto");
  await dialogo.getByRole("button", { name: TEXTO.pt.cria }).click();
  await expect(dialogo).toBeVisible();
  await expect(dialogo.getByLabel("Nome do épico")).toHaveValue("Boreal pronto");
  await expect(dialogo).toContainText(TEXTO.pt.falhaCriar);
});

test("AM-7 (A-12, R-12): só com o teclado: Enter abre, Home e End andam, Esc fecha e devolve o foco ao campo; no diálogo, o Tab não sai dele", async ({ page, start }) => {
  const app = await start();
  await abreTarefa(page, app);
  await campoPontos(page).focus();
  await page.keyboard.press("Enter");
  const l = lista(page, TEXTO.pt.pontos);
  await expect(l).toBeVisible();
  // Home vai ao 1 e End ao 21 (os extremos da escala)
  await page.keyboard.press("Home");
  await expect(l.locator("button:focus .agile-pontos")).toHaveText("1");
  // com o valor do dono o último botão é "Cancelar os meus pontos"; um acima dele está o 21
  await page.keyboard.press("End");
  await expect(l.locator("button:focus")).toHaveText(TEXTO.pt.voltar);
  await page.keyboard.press("ArrowUp");
  await expect(l.locator("button:focus .agile-pontos")).toHaveText("21");
  await page.keyboard.press("Escape");
  await expect(l).toBeHidden();
  await expect(campoPontos(page)).toBeFocused();
  // diálogo: abre pelo "Novo épico" da lista de épicos, e doze Tabs seguidos não saem dele
  await campoEpico(page).focus();
  await page.keyboard.press("Enter");
  await lista(page, TEXTO.pt.epicos).locator(".fim button.acao").focus();
  await page.keyboard.press("Enter");
  const dialogo = page.getByRole("dialog");
  await expect(dialogo).toBeVisible();
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press("Tab");
    expect(await page.evaluate(() => !!document.activeElement?.closest("dialog")), `Tab ${i + 1} saiu do diálogo`).toBe(true);
  }
  await page.keyboard.press("Escape");
  await expect(dialogo).toBeHidden();
});

for (const [largura, altura] of LARGURAS) {
  test(`AM-8 (A-13, R-13): a ${largura} × ${altura}, a lista de pontos e a de épicos cabem inteiras na janela, nada rola para o lado, e até 1199 px todo botão tem 44 px`, async ({ page, start }) => {
    const app = await start();
    await abreTarefa(page, app, { largura, altura });
    for (const [campo, nome] of [[() => campoPontos(page), TEXTO.pt.pontos], [() => campoEpico(page), TEXTO.pt.epicos]] as const) {
      await campo().click();
      const l = lista(page, nome);
      await expect(l).toBeVisible();
      const caixa = await l.boundingBox();
      expect(caixa!.x, `${largura}: a lista sai pela esquerda`).toBeGreaterThanOrEqual(0);
      expect(caixa!.x + caixa!.width, `${largura}: a lista sai pela direita`).toBeLessThanOrEqual(largura);
      expect(caixa!.y, `${largura}: a lista sai pelo alto`).toBeGreaterThanOrEqual(0);
      expect(caixa!.y + caixa!.height, `${largura}: a lista sai pelo pé`).toBeLessThanOrEqual(altura);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${largura}: rola para o lado`).toBeLessThanOrEqual(0);
      if (largura < 1200) {
        // CSS: abaixo de 1200 px, .agile-lista button e .campo têm 44 px de altura mínima
        for (const b of await l.locator("button:visible").all()) expect((await b.boundingBox())!.height, `${largura}: botão menor que 44 px`).toBeGreaterThanOrEqual(44);
        expect((await campo().boundingBox())!.height).toBeGreaterThanOrEqual(44);
      }
      await page.keyboard.press("Escape");
      await expect(l).toBeHidden();
    }
  });
}

test("AM-8i (A-12, R-12): em espanhol e em inglês, a lista e o campo saem no idioma e o nome do épico fica como foi escrito", async ({ page, start }) => {
  const app = await start();
  for (const idioma of ["es", "en"] as const) {
    await page.context().clearCookies();
    await abreTarefa(page, app, { idioma });
    await campoEpico(page).click();
    const l = lista(page, TEXTO[idioma].epicos);
    await expect(l).toBeVisible();
    await expect(l.locator(".fim")).toContainText(TEXTO[idioma].novo);
    const texto = await l.innerText();
    for (const palavra of [TEXTO.pt.novo, "Voltar ao da Factory", "Épicos de"]) expect(texto, `${idioma}: "${palavra}" em português`).not.toContain(palavra);
    // o nome do épico é o que a pessoa escreveu no diálogo (R-12): não se traduz
    await l.locator(".fim button.acao").click();
    await page.getByRole("dialog").getByLabel(idioma === "es" ? "Nombre de la épica" : "Epic name").fill("Boreal pronto");
    await expect(page.getByRole("dialog").getByLabel(idioma === "es" ? "Nombre de la épica" : "Epic name")).toHaveValue("Boreal pronto");
    await page.keyboard.press("Escape");
  }
});

test("AM-9 (A-11, R-11): mudar numa aba atualiza a outra em até 5 s; a gravação vai ao servidor de verdade, numa pasta temporária", async ({ page, start, context }) => {
  // servidor de verdade: a pasta de OBS_AGILE é desta rodada, e a gravação cai no painel.jsonl dela
  const agile = mkdtempSync(join(tmpdir(), "obs-am9-"));
  const app = await start({ env: { OBS_AGILE: agile } });
  // a outra aba: a árvore da aba Agile, com a tarefa 77 lida do painel. Sem linha de pontos dela, não há valor do dono e o campo diz "–" (R-4)
  const pontosDoArquivo = (): number | null => {
    const arq = join(agile, "painel.jsonl");
    if (!existsSync(arq)) return null;
    let valor: number | null = null;
    for (const l of readFileSync(arq, "utf8").split("\n").filter(Boolean)) {
      const x = JSON.parse(l);
      if (x.tipo === "pontos" && x.tarefa === 77) valor = x.valor;
    }
    return valor;
  };
  const doArquivo = (): Estado => ({ pontos: pontosDoArquivo(), escala: "fib", primeiro: pontosDoArquivo(), dono: pontosDoArquivo() !== null, epico: "EP-1", criados: [], acontecimentos: [], gravacoes: [] });
  const outra = await context.newPage();
  await outra.clock.setFixedTime(AGORA);
  await outra.route(/\/api\/agile(\?.*)?$/, (r) => r.fulfill({ json: { ...resposta(), historias: [...resposta().historias.filter((h) => h.numero !== 77), { ...historia77(doArquivo()) }] } }));
  await outra.setViewportSize({ width: 1272, height: 800 });
  await outra.goto(app.url("/agile"));
  await outra.locator(".agile-factory-cab").filter({ has: outra.locator('b:text-is("Padaria")') }).click();
  // a história mora dentro do épico, que abre fechado
  await outra.locator(".agile-epico-linha").filter({ hasText: "Pão quente na hora certa" }).click();
  const chave = outra.locator(".agile-historia").filter({ has: outra.locator('.agile-chave:text-is("PAD-77")') });
  await expect(chave.locator(".agile-pontos")).toHaveText("–");
  // a tarefa, nesta aba: o mock só troca a leitura; a gravação é a de verdade (sem route no POST)
  await page.clock.setFixedTime(AGORA);
  await page.route("**/api/tarefas/77", (r) => r.fulfill({ json: tarefaJson() }));
  await page.route("**/api/tarefas/77/spec*", (r) => r.fulfill({ json: { tipo: "nenhuma" } }));
  await page.route("**/api/agile/historias/77", (r) => (r.request().method() === "GET" ? r.fulfill({ json: historiaJson({ acontecimentos: [] } as unknown as Estado) }) : r.continue()));
  await page.goto(app.url("/tarefas/77?aba=conversa"));
  await campoPontos(page).click();
  await lista(page, TEXTO.pt.pontos).locator("button", { has: page.locator('.agile-pontos:text-is("5")') }).click();
  // o servidor gravou uma linha de pontos da tarefa 77 com o valor 5 (e só uma)
  await expect.poll(() => (existsSync(join(agile, "painel.jsonl")) ? readFileSync(join(agile, "painel.jsonl"), "utf8") : ""), { timeout: 10_000 }).toContain('"valor":5');
  // a outra aba recebe o aviso e mostra 5 em até 5 s
  await expect(chave.locator(".agile-pontos")).toHaveText(/^5\b/, { timeout: 5_000 });
});

for (const [largura, altura] of [[1272, 649], [390, 844]] as const) {
  test(`AM-3b a ${largura}: com o épico atual no fim da lista, o título fica parado no alto, o atual aparece inteiro e tem o ✓ no lugar da chave`, async ({ page, start }) => {
    const app = await start();
    const { e } = await abreTarefa(page, app, { largura, altura });
    // Padaria tem EP-1 e EP-2; mais 20 (EP-8 a EP-27) dão 22 épicos, e a tarefa fica no último
    for (let i = 8; i <= 27; i++) e.criados.push({ chave: `EP-${i}`, factory: "padaria", nome: `Fornada inventada ${i}`, objetivo: "", cor: "ocre" });
    e.epico = "EP-27";
    await page.reload();
    await expect(campoEpico(page)).toContainText("Fornada inventada 27");
    await campoEpico(page).click();
    const l = lista(page, TEXTO.pt.epicos);
    const atual = l.locator('button[aria-current="true"]');
    await expect(atual).toContainText("Fornada inventada 27");
    await expect(l.locator("button[aria-current]")).toHaveCount(22);
    await expect(l.locator(".agile-chave")).toHaveCount(0);
    await expect(atual.locator("svg")).toHaveCount(1);
    await expect(l.locator('button[aria-current="false"] svg')).toHaveCount(0);
    // a lista rolou até o atual; o título continua colado no alto dela (1 px de borda)
    expect(await l.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
    const [caixa, cab, no, fim] = await Promise.all([l, l.locator(".cab"), atual, l.locator(".fim")].map(async (x) => (await x.boundingBox())!));
    expect(Math.abs(cab!.y - caixa!.y)).toBeLessThanOrEqual(2);
    expect(no!.y).toBeGreaterThanOrEqual(cab!.y + cab!.height - 1);
    expect(no!.y + no!.height).toBeLessThanOrEqual(fim!.y + 1);
    if (largura === 390) await expect(l.locator(".cab .fecha")).toBeInViewport({ ratio: 1 });
  });
}
