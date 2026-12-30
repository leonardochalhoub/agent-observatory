// Tarefa 305, o quadro por papel na sprint (R-1 a R-4, R-6), no navegador de teste contra o servidor compilado.
// Dados inventados ("Loja Aurora", épico EP-1 "Vitrine", histórias 101, 102 e 103). As rotas de `/api/agile` e `/api/agile/sprints` são simuladas;
// `/api/agile/trabalho` dá só o custo da 101. Relógio: 24/12/2026 12:00 em São Paulo (quinta). A Sprint 26 vai de 14/12 a 25/12.
// Provas: SQ-1 (B-1, A-1), SQ-2 (B-2, A-2), SQ-3 (B-3), SQ-4 (B-4, A-3), SQ-5 (B-5, A-4), SQ-6 (B-5, A-5 na tela), SQ-7 (B-6, A-6, 390 px), SQ-8 (B-7, bl-nota a 390 px).
// Base: a tela da 280 e a barra da 302 e 303. A amostra do Designer é o desenho. Nenhum teste aqui grava no registro real: o servidor usa OBS_AGILE de uma pasta nova.
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Page } from "@playwright/test";
import { expect, test } from "./app";

test.use({ timezoneId: "America/Sao_Paulo" });
test.describe.configure({ timeout: 240_000 });
expect.configure({ timeout: 15_000 });

const FABRICA = "loja-aurora";
const AGORA = "2026-12-24T12:00:00-03:00";
const INICIO = "2026-12-22T18:00:00.000Z"; // 22/12 15:00 em São Paulo: a Sprint 26 começou aqui

/** Uma história como `/api/agile` a entrega (campos que o quadro lê). `coluna` null é cancelada. */
function historia(numero: number, titulo: string, coluna: string | null, pontos: number | null, lugar: number | null) {
  return {
    numero, chave: `LAU-${numero}`, titulo, epico: "EP-1", factory: FABRICA, coluna, esperaVoce: false, bot: "Mestre Padeiro",
    pontos: pontos === null ? null : { valor: pontos, origem: "estimado", porque: null, etapas: null },
    comentarios: 0, comecouEm: null, mexidaEm: "2026-12-24T11:00:00-03:00", terminadaEm: null, lugar, revisao: false,
    estado: coluna === null ? null : { codigo: coluna, texto: coluna }, desde: "2026-12-20T12:00:00-03:00", pedidaEm: "2026-12-18T09:00:00-03:00",
    medidoMin: null, comparacao: null,
  };
}
const EPICO = { chave: "EP-1", factory: FABRICA, nome: "Vitrine", objetivo: "A vitrine muda a cada estação.", cor: "rosa" };

/**
 * A cena: 101 em andamento (3 pontos, na sprint, entrou no começo), 102 planejada (5 pontos, na sprint, entrou depois do começo), 103 planejada
 * (2 pontos, fora da sprint). A rota de POST grava o que chegou e responde com a pertença nova.
 */
async function cena(page: Page, inicio: number[] = [101, 102], ordem: number[] = []) {
  await page.clock.setFixedTime(new Date(AGORA)); // o quadro conta os dias pelo relógio do navegador, não pelo do servidor
  const dono = { membros: new Set(inicio) };
  const pedidos: Record<string, unknown>[] = [];
  const historias = [historia(101, "Vitrine no ar", "andamento", 3, 1), historia(102, "Carrinho", "planejada", 5, 1), historia(103, "Frete", "planejada", 2, 2)];
  const membros = () => [...dono.membros].sort((a, b) => a - b).map((n) => ({ numero: n, depois: n === 102 }));
  await page.route(/\/api\/agile(\?.*)?$/, (rota) =>
    rota.fulfill({ json: { factories: [{ id: FABRICA, nome: "Loja Aurora", sigla: "LAU" }], epicos: [EPICO], historias, avisos: [], ordem: { versao: 1, lista: ordem }, faixas: {} } }),
  );
  await page.route(/\/api\/agile\/trabalho(\?.*)?$/, (rota) => rota.fulfill({ json: { custos: { "101": 1_000_000 } } }));
  await page.route(/\/api\/agile\/sprints(\?.*)?$/, async (rota) => {
    if (rota.request().method() === "POST") {
      const corpo = rota.request().postDataJSON() as { acao: string; historia: number };
      pedidos.push(corpo);
      if (corpo.acao === "sair") dono.membros.delete(corpo.historia);
      else dono.membros.add(corpo.historia);
      return rota.fulfill({ json: { mudou: true, membros: membros() } });
    }
    return rota.fulfill({
      json: { factory: FABRICA, aberta: { ano: 2026, numero: 26, iniciouEm: INICIO }, proxima: null, revisoes: [], membros: membros() },
    });
  });
  return { pedidos };
}

