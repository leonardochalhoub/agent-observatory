// SPEC_F80 item H, prova de tela: a aba Conversa da página da tarefa, critérios A-1 a A-11, com as rotas trocadas por dados INVENTADOS
// ("Loja Aurora", "Bot Inventado A"). Medidas: só três pixels (corte de 10 linhas: 220 = 10 × 22 e, no comentário do dono, 240 = 10 × 24;
// a aba na linha do título). Todo o resto mede papel, nome, texto e contagem.
// Fuso: Brasília é UTC-3. 13:00Z é 10:00; 01:00Z é 22h do dia anterior.
import AxeBuilder from "@axe-core/playwright";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Page } from "@playwright/test";
import { expect, test } from "./app";
import { resposta as agileResposta } from "./agile-epicos-cena";
import { grupo } from "./imagem";

test.use({ viewport: { width: 1272, height: 800 } });

// 13:00Z = 10:00 em Brasília. `as(min)` põe `min` minutos depois, no formato que o servidor manda (sem milissegundos).
const BASE = Date.parse("2026-12-23T13:00:00Z");
const as = (min: number) => new Date(BASE + min * 60_000).toISOString().replace(".000Z", "Z");
const DONO = { tipo: "dono", nome: null };
const BOT = { tipo: "bot", nome: "Bot Inventado A" };
const BOT_B = { tipo: "bot", nome: "Bot Inventado B" };
const LONGO = "Loja Aurora, pedido inventado. ".repeat(60).slice(0, 1400); // 1.400 letras (60 × 32 = 1.920 letras, cortado em 1.400)

let seq = 0;
type Ac = Record<string, any>;
const com = (autor: unknown, min: number, texto: string, perguntas: unknown[] = []): Ac =>
  ({ id: `e${++seq}`, em: as(min), autor, tipo: "comentario", texto, perguntas, responde: null, imagens: 0 });
const edita = (min: number, campo: string, de: string | null, para: string | null): Ac =>
  ({ id: `e${++seq}`, em: as(min), autor: BOT, tipo: "edicao", campo, de, para });
const liga = (min: number, alvo: "execucao" | "pr", ref: string): Ac =>
  ({ id: `l${++seq}`, em: as(min), autor: BOT, tipo: "ligacao", alvo, ref, titulo: null });
const situa = (min: number, de: string, para: string, nota: string | null = null): Ac =>
  ({ id: `s${++seq}`, em: as(min), autor: BOT, tipo: "situacao", de, para, nota });
const criada = (min: number): Ac => ({ id: `k${++seq}`, em: as(min), autor: DONO, tipo: "criada", estado: "planned" });

/** 26 comentários, um a cada 10 min, alternando dono e bot (nada agrupa). A tarefa de referência do teste. */
const COM_26 = Array.from({ length: 26 }, (_, i) => com(i % 2 ? DONO : BOT, i * 10, `Comentário inventado ${i + 1}.`));
/** 45 comentários, mesma regra. Com 20 na tela. */
const COM_45 = Array.from({ length: 45 }, (_, i) => com(i % 2 ? DONO : BOT, i * 10, `Fala inventada ${i + 1}.`));

/** Formato de `GET /api/agile/historias/<n>` (tipos em src/server/agile/conversas.ts). */
// sem marco: a Conversa lê h.marcos para as datas dos passos (o protótipo); o mock tem que trazer o campo
const MARCOS = { pedida: null, comecou: null, esperandoVoce: null, esperando: null, ultimoSinal: null, concluida: null, cancelada: null };
const historia = (acontecimentos: Ac[], over: Record<string, unknown> = {}) => ({
  marcos: MARCOS, numero: 77, titulo: "Vitrine da Loja Aurora", descricao: null, prontoQuando: null, estado: "in_progress", bot: "Bot Inventado A",
  criadaEm: "2026-12-22T12:00:00Z", comecouEm: "2026-12-22T12:05:00Z", atualizadaEm: as(0), terminadaEm: null, notaFinal: null,
  pergunta: null, espera: null, prs: [],
  conversa: {
    completa: true,
    comentarios: acontecimentos.filter((a) => a.tipo === "comentario").length, // conta de comentários
    doDono: acontecimentos.filter((a) => a.tipo === "comentario" && a.autor.tipo === "dono").length, // falas do dono
    acontecimentos,
  },
  ...over,
});

