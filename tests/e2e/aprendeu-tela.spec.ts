// F73 aprendeu-tela: a primeira tela de /desempenho (ciclo, faixa, Lições e o alto de Tarefas), com a resposta inventada.
import type { Page } from "@playwright/test";
import { expect, test } from "./app";
import { LICOES, RESPOSTA, VAZIA, type DesempenhoAprendeu } from "./aprendeu-cena";

test.describe.configure({ timeout: 60_000 });
expect.configure({ timeout: 10_000 });

/** Serve a resposta inventada e guarda os pedidos; `null` vira falha 500. */
async function abre(page: Page, url: string, resposta: DesempenhoAprendeu | null = RESPOSTA, largura = 1272, altura = 649) {
  await page.unrouteAll();
  const pedidos: URLSearchParams[] = [];
  await page.route("**/api/desempenho?*", (rota) => {
    pedidos.push(new URL(rota.request().url()).searchParams);
    return resposta === null ? rota.fulfill({ status: 500, body: "{}" }) : rota.fulfill({ json: resposta });
  });
  await page.setViewportSize({ width: largura, height: altura });
  await page.goto(url);
  return pedidos;
}
const caixa = async (page: Page, sel: string) => (await page.locator(sel).first().boundingBox())!;
const sobraLateral = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const rolagem = (page: Page) => page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);

/** A faixa tinha 36 px quando o anexo D foi medido: o y do cabeçalho e do ciclo é a distância até a base dela. */
const FAIXA_ANTIGA = 36;
/** Só esses y são relativos à faixa; os outros seguem absolutos (anexo D). */
const RELATIVOS = new Set([".desempenho-cab", ".desempenho-ciclo"]);

/** Compara a caixa com y, h e (se houver) x e w, com 2 px de tolerância por peça (anexo D). */
async function mede(page: Page, sel: string, esperado: { x?: number; y?: number; w?: number; h?: number }, relativos = RELATIVOS) {
  const c = await caixa(page, sel);
  if (esperado.x !== undefined) expect(Math.abs(c.x - esperado.x), `${sel} x`).toBeLessThanOrEqual(2);
  if (esperado.y !== undefined && relativos.has(sel)) {
    const faixa = await caixa(page, '[data-testid="faixa"]');
    expect(Math.abs((c.y - (faixa.y + faixa.height)) - (esperado.y - FAIXA_ANTIGA)), `${sel} y, a partir da base da faixa`).toBeLessThanOrEqual(2);
  } else if (esperado.y !== undefined) expect(Math.abs(c.y - esperado.y), `${sel} y`).toBeLessThanOrEqual(2);
  if (esperado.w !== undefined) expect(Math.abs(c.width - esperado.w), `${sel} w`).toBeLessThanOrEqual(2);
  if (esperado.h !== undefined) expect(Math.abs(c.height - esperado.h), `${sel} h`).toBeLessThanOrEqual(2);
}

// M1 a M15 e M25 do anexo D: a 1272 × 649 (a página tem exatamente 649)
const MEDIDAS_1272 = [
  // A faixa comum já recebe o título e o Ao vivo. 44 − 36 = 8 px após a faixa.
  ["respiro após a faixa", ".desempenho-cab", { y: 44, h: 4 }],
  ["ciclo", ".desempenho-ciclo", { x: 24, y: 110, w: 1224, h: 106 }],
  ["faixa", "[data-testid=desempenho-pesa]", { x: 24, y: 222, h: 44 }],
  ["trilho", ".desempenho-trilho", { x: 24, y: 270, h: 36 }],
  ["caixa", ".desempenho-caixa", { x: 24, y: 314, h: 267 }],
  ["rodapé", "footer", { y: 600, h: 49 }],
] as const;
// Distâncias entre blocos segundo B-17. Ciclo: 8 px de respiro + 36 px de cabeçalho + 10 px de vão.
// M16 a M20: a 984 × 662
const MEDIDAS_984 = [
  ["ciclo", ".desempenho-ciclo", { x: 24, vao: 54, w: 936, h: 146 }], // 8 + 36 + 10
  ["faixa", "[data-testid=desempenho-pesa]", { vao: 8, h: 52 }], // 308 − (154 + 146)
  ["trilho", ".desempenho-trilho", { vao: 8, h: 44 }], // 368 − (308 + 52)
  ["caixa", ".desempenho-caixa", { vao: 8, h: 363 }], // 420 − (368 + 44)
  ["rodapé", "footer", { vao: 14 }], // 797 − (420 + 363)
] as const;
// M21 a M25: a 390 × 844
const MEDIDAS_390 = [
  ["ciclo", ".desempenho-ciclo", { x: 16, vao: 54, w: 358, h: 290 }], // 8 + 36 + 10
  ["faixa", "[data-testid=desempenho-pesa]", { vao: 12, h: 104 }], // 554 − (252 + 290)
  ["trilho", ".desempenho-trilho", { vao: 12, h: 188 }], // 670 − (554 + 104)
  ["caixa", ".desempenho-caixa", { vao: 10, h: 656 }], // 868 − (670 + 188)
  ["rodapé", "footer", { h: 133 }],
] as const;

