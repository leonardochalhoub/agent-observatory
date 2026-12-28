import { estadoDaCaixa, type NoCaixa } from "../../src/lib/caixa";
import type { Page } from "@playwright/test";
import { edges, edgesFrom, expect, expected, node, openRun, recolher, test, tipDefect } from "./app";

/** Cada traço desenhado (fora de cards e marcadores) como "início>ponta:estilo", com repetições; marca cada um com data-probe. */
const drawn = (page: Page) =>
  page.getByTestId("graph").evaluate((graph) => {
    const nodes = [...graph.querySelectorAll('[data-testid="node"], [data-testid="node-group"]')].map((n) => ({ id: n.getAttribute("data-external-id")!, box: n.getBoundingClientRect() }));
    const out: string[] = [];
    // opacidade efetiva (produto de todos os ancestrais) > 0 e nenhum display:none; <defs> nunca é exibido, por definição.
    // visibility é herdada: o valor computado do próprio elemento já reflete os ancestrais
    const shown = (el: Element) => {
      let opacity = 1;
      for (let e: Element | null = el; e; e = e.parentElement) {
        const s = getComputedStyle(e);
        if (s.display === "none" && e.localName !== "defs") return false;
        opacity *= Number(s.opacity);
      }
      return opacity > 0 && getComputedStyle(el).visibility !== "hidden";
    };
    // cor como RGBA, qualquer que seja a sintaxe CSS
    const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
    const rgba = (color: string) => {
      ctx.clearRect(0, 0, 1, 1);
      ctx.fillStyle = "transparent";
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, 1, 1);
      return [...ctx.getImageData(0, 0, 1, 1).data];
    };
    const luminance = (c: number[]) => [0.2126, 0.7152, 0.0722].reduce((sum, k, i) => {
      const v = c[i]! / 255;
      return sum + k * (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
    }, 0);
    // tinta que se vê: não é none, tem alfa e contrasta com o primeiro fundo pintado atrás
    const inked = (el: Element, color: string, opacity: string) => {
      if (color === "none") return false;
      let back = [255, 255, 255, 255];
      for (let e: Element | null = el.closest("svg"); e; e = e.parentElement) {
        const c = rgba(getComputedStyle(e).backgroundColor);
        if (c[3]! > 0) { back = c; break; }
      }
      const c = rgba(color);
      const alpha = (c[3]! / 255) * Number(opacity);
      const [a, b] = [luminance([0, 1, 2].map((i) => c[i]! * alpha + back[i]! * (1 - alpha))), luminance(back)];
      return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) >= 1.3;
    };
    const unclipped = (el: Element) => {
      for (let e: Element | null = el; e && e !== graph; e = e.parentElement) {
        const s = getComputedStyle(e);
        if (s.clipPath !== "none" || s.filter !== "none" || (s.maskImage && s.maskImage !== "none") || e.hasAttribute("mask")) return false;
      }
      return true;
    };
    for (const p of graph.querySelectorAll<SVGGeometryElement>("svg :is(path, line, polyline)")) {
      if (p.closest('marker, pattern, defs, mask, button, [data-testid="node"], [data-testid="node-group"], [data-testid="graph-legend"]')) continue;
      const css = getComputedStyle(p);
      const width = parseFloat(css.strokeWidth);
      // traço pintado: espessura, tinta, algum trecho no tracejado, sem recorte nem máscara
      const dashes = css.strokeDasharray === "none" ? null : css.strokeDasharray.split(/[\s,]+/).map(parseFloat);
      if (dashes && !dashes.some((d, i) => (i % 2 === 0 || dashes.length % 2 === 1) && d > 0)) continue;
      if (!(width > 0) || !inked(p, css.stroke, css.strokeOpacity) || !shown(p) || !unclipped(p)) continue;
      if (p.getTotalLength() < 20) continue;
      const [from, to] = [0, p.getTotalLength()].map((at) => {
        const q = p.getPointAtLength(at).matrixTransform(p.getScreenCTM()!);
        return nodes.find((n) => q.x >= n.box.left - 14 && q.x <= n.box.right + 14 && q.y >= n.box.top - 14 && q.y <= n.box.bottom + 14)?.id ?? "solto";
      });
      p.setAttribute("data-probe", String(out.length));
      out.push(`${from}>${to}:${css.strokeDasharray === "none" ? "cheio" : "tracejado"}${css.markerMid === "none" ? "" : " (marcador no meio)"}`);
    }
    return out;
  });

/** Os traços desenhados, ordenados, cada um com a ponta provada por pixels. */
async function strokes(page: Page) {
  const out = await drawn(page);
  for (let i = 0; i < out.length; i++) {
    const defect = await tipDefect(page.locator(`[data-probe="${i}"]`));
    if (defect) out[i] += ` (${defect})`;
  }
  return out.sort();
}