/** `GET /api/agile`: a tarefa 77 com pontos, épico e factory; o resto é a árvore inventada de agile-epicos-cena.ts. */
const agile = (over: Record<string, unknown> = {}) => ({
  ...agileResposta(),
  ordem: { versao: 0, lista: [] }, // o servidor sempre manda; os campos que se mudam leem daqui
  historias: [{
    numero: 77, chave: "LA-77", titulo: "Vitrine da Loja Aurora", epico: "EP-1", factory: "padaria", coluna: "andamento", esperaVoce: false,
    bot: "Bot Inventado A",
    // 1 xs + 3 s = 4 partes; minutos 57 em média
    pontos: { valor: 4, origem: "medido", porque: null, etapas: { xs: 1, s: 3, minutos: 57 } },
    comentarios: 26, comecouEm: "2026-12-22T12:05:00Z", mexidaEm: as(0), terminadaEm: null,
  }],
  ...over,
});

const zeros = { input: 0, output: 0, cacheWriteShort: 0, cacheWriteLong: 0, cacheRead: 0, total: 0 };
/** `GET /api/tarefas/77`, o mesmo formato da tela de spec. */
const tarefa = (estado: string, despachos = [grupo(1, null)]) => ({
  tarefa: {
    numero: 77, titulo: "Vitrine da Loja Aurora", resumo: "Resumo inventado.", estado, bot: "Bot Inventado A",
    criadaEm: "2026-12-22T12:00:00Z", atualizadaEm: "2026-12-22T15:00:00Z", despachos, execucoes: [] as number[],
    total: { tokens: zeros, nanoUsd: null, missing: 0, calls: 0, startedAt: null, endedAt: null, durationMs: null, agents: 0 },
  },
  despachos,
});

type Opcoes = {
  dados?: unknown; historia?: () => unknown; agile?: unknown; caminho?: string; segura?: Promise<void>;
  tema?: "light" | "dark"; idioma?: "pt" | "es" | "en";
};
/** Sobe o servidor e troca as rotas da tarefa, da spec e da conversa. Conta os pedidos de leitura da conversa. */
async function abre(page: Page, start: any, o: Opcoes = {}) {
  const pedidos = { historias: [] as string[], agile: [] as string[] };
  const app = await start({ env: { FACTORY_SPECS_DIR: mkdtempSync(join(tmpdir(), "obs-conversa-")) } });
  await page.route("**/api/tarefas/77", async (r) => {
    await o.segura; // quando a tarefa demora, a conversa não pode ser pedida antes dela
    return r.fulfill({ json: o.dados ?? tarefa("in_progress") });
  });
  await page.route("**/api/tarefas/77/spec*", (r) => r.fulfill({ json: { tipo: "nenhuma" } }));
  await page.route("**/api/agile/historias/77", (r) => {
    pedidos.historias.push(r.request().url());
    return r.fulfill({ json: o.historia ? o.historia() : historia(COM_26) });
  });
  await page.route(/\/api\/agile(\?.*)?$/, (r) => {
    pedidos.agile.push(r.request().url());
    return r.fulfill({ json: o.agile ?? agile() });
  });
  if (o.tema || o.idioma) {
    await page.context().addCookies([
      { name: "obs-tema", value: o.tema ?? "light", url: app.url("/") },
      { name: "obs-idioma-escolhido", value: o.idioma ?? "pt", url: app.url("/") },
    ]);
  }
  if (o.tema) await page.emulateMedia({ colorScheme: o.tema });
  await page.goto(app.url(o.caminho ?? "/tarefas/77?aba=conversa"));
  return { app, pedidos };
}

const aba = (page: Page, nome: string | RegExp) => page.getByTestId("tarefa-trilho").getByRole("tab", { name: nome });
const conversa = (page: Page) => aba(page, /^Conversa|^Conversación|^Conversation/);
const linhas = (page: Page) => page.locator(".conversa-fio > li");
const semRolagemLateral = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
const busca = (page: Page) => page.getByRole("searchbox", { name: "Buscar na conversa" });

