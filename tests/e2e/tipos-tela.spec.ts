// T-20261225-tipos-tela (eval_2): a página /tipos-de-tarefas no navegador, com a resposta de /api/tipos inventada (tests/fixtures/tipos/tabela.json). Tudo inventado.
// Medidas à mão, em segundos (tempo) e em contagens:
//   tela-inventada, 10 casos: 600 900 1200 1500 1800 2100 2400 2700 3000 6000
//     mediana (1800 + 2100) / 2 = 1950; p90 3000 + 0,1 x 3000 = 3300; p99 3000 + 0,91 x 3000 = 5730; maior 6000
//   dados-inventados, 9 casos: 300 600 ... 2700; mediana 1500 (o quinto); sem p90 nem p99; maior 2700
//   tarefa-tela, 12 casos: 600 1200 ... 7200; mediana (3600 + 4200) / 2 = 3900; p90 6000 + 0,9 x 600 = 6540; p99 6600 + 0,89 x 600 = 7134; maior 7200
//   geral-inventado, 4 casos: 100 200 300 400; mediana 250; maior 400
//   contrato-inventado: 0 casos, tudo nulo
// Os nomes em inglês vêm do próprio tipo (tabela.json): "Invented screen" etc.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Page } from "@playwright/test";
import { expect, REPO, test } from "./app";

test.use({ hasTouch: true, viewport: { width: 1272, height: 649 } });
test.describe.configure({ timeout: 60_000 });
expect.configure({ timeout: 15_000 });

const TABELA = JSON.parse(readFileSync(join(REPO, "tests/fixtures/tipos/tabela.json"), "utf8")) as { tipos: Record<string, unknown>[] };
const tipo = (id: string) => TABELA.tipos.find((t) => t.id === id)!;
// o que aparece ao abrir: por casos, maior primeiro; o de 0 casos fica recolhido
const PADRAO = ["tarefa-tela", "tela-inventada", "dados-inventados", "geral-inventado"];

type Med = { casos: number; mediana: number; p90: number | null; p99: number | null; maior: number };
const med = (casos: number, mediana: number, p90: number | null, p99: number | null, maior: number): Med => ({ casos, mediana, p90, p99, maior });
const linha = (id: string, casos: number, tempo: Med | null, custo: Med | null, testes: Med | null) => ({
  tipo: tipo(id),
  casos,
  tempo,
  tokens: null,
  custo,
  testes,
  tokensSemDado: casos,
  custoSemDado: casos - (custo?.casos ?? 0),
  testesSemDado: casos - (testes?.casos ?? 0),
});
const TIPOS = [
  linha("tela-inventada", 10, med(10, 1950, 3300, 5730, 6000), null, med(10, 5, 5, 5, 5)),
  linha("dados-inventados", 9, med(9, 1500, null, null, 2700), null, null),
  linha("contrato-inventado", 0, null, null, null),
  linha("geral-inventado", 4, med(4, 250, null, null, 400), med(4, 100, null, null, 150), null),
  linha("tarefa-tela", 12, med(12, 3900, 6540, 7134, 7200), med(12, 900, 900, 900, 900), null),
];
const RESPOSTA = { tipos: TIPOS, semTipo: { etapa: 3, tarefa: 2 }, avisos: [], intervalo: { de: "2026-12-21", ate: "2026-12-27" } };

/** Serve a resposta (ou outra) e guarda os pedidos. */
async function abre(page: Page, url: string, resposta: unknown = RESPOSTA) {
  const pedidos: URLSearchParams[] = [];
  await page.route("**/api/tipos?*", (rota) => {
    pedidos.push(new URL(rota.request().url()).searchParams);
    return rota.fulfill({ json: resposta });
  });
  await page.goto(url);
  return pedidos;
}
const lista = (page: Page) => page.getByTestId("tipos-lista").locator("[data-tipo]");
const ids = (page: Page) => lista(page).evaluateAll((els) => els.map((e) => e.getAttribute("data-tipo")));
const detalhe = (page: Page) => page.getByTestId("tipo-detalhe");
const medida = (page: Page, nome: string) => page.locator(`[data-medida="${nome}"]`);

