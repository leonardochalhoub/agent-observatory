// F71 tentativas juntas: junta as tentativas do mesmo trabalho num cartão só. Função pura: sem I/O, sem relógio, sem DOM.
// A tela (Graph.tsx, Detail.tsx) e caixa.ts não mudam nesta folha; quem liga esta regra é a folha 2.
import type { Arv, No } from "../components/Graph";
import { estadoDaCaixa } from "./caixa";

/** n = 1 é a tentativa mais antiga. */
export type Tentativa = { n: number; no: No };
/** Um cartão por trabalho: `abre` é o id da última (é ela que o clique abre); `tentativa` é null com uma só. */
/** `continuou` só existe quando a última foi substituída por outra (não é erro). */
/** `pilha` e `ordem` só existem no cartão desaninhado: o id do cartão aberto e a vez dele (1 = a mais antiga). */
export type Trabalho = No & { abre: number; tentativa: number | null; antes: Tentativa[]; continuou?: true; pilha?: number; ordem?: number };
/** `dono` leva o id de cada tentativa ao id do cartão (todo nó aparece, mesmo sem junção). */
export type Juntada = Omit<Arv, "nodes"> & { nodes: Trabalho[]; dono: Map<number, number> };

type Conta = No["own"];
type Tokens = Conta["tokens"];
type Item = { no: No; ini: number };

/** Passo [x, y] das abas atrás do cartão: até 5 anteriores em diagonal; de 6 em diante, retas para baixo. */
export const passoDaAba = (n: number): [number, number] => (n > 5 ? [0, 4] : [3, 5]);

/** O box-shadow de uma aba por anterior. */
export function pilha(n: number): string {
  const [x, y] = passoDaAba(n);
  return Array.from({ length: n }, (_, i) => {
    const d = `${(i + 1) * x}px ${(i + 1) * y}px 0`;
    return `${d} -1px var(--color-subtle), ${d} 0 var(--tent-folha)`;
  }).join(", ");
}

/** Texto ISO em ms de época; texto inválido dá `NaN`. */
const tempo = (iso: string): number => Date.parse(iso);
/** Soma da lista; vazia dá 0. */
const soma = (xs: number[]): number => xs.reduce((a, b) => a + b, 0);
// null só quando nenhuma tem valor: sem preço nenhum o custo é null, nunca 0
/** Soma ignorando os nulos; `null` só quando nenhum item tem valor. */
const somaOuNull = (xs: (number | null)[]): number | null => {
  const ok = xs.filter((x): x is number => x !== null);
  return ok.length ? soma(ok) : null;
};

/** Soma os tokens campo a campo; um campo só é `null` se falta em todas as tentativas. */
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
/** Junta contas em ordem de início: começo da primeira, fim da última (`null` se ainda roda) e o resto somado. Custo em nano dólar, duração em ms; conta sem preço soma ao menos 1 em `missing`. */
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
/** `true` se nenhuma tentativa anterior concluiu e cada uma acabou antes de a próxima começar; anterior sem fim dá `false`. */
function seguidas(ordem: Item[]): boolean {
  if (ordem.slice(0, -1).some((x) => estadoDaCaixa(x.no).codigo === "concluido")) return false;
  return ordem.every((x, i) => {
    const proxima = ordem[i + 1];
    if (!proxima) return true;
    return x.no.own.endedAt !== null && proxima.ini >= tempo(x.no.own.endedAt);
  });
}

// a folha do laço: o taskId sem o número do processo e sem o ciclo (-c2, -d, -e); fora do laço é null, e vale o nome
/** Nome da folha do laço, sem os sufixos de processo e de ciclo; `null` fora do laço ou sem `taskId`. */
const folhaDe = (no: No): string | null =>
  no.kind === "main" && (no.cwd ?? "").includes("cvg-wt-") && no.taskId
    ? no.taskId.replace(/-\d+$/, "").replace(/(-(c\d+|[d-h]))+$/, "")
    : null;

// na folha, corta depois de cada tentativa concluída: o que vem depois é outro trabalho
/** Corta a lista depois de cada tentativa concluída, mantendo a ordem. */
function pedacosDaFolha(ordem: Item[]): Item[][] {
  const out: Item[][] = [];
  let atual: Item[] = [];
  for (const x of ordem) {
    atual.push(x);
    if (estadoDaCaixa(x.no).codigo === "concluido") {
      out.push(atual);
      atual = [];
    }
  }
  if (atual.length) out.push(atual);
  return out;
}