test("A-1: a terceira aba se chama 'Conversa, 26 comentários' e diz 26; as setas passam pelas três; ?aba=conversa abre nela", async ({ page, start }) => {
  await abre(page, start);
  await expect(conversa(page)).toHaveAccessibleName("Conversa, 26 comentários"); // 26 comentários em COM_26
  await expect(conversa(page)).toHaveAttribute("aria-selected", "true"); // ?aba=conversa
  await expect(conversa(page).locator(".aba-numero")).toHaveText("26"); // 26 comentários
  // a terceira aba: depois de Arquitetura e Spec
  const nomes = await page.getByTestId("tarefa-trilho").getByRole("tab").allTextContents();
  expect(nomes.length).toBe(3); // Arquitetura, Spec e Conversa
  // as setas passam pelas três abas: duas para a esquerda chegam na Arquitetura e duas para a direita voltam
  await conversa(page).press("ArrowLeft");
  await expect(aba(page, "Spec")).toHaveAttribute("aria-selected", "true");
  await aba(page, "Spec").press("ArrowLeft");
  await expect(aba(page, "Arquitetura")).toHaveAttribute("aria-selected", "true");
  await aba(page, "Arquitetura").press("ArrowRight");
  await aba(page, "Spec").press("ArrowRight");
  await expect(conversa(page)).toHaveAttribute("aria-selected", "true");
  // pixel 1 de 3: as abas começam na linha do título (a altura do título é de uma linha)
  const [trilho, titulo] = [await page.getByTestId("tarefa-trilho").boundingBox(), await page.getByRole("heading", { level: 1 }).boundingBox()];
  expect(Math.abs(trilho!.y - titulo!.y)).toBeLessThan(titulo!.height);
  expect(await semRolagemLateral(page)).toBe(true);
});

test("A-1 (sem ?aba=conversa): tarefa planejada abre na Spec e as outras na Arquitetura; a planejada sem SUPERVISOR abre a Conversa por clique, seta e endereço, e as setas pulam a Arquitetura desligada", async ({ page, start }) => {
  const { app } = await abre(page, start, { dados: tarefa("planned", []), caminho: "/tarefas/77" });
  await expect(aba(page, "Spec")).toHaveAttribute("aria-selected", "true"); // planejada abre na Spec
  await expect(aba(page, "Arquitetura")).toHaveAttribute("aria-disabled", "true"); // sem SUPERVISOR
  // por clique
  await conversa(page).click();
  await expect(conversa(page)).toHaveAttribute("aria-selected", "true");
  // por seta: da Conversa, a seta esquerda vai para a Spec; da Spec, a esquerda não chega na Arquitetura desligada
  await conversa(page).press("ArrowLeft");
  await expect(aba(page, "Spec")).toHaveAttribute("aria-selected", "true");
  await aba(page, "Spec").press("ArrowLeft");
  await expect(aba(page, "Spec")).toHaveAttribute("aria-selected", "true"); // não pula para a Arquitetura desligada
  await aba(page, "Spec").press("ArrowRight");
  await expect(conversa(page)).toHaveAttribute("aria-selected", "true");
  // por endereço
  await page.goto(app.url("/tarefas/77?aba=conversa"));
  await expect(conversa(page)).toHaveAttribute("aria-selected", "true");
});

test("nenhuma busca da conversa antes de a tarefa carregar; a conversa é pedida uma vez, quando a aba abre", async ({ page, start }) => {
  let solta!: () => void;
  const segura = new Promise<void>((r) => (solta = r));
  const { pedidos } = await abre(page, start, { segura });
  await page.waitForTimeout(500); // a tarefa segue presa: nenhum pedido da conversa (0)
  expect(pedidos.historias).toHaveLength(0);
  expect(pedidos.agile).toHaveLength(0);
  solta();
  await expect(conversa(page)).toHaveAccessibleName("Conversa, 26 comentários"); // 26 comentários
  expect(pedidos.historias).toHaveLength(1); // 1 pedido
  await expect.poll(() => pedidos.agile.length).toBe(1); // /api/agile, uma vez, quando a aba abre
  // trocar de aba e voltar não pede de novo
  await aba(page, "Spec").click();
  await conversa(page).click();
  await page.waitForTimeout(300); // dá tempo a um pedido extra (não deve haver)
  expect(pedidos.historias).toHaveLength(1); // ainda 1
  expect(pedidos.agile).toHaveLength(1); // ainda 1
});

