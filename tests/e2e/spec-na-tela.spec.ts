// F64 folha spec-na-tela: a aba Spec da página da tarefa (R-6 a R-9, A-4 a A-6, A-8). Toda spec aqui é INVENTADA.
// A resposta da rota é montada com o leitor de verdade (src/lib/spec.ts): a tela recebe a mesma forma do servidor.
import AxeBuilder from "@axe-core/playwright";
import { mkdtempSync } from "node:fs";
import { registerHooks } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Page } from "@playwright/test";
import { gravaSpec } from "../unit/spec-fixture";
import { expect, test } from "./app";
import { grupo } from "./imagem";

// o leitor alcança as tabelas de idioma, que importam .json sem atributo: o Next aceita, e o Node do Playwright pede `type: json`
registerHooks({ load: (url, contexto, segue) => segue(url, url.endsWith(".json") ? { ...contexto, importAttributes: { type: "json" } } : contexto) });
const { lerSpec } = await import("../../src/lib/spec");

test.use({ viewport: { width: 1248, height: 790 } });

const PALAVRAS = "Quero ler a spec da Loja Aurora aqui mesmo.";
const RESUMO = "Resumo inventado da tarefa, para quem ainda não tem spec.";
const NOMES = ["Pedido", "Objetivo", "Escopo", "Requisitos", "Critérios de aceite", "Partes e prazo", "Decisões", "Referências", "Versões"];

type Texto = { titulo?: string; versao?: number; arquivo?: number; objetivo?: string; frase?: string; palavras?: string; anexo?: string };
/** 60 requisitos (o primeiro com quatro citações), uma tabela e o anexo. */
const texto = ({ titulo = "Vitrine nova da Loja Aurora", versao = 4, objetivo = "Mostrar a vitrine inventada.", frase = "mostrar o item 1", palavras = PALAVRAS, anexo = "" }: Texto = {}) =>
  [
    `# ${titulo}`, "",
    "- **Tarefa:** 77", `- **Versão:** ${versao}`, "- **Data:** 23/12/2026 23:27", "- **Autor:** Autor inventado", "- **Factory:** Loja Aurora",
    "- **Pontos:** 8", "- **Prazo:** 1 h previstas, teto de 2 h", "- **Risco:** nenhum", "",
    'Como ler: **P** é palavra sua, **D** é decisão nossa, **F** é fonte. "DEVE" é obrigação.', "",
    "## 1. Pedido", `- **P1** · você, 23/12/2026 22:27, chat de teste, com o endereço \`/tarefas/261\`: "${palavras}"`, '- **P2** · você, 23/12/2026 22:30, chat de teste: "E no celular também."', "",
    "## 2. Objetivo", objetivo, "",
    "## 3. Escopo", "Dentro: a vitrine. Fora: o caixa.", "",
    "## 4. Requisitos", "**A vitrine**",
    `- **R-1.** A loja **DEVE** ${frase}. [P1, D1, F1, P2] Prova: A-1.`,
    ...Array.from({ length: 59 }, (_, i) => `- **R-${i + 2}.** A loja **NÃO DEVE** esconder o item ${i + 2}. [P1] Prova: A-2.`), "",
    "## 5. Critérios de aceite", "- **A-1.** A vitrine abre.", "- **A-2.** Nenhum item some.", "",
    "## 6. Partes e prazo", "| Parte | O que entrega |", "|---|---|", "| vitrine | a lista inventada de itens da loja, com nome, preço inventado e a foto de cada um deles |", "",
    "## 7. Decisões", "- **D1** · 23/12/2026: a vitrine mostra sessenta itens.", "",
    "## 8. Referências", "- **F1** · medida, 23/12/2026 22:59: a loja inventada tem sessenta itens.", "",
    "## 9. Versões", "- **v2** · 23/12/2026: segunda.", "",
    "## Anexo técnico, para os agentes", "Detalhe inventado só para os agentes.", "", anexo, "",
  ].join("\n");

// o número do arquivo (1 e 2) é diferente do número da ficha (3 e 4); em São Paulo, 23/12 20:10 e 24/12 03:44
const VERSOES = [{ n: 1, data: "2026-12-23T23:10:00Z" }, { n: 2, data: "2026-12-24T06:44:00Z" }];
const resposta = (o: Texto = {}) => {
  const lida = lerSpec(texto(o));
  if (lida.tipo !== "spec") throw new Error("a spec inventada saiu do formato");
  return { ...lida, versao: o.arquivo ?? 2, versoes: VERSOES };
};