const painel = (page: Page) => page.locator("section.quadro");

// SQ-1 (B-1, A-1): a visão Quadro abre como Scrum Master; as cinco colunas estão na ordem do Dashboard.
test("SQ-1 B-1 A-1 a visão Quadro abre no Scrum Master, com as colunas na ordem do Dashboard", async ({ page, start }) => {
  const dir = mkdtempSync(join(tmpdir(), "quadro-sprint-"));
  writeFileSync(join(dir, "factory.jsonl"), JSON.stringify({ tipo: "factory", id: FABRICA, sigla: "LAU" }) + "\n");
  const app = await start({ env: { OBS_AGILE: dir, FABRICA_DESEMPENHO_DIR: dir, OBS_NOW: AGORA } });
  await cena(page);
  await page.setViewportSize({ width: 1272, height: 649 });
  await page.goto(app.url(`/agile?visao=quadro&factory=${FABRICA}`));
  await expect(page.getByRole("button", { name: "Scrum Master" })).toHaveAttribute("aria-pressed", "true");
  await expect(painel(page).locator('[data-testid="quadro-cartao"]').first()).toBeVisible(); // o quadro carregou
  const colunas = await painel(page).locator("section.quadro-coluna[data-coluna]").evaluateAll((es) => es.map((e) => (e as HTMLElement).dataset.coluna));
  // a ordem do Dashboard: planejada, andamento, esperando, erro, concluida
  expect(colunas.slice(0, 5)).toEqual(["planejada", "andamento", "esperando", "erro", "concluida"]);
});

// SQ-2 (B-2, A-2): só as da sprint aparecem; o chip "Fora da sprint" conta a 103.
test("SQ-2 B-2 A-2 o quadro mostra só as histórias da sprint, e o chip conta as de fora", async ({ page, start }) => {
  const dir = mkdtempSync(join(tmpdir(), "quadro-sprint-"));
  writeFileSync(join(dir, "factory.jsonl"), JSON.stringify({ tipo: "factory", id: FABRICA, sigla: "LAU" }) + "\n");
  const app = await start({ env: { OBS_AGILE: dir, FABRICA_DESEMPENHO_DIR: dir, OBS_NOW: AGORA } });
  await cena(page);
  await page.setViewportSize({ width: 1272, height: 649 });
  await page.goto(app.url(`/agile?visao=quadro&factory=${FABRICA}`));
  await expect(painel(page).locator('[data-testid="quadro-cartao"][data-numero="101"]')).toBeVisible();
  await expect(painel(page).locator('[data-testid="quadro-cartao"][data-numero="103"]')).toHaveCount(0); // 103 está fora da sprint
  await expect(page.getByTestId("sprint-barra")).toContainText("Sprint 26");
  // 3 pontos (101) + 5 pontos (102) = 8 pontos na sprint; a conta da barra só soma os da sprint
  await expect(page.getByTestId("sprint-barra")).toContainText("de 8 pontos");
  await expect(page.getByRole("button", { name: "Fora da sprint: 1" })).toBeVisible();
});

// SQ-3 (B-3): Product Owner e Project Manager mudam o que cada cartão e cada sinal mostram.
test("SQ-3 B-3 o Product Owner vê os pontos que faltam dar; o Project Manager vê os dias úteis e os pontos abertos", async ({ page, start }) => {
  const dir = mkdtempSync(join(tmpdir(), "quadro-sprint-"));
  writeFileSync(join(dir, "factory.jsonl"), JSON.stringify({ tipo: "factory", id: FABRICA, sigla: "LAU" }) + "\n");
  const app = await start({ env: { OBS_AGILE: dir, FABRICA_DESEMPENHO_DIR: dir, OBS_NOW: AGORA } });
  await cena(page);
  await page.setViewportSize({ width: 1272, height: 649 });
  await page.goto(app.url(`/agile?visao=quadro&factory=${FABRICA}&papel=po`));
  // 101 e 102 são abertas sem os pontos do dono (nenhuma tem "seu" valor nesta cena): duas
  await expect(page.getByText("Abertas sem seus pontos: 2")).toBeVisible();
  await page.goto(app.url(`/agile?visao=quadro&factory=${FABRICA}&papel=pm`));
  // quinta 24/12 para sexta 25/12 (fim da Sprint 26): 1 dia útil; 101 (3 pts) e 102 (5 pts) abertas: 8 pts
  await expect(page.getByText("Dias úteis restantes: 1 · 8 pts abertos")).toBeVisible();
  // custo: só a 101 tem custo na cena, então a 102 falta (parcial, nunca zero)
  await expect(page.getByText("custo não calculado")).toBeVisible();
});

