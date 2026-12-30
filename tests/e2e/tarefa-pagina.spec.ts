// F26 folha tarefa-pagina: a arquitetura logo abaixo do título, grupos abertos, a tarefa que ainda não começou, o resumo e o ao vivo.
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, test } from "./app";
import { soDaTarefa, VAZIA } from "./desempenho-causas-cena";
import { verTodos } from "./imagem";

const HORA = 3_600_000;
const iso = (ms: number) => new Date(ms).toISOString();
const agora = Date.now();
const metrica = (nanoUsd: number | null, calls: number, tokens: number, durationMs: number | null) => ({
  tokens: { input: tokens, output: 0, cacheWriteShort: 0, cacheWriteLong: 0, cacheRead: 0, total: tokens }, nanoUsd, missing: 0, calls, startedAt: null, endedAt: null, durationMs, agents: calls,
});
const TITULO = "Tarefa sintética com um título comprido o bastante para a Orca cortar no despacho dela";
const RESUMO = `Pedido do dono: **arrume a página** e mostre \`tudo\`.\n\n- primeiro item\n- segundo item\n\n${"Frase comum de resumo, sem nada de especial. ".repeat(12)}`;
const estado = (codigo: string, texto: string, motivo: string | null = null) => ({ codigo, texto, motivo, prova: "registro da Orca" });
const despacho = (n: number, over: Record<string, unknown> = {}) => ({
  ref: `ctx_${n}b`, latest: null, titulo: `Etapa sintética ${n}`, estado: "completed", inicio: iso(agora - (9 - n) * HORA), fim: null, execucoes: [], semSessao: false,
  supervisor: null, parado: false, total: metrica(1_250_000_000 * n, 3, 500_000, 300_000), ultimoEvento: null, estadoAgente: estado("concluido", "Concluído"), ...over,
});
type Despacho = ReturnType<typeof despacho>;
const corpo = (despachos: Despacho[], over: Record<string, unknown> = {}) => ({
  tarefa: {
    numero: 77, titulo: TITULO, resumo: RESUMO, estado: "in_progress", bot: "bot-a", criadaEm: iso(agora - 9 * HORA), atualizadaEm: iso(agora), despachos,
    execucoes: despachos.flatMap((d) => d.execucoes as number[]), total: despachos.length ? metrica(6_250_000_000, 9, 1_500_000, 900_000) : metrica(null, 0, 0, null), ...over,
  },
  despachos,
});
const abre = async (page: Page, start: any, monta: (run: (id: string) => number) => ReturnType<typeof corpo>) => {
  const app = await start();
  const dados = monta(app.runId);
  await page.route("**/api/tarefas/77", (r) => r.fulfill({ json: dados }));
  await page.goto(app.url("/tarefas/77"));
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(TITULO);
  return { app, dados };
};
const comSessao = (run: (id: string) => number, sessao: string, over: Record<string, unknown> = {}) => ({ supervisor: run(sessao), execucoes: [run(sessao)], ...over });
const PROIBIDOS = ["sem dado", "working", "completed", "**", "0 execuções", "Sem resumo"];
// a nota que a tela mostra depois do grafo enquanto a comparação não tem dado: o único "sem dado" aceito fora dele
const NOTA = "Comparação com o mesmo grupo: sem dado, o painel ainda não calcula essa comparação.";
// o texto da página sem o que está dentro da arquitetura (as caixas têm os testes delas) e sem o parágrafo exato da nota
const textoFora = (page: Page) => page.evaluate((nota) => { const c = document.querySelector("main")!.cloneNode(true) as HTMLElement; c.querySelectorAll(".grafo-caixa, .graph-tree").forEach((e) => e.remove()); c.querySelectorAll(".comparacao-grupo > p").forEach((p) => { if (p.textContent === nota) p.remove(); }); return c.textContent!; }, NOTA);
const semProibidos = async (page: Page, onde: string) => {
  const texto = await textoFora(page);
  expect(PROIBIDOS.filter((p) => texto.toLowerCase().includes(p.toLowerCase())), onde).toEqual([]);
};
const grupos = (page: Page) => page.getByTestId("despacho");

test.use({ viewport: { width: 1248, height: 790 } });

/** O limite de topo de TP-1 e TP-2: 190 px com o título de uma linha, mais 28 px por linha a mais (a altura do h1 / 28). */
async function limiteDeTopo(page: Parameters<typeof abre>[0]) {
  const titulo = (await page.getByRole("heading", { level: 1 }).first().boundingBox())!;
  const linhas = Math.max(1, Math.round(titulo.height / 28));
  return 190 + 28 * (linhas - 1);
}

