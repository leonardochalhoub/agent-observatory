import { arvore, type Agile } from "@/server/agile/arvore";
import { lerRegistro, objeto } from "@/server/agile/registro";
import { estadoDasSprints, fechaSprint, iniciaSprint, pertencer, type Motivo } from "@/server/agile/sprints";
import { lePedido } from "@/server/painel-arquivo";
import { BASE } from "@/server/prontas";
import { avisaGravacao, now, runtime } from "@/server/runtime";

// Só GET e POST: o Next não aceita outra exportação nesta rota.

const RECUSA: Record<Motivo, { status: number; erro: string }> = {
  "ja-aberta": { status: 409, erro: "já há uma sprint aberta nesta factory" },
  "sem-aberta": { status: 409, erro: "não há sprint aberta nesta factory" },
  "destino-invalido": { status: 400, erro: "destino inválido" },
  "factory-desconhecida": { status: 404, erro: "factory desconhecida" },
  "historia-desconhecida": { status: 404, erro: "história fora das vivas desta factory" },
};

/** Resposta de recusa da sprint, com o status e o texto do motivo. */
const recusaDe = (motivo: Motivo): Response => Response.json({ erro: RECUSA[motivo].erro, motivo }, { status: RECUSA[motivo].status });
/** Resposta 400 de parâmetro inválido. */
const invalido = (): Response => Response.json({ erro: "parâmetro inválido" }, { status: 400 });
const AGILE = `${BASE}/api/agile`;

/** A árvore da resposta guardada de `/api/agile`, de qualquer idade; `null` se não há, ou se a conta falha. */
async function arvoreGuardada(): Promise<Agile | null> {
  try {
    const p = await runtime().naHora?.pede(AGILE);
    if (p !== undefined && p.status === 200) return JSON.parse(p.corpo) as Agile;
  } catch {
    // sem o erro: pode citar caminho ou conteúdo
  }
  return null;
}

/**
 * Entrar e sair: as vivas da factory da resposta guardada. Se ela não tem a história, ou não há guardada, a árvore sai aqui, uma vez.
 */
async function vivasDe(factory: string, historia: number): Promise<number[]> {
  /** Números das histórias com coluna (não canceladas) da factory nessa árvore. */
  const vivas = (agile: Agile): number[] => agile.historias.filter((h) => h.factory === factory && h.coluna !== null).map((h) => h.numero);
  const guardada = await arvoreGuardada();
  if (guardada !== null && vivas(guardada).includes(historia)) return vivas(guardada);
  return vivas(arvore(runtime().db));
}

/**
 * Fechar grava pontos e situação: a conta nova (`atualiza`), que começa depois do pedido e sem o limite de ESPERA_MS.
 * Se ela falha ou não dá 200, a árvore sai aqui, uma vez.
 */
async function arvoreNova(): Promise<Agile> {
  try {
    const p = await runtime().prontas?.atualiza(AGILE);
    if (p !== undefined && p.status === 200) return JSON.parse(p.corpo) as Agile;
  } catch {
    // sem o erro: pode citar caminho ou conteúdo
  }
  return arvore(runtime().db);
}

/** Erro de leitura ou de gravação: a resposta diz só o código, sem caminho nem conteúdo. */
function falha(e: unknown): Response {
  console.error("registro das sprints:", (e as NodeJS.ErrnoException).code ?? "erro");
  return Response.json({ erro: "não foi possível ler ou gravar o registro das sprints" }, { status: 500 });
}

/** `?factory=`; sem ele, a primeira factory do registro. 404 para factory que o registro não tem. */
export function GET(request: Request): Response {
  try {
    const factories = lerRegistro().factories;
    const pedida = new URL(request.url).searchParams.get("factory") ?? [...factories.keys()][0];
    if (pedida === undefined || !factories.has(pedida)) return recusaDe("factory-desconhecida");
    return Response.json(estadoDasSprints(pedida, now()));
  } catch (e) {
    return falha(e);
  }
}

/** Decisões de destino: vazio ou um objeto de texto para texto. Outra forma não vale. */
function decisoesDe(v: unknown): Record<string, string> | null {
  if (v === undefined) return {};
  if (!objeto(v)) return null;
  const decisoes: Record<string, string> = {};
  for (const [numero, destino] of Object.entries(v)) {
    if (typeof destino !== "string") return null;
    decisoes[numero] = destino;
  }
  return decisoes;
}

/** `{acao: "iniciar" | "fechar" | "entrar" | "sair", factory, destinos?, historia?}`. Origem e tipo JSON são conferidos antes do corpo. */
export async function POST(request: Request): Promise<Response> {
  const lido = await lePedido(request);
  if ("recusa" in lido) return lido.recusa;
  const { corpo } = lido;
  if (!objeto(corpo)) return invalido();
  const { acao, factory, destinos } = corpo;
  if (typeof factory !== "string" || factory === "") return invalido();
  try {
    if (acao === "iniciar") {
      const r = iniciaSprint(factory, now());
      return r.ok ? Response.json(r.valor) : recusaDe(r.motivo);
    }
    if (acao === "entrar" || acao === "sair") {
      const historia = corpo.historia;
      if (typeof historia !== "number" || !Number.isSafeInteger(historia)) return invalido();
      // só o que está nas vivas da factory: a coluna nula (cancelada) fica de fora
      const vivas = await vivasDe(factory, historia);
      const r = pertencer(factory, historia, acao === "entrar" ? "entrar" : "sair", now(), vivas);
      if (!r.ok) return recusaDe(r.motivo);
      if (r.valor.mudou) avisaGravacao();
      return Response.json(r.valor);
    }
    if (acao !== "fechar") return invalido();
    const decisoes = decisoesDe(destinos);
    if (decisoes === null) return invalido();
    // só as da sprint (membros), vivas e da factory; as de coluna nula (canceladas) ficam de fora
    const dosMembros = new Set(estadoDasSprints(factory, now()).membros.map((m) => m.numero));
    const historias = (await arvoreNova())
      .historias.filter((h) => h.factory === factory && h.coluna !== null && dosMembros.has(h.numero))
      .map((h) => ({ numero: h.numero, titulo: h.titulo, pontos: h.pontos?.valor ?? null, coluna: h.coluna }));
    const r = fechaSprint(factory, now(), decisoes, historias);
    if (!r.ok) return recusaDe(r.motivo);
    avisaGravacao();
    return Response.json(r.valor);
  } catch (e) {
    return falha(e);
  }
}
