// FinOps é um instantâneo (só carrega ao abrir, ao filtrar e no botão); a Ingestão segue ao vivo.
import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Page, Route } from "@playwright/test";
import { formatDuration } from "../../src/lib/period";
import { abrirTabelaDeDias, type App, asstRow, expect, expected, openFinops, setProject, setRange, test, writeRows } from "./app";

const FINOPS = /\/api\/finops\?(?!.*more=operacoes)/;
const api = async (app: App, period: string) => ((await app.json(`/api/finops?period=${period}`)) as any).total.calls as number;
const callsOf = (page: Page) => page.locator('[data-field="calls"] [data-metric]');
const staleOf = (page: Page) => page.locator(".stale");
const newCall = (app: App) =>
  writeRows(join(app.dir, "claude", "f-sup", "sup-main.jsonl"), [asstRow("sup-main", "2026-12-12T13:21:00.000Z", "msg-nova", 100_000, "claude-opus-5-5")]);
const periodOf = (route: Route) => new URL(route.request().url()).searchParams.get("period")!;
const projectOf = (route: Route) => new URL(route.request().url()).searchParams.get("project");
const select = (page: Page) => page.getByTestId("finops-project");
const dialogOf = (page: Page) => page.getByTestId("provenance");
const totalUsd = (page: Page) => page.getByTestId("finops-total").locator("[data-metric]");
// F6f: sem botão Atualizar; pedir de novo é trocar de período e voltar no mesmo instante (um pedido só, depois da espera)
const refresh = (page: Page) =>
  page.evaluate(async () => {
    for (const id of ["periodo-semana", "periodo-mes"]) {
      (document.querySelector(`[data-testid="${id}"]`) as HTMLElement).click();
      await new Promise((r) => setTimeout(r, 0)); // o React refaz a tela entre os cliques (senão o 2º vê o período antigo e some)
    }
  });
const retry = (page: Page) => page.getByTestId("finops-retry");
const loadedAt = (page: Page) => page.getByTestId("loaded-at");

function gate() {
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  return { held, release: () => release() };
}

// folha ao-vivo-em-todas: a FinOps agora refaz a carga com o aviso ao vivo (no mínimo de 30 s, AT-5 em ao-vivo-em-todas.spec.ts). Sem aviso, ela não busca de novo: este teste não manda aviso.
test("S1 S2 a FinOps não busca sem aviso ao vivo; recarregar (período e volta) traz o dado novo e a hora nova", async ({ page, start }) => {
  await fakeLive(page); // a fixture grava no servidor real, mas o teste não emite aviso
  const app = await start();
  const asked: string[] = [];
  page.on("request", (r) => {
    if (/\/api\/(finops|runs|stream)/.test(r.url())) asked.push(new URL(r.url()).pathname);
  });
  await openFinops(page, app);
  const before = await api(app, "semana"); // a página abre em Semana (padrão desde 886e40e7)
  await expect(callsOf(page).first()).toHaveText(String(before));
  await expect(loadedAt(page)).toHaveText(/^dados de \d\d\/\d\d\/\d{4},? \d\d:\d\d:\d\d$/);
  const at = await loadedAt(page).innerText();
  const first = asked.length;
  newCall(app);
  await expect.poll(() => api(app, "semana")).toBe(before + 1);
  await page.waitForTimeout(4_000); // sem sinal de tela para "não mudou sozinha"
  expect(asked.length).toBe(first);
  expect(asked).not.toContain("/api/stream");
  await expect(callsOf(page).first()).toHaveText(String(before));
  await expect(loadedAt(page)).toHaveText(at);
  await page.getByTestId("periodo-mes").click();
  await expect(page.getByTestId("periodo-mes")).toHaveAttribute("aria-pressed", "true");
  await page.getByTestId("periodo-semana").click();
  await expect(page.getByTestId("periodo-semana")).toHaveAttribute("aria-pressed", "true");
  await expect(callsOf(page).first()).toHaveText(String(before + 1));
  await expect(loadedAt(page)).not.toHaveText(at);
});

