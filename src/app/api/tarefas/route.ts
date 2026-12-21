import { reply } from "@/server/runtime";
import { tarefasComTotais } from "@/server/tarefas";

/** F11: as tarefas do Orca, da mais nova para a mais antiga, cada uma com o total das suas execuções. */
export function GET() {
  return reply((db) => ({ tarefas: tarefasComTotais(db) }));
}
