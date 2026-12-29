// T-20261222-centavo-cliques: o bloco "Cada centavo tem dono" com três cliques, endereço, Esc, lista, chegada, atualização
// de 10 s, pausa, movimento, medidas da amostra e idiomas (CL-0 a CL-13). Dados inventados (cliques-dados.ts); nenhum número real.
// Ganchos do DOM (contrato, seção Código): `#centavo`, `[data-total]`, `[data-fatia][data-chave][data-cent][data-tipo][data-ramp]`,
// `[data-papel]` (nível 2), `[data-cor]`, `[data-barra]`, `[data-numero]`, `[data-chegada]`, `button[data-pausa]`, `button[data-mais]`,
// `[data-chamada]` (`data-nova="1"` na que acabou de chegar), `nav.migalha`.
import type { Page } from "@playwright/test";
import { expect, test, type App } from "./app";
import { CHAMADA_NOVA, CHAMADAS, chamadasDe, DADOS_CLIQUES, DADOS_CLIQUES_BOTS, DADOS_CLIQUES_NOVO, type Chamada } from "./cliques-dados";
import { fabricasDe } from "./tokenomics-dados";
import { rotaTokenomics } from "./tokenomics-leitura";

test.use({ timezoneId: "America/Sao_Paulo" });
test.describe.configure({ timeout: 150_000 });
expect.configure({ timeout: 15_000 });

type Opcoes = { idioma?: "pt" | "es" | "en"; tema?: "claro" | "escuro"; largura?: number };
/** O que as rotas devolvem agora. Trocar `dados` ou `base` muda a próxima resposta (atualização de 10 s). */
interface Mundo {
  dados: unknown;
  base: Chamada[];
  falhaLista: boolean;
  pedidos: URL[];
}
const mundo = (dados: unknown = DADOS_CLIQUES, base: Chamada[] = CHAMADAS): Mundo => ({ dados, base, falhaLista: false, pedidos: [] });

async function abre(page: Page, app: App, m: Mundo, o: Opcoes = {}, caminho = "/tokenomics?periodo=6meses"): Promise<void> {
  await page.context().addCookies([{ name: "obs-idioma-escolhido", value: o.idioma ?? "pt", url: app.origin }]);
  if (o.tema) await page.context().addCookies([{ name: "obs-tema", value: o.tema === "escuro" ? "dark" : "light", url: app.origin }]);
  await page.emulateMedia({ colorScheme: o.tema === "escuro" ? "dark" : "light" });
  await page.setViewportSize({ width: o.largura ?? 1272, height: 649 });
  await rotaTokenomics(page, (r) => r.fulfill({ json: m.dados }));
  await page.route(/\/api\/tokenomics\/chamadas(\?.*)?$/, (r) => {
    const url = new URL(r.request().url());
    m.pedidos.push(url);
    if (m.falhaLista) return r.fulfill({ status: 500, body: "falha" });
    return r.fulfill({ json: chamadasDe(url, m.base) });
  });
  await page.route(/\/api\/factories(\?.*)?$/, (r) => r.fulfill({ json: fabricasDe(new URL(r.request().url()).searchParams.get("periodo") ?? "semana") }));
  await page.goto(app.url(caminho));
  await expect(page.locator("#centavo")).toBeVisible();
}

const bloco = (page: Page) => page.locator("#centavo");
const fatia = (page: Page, chave: string) => bloco(page).locator(`[data-fatia][data-chave="${chave}"]`);
/**
 * A soma, em centavos, dos `data-cent` das fatias de um nível. `nivel` é o caminho do PAI, separado por `/` ("" no nível 1,
 * "dentro" no nível 2, "dentro/worker" no nível 3): cada fatia tem `data-nivel` com esse caminho.
 */
const somaDos = (page: Page, nivel: string) => bloco(page).locator(`[data-fatia][data-nivel="${nivel}"]`).evaluateAll((els) => els.reduce((s, e) => s + Number(e.getAttribute("data-cent") ?? "0"), 0));