const tarefa = (estado: string, despachos: ReturnType<typeof grupo>[], over: Record<string, unknown> = {}) => ({
  tarefa: {
    numero: 77, titulo: "Vitrine da loja", resumo: RESUMO, estado, bot: "bot-a", criadaEm: "2026-12-22T12:00:00Z", atualizadaEm: "2026-12-22T15:00:00Z", despachos,
    execucoes: [] as number[], total: { tokens: { input: 0, output: 0, cacheWriteShort: 0, cacheWriteLong: 0, cacheRead: 0, total: 0 }, nanoUsd: null, missing: 0, calls: 0, startedAt: null, endedAt: null, durationMs: null, agents: 0 }, ...over,
  },
  despachos,
});
const SEM_CONVERSA = () => [grupo(1, null)];

type Cena = { spec?: unknown; status?: number; dados?: ReturnType<typeof tarefa>; caminho?: string; registro?: string };
/** Sobe o servidor com um registro de specs vazio (nunca o da máquina) e troca as duas rotas pela cena. */
const abre = async (page: Page, start: any, cena: Cena = {}) => {
  const c = { spec: resposta() as unknown, status: 200, dados: tarefa("in_progress", SEM_CONVERSA()), pedidos: [] as string[], caminho: "/tarefas/77", ...cena };
  const app = await start({ env: { FACTORY_SPECS_DIR: c.registro ?? mkdtempSync(join(tmpdir(), "obs-spec-")) } });
  await page.route("**/api/tarefas/77", (r) => r.fulfill({ json: c.dados }));
  if (!c.registro)
    await page.route("**/api/tarefas/77/spec*", (r) => {
      c.pedidos.push(new URL(r.request().url()).search);
      return r.fulfill({ status: c.status, json: c.spec as object });
    });
  await page.goto(app.url(c.caminho));
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Vitrine da loja");
  return { app, c };
};

const aba = (page: Page, nome: string) => page.getByTestId("tarefa-trilho").getByRole("tab", { name: nome });
const doc = (page: Page) => page.getByTestId("spec-doc");
const requisito = (page: Page, id: string) => page.locator(`[data-testid="spec-requisito"][id="${id}"]`);
const selo = (page: Page, nome: string) => requisito(page, "R-1").getByRole("button", { name: nome });
const semRolagemLateral = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

test("SN-1: planejada sem SUPERVISOR abre na Spec, com a Arquitetura desligada; sem spec, diz que não tem e mostra o resumo", async ({ page, start }) => {
  await abre(page, start, { spec: { tipo: "nenhuma" }, dados: tarefa("planned", []) });
  await expect(aba(page, "Spec")).toHaveAttribute("aria-selected", "true");
  await expect(aba(page, "Arquitetura")).toHaveAttribute("aria-disabled", "true");
  await expect(aba(page, "Arquitetura")).toHaveAttribute("title", "A arquitetura aparece quando o SUPERVISOR for chamado.");
  await expect(aba(page, "Spec")).toHaveAttribute("data-falta", "true");
  await expect(page.getByText("Esta tarefa ainda não tem spec.")).toBeVisible();
  await expect(page.getByTestId("tarefa-resumo")).toContainText(RESUMO);
  await expect(page.getByTestId("tarefa-espera")).toContainText(/Na fila desde/);
  // sem spec, o resumo usa a mesma coluna de 720 px do documento
  expect(Math.abs((await doc(page).boundingBox())!.width - 720)).toBeLessThanOrEqual(2);
  expect(Math.abs((await page.getByTestId("tarefa-resumo").boundingBox())!.width - 720)).toBeLessThanOrEqual(2);
  await aba(page, "Arquitetura").click({ force: true });
  await aba(page, "Spec").press("ArrowLeft");
  await expect(aba(page, "Spec")).toHaveAttribute("aria-selected", "true");
});

