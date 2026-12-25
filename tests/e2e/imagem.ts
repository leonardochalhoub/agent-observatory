// F37: apoio dos testes da imagem da arquitetura. A imagem é um PNG desenhado a partir de um SVG: o teste guarda o SVG, abre a folha
// numa página à parte, um px por px, e lê e mede a folha com os mesmos comandos da tela. Do PNG ele lê tamanho, blocos e pontos de cor.
import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { crc32 } from "node:zlib";
import type { Locator, Page, TestInfo } from "@playwright/test";
import { type App, expect as doApp, node } from "./app";

/** As mesmas conferências, com até 15 s para a tela chegar: com a máquina cheia, abrir a página já passou dos 5 s de sempre. */
export const expect = doApp.configure({ timeout: 15_000 });

/** Antes de abrir a página: guarda cada imagem que o navegador desenha num canvas. */
export const espia = (page: Page) =>
  page.addInitScript(() => {
    const w = window as any;
    w.__folhas = [];
    const desenha = CanvasRenderingContext2D.prototype.drawImage as any;
    CanvasRenderingContext2D.prototype.drawImage = function (this: CanvasRenderingContext2D, img: any, ...resto: any[]) {
      if (typeof img?.src === "string") w.__folhas.push(img.src);
      return desenha.call(this, img, ...resto);
    } as any;
  });

export interface Baixada { nome: string; png: Buffer; svg: string }

/** Aperta o botão (ou faz `aperta`) e devolve o arquivo e o SVG que virou a imagem. */
export async function baixa(page: Page, botao: Locator, aperta: () => Promise<unknown> = () => botao.click()): Promise<Baixada> {
  const chega = page.waitForEvent("download", { timeout: 20_000 });
  await aperta();
  const arquivo = await chega;
  const endereco: string = await page.evaluate(() => (window as any).__folhas.at(-1));
  expect(endereco.slice(0, 18), "a folha vira imagem por um endereço de dados").toBe("data:image/svg+xml");
  return { nome: arquivo.suggestedFilename(), png: readFileSync((await arquivo.path())!), svg: decodeURIComponent(endereco.slice(endereco.indexOf(",") + 1)) };
}

/** Tamanho da folha em px da tela, pelo `viewBox`. */
export function tamanho(svg: string): [largura: number, altura: number] {
  const [, l, a] = /viewBox="0 0 (\d+) (\d+)"/.exec(svg)!;
  return [Number(l), Number(a)];
}

/** Abre a folha sozinha, em tamanho real, sem nada da página em volta: o que não estiver nela não aparece. */
export async function abreFolha(page: Page, { svg }: Baixada, info: TestInfo): Promise<Page> {
  const [l, a] = tamanho(svg);
  const arquivo = info.outputPath(`folha-${Date.now()}.svg`);
  writeFileSync(arquivo, svg.replace(/width="\d+" height="\d+" viewBox/, `width="${l}" height="${a}" viewBox`));
  const folha = await page.context().newPage();
  await folha.goto(pathToFileURL(arquivo).href);
  return folha;
}

/** O PNG por dentro: assinatura, tamanho, cada bloco com a soma certa, e o texto XMP. */
export function lePng(png: Buffer) {
  expect(png.subarray(0, 8).toString("hex"), "assinatura do PNG").toBe("89504e470d0a1a0a");
  const blocos: { tipo: string; dados: Buffer }[] = [];
  for (let i = 8; i < png.length; ) {
    const n = png.readUInt32BE(i);
    const [tipo, dados] = [png.toString("latin1", i + 4, i + 8), png.subarray(i + 8, i + 8 + n)];
    expect(png.readUInt32BE(i + 8 + n), `soma do bloco ${tipo}`).toBe(crc32(png.subarray(i + 4, i + 8 + n)));
    blocos.push({ tipo, dados });
    i += 12 + n;
  }
  expect([blocos[0]!.tipo, blocos.at(-1)!.tipo], "começo e fim do PNG").toEqual(["IHDR", "IEND"]);
  const xmp = blocos.filter((b) => b.tipo === "iTXt").map((b) => b.dados.toString("utf8")).find((t) => t.startsWith("XML:com.adobe.xmp\0")) ?? "";
  const campo = (nome: string) => {
    const dentro = new RegExp(`<${nome}>(?:<rdf:Alt><rdf:li xml:lang="x-default">)?(.*?)<`, "s").exec(xmp)?.[1];
    return dentro?.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
  };
  return { largura: png.readUInt32BE(16), altura: png.readUInt32BE(20), tipos: blocos.map((b) => b.tipo), xmp, campo };
}