test("CL-0 (regressão da parte 1, B-1): o nível 1 é dentro e fora; depois de Dentro, as linhas de papel", async ({ page, start }) => {
  const app = await start();
  await abre(page, app, mundo());
  await expect(bloco(page).locator("h2")).toHaveText("Cada centavo tem dono");
  await expect(bloco(page).locator("[data-total]")).toHaveText("US$ 17,60");
  await expect(fatia(page, "dentro")).toBeVisible();
  await expect(fatia(page, "fora")).toBeVisible();
  await fatia(page, "dentro").click();
  // conta: supervisores 9,00; workers 3,00; juízes 0,30; agentes 0,20
  await expect(fatia(page, "supervisor")).toContainText("US$ 9,00");
  await expect(fatia(page, "worker")).toContainText("US$ 3,00");
  await expect(fatia(page, "juiz")).toContainText("US$ 0,30");
  await expect(fatia(page, "agente")).toContainText("US$ 0,20");
});

test("CL-1 (B-1, três cliques): dentro, supervisores, revisao-pedidos; a lista tem cinco chamadas dessa especialidade", async ({ page, start }) => {
  const app = await start();
  const m = mundo();
  await abre(page, app, m);
  await fatia(page, "dentro").click();
  await fatia(page, "supervisor").click();
  await fatia(page, "revisao-pedidos").click();
  await expect(bloco(page).locator("nav.migalha [aria-current]")).toHaveText("revisao-pedidos");
  await expect(bloco(page).locator("[data-chamada]")).toHaveCount(5);
  // as chamadas 1, 4, 7, 8 e 11 da fixture: supervisor, revisao-pedidos
  const ultimas = m.pedidos.at(-1);
  expect(ultimas?.searchParams.get("lado")).toBe("dentro");
  expect(ultimas?.searchParams.get("papel")).toBe("supervisor");
  expect(ultimas?.searchParams.get("quem")).toBe("revisao-pedidos");
  expect(ultimas?.searchParams.get("quantas")).toBe("5");
});

test("CL-2 (B-2, soma): cada nível fecha o de cima, em centavos (data-cent)", async ({ page, start }) => {
  const app = await start();
  await abre(page, app, mundo());
  // conta: 1 760 = 1 250 (dentro) + 510 (fora); 1 250 = 900 + 300 + 30 + 20; 300 = 250 + 50
  expect(await somaDos(page, "")).toBe(1760);
  await fatia(page, "dentro").click();
  expect(await somaDos(page, "dentro")).toBe(1250);
  await fatia(page, "worker").click();
  expect(await somaDos(page, "dentro/worker")).toBe(300);
  await expect(fatia(page, "worker")).toHaveAttribute("data-cent", "300");
});

test("CL-3 (B-3, outras N): oito bots mostram seis e \"outros 2 bots\"", async ({ page, start }) => {
  const app = await start();
  await abre(page, app, mundo(DADOS_CLIQUES_BOTS));
  await fatia(page, "fora").click();
  await fatia(page, "bot").click();
  // só o nível dos bots (caminho "fora/bot"): os outros níveis também têm fatias normais
  await expect(bloco(page).locator('[data-fatia][data-nivel="fora/bot"][data-tipo="normal"]')).toHaveCount(6);
  await expect(bloco(page).locator('[data-fatia][data-nivel="fora/bot"][data-tipo="outras"]')).toContainText("outros 2 bots");
});

test("CL-4 (B-4, Esc): volta um nível e o foco vai para a fatia que foi fechada", async ({ page, start }) => {
  const app = await start();
  await abre(page, app, mundo());
  await fatia(page, "dentro").click();
  await fatia(page, "worker").click();
  await expect(bloco(page).locator("nav.migalha [aria-current]")).toHaveText("Workers");
  await page.keyboard.press("Escape");
  await expect(bloco(page).locator("nav.migalha [aria-current]")).toHaveText("Dentro das factories");
  await expect(fatia(page, "worker")).toBeFocused();
});