test("SN-2: em qualquer situação a spec está inteira a um clique; planejada abre nela e as outras na arquitetura", async ({ page, start }) => {
  const { app, c } = await abre(page, start);
  for (const estado of ["planned", "in_progress", "needs_you", "waiting", "done", "canceled"]) {
    c.dados = tarefa(estado, SEM_CONVERSA());
    await page.goto(app.url("/tarefas/77"));
    await expect(aba(page, estado === "planned" ? "Spec" : "Arquitetura"), estado).toHaveAttribute("aria-selected", "true");
    if (estado === "planned") {
      await page.goto(app.url("/tarefas/77?aba=arquitetura"));
      await expect(aba(page, "Arquitetura"), "o endereço vence a aba padrão").toHaveAttribute("aria-selected", "true");
      await page.goto(app.url("/tarefas/77?aba=spec"));
    }
    await expect(aba(page, "Arquitetura"), estado).not.toHaveAttribute("aria-disabled", "true");
    if (estado !== "planned") await aba(page, "Spec").click();
    await expect(doc(page).getByTestId("spec-secao"), estado).toHaveCount(9);
    await expect(doc(page).getByTestId("spec-requisito"), estado).toHaveCount(60);
  }
  await expect(aba(page, "Spec")).not.toHaveAttribute("data-falta", "true");
  for (const [i, nome] of NOMES.entries()) await expect(doc(page).getByTestId("spec-secao").nth(i).getByRole("heading").first()).toContainText(nome);
  const ficha = page.getByTestId("spec-ficha");
  await expect(ficha, "o número da ficha, não o do arquivo").toContainText(/Versão\s*4/);
  for (const t of ["23/12/2026 23:27", "Autor inventado", "Loja Aurora", "1 h previstas, teto de 2 h", "nenhum"]) await expect(ficha).toContainText(t);
  await expect(doc(page)).toContainText("Vitrine nova da Loja Aurora");
  await expect(page.getByText("Detalhe inventado só para os agentes.")).toBeHidden();
  await page.getByText("Anexo técnico, para os agentes").click();
  await expect(page.getByText("Detalhe inventado só para os agentes.")).toBeVisible();
  await expect(page.getByTestId("tarefa-resumo"), "com spec o resumo não se repete").toHaveCount(0);
});

test("SN-3: ?aba=spec e ?spec=R-60 abrem no lugar certo, com a citação aberta; cada requisito tem o próprio link", async ({ page, start }) => {
  const { app } = await abre(page, start, { caminho: "/tarefas/77?spec=R-60" });
  await expect(aba(page, "Spec")).toHaveAttribute("aria-selected", "true");
  await expect(requisito(page, "R-60")).toBeInViewport();
  await expect(requisito(page, "R-60").getByRole("button", { name: "Dono · P1" })).toHaveAttribute("aria-expanded", "true");
  await expect(requisito(page, "R-60").getByRole("link", { name: "R-60", exact: true })).toHaveAttribute("href", /\?spec=R-60$/);
  await page.goto(app.url("/tarefas/77?aba=spec"));
  await expect(doc(page)).toBeVisible();
  await page.goto(app.url("/tarefas/77?spec=%3Cscript%3E"));
  await expect(doc(page), "endereço de requisito que não existe abre a spec no alto").toBeVisible();
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  await page.goto(app.url("/tarefas/77?aba=xyz"));
  await expect(aba(page, "Arquitetura"), "valor desconhecido abre como hoje").toHaveAttribute("aria-selected", "true");
  const historico = await page.evaluate(() => history.length);
  await aba(page, "Spec").click();
  await expect(page).toHaveURL(/\/tarefas\/77\?aba=spec$/);
  await aba(page, "Arquitetura").click();
  await expect(page).toHaveURL(/\/tarefas\/77\?aba=arquitetura$/);
  expect(await page.evaluate(() => history.length), "troca de aba não cria página no Voltar").toBe(historico);
});

test("SN-4: os três tipos de citação abrem embaixo do requisito, com mouse e teclado; Esc fecha e devolve o foco", async ({ page, start }) => {
  await abre(page, start, { caminho: "/tarefas/77?aba=spec" });
  const citacao = requisito(page, "R-1").getByTestId("spec-citacao");
  await expect(citacao).toHaveCount(0);
  const dono = selo(page, "Dono · P1");
  await dono.click();
  await expect(dono).toHaveAttribute("aria-expanded", "true");
  await expect(citacao).toContainText(PALAVRAS);
  await expect(citacao).toContainText("você, 23/12/2026 22:27, chat de teste");
  expect((await citacao.boundingBox())!.y, "embaixo dos selos").toBeGreaterThanOrEqual((await dono.boundingBox())!.y + (await dono.boundingBox())!.height - 1);
  const decisao = selo(page, "Nossa decisão · D1");
  await decisao.focus();
  await page.keyboard.press("Enter");
  await expect(citacao).toHaveCount(2);
  await expect(citacao.filter({ hasText: "a vitrine mostra sessenta itens" })).toContainText("Pode mudar quando você quiser.");
  const fonte = selo(page, "Fonte · F1");
  await fonte.focus();
  await page.keyboard.press("Space");
  await expect(citacao).toHaveCount(3);
  await expect(citacao.filter({ hasText: "a loja inventada tem sessenta itens" })).toContainText("medida, 23/12/2026 22:59");
  await page.keyboard.press("Escape");
  await expect(fonte).toHaveAttribute("aria-expanded", "false");
  await expect(fonte).toBeFocused();
  await expect(citacao).toHaveCount(2);
  await dono.click();
  await expect(dono).toHaveAttribute("aria-expanded", "false");
  await expect(citacao).toHaveCount(1);
});