async function medeEmSequencia(
  page: Page,
  medidas: ReadonlyArray<readonly [string, string, { x?: number; w?: number; h?: number; vao?: number }]>,
) {
  await expect(page.locator("h1.faixa-titulo")).toHaveText("Desempenho");
  await expect(page.locator("[data-testid=faixa] .ao-pilula")).toHaveCount(1);
  let anterior = await caixa(page, '[data-testid="faixa"]');
  for (const [nome, seletor, { vao, ...dimensoes }] of medidas) {
    await mede(page, seletor, dimensoes);
    const atual = await caixa(page, seletor);
    if (vao !== undefined) {
      expect(Math.abs(atual.y - (anterior.y + anterior.height) - vao), `${page.viewportSize()?.width} ${nome}: vão anterior (${atual.y} − ${anterior.y + anterior.height}, esperado ${vao})`).toBeLessThanOrEqual(2);
    }
    anterior = atual;
  }
}

test.describe("primeira tela a 1272 × 649, com deviceScaleFactor 1.5", () => {
  test.use({ deviceScaleFactor: 1.5 });

  test("AT-1: os quatro blocos na mesma linha, na ordem, com número e apoio; cada um leva à lista certa; voltar do navegador volta", async ({ page, start }) => {
    const app = await start();
    await abre(page, app.url("/desempenho"));
    const ids = ["ciclo-erro", "ciclo-licao", "ciclo-trava", "ciclo-ganho"] as const;
    const cs = await Promise.all(ids.map((id) => caixa(page, `[data-testid=${id}]`)));
    expect(new Set(cs.map((c) => Math.round(c.y))).size).toBe(1);
    for (let i = 1; i < cs.length; i++) expect(cs[i]!.x).toBeGreaterThan(cs[i - 1]!.x);

    await expect(page.getByTestId("ciclo-erro")).toContainText("de 15");
    await expect(page.getByTestId("ciclo-erro")).toContainText("tarefas passaram do previsto");
    await expect(page.getByTestId("ciclo-licao")).toContainText("13");
    await expect(page.getByTestId("ciclo-trava")).toContainText("de 13");
    await expect(page.getByTestId("ciclo-ganho")).toContainText("de 13");

    await page.getByTestId("ciclo-erro").click();
    await expect(page).toHaveURL(/visao=tarefas/);
    await expect(page.getByTestId("desempenho-alto")).toBeVisible();
    await page.goBack();
    await expect(page).not.toHaveURL(/visao=/);

    await page.getByTestId("ciclo-trava").click();
    await expect(page).toHaveURL(/licao=trava/);
    await expect(page.getByTestId("licao-filtro-trava")).toHaveAttribute("aria-pressed", "true");
    await page.goBack();

    await page.getByTestId("ciclo-ganho").click();
    await expect(page).toHaveURL(/licao=ajudou/);
    await expect(page.getByTestId("licao-filtro-ajudou")).toHaveAttribute("aria-pressed", "true");
    await page.goBack();

    await page.getByTestId("ciclo-licao").click();
    await expect(page).toHaveURL(/visao=licoes/);
    await expect(page).not.toHaveURL(/licao=/);
    await expect(page.getByTestId("licao-filtro-todas")).toHaveAttribute("aria-pressed", "true");
  });

  test("AT-7a: medidas M1 a M15 e M25 do anexo D, a 1272 × 649, sem rolagem", async ({ page, start }) => {
    const app = await start();
    await abre(page, app.url("/desempenho"));
    await expect(page.locator("h1.faixa-titulo")).toHaveText("Desempenho");
    await expect(page.locator("[data-testid=faixa] .ao-pilula")).toHaveCount(1);
    for (const [, sel, esperado] of MEDIDAS_1272) await mede(page, sel, esperado, new Set([".desempenho-cab"]));
    // M13: a escala no cabeçalho, "0" e o máximo sobre a coluna das barras
    await expect(page.locator(".al-escala > span")).toHaveText(["Tarefas com esse erro", "0", /^\d+%$/]);
    expect(await rolagem(page), "sem rolagem vertical a 1272 × 649").toBeLessThanOrEqual(0);
    expect(await sobraLateral(page)).toBe(0);
  });
});