test("S3 F4 recarga pendente esconde os números e fecha a fonte", async ({ page, start }) => {
  const app = await start();
  await openFinops(page, app);
  await totalUsd(page).click();
  await expect(dialogOf(page)).toBeVisible();
  const slow = gate();
  await page.route(FINOPS, async (route) => {
    await slow.held;
    await route.continue().catch(() => {});
  });
  await refresh(page);
  await expect(dialogOf(page)).toHaveCount(0);
  await expect(page.locator("[data-metric]")).toHaveCount(0);
  await expect(loadedAt(page)).toHaveCount(0);
  await expect(page.getByText(/carregando/i)).toBeVisible();
  slow.release();
  await expect(callsOf(page).first()).toBeVisible();
  await expect(dialogOf(page)).toHaveCount(0);
});

test("S4 falha mostra erro sem número, tenta de novo sozinha, e Tentar de novo recupera", async ({ page, start }) => {
  const app = await start();
  await openFinops(page, app);
  let down = true;
  let asked = 0;
  await page.route(FINOPS, (route) => {
    asked++;
    return down ? route.fulfill({ status: 503, body: "" }) : route.continue();
  });
  await refresh(page);
  await expect(retry(page)).toBeVisible();
  await expect(page.locator("[data-metric]")).toHaveCount(0);
  await expect(loadedAt(page)).toHaveCount(0);
  await expect.poll(() => asked).toBeGreaterThanOrEqual(2); // como as outras abas, 2 s depois
  await expect(staleOf(page)).toHaveCount(0);
  down = false;
  await retry(page).click();
  await expect(callsOf(page).first()).toHaveText(String(await api(app, "mes")));
  await expect(retry(page)).toHaveCount(0);
});

test("D6 carga que não responde em 30 s vira erro com tentar de novo", async ({ page, start }) => {
  const app = await start();
  await page.route(FINOPS, () => {});
  await page.goto(app.url("/finops"));
  await expect(page.getByText(/carregando/i)).toBeVisible();
  await expect(retry(page)).toBeVisible({ timeout: 45_000 });
  await expect(page.locator("[data-metric]")).toHaveCount(0);
});

test("D1 trocar de período com pedido pendente: a resposta antiga não aparece e a falha dele não marca o novo", async ({ page, start }) => {
  const app = await start();
  await openFinops(page, app);
  const label = page.getByTestId("period-label");
  let day = gate();
  let dayDown = false;
  await page.route(FINOPS, async (route) => {
    if (periodOf(route) === "dia") {
      await day.held;
      if (dayDown) return route.fulfill({ status: 503, body: "" }).catch(() => {});
    }
    await route.continue().catch(() => {});
  });
  for (const down of [false, true]) {
    dayDown = down;
    day = gate();
    await page.getByTestId("periodo-dia").click();
    await expect(callsOf(page)).toHaveCount(0); // nada do período anterior sob o filtro novo
    await page.getByTestId("periodo-semana").click();
    await expect(callsOf(page).first()).toHaveText(String(await api(app, "semana")));
    const week = await label.innerText();
    day.release();
    await page.waitForTimeout(700); // sem sinal de tela para "não mudou"
    await expect(label).toHaveText(week);
    await expect(retry(page)).toHaveCount(0);
    await page.getByTestId("periodo-mes").click();
    await expect(callsOf(page).first()).toHaveText(String(await api(app, "mes")));
  }
});

test("F1 escolher o projeto já aplica; pendente, nada do filtro anterior aparece", async ({ page, start }) => {
  const app = await start();
  const slow = gate();
  await page.route(FINOPS, async (route) => {
    if (projectOf(route)) await slow.held;
    await route.continue();
  });
  await openFinops(page, app);
  await select(page).selectOption("f-sup");
  await expect(select(page)).toHaveValue("f-sup");
  await expect(callsOf(page)).toHaveCount(0);
  slow.release();
  const wanted = ((await app.json("/api/finops?period=mes&project=f-sup")) as any).total.calls as number;
  await expect(callsOf(page).first()).toHaveText(String(wanted));
});