test("SN-5: os três selos se distinguem sem cor (cheio, contorno, cinza) e pela palavra; a 390 fica a letra com o número", async ({ page, start }) => {
  await abre(page, start, { caminho: "/tarefas/77?aba=spec" });
  const estilo = (nome: string) => selo(page, nome).evaluate((e) => { const s = getComputedStyle(e); return { fundo: s.backgroundColor, borda: s.borderTopStyle, cor: s.borderTopColor }; });
  const [p, d, f] = [await estilo("Dono · P1"), await estilo("Nossa decisão · D1"), await estilo("Fonte · F1")];
  const vazio = "rgba(0, 0, 0, 0)";
  expect(d.fundo, "decisão: só contorno").toBe(vazio);
  expect(d.borda).toBe("solid");
  expect(d.cor).not.toBe(vazio);
  expect(p.fundo, "dono: cheio").not.toBe(vazio);
  expect(f.fundo, "fonte: cinza").not.toBe(vazio);
  expect(f.fundo).not.toBe(p.fundo);
  await expect(selo(page, "Nossa decisão · D1")).toContainText("Nossa decisão · D1");
  await page.setViewportSize({ width: 390, height: 844 });
  for (const nome of ["Dono · P1", "Nossa decisão · D1", "Fonte · F1"]) {
    const b = (await selo(page, nome).boundingBox())!;
    expect(b.width, nome).toBeLessThanOrEqual(64);
  }
});

test("SN-6: <script>, link javascript: e 200 mil letras aparecem como texto, sem executar e sem travar", async ({ page, start }) => {
  const roda = "<script>window.__executou=1</script>";
  const link = "[clique](javascript:window.__executou=2)";
  const comprido = "a".repeat(200_000);
  let dialogos = 0;
  page.on("dialog", (d) => (dialogos++, void d.dismiss()));
  await page.setViewportSize({ width: 390, height: 844 });
  await abre(page, start, { caminho: "/tarefas/77?aba=spec", spec: resposta({ titulo: roda, objetivo: `${link} ${comprido}`, frase: `mostrar ${roda} ${link}`, palavras: roda }) });
  await expect(requisito(page, "R-1")).toContainText(`${roda} ${link}`);
  await selo(page, "Dono · P1").click();
  await expect(requisito(page, "R-1").getByTestId("spec-citacao")).toContainText(roda);
  expect((await doc(page).getByTestId("spec-secao").nth(1).textContent())!.length).toBeGreaterThan(200_000);
  await expect(doc(page)).toContainText("[clique](javascript:");
  await expect(page.locator('main a[href^="javascript:" i]')).toHaveCount(0);
  await expect(page.locator("main script")).toHaveCount(0);
  expect(await page.evaluate(() => (window as any).__executou)).toBeUndefined();
  expect(dialogos).toBe(0);
  expect(await semRolagemLateral(page), "sem rolagem lateral").toBe(true);
});

test("SN-7: a prova leva ao critério, a referência diz quem a cita, e a tabela aparece como tabela", async ({ page, start }) => {
  await abre(page, start, { caminho: "/tarefas/77?aba=spec" });
  await requisito(page, "R-1").getByRole("link", { name: "prova A-1" }).click();
  await expect(page.locator('[id="A-1"]')).toBeInViewport();
  const abertura = page.getByTestId("spec-abertura");
  await expect(abertura).toContainText("Como ler");
  await expect(abertura).toHaveCSS("font-size", "12px");
  // o cabeçalho da fonte, na lista da seção e dentro do requisito: a crase vira código
  await selo(page, "Dono · P1").click();
  const cabecas = [
    doc(page).getByTestId("spec-secao").nth(0).locator(".spec-cabeca").first(),
    requisito(page, "R-1").getByTestId("spec-citacao").locator(".spec-cabeca").first(),
  ];
  for (const cabeca of cabecas) {
    await expect(cabeca.locator("code")).toHaveText("/tarefas/261");
    await expect(cabeca).not.toContainText("`");
  }
  const fontes = doc(page).getByTestId("spec-secao").nth(7);
  await expect(fontes).toContainText("Citada por");
  await fontes.getByRole("link", { name: "R-1", exact: true }).click();
  await expect(requisito(page, "R-1")).toBeInViewport();
  const tabela = doc(page).getByRole("table");
  await expect(tabela.getByRole("columnheader")).toHaveText(["Parte", "O que entrega"]);
  await expect(tabela.getByRole("row")).toHaveCount(2);
  await expect(doc(page)).not.toContainText("|---");
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await semRolagemLateral(page), "a tabela não alarga a página").toBe(true);
  await expect(abertura).toBeVisible();
});

