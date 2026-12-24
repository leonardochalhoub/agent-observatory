import { atendeGravacao, gravaOrdem, listaDeTarefas } from "@/server/painel-arquivo";
import { avisaGravacao } from "@/server/runtime";

const MAXIMO = 2000;

/** `{"topo": [...]}` ou `{"automatica": [...]}`: uma chave só, de 1 a 2.000 tarefas sem repetir. */
export function POST(request: Request) {
  return atendeGravacao(
    request,
    (corpo) => {
      const [chave, ...outras] = Object.keys(corpo);
      if (outras.length || (chave !== "topo" && chave !== "automatica")) return null;
      const lista = corpo[chave];
      if (!listaDeTarefas(lista) || lista.length < 1 || lista.length > MAXIMO) return null;
      return () => gravaOrdem(chave === "topo" ? { topo: lista } : { automatica: lista });
    },
    avisaGravacao,
  );
}