test("A-2: um acontecimento de cada tipo aparece com autor e hora de Brasília; a soma bate com a do servidor", async ({ page, start }) => {
  const todos = [
    criada(0),
    com(BOT, 10, "Pronto para revisar."),
    situa(20, "planned", "in_progress", "Começou a trabalhar."),
    edita(30, "descricao", "antes", "depois"),
    liga(40, "execucao", "r1"),
    liga(50, "pr", "#7"),
  ]; // 6 acontecimentos, um de cada tipo: criada, comentário, situação, edição, execução e pull request
  await abre(page, start, { historia: () => historia(todos) });
  await expect(linhas(page)).toHaveCount(6); // 6 acontecimentos, nenhum agrupado
  await expect(page.getByRole("button", { name: /^Comentários/ })).toContainText("1"); // 1 comentário
  // hora de Brasília: 13:10Z é 10:10
  const primeiroComentario = page.locator(".conversa-fio time").filter({ hasText: "10:10" });
  await expect(primeiroComentario).toHaveAttribute("datetime", "2026-12-23T13:10:00Z"); // 10:10 de Brasília
  await expect(page.locator(".conversa-fio time")).toHaveCount(6); // uma hora em cada acontecimento
});

test("A-3: quatro edições viram '4 vezes'; cinco comentários do mesmo bot viram um botão de 5; 1.400 letras mostram dez linhas e o botão", async ({ page, start }) => {
  const acontecimentos = [
    ...[0, 1, 2, 3].map((m) => edita(m, "descricao", "antes", "depois")), // 4 edições, 1 min entre elas
    ...[100, 101, 102, 103, 104].map((m) => com(BOT, m, `Passo ${m} inventado.`)), // 5 comentários do mesmo bot
    com(BOT_B, 200, LONGO), // 1.400 letras
  ];
  await abre(page, start, { historia: () => historia(acontecimentos) });
  await expect(page.locator(".conversa-fio")).toContainText(", 4 vezes"); // 4 edições
  const botaoDeCinco = page.getByRole("button", { name: "5 comentários de Bot Inventado A" }); // 5 comentários
  await expect(botaoDeCinco).toBeVisible();
  await botaoDeCinco.click();
  await expect(page.locator(".conversa-fala")).toHaveCount(6); // 5 abertos e o de Bot Inventado B
  // o texto longo: dez linhas de 22 px são 220 px (pixel 2 de 3)
  const longo = page.locator(".texto-item.cortado").first();
  expect((await longo.boundingBox())!.height).toBe(220); // 10 linhas × 22 px
  await expect(page.getByRole("button", { name: "Mostrar tudo (1.400 letras)" })).toBeVisible(); // 1.400 letras
});

test("A-3 (45 acontecimentos): aparecem 20 e o botão diz 'Mostrar mais 20 de 45'; no fim, o botão mostra mais 20 e depois 5 de 45", async ({ page, start }) => {
  await abre(page, start, { historia: () => historia(COM_45) });
  await expect(linhas(page)).toHaveCount(20); // 20 de 45
  await expect(page.getByRole("button", { name: "Mostrar mais 20 de 45" })).toBeVisible(); // 45 − 20 = 25 faltam, mostra 20
  await page.getByRole("button", { name: "Mostrar mais 20 de 45" }).click();
  await expect(linhas(page)).toHaveCount(40); // 20 + 20
  await expect(page.getByRole("button", { name: "Mostrar mais 5 de 45" })).toBeVisible(); // 45 − 40 = 5 faltam
});

test("A-3 (comentário do dono): o texto longo dele tem 10 linhas de 24 px, são 240 px (pixel 2 de 3)", async ({ page, start }) => {
  await abre(page, start, { historia: () => historia([com(DONO, 0, LONGO)]) });
  const longo = page.locator(".conversa-fala[data-dono] .texto-item.cortado");
  await expect(longo).toHaveCount(1);
  expect((await longo.boundingBox())!.height).toBe(240); // 10 linhas × 24 px
});