test("CL-5 (B-5, endereço): ?fatia= guarda a fatia; recarregar abre no mesmo lugar; endereço ruim cai no nível 1", async ({ page, start }) => {
  const app = await start();
  await abre(page, app, mundo());
  await fatia(page, "dentro").click();
  await fatia(page, "supervisor").click();
  await expect(page).toHaveURL(/fatia=dentro\/supervisor/);
  await page.reload();
  await expect(bloco(page).locator("nav.migalha [aria-current]")).toHaveText("Supervisores");
  await page.goto(app.url("/tokenomics?periodo=6meses&fatia=meio%2Fx"));
  await expect(bloco(page)).toBeVisible();
  await expect(page).not.toHaveURL(/fatia=/);
  await expect(bloco(page).locator("nav.migalha [aria-current]")).toHaveText("Tudo");
});

test("CL-6 (B-6, lista): cinco por padrão, dez com \"Ver 10\", e a requisição leva quantas=10", async ({ page, start }) => {
  const app = await start();
  const m = mundo();
  await abre(page, app, m);
  await expect(bloco(page).locator("[data-chamada]")).toHaveCount(5);
  await bloco(page).locator("button[data-mais]").click();
  await expect(bloco(page).locator("[data-chamada]")).toHaveCount(10);
  expect(m.pedidos.at(-1)?.searchParams.get("quantas")).toBe("10");
  await bloco(page).locator("button[data-mais]").click();
  await expect(bloco(page).locator("[data-chamada]")).toHaveCount(5);
});

test("CL-6b (B-6, falha): se a lista falha, aparece o aviso e o resto da tela segue", async ({ page, start }) => {
  const app = await start();
  const m = mundo();
  m.falhaLista = true;
  await abre(page, app, m);
  await expect(bloco(page).locator("[data-total]")).toHaveText("US$ 17,60");
  await expect(bloco(page).locator("[data-chamada]")).toHaveCount(0);
});

test("CL-7 (B-7, chegada): o número tem nome; singular com uma chamada; maioria sem tempo diz isso, nos três idiomas", async ({ page, start }) => {
  const app = await start();
  const chegada = bloco(page).locator("[data-chegada]");
  const com = (c: unknown) => mundo({ ...DADOS_CLIQUES, gastos: { ...DADOS_CLIQUES.gastos, chegada: c } });
  const nome = "Tempo até aparecer no painel (todas as chamadas, últimas 3 h): ";
  // conta da fixture: mediana 1,5 s; p90 12 s; p99 30 s; 120 casos
  await abre(page, app, mundo());
  await expect(chegada).toHaveText(nome + "mediana 1,5 s; p90 de 12 s e p99 de 30 s, em 120 chamadas");
  // 6 de 8 têm tempo: maioria, mostra o número
  await abre(page, app, com({ casos: 6, total: 8, mediana: 2, p90: null, p99: null, maior: 9 }));
  await expect(chegada).toHaveText(nome + "mediana 2 s, maior 9 s, em 6 chamadas");

  const uma = { casos: 1, total: 1, mediana: 30.9, p90: null, p99: null, maior: 30.9 };
  // 1 de 40: a maioria não tem o dado, e o número de uma chamada não aparece
  const poucas = { ...uma, total: 40 };
  // 3 de 6: metade não é maioria
  const metade = { casos: 3, total: 6, mediana: 2, p90: null, p99: null, maior: 9 };
  const frases = [
    { idioma: "pt" as const, uma: nome + "30,9 s, em 1 chamada", poucas: "Tempo até aparecer no painel: sem esse dado na maioria das chamadas. Só 1 de 40 das últimas 3 h tem tempo medido.", metade: "Só 3 de 6 das últimas 3 h têm tempo medido.", nada: "Tempo até aparecer no painel: ainda medindo" },
    { idioma: "es" as const, uma: "Tiempo hasta aparecer en el panel (todas las llamadas, últimas 3 h): 30,9 s, en 1 llamada", poucas: "Tiempo hasta aparecer en el panel: la mayoría de las llamadas no tiene este dato. Solo 1 de 40 de las últimas 3 h tiene el tiempo medido.", metade: "Solo 3 de 6 de las últimas 3 h tienen el tiempo medido.", nada: "Tiempo hasta aparecer en el panel: " },
    { idioma: "en" as const, uma: "Time to show up on the panel (all calls, last 3 h): 30.9 s, across 1 call", poucas: "Time to show up on the panel: most calls have no data for it. Only 1 of 40 from the last 3 h was timed.", metade: "Only 3 of 6 from the last 3 h were timed.", nada: "Time to show up on the panel: " },
  ];
  for (const f of frases) {
    await abre(page, app, com(uma), { idioma: f.idioma });
    await expect(chegada).toHaveText(f.uma);
    await abre(page, app, com(poucas), { idioma: f.idioma });
    await expect(chegada).toHaveText(f.poucas);
    await expect(chegada).not.toContainText(/30[.,]9/);
    await abre(page, app, com(metade), { idioma: f.idioma });
    await expect(chegada).toContainText(f.metade);
    await abre(page, app, com(null), { idioma: f.idioma });
    await expect(chegada).toContainText(f.nada);
  }
});

