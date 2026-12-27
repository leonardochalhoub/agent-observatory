import { atendeGravacao, ehColunaDaOrdem, gravaOrdem, listaDeTarefas } from "@/server/painel-arquivo";
import { avisaGravacao } from "@/server/runtime";

const MAXIMO = 2000;

/**
 * `{"topo": [...]}` ou `{"automatica": [...]}`, com `coluna` opcional (a coluna em que a pessoa agiu, sem ela o pedido é o antigo):
 * uma chave de ordem só, de 1 a 2.000 tarefas sem repetir.
 */
export function POST(request: Request) {
  return atendeGravacao(
    request,
    (corpo) => {
      const { coluna, ...resto } = corpo;
      const [chave, ...outras] = Object.keys(resto);
      if (outras.length || (chave !== "topo" && chave !== "automatica")) return null;
      if (coluna !== undefined && coluna !== null && !ehColunaDaOrdem(coluna)) return null;
      const lista = resto[chave];
      if (!listaDeTarefas(lista) || lista.length < 1 || lista.length > MAXIMO) return null;
      const onde = ehColunaDaOrdem(coluna) ? coluna : null;
      return () => gravaOrdem(chave === "topo" ? { topo: lista, coluna: onde } : { automatica: lista, coluna: onde });
    },
    avisaGravacao,
  );
}