test("TT-1: o menu abre a página, com o título e o pedido de semana por padrão", async ({ page, start }) => {
  const app = await start();
  const pedidos = await abre(page, app.url("/desempenho"));
  await page.getByRole("button", { name: /Mais páginas: Desempenho, Ingestão, Agentes, Bots, Tipos de Tarefas, Linhagem e Vigia, Teste Simples/ }).click();
  await page.locator("#mais-paginas").getByRole("link", { name: /Tipos de Tarefas/ }).click();
  await expect(page).toHaveURL(/\/tipos-de-tarefas$/);
  await expect(page).toHaveTitle("Tipos de Tarefas · Agent Observatory");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Tipos de Tarefas");
  await expect.poll(() => pedidos.map(String)).toContain("periodo=semana");
  await expect.poll(() => ids(page)).toEqual(PADRAO);
});

test("TT-2: ordem por tempo, custo e casos; busca por nome; limpar a busca volta a tudo", async ({ page, start }) => {
  const app = await start();
  await abre(page, app.url("/tipos-de-tarefas"));
  await expect.poll(() => ids(page)).toEqual(PADRAO);
  await page.getByTestId("tipos-ordem").selectOption("tempo");
  // mediana maior primeiro: 3900, 1950, 1500, 250; sem medida no fim
  await expect.poll(() => ids(page)).toEqual(PADRAO);
  await page.getByTestId("tipos-ordem").selectOption("custo");
  // só têm custo tarefa (900) e geral (100); os sem dado seguem na ordem da tabela
  await expect.poll(() => ids(page)).toEqual(["tarefa-tela", "geral-inventado", "tela-inventada", "dados-inventados"]);
  await page.getByTestId("tipos-ordem").selectOption("casos");
  await expect.poll(() => ids(page)).toEqual(PADRAO);
  await page.getByTestId("tipos-ordem").selectOption("tabela");
  await expect(page.getByTestId("tipos-ordem").locator('option[value="tabela"]')).toHaveText("Ordem da spec");
  await expect.poll(() => ids(page)).toEqual(["tela-inventada", "dados-inventados", "geral-inventado", "tarefa-tela"]);
  await page.getByRole("searchbox").fill("contrato");
  await expect.poll(() => ids(page)).toEqual(["contrato-inventado"]);
  await page.getByRole("searchbox").fill("");
  await page.getByTestId("tipos-ordem").selectOption("casos");
  await expect.poll(() => ids(page)).toEqual(PADRAO);
});

test("TT-3: o detalhe abre pelo mouse, pelo toque e pelo teclado", async ({ page, start }) => {
  const app = await start();
  await abre(page, app.url("/tipos-de-tarefas"));
  await expect.poll(() => ids(page)).toEqual(PADRAO);
  await page.getByTestId("tipos-lista").locator('[data-tipo="tela-inventada"]').click();
  await expect(detalhe(page)).toHaveAttribute("data-detalhe", "tela-inventada");
  await page.getByTestId("tipos-lista").locator('[data-tipo="dados-inventados"]').tap();
  await expect(detalhe(page)).toHaveAttribute("data-detalhe", "dados-inventados");
  await page.getByTestId("tipos-lista").locator('[data-tipo="geral-inventado"]').focus();
  await page.keyboard.press("Enter");
  await expect(detalhe(page)).toHaveAttribute("data-detalhe", "geral-inventado");
});