test("TP-1: com um despacho a arquitetura começa em y ≤ 190, o supervisor aparece inteiro, e nem o nome da tarefa nem o custo se repetem", async ({ page, start }) => {
  await abre(page, start, (run) => corpo([despacho(1, { ...comSessao(run, "tree-main"), titulo: TITULO })]));
  await expect(page.getByTestId("node").first()).toBeVisible();
  const barra = (await page.locator(".graph-bar").boundingBox())!;
  expect(barra.y, "topo da arquitetura, a partir do título").toBeLessThanOrEqual(await limiteDeTopo(page));
  // a nota fica depois do grafo e a caixa cede a altura dela: a página não rola, e grafo mais nota (com a margem) somam
  // 540 com título de uma linha; cada linha a mais tira 28 (86 letras: 540 - 28 = 512)
  const nota = page.getByTestId("comparacao-grupo");
  const grafo = (await page.locator(".graph").boundingBox())!;
  const caixaDaNota = (await nota.boundingBox())!;
  const margem = await nota.evaluate((e) => parseFloat(getComputedStyle(e).marginTop));
  expect(caixaDaNota.y, "a nota fica depois do grafo").toBeGreaterThanOrEqual(grafo.y + grafo.height);
  expect(grafo.height + caixaDaNota.height + margem, "altura da arquitetura com a nota").toBeGreaterThanOrEqual(540 - ((await limiteDeTopo(page)) - 190));
  expect(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight), "a página não rola").toBeLessThanOrEqual(0);
  await expect(nota).toHaveText(NOTA);
  const caixa = page.locator('[data-testid="node"]', { hasText: /supervisor/i }).first();
  await expect(caixa).toBeInViewport({ ratio: 0.99 });
  await expect(page.getByTestId("despacho-cabecalho")).toHaveCount(0);
  const fora = await textoFora(page);
  expect(fora.split("≈ US$").length - 1, "custo uma vez fora do grafo").toBe(1);
  expect(fora.split(TITULO).length - 1, "título uma vez").toBe(1);
  await expect(page.getByTestId("tarefa-faixa")).toHaveCSS("min-height", "40px");
  await semProibidos(page, "um despacho");
});

test("TP-2: em Ver todos os grupos começam abertos, o que está rodando vem primeiro, e recolher é pelo cabeçalho", async ({ page, start }) => {
  await abre(page, start, (run) => corpo([
    despacho(1, { ...comSessao(run, "tree-main"), estado: "working", estadoAgente: estado("andamento", "Em andamento") }),
    despacho(2, { titulo: `${TITULO.slice(0, 77)}...` }),
    despacho(3, { ...comSessao(run, "sup-main"), titulo: `${TITULO} · a última parte` }),
  ]));
  const cabecalhos = page.getByTestId("despacho-cabecalho");
  await expect(grupos(page)).toHaveCount(1);
  await expect(cabecalhos).toHaveCount(0);
  await verTodos(page);
  await expect(cabecalhos).toHaveCount(3);
  await expect(grupos(page).locator(".ordem")).toHaveText(["1 de 3", "3 de 3", "2 de 3"]);
  await expect(grupos(page).nth(0).locator(".agora")).toHaveText("agora");
  await expect(page.locator(".agora")).toHaveCount(1);
  await expect(grupos(page).locator("h2")).toHaveText(["Etapa sintética 1", "A última parte", /^SUPERVISOR chamado (em \d\d\/\d\d )?às \d\d:\d\d$/]);
  const abertos = () => page.locator('[data-testid="despacho"] > details').evaluateAll((d) => d.map((x) => (x as HTMLDetailsElement).open));
  expect(await abertos()).toEqual([true, true, true]);
  for (const c of await cabecalhos.all()) expect(Math.abs((await c.boundingBox())!.height - 44), "cabeçalho de 44 px").toBeLessThanOrEqual(2);
  expect((await grupos(page).nth(0).boundingBox())!.y, "topo do primeiro grupo, a partir do título").toBeLessThanOrEqual(await limiteDeTopo(page));
  await expect(grupos(page).nth(0).getByTestId("node").first()).toBeVisible();
  // recolher um não mexe nos outros; o link da execução fica fora do alvo de recolher
  await cabecalhos.nth(1).click();
  expect(await abertos()).toEqual([true, false, true]);
  await expect(grupos(page).nth(1).getByTestId("node").first()).toBeHidden();
  expect(await page.locator("summary a").count(), "nenhum link dentro do cabeçalho que recolhe").toBe(0);
  await grupos(page).nth(0).getByTestId("despacho-execucao").focus();
  await page.keyboard.press("Tab");
  expect(await page.evaluate(() => document.activeElement!.tagName)).toBe("SUMMARY");
  await expect(page.getByRole("button", { name: /^(Expandir|Recolher) tudo$/ })).toHaveCount(0);
  await expect(page.getByTestId("comparacao-grupo")).toHaveText(NOTA);
  await semProibidos(page, "três despachos");
});

