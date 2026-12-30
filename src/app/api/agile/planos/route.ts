import { aceitaPlano, catalogoGuardado, codigoDe, listaPlanos, type ResultadoAceite } from "@/server/agile/planos";
import { objeto } from "@/server/agile/registro";
import { lePedido } from "@/server/painel-arquivo";

// POST: aceite explícito de uma proposta (grava o plano). GET: os planos já aceitos. A proposta e a recusa não passam por aqui.
export const dynamic = "force-dynamic";

/** Bytes do pedido; o mesmo teto da proposta. */
const TETO_PEDIDO = 64 * 1024;
const CHAVES: readonly string[] = ["spec", "proposta", "aceitar"];

/** Resposta de recusa `{ok: false, erro}` com o status HTTP, o código e o motivo dados. */
const erro = (status: number, codigo: string, motivo: string): Response => Response.json({ ok: false, erro: { codigo, motivo } }, { status });

/** `spec` com texto e `proposta` como objeto. `aceitar`, se vier, só pode ser `true`: o aceite é este pedido. Outra chave recusa. */
function pedidoDo(corpo: unknown): { spec: string; proposta: unknown } | null {
  if (!objeto(corpo) || !Object.keys(corpo).every((c) => CHAVES.includes(c))) return null;
  const { spec, proposta, aceitar } = corpo;
  if (typeof spec !== "string" || spec.trim() === "" || !objeto(proposta)) return null;
  if (aceitar !== undefined && aceitar !== true) return null;
  return { spec, proposta };
}

/** Aceita uma proposta e grava o plano: 201 se é novo, 200 se já existia; 400 ou 413 no pedido, 422 se a proposta não vale, 503 sem catálogo, 500 na gravação. */
export async function POST(request: Request): Promise<Response> {
  const lido = await lePedido(request, TETO_PEDIDO);
  if ("recusa" in lido) return lido.recusa;
  const pedido = pedidoDo(lido.corpo);
  if (pedido === null) {
    return erro(400, "pedido_invalido", "o aceite precisa de `spec` com texto e `proposta` como objeto; `aceitar`, se vier, só pode ser `true`");
  }
  // sem catálogo guardado, nada é conferido nem gravado
  const catalogo = catalogoGuardado();
  if (catalogo === null) return erro(503, "catalogo_indisponivel", "o catálogo do painel ainda não está guardado; nada foi gravado");
  let resultado: ResultadoAceite;
  try {
    resultado = await aceitaPlano(pedido, catalogo);
  } catch (e) {
    // só o código: a mensagem pode trazer caminho
    console.error("planos:", codigoDe(e));
    return erro(500, "gravacao_falhou", "não foi possível gravar o plano; nada ficou pela metade");
  }
  if (!resultado.ok) return Response.json({ ok: false, erro: resultado.erro }, { status: 422 });
  return Response.json({ ok: true, plano: resultado.plano }, { status: resultado.novo ? 201 : 200 });
}

/** Devolve os planos aceitos e os `ilegiveis`; 500 se a leitura falha. */
export function GET(): Response {
  try {
    const { planos, ilegiveis } = listaPlanos();
    return Response.json({ ok: true, planos, ilegiveis });
  } catch (e) {
    console.error("planos:", codigoDe(e));
    return erro(500, "leitura_falhou", "não foi possível ler os planos guardados");
  }
}