test("F2 o projeto escolhido continua selecionado quando a lista não o traz ou falha", async ({ page, start }) => {
  const app = await start();
  let mode = "ok";
  // F5e: os nomes do filtro vêm de `projects` em /api/finops; "empty" os esvazia e "down" derruba a carga inteira
  await page.route(FINOPS, async (route) => {
    if (mode === "ok") return route.continue();
    if (mode === "down") return route.fulfill({ status: 503, body: "" });
    const body = await (await route.fetch()).json();
    await route.fulfill({ json: { ...body, projects: [] } });
  });
  await openFinops(page, app);
  await select(page).selectOption("f-sup");
  await expect(callsOf(page).first()).toBeVisible();
  mode = "empty";
  await refresh(page);
  await expect(callsOf(page).first()).toBeVisible();
  await expect(select(page)).toHaveValue("f-sup");
  mode = "down";
  await refresh(page);
  await expect(retry(page)).toBeVisible(); // o /api/finops que falha é falha da carga inteira
  await expect(page.locator("[data-metric]")).toHaveCount(0);
  await expect(select(page)).toHaveValue("f-sup");
});

test("F4 fonte aberta ou pendente fecha na troca de filtro ou período", async ({ page, start }) => {
  const app = await start();
  await openFinops(page, app);
  await totalUsd(page).click();
  await expect(dialogOf(page)).toBeVisible();
  await select(page).selectOption("f-sup");
  await expect(dialogOf(page)).toHaveCount(0);
  await totalUsd(page).click();
  await expect(dialogOf(page)).toBeVisible();
  await page.getByTestId("periodo-mes").click(); // a página abre em Semana (padrão): trocar de verdade é ir para Mês
  await expect(dialogOf(page)).toHaveCount(0);

  const slow = gate();
  await page.route(/\/api\/provenance\?/, async (route) => {
    await slow.held;
    await route.continue().catch(() => {});
  });
  const asked = page.waitForRequest(/\/api\/provenance\?/);
  await totalUsd(page).click();
  await asked;
  await select(page).selectOption("");
  await expect(callsOf(page).first()).toBeVisible();
  slow.release();
  await page.waitForTimeout(1_000); // sem sinal de tela para "não abriu"
  await expect(dialogOf(page)).toHaveCount(0);
});

test("D5 fechar a fonte com o pedido pendente: a resposta que chega depois não abre nada", async ({ page, start }) => {
  const app = await start();
  const slow = gate();
  await page.route(/\/api\/provenance\?/, async (route) => {
    await slow.held;
    await route.continue();
  });
  await openFinops(page, app);
  const asked = page.waitForRequest(/\/api\/provenance\?/);
  await page.getByTestId("finops-total").locator("[data-metric]").click();
  await asked;
  await page.keyboard.press("Escape");
  slow.release();
  await page.waitForTimeout(1_000); // sem sinal de tela para "não abriu"
  await expect(page.getByTestId("provenance")).toHaveCount(0);
  // e o clique seguinte abre normalmente
  await page.locator('[data-field="duracao"] [data-metric]').click();
  await expect(page.getByTestId("provenance")).toContainText("Soma do tempo de parede");
});

test("a fonte mostrada é sempre a do último número clicado", async ({ page, start }) => {
  const app = await start();
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  let fail = false;
  await page.route(/\/api\/provenance\?/, async (route) => {
    if (fail) return route.fulfill({ status: 503, body: "" });
    if (new URL(route.request().url()).searchParams.get("field") === "usd") await held;
    await route.continue();
  });
  await openFinops(page, app);
  const dialog = page.getByTestId("provenance");
  const usd = page.getByTestId("finops-total").locator("[data-metric]");
  const wall = page.locator('[data-field="duracao"] [data-metric]');
  const late = page.waitForResponse((r) => r.url().includes("field=usd"), { timeout: 3_000 }).catch(() => null);
  await usd.click();
  await wall.click();
  await expect(dialog).toContainText("Soma do tempo de parede");
  release();
  await late; // a resposta antiga chega depois (ou o pedido foi cancelado)
  await page.waitForTimeout(500); // sem sinal de tela para "não mudou"
  await expect(dialog).toContainText("Soma do tempo de parede");
  await expect(dialog).not.toContainText("Equivalente em API");

  // pedido que falha não deixa a fonte do número anterior na tela
  fail = true;
  await page.locator('[data-field="calls"] [data-metric]').first().click();
  await expect(page.getByText("Soma do tempo de parede das")).toHaveCount(0);
});