test("AT-2: a faixa diz a causa que mais pesa, o tempo, a lição e o pedido; sem nada que passou, diz isso", async ({ page, start }) => {
  const app = await start();
  await abre(page, app.url("/desempenho"));
  const pesa = page.getByTestId("desempenho-pesa");
  await expect(pesa).toContainText("Ainda pesa:");
  await expect(page.getByTestId("pesa-causa")).toHaveText("Esperou vaga ou memória");
  await expect(pesa).toContainText("27% do tempo a mais");
  await expect(pesa).toContainText("tem lição, e o erro voltou em 2 de 9 tarefas");
  await expect(page.getByTestId("desempenho-prazo")).toContainText("1 h 35");
  await expect(page.getByTestId("desempenho-prazo")).toContainText("semana passada, 3 h 32");

  await page.getByTestId("pesa-causa").click();
  await expect(page).toHaveURL(/visao=causas/);

  await abre(page, app.url("/desempenho"), VAZIA);
  await expect(page.getByTestId("desempenho-pesa")).toContainText("Nada passou do previsto neste período.");
  await expect(page.getByTestId("ciclo-erro")).toContainText("0 de 0");
});

test("AT-3: lição com 'voltou em N de M', lista com links e minutos, barras partem de zero na mesma escala", async ({ page, start }) => {
  const app = await start();
  // a tela mostra na ordem da rota: aqui a rota manda a de preparo na frente
  await abre(page, app.url("/desempenho?visao=licoes"), { ...RESPOSTA, licoes: [LICOES[6]!, ...LICOES.filter((_, i) => i !== 6)] });
  const primeira = page.locator('[data-licao-i="0"]');
  await expect(primeira).toContainText("Refeita por preparo");
  await expect(primeira).toContainText("2 de 14");
  await primeira.getByRole("button", { name: "Refeita por preparo" }).click();
  await expect(primeira.getByRole("button", { name: "Refeita por preparo" })).toHaveAttribute("aria-expanded", "true");
  await expect(primeira.locator("a")).toHaveCount(2);
  await expect(primeira.locator("a").first()).toHaveAttribute("href", /tarefa=298/);
  await expect(primeira).toContainText("Aviso de estoque baixo chega no celular");
  await expect(primeira).toContainText(/60 min|1 h/);

  // escala única: todas as barras começam no mesmo x, o da trilha
  const trilhas = page.locator("[data-licao-i] .desempenho-barra");
  const xs = await trilhas.evaluateAll((es) => es.map((e) => Math.round(e.getBoundingClientRect().x)));
  expect(new Set(xs).size).toBe(1);
  const preenchidas = await page.locator("[data-licao-i] .desempenho-barra i").evaluateAll((es) => es.map((e) => Math.round(e.getBoundingClientRect().x)));
  expect(new Set(preenchidas).size).toBe(1);
});

test("AT-4: 'ajudou' só com a leitura da folha 1; a aba não fala de dinheiro nem soma lições", async ({ page, start }) => {
  const app = await start();
  await abre(page, app.url("/desempenho"));
  await expect(page.getByTestId("ciclo-ganho")).toContainText("com prova de que ajudou");
  await page.getByTestId("licao-filtro-ajudou").click();
  await expect(page.locator("[data-licao-i]")).toHaveCount(1);
  await expect(page.locator("[data-licao-i]")).toContainText(/ajudou/);

  await page.getByTestId("licao-filtro-cedo").click();
  await expect(page.locator("[data-licao-i]").first()).toContainText("cedo para dizer");
  await expect(page.locator("[data-licao-i]").first()).toContainText("4 de 15 tarefas depois");
  const texto = await page.locator("main").innerText();
  expect(texto).not.toMatch(/US\$|poupad|economi/i);
});

test("AT-5: Erro e pedido contra a semana passada; sem semana passada, a comparação não aparece", async ({ page, start }) => {
  const app = await start();
  await abre(page, app.url("/desempenho"));
  await expect(page.getByTestId("ciclo-erro")).toContainText("semana passada, 4 de 9");
  await expect(page.getByTestId("desempenho-prazo")).toContainText("semana passada, 3 h 32");

  const semPassada: DesempenhoAprendeu = {
    ...RESPOSTA,
    ciclo: { ...RESPOSTA.ciclo, erro: { ...RESPOSTA.ciclo.erro, passada: null } },
    pedidoEntrega: { atual: 95, passada: null },
  };
  await abre(page, app.url("/desempenho"), semPassada);
  await expect(page.getByTestId("ciclo-erro")).toContainText("só as estimadas antes");
  await expect(page.getByTestId("ciclo-erro")).not.toContainText("semana passada");
  await expect(page.getByTestId("desempenho-prazo")).not.toContainText("semana passada");
});