test("A-4: 'Só os seus (3)' deixa três na tela, com o botão marcado", async ({ page, start }) => {
  const tres = [com(DONO, 0, "Minha primeira."), com(BOT, 10, "Do bot."), com(DONO, 20, "Minha segunda."), com(BOT, 30, "Outro bot."), com(DONO, 40, "Minha terceira.")];
  await abre(page, start, { historia: () => historia(tres) });
  await page.getByRole("button", { name: "Só os seus (3)" }).click(); // 3 falas do dono
  await expect(linhas(page)).toHaveCount(3); // 3 na tela
  await expect(page.getByRole("button", { name: "Só os seus (3)" })).toHaveAttribute("aria-pressed", "true");
});

test("A-4: o comentário do dono tem fundo próprio, diferente do de bot (medido antes do filtro)", async ({ page, start }) => {
  await abre(page, start, { historia: () => historia([com(DONO, 0, "Minha primeira."), com(BOT, 10, "Do bot.")]) });
  await expect(page.locator(".conversa-fala")).toHaveCount(2); // 2 falas na tela antes de medir as cores
  const [fundoDono, fundoBot] = await page.evaluate(() => [
    getComputedStyle(document.querySelector(".conversa-fala[data-dono] > div")!).backgroundColor,
    getComputedStyle(document.querySelector(".conversa-fala:not([data-dono]) > div")!).backgroundColor,
  ]);
  expect(fundoDono).not.toBe(fundoBot); // fundo próprio
});

test("A-5: a pergunta que espera você é a primeira coisa da aba, com as opções; a escolhida vem cheia e com o sinal", async ({ page, start }) => {
  const acontecimentos = [
    criada(0),
    com(BOT, 10, "Escolha a cor.", [{ texto: "Qual cor?", opcoes: ["Azul", "Verde", "Rosa"], escolhida: 1 }]), // escolhida: Verde (posição 1)
    com(BOT, 30, "Preciso de você.", [{ texto: "Publico agora?", opcoes: [], escolhida: null }]), // ainda sem resposta
  ];
  await abre(page, start, { dados: tarefa("needs_you"), historia: () => historia(acontecimentos, { estado: "needs_you" }) });
  const espera = page.locator(".conversa-espera");
  await expect(espera).toContainText("Espera você"); // 1 pergunta esperando
  await expect(espera).toContainText("Publico agora?");
  await expect(espera).toContainText("Responda no Orca, no item desta tarefa.");
  // a escolhida vem cheia e com o sinal de certo
  await expect(page.locator(".conversa-pergunta li[data-escolhida]")).toHaveText("Verde"); // 1 opção escolhida
  await expect(page.locator(".conversa-pergunta li[data-escolhida] svg")).toHaveCount(1); // 1 sinal de certo
  // primeira coisa da aba, pela ordem de exibição (CSS order): a espera vem antes da conversa
  const primeiro = await page.evaluate(() => {
    const els = [...document.querySelectorAll(".conversa-espera, .conversa-detalhes, .conversa-cartao")] as HTMLElement[];
    return els.sort((a, b) => Number(getComputedStyle(a).order) - Number(getComputedStyle(b).order))[0]!.className;
  });
  expect(primeiro).toContain("conversa-espera");
});

test("A-5 (celular): a espera continua a primeira coisa, antes dos detalhes e da conversa", async ({ page, start }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await abre(page, start, {
    dados: tarefa("needs_you"),
    historia: () => historia([com(BOT, 30, "Preciso de você.", [{ texto: "Publico agora?", opcoes: [], escolhida: null }])], { estado: "needs_you" }),
  });
  await expect(page.locator(".conversa-espera")).toContainText("Publico agora?");
  const primeiro = await page.evaluate(() => {
    const els = [...document.querySelectorAll(".conversa-espera, .conversa-detalhes, .conversa-cartao")] as HTMLElement[];
    return els.sort((a, b) => Number(getComputedStyle(a).order) - Number(getComputedStyle(b).order))[0]!.className;
  });
  expect(primeiro).toContain("conversa-espera"); // 1 primeiro item
});

