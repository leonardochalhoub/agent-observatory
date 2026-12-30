import { comoErroExecucao, duracaoDesde, executarProposta, proporDecomposicao, type CatalogoAgile, type ExecucaoProposta, type ItemCatalogo, type ResultadoProposta } from "@/server/agile/proposta";
import { objeto } from "@/server/agile/registro";
import { BASE } from "@/server/prontas";
import { lePedido } from "@/server/painel-arquivo";
import { runtime } from "@/server/runtime";

// Só POST: a proposta de decomposição. Não grava nada; a proposta volta na resposta e fica só aí.
export const dynamic = "force-dynamic";

/** Bytes do pedido; acima disso recusa com 413 sem ler o resto. Uma spec cabe folgada. */
const TETO_PEDIDO = 64 * 1024;
/** Endereço da resposta de `/api/agile` guardada pelo painel (a mesma chave do cache). */
const ENDERECO_AGILE = `${BASE}/api/agile`;

/** Só `{ spec }`, com texto. Outra chave ou spec vazia recusa antes de qualquer execução. */
function specDo(corpo: unknown): string | null {
  if (!objeto(corpo) || !Object.keys(corpo).every((c) => c === "spec")) return null;
  const { spec } = corpo;
  return typeof spec === "string" && spec.trim() !== "" ? spec : null;
}

/** Um épico da resposta de `/api/agile`: id, título e objetivo (o resumo). `null` se a forma não bate. */
function itemDoEpico(v: unknown): ItemCatalogo | null {
  if (!objeto(v) || typeof v.chave !== "string" || typeof v.nome !== "string" || typeof v.objetivo !== "string") return null;
  return { id: v.chave, titulo: v.nome, resumo: v.objetivo };
}

/** Uma história da resposta de `/api/agile`. A árvore não guarda resumo de história: vai vazio, sem inventar. */
function itemDaHistoria(v: unknown): ItemCatalogo | null {
  if (!objeto(v) || typeof v.chave !== "string" || typeof v.titulo !== "string") return null;
  return { id: v.chave, titulo: v.titulo, resumo: "" };
}

/** Todos os itens da lista passam pelo leitor, ou nenhum: catálogo pela metade não sai. */
function lista(itens: unknown[], leitor: (v: unknown) => ItemCatalogo | null): ItemCatalogo[] | null {
  const saida: ItemCatalogo[] = [];
  for (const v of itens) {
    const item = leitor(v);
    if (item === null) return null;
    saida.push(item);
  }
  return saida;
}

/** Projeta o corpo guardado de `/api/agile` para o catálogo; `null` se não for JSON da forma esperada. */
function catalogoDoCorpo(corpo: string): CatalogoAgile | null {
  let agile: unknown;
  try {
    agile = JSON.parse(corpo);
  } catch {
    return null;
  }
  if (!objeto(agile)) return null;
  const { epicos, historias } = agile;
  if (!Array.isArray(epicos) || !Array.isArray(historias)) return null;
  const e = lista(epicos, itemDoEpico);
  const h = lista(historias, itemDaHistoria);
  return e !== null && h !== null ? { epicos: e, historias: h } : null;
}

/**
 * O catálogo sai só da resposta já guardada de `/api/agile`: não calcula a árvore e não espera conta nova.
 * Sem resposta guardada, com erro ou fora da forma, `null`. Nunca vem do cliente.
 */
function catalogoGuardado(): CatalogoAgile | null {
  const guardada = runtime().naHora?.guardadas().find((g) => g.url === ENDERECO_AGILE);
  if (guardada === undefined || guardada.status !== 200) return null;
  return catalogoDoCorpo(guardada.corpo);
}

/** Só o código, a mensagem fixa e a duração: a saída da execução não sai daqui. */
function falhaDaExecucao(e: unknown, inicio: number): Response {
  const erro = comoErroExecucao(e, inicio);
  const corpo = {
    ok: false,
    erro: { codigo: erro.codigo, motivo: erro.message },
    duracaoMs: erro.duracaoMs,
    ...(erro.custoUsd !== undefined ? { custoUsd: erro.custoUsd } : {}),
  };
  if (erro.codigo === "ocupado") return Response.json(corpo, { status: 409 });
  console.error("proposta:", erro.codigo);
  return Response.json(corpo, { status: 502 });
}

/** Pede ao modelo a decomposição de `spec` e devolve a proposta validada, sem gravar. Sem catálogo (503) o modelo não é chamado; 409 ocupado, 422 proposta inválida, 502 falha da execução. */
export async function POST(request: Request): Promise<Response> {
  const inicio = performance.now();
  const lido = await lePedido(request, TETO_PEDIDO);
  if ("recusa" in lido) return lido.recusa;
  const spec = specDo(lido.corpo);
  if (spec === null) {
    const erro = { codigo: "pedido_invalido", motivo: "o pedido precisa ter só `spec`, com texto" };
    return Response.json({ ok: false, erro, duracaoMs: duracaoDesde(inicio) }, { status: 400 });
  }
  // sem catálogo guardado, o modelo nem é chamado
  const catalogo = catalogoGuardado();
  if (catalogo === null) {
    const erro = { codigo: "catalogo_indisponivel", motivo: "o catálogo do painel ainda não está guardado; nada foi enviado ao modelo" };
    return Response.json({ ok: false, erro, duracaoMs: duracaoDesde(inicio) }, { status: 503 });
  }
  let execucao: ExecucaoProposta;
  try {
    execucao = await executarProposta({ spec, catalogo }, request.signal);
  } catch (e) {
    return falhaDaExecucao(e, inicio);
  }
  // a resposta do modelo passa pelo validador antes de sair
  const { resposta, ...medidas } = execucao;
  const resultado: ResultadoProposta = await proporDecomposicao({ spec, catalogo }, async () => resposta);
  if (!resultado.ok) return Response.json({ ok: false, erro: resultado.erro, ...medidas }, { status: 422 });
  return Response.json({ ok: true, proposta: resultado.proposta, ...medidas });
}