/** A cor de cada ponto do PNG, como o CSS a escreve: "rgb(20, 20, 20)". */
export const cores = (folha: Page, png: Buffer, pontos: [x: number, y: number][]): Promise<string[]> =>
  folha.evaluate(async ({ b64, pontos }) => {
    const bitmap = await createImageBitmap(new Blob([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))]));
    // um canvas do tamanho de um ponto: a imagem inteira pode passar de 50 milhões de pontos
    const c = new OffscreenCanvas(1, 1).getContext("2d", { willReadFrequently: true })!;
    return pontos.map(([x, y]) => {
      c.drawImage(bitmap, Math.round(x), Math.round(y), 1, 1, 0, 0, 1, 1);
      return `rgb(${[...c.getImageData(0, 0, 1, 1).data].slice(0, 3).join(", ")})`;
    });
  }, { b64: png.toString("base64"), pontos });

/** Distância entre duas cores "rgb(r, g, b)": a maior diferença entre os três canais. */
export function longe(a: string, b: string): number {
  const [x, y] = [a, b].map((c) => c.match(/[\d.]+/g)!.slice(0, 3).map(Number));
  return Math.max(...x!.map((v, i) => Math.abs(v - y![i]!)));
}

/** O que cada caixa do grafo mostra, com as cores e medidas dela: serve para a tela e para a folha. */
export const caixas = (alvo: Locator) =>
  alvo.locator(".react-flow__node").evaluateAll((nos) =>
    (nos as HTMLElement[]).map((n) => {
      const s = getComputedStyle(n);
      return {
        id: n.dataset.id,
        texto: n.innerText.replace(/\s+/g, " ").trim(),
        medida: [n.offsetWidth, n.offsetHeight],
        borda: `${s.borderTopWidth} ${s.borderTopStyle} ${s.borderTopColor}`,
        fundo: s.backgroundColor,
        brilho: s.boxShadow,
        letra: `${s.fontSize} ${s.fontWeight} ${s.fontFamily.split(",")[0]} ${s.color}`,
      };
    }).sort((a, b) => (a.id! < b.id! ? -1 : 1)),
  );

/** O caminho de cada ligação. */
export const linhas = (alvo: Locator) => alvo.locator('[data-testid="edge"]').evaluateAll((l) => l.map((e) => e.getAttribute("d") ?? e.querySelector("path")!.getAttribute("d")).sort());

const estado = (codigo: string, texto: string, motivo: string | null = null) => ({ codigo, texto, motivo, prova: "registro de teste" });
/** Uma de cada situação, com os textos que o painel usa. */
export const ESTADOS = [
  estado("concluido", "Concluído"), estado("falhou", "Com erro", "a tentativa não foi aceita"), estado("sem-resultado", "Sem resultado", "terminou, resultado não registrado"), estado("esperando", "Esperando WORKER"),
  estado("ocioso", "Ocioso"), estado("criado", "Criado"), estado("sem-sinal", "Sem sinal"), estado("andamento", "Em andamento"),
];

/** Troca a árvore do servidor: o supervisor (na situação `chefe`) e `n` workers, um em cada situação, na ordem de `ESTADOS`. */
export const arvore = (page: Page, n: number, { chefe = ESTADOS[7]!, muda = (_: any) => {} }: { chefe?: (typeof ESTADOS)[number]; muda?: (arvore: any) => void } = {}) =>
  page.route("**/api/runs/*/tree", async (rota) => {
    // o teste pode acabar com um pedido ainda no ar: o servidor já fechou, e isso não é falha
    const resposta = await rota.fetch().catch(() => null);
    if (!resposta) return void (await rota.abort().catch(() => {}));
    const tree = await resposta.json();
    const boss = tree.nodes.find((x: any) => x.id === tree.root);
    const workers = Array.from({ length: n }, (_, i) => ({
      ...boss, id: 5000 + i, externalId: `w${i}`, name: `etapa sintética ${i + 1}`, hasChildren: false, judgment: null, papel: "worker", role: null, estado: ESTADOS[i % ESTADOS.length],
      own: { ...boss.own, startedAt: `2026-12-22T18:${String(i).padStart(2, "0")}:00Z`, endedAt: null },
    }));
    const t = { ...tree, nodes: [{ ...boss, papel: "supervisor", estado: chefe }, ...workers], edges: workers.flatMap((w) => [{ from: tree.root, to: w.id, kind: "spawn" }, { from: w.id, to: tree.root, kind: "retorno" }]) };
    muda(t);
    await rota.fulfill({ json: t });
  });