test("SN-8: coluna de 720 com índice fixo a 1248; índice recolhido a 984 e 390; ficha em 4, 2 e 1 colunas", async ({ page, start }) => {
  await abre(page, start, { caminho: "/tarefas/77?aba=spec" });
  const colunas = () => page.getByTestId("spec-ficha").evaluate((e) => getComputedStyle(e).gridTemplateColumns.split(" ").length);
  const largura = async () => (await doc(page).boundingBox())!.width;
  const indice = page.getByTestId("spec-indice");
  await expect(doc(page)).toBeVisible();
  expect(Math.abs((await largura()) - 720), "720 a 1248").toBeLessThanOrEqual(2);
  expect(await colunas()).toBe(4);
  const i = (await indice.boundingBox())!;
  expect(Math.abs(i.width - 200)).toBeLessThanOrEqual(2);
  expect(i.x + i.width, "índice à esquerda do documento").toBeLessThanOrEqual((await doc(page).boundingBox())!.x);
  await indice.getByRole("link", { name: /Decisões/ }).click();
  await expect(doc(page).getByTestId("spec-secao").nth(6)).toBeInViewport();
  const y = (await indice.boundingBox())!.y;
  expect(y, "índice grudado no alto").toBeGreaterThanOrEqual(0);
  expect(y).toBeLessThanOrEqual(40);
  for (const [w, h, ficha, doclargura] of [[984, 662, 2, 720], [390, 844, 1, 358]] as const) {
    await page.setViewportSize({ width: w, height: h });
    await page.evaluate(() => window.scrollTo(0, 0));
    expect(Math.abs((await largura()) - doclargura), `largura a ${w}`).toBeLessThanOrEqual(2);
    expect(await colunas(), `ficha a ${w}`).toBe(ficha);
    expect(await semRolagemLateral(page), `sem rolagem lateral a ${w}`).toBe(true);
    const botao = indice.getByText("Seções (9)");
    expect((await indice.locator("summary").boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await botao.click();
    const linha = indice.getByRole("link", { name: /Requisitos/ });
    expect((await linha.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await linha.click();
    await expect(doc(page).getByTestId("spec-secao").nth(3).getByRole("heading").first()).toBeInViewport();
    await expect(linha).toBeHidden();
  }
});

test("SN-9: tarefa antiga com spec só nas partes lista as partes, e cada uma abre; sem assinatura não ganha data", async ({ page, start }) => {
  const parte = (folha: string, titulo: string, assinada: boolean, linha: string) => ({
    folha, titulo, assinadaEm: assinada ? "2026-12-20T10:00:00Z" : null, por: assinada ? "supervisor:Horta" : null, blocos: [{ tipo: "paragrafo", linhas: [[{ tipo: "texto", texto: linha }]] }],
  });
  await abre(page, start, { caminho: "/tarefas/77?aba=spec", spec: { tipo: "partes", partes: [parte("T-1", "Parte da vitrine", true, "Texto inventado da vitrine."), parte("T-2", "Parte do caixa", false, "Texto inventado do caixa.")] } });
  await expect(page.getByText("Esta tarefa não teve uma spec única. Ela tem a spec de cada parte.")).toBeVisible();
  const partes = page.getByTestId("spec-parte");
  await expect(partes).toHaveCount(2);
  await expect(partes.nth(0)).toContainText("supervisor:Horta");
  await expect(partes.nth(0)).toContainText("20/12/2026");
  await expect(partes.nth(1)).toContainText("sem assinatura");
  await expect(partes.nth(1)).not.toContainText(/\d\d\/\d\d/);
  await expect(aba(page, "Spec")).not.toHaveAttribute("data-falta", "true");
  await partes.nth(1).click();
  await expect(page.getByText("Parte 2 de 2")).toBeVisible();
  await expect(doc(page)).toContainText("Texto inventado do caixa.");
  await page.getByRole("button", { name: "Voltar às partes" }).click();
  await expect(partes).toHaveCount(2);
});

test("SN-10: spec anterior ao formato avisa que é de antes dele e mostra o texto", async ({ page, start }) => {
  const titulo = "Antiga ".repeat(19).trim();
  await abre(page, start, {
    caminho: "/tarefas/77?aba=spec",
    spec: { tipo: "livre", versao: 1, versoes: VERSOES.slice(0, 1), blocos: [{ tipo: "titulo", linhas: [[{ tipo: "texto", texto: titulo }]] }, { tipo: "paragrafo", linhas: [[{ tipo: "texto", texto: "Texto antigo inventado." }]] }] },
  });
  await expect(page.getByText("Spec anterior ao formato de 23/12/2026.")).toBeVisible();
  await expect(doc(page)).toContainText("Texto antigo inventado.");
  await expect(doc(page)).toContainText(titulo);
});

test("SN-11: se a spec não pode ser lida, a aba diz isso e mostra o resumo, e a arquitetura segue", async ({ page, start }) => {
  await abre(page, start, { status: 503, spec: { erro: "nao_consegui_ler" } });
  await expect(page.getByTestId("despacho")).toHaveCount(1);
  await aba(page, "Spec").click();
  await expect(page.getByText("Não consegui ler a spec.")).toBeVisible();
  await expect(page.getByTestId("tarefa-resumo")).toContainText(RESUMO);
  await expect(aba(page, "Spec")).not.toHaveAttribute("data-falta", "true");
});

test("SN-12: versão nova aparece quando a aba volta à frente, sem perder o lugar; as antigas abrem em Versões", async ({ page, start }) => {
  const { c } = await abre(page, start, { caminho: "/tarefas/77?aba=spec" });
  await expect(doc(page)).toContainText("Vitrine nova da Loja Aurora");
  await page.evaluate(() => window.scrollTo(0, 600));
  c.spec = resposta({ titulo: "Vitrine revista da Loja Aurora" });
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await expect(doc(page)).toContainText("Vitrine revista da Loja Aurora");
  expect(Math.abs((await page.evaluate(() => window.scrollY)) - 600)).toBeLessThanOrEqual(2);
  c.spec = resposta({ titulo: "Primeira vitrine", versao: 3, arquivo: 1 });
  await expect(page.getByRole("button", { name: "Versão de 24/12/2026 03:44", exact: true })).toBeVisible();
  await expect(doc(page).getByRole("button", { name: /^Versão \d+$/ })).toHaveCount(0);
  await page.getByRole("button", { name: "Versão de 23/12/2026 20:10", exact: true }).click();
  await expect(doc(page)).toContainText("Primeira vitrine");
  expect(c.pedidos.at(-1)).toBe("?versao=1");
});

test("SN-13: quem lê a spec não é jogado para a arquitetura quando o SUPERVISOR chega", async ({ page, start }) => {
  await page.addInitScript(() => {
    const w = window as any;
    w.__fontes = [];
    w.EventSource = class extends EventTarget { constructor() { super(); w.__fontes.push(this); } close() {} };
  });
  await page.clock.install();
  const { c } = await abre(page, start, { dados: tarefa("planned", []) });
  await expect(doc(page)).toBeVisible();
  c.dados = tarefa("in_progress", SEM_CONVERSA());
  await page.evaluate(() => (window as any).__fontes.at(-1).dispatchEvent(Object.assign(new Event("change"), { data: JSON.stringify({ ts: "t1", runIds: [1] }) })));
  await page.clock.runFor(11_000);
  await expect(page.getByTestId("tarefa-estado")).toContainText("Em andamento");
  await expect(aba(page, "Spec")).toHaveAttribute("aria-selected", "true");
  await expect(doc(page)).toBeVisible();
});

test("SN-14: em inglês e espanhol os rótulos e a data da versão mudam e o texto da spec fica como foi escrito", async ({ page, context, start }) => {
  const { app } = await abre(page, start);
  await context.addCookies([{ name: "obs-idioma-escolhido", value: "en", url: new URL("/", app.url("/")).href }]);
  await page.goto(app.url("/tarefas/77?aba=spec"));
  await expect(doc(page).getByTestId("spec-secao").nth(4).getByRole("heading").first()).toContainText("Acceptance criteria");
  await expect(selo(page, "Owner · P1")).toBeVisible();
  await expect(requisito(page, "R-1")).toContainText("A loja DEVE mostrar o item 1.");
  await expect(page.getByRole("button", { name: "Version from 12/24/2026 03:44", exact: true })).toBeVisible();
  await context.addCookies([{ name: "obs-idioma-escolhido", value: "es", url: new URL("/", app.url("/")).href }]);
  await page.goto(app.url("/tarefas/77?aba=spec"));
  await expect(page.getByRole("button", { name: "Versión del 24/12/2026 03:44", exact: true })).toBeVisible();
});

for (const tema of ["dark", "light"] as const)
  test(`SN-15: contraste da spec, com as três citações abertas, no tema ${tema}`, async ({ browser, start }) => {
    const context = await browser.newContext({ viewport: { width: 1248, height: 790 }, colorScheme: tema });
    const page = await context.newPage();
    await abre(page, start, { caminho: "/tarefas/77?aba=spec" });
    for (const nome of ["Dono · P1", "Nossa decisão · D1", "Fonte · F1"]) await selo(page, nome).click();
    const { violations, passes } = await new AxeBuilder({ page }).include('[data-testid="spec-doc"]').withRules(["color-contrast"]).analyze();
    expect(passes.length, "axe avaliou texto").toBeGreaterThan(0);
    expect(violations.flatMap((v) => v.nodes.map((x) => x.html.slice(0, 120)))).toEqual([]);
    await context.close();
  });

test("SN-16: com o servidor de verdade, a spec registrada em FACTORY_SPECS_DIR aparece na aba", async ({ page, start }) => {
  const registro = mkdtempSync(join(tmpdir(), "obs-registro-"));
  gravaSpec(registro, 77, 1, texto());
  await abre(page, start, { registro, caminho: "/tarefas/77?spec=R-1" });
  await expect(doc(page)).toContainText("Vitrine nova da Loja Aurora");
  await expect(requisito(page, "R-1")).toBeInViewport();
});

test("SN-17: código no negrito e bloco entre crases saem como código; o título igual ao da tarefa não se repete; os pontos vão no círculo", async ({ page, start }) => {
  const codigo = "const  a = 1;\n## fica aqui\n- e aqui";
  await abre(page, start, {
    caminho: "/tarefas/77?aba=spec",
    spec: resposta({ titulo: "Vitrine da loja", objetivo: "**A parte `vitrine` primeiro** e o resto depois.", anexo: `\`\`\`ts\n${codigo}\n\`\`\`` }),
  });
  await expect(doc(page).locator("strong code")).toHaveText("vitrine");
  const bloco = doc(page).locator("pre");
  await expect(bloco).toHaveCount(1);
  expect(await bloco.textContent(), "espaços e linhas como foram escritos").toBe(codigo);
  await expect(bloco, "quem usa o teclado também rola").toHaveAttribute("tabindex", "0");
  await expect(doc(page)).not.toContainText("`");
  await expect(doc(page), "o título já está no alto da página").not.toContainText("Vitrine da loja");
  const pontos = page.getByTestId("spec-pontos");
  await expect(pontos).toHaveText("8 pontos");
  const circulo = await pontos.locator("span").first().evaluate((e) => {
    const s = getComputedStyle(e), b = e.getBoundingClientRect();
    return { texto: e.textContent, borda: s.borderTopStyle, raio: s.borderTopLeftRadius, w: b.width, h: b.height };
  });
  expect(circulo).toEqual({ texto: "8", borda: "dashed", raio: "50%", w: 24, h: 24 });
});

test("SN-18: o número do requisito não empurra a linha, e os links de 'Citada por' são alvos separados por 8 px, sem vírgula", async ({ page, start }) => {
  const frase = "mostrar nome, preço e foto de cada item da vitrine, sem esconder nenhum deles quando a lista passa da primeira tela";
  await abre(page, start, { caminho: "/tarefas/77?aba=spec", spec: resposta({ frase }) });
  for (const [w, alvo] of [[390, 44], [1248, 24]] as const) {
    await page.setViewportSize({ width: w, height: 844 });
    const linhas = await requisito(page, "R-1").locator("p").first().evaluate((p) => p.getBoundingClientRect().height / parseFloat(getComputedStyle(p).lineHeight));
    expect(linhas, `mais de uma linha a ${w}`).toBeGreaterThan(1.5);
    expect(Math.abs(linhas - Math.round(linhas)), `a linha do número tem a altura das outras a ${w}`).toBeLessThanOrEqual(0.05);
    const numero = (await requisito(page, "R-2").getByRole("link", { name: "R-2", exact: true }).boundingBox())!;
    expect(Math.min(numero.width, numero.height), `alvo do número a ${w}`).toBeGreaterThanOrEqual(alvo);
    const selo = (await requisito(page, "R-2").getByRole("button").first().boundingBox())!;
    expect(numero.y + numero.height, `o alvo não cobre o selo de baixo a ${w}`).toBeLessThanOrEqual(selo.y + 1);
    const acima = (await requisito(page, "R-1").getByRole("button").first().boundingBox())!;
    expect(numero.y, `nem o de cima a ${w}`).toBeGreaterThanOrEqual(acima.y + acima.height - 1);
    const citada = doc(page).getByTestId("spec-secao").nth(0).locator("p", { hasText: "Citada por" }).first();
    await expect(citada).not.toContainText(",");
    const caixas = await citada.getByRole("link").evaluateAll((as) => as.map((a) => { const b = a.getBoundingClientRect(); return { x: b.left, fim: b.right, y: Math.round(b.top), w: b.width, h: b.height }; }));
    expect(caixas).toHaveLength(60);
    expect(Math.min(...caixas.flatMap((c) => [c.w, c.h])), `alvo de cada citação a ${w}`).toBeGreaterThanOrEqual(alvo);
    const vaos = caixas.slice(1).flatMap((c, i) => (c.y === caixas[i]!.y ? [Math.round(c.x - caixas[i]!.fim)] : []));
    expect([...new Set(vaos)], `vão entre as citações a ${w}`).toEqual([8]);
    expect(await semRolagemLateral(page), `sem rolagem lateral a ${w}`).toBe(true);
  }
});

test("SN-19: o índice marca a seção em leitura, e abaixo de 1100 px 'Seções' é um botão com seta", async ({ page, start }) => {
  await abre(page, start, { caminho: "/tarefas/77?aba=spec" });
  const indice = page.getByTestId("spec-indice");
  const atual = indice.locator('a[aria-current="location"]:visible');
  await expect(atual).toHaveText("1. Pedido");
  expect(await atual.evaluate((e) => { const s = getComputedStyle(e); return [s.borderLeftWidth, s.borderLeftStyle, s.fontWeight]; })).toEqual(["3px", "solid", "600"]);
  await requisito(page, "R-30").evaluate((e) => e.scrollIntoView());
  await expect(atual).toHaveText("4. Requisitos");
  await indice.getByRole("link", { name: /Decisões/ }).click();
  await expect(atual, "no fim da página vale a seção escolhida").toHaveText("7. Decisões");
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect(atual).toHaveText("1. Pedido");
  await page.setViewportSize({ width: 984, height: 662 });
  const botao = indice.locator("summary");
  const forma = () =>
    botao.evaluate((e) => {
      const s = getComputedStyle(e), b = e.getBoundingClientRect();
      return { altura: b.height, cabeNoTexto: b.width < 200, borda: s.borderTopWidth, seta: getComputedStyle(e, "::after").content };
    });
  expect(await forma()).toEqual({ altura: 44, cabeNoTexto: true, borda: "1px", seta: '"▾"' });
  await botao.click();
  expect((await forma()).seta).toBe('"▴"');
  await expect(atual).toHaveText("1. Pedido");
});

test("SN-20: o selo fechado tem seta para baixo; aberto, seta para cima e anel", async ({ page, start }) => {
  await abre(page, start, { caminho: "/tarefas/77?aba=spec" });
  const forma = () => selo(page, "Dono · P1").evaluate((e) => ({ seta: getComputedStyle(e, "::after").content, anel: getComputedStyle(e).boxShadow !== "none" }));
  expect(await forma()).toEqual({ seta: '"▾"', anel: false });
  await selo(page, "Dono · P1").click();
  expect(await forma()).toEqual({ seta: '"▴"', anel: true });
  const [a, b] = [(await selo(page, "Dono · P1").boundingBox())!, (await selo(page, "Nossa decisão · D1").boundingBox())!];
  expect(b.x - (a.x + a.width), "o anel não encosta no selo do lado").toBeGreaterThanOrEqual(8);
});

test("SN-21 (D8): sem o valor do dono, a ficha não mostra o nosso ponto: 'Dê os seus pontos para ver os nossos' no lugar do círculo", async ({ page, start }) => {
  // a rota manda `ficha.pontos: null` quando não há o valor do dono (o servidor esconde o nosso); a tela não tem círculo nenhum
  const r = resposta() as unknown as { ficha: object };
  await abre(page, start, { caminho: "/tarefas/77?aba=spec", spec: { ...r, ficha: { ...r.ficha, pontos: null } } });
  await expect(page.getByText("Dê os seus pontos para ver os nossos")).toBeVisible();
  await expect(page.getByTestId("spec-pontos"), "sem o número, sem o círculo").toHaveCount(0);
});