test("AT-6: o alto de Tarefas traz os dois números de hoje; o link da página de uma tarefa abre a linha", async ({ page, start }) => {
  const app = await start();
  await abre(page, app.url("/desempenho?visao=tarefas"));
  await expect(page.getByTestId("desempenho-comparadas")).toContainText("15 comparadas");
  await expect(page.getByTestId("desempenho-dentro")).toContainText("53% não passaram do previsto");

  await abre(page, app.url("/desempenho?tarefa=298"));
  await expect(page.locator('tr[data-tarefa="298"] .desempenho-abre')).toHaveAttribute("aria-expanded", "true");
  await expect(page.getByTestId("visao-tarefas")).toHaveAttribute("aria-pressed", "true");
});

test("AT-7b: alturas iguais nos três idiomas; contraste de 4,5:1 nos textos pequenos", async ({ page, start }) => {
  const app = await start();
  await page.emulateMedia({ colorScheme: "light" });
  const alturas: Record<string, number[]> = {};
  for (const lingua of ["pt", "es", "en"] as const) {
    await page.context().addCookies([{ name: "obs-idioma-escolhido", value: lingua, url: app.url("/") }]);
    await abre(page, app.url("/desempenho"));
    alturas[lingua] = [
      (await caixa(page, ".desempenho-ciclo")).height,
      (await caixa(page, "[data-testid=desempenho-pesa]")).height,
      (await caixa(page, ".desempenho-trilho")).height,
    ];
    const piores = await page.evaluate(() => {
      const lum = (c: string) => {
        const [r, g, b] = (c.match(/[\d.]+/g) ?? []).slice(0, 3).map((v) => {
          const s = Number(v) / 255;
          return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
        });
        return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
      };
      const fundo = (el: Element): string => {
        for (let e: Element | null = el; e; e = e.parentElement) {
          const bg = getComputedStyle(e).backgroundColor;
          const p = bg.match(/[\d.]+/g);
          if (p && (p.length < 4 || Number(p[3]) > 0.99)) return bg;
        }
        return "rgb(255, 255, 255)";
      };
      const ruins: string[] = [];
      document.querySelectorAll(".desempenho span, .desempenho p, .desempenho small, .desempenho b, .desempenho button").forEach((el) => {
        const h = el as HTMLElement;
        const t = h.innerText?.trim();
        if (!t || h.offsetParent === null || h.children.length > 0) return;
        const cs = getComputedStyle(h);
        if (parseFloat(cs.fontSize) > 14) return;
        const a = lum(cs.color);
        const b = lum(fundo(h));
        const razao = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
        if (razao < 4.5) ruins.push(`${t.slice(0, 40)} ${razao.toFixed(2)}`);
      });
      return ruins;
    });
    expect(piores, `contraste em ${lingua}`).toEqual([]);
  }
  expect(alturas.es).toEqual(alturas.pt);
  expect(alturas.en).toEqual(alturas.pt);
});

test("AT-7c: a 984 e a 390 nada rola para o lado; medidas M16 a M25", async ({ page, start }) => {
  const app = await start();
  await abre(page, app.url("/desempenho"), RESPOSTA, 984, 662);
  await medeEmSequencia(page, MEDIDAS_984);
  expect(await sobraLateral(page)).toBe(0);

  await page.setViewportSize({ width: 390, height: 844 });
  await medeEmSequencia(page, MEDIDAS_390);
  expect(await sobraLateral(page)).toBe(0);
  await expect(page.getByText("Barras de 0 a", { exact: false })).toBeVisible();
});

test("AT-7d: com uma factory escolhida são duas lições; com a aba aberta, um número novo aparece sozinho em até 1 minuto", async ({ page, start }) => {
  const app = await start();
  await page.clock.install({ time: new Date("2026-12-24T12:00:00-03:00") });
  const corpo = { resposta: RESPOSTA as DesempenhoAprendeu };
  await page.route("**/api/desempenho?*", (rota) => rota.fulfill({ json: corpo.resposta }));
  await page.setViewportSize({ width: 1272, height: 649 });
  await page.goto(app.url("/desempenho?periodo=mes&factory=horta"));
  await expect(page.locator("[data-licao-i]")).toHaveCount(2);
  await expect(page.getByTestId("ciclo-licao")).toContainText("13");

  corpo.resposta = { ...RESPOSTA, ciclo: { ...RESPOSTA.ciclo, licoes: { ...RESPOSTA.ciclo.licoes, escritas: 14 } } };
  await page.clock.runFor(60_000);
  await expect(page.getByTestId("ciclo-licao")).toContainText("14");
});