// SQ-4 (B-4, A-3): cada cartão leva à tarefa pela mesma ligação de sempre.
test("SQ-4 B-4 A-3 o cartão leva à tarefa, /tarefas/<número>", async ({ page, start }) => {
  const dir = mkdtempSync(join(tmpdir(), "quadro-sprint-"));
  writeFileSync(join(dir, "factory.jsonl"), JSON.stringify({ tipo: "factory", id: FABRICA, sigla: "LAU" }) + "\n");
  const app = await start({ env: { OBS_AGILE: dir, FABRICA_DESEMPENHO_DIR: dir, OBS_NOW: AGORA } });
  await cena(page);
  await page.setViewportSize({ width: 1272, height: 649 });
  await page.goto(app.url(`/agile?visao=quadro&factory=${FABRICA}`));
  await expect(painel(page).locator('a[href="/tarefas/101"]')).toHaveCount(1);
});

// SQ-5 (B-5, A-4): a 102 entrou depois do começo e aparece marcada; tirar a 101 muda a conta e grava uma linha de pedido, só isso.
test("SQ-5 B-5 A-4 a entrada depois do começo fica marcada, e tirar da sprint pede ao servidor", async ({ page, start }) => {
  const dir = mkdtempSync(join(tmpdir(), "quadro-sprint-"));
  writeFileSync(join(dir, "factory.jsonl"), JSON.stringify({ tipo: "factory", id: FABRICA, sigla: "LAU" }) + "\n");
  const app = await start({ env: { OBS_AGILE: dir, FABRICA_DESEMPENHO_DIR: dir, OBS_NOW: AGORA } });
  const { pedidos } = await cena(page);
  await page.setViewportSize({ width: 1272, height: 649 });
  await page.goto(app.url(`/agile?visao=quadro&factory=${FABRICA}`));
  await expect(page.getByText("entrou depois do começo")).toHaveCount(1); // só a 102
  await painel(page).locator('[data-testid="quadro-cartao"][data-numero="101"]').locator("xpath=ancestor::li[1]").getByRole("button", { name: "Tirar da sprint" }).click();
  await expect.poll(() => pedidos.length).toBe(1);
  expect(pedidos[0]).toEqual({ acao: "sair", historia: 101, factory: FABRICA });
  await expect(painel(page).locator('[data-testid="quadro-cartao"][data-numero="101"]')).toHaveCount(0);
});

