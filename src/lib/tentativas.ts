// F71 tentativas juntas: junta as tentativas do mesmo trabalho num cartão só. Função pura: sem I/O, sem relógio, sem DOM.
// A tela (Graph.tsx, Detail.tsx) e caixa.ts não mudam nesta folha; quem liga esta regra é a folha 2.
import type { Arv, No } from "../components/Graph";
import { estadoDaCaixa } from "./caixa";

/** n = 1 é a tentativa mais antiga. */
export type Tentativa = { n: number; no: No };
/** Um cartão por trabalho: `abre` é o id da última (é ela que o clique abre); `tentativa` é null com uma só. */
export type Trabalho = No & { abre: number; tentativa: number | null; antes: Tentativa[] };
/** `dono` leva o id de cada tentativa ao id do cartão (todo nó aparece, mesmo sem junção). */
export type Juntada = Omit<Arv, "nodes"> & { nodes: Trabalho[]; dono: Map<number, number> };

type Conta = No["own"];
type Tokens = Conta["tokens"];
type Item = { no: No; ini: number };

const tempo = (iso: string): number => Date.parse(iso);
const soma = (xs: number[]): number => xs.reduce((a, b) => a + b, 0);
// null só quando nenhuma tem valor: sem preço nenhum o custo é null, nunca 0
const somaOuNull = (xs: (number | null)[]): number | null => {
  const ok = xs.filter((x): x is number => x !== null);
  return ok.length ? soma(ok) : null;
};

function somaTokens(xs: Tokens[]): Tokens {
  return {
    input: somaOuNull(xs.map((t) => t.input)),
    output: somaOuNull(xs.map((t) => t.output)),
    cacheWriteShort: somaOuNull(xs.map((t) => t.cacheWriteShort)),
    cacheWriteLong: somaOuNull(xs.map((t) => t.cacheWriteLong)),
    cacheRead: somaOuNull(xs.map((t) => t.cacheRead)),
    reasoning: somaOuNull(xs.map((t) => t.reasoning)),
    total: somaOuNull(xs.map((t) => t.total)),
  };
}

// `contas` em ordem de início: o início é o da primeira, o fim é o da última (null se ela ainda roda)
function somaContas(contas: Conta[]): Conta {
  const primeira = contas[0];
  const ultima = contas[contas.length - 1];
  return {
    tokens: somaTokens(contas.map((c) => c.tokens)),
    nanoUsd: somaOuNull(contas.map((c) => c.nanoUsd)),
    // sem preço conta ao menos 1 falta, como resumo() na tela
    missing: soma(contas.map((c) => (c.nanoUsd === null ? Math.max(1, c.missing) : c.missing))),
    calls: soma(contas.map((c) => c.calls)),
    startedAt: primeira.startedAt,
    endedAt: ultima.endedAt,
    durationMs: somaOuNull(contas.map((c) => c.durationMs)),
    agents: soma(contas.map((c) => c.agents)),
  };
}

// tentativas em ordem de início; cada uma precisa ter acabado antes de a próxima começar, e nenhuma anterior pode ter concluído
function seguidas(ordem: Item[]): boolean {
  if (ordem.slice(0, -1).some((x) => estadoDaCaixa(x.no).codigo === "concluido")) return false;
  return ordem.every((x, i) => {
    const proxima = ordem[i + 1];
    if (!proxima) return true;
    return x.no.own.endedAt !== null && proxima.ini >= tempo(x.no.own.endedAt);
  });
}

// identidade (id, externalId) da primeira; o resto da última; as contas somam todas
function cartao(ordem: No[]): Trabalho {
  const primeira = ordem[0];
  const ultima = ordem[ordem.length - 1];
  return {
    ...ultima,
    id: primeira.id,
    externalId: primeira.externalId,
    startedAt: primeira.startedAt,
    endedAt: ultima.endedAt,
    own: somaContas(ordem.map((t) => t.own)),
    subtree: somaContas(ordem.map((t) => t.subtree)),
    subtreeRuns: [...new Set(ordem.flatMap((t) => t.subtreeRuns))],
    abre: ultima.id,
    tentativa: ordem.length,
    antes: ordem.slice(0, -1).map((no, i) => ({ n: i + 1, no })).reverse(),
  };
}

export function juntaTentativas(tree: Arv): Juntada {
  // criador de cada nó: a primeira aresta spawn que chega a ele
  const criador = new Map<number, number>();
  for (const e of tree.edges) if (e.kind === "spawn" && !criador.has(e.to)) criador.set(e.to, e.from);

  // mesmo criador, papel e nome; juiz, sem criador e sem início ficam de fora
  const grupos = new Map<string, Item[]>();
  for (const no of tree.nodes) {
    const pai = criador.get(no.id);
    const inicio = no.own.startedAt;
    if (no.role === "judge" || pai === undefined || inicio === null) continue;
    const chave = JSON.stringify([pai, no.papel, no.name]);
    const grupo = grupos.get(chave) ?? [];
    grupo.push({ no, ini: tempo(inicio) });
    grupos.set(chave, grupo);
  }

  const dono = new Map<number, number>(tree.nodes.map((n) => [n.id, n.id]));
  const cartoes = new Map<number, No[]>(); // id da primeira -> tentativas em ordem
  for (const grupo of grupos.values()) {
    if (grupo.length < 2) continue;
    const ordem = [...grupo].sort((a, b) => a.ini - b.ini);
    if (!seguidas(ordem)) continue;
    const primeiro = ordem[0].no.id;
    for (const { no } of ordem) dono.set(no.id, primeiro);
    cartoes.set(primeiro, ordem.map((x) => x.no));
  }

  // um cartão por trabalho, no lugar da primeira tentativa; as outras tentativas somem da lista
  const nodes: Trabalho[] = [];
  for (const no of tree.nodes) {
    const tentativas = cartoes.get(no.id);
    if (tentativas) nodes.push(cartao(tentativas));
    else if (dono.get(no.id) === no.id) nodes.push({ ...no, abre: no.id, tentativa: null, antes: [] });
  }

  // ligações passam pelo dono; a que sai do cartão para ele mesmo some; a repetida do mesmo tipo entra uma vez
  const vistas = new Set<string>();
  const edges = tree.edges.flatMap((e) => {
    const de = dono.get(e.from) ?? e.from;
    const para = dono.get(e.to) ?? e.to;
    const chave = `${de}>${para}:${e.kind}`;
    if (de === para || vistas.has(chave)) return [];
    vistas.add(chave);
    return [{ ...e, from: de, to: para }];
  });

  return { ...tree, nodes, edges, dono };
}