test("TT-4: com dez casos há p90 e p99; com nove, só mediana e maior", async ({ page, start }) => {
  const app = await start();
  await abre(page, app.url("/tipos-de-tarefas"));
  await page.getByTestId("tipos-lista").locator('[data-tipo="tela-inventada"]').click();
  const tempo = medida(page, "tempo");
  await expect(tempo).toHaveAttribute("data-casos", "10");
  await expect(tempo).toHaveAttribute("data-mediana", "1950");
  await expect(tempo).toHaveAttribute("data-p90", "3300");
  await expect(tempo).toHaveAttribute("data-p99", "5730");
  await expect(tempo).toHaveAttribute("data-maior", "6000");
  await expect(medida(page, "testes")).toHaveAttribute("data-mediana", "5");
  await page.getByTestId("tipos-lista").locator('[data-tipo="dados-inventados"]').click();
  await expect(medida(page, "tempo")).toHaveAttribute("data-casos", "9");
  await expect(medida(page, "tempo")).toHaveAttribute("data-mediana", "1500");
  await expect(medida(page, "tempo")).toHaveAttribute("data-maior", "2700");
  // sem p90 nem p99: o atributo nem existe (nunca zero no lugar)
  await expect(medida(page, "tempo")).not.toHaveAttribute("data-p90");
  await expect(medida(page, "tempo")).not.toHaveAttribute("data-p99");
});

test("TT-5: sem tabela, a tela diz por quê; os sem tipo entram com a contagem", async ({ page, start }) => {
  const app = await start();
  await abre(page, app.url("/tipos-de-tarefas"), { tipos: [], semTipo: { etapa: 3, tarefa: 2 }, avisos: [{ tipo: "sem-tabela" }] });
  await expect(page.locator('[data-aviso="sem-tabela"]')).toBeVisible();
  await expect(page.getByTestId("sem-tipo")).toHaveAttribute("data-etapa", "3");
  await expect(page.getByTestId("sem-tipo")).toHaveAttribute("data-tarefa", "2");
  await expect(lista(page)).toHaveCount(0);
});

test("TT-6: factory e período vão no pedido; trocar o período mantém a factory", async ({ page, start }) => {
  const app = await start();
  const pedidos = await abre(page, app.url("/tipos-de-tarefas?periodo=dia&factory=horta"));
  await expect.poll(() => pedidos.map(String)).toContain("periodo=dia&factory=horta");
  await page.getByTestId("periodo-mes").click();
  await expect.poll(() => pedidos.map(String)).toContain("periodo=mes&factory=horta");
  await expect(page.getByTestId("periodo-mes")).toHaveAttribute("aria-pressed", "true");
});