/** Troca o caminho do topo (`/api/caminho`) por uma Factory e uma tarefa inventadas. */
export const caminho = (page: Page, passos: unknown[] = [{ tipo: "factory", nome: "Factory Horta do Bairro", href: "/factories/horta" }, { tipo: "tarefa", nome: "Canteiro novo", href: "/tarefas/10" }]) =>
  page.route("**/api/caminho?*", (r) => r.fulfill({ json: { passos, abas: null } }));

const total = (nanoUsd: number, tokens: number, durationMs: number) => ({
  tokens: { input: tokens, output: 0, cacheWriteShort: 0, cacheWriteLong: 0, cacheRead: 0, total: tokens }, nanoUsd, missing: 0, calls: 9, startedAt: null, endedAt: null, durationMs, agents: 6,
});
/** Um grupo da página da tarefa; `run` nulo é o supervisor sem conversa registrada. */
export const grupo = (n: number, run: number | null, over: Record<string, unknown> = {}) => ({
  ref: `ctx_${n}b`, latest: null, titulo: `Etapa sintética ${n}`, estado: "completed", inicio: `2026-12-22T1${n}:00:00Z`, fim: null, execucoes: run === null ? [] : [run], semSessao: run === null,
  supervisor: run, parado: false, total: total(1_250_000_000 * n, 500_000 * n, 300_000), ultimoEvento: null, estadoAgente: ESTADOS[0]!, ...over,
});
/** Abre uma execução na aba Arquitetura e espera o grafo (janelas de 900 px ou mais). */
export async function abreExecucao(page: Page, app: App, root: string) {
  await page.goto(app.url(`/?run=${app.runId(root)}`));
  await page.getByTestId("tab-arquitetura").click({ timeout: 20_000 });
  await expect(node(page, root)).toBeVisible();
}
/** Abre `/tarefas/77` com estes grupos: custo ≈ US$ 6,25, 1,5 mi de tokens e 15 min. */
export async function abreTarefa(page: Page, app: App, despachos: ReturnType<typeof grupo>[], over: Record<string, unknown> = {}) {
  const tarefa = {
    numero: 77, titulo: "Canteiro novo", resumo: "", estado: "in_progress", bot: "bot-a", criadaEm: "2026-12-22T12:00:00Z", atualizadaEm: "2026-12-22T15:00:00Z", despachos,
    execucoes: despachos.flatMap((d) => d.execucoes), total: total(6_250_000_000, 1_500_000, 900_000), ...over,
  };
  await caminho(page, [{ tipo: "factory", nome: "Factory Horta do Bairro", href: "/factories/horta" }, { tipo: "tarefa", nome: "Canteiro novo", href: "/tarefas/77" }]);
  await page.route("**/api/tarefas/77", (r) => r.fulfill({ json: { tarefa, despachos } }));
  await page.goto(app.url("/tarefas/77"));
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Canteiro novo");
}
/** F64 um-supervisor-por-vez: com vários supervisores e 900 px ou mais, todos os grupos só aparecem em "Ver todos". */
export async function verTodos(page: Page) {
  await page.getByTestId("seletor-supervisor").click();
  await page.getByTestId("ver-todos").click();
}
/** Os metadados do topo da folha: [nome, valor]. */
export const dados = (folha: Page) => folha.locator(".foto-dado").evaluateAll((d) => d.map((e) => [".foto-dado-nome", ".foto-dado-valor"].map((c) => e.querySelector(c)!.textContent!.replace(/\s+/g, " ").trim())));
