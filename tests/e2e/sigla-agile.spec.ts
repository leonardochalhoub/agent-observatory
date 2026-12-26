// A sigla no começo do nome de toda história e épico nas telas da aba Agile (tarefa 333, folha sigla-agile).
// /api/agile e /api/agile/trabalho são respostas inventadas (agile-epicos-cena.ts e cena.json). Nada é real.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Locator, Page } from "@playwright/test";
import { type Agile, type Epico, EPICOS, type Historia, HISTORIAS, resposta } from "./agile-epicos-cena";
import { expect, REPO, test } from "./app";

test.use({ timezoneId: "America/Sao_Paulo" });
test.describe.configure({ timeout: 240_000 });
expect.configure({ timeout: 15_000 });
test.afterEach(async ({ page }) => page.unrouteAll({ behavior: "ignoreErrors" }));

const CENA = JSON.parse(readFileSync(join(REPO, "tests/fixtures/agile-epico/cena.json"), "utf8")) as { agora: number; extra: { epicos: Epico[]; historias: Historia[] }; trabalho: Record<string, unknown> };
const AGORA = new Date(CENA.agora);
/** Quem não tem factory: o servidor manda só o número como chave. */
const semSigla = (h: Historia): Historia => (h.factory === "sem-factory" ? { ...h, chave: String(h.numero) } : h);
/** A cena inteira, com o lugar na fila que o backlog precisa. */
function dados(): Agile {
  const historias = [...HISTORIAS, ...CENA.extra.historias].map((h, i) => ({ ...semSigla(h), lugar: i + 1, revisao: false }));
  return { ...resposta({ epicos: [...EPICOS, ...CENA.extra.epicos], historias }), ordem: { versao: 1, lista: [] } } as Agile;
}

async function abre(page: Page, app: { url: (p: string) => string }, caminho: string, largura = 1272, altura = 800, tema: "dark" | "light" = "dark") {
  await page.clock.setFixedTime(AGORA);
  await page.route(/\/api\/agile(\?.*)?$/, (r) => r.fulfill({ json: dados() }));
  await page.route(/\/api\/agile\/trabalho(\?.*)?$/, (r) => r.fulfill({ json: CENA.trabalho, headers: { "x-dados-de": AGORA.toISOString() } }));
  await page.emulateMedia({ colorScheme: tema });
  await page.setViewportSize({ width: largura, height: altura });
  await page.goto(app.url(caminho));
}

/** A sigla é o irmão logo antes do título. */
const antesDe = (titulo: Locator) => titulo.locator('xpath=preceding-sibling::*[1][@data-testid="sigla"]');
/** Começa o nome: na mesma linha do primeiro texto do título, encostada nele (até 12 px). */
async function comecaONome(sigla: Locator, titulo: Locator, onde: string) {
  const s = (await sigla.boundingBox())!;
  const t = await titulo.evaluate((e) => {
    const r = document.createRange();
    r.selectNodeContents(e);
    const c = r.getClientRects()[0]!;
    return { x: c.x, y: c.y + c.height / 2 };
  });
  expect(Math.abs(s.y + s.height / 2 - t.y), `${onde}: mesma linha`).toBeLessThan(7);
  expect(t.x - (s.x + s.width), `${onde}: encostada no nome`).toBeGreaterThanOrEqual(0);
  expect(t.x - (s.x + s.width), `${onde}: encostada no nome`).toBeLessThanOrEqual(12);
}
/** mono 12px/500, na cor muted, inteira. */
const desenho = (sigla: Locator) =>
  sigla.evaluate((e) => {
    const css = getComputedStyle(e);
    const prova = document.body.appendChild(document.createElement("span"));
    prova.style.color = "var(--color-muted)";
    const muted = getComputedStyle(prova).color;
    prova.remove();
    return { mono: /mono/i.test(css.fontFamily), tamanho: css.fontSize, peso: css.fontWeight, muted: css.color === muted, reticencias: css.textOverflow === "ellipsis", cortada: e.scrollWidth > e.clientWidth + 1 };
  });
