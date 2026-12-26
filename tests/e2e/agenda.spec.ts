// Agenda da sprint (tarefa 303), no navegador de teste contra o servidor de produção. Dados inventados ("Loja Aurora").
// Cada caso põe OBS_AGILE numa pasta nova, com a factory inventada: nada vai para a pasta real da Factory.
// A visão padrão da aba Agile continua a de Histórias; a agenda abre pelo botão "Agenda" ou por `?visao=agenda`.
import { createHash } from "node:crypto";
import { existsSync, mkdtempSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, inspect, test } from "./app";

test.use({ timezoneId: "America/Sao_Paulo" });
test.describe.configure({ timeout: 240_000 });
expect.configure({ timeout: 15_000 });

const FABRICA = "loja-aurora";
/** 22/12/2026 15:00 em São Paulo: Sprint 26, de 14/12 a 25/12 (CAL-2). */
const AGORA = "2026-12-22T15:00:00-03:00";

/** Pasta nova do registro, com a factory inventada. */
function registro(): string {
  const dir = mkdtempSync(join(tmpdir(), "agenda-e2e-"));
  // as histórias 102 e 103 são da loja pelo épico: sem isso caem em "sem factory" e não há sugestão
  const linhasDoRegistro = [
    { tipo: "factory", id: FABRICA, sigla: "LAU" },
    { tipo: "epico", chave: "EP-1", factory: FABRICA, nome: "Vitrine" },
    { tipo: "historia", numero: 102, epico: "EP-1" },
    { tipo: "historia", numero: 103, epico: "EP-1" },
  ];
  writeFileSync(join(dir, "factory.jsonl"), linhasDoRegistro.map((l) => JSON.stringify(l) + "\n").join(""));
  writeFileSync(join(dir, "factories.yaml"), `- id: ${FABRICA}\n  nome: Loja Aurora\n  resumo: Inventada.\n  repos: [f-loja]\n`);
  return dir;
}
const ambiente = (dir: string) => ({ OBS_AGILE: dir, OBS_FACTORIES: join(dir, "factories.yaml"), FABRICA_DESEMPENHO_DIR: dir, OBS_NOW: AGORA });
const linhas = (dir: string): string[] => (existsSync(join(dir, "rituais.jsonl")) ? readFileSync(join(dir, "rituais.jsonl"), "utf8").split("\n").filter(Boolean) : []);

/** Caminho e hash de cada arquivo da pasta, sem o log do stub do Orca: fontes e registros não mudam com a agenda. */
function assinatura(dir: string): string {
  return readdirSync(dir, { recursive: true })
    .map(String)
    .filter((p) => statSync(join(dir, p)).isFile() && !p.endsWith("orca.log"))
    .sort()
    .map((p) => `${p}:${createHash("sha256").update(readFileSync(join(dir, p))).digest("hex")}`)
    .join("\n");
}

/** Duas histórias abertas e sem pontos (102 e 103), e uma concluída (101): a sugestão de Refinamento sai com n = 2. */
function estoqueDeTarefas(dir: string): void {
  const orca = join(dir, "bin", "orca");
  const cria = (numero: number, titulo: string, status: string, fechada: string | null) => ({
    uid: `item-${numero}`, number: numero, title: titulo, status, createdAt: "2026-12-15T12:00:00Z", updatedAt: "2026-12-20T12:00:00Z", closedAt: fechada, links: [],
  });
  const itens = [cria(101, "Vitrine no ar", "done", "2026-12-20T12:00:00Z"), cria(102, "Carrinho", "ready", null), cria(103, "Frete", "ready", null)];
  const corpo = readFileSync(orca, "utf8").replace(
    'else if (cmd === "worktree ps --json")',
    `else if (cmd === "bot item list --bot bot-a --all --json --limit 100") out({ items: ${JSON.stringify(itens)}, nextCursor: null });\nelse if (cmd === "bot item list --bot bot-b --all --json --limit 100") out({ items: [], nextCursor: null });\nelse if (cmd === "worktree ps --json")`,
  );
  writeFileSync(orca, corpo);
}