test("TP-2a: janela e resumo temporal acompanham grupo único, seleção e Ver todos", async ({ page, start }) => {
  const tempo1 = { inicio: "2026-12-26T17:18:47.000Z", fim: "2026-12-26T17:30:20.000Z", decorridoMs: 693000, trabalhoMs: 420000, esperaMs: 273000, agenteHorasMs: 800000, pausas: [], reinicios: [] };
  const tempo2 = { ...tempo1, inicio: "2026-12-26T03:35:24.000Z", decorridoMs: 50096178, trabalhoMs: 24447814, esperaMs: 25648364 };
  await abre(page, start, (run) => corpo([
    despacho(1, { ...comSessao(run, "tree-main"), tempo: tempo1 }),
    despacho(2, { ...comSessao(run, "sup-main"), tempo: tempo2 }),
  ]));
  const linhas = page.getByTestId("tarefa-tempo-grupo");
  await expect(linhas).toHaveCount(1);
  await expect(linhas.first()).toContainText("Início real");
  await expect(linhas.first()).toContainText(/26\/12\/2026 (00:35:24|14:18:47)/);
  const inicioAntes = await linhas.first().innerText();
  const seletor = page.getByRole("button", { name: /Trocar de SUPERVISOR/ });
  await seletor.click();
  await page.locator('[data-testid="supervisor-item"]:not([aria-current="true"])').click();
  await expect(linhas).toHaveCount(1);
  await expect(linhas.first()).not.toContainText(inicioAntes.includes("00:35:24") ? "00:35:24" : "14:18:47");
  await expect(linhas.first()).toContainText(inicioAntes.includes("00:35:24") ? "14:18:47" : "00:35:24");
  await page.getByTestId("seletor-supervisor").click();
  await page.getByTestId("ver-todos").click();
  await expect(linhas).toHaveCount(2);
  await expect(linhas.filter({ hasText: "grupo 1 de 2" })).toHaveCount(1);
  await expect(linhas.filter({ hasText: "grupo 2 de 2" })).toHaveCount(1);
  for (const linha of await linhas.all()) await expect(linha).toContainText("Início real");

  await abre(page, start, (run) => corpo([despacho(1, { ...comSessao(run, "tree-main"), tempo: tempo1 })]));
  await expect(page.getByTestId("tarefa-tempo-grupo")).toHaveCount(1);
  await expect(page.getByTestId("tarefa-tempo-grupo")).toContainText("26/12/2026 14:18:47");
});

