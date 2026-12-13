/** Layout fixo do grafo (HANDOFF F e G): juízes em cima, supervisor, workers, sub-workers. Um nó por agente. */
export interface LayoutInput { id: number; role: string | null }
export interface LayoutEdge { from: number; to: number; kind: string }
export interface Placed { id: number; layer: number; x: number; y: number }

const COLUMN = 280;
const ROW = 180;

export function layoutGraph(root: number, input: LayoutInput[], links: LayoutEdge[]) {
  const judges = new Set(input.filter((n) => n.role === "judge").map((n) => n.id));
  const agents = new Set(input.filter((n) => !judges.has(n.id)).map((n) => n.id));
  const work = links.filter((e) => agents.has(e.from) && agents.has(e.to));

  // em largura pela criação; outra ligação (retorno, handoff) só posiciona quem a criação não alcança
  const layer = new Map<number, number>();
  const place = (id: number, at: number) => {
    layer.set(id, at);
    // o Map é percorrido enquanto cresce: ciclo não trava
    for (const [from, depth] of layer)
      for (const e of work) if (e.kind === "spawn" && e.from === from && !layer.has(e.to)) layer.set(e.to, depth + 1);
  };
  if (agents.has(root)) place(root, 1);
  // quem ainda espera o criador não é posicionado por outra ligação, seja qual for a ordem das arestas
  const free = (id: number) => !work.some((x) => x.kind === "spawn" && x.to === id && !layer.has(x.from));
  for (;;) {
    const loose = [...agents].filter((id) => !layer.has(id)).sort((a, b) => a - b);
    if (!loose.length) break;
    // entre as outras ligações vale a de origem mais alta (caminho mais curto), não a primeira da lista
    const reach = work.filter((x) => layer.has(x.from) && !layer.has(x.to)).sort((a, b) => layer.get(a.from)! - layer.get(b.from)!);
    const linked = reach.find((x) => free(x.to));
    // sem caminho a partir do supervisor: o topo do pedaço solto fica com os workers
    const head = linked ? undefined : (loose.find((id) => free(id) && !work.some((x) => x.to === id && loose.includes(x.from))) ?? loose.find(free));
    // ciclo de criação: ninguém está livre
    const e = linked ?? (head === undefined ? reach[0] : undefined);
    if (e) place(e.to, layer.get(e.from)! + 1);
    else place(head ?? loose[0]!, 2);
  }

  const evaluations: (LayoutEdge & { judged?: number })[] = [];
  if (agents.has(root))
    for (const judge of judges) {
      const touching = links.flatMap((e) => (e.from === judge && agents.has(e.to) ? [{ e, judged: e.to }] : e.to === judge && agents.has(e.from) ? [{ e, judged: e.from }] : []));
      // com mais de uma ligação, o julgado é quem não é o supervisor
      const link = touching.sort((a, b) => Number(a.judged === root) - Number(b.judged === root) || a.judged - b.judged)[0];
      if (!link) continue;
      evaluations.push({ ...link.e, from: judge, to: root, kind: "evaluation", judged: link.judged });
      layer.set(judge, 0);
    }

  const width = new Map<number, number>();
  const nodes: Placed[] = [...layer].map(([id, at]) => {
    const column = width.get(at) ?? 0;
    width.set(at, column + 1);
    return { id, layer: at, x: column * COLUMN, y: at * ROW };
  });
  const edges: (LayoutEdge & { judged?: number })[] = [...work, ...evaluations];
  return { nodes, edges };
}
