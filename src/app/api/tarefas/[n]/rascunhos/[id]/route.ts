import { orcaDe } from "@/server/agile/conversas";
import { objeto } from "@/server/agile/registro";
import { avisaBot, type Aviso } from "@/server/comentarios";
import { ehDecisao, gravaDecisao, lePainel, lePedido, type Decisao, type Painel } from "@/server/painel-arquivo";
import { avisaGravacao, runtime } from "@/server/runtime";

const TETO_DO_CORPO = 1024;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Número da tarefa na rota: só dígitos, maior que zero. */
const numeroDaRota = (n: string): number | null => {
  const v = Number(n);
  return /^\d+$/.test(n) && Number.isSafeInteger(v) && v > 0 ? v : null;
};

/** `{"decisao": "publicar" | "nao-publicar"}` e nada mais. */
function decisaoValida(corpo: unknown): Decisao | null {
  if (!objeto(corpo) || !Object.keys(corpo).every((k) => k === "decisao")) return null;
  const { decisao } = corpo;
  return ehDecisao(decisao) ? decisao : null;
}

/** Só o código do erro: a mensagem cita caminho. Nada foi gravado nem avisado. */
function naoGravou(e: unknown): Response {
  console.error("não foi possível gravar o painel:", (e as NodeJS.ErrnoException).code ?? "erro");
  return Response.json({ erro: "não foi possível gravar" }, { status: 500 });
}

/**
 * A decisão do dono sobre um rascunho: `{versao, decisao, avisado, motivo}`. Grava a decisão uma vez; só `publicar` avisa o bot,
 * com a mensagem fixa. Ler, conferir e gravar acontecem sem `await` no meio, então não há corrida entre duas decisões.
 */
export async function POST(request: Request, { params }: { params: Promise<{ n: string; id: string }> }) {
  const lido = await lePedido(request, TETO_DO_CORPO);
  if ("recusa" in lido) return lido.recusa;
  const { n, id } = await params;
  const numero = numeroDaRota(n);
  const decisao = decisaoValida(lido.corpo);
  if (numero === null || !UUID.test(id) || decisao === null) return Response.json({ erro: "parâmetro inválido" }, { status: 400 });

  let painel: Painel;
  try {
    painel = lePainel();
  } catch (e) {
    return naoGravou(e);
  }
  if (!(painel.rascunhos ?? []).some((r) => r.id === id && r.tarefa === numero)) return Response.json({ erro: "rascunho não encontrado" }, { status: 404 });
  if ((painel.decisoes ?? []).some((d) => d.rascunho === id)) return Response.json({ erro: "rascunho já decidido" }, { status: 409 });

  let versao: number;
  try {
    versao = gravaDecisao(numero, id, decisao);
  } catch (e) {
    return naoGravou(e);
  }
  avisaGravacao();
  if (decisao === "nao-publicar") return Response.json({ versao, decisao, avisado: false, motivo: null });

  const { db, config } = runtime();
  const aviso: Aviso = await avisaBot({ estado: orcaDe(db), config, numero, texto: "", publicado: true });
  return Response.json({ versao, decisao, ...aviso });
}
