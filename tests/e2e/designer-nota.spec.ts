// designer-nota: busca do quadro com placeholder "Buscar" a 984 px (NB-1), botões de medida de /agentes com 44 px a 390 px (NB-2) e o tom de tinta no papel pressionado do quadro (NB-3). Dados inventados ("Loja Aurora", épico EP-1 "Vitrine", histórias 101, 102 e 103; agentes do desenho).
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Page } from "@playwright/test";
import { expect, test } from "./app";
import { MUITOS } from "../fixtures/agentes-desenho";

test.use({ timezoneId: "America/Sao_Paulo" });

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

/** A cena do quadro, como em agile-quadro-sprint: 101 e 102 na sprint, 103 fora. As rotas de `/api/agile` são simuladas. */
async function cena(page: Page, inicio: number[] = [101, 102]) {
  await page.clock.setFixedTime(new Date(AGORA)); // o quadro conta os dias pelo relógio do navegador, não pelo do servidor
  const dono = { membros: new Set(inicio) };
  const historias = [historia(101, "Vitrine no ar", "andamento", 3, 1), historia(102, "Carrinho", "planejada", 5, 1), historia(103, "Frete", "planejada", 2, 2)];
  const membros = () => [...dono.membros].sort((a, b) => a - b).map((n) => ({ numero: n, depois: n === 102 }));
  await page.route(/\/api\/agile(\?.*)?$/, (rota) =>
    rota.fulfill({ json: { factories: [{ id: FABRICA, nome: "Loja Aurora", sigla: "LAU" }], epicos: [EPICO], historias, avisos: [], ordem: { versao: 1, lista: [] }, faixas: {} } }),
  );
  await page.route(/\/api\/agile\/trabalho(\?.*)?$/, (rota) => rota.fulfill({ json: { custos: { "101": 1_000_000 } } }));
  await page.route(/\/api\/agile\/sprints(\?.*)?$/, (rota) =>
    rota.fulfill({
      json: { factory: FABRICA, aberta: { ano: 2026, numero: 26, iniciouEm: INICIO }, proxima: null, revisoes: [], membros: membros() },
    }),
  );
}

/** Abre o quadro da fábrica de dados inventados, no tamanho pedido, e espera a barra da sprint. */
async function abreQuadro(page: Page, start: (o: { env: Record<string, string> }) => Promise<{ url: (c: string) => string }>, largura: number, altura: number) {
  const dir = mkdtempSync(join(tmpdir(), "designer-nota-"));
  writeFileSync(join(dir, "factory.jsonl"), JSON.stringify({ tipo: "factory", id: FABRICA, sigla: "LAU" }) + "\n");
  const app = await start({ env: { OBS_AGILE: dir, FABRICA_DESEMPENHO_DIR: dir, OBS_NOW: AGORA } });
  await cena(page);
  await page.setViewportSize({ width: largura, height: altura });
  await page.goto(app.url(`/agile?visao=quadro&factory=${FABRICA}`));
  await expect(page.getByTestId("sprint-barra")).toContainText("Sprint 26");
}

// NB-1 (984 px): a caixa de busca do quadro tem o nome acessível completo e o placeholder "Buscar".
test("NB-1 (984): a busca do quadro tem placeholder exatamente Buscar", async ({ page, start }) => {
  await abreQuadro(page, start, 984, 662);
  const busca = page.getByRole("searchbox", { name: "Buscar épico, história ou responsável", exact: true });
  await expect(busca).toBeVisible();
  await expect(busca).toHaveAttribute("placeholder", "Buscar");
});

// NB-2 (390 px): cada botão de medida de /agentes tem pelo menos 44 px de altura.
test("NB-2 (390): cada botão de .rankings-medida em /agentes tem 44 px de altura", async ({ browser, start }) => {
  const app = await start();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  await page.route("**/api/agentes**", (r) => r.fulfill({ json: { rows: MUITOS, catalogoLido: true } }));
  await page.goto(app.url("/agentes"));
  const botoes = page.locator(".rankings-medida");
  await expect(botoes.first()).toBeVisible(); // espera a conta chegar antes de medir
  const alturas = await botoes.evaluateAll((es) => es.map((e) => e.getBoundingClientRect().height));
  expect(alturas.length, "botões de .rankings-medida").toBeGreaterThan(0);
  for (const h of alturas) expect(h, "altura do botão de medida").toBeGreaterThanOrEqual(44);
  await ctx.close();
});

// NB-3 (quadro): o papel pressionado tem o tom de tinta (--color-ink) como fundo, e a letra dos não pressionados tem essa mesma cor;
// os não pressionados não têm o fundo de tinta.
test("NB-3 (quadro): o papel pressionado usa a tinta de fundo; os outros não", async ({ page, start }) => {
  await abreQuadro(page, start, 1272, 649);
  const cores = await page.locator(".sq-papeis button").evaluateAll((botoes) => {
    // o canvas põe qualquer cor CSS (rgb, oklch, hex) no mesmo formato, para comparar por igualdade
    const normaliza = (css: string) => {
      const c = document.createElement("canvas");
      c.width = c.height = 1;
      const ctx = c.getContext("2d", { willReadFrequently: true })!;
      ctx.fillStyle = css;
      ctx.fillRect(0, 0, 1, 1);
      return ctx.getImageData(0, 0, 1, 1).data.join(",");
    };
    return botoes.map((b) => {
      // a tinta é lida pelo navegador: um span com color: var(--color-ink) dentro do próprio botão
      const sonda = document.createElement("span");
      sonda.style.color = "var(--color-ink)";
      b.appendChild(sonda);
      const ink = normaliza(getComputedStyle(sonda).color);
      sonda.remove();
      const st = getComputedStyle(b);
      return {
        pressionado: b.getAttribute("aria-pressed") === "true",
        tokenDefinido: st.getPropertyValue("--color-ink").trim() !== "",
        fundo: normaliza(st.backgroundColor),
        letra: normaliza(st.color),
        ink,
      };
    });
  });
  const pressionados = cores.filter((c) => c.pressionado);
  const outros = cores.filter((c) => !c.pressionado);
  expect(pressionados, "um papel pressionado").toHaveLength(1);
  expect(outros.length, "papéis não pressionados").toBeGreaterThan(0);
  expect(cores.every((c) => c.tokenDefinido), "--color-ink definido").toBe(true);
  const p = pressionados[0]!;
  expect(p.fundo, "fundo do papel pressionado = --color-ink").toBe(p.ink);
  for (const o of outros) {
    expect(o.letra, "letra do papel não pressionado = fundo do pressionado").toBe(p.fundo);
    expect(o.fundo, "papel não pressionado sem o fundo de tinta").not.toBe(p.ink);
  }
});