test("TP-3: a tarefa planejada que ainda não chamou supervisor abre na Spec: diz desde quando está na fila e já mostra o resumo, sem barra de arquitetura vazia", async ({ page, start }) => {
  await abre(page, start, () => corpo([], { estado: "planned", criadaEm: iso(agora) }));
  await expect(page.getByRole("tab", { name: "Spec" })).toHaveAttribute("aria-selected", "true");
  const arquitetura = page.getByRole("tab", { name: "Arquitetura" });
  await expect(arquitetura).toHaveAttribute("aria-disabled", "true");
  await expect(arquitetura).toHaveAttribute("title", "A arquitetura aparece quando o SUPERVISOR for chamado.");
  const espera = page.getByTestId("tarefa-espera");
  await expect(espera).toContainText(/Na fila desde \d\d:\d\d/);
  await expect(page.getByTestId("tarefa-estado")).toHaveText(/◌\s*Planejada/);
  expect(await espera.evaluate((e) => getComputedStyle(e).borderTopStyle)).toBe("dashed");
  const resumo = page.getByTestId("tarefa-resumo");
  await expect(page.getByText("Esta tarefa ainda não tem spec.")).toBeVisible();
  await expect(resumo.locator("strong")).toHaveText("arrume a página");
  await expect(resumo.locator("code")).toHaveText("tudo");
  await expect(resumo.locator("ul > li")).toHaveText(["primeiro item", "segundo item"]);
  await expect(espera.getByTestId("texto-item"), "o resumo fica fora da caixa tracejada").toHaveCount(0);
  await expect(page.getByRole("button", { name: "Ler tudo" })).toHaveCount(0);
  await expect(page.locator(".graph-bar")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Recolher tudo" })).toHaveCount(0);
  await expect(page.getByTestId("tarefa-faixa").locator("li")).toHaveText(["bot-a", /^\d\d\/\d\d\/\d{4}$/]);
  await semProibidos(page, "na fila");
});

test("TP-4: o resumo fica na aba Spec, em 2 linhas, e `Ler tudo` abre no lugar com o foco no botão; resumo curto não tem botão, e resumo igual ao título não aparece", async ({ page, start }) => {
  const { app, dados } = await abre(page, start, () => corpo([despacho(1)]));
  // sem spec, o resumo ocupa a aba Spec do trilho (a aba abre só por clique)
  const abaSpec = () => page.getByRole("tab", { name: "Spec" }).click();
  await abaSpec();
  const bloco = page.getByTestId("tarefa-resumo");
  const texto = bloco.getByTestId("texto-item");
  expect((await texto.boundingBox())!.height, "2 linhas").toBeLessThanOrEqual(41);
  const botao = bloco.getByRole("button");
  await expect(botao).toHaveText("Ler tudo");
  await expect(botao).toHaveAttribute("aria-expanded", "false");
  await botao.focus();
  await page.keyboard.press("Enter");
  await expect(botao).toHaveText("Ler menos");
  await expect(botao).toHaveAttribute("aria-expanded", "true");
  await expect(botao).toBeFocused();
  expect(await texto.evaluate((e) => e.scrollHeight <= e.clientHeight + 1), "nada cortado").toBe(true);
  dados.tarefa.resumo = "Resumo curto.";
  await page.goto(app.url("/tarefas/77"));
  await abaSpec();
  await expect(bloco).toContainText("Resumo curto.");
  await expect(bloco.getByRole("button")).toHaveCount(0);
  dados.tarefa.resumo = TITULO;
  await page.goto(app.url("/tarefas/77"));
  await expect(grupos(page)).toHaveCount(1);
  await expect(bloco).toHaveCount(0);
});

test("TP-5: ao vivo, um aviso antes da primeira resposta não atrasa a página; depois, o supervisor novo aparece sozinho e o que foi recolhido continua recolhido", async ({ page, start }) => {
  await page.addInitScript(() => {
    const w = window as any;
    w.__fontes = [];
    w.EventSource = class extends EventTarget { constructor() { super(); w.__fontes.push(this); } close() {} };
  });
  let n = 0;
  const aviso = () => page.evaluate((k) => (window as any).__fontes.at(-1).dispatchEvent(Object.assign(new Event("change"), { data: JSON.stringify({ ts: `t${k}`, runIds: [1] }) })), ++n);
  const app = await start();
  const dados = corpo([], { estado: "planned" });
  let pedidos = 0;
  let solta = () => {};
  const presa = new Promise<void>((ok) => (solta = ok));
  await page.route("**/api/tarefas/77", async (r) => { if (++pedidos === 1) await presa; await r.fulfill({ json: dados }); });
  await page.clock.install();
  await page.goto(app.url("/tarefas/77"));
  await expect.poll(() => page.evaluate(() => (window as any).__fontes.length)).toBeGreaterThan(0);
  await aviso();
  solta();
  await expect(page.getByTestId("tarefa-espera"), "a primeira resposta vale mesmo com aviso no meio").toBeVisible();
  const nova = corpo([despacho(1, { titulo: "Primeiro supervisor" }), despacho(2, { titulo: "Segundo supervisor" })]);
  Object.assign(dados, nova);
  for (let i = 0; i < 5; i++) await aviso();
  const antes = pedidos;
  await page.clock.runFor(11_000);
  await expect(page.getByTestId("seletor-supervisor")).toContainText("2 de 2");
  await expect(grupos(page)).toHaveCount(1);
  expect(pedidos - antes, "vários avisos, uma busca só em 10 s").toBe(1);
  await verTodos(page);
  await expect(grupos(page)).toHaveCount(2);
  await page.getByTestId("despacho-cabecalho").nth(1).click();
  dados.despachos = [...nova.despachos, despacho(3, { titulo: "Terceiro supervisor" })];
  dados.tarefa.despachos = dados.despachos;
  await aviso();
  await page.clock.runFor(11_000);
  await expect(grupos(page)).toHaveCount(3);
  expect(await page.locator('[data-testid="despacho"] > details').evaluateAll((d) => d.map((x) => (x as HTMLDetailsElement).open))).toEqual([true, true, false]);
});

for (const [w, h] of [[984, 662], [390, 844]] as const)
  test(`TP-6: a ${w} px nada rola de lado, o título aparece inteiro e a arquitetura não vai para longe`, async ({ browser, start }) => {
    const context = await browser.newContext({ viewport: { width: w, height: h } });
    const page = await context.newPage();
    await abre(page, start, (run) => corpo([despacho(1, comSessao(run, "tree-main")), despacho(2, comSessao(run, "sup-main"))]));
    await expect(grupos(page).nth(0).getByTestId("node").first()).toBeVisible();
    await expect(grupos(page)).toHaveCount(w === 390 ? 2 : 1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), "sem rolagem lateral").toBe(true);
    expect(await page.locator("h1").evaluate((e) => e.scrollHeight <= e.clientHeight), "título inteiro").toBe(true);
    const faixa = page.getByTestId("tarefa-faixa");
    const linhas = await faixa.evaluate((e) => new Set([...e.children].filter((c) => (c as HTMLElement).offsetHeight).map((c) => { const r = c.getBoundingClientRect(); return Math.round((r.top + r.height / 2) / 12); })).size);
    expect(linhas, "faixa em até 2 linhas").toBeLessThanOrEqual(2);
    const h1 = (await page.locator("h1").boundingBox())!;
    expect((await grupos(page).nth(0).boundingBox())!.y - (h1.y + h1.height), "da base do título ao primeiro grupo").toBeLessThanOrEqual(w === 390 ? 150 : 100);
    await context.close();
  });

