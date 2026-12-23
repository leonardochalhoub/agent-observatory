// F15b traces-acertos: os títulos da tabela de Traces são iguais entre si, "N ferramentas" fica numa linha só, e o botão de sentido não tem caixa. Dados sintéticos pela rota mockada, com os números mais longos do dado real.
import type { Page } from "@playwright/test";
import { expect, test } from "./app";
import { token } from "./telas";

const FERRAMENTAS = [1, 10, 724, 4_459];
const linha = (i: number) => ({
  id: 9500 + i, name: `Agente sintético ${i}`, papel: "worker", especialista: "especialista-telas", project: "agent-observatory", tarefa: "Tarefa sintética", semProva: null,
  model: "claude-haiku-5-5", effort: "high", temperature: "1,0 · padrão fixo da API", startedAt: new Date(Date.UTC(2026, 11, 13, 12) - i * 3_600_000).toISOString(), endedAt: null,
  durationMs: 963_000, tokens: 5_729_382, nanoUsd: 700_000_000, spans: 8_489, tools: FERRAMENTAS[i % 4], errors: i % 2, status: "done",
});
async function abre(page: Page, url: string, [width, height]: readonly [number, number]) {
  await page.route("**/api/traces?*", (route) => route.fulfill({ json: { total: 30, count: 30, rows: Array.from({ length: 30 }, (_, i) => linha(i)), opcoes: { tarefas: [], projetos: [], modelos: [] }, stats: { traces: 30, spans: 0, tokens: 0, nanoUsd: 0, durationMs: 0, tools: 0, errors: 0 } } }));
  await page.setViewportSize({ width, height });
  await page.goto(url);
  await expect(page.getByTestId("trace-linha")).toHaveCount(30);
}
const JANELAS = [[1248, 790], [984, 662]] as const;

/** Cada título visível: o estilo de cada pedaço de texto, onde ele começa e o meio do bloco (a 984 px, "Início · duração" pode ter 2 linhas). */
const titulos = (page: Page) =>
  page.locator(".traces-tabela thead th").evaluateAll((l) =>
    l.filter((e) => e.checkVisibility()).map((th) => {
      const pedacos: { estilo: string; r: DOMRect }[] = [];
      const anda = document.createTreeWalker(th, NodeFilter.SHOW_TEXT);
      for (let t = anda.nextNode(); t; t = anda.nextNode()) {
        const pai = t.parentElement!;
        if (!t.textContent!.trim() || !pai.checkVisibility()) continue;
        const g = document.createRange(); g.selectNodeContents(t);
        const c = getComputedStyle(pai);
        pedacos.push({ estilo: `${c.fontSize} ${c.fontWeight} ${c.color}`, r: g.getClientRects()[0]! as DOMRect });
      }
      const caixa = th.getBoundingClientRect();
      const tudo = document.createRange(); tudo.selectNodeContents(th);
      const bloco = tudo.getBoundingClientRect();
      return { nome: (th as HTMLElement).innerText.replace(/\s+/g, " ").trim(), ordem: th.getAttribute("aria-sort"), numero: th.classList.contains("num"), estilos: [...new Set(pedacos.map((p) => p.estilo))], esquerda: Math.round(pedacos[0]!.r.left - caixa.left), meio: Math.round(bloco.top + bloco.height / 2) };
    }),
  );

test("TA-1: todo título de coluna tem o mesmo tamanho, peso e cor, na mesma linha e alinhado à coluna; só o da ordem atual fica em negrito", async ({ page, start }) => {
  const app = await start();
  for (const janela of JANELAS) {
    await abre(page, app.url("/traces"), janela);
    const l = await titulos(page);
    const apagado = `12px 500 ${await token(page, "--color-muted", "color")}`;
    const forte = `12px 600 ${await token(page, "--color-body", "color")}`;
    expect(l.length, `${janela[0]}: colunas`).toBe(janela[0] === 1248 ? 9 : 7);
    for (const t of l) {
      if (t.ordem === null) expect(t.estilos, `${janela[0]}: ${t.nome}`).toEqual([apagado]);
      else expect(t.estilos, `${janela[0]}: ${t.nome}`).toContain(forte);
      if (!t.numero) expect(Math.abs(t.esquerda - 8), `${janela[0]}: ${t.nome} começa onde a coluna começa`).toBeLessThanOrEqual(1);
    }
    const meios = l.map((t) => t.meio);
    expect(Math.max(...meios) - Math.min(...meios), `${janela[0]}: títulos na mesma altura (${meios.join(", ")})`).toBeLessThanOrEqual(1);
  }
});

test("TA-2: spans e ferramentas ocupam uma linha cada, até 9.999, sem a tabela rolar nem a linha crescer", async ({ page, start }) => {
  const app = await start();
  for (const janela of JANELAS) {
    await abre(page, app.url("/traces"), janela);
    const linhas = await page.getByTestId("trace-atividade").evaluateAll((l) =>
      l.slice(0, 4).map((td) => [...td.querySelectorAll("div")].map((d) => { const g = document.createRange(); g.selectNodeContents(d); return `${d.textContent} em ${new Set([...g.getClientRects()].map((r) => Math.round(r.top))).size}`; })),
    );
    expect(linhas, `${janela[0]}`).toEqual([["8.489 spans em 1", "1 ferramenta em 1"], ["8.489 spans em 1", "10 ferramentas em 1"], ["8.489 spans em 1", "724 ferramentas em 1"], ["8.489 spans em 1", "4.459 ferramentas em 1"]]);
    expect(await page.getByTestId("traces-rolagem").evaluate((e) => e.scrollWidth - e.clientWidth), `${janela[0]}: rolagem lateral`).toBe(0);
  }
});

test("TA-3: o botão de sentido é só a seta, com 44 px de alvo; a caixa aparece ao passar o mouse, e o foco do teclado tem contorno", async ({ page, start }) => {
  const app = await start();
  await abre(page, app.url("/traces"), JANELAS[0]);
  const botao = page.getByRole("button", { name: "Inverter a ordem" });
  const cores = () => botao.evaluate((e) => { const c = getComputedStyle(e); return { borda: c.borderTopColor, fundo: c.backgroundColor }; });
  const nada = "rgba(0, 0, 0, 0)";
  await page.mouse.move(0, 0);
  expect(await cores()).toEqual({ borda: nada, fundo: nada });
  const caixa = (await botao.boundingBox())!;
  expect([Math.round(caixa.width), Math.round(caixa.height)]).toEqual([44, 44]);
  await botao.hover();
  expect((await cores()).fundo).toBe(await token(page, "--color-subtle", "backgroundColor"));
  await page.mouse.move(0, 0);
  await page.getByRole("combobox", { name: "Ordem" }).focus();
  await page.keyboard.press("Tab");
  await expect(botao).toBeFocused();
  expect(await botao.evaluate((e) => { const c = getComputedStyle(e); return c.outlineStyle !== "none" && parseFloat(c.outlineWidth) >= 2; }), "contorno do foco").toBe(true);
});