test("F5 intervalo incompleto não é aplicado e a tela diz; aplicar o intervalo completo muda o período; Mês volta", async ({ page, start }) => {
  const app = await start();
  const empty: string[] = [];
  page.on("request", (r) => {
    if (/[?&](de|ate)=(&|$)/.test(r.url())) empty.push(r.url());
  });
  await openFinops(page, app);
  const label = page.getByTestId("period-label");
  const semana = await label.innerText();
  const at = await loadedAt(page).innerText();
  await page.getByTestId("periodo-intervalo").click();
  const painel = page.getByRole("dialog", { name: "Personalizado", exact: true });
  await painel.getByLabel("De", { exact: true }).fill("01/12/2026");
  await painel.getByLabel("Até", { exact: true }).fill(""); // o Até vem preenchido com hoje: apagado, o intervalo fica incompleto
  await page.waitForTimeout(1_500); // incompleto não recarrega
  await expect(loadedAt(page)).toHaveText(at);
  await expect(painel.getByRole("status")).toHaveText("Preencha De e Até.");
  await expect(label).toHaveText(semana);
  await painel.getByLabel("Até", { exact: true }).fill("05/12/2026");
  await painel.getByRole("button", { name: "Aplicar", exact: true }).click();
  await expect(label).toHaveText("01/12/2026 a 05/12/2026");
  await page.getByTestId("periodo-mes").click();
  await expect(page.getByTestId("periodo-mes")).toHaveAttribute("aria-pressed", "true");
  await expect(retry(page)).toHaveCount(0);
  expect(empty).toEqual([]);
});

test("P9 o tempo de parede exibido é o somado que o servidor calcula", async ({ page, start }) => {
  const app = await start();
  await openFinops(page, app);
  const total = ((await app.json("/api/finops?period=semana")) as any).total.durationMs as number; // a página abre em Semana
  await expect(page.locator('[data-field="duracao"] [data-metric]')).toHaveText(formatDuration(total));
  await page.locator('[data-field="duracao"] [data-metric]').click();
  await expect(page.getByTestId("provenance")).toContainText("Soma do tempo de parede");
});

// centavos abaixo do arredondamento, centavos e centenas de milhões de dólares (em nano)
for (const [name, nanoUsd] of [["fração de centavo", 200_000], ["centavos", 30_000_000], ["centenas de milhões", 345_678_901e9]] as const)
  test(`F6 eixo Y começa em 0, sem rótulo repetido, e cobre o maior valor: ${name}`, async ({ page, start }) => {
    const app = await start();
    await page.route(FINOPS, async (route) => {
      const body = await (await route.fetch()).json();
      for (const bucket of body.buckets) bucket.metric.nanoUsd = nanoUsd;
      await route.fulfill({ json: body }).catch(() => {});
    });
    await openFinops(page, app);
    const ticks = page.getByTestId("finops-grafico-usd").locator(".recharts-yAxis-tick-labels .recharts-cartesian-axis-tick-value");
    await expect.poll(() => ticks.count()).toBeGreaterThan(1);
    const labels = await ticks.allTextContents();
    const values = labels.map((l) => Number(l.replace(/[^\d,-]/g, "").replace(",", ".")) * (/ mi$/.test(l.replace(/\s+/g, " ")) ? 1e6 : 1)); // 1 milhão ou mais sai na forma curta
    expect(new Set(labels).size).toBe(labels.length);
    expect(Math.min(...values)).toBe(0);
    expect(values.filter((v) => v > 0).length).toBe(values.length - 1);
    expect(Math.max(...values)).toBeGreaterThanOrEqual(nanoUsd / 1e9);
  });

test("S1 clicar no período já ativo não recarrega", async ({ page, start }) => {
  const app = await start();
  await openFinops(page, app);
  await expect(callsOf(page).first()).toBeVisible();
  const at = await loadedAt(page).innerText();
  const asked: string[] = [];
  page.on("request", (r) => {
    if (/\/api\/(finops|runs)/.test(r.url())) asked.push(r.url());
  });
  await page.getByTestId("periodo-semana").click(); // o período já ativo: a página abre em Semana (padrão)
  await page.waitForTimeout(1_500); // sem sinal de tela para "não recarregou"
  expect(asked).toEqual([]);
  await expect(loadedAt(page)).toHaveText(at);
});