const PEDIDO = { mono: true, tamanho: "12px", peso: "500", muted: true, reticencias: false, cortada: false };
const semRolagem = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
/** Quantas vezes a chave aparece no bloco: uma, sem duplicar. */
const vezes = async (bloco: Locator, chave: string) => ((await bloco.textContent()) ?? "").split(chave).length - 1;
async function confere(alvo: Locator, titulo: Locator, chave: string, onde: string) {
  const sigla = antesDe(titulo);
  await expect(sigla, onde).toHaveText(chave);
  await comecaONome(sigla, titulo, onde);
  expect(await desenho(sigla), `${onde}: desenho`).toEqual(PEDIDO);
  expect(await vezes(alvo, chave), `${onde}: sem duplicar`).toBe(1);
}

test("SGA-1: na árvore, história e épico começam pela sigla; sem factory, só o número; 1272, 984 e 390 px, claro e escuro", async ({ page, start }) => {
  const app = await start();
  for (const [largura, altura, tema] of [[1272, 800, "dark"], [984, 662, "light"], [390, 844, "dark"]] as const) {
    await abre(page, app, "/agile?aberto=tudo&periodo=6meses", largura, altura, tema);
    const linha = page.locator('.agile-historia:has(a[href="/tarefas/12"])');
    await confere(linha, linha.locator("a.agile-titulo"), "PAD-12", `história ${largura}`);
    const epico = page.locator('.agile-epico-linha:has(a[href="/agile/epicos/EP-1"])');
    await confere(epico, epico.locator(".agile-epico-nome b"), "EP-1", `épico ${largura}`);
    await expect(epico.locator(".agile-epico-nome b"), "o nome do épico não muda").toHaveText(/^Pão quente na hora certa/);
    const avulsa = page.locator('.agile-historia:has(a[href="/tarefas/70"])');
    const sigla = antesDe(avulsa.locator("a.agile-titulo"));
    await expect(sigla.locator('[aria-hidden="true"]')).toHaveText("70");
    await expect(sigla.locator(".sr-only")).toHaveText("tarefa 70, sem factory");
    const sem = page.locator(".agile-epico[data-sem] .agile-epico-linha").first();
    await expect(sem.getByTestId("sigla"), "Ainda sem épico não tem sigla").toHaveCount(0);
    expect(await semRolagem(page), `${largura}: sem rolagem lateral`).toBe(true);
  }
});

test("SGA-2: na página do épico, o nome do épico e o das histórias começam pela sigla", async ({ page, start }) => {
  const app = await start();
  await abre(page, app, "/agile/epicos/EP-1");
  const nome = page.locator(".ep-nome");
  await expect(nome).toHaveText("Pão quente na hora certa");
  await expect(antesDe(nome)).toHaveText("EP-1");
  await comecaONome(antesDe(nome), nome, "página do épico");
  expect(await desenho(antesDe(nome))).toEqual(PEDIDO);
  const linha = page.locator('.agile-historia:has(a[href="/tarefas/12"])');
  await confere(linha, linha.locator("a.agile-titulo"), "PAD-12", "história na página do épico");
});

test("SGA-3: no backlog, a linha, o cabeçalho do grupo, a lista ao lado e o seletor começam pela sigla", async ({ page, start }) => {
  const app = await start();
  for (const largura of [1272, 390]) {
    await abre(page, app, "/agile?visao=backlog", largura);
    const linha = page.locator('a.bl-linha[href="/tarefas/14"]');
    await confere(linha, linha.locator(".bl-titulo"), "PAD-14", `backlog ${largura}`);
    const cab = page.locator('section.bl-grupo[data-grupo="EP-1"] .bl-cab');
    await confere(cab, cab.locator("b"), "EP-1", `grupo ${largura}`);
    expect(await semRolagem(page), `${largura}: sem rolagem lateral`).toBe(true);
  }
  await page.setViewportSize({ width: 1272, height: 800 });
  const botao = page.locator("aside.bl-lado button", { hasText: "Pão quente na hora certa" });
  await expect(botao.getByTestId("sigla")).toHaveText("EP-1");
  await expect(botao).toHaveAccessibleName(/^EP-1 ?Pão quente na hora certa/);
  await expect(page.locator('select[aria-label="Épico"] option[value="EP-1"]')).toHaveText(/^EP-1 Pão quente na hora certa$/);
});