for (const tema of ["dark", "light"] as const)
  test(`TP-7: contraste do texto da página no tema ${tema}`, async ({ browser, start }) => {
    const context = await browser.newContext({ viewport: { width: 1248, height: 790 }, colorScheme: tema });
    const page = await context.newPage();
    await abre(page, start, () => corpo([
      despacho(1, { estadoAgente: estado("falhou", "Com erro", "a tentativa não foi aceita") }),
      despacho(2, { estadoAgente: estado("sem-resultado", "Sem resultado", "terminou, resultado não registrado") }),
      despacho(3, { estadoAgente: estado("ocioso", "Ocioso") }),
      despacho(4, { estadoAgente: estado("esperando", "Esperando worker") }),
      despacho(5, { estadoAgente: estado("andamento", "Em andamento") }),
    ]));
    const contraste = async (onde: string) => {
      const { violations, passes } = await new AxeBuilder({ page }).include("main").withRules(["color-contrast"]).analyze();
      expect(passes.length, `axe avaliou texto: ${onde}`).toBeGreaterThan(0);
      expect(violations.flatMap((v) => v.nodes.map((x) => x.html.slice(0, 120))), onde).toEqual([]);
    };
    await page.getByTestId("seletor-supervisor").click();
    await expect(page.getByTestId("supervisor-item")).toHaveCount(5);
    await contraste("lista aberta");
    await page.getByTestId("ver-todos").click();
    await expect(grupos(page)).toHaveCount(5);
    await contraste("ver todos");
    await context.close();
  });

test("TP-8: a pílula leva ao Desempenho com a linha da tarefa aberta, num período que a contém, e a faixa não rola de lado", async ({ page, start }) => {
  await abre(page, start, (run) => corpo([despacho(1, comSessao(run, "tree-main"))]));
  // a tarefa terminou antes do mês: só o período de 6 meses a traz
  await page.route("**/api/desempenho?*", (r) => r.fulfill({ json: new URL(r.request().url()).searchParams.get("periodo") === "6meses" ? soDaTarefa(77) : VAZIA }));
  const link = page.getByTestId("tarefa-faixa").getByRole("link", { name: "Para onde foi o tempo ›" });
  for (const [width, height] of [[390, 844], [984, 662], [1248, 790]] as const) {
    await page.setViewportSize({ width, height });
    await expect(link).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `sem rolagem a ${width}`).toBe(true);
  }
  await link.focus();
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Tab");
  await expect(link).toBeFocused();
  await expect(link).toHaveCSS("outline-style", "solid");
  await link.click();
  await expect(page).toHaveURL(/\/desempenho\?tarefa=77&periodo=6meses$/);
  await expect(page.locator('tr[data-tarefa="77"] button[aria-expanded="true"]')).toHaveCount(1);
  await expect(page.getByTestId("periodo-6meses")).toHaveAttribute("aria-pressed", "true");
});
