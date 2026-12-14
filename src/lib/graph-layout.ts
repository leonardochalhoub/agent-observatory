// Layout puro do grafo de uma execução: camada 0 juízes, 1 supervisor, 2 workers, 3+ sub-workers. Puro: serve no cliente.
export interface InputNode { id: number; role: string | null }
export interface InputEdge { from: number; to: number; kind: string } // entrada: spawn, handoff ou participated
export type LayoutEdge<E> = E | { from: number; to: number; kind: "evaluation"; judged: number };

const GAP_X = 200;
const PER_ROW = 6;
// avanço depois de cada fileira: o cartão de juiz é o mais alto
const JUDGE_ROW = 340;
const ROW = 260;
const CARD_W = 150;
const PAD = 16;
// altura do cartão de worker com papel e especialista (244 px no pior caso medido, com folga): sem isso a fileira de baixo
// fica encostada na borda da caixa de 70vh e um hover nela rola a página
const BOTTOM = 250;
// com muitos juízes: cartão mais estreito e baixo, mais colunas e menos fileiras
export const COMPACT_W = 112;
const COMPACT_GAP_X = 120;
const COMPACT_ROW = 70;
const COMPACT_LAST_ROW = 90;

// Enquadramento de abertura: da fileira de juízes mais próxima à primeira de workers, sem encolher abaixo do legível,
// no topo e com o supervisor (x=0) no centro.
export function openView(positions: { layer: number; x: number; y: number }[], width: number, height: number): { x: number; y: number; zoom: number } {
  const boss = positions.find((p) => p.layer === 1) ?? positions[0]!;
  const judges = positions.filter((p) => p.layer === 0).map((p) => p.y);
  const top = judges.length ? Math.max(...judges) : boss.y;
  const below = positions.filter((p) => p.layer >= 2);
  const first = Math.min(...below.map((p) => p.y));
  const xs = below.filter((p) => p.y === first).map((p) => p.x);
  const bottom = (xs.length ? first : boss.y) + BOTTOM;
  const rowWidth = xs.length ? Math.max(...xs) - Math.min(...xs) + CARD_W : 0;
  const fit = Math.min((height - 2 * PAD) / (bottom - top), width / (rowWidth + 2 * PAD));
  const zoom = Math.min(1, Math.max(0.7, fit));
  return { x: width / 2 - (CARD_W / 2) * zoom, y: PAD - top * zoom, zoom };
}

export function layoutGraph<N extends InputNode, E extends InputEdge>(root: number, nodes: N[], edges: E[]): { nodes: (N & { layer: number; x: number; y: number })[]; edges: LayoutEdge<E>[]; compact: boolean } {
  const judges = new Set(nodes.filter((n) => n.role === "judge").map((n) => n.id));
  const agents = new Set(nodes.filter((n) => !judges.has(n.id)).map((n) => n.id));
  const kept = edges.filter((e) => !judges.has(e.from) && !judges.has(e.to));

  // Só spawn define camada. A fila fica ordenada por camada (supervisor, depois os sem criador),
  // então a primeira visita é a menor: não depende da ordem das arestas.
  const spawns = kept.filter((e) => e.kind === "spawn");
  const created = new Set(spawns.map((e) => e.to));
  const layer = new Map<number, number>();
  if (agents.has(root)) layer.set(root, 1);
  for (const id of agents) if (id !== root && !created.has(id)) layer.set(id, 2);
  // um Map é percorrido enquanto cresce: é a própria fila da busca em largura
  for (const [from, depth] of layer)
    for (const e of spawns) if (e.from === from && agents.has(e.to) && !layer.has(e.to)) layer.set(e.to, depth + 1);
  // ciclo de spawn sem entrada: trata como worker
  for (const id of agents) if (!layer.has(id)) layer.set(id, 2);

  const evaluations: LayoutEdge<E>[] = [];
  if (agents.has(root))
    for (const judge of judges) {
      const links = edges.filter((e) => (e.from === judge && agents.has(e.to)) || (e.to === judge && agents.has(e.from)));
      const participated = links.filter((e) => e.kind === "participated");
      const others = (participated.length ? participated : links).map((e) => (e.from === judge ? e.to : e.from));
      if (!others.length) continue;
      // havendo vários, o de menor id que não é o supervisor
      const judged = others.filter((id) => id !== root).sort((a, b) => a - b)[0] ?? root;
      layer.set(judge, 0);
      // a seta vai para quem chamou o juiz; sem essa prova, para o supervisor
      const caller = edges.find((e) => e.kind === "spawn" && e.to === judge && agents.has(e.from))?.from;
      evaluations.push({ from: judge, to: caller ?? root, kind: "evaluation", judged });
    }

  const layers = new Map<number, N[]>();
  for (const n of nodes) {
    const l = layer.get(n.id);
    if (l === undefined) continue;
    const members = layers.get(l);
    if (members) members.push(n);
    else layers.set(l, [n]);
  }
  let y = 0;
  const placed: (N & { layer: number; x: number; y: number })[] = [];
  const compact = (layers.get(0)?.length ?? 0) > 6;
  for (const [l, members] of [...layers].sort(([a], [b]) => a - b)) {
    const small = compact && l === 0;
    const perRow = small ? 2 * PER_ROW : PER_ROW;
    const gap = small ? COMPACT_GAP_X : GAP_X;
    // cartão estreito: desloca para o centro da fileira cair no centro do supervisor
    const shift = small ? (CARD_W - COMPACT_W) / 2 : 0;
    for (let start = 0; start < members.length; start += perRow) {
      const row = members.slice(start, start + perRow);
      row.forEach((n, i) => placed.push({ ...n, layer: l, x: (i - (row.length - 1) / 2) * gap + shift, y }));
      const last = start + perRow >= members.length;
      y += small ? (last ? COMPACT_LAST_ROW : COMPACT_ROW) : l === 0 ? JUDGE_ROW : ROW;
    }
  }
  return { nodes: placed, edges: [...kept, ...evaluations], compact };
}