test("SGA-4: nos relatórios, as mais antigas e o que falta começam pela sigla", async ({ page, start }) => {
  const app = await start();
  await abre(page, app, "/agile?visao=relatorios");
  const velhas = page.locator(".rel-velhas li");
  await expect(velhas).toHaveCount(5);
  for (const li of await velhas.all()) {
    const link = li.locator("a");
    const numero = Number((await link.getAttribute("href"))!.split("/").pop());
    const chave = dados().historias.find((h) => h.numero === numero)!.chave;
    await expect(antesDe(link)).toContainText(chave);
    await comecaONome(antesDe(link), link, `antiga ${chave}`);
  }
  const falta = page.locator('.rel-falta a[href="/agile/epicos/EP-1"]');
  const nome = falta.locator(":scope > :last-child");
  await expect(nome).toHaveText("Pão quente na hora certa");
  await confere(falta, nome, "EP-1", "o que falta");
});

test("SGA-5: na linha do tempo, épico, história, passagens e lista do celular começam pela sigla", async ({ page, start }) => {
  const app = await start();
  await abre(page, app, "/agile?visao=tempo");
  const epico = page.locator('.lt-linha:not([data-historia]):has(a[href="/agile/epicos/EP-1"]) .lt-nome');
  await confere(epico, epico.locator('a[href="/agile/epicos/EP-1"]'), "EP-1", "linha do épico");
  await epico.locator("button.agile-abre").click();
  const historia = page.locator('.lt-linha[data-historia] .lt-nome:has(a[href="/tarefas/12"])');
  await confere(historia, historia.locator("a"), "PAD-12", "linha da história");
  await page.getByRole("button", { name: "Ver as passagens de Estoque sem pressa" }).click();
  await expect(page.locator(".lt-passagens h3")).toHaveText(/^EP-2\s*Estoque sem pressa$/);
  await expect(page.locator(".lt-passagens h3 > :first-child")).toHaveAttribute("data-testid", "sigla");
  await page.keyboard.press("Escape");
  await page.setViewportSize({ width: 390, height: 844 });
  const cartao = page.locator('.lt-lista a[href="/agile/epicos/EP-1"]');
  await confere(cartao, cartao.locator("b"), "EP-1", "cartão do celular");
  expect(await semRolagem(page), "390: sem rolagem lateral").toBe(true);
});

test("SGA-6: na revisão do fechamento da sprint, o nome de cada história começa pela sigla, também no seletor", async ({ page, start }) => {
  const app = await start();
  const sprint = { ano: 2026, numero: 26, inicio: "2026-12-14", fim: "2026-12-25" };
  await page.route(/\/api\/agile\/sprints(\?.*)?$/, (r) =>
    r.fulfill({ json: { factory: "padaria", aberta: { ...sprint, em: "2026-12-14T12:00:00.000Z" }, proxima: sprint, membros: [12, 13].map((numero) => ({ numero })), revisoes: [] } }),
  );
  await abre(page, app, "/agile?factory=padaria&periodo=6meses");
  await page.getByRole("button", { name: "Fechar a sprint" }).click();
  const gaveta = page.getByRole("dialog");
  for (const [numero, chave] of [[13, "PAD-13"], [12, "PAD-12"]] as const) {
    const titulo = HISTORIAS.find((h) => h.numero === numero)!.titulo;
    const nome = gaveta.locator(".sprint-nome", { hasText: titulo });
    await expect(nome).toHaveText(titulo);
    await confere(gaveta.locator(".sprint-lista li", { hasText: titulo }), nome, chave, `revisão ${chave}`);
  }
  await expect(gaveta.getByRole("combobox", { name: "PAD-12", exact: true })).toBeVisible();
});