test("TT-7: a tela troca de idioma: título e nomes do servidor em inglês", async ({ page, start }) => {
  const app = await start();
  await abre(page, app.url("/tipos-de-tarefas"));
  await page.getByRole("radio", { name: "English (United States)", exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "en-US");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Task Types");
  await page.getByTestId("tipos-lista").locator('[data-tipo="tela-inventada"]').click();
  await expect(detalhe(page)).toContainText("Invented screen");
});

test("TT-8: a pausa da atualização ao vivo alterna o rótulo do botão", async ({ page, start }) => {
  const app = await start();
  await abre(page, app.url("/tipos-de-tarefas"));
  await page.locator(".ao-vivo button").first().click();
  await page.getByRole("button", { name: "Pausar atualização", exact: true }).click();
  await expect(page.getByRole("button", { name: "Retomar atualização", exact: true })).toBeVisible();
});

test("TT-9: cabe em 1272 x 649, 984 e 390, sem rolagem horizontal; as cinco linhas aparecem sem rolar a 1272", async ({ page, start }) => {
  const app = await start();
  await abre(page, app.url("/tipos-de-tarefas"));
  await expect.poll(() => ids(page)).toEqual(PADRAO);
  for (const [largura, altura] of [[1272, 649], [984, 662], [390, 844]] as const) {
    await page.setViewportSize({ width: largura, height: altura });
    const rolagem = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(rolagem, `${largura}: rolagem horizontal`).toBeLessThanOrEqual(0);
    const fora = await lista(page).evaluateAll((els) => els.filter((e) => e.getBoundingClientRect().right > window.innerWidth + 0.5).length);
    expect(fora, `${largura}: linhas que passam da largura`).toBe(0);
    if (largura === 1272) {
      const ultima = (await lista(page).last().boundingBox())!;
      expect(ultima.y + ultima.height, "1272: a última linha cabe em 649").toBeLessThanOrEqual(altura);
    }
  }
});

test("TT-10: com 17 tipos, a página não rola a 1272 x 649 e a lista rola por dentro até o último", async ({ page, start }) => {
  const app = await start();
  const muitos = Array.from({ length: 17 }, (_, i) => ({ ...TIPOS[0]!, tipo: { ...TIPOS[0]!.tipo, id: `inventado-${i}` } }));
  await page.setViewportSize({ width: 1272, height: 649 });
  await abre(page, app.url("/tipos-de-tarefas"), { ...RESPOSTA, tipos: muitos, avisos: [{ tipo: "sem-contrato", casos: 3 }] });
  await expect(lista(page)).toHaveCount(17);
  await lista(page).first().click();
  const sobra = () => page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
  await expect.poll(sobra).toBeLessThanOrEqual(0);
  await lista(page).last().click();
  await expect(detalhe(page)).toHaveAttribute("data-detalhe", "inventado-16");
  expect(await sobra()).toBeLessThanOrEqual(0);
});

test("TT-11: abre já no primeiro tipo com casos e explica o que é tipo e caso, em 14 px", async ({ page, start }) => {
  const app = await start();
  await abre(page, app.url("/tipos-de-tarefas"));
  await expect(detalhe(page)).toHaveAttribute("data-detalhe", "tarefa-tela");
  const frase = page.getByTestId("tipos-frase");
  await expect(frase).toContainText("tipo");
  await expect(frase).toContainText("caso");
  await expect(frase).toHaveCSS("font-size", "14px");
});

test("TT-12: os de 0 casos ficam recolhidos num botão, e cada linha tem a barra de 6 px com o número de casos", async ({ page, start }) => {
  const app = await start();
  await abre(page, app.url("/tipos-de-tarefas"));
  const recolhidos = page.getByTestId("sem-casos");
  await expect(recolhidos).toHaveText("Sem casos neste período (1)");
  await expect(recolhidos).toHaveAttribute("aria-expanded", "false");
  await recolhidos.click();
  await expect.poll(() => ids(page)).toEqual([...PADRAO, "contrato-inventado"]);
  const barra = (id: string) => page.locator(`[data-tipo="${id}"] [data-barra]`).boundingBox();
  const [maior, menor] = [(await barra("tarefa-tela"))!, (await barra("geral-inventado"))!];
  expect(Math.round(maior.height)).toBe(6);
  expect(Math.abs(menor.width / maior.width - 4 / 12)).toBeLessThan(0.05);
});

test("TT-13: o aviso sem contrato tem ícone e a linha Sem tipo dentro dele", async ({ page, start }) => {
  const app = await start();
  await abre(page, app.url("/tipos-de-tarefas"), { ...RESPOSTA, avisos: [{ tipo: "sem-contrato", casos: 3 }] });
  const aviso = page.locator('[data-aviso="sem-contrato"]');
  await expect(aviso.locator("svg")).toHaveCount(1);
  await expect(aviso.getByTestId("sem-tipo")).toHaveAttribute("data-etapa", "3");
});

test("TT-14: Personalizado, o da faixa, pede as datas e mantém a factory", async ({ page, start }) => {
  const app = await start();
  const pedidos = await abre(page, app.url("/tipos-de-tarefas?factory=horta"));
  await page.getByRole("button", { name: "Personalizado", exact: true }).click();
  const painel = page.getByRole("dialog", { name: "Personalizado", exact: true });
  await painel.getByLabel("De", { exact: true }).fill("01/12/2026");
  await painel.getByLabel("Até", { exact: true }).fill("05/12/2026");
  await painel.getByRole("button", { name: "Aplicar", exact: true }).click();
  await expect.poll(() => pedidos.map(String)).toContain("periodo=intervalo&factory=horta&from=2026-12-01&to=2026-12-05");
});

test("TT-15: período com 44 px abaixo de 1200; a 984, factory e Ao vivo na linha 1 e o período na linha 2", async ({ page, start }) => {
  const app = await start();
  await page.setViewportSize({ width: 984, height: 662 });
  await abre(page, app.url("/tipos-de-tarefas"));
  await expect.poll(() => ids(page)).toEqual(PADRAO);
  const periodo = (await page.getByTestId("periodo-semana").boundingBox())!;
  const personalizado = (await page.getByRole("button", { name: "Personalizado", exact: true }).boundingBox())!;
  const vivo = (await page.locator(".ao-vivo").boundingBox())!;
  expect(periodo.height).toBeGreaterThanOrEqual(44);
  // tarefa 327: o grupo inteiro numa linha, abaixo da linha da factory e do Ao vivo
  const nome = (await page.getByTestId("faixa-nome").boundingBox())!;
  const meio = (c: { y: number; height: number }) => c.y + c.height / 2;
  expect(Math.abs(meio(personalizado) - meio(periodo))).toBeLessThan(8);
  expect(Math.abs(meio(vivo) - meio(nome))).toBeLessThan(8);
  expect(periodo.y).toBeGreaterThanOrEqual(vivo.y + vivo.height);
});

test("TT-16: a 1272 nenhuma linha da lista aparece cortada ao meio", async ({ page, start }) => {
  const app = await start();
  const muitos = Array.from({ length: 17 }, (_, i) => ({ ...TIPOS[0]!, tipo: { ...TIPOS[0]!.tipo, id: `inventado-${i}` } }));
  await abre(page, app.url("/tipos-de-tarefas"), { ...RESPOSTA, tipos: muitos, avisos: [{ tipo: "sem-contrato", casos: 3 }] });
  await expect(lista(page)).toHaveCount(17);
  const cortadas = () =>
    page.getByTestId("tipos-lista").evaluate((ul) => {
      const fim = Math.min(ul.getBoundingClientRect().bottom, document.querySelector("footer")!.getBoundingClientRect().top);
      return [...ul.querySelectorAll("[data-tipo]")].map((b) => b.getBoundingClientRect()).filter((r) => r.top < fim - 0.5 && r.bottom > fim + 0.5).length;
    });
  await expect.poll(cortadas).toBe(0);
});

test("TT-17: o detalhe vai até perto do rodapé e rola por dentro, a 1272 e a 984", async ({ page, start }) => {
  const app = await start();
  for (const [width, height] of [[1272, 649], [984, 662]] as const) {
    await page.setViewportSize({ width, height });
    await abre(page, app.url("/tipos-de-tarefas"));
    await expect(detalhe(page)).toHaveAttribute("data-detalhe", "tarefa-tela");
    // folga entre o fim do detalhe e o rodapé: de 0 a 24 px (a margem da página)
    const folga = () =>
      detalhe(page).evaluate((d) => Math.round(document.querySelector("footer")!.getBoundingClientRect().top - d.getBoundingClientRect().bottom));
    await expect.poll(folga, { message: `${width}: folga até o rodapé` }).toBeLessThanOrEqual(24);
    expect(await folga()).toBeGreaterThanOrEqual(0);
    await expect(detalhe(page)).toHaveCSS("overflow-y", "auto");
    expect(await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)).toBeLessThanOrEqual(0);
  }
});

test("TT-18: no escuro o título do detalhe usa a tinta, peso 600; a barra diz quantos casos", async ({ page, start }) => {
  const app = await start();
  await page.emulateMedia({ colorScheme: "dark" });
  await abre(page, app.url("/tipos-de-tarefas"));
  const titulo = detalhe(page).locator("h2");
  await expect(titulo).toHaveCSS("font-weight", "600");
  const tinta = await page.evaluate(() => {
    const e = document.body.appendChild(document.createElement("i"));
    e.style.color = "var(--color-ink)";
    const cor = getComputedStyle(e).color;
    e.remove();
    return cor;
  });
  await expect(titulo).toHaveCSS("color", tinta);
  await expect(page.locator('[data-tipo="tarefa-tela"] [data-barra]')).toHaveAttribute("aria-label", "12 casos");
});
