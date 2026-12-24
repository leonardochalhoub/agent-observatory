import { historia } from "@/server/agile/conversas";
import { lerRegistro } from "@/server/agile/registro";
import { atendeGravacao, chaveOuNula, gravaEpicoDaTarefa, gravaPontos, lePainel, numeroDeTarefa, pontosOuNulo } from "@/server/painel-arquivo";
import { avisaGravacao, badRequest, reply } from "@/server/runtime";

const DIGITOS = /^\d{1,15}$/;

/** A tarefa com a conversa inteira; 404 para número que o Orca nunca mostrou, 400 para `n` que não são dígitos. */
export async function GET(_: Request, { params }: { params: Promise<{ n: string }> }) {
  const n = (await params).n;
  if (!DIGITOS.test(n)) return badRequest();
  const numero = Number(n);
  return reply((db) => historia(db, numero) ?? undefined);
}

const epicoExiste = (chave: string): boolean => lerRegistro().epicos.has(chave) || lePainel().epicos.has(chave);

/** `{pontos, antes, depois}` ou `{epico, antes, depois}`: exatamente três chaves; nulo volta ao da Factory. */
export async function POST(request: Request, { params }: { params: Promise<{ n: string }> }) {
  const n = (await params).n;
  return atendeGravacao(
    request,
    (corpo) => {
      const numero = DIGITOS.test(n) ? Number(n) : null;
      const { antes, depois } = corpo;
      if (!numeroDeTarefa(numero) || Object.keys(corpo).length !== 3) return null;
      if ("pontos" in corpo) {
        const { pontos } = corpo;
        if (!pontosOuNulo(pontos) || !pontosOuNulo(antes) || !pontosOuNulo(depois)) return null;
        return () => gravaPontos(numero, pontos, antes, depois);
      }
      const { epico } = corpo;
      if (!chaveOuNula(epico) || !chaveOuNula(antes) || !chaveOuNula(depois) || (epico !== null && !epicoExiste(epico))) return null;
      return () => gravaEpicoDaTarefa(numero, epico, antes, depois);
    },
    avisaGravacao,
  );
}
