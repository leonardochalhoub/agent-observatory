import { arvore } from "@/server/agile/arvore";
import { lerRegistro, objeto } from "@/server/agile/registro";
import { acaoDoRitual, estadoDosRituais, type Acao, type MotivoRitual } from "@/server/agile/rituais";
import { lePedido } from "@/server/painel-arquivo";
import { avisaGravacao, now, runtime } from "@/server/runtime";

// Só GET e POST: o Next não aceita outra exportação nesta rota.

const RECUSA: Record<MotivoRitual, { status: number; erro: string }> = {
  "factory-desconhecida": { status: 404, erro: "factory desconhecida" },
  "chave-desconhecida": { status: 400, erro: "chave desconhecida" },
  "campo-invalido": { status: 400, erro: "campo inválido" },
  "dia-invalido": { status: 400, erro: "dia fora da sprint ou que não é útil" },
  "horario-invalido": { status: 400, erro: "horário fora da grade" },
  "sem-sugestao": { status: 409, erro: "não há sugestão nesta sprint" },
  "ja-aceita": { status: 409, erro: "a sugestão já foi aceita" },
  "fora-da-agenda": { status: 409, erro: "o ritual não está na agenda" },
  "nada-a-desfazer": { status: 409, erro: "não há o que desfazer" },
};

const recusaDe = (motivo: MotivoRitual): Response => Response.json({ erro: RECUSA[motivo].erro, motivo }, { status: RECUSA[motivo].status });
const invalido = (): Response => Response.json({ erro: "parâmetro inválido" }, { status: 400 });
const ehAcao = (v: unknown): v is Acao => v === "aceitar" || v === "editar" || v === "cancelar" || v === "apagar" || v === "desfazer";

/** Erro de leitura ou de gravação: a resposta diz só o código, sem caminho nem conteúdo. */
function falha(e: unknown): Response {
  console.error("rituais da sprint:", (e as NodeJS.ErrnoException).code ?? "erro");
  return Response.json({ erro: "não foi possível ler ou gravar os rituais" }, { status: 500 });
}

/** Histórias abertas da factory sem pontos: não concluídas, não canceladas e sem medida. */
function semPontosDa(factory: string): number {
  return arvore(runtime().db).historias.filter((h) => h.factory === factory && h.coluna !== null && h.coluna !== "concluida" && h.pontos === null).length;
}

/** `?factory=`; sem ele, a primeira factory do registro. 404 para factory que o registro não tem. */
export function GET(request: Request): Response {
  try {
    const factories = lerRegistro().factories;
    const pedida = new URL(request.url).searchParams.get("factory") ?? [...factories.keys()][0];
    if (pedida === undefined || !factories.has(pedida)) return recusaDe("factory-desconhecida");
    return Response.json(estadoDosRituais(pedida, now(), semPontosDa(pedida)));
  } catch (e) {
    return falha(e);
  }
}

/** `{acao, factory, chave, campos?}`; `campos` só em `editar`. Origem e tipo JSON são conferidos antes do corpo. */
export async function POST(request: Request): Promise<Response> {
  const lido = await lePedido(request);
  if ("recusa" in lido) return lido.recusa;
  const { corpo } = lido;
  if (!objeto(corpo)) return invalido();
  const { acao, factory, chave, campos } = corpo;
  if (!ehAcao(acao) || typeof factory !== "string" || factory === "") return invalido();
  if (typeof chave !== "string") return recusaDe("chave-desconhecida");
  try {
    const semPontos = semPontosDa(factory);
    const r = acaoDoRitual(factory, acao, chave, now(), semPontos, campos);
    if (!r.ok) return recusaDe(r.motivo);
    avisaGravacao();
    return Response.json(estadoDosRituais(factory, now(), semPontos));
  } catch (e) {
    return falha(e);
  }
}