test("A-6: buscar 'vaga' acha 'Vagas', 'VAGA' e 'vaga' (3 de 4), marca a palavra e mostra o texto inteiro; a ordem começa pelo mais novo e inverte num clique", async ({ page, start }) => {
  const acontecimentos = [
    com(BOT, 0, "Vagas abertas na Loja Aurora."),
    com(BOT_B, 10, "VAGA confirmada."),
    com(DONO, 20, "Outro assunto."),
    com(DONO, 30, "A vaga é só uma."),
  ]; // 4 falas, 3 com a palavra
  await abre(page, start, { historia: () => historia(acontecimentos) });
  await busca(page).fill("vaga");
  await expect(page.locator(".conversa-fala")).toHaveCount(3); // 3 de 4
  await expect(page.locator(".conversa mark")).toHaveCount(3); // 3 marcas
  await expect(page.locator(".conversa-fala").first()).toContainText("A vaga é só uma."); // o mais novo primeiro
  await page.getByRole("button", { name: "Mais recentes primeiro" }).click();
  await expect(page.locator(".conversa-fala").first()).toContainText("Vagas abertas na Loja Aurora."); // o mais antigo agora primeiro
});

test("A-7: <script>, javascript: e aspas ficam como letra; só http e https viram link (3); o endereço com ponto abre sem o ponto", async ({ page, start }) => {
  const acontecimentos = [
    com(BOT, 0, "<script>alert(1)</script> texto inventado"),
    com(BOT_B, 10, "Veja [x](javascript:alert(1)) e https://loja-aurora.invalido/vitrine e http://aurora.invalido/fila e ftp://aurora.invalido/x."),
    com(BOT, 20, "Endereço com ponto https://loja-aurora.invalido/final."),
  ]; // 3 endereços (https, http e ftp) e 1 com ponto no fim
  await abre(page, start, { historia: () => historia(acontecimentos) });
  await expect(page.locator(".conversa script")).toHaveCount(0); // 0 scripts
  await expect(page.getByText("<script>alert(1)</script>")).toBeVisible();
  await expect(page.locator('.conversa a[href^="javascript"]')).toHaveCount(0); // 0 javascript
  await expect(page.locator(".conversa a")).toHaveCount(3); // 3 links: vitrine, fila e final
  await expect(page.locator('.conversa a[href^="ftp"]')).toHaveCount(0); // ftp não vira link
  await expect(page.getByRole("link", { name: "https://loja-aurora.invalido/final" })).toHaveAttribute("href", "https://loja-aurora.invalido/final"); // sem o ponto
  await expect(page.getByRole("link", { name: "https://loja-aurora.invalido/vitrine" })).toHaveAttribute("target", "_blank");
});

test("A-7 (tabela e anexo): tabela de 4 colunas corre de lado na própria moldura; o anexo mostra só o nome do arquivo", async ({ page, start }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  const acontecimentos = [
    com(BOT, 0, "| Item | Preço | Estoque | Local |\n|---|---|---|---|\n| Pão | 1 | 2 | Balcão |"), // tabela de 4 colunas
    com(BOT_B, 10, "@/home/voce-inventada/agent-session-attachments/ab12/print-vitrine.png"), // anexo: só a linha do arquivo
  ];
  await abre(page, start, { historia: () => historia(acontecimentos) });
  const tabela = page.locator(".conversa table").first();
  await expect(tabela.locator("tr").first().locator(":scope > *")).toHaveCount(4); // 4 colunas
  // a própria tabela tem a rolagem; a página não rola para o lado (0 de largura extra)
  expect(await tabela.evaluate((t) => getComputedStyle(t).overflowX)).toBe("auto");
  expect(await semRolagemLateral(page)).toBe(true);
  // o anexo: só o nome do arquivo, sem o caminho
  await expect(page.locator(".conversa-imagens")).toContainText("print-vitrine.png, no Orca");
  expect(await page.locator(".conversa").innerText()).not.toContain("/home/");
});

