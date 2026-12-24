import { lerRegistro } from "@/server/agile/registro";
import { lerDeclaracao, SEM_FACTORY } from "@/server/factories";
import { atendeGravacao, chaveOuNula, corDeEpico, gravaEpico, lePainel, nomeDeEpico, numeroDeTarefa, objetivoDeEpico } from "@/server/painel-arquivo";
import { avisaGravacao } from "@/server/runtime";

/** Nomes iguais sem contar acento nem maiúscula. */
const igual = (nome: string): string => nome.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** `{factory, nome, objetivo, cor}`, mais `tarefa` e `antes` (os dois juntos) quando o épico nasce numa tarefa. */
export function POST(request: Request) {
  return atendeGravacao(
    request,
    (corpo) => {
      const { factory, nome, objetivo, cor, tarefa, antes, ...outras } = corpo;
      if (Object.keys(outras).length || typeof factory !== "string" || !nomeDeEpico(nome) || !objetivoDeEpico(objetivo) || !corDeEpico(cor)) return null;
      let naTarefa: { tarefa: number; antes: string | null } | null = null;
      if (tarefa !== undefined || antes !== undefined) {
        if (!numeroDeTarefa(tarefa) || !chaveOuNula(antes)) return null;
        naTarefa = { tarefa, antes };
      }
      if (factory !== SEM_FACTORY && !lerDeclaracao().declaradas.some((d) => d.id === factory)) return null;
      const epicos = new Map([...lerRegistro().epicos, ...lePainel().epicos]);
      if ([...epicos.values()].some((e) => e.factory === factory && igual(e.nome) === igual(nome))) return null;
      return () => gravaEpico({ factory, nome, objetivo, cor }, naTarefa);
    },
    avisaGravacao,
  );
}