test("S2 a resposta de /api/runs faz parte do instantâneo, sem estado próprio", () => {
  expect(readFileSync("src/components/Finops.tsx", "utf8")).not.toMatch(/\bsetRuns\b/);
});

test("F6 gráfico de tokens: o topo cobre a soma da pilha", async ({ page, start }) => {
  const app = await start();
  await page.route(FINOPS, async (route) => {
    const body = await (await route.fetch()).json();
    for (const b of body.buckets) b.metric.tokens = { input: 100_000_000, output: 100_000_000, cacheRead: 100_000_000, cacheWriteShort: 50_000_000, cacheWriteLong: 50_000_000 };
    await route.fulfill({ json: body }).catch(() => {});
  });
  await openFinops(page, app);
  await page.getByTestId("finops-grafico-tokens").getByRole("button", { name: "Leitura de cache" }).click(); // F19: a leitura nasce desligada
  const ticks = page.getByTestId("finops-grafico-tokens").locator(".recharts-yAxis-tick-labels .recharts-cartesian-axis-tick-value");
  await expect.poll(() => ticks.count()).toBeGreaterThan(1);
  // F3 finops-eixos: ticks compactos pt-BR ("500 mi", "1,6 bi")
  const mult: Record<string, number> = { mil: 1e3, mi: 1e6, bi: 1e9 };
  const values = (await ticks.allTextContents()).map((l) => {
    const m = /^([\d,]+)(?: (mil|mi|bi))?$/.exec(l.replace(/\s+/g, " ").trim())!;
    return Number(m[1]!.replace(",", ".")) * (mult[m[2] ?? ""] ?? 1);
  });
  expect(Math.min(...values)).toBe(0);
  expect(Math.max(...values)).toBeGreaterThanOrEqual(400_000_000);
});

// ---------- a Ingestão segue ao vivo ----------

/** Canal ao vivo na mão do teste. */
async function fakeLive(page: Page) {
  await page.addInitScript(() => {
    (window as any).EventSource = class extends EventTarget {
      constructor() {
        super();
        (window as any).__live = this;
        (window as any).__liveCount = ((window as any).__liveCount ?? 0) + 1;
      }
      close() {}
    };
  });
  return (type = "change") => page.evaluate((t) => (window as any).__live.dispatchEvent(new Event(t)), type);
}

const INGEST = /\/api\/ingest$/;
// linhas gravadas pela metade: o número que a resposta traz e o que a tela mostra no aviso (mesmo com o bloco fechado)
const ignored = async (app: App) => ((await app.json("/api/ingest")) as any).leitura.avisos.filter((a: any) => a.tipo === "quebrada").reduce((n: number, a: any) => n + a.linhas, 0) as number;
const shown = (page: Page) => page.evaluate(() => [...document.querySelectorAll('[data-testid="fontes-aviso"][data-tipo="quebrada"]')].reduce((n, e) => n + Number(e.getAttribute("data-linhas")), 0));

async function openIngest(page: Page, app: App) {
  await page.goto(app.url("/ingestao"));
  await expect(page.getByTestId("fontes-lista")).toBeVisible();
  const before = await ignored(app);
  await expect.poll(() => shown(page)).toBe(before);
  return before;
}

async function badLine(app: App, before: number) {
  appendFileSync(join(app.dir, "claude", "f-sup", "sup-main.jsonl"), "isto não é json\n");
  await expect.poll(() => ignored(app)).toBe(before + 1);
}

test("P8 ao reconectar o aviso ao vivo, a Ingestão busca o que perdeu", async ({ page, start }) => {
  const live = await fakeLive(page);
  const app = await start();
  const before = await openIngest(page, app);
  const opened = await page.evaluate(() => (window as any).__liveCount as number);
  await live("error");
  // a Ingestão refaz a conexão depois de uma espera; só a conexão nova ouve o "open" (a velha foi fechada)
  await page.waitForFunction((n) => (window as any).__liveCount > n, opened);
  await page.waitForLoadState("networkidle");
  await badLine(app, before);
  await expect.poll(() => shown(page)).toBe(before);
  await live("open");
  await expect.poll(() => shown(page)).toBe(before + 1);
});

