// Layout puro do grafo de uma execução: camada 0 juízes, 1 supervisor, 2 workers, 3+ sub-workers. Puro: serve no cliente.
export interface InputNode { id: number; role: string | null }
export interface InputEdge { from: number; to: number; kind: string } // entrada: spawn, handoff ou participated
export type LayoutEdge<E> = E | { from: number; to: number; kind: "evaluation"; judged: number };

// todo cartão tem a mesma largura; a altura é a medida no DOM (Graph.tsx) e, antes da medida, a padrão
export const CARD_W = 232;
const GAP_X = CARD_W + 16; // folga mínima de 16 px entre vizinhos na fileira
const ROW_GAP = 60; // cada fileira começa 60 px abaixo do cartão mais alto da anterior: cabem a ponta da seta e o rótulo
const DEFAULT_H = 250; // altura antes da medida: cartão de worker com papel e especialista (244 px no pior caso medido, com folga)
const PER_ROW = 6;
const JUDGES_PER_ROW = 12; // com mais de 12 juízes; até lá, 6 por fileira
const PAD = 16;
const MIN_ZOOM = 0.7;
const MIN_ZOOM_JUDGES = 0.48; // várias fileiras de juízes ou fileiras largas: o cartão (220 px) ainda passa de 104 px
// abaixo disso a tela é estreita (CSS: max-width 899px): o grafo tem zoom fixo e a caixa cresce até caber
export const LARGURA_ESTREITA = 900;

// Enquadramento de abertura: juízes (até 12, todas as fileiras; acima disso, a mais próxima), supervisor e a primeira
// fileira de workers, no topo, com o supervisor (x=0) no centro e nenhuma fileira cortada na horizontal.
// Se nem o zoom mínimo basta, corta: o texto não pode sumir. Estreito: zoom fixo, supervisor centrado, de cima para baixo.
/** Deslocamento (px) e zoom (de 0,48 a 1) de abertura do grafo; na tela estreita o zoom é fixo em 0,7. Altura sem medida usa 250 px; `positions` não pode ser vazia. */
export function openView(
  positions: { id?: number; layer: number; x: number; y: number }[],
  width: number,
  height: number,
  heights?: Map<number, number>,
  estreito = false,
  // altura das abas de tentativas, que passa do pé do cartão
  sobra = 0,
): { x: number; y: number; zoom: number } {
  if (estreito) return { x: width / 2 - (CARD_W / 2) * MIN_ZOOM, y: PAD - Math.min(...positions.map((p) => p.y)) * MIN_ZOOM, zoom: MIN_ZOOM };
  const boss = positions.find((p) => p.layer === 1) ?? positions[0]!;
  const judges = positions.filter((p) => p.layer === 0).map((p) => p.y);
  const wrapped = judges.length > PER_ROW && judges.length <= JUDGES_PER_ROW;
  const top = judges.length ? (wrapped ? Math.min(...judges) : Math.max(...judges)) : boss.y;
  const below = positions.filter((p) => p.layer >= 2);
  const first = Math.min(...below.map((p) => p.y));
  const row = below.length ? below.filter((p) => p.y === first) : [boss];
  const bottom = row[0]!.y + Math.max(...row.map((p) => heights?.get(p.id!) ?? DEFAULT_H)) + sobra;
  const rowWidth = 2 * Math.max(...positions.map((p) => Math.abs(p.x))) + CARD_W;
  // todas as fileiras (sub-workers inclusive) entram quando cabem sem encolher abaixo do mínimo
  const fundo = Math.max(...positions.map((p) => p.y + (heights?.get(p.id ?? -1) ?? DEFAULT_H))) + sobra;
  const largura = 2 * Math.max(...positions.map((p) => Math.max(-p.x, p.x + CARD_W))) - CARD_W;
  const tudo = Math.min((height - 2 * PAD) / (fundo - top), width / (largura + 2 * PAD));
  const fit = tudo >= MIN_ZOOM ? tudo : Math.min((height - 2 * PAD) / (bottom - top), width / (rowWidth + 2 * PAD));
  // um cartão só não precisa de letra ampliada: até 0,8
  const zoom = Math.min(positions.length === 1 ? 0.8 : 1, Math.max(judges.length > PER_ROW ? MIN_ZOOM_JUDGES : MIN_ZOOM, fit));
  // a folga de cima cai até 4 px quando a primeira fileira não cabe com 16 px no zoom escolhido
  const folga = Math.max(4, Math.min(PAD, height - (bottom - top) * zoom - 6));
  return { x: width / 2 - (CARD_W / 2) * zoom, y: folga - top * zoom, zoom };
}

