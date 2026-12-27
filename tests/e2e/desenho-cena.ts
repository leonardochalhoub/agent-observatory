// F71 desenho-cena (folhas 4 e 5): a cena de 16 WORKERS, compartilhada por desenho-em-cada-tela.spec.ts e sobras-do-desenho.spec.ts. Dados inventados (Loja Aurora).
import type { Page, Locator } from "@playwright/test";
import type { App } from "./app";
import { expect, node } from "./app";
import { abreTarefa, grupo } from "./imagem";

export const SUBSTITUIDA = "a tentativa foi substituída por outra";
/** n tentativas: as n-1 primeiras trocadas e a última em andamento. */
const tentativas = (n: number) => Array.from({ length: n }, (_, i) => ({ i, ultima: i === n - 1 }));
// 16 trabalhos. O 1º tem 5 tentativas, o 3º e o 4º têm 12 (11 linhas de 44 px = 484, mais que a área: a lista rola), os outros 13 têm uma.
// ids em sequência a partir de 6000: 1º x6000 (6000-6004), 2º x6005, 3º x6006 (6006-6017), 4º x6018 (6018-6029), depois x6030 a x6041
const QUANTAS = [5, 1, 12, 12, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1];

/** Um supervisor e, por trabalho, uma linha por tentativa. */
export function cena(page: Page, runId: number) {
  return page.route(`**/api/runs/${runId}/tree`, async (route) => {
    const tree = await (await route.fetch()).json();
    const boss = tree.nodes.find((n: any) => n.id === tree.root);
    const estado = (codigo: string, texto: string, motivo: string | null) => ({ codigo, texto, motivo, prova: "registro de teste" });
    const nodes: any[] = [{ ...boss, model: "claude-sonnet-5-6", effort: "low", estado: estado("andamento", "Em andamento", null) }];
    const edges: any[] = [];
    let id = 6000;
    QUANTAS.forEach((quantas, w) => {
      for (const { i, ultima } of tentativas(quantas)) {
        const hora = `2026-12-22T12:${String(i * 4).padStart(2, "0")}`;
        nodes.push({
          ...boss, id, externalId: `x${id}`, name: `Vitrine ${w + 1} da Loja Aurora`, papel: "worker", role: null, hasChildren: false, judgment: null,
          cwd: null, taskId: null, model: "claude-haiku-5-5", effort: "low", especialista: "especialista-telas", catalogo: null,
          status: ultima ? "running" : "done",
          estado: ultima ? estado("andamento", "Em andamento", null) : estado("falhou", "Com erro", SUBSTITUIDA),
          own: { ...boss.own, startedAt: `${hora}:00Z`, endedAt: ultima ? null : `${hora}:30Z`, nanoUsd: 1_000_000, missing: 0 },
        });
        edges.push({ from: tree.root, to: id, kind: "spawn" }, { from: id, to: tree.root, kind: "retorno" });
        id++;
      }
    });
    await route.fulfill({ json: { ...tree, nodes, edges } });
  });
}

/** O desenho pode já vir aberto: só clica se o botão disser que está fechado. */
export async function abreDesenho(page: Page) {
  const botao = page.locator(".abrir-grafo");
  await expect(async () => {
    if ((await botao.getAttribute("aria-expanded")) === "false") await botao.click();
    await expect(page.locator(".graph")).toBeVisible({ timeout: 2000 });
  }).toPass();
}

/** A página da tarefa com os 16 WORKERS. Abaixo de 900 px o desenho abre pelo botão. */
export async function abre(page: Page, app: App, w: number, h: number, idioma?: string) {
  await page.setViewportSize({ width: w, height: h });
  if (idioma) await page.context().addCookies([{ name: "obs-idioma-escolhido", value: idioma, url: new URL("/", app.url("/")).href }]);
  await cena(page, app.runId("tree-main"));
  await abreTarefa(page, app, [grupo(1, app.runId("tree-main"))]);
  if (w < 900) await abreDesenho(page);
  await expect(node(page, "tree-main")).toBeVisible();
  // 1 supervisor + 16 trabalhos
  await expect(page.locator(".react-flow__node")).toHaveCount(17);
}
export const caixa = async (alvo: Locator) => (await alvo.boundingBox())!;
export const no = (page: Page, id: string) => page.locator(".react-flow__node").filter({ has: node(page, id) });
export const faixa = (page: Page, id: string) => node(page, id).getByTestId("tentativas-faixa");
export const rolaPagina = (page: Page) => page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);

/** Cada botão visível da barra está inteiro dentro dela e é o que o ponteiro acerta nos cantos e no centro. */
export const botoesCobertos = (page: Page) =>
  page.locator(".graph-bar").evaluate((barra) => {
    const b = barra.getBoundingClientRect();
    return [...barra.querySelectorAll("button")]
      .filter((e) => e.getClientRects().length)
      .filter((e) => {
        const r = e.getBoundingClientRect();
        const dentro = r.left >= b.left - 0.5 && r.right <= b.right + 0.5 && r.top >= b.top - 0.5 && r.bottom <= b.bottom + 0.5;
        const pontos = [[r.left + 3, r.top + 3], [r.right - 3, r.top + 3], [r.left + 3, r.bottom - 3], [r.right - 3, r.bottom - 3], [r.left + r.width / 2, r.top + r.height / 2]];
        return !dentro || pontos.some(([x, y]) => !e.contains(document.elementFromPoint(x!, y!)));
      })
      .map((e) => e.textContent || e.getAttribute("aria-label"));
  });

/** O cartão empilhado pode passar da área: arrasta o desenho até o alvo ficar à vista antes do clique. */
export async function aVista(page: Page, alvo: Locator, area = page.locator(".grafo-area")) {
  const [b, a] = [await caixa(alvo), await caixa(area)];
  const sobra = b.y + b.height - (a.y + a.height) + 8;
  if (sobra <= 8) return;
  await page.mouse.move(a.x + 20, a.y + 120);
  await page.mouse.down();
  await page.mouse.move(a.x + 20, a.y + 120 - sobra, { steps: 4 });
  await page.mouse.up();
}
