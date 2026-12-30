import { valorValido, type Escala } from "@/lib/escala-pontos";
import { historia } from "@/server/agile/conversas";
import { lerRegistro } from "@/server/agile/registro";
import { atendeGravacao, chaveOuNula, gravaEpicoDaTarefa, gravaPontos, lePainel, numeroDeTarefa } from "@/server/painel-arquivo";
import { avisaGravacao, badRequest, reply } from "@/server/runtime";

const DIGITOS = /^\d{1,15}$/;

/** A tarefa com a conversa inteira; 404 para número que o Orca nunca mostrou, 400 para `n` que não são dígitos. */
export async function GET(_: Request, { params }: { params: Promise<{ n: string }> }) {
  const n = (await params).n;
  if (!DIGITOS.test(n)) return badRequest();
  const numero = Number(n);
  return reply((db) => historia(db, numero) ?? undefined);
}

/** Diz se a chave de épico existe no registro da Factory ou no arquivo do painel. */
const epicoExiste = (chave: string): boolean => lerRegistro().epicos.has(chave) || lePainel().epicos.has(chave);
/** Exatamente estas chaves, nem a mais nem a menos. */
const mesmasChaves = (corpo: Record<string, unknown>, chaves: string[]): boolean => Object.keys(corpo).length === chaves.length && chaves.every((c) => c in corpo);
/** Nulo, ou um valor que existe na escala dada. */
const naEscala = (v: unknown, escala: unknown): v is number | null => v === null || valorValido(v, escala);

/** `{pontos, escala, antes, depois}` ou `{epico, antes, depois}`: exatamente essas chaves; nulo volta ao da Factory (pontos nulos tiram o valor do dono). */
export async function POST(request: Request, { params }: { params: Promise<{ n: string }> }) {
  const n = (await params).n;
  return atendeGravacao(
    request,
    (corpo) => {
      const numero = DIGITOS.test(n) ? Number(n) : null;
      if (!numeroDeTarefa(numero)) return null;
      if ("pontos" in corpo) {
        if (!mesmasChaves(corpo, ["pontos", "escala", "antes", "depois"])) return null;
        const { pontos, escala, antes, depois } = corpo;
        // cancelar não leva escala; gravar leva uma escala que tenha o valor
        if (pontos === null) {
          if (escala !== null) return null;
        } else if (!valorValido(pontos, escala)) return null;
        // o antes vale na escala que o painel guarda para a tarefa; sem valor guardado, na do pedido ("fib" ao cancelar)
        const guardada: unknown = lePainel().pontos.get(numero)?.escala ?? escala ?? "fib";
        if (!naEscala(antes, guardada) || !naEscala(depois, escala ?? "fib")) return null;
        const escalaDoPedido = escala as Escala | null;
        return () => gravaPontos(numero, pontos as number | null, escalaDoPedido, antes, depois);
      }
      if (!mesmasChaves(corpo, ["epico", "antes", "depois"])) return null;
      const { epico, antes, depois } = corpo;
      if (!chaveOuNula(epico) || !chaveOuNula(antes) || !chaveOuNula(depois) || (epico !== null && !epicoExiste(epico))) return null;
      return () => gravaEpicoDaTarefa(numero, epico, antes, depois);
    },
    avisaGravacao,
  );
}