// SQ-6 (B-6, A-6): a 390 px nada rola para o lado e os botões de papel têm 44 px de altura.
test("SQ-6 B-6 A-6 a 390 px o quadro cabe sem rolar para o lado e os botões de papel têm 44 px", async ({ page, start }) => {
  const dir = mkdtempSync(join(tmpdir(), "quadro-sprint-"));
  writeFileSync(join(dir, "factory.jsonl"), JSON.stringify({ tipo: "factory", id: FABRICA, sigla: "LAU" }) + "\n");
  const app = await start({ env: { OBS_AGILE: dir, FABRICA_DESEMPENHO_DIR: dir, OBS_NOW: AGORA } });
  await cena(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(app.url(`/agile?visao=quadro&factory=${FABRICA}&papel=pm`));
  const largura = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(largura).toBeLessThanOrEqual(0); // 0 px de rolagem para o lado
  await page.getByTestId("sprint-abre").click(); // tarefa 381: no celular os papéis ficam atrás deste botão
  const alto = (await page.getByRole("button", { name: "Project Manager", exact: true }).boundingBox())!.height;
  expect(alto).toBeGreaterThanOrEqual(44); // 44 px, o alvo de toque da tela pequena
});

// SQ-7 (B-7, sobra da 280): a 390 px a nota do topo do Backlog ocupa a largura inteira (358 px de 390, não 167).
test("SQ-7 B-7 a 390 px a nota do Backlog ocupa a linha toda", async ({ page, start }) => {
  const dir = mkdtempSync(join(tmpdir(), "quadro-sprint-"));
  writeFileSync(join(dir, "factory.jsonl"), JSON.stringify({ tipo: "factory", id: FABRICA, sigla: "LAU" }) + "\n");
  const app = await start({ env: { OBS_AGILE: dir, FABRICA_DESEMPENHO_DIR: dir, OBS_NOW: AGORA } });
  await cena(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(app.url(`/agile?visao=backlog&factory=${FABRICA}`));
  // a nota tem a largura do cabeçalho: 390 px menos as margens de 16 px dos dois lados = 358 px; o piso de 300 px prova que não ficou com 167
  const nota = (await page.locator(".bl-nota").boundingBox())!;
  expect(nota.width).toBeGreaterThanOrEqual(300);
});

// SQ-8 (B-8, A-3): a volta. A página da tarefa leva ao quadro na história dela, e o quadro foca o cartão.
test("SQ-8 B-8 A-3 a tarefa volta à história no quadro", async ({ page, start }) => {
  const dir = mkdtempSync(join(tmpdir(), "quadro-sprint-"));
  writeFileSync(join(dir, "factory.jsonl"), JSON.stringify({ tipo: "factory", id: FABRICA, sigla: "LAU" }) + "\n");
  const app = await start({ env: { OBS_AGILE: dir, FABRICA_DESEMPENHO_DIR: dir, OBS_NOW: AGORA } });
  await cena(page);
  await page.setViewportSize({ width: 1272, height: 649 });
  await page.goto(app.url("/tarefas/101"));
  await page.getByRole("link", { name: "Ver no quadro ›" }).click();
  await expect(page).toHaveURL(/\/agile\?visao=quadro&historia=101/);
  await expect(painel(page).locator('a[href="/tarefas/101"]')).toBeFocused();
});

// Folha "quadro-usavel": os defeitos de uso que o Designer apontou (nota 6,0).
async function abreQuadro(page: Page, start: (o: { env: Record<string, string> }) => Promise<{ url: (c: string) => string }>, inicio: number[], largura = 1248, altura = 790, ordem: number[] = []) {
  const dir = mkdtempSync(join(tmpdir(), "quadro-usavel-"));
  writeFileSync(join(dir, "factory.jsonl"), JSON.stringify({ tipo: "factory", id: FABRICA, sigla: "LAU" }) + "\n");
  const app = await start({ env: { OBS_AGILE: dir, FABRICA_DESEMPENHO_DIR: dir, OBS_NOW: AGORA } });
  await cena(page, inicio, ordem);
  await page.setViewportSize({ width: largura, height: altura });
  await page.goto(app.url(`/agile?visao=quadro&factory=${FABRICA}`));
  await expect(page.getByTestId("sprint-barra")).toContainText("Sprint 26");
}

for (const tema of ["light", "dark"] as const) {
  test(`QU-1 B-1 o chip ligado se vê e diz como voltar (${tema})`, async ({ page, start }) => {
    await page.emulateMedia({ colorScheme: tema });
    await abreQuadro(page, start, [101, 102]);
    await page.getByRole("button", { name: "Fora da sprint: 1" }).click();
    const volta = page.getByRole("button", { name: "Voltar à sprint" });
    await expect(volta).toHaveAttribute("aria-pressed", "true");
    const cores = await volta.evaluate((e) => ({ letra: getComputedStyle(e).color, fundo: getComputedStyle(e).backgroundColor }));
    expect(cores.fundo).not.toBe("rgba(0, 0, 0, 0)"); // fundo cheio, não transparente
    expect(cores.fundo).not.toBe(cores.letra);
    await volta.click();
    await expect(page.getByRole("button", { name: "Fora da sprint: 1" })).toHaveAttribute("aria-pressed", "false");
  });
}

test("QU-2 B-2 a sprint vazia abre o quadro com todas, diz isso em uma linha, e não tem chip nem botão de contagem", async ({ page, start }) => {
  await abreQuadro(page, start, [], 1248, 790, [103, 102]);
  // nenhuma na sprint: as três aparecem, e a linha diz que ali estão todas
  await expect(page.getByText("Nada na Sprint 26 ainda. Aqui estão todas as tarefas.")).toBeVisible();
  await expect(painel(page).locator('[data-testid="quadro-cartao"]')).toHaveCount(3);
  await expect(page.getByRole("button", { name: "Fora da sprint: 3" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Ver as tarefas" })).toHaveCount(0);
});

/** O quadro com a resposta de `/api/agile/sprints` trocada (só o GET); o POST segue o da cena. */
async function quadroComSprints(page: Page, start: (o: { env: Record<string, string> }) => Promise<{ url: (c: string) => string }>, caminho: string, sprints: { status?: number; json?: unknown }) {
  const dir = mkdtempSync(join(tmpdir(), "quadro-com-cartoes-"));
  writeFileSync(join(dir, "factory.jsonl"), JSON.stringify({ tipo: "factory", id: FABRICA, sigla: "LAU" }) + "\n");
  const app = await start({ env: { OBS_AGILE: dir, FABRICA_DESEMPENHO_DIR: dir, OBS_NOW: AGORA } });
  await cena(page);
  await page.route(/\/api\/agile\/sprints(\?.*)?$/, (rota) => (rota.request().method() === "GET" ? rota.fulfill(sprints) : rota.fallback()));
  await page.setViewportSize({ width: 1272, height: 649 });
  await page.goto(app.url(caminho));
}

// QS-1 (B-1, B-4, B-5, R-8): sem sprint aberta, a planejada com histórias não filtra: as três aparecem, a linha diz que não há sprint aberta, e os dias úteis somem.
test("QS-1 B-1 B-4 B-5 sem sprint aberta, a planejada não filtra: todas aparecem, a linha diz isso, e o PM não vê dias úteis", async ({ page, start }) => {
  await quadroComSprints(page, start, `/agile?visao=quadro&factory=${FABRICA}`, {
    json: { factory: FABRICA, aberta: null, proxima: { ano: 2026, numero: 27, inicio: "2026-12-28", fim: "2027-01-01", semanas: 1 }, revisoes: [], membros: [{ numero: 102, depois: false }] },
  });
  await expect(page.getByText("Nenhuma sprint aberta. Aqui estão todas as tarefas.")).toBeVisible();
  await expect(painel(page).locator('[data-testid="quadro-cartao"]')).toHaveCount(3);
  await expect(page.getByRole("button", { name: /Fora da sprint/ })).toHaveCount(0);
  await page.getByRole("button", { name: "Project Manager" }).click();
  await expect(page.getByText("Dias úteis restantes")).toHaveCount(0);
});

// QS-3 (entrada): `sprint=tudo` no endereço mostra as três, com a sprint cheia, e o chip diz como voltar; sem linha de sprint vazia.
test("QS-3 entrada sprint=tudo no endereço mostra as três com o chip ligado, e não diz sprint vazia", async ({ page, start }) => {
  const dir = mkdtempSync(join(tmpdir(), "quadro-com-cartoes-"));
  writeFileSync(join(dir, "factory.jsonl"), JSON.stringify({ tipo: "factory", id: FABRICA, sigla: "LAU" }) + "\n");
  const app = await start({ env: { OBS_AGILE: dir, FABRICA_DESEMPENHO_DIR: dir, OBS_NOW: AGORA } });
  await cena(page); // 101 e 102 na sprint aberta, 103 fora
  await page.setViewportSize({ width: 1272, height: 649 });
  await page.goto(app.url(`/agile?visao=quadro&factory=${FABRICA}&sprint=tudo`));
  await expect(painel(page).locator('[data-testid="quadro-cartao"]')).toHaveCount(3);
  await expect(page.getByRole("button", { name: "Voltar à sprint" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText("Aqui estão todas as tarefas.")).toHaveCount(0);
});

// QS-4 (falha): sem a resposta de sprints, o quadro não afirma que não há sprint aberta: a linha não aparece e as tarefas seguem.
test("QS-4 falha sem a resposta de sprints, a linha não diz que não há sprint aberta, e as tarefas seguem", async ({ page, start }) => {
  await quadroComSprints(page, start, `/agile?visao=quadro&factory=${FABRICA}`, { status: 500, json: { erro: "falha interna" } });
  await expect(painel(page).locator('[data-testid="quadro-cartao"]')).toHaveCount(3);
  await expect(page.getByText("Nenhuma sprint aberta.")).toHaveCount(0);
});

for (const [largura, altura] of [[1248, 790], [984, 662]] as const) {
  test(`QU-3 B-4 a ${largura} px a sprint cabe numa linha, com Iniciar à direita`, async ({ page, start }) => {
    await abreQuadro(page, start, [101, 102], largura, altura);
    const barra = (await page.getByTestId("sprint-barra").boundingBox())!;
    expect(barra.height).toBeLessThanOrEqual(56); // uma linha: o botão tem até 44 px
    const botao = (await page.getByRole("button", { name: "Iniciar a Sprint 26" }).or(page.getByRole("button", { name: "Fechar a sprint" })).boundingBox())!;
    expect(barra.x + barra.width - (botao.x + botao.width)).toBeLessThanOrEqual(4); // à direita
    expect(barra.width).toBeGreaterThanOrEqual(largura - 80); // a linha toda: a página tem 24 px de margem de cada lado
  });
}