/** Criação: delegação cheia e retorno tracejado; handoff e participação: um traço tracejado. */
async function directed(page: Page, list: { from: string; to: string; kind: string }[]) {
  const want = list.flatMap((e) => (e.kind === "spawn" ? [`${e.from}>${e.to}:cheio`, `${e.to}>${e.from}:tracejado`] : [`${e.from}>${e.to}:tracejado`])).sort();
  await expect.poll(() => strokes(page), { timeout: 30_000 }).toEqual(want);
}
const goldEdges = (...froms: string[]) => expected.edges.filter((e: any) => froms.includes(e.from));

test("E-ARCH F-SOLO 1 nó; F-SUP 3 nós, 2 arestas cheias e 2 tracejadas; 6 iguais viram grupo que abre a lista; status em texto", async ({ page, start }) => {
  const app = await start();

  await openRun(page, app, "solo-main");
  await expect(page.getByTestId("node")).toHaveCount(1);
  await expect(page.getByTestId("edge")).toHaveCount(0);

  await openRun(page, app, "sup-main");
  await expect(page.getByTestId("node")).toHaveCount(3);
  const { nodes } = await app.json(`/api/runs/${app.runId("sup-main")}/tree`);
  for (const id of ["sup-main", "agent-sup-a", "agent-sup-b"]) {
    const no = node(page, id);
    await expect(no).toBeVisible();
    const registro = (nodes as (NoCaixa & { externalId: string })[]).find((n) => n.externalId === id)!;
    const estado = estadoDaCaixa(registro);
    await expect(no).toHaveAttribute("data-status", registro.status);
    await expect(no).toHaveAttribute("data-estado", estado.codigo);
    await expect(no.getByTestId("node-estado"), `${id}: estado escrito`).toContainText(estado.texto);
  }
  await expect(node(page, "agent-sup-b")).toHaveAttribute("data-status", "failed");
  await expect(page.locator('[data-testid="edge"][data-kind="spawn"]')).toHaveCount(2);
  await expect(page.locator('[data-testid="edge"][data-kind="handoff"], [data-testid="edge"][data-kind="participated"]')).toHaveCount(0);
  await expect.poll(() => edges(page)).toEqual(["sup-main>agent-sup-a:spawn", "sup-main>agent-sup-b:spawn"]);
  // cheia = delegação, tracejada = retorno, uma de cada entre o supervisor e cada worker
  await directed(page, goldEdges("sup-main"));

  await openRun(page, app, "six-main");
  await recolher(page); // F9a: o contêiner dos workers abre aberto; o grupo é o estado recolhido
  const group = page.getByTestId("node-group");
  await expect(group).toHaveCount(1);
  await expect(group).toContainText(/(?<![\d.,])6(?![\d.,])/);
  const workers = page.locator('[data-testid="node"][data-external-id^="agent-six-"]');
  await expect(page.getByTestId("node")).toHaveCount(1);
  await expect(workers).toHaveCount(0);
  // o grupo não expande: o clique abre a lista no painel, com um agente por linha (as 6 delegações do gabarito)
  await group.click();
  const linhas = page.getByTestId("grupo-linha");
  await expect(linhas).toHaveCount(6);
  expect(await linhas.evaluateAll((ls) => ls.map((l) => l.getAttribute("data-external-id")).sort())).toEqual(goldEdges("six-main").map((e: any) => e.to).sort());
  await expect(workers).toHaveCount(0);
  // no grafo, uma delegação cheia e o retorno tracejado, do supervisor ao grupo
  await expect.poll(() => edges(page)).toEqual(["six-main>grupo-agent-six-1:spawn"]);
  await directed(page, [{ from: "six-main", to: "grupo-agent-six-1", kind: "spawn" }]);

  // três fileiras só cabem sem texto abaixo de 12 px a partir de 1440x900
  await page.setViewportSize({ width: 1440, height: 900 });
  await openRun(page, app, "tree-main");
  await expect.poll(() => edges(page)).toEqual(edgesFrom("tree-main", "agent-tree-w1"));
  await directed(page, goldEdges("tree-main", "agent-tree-w1"));
  await openRun(page, app, "tree-bot-a");
  await expect.poll(() => edges(page)).toEqual(["tree-bot-a>tree-bot-b:handoff", "tree-bot-a>tree-worker-wt:spawn"]);
  await directed(page, goldEdges("tree-bot-a"));
  await openRun(page, app, "codex-caller");
  await expect.poll(() => edges(page)).toEqual(["codex-caller>codex-child:spawn"]);
  await directed(page, goldEdges("codex-caller"));
  await openRun(page, app, "codex-exec");
  await expect.poll(() => edges(page)).toEqual(["codex-exec>codex-judge:participated"]);
  await directed(page, goldEdges("codex-exec"));
});
