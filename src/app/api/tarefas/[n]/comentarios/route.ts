import { orcaDe } from "@/server/agile/conversas";
import { objeto } from "@/server/agile/registro";
import { avisaBot, guardaComentario, type Aviso } from "@/server/comentarios";
import { lePedido } from "@/server/painel-arquivo";
import { avisaGravacao, runtime } from "@/server/runtime";

const TETO_DO_CORPO = 16_384;
const LETRAS_DO_TEXTO = 2000;

/** Número da tarefa na rota: só dígitos, maior que zero. */
const numeroDaRota = (n: string): number | null => {
  const v = Number(n);
  return /^\d+$/.test(n) && Number.isSafeInteger(v) && v > 0 ? v : null;
};

/** `{"texto", "avisar"}` e nada mais; o texto vem aparado, com 1 a 2.000 letras. */
function corpoValido(corpo: unknown): { texto: string; avisar: boolean } | null {
  if (!objeto(corpo) || !Object.keys(corpo).every((k) => k === "texto" || k === "avisar")) return null;
  const { texto, avisar } = corpo;
  if (typeof texto !== "string" || typeof avisar !== "boolean") return null;
  const aparado = texto.trim();
  if (aparado === "" || [...aparado].length > LETRAS_DO_TEXTO) return null;
  return { texto: aparado, avisar };
}

/**
 * `{versao, avisado, motivo}`. Guarda o comentário no painel (redigido) e avisa as telas só se gravou;
 * avisa o bot dono só se o dono pediu. Falha de gravação: 500 e nada enviado ao bot.
 */
export async function POST(request: Request, { params }: { params: Promise<{ n: string }> }) {
  const lido = await lePedido(request, TETO_DO_CORPO);
  if ("recusa" in lido) return lido.recusa;
  const { n } = await params;
  const numero = numeroDaRota(n);
  const pedido = corpoValido(lido.corpo);
  if (numero === null || !pedido) return Response.json({ erro: "parâmetro inválido" }, { status: 400 });

  const { db, config } = runtime();
  let guardado: { versao: number; texto: string };
  try {
    guardado = guardaComentario(numero, pedido.texto);
  } catch (e) {
    // só o código do erro: a mensagem cita caminho
    console.error("não foi possível gravar o painel:", (e as NodeJS.ErrnoException).code ?? "erro");
    return Response.json({ erro: "não foi possível gravar" }, { status: 500 });
  }
  avisaGravacao();
  const aviso: Aviso = pedido.avisar ? await avisaBot({ estado: orcaDe(db), config, numero, texto: guardado.texto }) : { avisado: false, motivo: "nao-pedido" };
  return Response.json({ versao: guardado.versao, ...aviso });
}