type Pos = { id?: number; layer: number; x: number; y: number };
// Reenquadra ao abrir, trocar ou fechar o detalhe e ao mudar a janela: a abertura se todos cabem com texto legível;
// senão o escolhido com o supervisor (ambos inteiros); se nem os dois cabem, só o escolhido, centrado.
/** Deslocamento (px) e zoom ao mudar o detalhe ou a janela: a abertura, ou o supervisor com o escolhido, ou só o escolhido. */
export function reenquadra(
  positions: Pos[],
  width: number,
  height: number,
  heights: Map<number, number>,
  escolhido: number | null,
  estreito = false,
  sobra = 0,
): { x: number; y: number; zoom: number } {
  const abertura = openView(positions, width, height, heights, estreito, sobra);
  if (estreito) return abertura;
  const alvo = escolhido === null ? undefined : positions.find((p) => p.id === escolhido);
  // o SUPERVISOR (camada 1) já está na abertura, no alto, com a primeira fileira de workers
  if (!alvo || alvo.layer === 1) return abertura;
  /** Altura do cartão em px; sem medida, 250. */
  const h = (p: Pos) => heights.get(p.id ?? -1) ?? DEFAULT_H;
  const { x, y, zoom } = abertura;
  const cabem = positions.every((p) => p.x * zoom + x >= 0 && p.x * zoom + x + CARD_W * zoom <= width && p.y * zoom + y >= 0 && p.y * zoom + y + h(p) * zoom <= height);
  if (zoom >= MIN_ZOOM && cabem) return abertura;
  /** Centra o conjunto de cartões na caixa, com zoom até `teto`. */
  const enquadra = (nos: Pos[], teto = 1) => {
    const x0 = Math.min(...nos.map((p) => p.x));
    const x1 = Math.max(...nos.map((p) => p.x + CARD_W));
    const y0 = Math.min(...nos.map((p) => p.y));
    const y1 = Math.max(...nos.map((p) => p.y + h(p)));
    const z = Math.min(teto, (width - 2 * PAD) / (x1 - x0), (height - 2 * PAD) / (y1 - y0));
    return { x: (width - (x1 - x0) * z) / 2 - x0 * z, y: (height - (y1 - y0) * z) / 2 - y0 * z, zoom: z };
  };
  const boss = positions.find((p) => p.layer === 1);
  const dois = boss ? enquadra([boss, alvo]) : null;
  // só o escolhido: a letra não passa da abertura
  return dois && dois.zoom >= MIN_ZOOM ? dois : enquadra([alvo], abertura.zoom);
}

type Cartao = { x: number; y: number; w: number; h: number }; // coordenadas do desenho
type Vista = { x: number; y: number; zoom: number; width: number; height: number }; // tela = desenho × zoom + x
export type Canto = "alto-dir" | "alto-esq" | "base-dir" | "base-esq";

/** Cartões com o centro fora da caixa visível. */
export function foraDaVista(cartoes: Cartao[], vista: Vista): number {
  return cartoes.filter((c) => {
    const x = (c.x + c.w / 2) * vista.zoom + vista.x;
    const y = (c.y + c.h / 2) * vista.zoom + vista.y;
    return x < 0 || x > vista.width || y < 0 || y > vista.height;
  }).length;
}

/** O primeiro canto em que o aviso (a 8 px da borda) não encosta em cartão; sem nenhum livre, o alto à direita. */
export function cantoLivre(cartoes: Cartao[], vista: Vista, aviso: { w: number; h: number }): Canto {
  const direita = vista.width - 8 - aviso.w;
  const base = vista.height - 8 - aviso.h;
  // alto-esq fica a 28 px: embaixo do selo do React Flow
  const cantos: [Canto, number, number][] = [["alto-dir", direita, 8], ["alto-esq", 8, 28], ["base-dir", direita, base], ["base-esq", 8, base]];
  const livre = cantos.find(([, x, y]) =>
    cartoes.every((c) => {
      const cx = c.x * vista.zoom + vista.x;
      const cy = c.y * vista.zoom + vista.y;
      return cx >= x + aviso.w || cx + c.w * vista.zoom <= x || cy >= y + aviso.h || cy + c.h * vista.zoom <= y;
    }),
  );
  return livre?.[0] ?? "alto-dir";
}