const SUBSTITUIDA = "a tentativa foi substituída por outra";

// a última foi substituída por outra: o cartão continua em outro supervisor, e não é erro
/** Se a tentativa foi substituída por outra, devolve o cartão como continuado, sem resultado; senão, o mesmo cartão. */
function situa(t: Trabalho): Trabalho {
  if (t.estado.motivo !== SUBSTITUIDA) return t;
  return { ...t, estado: { codigo: "sem-resultado", texto: "Continuou em outro SUPERVISOR", motivo: null, prova: t.estado.prova }, continuou: true };
}

// identidade (id, externalId) da primeira; o resto da última; as contas somam todas
/** Um cartão para várias tentativas em ordem: identidade e início da primeira, o resto da última, contas somadas e as anteriores da mais nova para a mais antiga. */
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

/** `abertos`: ids de cartão (o da primeira tentativa) que saem desaninhados, um nó por tentativa. */
export function juntaTentativas(tree: Arv, abertos?: ReadonlySet<number>): Juntada {
  // criador de cada nó: a primeira aresta spawn que chega a ele
  const criador = new Map<number, number>();
  for (const e of tree.edges) if (e.kind === "spawn" && !criador.has(e.to)) criador.set(e.to, e.from);

  // mesmo criador, papel e folha (ou nome, fora do laço); juiz, sem criador e sem início ficam de fora
  const grupos = new Map<string, Item[]>();
  for (const no of tree.nodes) {
    const pai = criador.get(no.id);
    const inicio = no.own.startedAt;
    if (no.role === "judge" || pai === undefined || inicio === null) continue;
    const folha = folhaDe(no);
    const chave = JSON.stringify([pai, no.papel, folha, folha === null ? no.name : null]);
    const grupo = grupos.get(chave) ?? [];
    grupo.push({ no, ini: tempo(inicio) });
    grupos.set(chave, grupo);
  }

  const dono = new Map<number, number>(tree.nodes.map((n) => [n.id, n.id]));
  const cartoes = new Map<number, No[]>(); // id da primeira -> tentativas em ordem
  for (const grupo of grupos.values()) {
    if (grupo.length < 2) continue;
    const ordem = [...grupo].sort((a, b) => a.ini - b.ini);
    // fora do laço, junta só em sequência; no laço, cada pedaço (até um concluído) junta
    const pedacos = folhaDe(ordem[0].no) === null ? (seguidas(ordem) ? [ordem] : []) : pedacosDaFolha(ordem);
    for (const pedaco of pedacos) {
      if (pedaco.length < 2) continue;
      const primeiro = pedaco[0].no.id;
      // aberto, cada tentativa é dona de si mesma: as ligações originais ficam
      if (!abertos?.has(primeiro)) for (const { no } of pedaco) dono.set(no.id, primeiro);
      cartoes.set(primeiro, pedaco.map((x) => x.no));
    }
  }

  // um cartão por trabalho, no lugar da primeira tentativa; as outras tentativas somem da lista
  const nodes: Trabalho[] = [];
  // as desaninhadas entram todas juntas, em ordem de início, no lugar do cartão
  const soltas = new Set([...cartoes].flatMap(([id, t]) => (abertos?.has(id) ? t.map((no) => no.id) : [])));
  for (const no of tree.nodes) {
    const tentativas = cartoes.get(no.id);
    if (tentativas && abertos?.has(no.id)) {
      tentativas.forEach((t, i) => {
        const solta: Trabalho = { ...t, abre: t.id, tentativa: null, antes: [], pilha: no.id, ordem: i + 1 };
        // só a última pode ter "continuado em outro SUPERVISOR"
        nodes.push(i === tentativas.length - 1 ? situa(solta) : solta);
      });
    } else if (soltas.has(no.id)) continue;
    else if (tentativas) nodes.push(situa(cartao(tentativas)));
    else if (dono.get(no.id) === no.id) nodes.push(situa({ ...no, abre: no.id, tentativa: null, antes: [] }));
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