test("D2 D3 falha na Ingestão: insiste sozinha, avisa depois de 20 s e o aviso fica até funcionar", async ({ page, start }) => {
  await page.clock.install();
  const live = await fakeLive(page);
  const app = await start();
  const before = await openIngest(page, app);
  await badLine(app, before);
  let down = true;
  let asked = 0;
  await page.route(INGEST, (route) => {
    asked++;
    return down ? route.fulfill({ status: 503, body: "" }) : route.continue();
  });
  await live();
  await expect.poll(() => asked).toBeGreaterThan(0);
  for (const pedidos of [2, 3]) {
    await page.clock.runFor(2_100);
    await expect.poll(() => asked, "insiste a cada 2 s").toBeGreaterThanOrEqual(pedidos);
  }
  // a Ingestão tem pílula: quem avisa é ela (duas falhas = "parado"), nunca a faixa .stale
  const pilula = page.locator(".ao-pilula");
  await expect(pilula).toHaveAttribute("data-estado", "parado");
  await page.clock.fastForward(20_000);
  await expect(pilula).toContainText("Sem atualizar");
  await live();
  await expect(pilula).toContainText("Sem atualizar");
  await expect(staleOf(page)).toHaveCount(0);
  await expect.poll(() => shown(page)).toBe(before);
  down = false;
  await page.clock.runFor(2_100);
  await expect.poll(() => shown(page)).toBe(before + 1);
  await expect(pilula).toHaveAttribute("data-estado", "vivo");
});

test("D6 pedido da Ingestão sem resposta em 30 s conta como falha e é repetido", async ({ page, start }) => {
  await page.clock.install();
  const live = await fakeLive(page);
  const app = await start();
  const before = await openIngest(page, app);
  await badLine(app, before);
  let hang = true;
  let asked = 0;
  await page.route(INGEST, (route) => {
    asked++;
    return hang ? undefined : route.continue();
  });
  await live();
  await expect.poll(() => asked).toBe(1);
  const pilula = page.locator(".ao-pilula");
  await page.clock.fastForward(29_000);
  await expect(pilula, "ainda dentro dos 30 s: pedido no ar, sem falha").toHaveAttribute("data-estado", "buscando");
  await page.clock.fastForward(1_500);
  // uma falha com número de mais de 30 s já é "parado"
  await expect(pilula).toHaveAttribute("data-estado", "parado");
  await expect(staleOf(page)).toHaveCount(0);
  hang = false;
  await page.clock.runFor(2_100);
  await expect.poll(() => shown(page)).toBe(before + 1);
  await expect(pilula).toHaveAttribute("data-estado", "vivo");
});

test("D7 avisos mais rápidos que a resposta: a Ingestão se atualiza assim mesmo", async ({ page, start }) => {
  await fakeLive(page);
  const app = await start();
  const before = await openIngest(page, app);
  await badLine(app, before);
  await page.route(INGEST, async (route) => {
    await new Promise((r) => setTimeout(r, 1_500));
    await route.continue().catch(() => {});
  });
  await page.evaluate(() => void setInterval(() => (window as any).__live.dispatchEvent(new Event("change")), 300));
  await expect.poll(() => shown(page), { timeout: 8_000 }).toBe(before + 1);
});

