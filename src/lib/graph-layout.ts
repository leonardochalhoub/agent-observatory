// Layout puro do grafo de uma execução: camada 0 juízes, 1 supervisor, 2 workers, 3+ sub-workers. Puro: serve no cliente.
export interface InputNode { id: number; role: string | null }
export interface InputEdge { from: number; to: number; kind: string } // entrada: spawn, handoff ou participated
export type LayoutEdge<E> = E | { from: number; to: number; kind: "evaluation"; judged: number };

const GAP_X = 200;
const GAP_Y = 140;

export function layoutGraph<N extends InputNode, E extends InputEdge>(root: number, nodes: N[], edges: E[]): { nodes: (N & { layer: number; x: number; y: number })[]; edges: LayoutEdge<E>[] } {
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
      evaluations.push({ from: judge, to: root, kind: "evaluation", judged });
    }

  const width = new Map<number, number>();
  const placed = nodes.flatMap((n) => {
    const l = layer.get(n.id);
    if (l === undefined) return [];
    const column = width.get(l) ?? 0;
    width.set(l, column + 1);
    return [{ ...n, layer: l, x: column * GAP_X, y: l * GAP_Y }];
  });
  return { nodes: placed, edges: [...kept, ...evaluations] };
}
