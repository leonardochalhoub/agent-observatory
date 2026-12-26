// A sigla no nome da tarefa: a conta única, para a árvore do Agile e para `GET /api/siglas`.
import type { Db } from "./db";
import { donasDe, factoryDaTarefa, SEM_FACTORY } from "./factories";
import { lerRegistro, siglaPadrao, type RegistroLido } from "./agile/registro";

/** A do registro; sem ela, as três primeiras letras do id. Quem não tem factory não tem sigla. */
export function siglaDe(id: string, registro: RegistroLido): string {
  return id === SEM_FACTORY ? "" : (registro.factories.get(id)?.sigla ?? siglaPadrao(id));
}

/** `LAU-202`; sem factory, só o número. */
export function chaveDaTarefa(factory: string, numero: number, registro: RegistroLido): string {
  const sigla = siglaDe(factory, registro);
  return sigla ? `${sigla}-${numero}` : String(numero);
}

/** Uma chave por tarefa do Orca. */
export function siglas(db: Db): { chaves: Record<string, string> } {
  const { peloProjeto, tarefas } = donasDe(db);
  const registro = lerRegistro();
  return { chaves: Object.fromEntries(tarefas.map((t) => [String(t.numero), chaveDaTarefa(factoryDaTarefa(t, peloProjeto), t.numero, registro)])) };
}