test("AT-8: endereços desconhecidos abrem Lições; trilho troca de visão com pushState e apaga licao e tarefa", async ({ page, start }) => {
  const app = await start();
  await abre(page, app.url("/desempenho?visao=xyz"));
  await expect(page.getByTestId("licao-filtro-todas")).toBeVisible();

  await abre(page, app.url("/desempenho?licao=xyz"));
  await expect(page.locator("[data-licao-i]")).toHaveCount(3);
  await expect(page.getByRole("button", { name: "Ver todas (13)" })).toBeVisible();

  await abre(page, app.url("/desempenho?licao=ajudou"));
  await page.getByTestId("visao-tarefas").click();
  await expect(page).toHaveURL(/visao=tarefas/);
  await expect(page).not.toHaveURL(/licao=/);

  await abre(page, app.url("/desempenho?tarefa=298"));
  await page.getByTestId("visao-licoes").click();
  await expect(page).not.toHaveURL(/tarefa=/);
});

test("AT-9: bordas da tela: lição sem forma é só texto; causas empatadas seguem a ordem de CAUSAS; sem arquivo, aviso e 0 lições", async ({ page, start }) => {
  const app = await start();
  // legado: lição sem `forma` aparece como "só texto"
  const semForma: DesempenhoAprendeu = {
    ...RESPOSTA,
    licoes: [{ ...LICOES[0]!, forma: undefined as unknown as DesempenhoAprendeu["licoes"][number]["forma"] }, ...LICOES.slice(1)],
  };
  await abre(page, app.url("/desempenho?visao=licoes"), semForma);
  await expect(page.locator('[data-licao-i="0"]')).toContainText("só texto");

  // colisão: duas causas com o mesmo tempo; a faixa mostra a primeira na ordem de CAUSAS ("parada" vem antes de "codigo")
  const empatadas: DesempenhoAprendeu = {
    ...RESPOSTA,
    causas: [
      { ...RESPOSTA.causas[0]!, causa: "parada", minutos: 49, tarefas: [301], parte: 49 / 453 },
      { ...RESPOSTA.causas[4]!, causa: "codigo", minutos: 49, tarefas: [301], parte: 49 / 453 },
    ],
  };
  await abre(page, app.url("/desempenho"), empatadas);
  await expect(page.getByTestId("pesa-causa")).toHaveText("Ficou parada");

  // falha: sem arquivo de fatos, a aba abre com 0 lições e o aviso
  const semArquivo: DesempenhoAprendeu = {
    ...VAZIA,
    avisos: [{ tipo: "sem-arquivo" }],
  };
  await abre(page, app.url("/desempenho"), semArquivo);
  await expect(page.getByTestId("ciclo-licao")).toContainText("0");
  await expect(page.getByText("Não há registro de estimativas neste computador.")).toBeVisible();

  // tempo: lado sem tarefa medida diz "nenhuma ainda" (depois) ou "não era medida" (antes), nunca 0% nem NaN nem null
  const semDepois: DesempenhoAprendeu = {
    ...RESPOSTA,
    licoes: [{ ...LICOES[1]!, depois: { com: 0, de: 0, minutos: null }, depoisMin: null }],
  };
  await abre(page, app.url("/desempenho?visao=licoes"), semDepois);
  await expect(page.locator("[data-licao-i]").first()).toContainText("cedo para dizer");
  await expect(page.locator("[data-licao-i]").first()).toContainText("nenhuma ainda");
  await expect(page.locator("[data-licao-i]").first()).not.toContainText("NaN");

  const semAntes: DesempenhoAprendeu = {
    ...RESPOSTA,
    licoes: [{ ...LICOES[1]!, antes: { com: 0, de: 0, minutos: null }, antesMin: null }],
  };
  await abre(page, app.url("/desempenho?visao=licoes"), semAntes);
  await expect(page.locator("[data-licao-i]").first()).toContainText("não era medida");
  await expect(page.locator("[data-licao-i]").first()).not.toContainText("null");
  await expect(page.locator("[data-licao-i]").first()).not.toContainText("0%");
});