// o relógio do servidor vira com a tela aberta: a fonte continua sendo a do intervalo do instantâneo
for (const [name, period, later] of [
  ["a meia-noite", "dia", "2026-12-13T12:00:00.000Z"],
  ["a semana", "semana", "2026-12-14T12:00:00.000Z"],
  ["o mês", "mes", "2027-01-01T12:00:00.000Z"],
  ["o mês na janela de 6 meses", "6meses", "2027-07-01T12:00:00.000Z"],
] as const)
  test(`F4 virar ${name} depois da carga não muda a fonte (${period})`, async ({ page, start }, info) => {
    const clock = info.outputPath("clock");
    const preload = info.outputPath("clock.cjs");
    mkdirSync(info.outputDir, { recursive: true });
    writeFileSync(clock, expected.periods.now);
    writeFileSync(preload, `const fs = require("node:fs"); setInterval(() => { process.env.OBS_NOW = fs.readFileSync(${JSON.stringify(clock)}, "utf8") || process.env.OBS_NOW; }, 20).unref();`);
    const app = await start({ env: { NODE_OPTIONS: `--require ${JSON.stringify(preload)}` } });
    await openFinops(page, app);
    // Examine um instantâneo escolhido pelo teste e mantenha a pausa durante a virada.
    await page.getByRole("button", { name: /Abrir a pausa e os tempos/ }).click();
    await page.getByRole("button", { name: "Pausar atualização", exact: true }).click();
    await page.getByTestId(`periodo-${period}`).click(); // Mês não é mais o padrão: a página abre em Semana
    await expect(page.getByTestId(`periodo-${period}`)).toHaveAttribute("aria-pressed", "true");
    await expect(totalUsd(page)).toBeVisible();

    const section = (title: string) => page.locator("section").filter({ has: page.getByRole("heading", { name: title, exact: true }) });
    const numbers = {
      total: totalUsd(page),
      chamadas: callsOf(page).first(),
      "tempo de parede": page.locator('[data-field="duracao"] [data-metric]'),
      faixa: page.getByTestId("finops-dias-tabela").locator("tbody [data-metric]").first(),
      cobrança: page.getByTestId("finops-kpis").locator('.kpi:not([data-testid="kpi-custo"]) [data-metric]').first(),
      modelo: section("Por modelo").locator("[data-barra] [data-metric]").first(),
      operação: page.getByTestId("finops-operacoes").locator("tbody [data-metric]").last(),
      projeto: section("Por projeto").locator("[data-barra] [data-metric]").first(),
    };
    const sources = async () => {
      const seen: Record<string, string> = {};
      await abrirTabelaDeDias(page);
      for (const [key, number] of Object.entries(numbers)) {
        await number.click();
        await expect(dialogOf(page)).toBeVisible();
        seen[key] = await dialogOf(page).innerText();
        await page.keyboard.press("Escape");
        await expect(dialogOf(page)).toHaveCount(0);
      }
      return seen;
    };
    const rangeNow = async () => JSON.stringify(((await app.json(`/api/finops?period=${period}`)) as any).range);
    const before = await sources();
    const range = await rangeNow();
    writeFileSync(clock, later);
    // a resposta de uma conta pesada vale 10 s (F38): o dia novo aparece quando ela vence
    await expect.poll(rangeNow, { timeout: 20_000 }).not.toBe(range);
    expect(await sources()).toEqual(before);
  });

test("F1 projeto chamado Todos não se confunde com a opção sem filtro", async ({ page, start }) => {
  const app = await start();
  await page.route(FINOPS, async (route) => {
    const response = await route.fetch();
    const body = await response.json();
    await route.fulfill({ response, json: { ...body, projects: [...(body.projects ?? []), "Todos", "Todos ", "Todos (projeto)"] } });
  });
  await openFinops(page, app);
  await expect(select(page).locator('option[value=""]')).toHaveText("Todos");
  await expect(select(page).locator('option[value="Todos"]')).toHaveText("Todos (projeto)");
  const shown = (await select(page).locator("option").allTextContents()).map((t) => t.replace(/\s+/g, " ").trim());
  expect(new Set(shown).size).toBe(shown.length);
  const asked = page.waitForRequest((r) => FINOPS.test(r.url()));
  await select(page).selectOption({ value: "Todos " });
  expect(new URL((await asked).url()).searchParams.get("project")).toBe("Todos ");
  await expect(loadedAt(page)).toBeVisible(); // sem rota pendente quando o servidor cai
});

test("intervalo que cruza anos leva o ano no rótulo; no mesmo ano não", async ({ page, start }) => {
  const app = await start();
  // o painel não aceita data depois de hoje: o relógio do navegador passa de 2026 para cruzar o ano até 2027
  await page.clock.setFixedTime(new Date("2027-01-10T15:00:00Z"));
  await openFinops(page, app);
  const day = page.getByTestId("finops-dias-tabela").locator("tbody th").first();
  await setRange(page, "2026-12-01", "2026-12-31");
  await expect(day).toHaveText(/^\d\d\/\d\d$/);
  await setRange(page, "2026-12-01", "2027-01-05");
  await expect(day).toHaveText(/^\d\d\/\d\d\/2026$/);
});
