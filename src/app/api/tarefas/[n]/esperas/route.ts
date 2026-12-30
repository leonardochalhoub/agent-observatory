import type { Db } from "@/server/db";
import { encerradas, gravacaoLigada, leEsperas } from "@/server/esperas-guardadas";
import { pedeEsperas } from "@/server/esperas-worker";
import { badRequest, reply } from "@/server/runtime";

/** A análise guardada da tarefa, sem fazer conta aqui; número que não é item do Orca, nada (404). */
function respostaDasEsperas(db: Db, numero: number) {
  const existe = db.raw
    .prepare("SELECT 1 FROM meta, json_each(meta.value, '$.items') AS i WHERE meta.key = 'orca' AND json_extract(i.value, '$.number') = ?")
    .get(numero);
  if (!existe) return undefined;
  if (!gravacaoLigada()) return { situacao: "desligada" };
  const fechadaEm = encerradas(db).get(numero);
  if (!fechadaEm) return { situacao: "aberta" };
  const analise = leEsperas().get(numero);
  if (analise?.fechadaEm === fechadaEm) return { situacao: "pronta", analise };
  pedeEsperas(numero);
  return { situacao: "sem-analise" };
}

/** Tarefa 414: por que a tarefa levou o tempo que levou; 404 para tarefa desconhecida, 400 para `n` que não são dígitos. */
export async function GET(_request: Request, { params }: { params: Promise<{ n: string }> }) {
  const n = (await params).n;
  if (!/^\d{1,15}$/.test(n)) return badRequest();
  return reply((db) => respostaDasEsperas(db, Number(n)));
}