const agendaURL = (app: { url: (p: string) => string }, extra = "") => app.url(`/agile?factory=${FABRICA}&visao=agenda${extra}`);

// AG-1 (B-1, B-2, A-1): a Sprint 26 mostra 12 cartões: Planning em 14/12, nove Dailies, Review e Retrospectiva em 24/12.
// Conta: 1 + 9 + 1 + 1 = 12. Sem histórias, não há sugestão: o calendário tem só os rituais padrão.
test("AG-1 B-1 B-2 A-1 a Sprint 26 mostra Planning em 14/12, nove Dailies, e Review e Retrospectiva em 24/12", async ({ page, start }) => {
  const app = await start({ env: ambiente(registro()) });
  await page.setViewportSize({ width: 1272, height: 649 });
  await page.goto(agendaURL(app));
  const agenda = page.getByTestId("agenda-grade");
  await expect(page.getByTestId("agenda")).toHaveAttribute("aria-label", "Calendário da Sprint 26");
  await expect(agenda.locator("[data-ritual]")).toHaveCount(12);
  await expect(agenda.locator('[data-dia="2026-12-14"] [data-ritual="Planning"]')).toHaveCount(1);
  await expect(agenda.locator('[data-ritual="Daily"]')).toHaveCount(9);
  await expect(agenda.locator('[data-dia="2026-12-24"] [data-ritual="Review"]')).toHaveCount(1);
  await expect(agenda.locator('[data-dia="2026-12-24"] [data-ritual="Retrospectiva"]')).toHaveCount(1);
});

// AG-2 (B-3, A-2): 25/12 é feriado: a coluna tem o aviso e nenhum cartão; a Review e a Retrospectiva não caem nele.
test("AG-2 B-3 A-2 25/12 é feriado nacional: sem cartão, e a Review e a Retrospectiva vão a 24/12", async ({ page, start }) => {
  const app = await start({ env: ambiente(registro()) });
  await page.setViewportSize({ width: 1272, height: 649 });
  await page.goto(agendaURL(app));
  const agenda = page.getByTestId("agenda-grade");
  await expect(agenda.locator('[data-dia="2026-12-25"]')).toHaveAttribute("data-feriado", "true");
  await expect(agenda.locator('[data-dia="2026-12-25"] [data-ritual]')).toHaveCount(0);
  await expect(agenda.locator('[data-cab="2026-12-25"]')).toContainText("feriado nacional");
  await expect(agenda.locator('[data-ritual="Review"]')).toHaveAttribute("data-dia", "2026-12-24");
  await expect(agenda.locator('[data-ritual="Retrospectiva"]')).toHaveAttribute("data-dia", "2026-12-24");
});