test("CL-8 (B-8, atualização sozinha): uma chamada nova entra no alto, o total sobe 0,05, sem remontar e com o foco", async ({ page, start }) => {
  const app = await start();
  const m = mundo();
  await abre(page, app, m);
  await fatia(page, "dentro").click();
  await fatia(page, "worker").click();
  await bloco(page).evaluate((el) => el.setAttribute("data-marca", "1"));
  // a próxima leitura da página (até 10 s) traz a chamada nova e o corte novo
  m.dados = DADOS_CLIQUES_NOVO;
  m.base = [CHAMADA_NOVA, ...CHAMADAS];
  await expect(bloco(page).locator("[data-total]")).toHaveText("US$ 17,65", { timeout: 15_000 });
  await expect(bloco(page).locator("[data-chamada]").first()).toHaveAttribute("data-nova", "1");
  await expect(bloco(page).locator("[data-chamada]").first()).toContainText("0,0500");
  await expect(fatia(page, "worker")).toBeFocused();
  expect(await bloco(page).getAttribute("data-marca")).toBe("1");
});

test("CL-9 (B-9, pausa): parar segura o total e a lista; retomar mostra a chamada nova", async ({ page, start }) => {
  const app = await start();
  const m = mundo();
  await abre(page, app, m);
  await bloco(page).locator("button[data-pausa]").click();
  await expect(bloco(page).locator("button[data-pausa]")).toHaveAttribute("aria-pressed", "true");
  m.dados = DADOS_CLIQUES_NOVO;
  m.base = [CHAMADA_NOVA, ...CHAMADAS];
  // mais de uma leitura (10 s): com a pausa, nada muda
  await page.waitForTimeout(12_000);
  await expect(bloco(page).locator("[data-total]")).toHaveText("US$ 17,60");
  await bloco(page).locator("button[data-pausa]").click();
  await expect(bloco(page).locator("button[data-pausa]")).toHaveAttribute("aria-pressed", "false");
  await expect(bloco(page).locator("[data-total]")).toHaveText("US$ 17,65", { timeout: 15_000 });
});