test("A-8: pontos com a conta e o motivo, 'Ainda sem épico' sem épico, e cinco pull requests mostram três e 'Mostrar os 5'", async ({ page, start }) => {
  const prs = [11, 12, 13, 14, 15].map((n) => ({ numero: n, url: `https://github.invalido/loja-aurora/pull/${n}`, titulo: `Vitrine inventada ${n}` }));
  await abre(page, start, {
    historia: () => historia(COM_26, { prs }),
    agile: agile({ historias: [{ ...agile().historias[0], epico: null }] }),
  });
  await expect(page.locator(".conversa-detalhes")).toContainText("medido: 4 partes, 57 min cada, em média"); // 1 + 3 = 4 partes
  await expect(page.locator(".conversa-detalhes")).toContainText("Ainda sem épico");
  await expect(page.locator('.conversa-detalhes a[href*="github.invalido"]')).toHaveCount(3); // 3 de 5
  await expect(page.getByRole("button", { name: "Mostrar os 5" })).toBeVisible(); // 5 pull requests
});

test("A-9: com a aba aberta, com busca e com filtros, a página só faz pedidos de leitura (GET)", async ({ page, start }) => {
  const metodos: string[] = [];
  page.on("request", (r) => { if (r.url().includes("/api/")) metodos.push(r.method()); });
  await abre(page, start, { historia: () => historia(COM_26) });
  await expect(conversa(page)).toHaveAccessibleName("Conversa, 26 comentários"); // 26 comentários
  await busca(page).fill("comentário");
  await page.getByRole("button", { name: "Só os seus" }).click();
  await page.getByRole("button", { name: "Mais recentes primeiro" }).click();
  await page.getByRole("button", { name: /^Histórico/ }).click();
  await expect(metodos.length).toBeGreaterThan(0); // pelo menos um pedido
  expect(metodos.every((m) => m === "GET")).toBe(true); // todos GET
});

test("A-10: comentário que chega com a aba aberta aparece sozinho; o texto aberto continua aberto; o limite cresce de 20 para 21", async ({ page, start }) => {
  await page.clock.install({ time: new Date(BASE + 300 * 60_000) }); // relógio fixo para o aviso ao vivo
  const longo = com(BOT, 250, LONGO); // o mais novo dos 26, com 1.400 letras
  const base = [...COM_26.slice(0, 25), longo];
  let atual = historia(base);
  await abre(page, start, { historia: () => atual });
  await expect(linhas(page)).toHaveCount(20); // 20 mostradas de 26
  await page.getByRole("button", { name: "Mostrar tudo (1.400 letras)" }).click(); // abre o texto longo
  await expect(page.getByRole("button", { name: "Mostrar menos" })).toBeVisible();
  // chega um comentário novo com a aba aberta
  atual = historia([...base, com(BOT_B, 260, "Chegou agora.")]); // 27 comentários
  await page.clock.runFor(10_000); // o aviso ao vivo pede de novo a cada 10 s
  await expect(page.getByText("Chegou agora.")).toBeVisible();
  await expect(linhas(page)).toHaveCount(21); // 20 + 1 que chegou
  await expect(page.getByRole("button", { name: "Mostrar menos" })).toBeVisible(); // o texto aberto segue aberto
  await expect(page.getByRole("button", { name: "Mostrar mais 6 de 27" })).toBeVisible(); // 27 − 21 = 6 faltam
});

// Quatro casos cobrem as três larguras, os dois temas e os três idiomas sem multiplicar (3 × 2 × 3 = 18).
for (const [largura, tema, idioma] of [[1272, "dark", "pt"], [984, "light", "es"], [390, "light", "en"], [390, "dark", "pt"]] as const) {
  test(`A-11: ${largura} px, ${tema}, ${idioma}: nada rola para o lado; contraste e nomes de botão sem violação; o texto dos comentários segue igual`, async ({ page, start }) => {
    await page.setViewportSize({ width: largura, height: 800 });
    await abre(page, start, { tema, idioma, historia: () => historia(COM_26.slice(0, 3)) });
    await expect(conversa(page)).toBeVisible();
    expect(await semRolagemLateral(page)).toBe(true); // 0 px de largura extra
    // contraste 4,5:1 ou mais, todo botão com nome, todo link com nome (0 violações)
    const achados = await new AxeBuilder({ page }).include(".conversa").withRules(["color-contrast", "button-name", "link-name"]).analyze();
    expect(achados.violations).toEqual([]); // 0 violações
    // o texto dos comentários é o de quem escreveu, em qualquer idioma
    await expect(page.getByText("Comentário inventado 1.")).toBeVisible(); // 1 comentário, texto igual ao do Orca
  });
}
