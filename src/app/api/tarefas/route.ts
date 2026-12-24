import { lerRecorte, tarefasComFactory } from "@/server/recorte";
import { badRequest, reply } from "@/server/runtime";
import { tarefasComTotais } from "@/server/tarefas";

/** F11: as tarefas do Orca, da mais nova para a mais antiga, cada uma com o total das suas execuções e a factory dela. `?factory=` leva só as dela (F26). */
export function GET(request: Request) {
  const alvo = lerRecorte({ factory: new URL(request.url).searchParams.get("factory") });
  if (alvo === null) return badRequest();
  return reply((db) => {
    const tarefas = tarefasComFactory(db, tarefasComTotais(db));
    return { tarefas: alvo?.tipo === "factory" ? tarefas.filter((t) => t.factory === alvo.id) : tarefas };
  }, request);
}
