// Seleção da coorte de Desempenho: as tarefas que `desempenho()` e `comparacaoTempo()` comparam.
// Folha: não importa factories, recorte, metrics, tarefas nem desempenho (só o tipo de relogio, que some na compilação).
// Quem chama lê o banco e passa tarefas, relógio e a factory de cada tarefa; a regra da coorte fica só aqui.
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { periodRange } from "../lib/period";
import { obj } from "./adapters/types";
import type { Relogio } from "./relogio";

/** Uma linha do arquivo de fatos; os demais campos dependem de `fato` e são conferidos no uso. */
export interface Fato {
  fato: string;
  projeto: string;
  tarefa: number;
  hora: string;
  [campo: string]: unknown;
}

/** Os tipos de fato que a aba Desempenho usa. Outro tipo é de outro módulo da Factory: a linha é pulada, não é ilegível. */
const FATOS_DA_ABA = ["estimativa", "revisao", "assume", "causa", "licao", "sem-licao"] as const;

/** A pasta do registro de desempenho: `FABRICA_DESEMPENHO_DIR` ou a padrão da Factory. */
export const pastaDoRegistro = () => process.env.FABRICA_DESEMPENHO_DIR ?? join(homedir(), ".local/share/factory");

/** O valor se é um número finito; senão `null`. */
export const numero = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);

/** Lê os fatos de `desempenho.jsonl`, contando as linhas ilegíveis; sem arquivo, avisa em `semArquivo`. */
export function lerFatos(): { fatos: Fato[]; semArquivo: boolean; ilegiveis: number } {
  let texto: string;
  try {
    texto = readFileSync(join(pastaDoRegistro(), "desempenho.jsonl"), "utf8");
  } catch {
    return { fatos: [], semArquivo: true, ilegiveis: 0 }; // a resposta avisa; o erro citaria o caminho
  }
  const fatos: Fato[] = [];
  let ilegiveis = 0;
  for (const bruta of texto.split("\n")) {
    if (!bruta.trim()) continue;
    let linha: Record<string, unknown> = {};
    try {
      linha = obj(JSON.parse(bruta));
    } catch {
      // quebrada: fica sem os campos e é contada abaixo
    }
    if (typeof linha.fato !== "string") ilegiveis++;
    else if (!(FATOS_DA_ABA as readonly string[]).includes(linha.fato)) continue; // outro módulo: não é desta aba
    else if (typeof linha.tarefa === "number" && typeof linha.hora === "string" && !Number.isNaN(Date.parse(linha.hora))) fatos.push(linha as Fato);
    else ilegiveis++;
  }
  return { fatos, semArquivo: false, ilegiveis };
}

/** A primeira estimativa com previsto maior que 0; a conta e o começo do relógio usam esta. */
export const estimativaQueVale = (fatos: Fato[]): Fato | undefined => fatos.find((f) => f.fato === "estimativa" && (numero(f.previsto_min) ?? 0) > 0);

/** Os fatos de cada tarefa, do mais velho ao mais novo. */
export function porTarefa(fatos: Fato[]): Map<number, Fato[]> {
  const saida = new Map<number, Fato[]>();
  for (const f of [...fatos].sort((a, b) => Date.parse(a.hora) - Date.parse(b.hora))) {
    const lista = saida.get(f.tarefa);
    if (lista) lista.push(f);
    else saida.set(f.tarefa, [f]);
  }
  return saida;
}

/** B-7: tarefa → hora da estimativa que vale, só se ela for "antes". */
export function comecosDe(fatos: Fato[]): Map<number, number> {
  const saida = new Map<number, number>();
  for (const [tarefa, lista] of porTarefa(fatos)) {
    const estimativa = estimativaQueVale(lista);
    if (estimativa?.quando === "antes") saida.set(tarefa, Date.parse(estimativa.hora));
  }
  return saida;
}

/** O recorte da coorte: as tarefas vivas; com `factory`, só as dela. `factoryDe` é a mesma regra do filtro `?factory=`. */
export function recorteDaCoorte<T extends { estado: string | null }>(todas: T[], factory: string | null, factoryDe: (t: T) => string): T[] {
  const vivas = todas.filter((t) => t.estado !== "canceled");
  return factory === null ? vivas : vivas.filter((t) => factoryDe(t) === factory);
}

/** Quem está na coorte no período: tem relógio e está aberta ou acabou dentro de [from, to). Sem relógio, não entra. */
export function membrosDaCoorte<T extends { numero: number }>(tarefas: T[], relogios: Map<number, Relogio>, periodo: { from: Date; to: Date }): T[] {
  return tarefas.filter((t) => {
    const r = relogios.get(t.numero);
    return r !== undefined && (r.aberta || (r.fim >= periodo.from.getTime() && r.fim < periodo.to.getTime()));
  });
}

/** As linhas que o Desempenho mostra no período: as da coorte no período que também estão nos últimos 6 meses. */
export function linhasDaCoorte<T extends { numero: number }>(tarefas: T[], relogios: Map<number, Relogio>, periodo: { from: Date; to: Date }, agora: Date): T[] {
  const seisMeses = new Set(membrosDaCoorte(tarefas, relogios, periodRange("6meses", agora)).map((t) => t.numero));
  return membrosDaCoorte(tarefas, relogios, periodo).filter((t) => seisMeses.has(t.numero));
}