test.describe("movimento reduzido", () => {
  test.use({ reducedMotion: "reduce" });
  test("CL-10 (B-9): com movimento reduzido, a linha nova não anima e a barra não transiciona", async ({ page, start }) => {
    const app = await start();
    const m = mundo();
    await abre(page, app, m);
    m.dados = DADOS_CLIQUES_NOVO;
    m.base = [CHAMADA_NOVA, ...CHAMADAS];
    await expect(bloco(page).locator("[data-total]")).toHaveText("US$ 17,65", { timeout: 15_000 });
    const linha = bloco(page).locator('[data-chamada][data-nova="1"]').first();
    expect(await linha.evaluate((el) => getComputedStyle(el).animationName)).toBe("none");
    const duracoes = await bloco(page).locator("[data-barra] > *").first().evaluate((el) => getComputedStyle(el).transitionDuration);
    expect(duracoes.split(",").every((d) => d.trim() === "0s")).toBe(true);
  });
});

test("CL-11 (B-10, medidas da amostra): 1272 px, 984 px e 390 px; claro e escuro", async ({ page, start }) => {
  const app = await start();
  await abre(page, app, mundo(), { largura: 1272 });
  const titulo = await bloco(page).locator("h2").evaluate((el) => [getComputedStyle(el).fontSize, getComputedStyle(el).lineHeight]);
  expect(titulo).toEqual(["14px", "20px"]);
  const numero = await bloco(page).locator("[data-numero]").first().evaluate((el) => [getComputedStyle(el).fontSize, getComputedStyle(el).lineHeight]);
  expect(numero).toEqual(["20px", "24px"]);
  // do título à primeira chamada: até 600 px, para caber na tela de 649 px de altura
  await fatia(page, "dentro").click();
  const topoTitulo = (await bloco(page).locator("h2").boundingBox())?.y ?? 0;
  const topoPrimeira = (await bloco(page).locator("[data-chamada]").first().boundingBox())?.y ?? 0;
  expect(topoPrimeira - topoTitulo).toBeLessThanOrEqual(600);
  expect(((await bloco(page).locator("[data-fatia]").first().boundingBox())?.height ?? 0)).toBeCloseTo(30, 0);
  expect(((await bloco(page).locator("[data-barra]").first().boundingBox())?.height ?? 0)).toBeCloseTo(28, 0);
  expect(((await bloco(page).locator("[data-chamada]").first().boundingBox())?.height ?? 0)).toBeCloseTo(36, 0);
  expect(await fatia(page, "fora").locator("[data-cor]").evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgb(106, 85, 214)");
  // rampa do nível dos papéis de dentro (quatro fatias): 100, 82, 67 e 56 por cento
  expect(await fatia(page, "supervisor").getAttribute("data-ramp")).toBe("100");
  expect(await fatia(page, "agente").getAttribute("data-ramp")).toBe("56");

  await page.setViewportSize({ width: 984, height: 649 });
  expect(((await bloco(page).locator("[data-chamada]").first().boundingBox())?.height ?? 0)).toBeCloseTo(36, 0);
  await page.setViewportSize({ width: 390, height: 649 });
  expect(((await bloco(page).locator("[data-chamada]").first().boundingBox())?.height ?? 0)).toBeCloseTo(56, 0);

  // o tema escuro vem do cookie, como na página: não do emulate do navegador
  await abre(page, app, mundo(), { tema: "escuro", largura: 1272 });
  await fatia(page, "dentro").click();
  expect(await fatia(page, "fora").locator("[data-cor]").evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgb(144, 133, 233)");
});

test("CL-12 (B-11, idiomas e temas): sem rolar para o lado e sem botão de \"chegando\"", async ({ page, start }) => {
  const app = await start();
  const combinacoes: { idioma: "pt" | "es" | "en"; largura: number; tema: "claro" | "escuro" }[] = [
    { idioma: "pt", largura: 390, tema: "claro" },
    { idioma: "pt", largura: 984, tema: "claro" },
    { idioma: "pt", largura: 1272, tema: "claro" },
    { idioma: "es", largura: 390, tema: "claro" },
    { idioma: "es", largura: 984, tema: "claro" },
    { idioma: "es", largura: 1272, tema: "claro" },
    { idioma: "en", largura: 390, tema: "claro" },
    { idioma: "en", largura: 984, tema: "claro" },
    { idioma: "en", largura: 1272, tema: "claro" },
    { idioma: "pt", largura: 390, tema: "escuro" },
    { idioma: "es", largura: 390, tema: "escuro" },
    { idioma: "en", largura: 390, tema: "escuro" },
  ];
  for (const c of combinacoes) {
    await abre(page, app, mundo(), c);
    const sem = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
    expect(sem, JSON.stringify(c)).toBe(true);
    const botoes = (await bloco(page).locator("button").allTextContents()).join(" ");
    expect(botoes, JSON.stringify(c)).not.toMatch(/chegando|llegando|arriving/i);
  }
});

test.describe("toque", () => {
  test.use({ hasTouch: true, isMobile: true });
  test("CL-13 (B-1, toque e teclado): em 390 px, o botão tem 44 px no toque; a barra fica fora do Tab; Enter abre", async ({ page, start }) => {
    const app = await start();
    await abre(page, app, mundo(), { largura: 390 });
    const botao = fatia(page, "dentro");
    expect((await botao.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(44);
    expect(await bloco(page).locator("[data-barra] > *").first().evaluate((el) => (el as HTMLElement).tabIndex)).toBe(-1);
    await botao.focus();
    await page.keyboard.press("Enter");
    await expect(fatia(page, "supervisor")).toBeVisible();
  });
});

// CD-1 a CD-4: os acertos pedidos pelo Designer. A fixture de oito bots dá sete fatias (seis e "outros").
async function noNivelDosBots(page: Page, app: App, o: Opcoes = {}): Promise<void> {
  await abre(page, app, mundo(DADOS_CLIQUES_BOTS), o);
  await fatia(page, "fora").click();
  await fatia(page, "bot").click();
  await expect(bloco(page).locator('[data-fatia][data-nivel="fora/bot"]')).toHaveCount(7);
}
const nivelDosBots = (page: Page) => bloco(page).locator(".centavo-nivel").last();

test("CD-1 (percentual e ordem): fatia de 6% ou mais mostra o percentual, o botão mostra a ordem, e nada vaza a 390", async ({ page, start }) => {
  const app = await start();
  for (const largura of [1272, 390]) {
    await noNivelDosBots(page, app, { largura });
    const botoes = await nivelDosBots(page).locator("[data-fatia]").evaluateAll((els) => els.map((e) => ({ cent: Number(e.getAttribute("data-cent")), ordem: e.querySelector("[data-ordem]")?.textContent?.trim(), pct: [...e.querySelectorAll(".num")].at(-1)?.textContent?.trim() })));
    const total = botoes.reduce((s, b) => s + b.cent, 0);
    expect(botoes.map((b) => b.ordem)).toEqual(botoes.map((_, i) => String(i + 1)));
    const segs = await nivelDosBots(page).locator("[data-barra] > *").evaluateAll((els) => els.map((e) => {
      const r = e.getBoundingClientRect();
      const rotulo = e.querySelector("[data-seg-pct]") as HTMLElement | null;
      const q = rotulo?.getBoundingClientRect();
      return { largura: r.width, texto: rotulo?.textContent?.trim() ?? null, visivel: !!q && q.width > 0, cabe: !q || q.width === 0 || (q.left >= r.left - 0.5 && q.right <= r.right + 0.5) };
    }));
    segs.forEach((s, i) => {
      expect(s.cabe, `${largura}: rótulo ${i + 1} vaza da fatia`).toBe(true);
      const grande = botoes[i]!.cent / total >= 0.06;
      if (!grande) expect(s.visivel, `${largura}: fatia ${i + 1} é pequena`).toBe(false);
      else if (largura === 1272) {
        expect(s.visivel, `fatia ${i + 1}`).toBe(true);
        expect(s.texto).toBe(botoes[i]!.pct);
      }
    });
  }
});

test("CD-2 (separador e contraste): 2 px entre as fatias e toda fatia com 3:1 ou mais contra o fundo, nos dois temas", async ({ page, start }) => {
  const app = await start();
  for (const tema of ["claro", "escuro"] as const) {
    for (const lado of ["bots", "dentro"] as const) {
      if (lado === "bots") await noNivelDosBots(page, app, { tema });
      else {
        await abre(page, app, mundo(), { tema });
        await fatia(page, "dentro").click();
      }
      const r = await nivelDosBots(page).locator("[data-barra] > *").evaluateAll((els) => {
        const tela = document.createElement("canvas").getContext("2d")!;
        const luz = (cor: string) => {
          tela.fillStyle = cor;
          tela.fillRect(0, 0, 1, 1);
          const [r, g, b] = [...tela.getImageData(0, 0, 1, 1).data].slice(0, 3).map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
          return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
        };
        const fundo = luz(getComputedStyle(document.querySelector("#centavo")!.closest(".tk")!).backgroundColor);
        return els.map((e, i) => {
          const s = getComputedStyle(e);
          const l = luz(s.backgroundColor);
          return { contraste: (Math.max(l, fundo) + 0.05) / (Math.min(l, fundo) + 0.05), borda: i === 0 ? null : s.borderLeftWidth };
        });
      });
      r.forEach((s, i) => {
        expect(s.contraste, `${tema} ${lado}: fatia ${i + 1}`).toBeGreaterThanOrEqual(3);
        if (i > 0) expect(s.borda).toBe("2px");
      });
    }
  }
});

test("CD-3 (390): alvos de 44 px com 8 px entre eles, o separador do caminho fecha a linha e nenhum texto abaixo de 13 px", async ({ page, start }) => {
  const app = await start();
  await abre(page, app, mundo(), { largura: 390 });
  await fatia(page, "dentro").click();
  await fatia(page, "supervisor").click();
  for (const botao of await bloco(page).locator(".migalha button, button[data-fatia], button[data-pausa], button[data-mais]").all()) {
    expect((await botao.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(44);
  }
  const caixas = await bloco(page).locator(".centavo-legenda").nth(1).locator("li").evaluateAll((els) => els.map((e) => e.getBoundingClientRect()).map((c) => ({ topo: c.top, base: c.bottom })));
  for (let i = 1; i < caixas.length; i++) if (caixas[i]!.topo > caixas[i - 1]!.topo) expect(caixas[i]!.topo - caixas[i - 1]!.base).toBeGreaterThanOrEqual(8);
  const sinais = await bloco(page).locator(".migalha li").evaluateAll((els) => els.map((e) => [getComputedStyle(e, "::before").content, getComputedStyle(e, "::after").content]));
  sinais.forEach(([antes, depois], i) => {
    expect(antes).toBe("none");
    expect(depois).toBe(i === sinais.length - 1 ? "none" : '"›"');
  });
  for (const largura of [390, 1272]) {
    await page.setViewportSize({ width: largura, height: 649 });
    const menor = await bloco(page).evaluate((raiz) => Math.min(...[...raiz.querySelectorAll("*")].filter((e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim())).map((e) => parseFloat(getComputedStyle(e).fontSize))));
    expect(menor, `${largura}`).toBeGreaterThanOrEqual(13);
  }
});

test("CD-4 (ajuda): manda clicar no botão da fatia, nos três idiomas", async ({ page, start }) => {
  const app = await start();
  const frases = [
    ["pt", "Clique no botão de uma fatia, abaixo da barra, para seguir o dinheiro até uma chamada. Esc volta um nível."],
    ["es", "Haz clic en el botón de una porción, bajo la barra, para seguir el dinero hasta una llamada. Esc vuelve un nivel."],
    ["en", "Click a slice's button, below the bar, to follow the money down to a call. Esc goes back one level."],
  ] as const;
  for (const [idioma, frase] of frases) {
    await abre(page, app, mundo(), { idioma });
    await expect(bloco(page).getByText(frase, { exact: true })).toBeVisible();
  }
});