/** `true` se algum par de cartões se cruza (px); altura sem medida conta 250. */
export function sobrepoe(nodes: { id: number; x: number; y: number }[], heights: Map<number, number>): boolean {
  /** Altura do cartão pelo id, em px; sem medida, 250. */
  const h = (id: number) => heights.get(id) ?? DEFAULT_H;
  return nodes.some((a, i) => nodes.slice(i + 1).some((b) => Math.abs(a.x - b.x) < CARD_W && a.y < b.y + h(b.id) && b.y < a.y + h(a.id)));
}

// altura da caixa (estreita) para o grafo inteiro caber no zoom fixo: a altura de um nó é a maior medida da fileira dele
/** Altura em px da caixa para o grafo inteiro caber no zoom 0,7 da tela estreita. */
export function alturaEstreita(positions: { id?: number; y: number }[], heights: Map<number, number>): number {
  const fileira = new Map<number, number>();
  for (const p of positions) {
    const medida = heights.get(p.id ?? -1);
    if (medida !== undefined) fileira.set(p.y, Math.max(fileira.get(p.y) ?? 0, medida));
  }
  /** Maior altura medida na fileira, em px; sem medida, 250. */
  const altura = (p: { y: number }) => fileira.get(p.y) ?? DEFAULT_H;
  const topo = Math.min(...positions.map((p) => p.y));
  const fundo = Math.max(...positions.map((p) => p.y + altura(p)));
  return Math.ceil((fundo - topo) * MIN_ZOOM + 2 * PAD);
}

/** Cartões inteiros por fileira no zoom menor, pela largura da janela (900 px ou mais): entre 2 e 6. */
export function porFileiraDaJanela(janela: number): number {
  return Math.min(PER_ROW, Math.max(2, Math.floor((janela - 52 - CARD_W * MIN_ZOOM) / (GAP_X * MIN_ZOOM)) + 1));
}

// x é a borda esquerda do cartão; o supervisor fica em x=0, então a fileira inteira é centrada nele
// porFileira (2 na tela estreita; na larga, o que cabe na janela): corta os cartões por fileira, sem passar do que já era.
// A fileira de juízes só é cortada na tela estreita
/** Posiciona os nós em camadas (0 juízes, 1 supervisor, 2 ou mais workers) e cria as arestas de avaliação; `x` e `y` em px, supervisor em `x` 0. Juiz sem ligação com agente, ou sem a raiz entre os agentes, fica fora. */
export function layoutGraph<N extends InputNode, E extends InputEdge>(
  root: number,
  nodes: N[],
  edges: E[],
  heights?: Map<number, number>,
  porFileira?: number,
  vao = ROW_GAP,
  // altura das abas por nó: abaixo de uma fileira com pilha o vão é a maior dela + 35
  pilhas?: Map<number, number>,
): { nodes: (N & { layer: number; x: number; y: number })[]; edges: LayoutEdge<E>[] } {
  // a raiz não conta como juiz: juiz aberto por id é a raiz, e ela tem que entrar em `agents` para ganhar a camada 1
  const judges = new Set(nodes.filter((n) => n.role === "judge" && n.id !== root).map((n) => n.id));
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
  const judgeCount = layers.get(0)?.length ?? 0;
  for (const [l, members] of [...layers].sort(([a], [b]) => a - b)) {
    const base = l === 0 && judgeCount > JUDGES_PER_ROW ? JUDGES_PER_ROW : PER_ROW;
    const perRow = porFileira === undefined || (l === 0 && porFileira > 2) ? base : Math.min(porFileira, base);
    for (let start = 0; start < members.length; start += perRow) {
      const row = members.slice(start, start + perRow);
      row.forEach((n, i) => placed.push({ ...n, layer: l, x: (i - (row.length - 1) / 2) * GAP_X, y }));
      const pilha = Math.max(0, ...row.map((n) => pilhas?.get(n.id) ?? 0));
      y += Math.max(...row.map((n) => heights?.get(n.id) ?? DEFAULT_H)) + (pilha ? pilha + 35 : vao);
    }
  }
  return { nodes: placed, edges: [...kept, ...evaluations] };
}