// AG-3 (B-4, B-5, A-3): com 2 histórias abertas sem pontos, aparece a sugestão de Refinamento na quarta 16/12 às 15:00, com a razão.
// Antes do aceite não está na agenda como cartão firme (data-aceito="false") e nada é gravado. Aceitar com o teclado põe o cartão firme;
// Desfazer acrescenta uma linha e volta a sugerir. Conta: 2 linhas no arquivo (aceitar e desfazer).
test("AG-3 B-4 B-5 A-3 a sugestão de Refinamento tem a razão; aceitar pelo teclado a põe na agenda; desfazer volta", async ({ page, start }) => {
  const dir = registro();
  const app = await start({ env: ambiente(dir), prepare: estoqueDeTarefas });
  await page.setViewportSize({ width: 1272, height: 649 });
  await page.goto(agendaURL(app));
  const agenda = page.getByTestId("agenda-grade");
  const sugestao = agenda.locator('[data-ritual="Refinamento"]');
  await expect(sugestao).toHaveCount(1);
  await expect(sugestao).toHaveAttribute("data-dia", "2026-12-16");
  await expect(sugestao).toHaveAttribute("data-inicio", "900");
  await expect(sugestao).toHaveAttribute("data-aceito", "false");
  expect(linhas(dir)).toHaveLength(0);
  // pelo teclado: foca o cartão, Enter abre a gaveta com a razão (2 histórias abertas sem pontos; a 101 está pronta e não conta)
  await sugestao.focus();
  await page.keyboard.press("Enter");
  const gaveta = page.getByRole("dialog");
  await expect(gaveta).toContainText("2 histórias abertas sem pontos seguem para a Sprint 27");
  await expect(gaveta.getByRole("button", { name: "Aceitar sugestão" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(sugestao).toHaveAttribute("data-aceito", "true");
  await expect(page.getByTestId("agenda").getByRole("status")).toContainText("Ritual aceito");
  await page.getByRole("button", { name: "Desfazer" }).click();
  await expect(sugestao).toHaveAttribute("data-aceito", "false");
  expect(linhas(dir).map((l) => JSON.parse(l).tipo)).toEqual(["ritual-aceito", "ritual-desfeito"]);
});

// AG-4 (B-6, A-4): os cartões nascem com as durações do R-4. Conta: 120, 15, 60 e 45 minutos; 10:00–12:00 é o Planning.
test("AG-4 B-6 A-4 os cartões nascem com 2 h, 15 min, 1 h e 45 min", async ({ page, start }) => {
  const app = await start({ env: ambiente(registro()) });
  await page.setViewportSize({ width: 1272, height: 649 });
  await page.goto(agendaURL(app));
  const agenda = page.getByTestId("agenda-grade");
  await expect(agenda.locator('[data-ritual="Planning"]')).toHaveAttribute("data-duracao", "120");
  await expect(agenda.locator('[data-ritual="Planning"]')).toContainText("10:00–12:00");
  await expect(agenda.locator('[data-ritual="Daily"]').first()).toHaveAttribute("data-duracao", "15");
  await expect(agenda.locator('[data-ritual="Review"]')).toHaveAttribute("data-duracao", "60");
  await expect(agenda.locator('[data-ritual="Retrospectiva"]')).toHaveAttribute("data-duracao", "45");
});

// AG-5 (A-5, R-5): nos três idiomas e nos dois temas, a 1272 × 649 e a 390 × 844: nada rola para o lado; a 1272 o rodapé cabe e a
// grade não passa da janela; cartão não corta o texto (nem na largura, nem na altura). A 390 a grade vira lista.
test("AG-5 A-5 três idiomas, dois temas, 1272 × 649 e 390 × 844: nada corta nem rola para o lado, e o rodapé cabe", async ({ page, start }) => {
  const app = await start({ env: ambiente(registro()) });
  for (const [largura, altura] of [
    [1272, 649],
    [390, 844],
  ] as const) {
    await page.setViewportSize({ width: largura, height: altura });
    for (const idioma of ["pt", "es", "en"]) {
      for (const tema of ["light", "dark"]) {
        await page.goto(agendaURL(app, `&lang=${idioma}&theme=${tema}`));
        const rotulo = `${largura}x${altura} ${idioma} ${tema}`;
        const agenda = page.getByTestId("agenda");
        await expect(agenda, rotulo).toBeVisible();
        const sobra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        expect(sobra, `${rotulo} rola para o lado`).toBeLessThanOrEqual(0);
        // nenhum cartão corta o texto: a caixa não é menor que o conteúdo, nos dois eixos
        const cortes = await page.locator("[data-ritual]:visible").evaluateAll((els) => els.filter((e) => e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1).length);
        expect(cortes, `${rotulo} cartão corta o texto`).toBe(0);
        if (largura === 1272) {
          // o esqueleto da carga é mais alto que a página pronta: espera assentar
          await expect.poll(async () => { const r = (await page.getByRole("contentinfo").boundingBox())!; return r.y + r.height; }).toBeLessThanOrEqual(altura);
          await expect(agenda).toBeVisible();
        } else {
          await expect(page.getByTestId("agenda-lista"), rotulo).toBeVisible();
        }
      }
    }
  }
});

// AG-6 (B-7, teclado): tudo se faz pelo teclado: o botão Agenda abre a visão, o cartão de sugestão é um botão focável, Enter abre a gaveta,
// Esc fecha e devolve o foco ao cartão.
test("AG-6 B-7 tudo se faz pelo teclado: Agenda abre a visão, Enter abre a sugestão, Esc fecha e devolve o foco", async ({ page, start }) => {
  const app = await start({ env: ambiente(registro()), prepare: estoqueDeTarefas });
  await page.setViewportSize({ width: 1272, height: 649 });
  await page.goto(app.url(`/agile?factory=${FABRICA}`));
  await page.getByRole("button", { name: "Agenda", exact: true }).focus();
  await page.keyboard.press("Enter");
  const agenda = page.getByTestId("agenda-grade");
  await expect(agenda).toBeVisible();
  const sugestao = agenda.locator('[data-ritual="Refinamento"]');
  await expect(sugestao).toHaveJSProperty("tagName", "BUTTON");
  await sugestao.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(sugestao).toBeFocused();
});

// AG-7 (B-1): a visão Histórias e a Agenda se alternam; a barra da sprint (302) fica nas duas, com o botão Iniciar.
test("AG-7 B-1 Histórias e Agenda se alternam, e a barra da sprint fica nas duas", async ({ page, start }) => {
  const app = await start({ env: ambiente(registro()) });
  await page.setViewportSize({ width: 1272, height: 649 });
  await page.goto(app.url(`/agile?factory=${FABRICA}`));
  await expect(page.getByTestId("agenda")).toBeHidden();
  await expect(page.getByTestId("sprint-barra")).toBeVisible();
  await page.getByRole("button", { name: "Agenda", exact: true }).click();
  await expect(page.getByTestId("agenda")).toBeVisible();
  await expect(page.locator(".agile-arvore")).toBeHidden();
  await expect(page.getByTestId("sprint-barra").getByRole("button", { name: "Iniciar a Sprint 26" })).toBeVisible();
  await page.getByRole("button", { name: "Épicos", exact: true }).click();
  await expect(page.locator(".agile-arvore")).toBeVisible();
  await expect(page.getByTestId("agenda")).toBeHidden();
});

// AG-8 (D2, tempo): aceitar e desfazer só acrescentam linhas em rituais.jsonl; a pasta de teste é temporária, e nenhum outro arquivo muda.
test("AG-8 D2 a agenda só acrescenta linhas em rituais.jsonl, na pasta de teste temporária", async ({ page, start }) => {
  const dir = registro();
  expect(dir.startsWith(tmpdir())).toBe(true);
  const app = await start({ env: ambiente(dir), prepare: estoqueDeTarefas });
  await page.setViewportSize({ width: 1272, height: 649 });
  await page.goto(agendaURL(app));
  const antes = assinatura(dir);
  await page.getByTestId("agenda-grade").locator('[data-ritual="Refinamento"]').click();
  await page.getByRole("button", { name: "Aceitar sugestão" }).click();
  await expect(page.getByTestId("agenda-grade").locator('[data-ritual="Refinamento"]')).toHaveAttribute("data-aceito", "true");
  const depois = assinatura(dir);
  // só o arquivo novo aparece; os que existiam continuam com o mesmo hash
  const mudou = depois.split("\n").filter((l) => !antes.split("\n").includes(l));
  expect(mudou.map((l) => l.split(":")[0])).toEqual(["rituais.jsonl"]);
  expect(linhas(dir)).toHaveLength(1);
});

// AG-9 (B-8, R-6): o desenho é o da amostra: dez colunas em dois blocos de cinco, horas de 9h a 18h, e o cartão começa pela hora.
// Conta: o Planning de 10:00 começa em (600 − 540) / (1080 − 540) = 11,1% da coluna de 14/12. Entre 18/12 e 21/12 há o vão da amostra (8 px).
test("AG-9 B-8 a grade é a da amostra: dez colunas em dois blocos de cinco, e o Planning das 10:00 começa a 11,1% da coluna", async ({ page, start }) => {
  const app = await start({ env: ambiente(registro()) });
  await page.setViewportSize({ width: 1272, height: 649 });
  await page.goto(agendaURL(app));
  const grade = page.getByTestId("agenda-grade");
  await expect(grade.locator("[data-dia]:not([data-ritual])")).toHaveCount(10);
  const coluna = (await grade.locator('[data-dia="2026-12-14"]:not([data-ritual])').boundingBox())!;
  const cartao = (await grade.locator('[data-dia="2026-12-14"] [data-ritual="Planning"]').boundingBox())!;
  expect(Math.abs(cartao.y - coluna.y - (coluna.height * 60) / 540)).toBeLessThanOrEqual(2);
  const sexta = (await grade.locator('[data-dia="2026-12-18"]:not([data-ritual])').boundingBox())!;
  const segunda = (await grade.locator('[data-dia="2026-12-21"]:not([data-ritual])').boundingBox())!;
  expect(segunda.x - (sexta.x + sexta.width)).toBeGreaterThanOrEqual(7);
  await expect(grade).toContainText("9h");
  await expect(grade).toContainText("17h");
});

// AG-10 (B-9, R-6): o aspecto é o da amostra: grade numa caixa só, cartão com borda nos quatro lados e a da esquerda grossa, Daily numa linha
// com a hora, data sob cada segunda, hoje marcado, linhas de hora e legenda embaixo. 22/12 é o "hoje" do relógio de teste.
test("AG-10 B-9 R-6 a agenda tem o aspecto da amostra", async ({ page, start }) => {
  const app = await start({ env: ambiente(registro()) });
  await page.setViewportSize({ width: 1272, height: 649 });
  await page.goto(agendaURL(app));
  const grade = page.getByTestId("agenda-grade");
  await expect(grade).toHaveCSS("border-top-width", "1px");
  await expect(grade).toHaveCSS("border-top-left-radius", "14px");
  const planning = grade.locator('[data-ritual="Planning"]');
  await expect(planning).toHaveCSS("border-left-width", "4px");
  await expect(planning).toHaveCSS("border-top-width", "1px");
  await expect(planning).toHaveCSS("border-top-left-radius", "6px");
  await expect(grade.locator('[data-ritual="Daily"]').first()).toHaveText("09:30 Daily");
  await expect(grade.locator('[data-cab="2026-12-14"]')).toContainText("14/12");
  await expect(grade.locator('[data-cab="2026-12-21"]')).toContainText("21/12");
  await expect(grade.locator('[data-cab="2026-12-22"]')).toHaveClass(/\bhoje\b/);
  await expect(grade.locator('[data-dia="2026-12-14"]:not([data-ritual])')).toHaveCSS("background-image", /repeating-linear-gradient/);
  const caixa = (await grade.boundingBox())!;
  const legenda = (await page.locator(".agenda-legenda").boundingBox())!;
  expect(legenda.y).toBeGreaterThanOrEqual(caixa.y + caixa.height);
});

// AG-11 (B-1, colisão): a 984 × 662 e a 1272 × 649, o Daily das 09:30 de 14/12 fica inteiro acima da linha das 10:00 do Planning do mesmo dia,
// e o título do Planning não fica coberto. Base: o Daily de 20 px começa em 9h30 e cobre o início do Planning.
test("AG-11 B-1 a 984 × 662 e a 1272 × 649 o Daily termina antes do Planning e não cobre o título dele", async ({ page, start }) => {
  const app = await start({ env: ambiente(registro()) });
  for (const [largura, altura] of [
    [984, 662],
    [1272, 649],
  ] as const) {
    await page.setViewportSize({ width: largura, height: altura });
    await page.goto(agendaURL(app));
    const rotulo = `${largura}x${altura}`;
    const grade = page.getByTestId("agenda-grade");
    await expect(grade, rotulo).toBeVisible();
    const coluna = (await grade.locator('[data-dia="2026-12-14"]:not([data-ritual])').boundingBox())!;
    const daily = (await grade.locator('[data-dia="2026-12-14"] [data-ritual="Daily"]').boundingBox())!;
    const planning = (await grade.locator('[data-dia="2026-12-14"] [data-ritual="Planning"]').boundingBox())!;
    expect(daily.y, `${rotulo} o Daily sai pela cima da coluna`).toBeGreaterThanOrEqual(coluna.y - 0.5);
    expect(daily.y + daily.height, `${rotulo} o Daily cobre o título do Planning`).toBeLessThanOrEqual(planning.y + 0.5);
  }
});

// AG-12 (B-2, real): a 984 × 662 e a 1272 × 649, nenhum cartão nem cabeçalho corta texto, e cada título de cartão cabe numa linha só
// (a quebra no meio de "Retrospectiva" conta como corte). "feriado nacional", de 25/12, cabe inteiro no cabeçalho.
test("AG-12 B-2 a 984 × 662 e a 1272 × 649 nada corta texto nem parte palavra; Retrospectiva e feriado nacional cabem inteiros", async ({ page, start }) => {
  const app = await start({ env: ambiente(registro()) });
  for (const [largura, altura] of [
    [984, 662],
    [1272, 649],
  ] as const) {
    await page.setViewportSize({ width: largura, height: altura });
    await page.goto(agendaURL(app));
    const rotulo = `${largura}x${altura}`;
    const grade = page.getByTestId("agenda-grade");
    await expect(grade, rotulo).toBeVisible();
    await expect(grade.locator('[data-cab="2026-12-25"]'), rotulo).toContainText("feriado nacional");
    await expect(grade.locator('[data-ritual="Retrospectiva"] b'), rotulo).toHaveText("Retrospectiva");
    // o texto pintado inteiro, sem reticências e sem corte pela caixa (o helper de app.ts confere cada trecho)
    await expect.poll(async () => (await inspect(grade)).cut, { message: `${rotulo} texto cortado` }).toEqual([]);
    // cartão e cabeçalho não cortam na vertical nem na horizontal
    const cortados = await grade.locator("[data-ritual], .dia-cab").evaluateAll((els) => els.filter((e) => e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1).length);
    expect(cortados, `${rotulo} cartão ou cabeçalho corta`).toBe(0);
    // o título de cada cartão é uma linha só: o cartão de 15 min tem 14 px de linha; os outros, 16 px
    const alturas = await grade.locator("[data-ritual] b").evaluateAll((els) => els.map((e) => e.getBoundingClientRect().height));
    expect(alturas.filter((h) => h > 17), `${rotulo} título quebrado no meio da palavra`).toEqual([]);
  }
});

// AG-13 (B-3, real): a 984 × 662 e a 1272 × 649 a página não rola: o conteúdo cabe na janela, na vertical e na horizontal.
// Base: em 984 × 662 a página mede 701 px de altura.
test("AG-13 B-3 a 984 × 662 e a 1272 × 649 a página não rola", async ({ page, start }) => {
  const app = await start({ env: ambiente(registro()) });
  for (const [largura, altura] of [
    [984, 662],
    [1272, 649],
  ] as const) {
    await page.setViewportSize({ width: largura, height: altura });
    await page.goto(agendaURL(app));
    const rotulo = `${largura}x${altura}`;
    await expect(page.getByTestId("agenda-grade"), rotulo).toBeVisible();
    // o esqueleto da carga é mais alto que a página pronta: espera assentar (como na AG-5)
    await expect
      .poll(() => page.evaluate(() => Math.max(document.documentElement.scrollHeight - document.documentElement.clientHeight, document.documentElement.scrollWidth - document.documentElement.clientWidth)), { message: `${rotulo} a página rola` })
      .toBeLessThanOrEqual(0);
  }
});

// AG-14 (B-4, colisão): um Daily movido para as 14:00 (edição já gravada em rituais.jsonl) fica junto da hora dele: a caixa de 16 px
// termina às 14:15, a 984 × 662 e a 1272 × 649. Conta: 14:15 é (855 − 540) / 540 = 58,3% da coluna. Não volta para a linha das 10:00.
test("AG-14 B-4 um Daily movido para as 14:00 termina junto dessa hora, e não volta para as 10:00", async ({ page, start }) => {
  const dir = registro();
  // a edição de 15/12 para as 14:00 (840 min) entra antes de subir o servidor: a agenda só lê o registro
  writeFileSync(join(dir, "rituais.jsonl"), JSON.stringify({ v: 1, tipo: "ritual-editado", factory: FABRICA, ano: 2026, numero: 26, chave: "Daily@2026-12-15", em: "2026-12-20T12:00:00.000Z", campos: { inicio: 840 } }) + "\n");
  const app = await start({ env: ambiente(dir) });
  for (const [largura, altura] of [
    [984, 662],
    [1272, 649],
  ] as const) {
    await page.setViewportSize({ width: largura, height: altura });
    await page.goto(agendaURL(app));
    const rotulo = `${largura}x${altura}`;
    const grade = page.getByTestId("agenda-grade");
    await expect(grade, rotulo).toBeVisible();
    const daily = grade.locator('[data-dia="2026-12-15"] [data-ritual="Daily"]');
    await expect(daily, rotulo).toHaveAttribute("data-inicio", "840");
    const coluna = (await grade.locator('[data-dia="2026-12-15"]:not([data-ritual])').boundingBox())!;
    const caixa = (await daily.boundingBox())!;
    const fimEsperado = coluna.y + (coluna.height * (855 - 540)) / 540;
    expect(Math.abs(caixa.y + caixa.height - fimEsperado), `${rotulo} o Daily não termina na hora dele`).toBeLessThanOrEqual(2);
  }
});

test("AG-ORIGEM: Desfazer conserva a factory de origem após trocar o recorte", async ({ page, start }) => {
  const dir = registro();
  writeFileSync(join(dir, "factories.yaml"), readFileSync(join(dir, "factories.yaml"), "utf8") +
    "- id: vila-ipe\n  nome: Vila Ipê\n  resumo: Inventada.\n  repos: [f-vila]\n");
  const ficha = JSON.stringify({ tipo: "factory", id: "vila-ipe", sigla: "VIP" });
  writeFileSync(join(dir, "factory.jsonl"), ficha + "\n", { flag: "a" });
  const app = await start({ env: ambiente(dir), prepare: estoqueDeTarefas });
  await page.setViewportSize({ width: 1272, height: 649 });
  const mutacoes: Array<{ acao: string; factory: string; chave: string }> = [];
  await page.route(/\/api\/agile\/rituais(?:\?.*)?$/, async (rota) => {
    if (rota.request().method() !== "POST") return rota.continue();
    mutacoes.push(rota.request().postDataJSON());
    await rota.fulfill({ json: { ok: true } });
  });
  await page.goto(agendaURL(app));
  const sugestao = page.getByTestId("agenda-grade").locator('[data-ritual="Refinamento"]');
  await expect(sugestao).toHaveAttribute("data-aceito", "false");
  await sugestao.focus();
  await page.keyboard.press("Enter");
  await page.getByRole("dialog").getByRole("button", { name: "Aceitar sugestão" }).click();
  await expect(page.getByTestId("agenda").getByRole("status")).toContainText("Ritual aceito");
  await page.getByTestId("faixa-seta").click();
  const chegada = page.waitForResponse((r) => r.url().includes("/api/agile/rituais?factory=vila-ipe") && r.ok());
  await page.getByTestId("faixa-lista").getByRole("option", { name: /Vila Ipê/ }).click();
  await chegada;
  await expect(page).toHaveURL(/factory=vila-ipe/);
  await page.getByTestId("agenda").getByRole("button", { name: "Desfazer", exact: true }).click();
  await expect.poll(() => mutacoes.map((m) => [m.acao, m.factory])).toEqual([
    ["aceitar", "loja-aurora"], ["desfazer", "loja-aurora"],
  ]);
  expect(mutacoes[1].chave).toBe(mutacoes[0].chave);
});
