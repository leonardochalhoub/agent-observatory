// Gráfico no tempo do bloco "O que entra e o que sai": o que entrou, o que saiu e quantas chamadas por balde.
// O balde é o dia de São Paulo (em Hoje, 24h e ontem, a hora de São Paulo). O SQL agrupa pela hora UTC, e cada hora vira o balde dela com `bucketKey`;
// não se usa `substr(ts, 1, 10)`, porque o dia de São Paulo não é o dia UTC. Balde sem chamada sai com zero.
import type { Bucket } from "../lib/period";
import { bucketKey } from "../lib/period";
import type { Db } from "./db";

export interface Balde {
  chave: string;
  entra: number;
  sai: number;
  chamadas: number;
  /** O detalhamento de entra, quando disponível na resposta. */
  nova?: number;
  gravada?: number;
  relida?: number;
}

const HORA = 3_600_000;
const DIA = 86_400_000;

/**
 * Baldes de [de, ate) (ISO, em UTC): por hora quando `periodo` é `dia` (Hoje), `24h` ou `ontem`, senão por dia de São Paulo. `runs` restringe às
 * execuções pedidas; sem ele, todas. Tokens sem contagem não somam (o gráfico é de contagens; o total do nível sai de `tokensPorExecucao`).
 */
export function noTempo(db: Db, q: { periodo: string; de: string; ate: string; runs?: number[] }): Balde[] {
  const porHora = ["dia", "24h", "ontem"].includes(q.periodo);
  const bucket: Bucket = porHora ? "hour" : "day";
  /** Balde sem nada ainda, com todas as contas em zero. */
  const zerado = (chave: string) => ({ chave, entra: 0, sai: 0, chamadas: 0, nova: 0, gravada: 0, relida: 0 });
  const soma = new Map<string, ReturnType<typeof zerado>>();
  // sem execução pedida, nada a ler: o período sai zerado
  if (q.runs === undefined || q.runs.length > 0) {
    const filtro = q.runs === undefined ? "" : ` AND run_id IN (${q.runs.map(() => "?").join(",")})`;
    const linhas = db.raw
      .prepare(
        `SELECT strftime('%Y-%m-%dT%H', ts) AS hora, count(*) AS chamadas,
           coalesce(sum(input), 0) AS nova,
           coalesce(sum(cache_write_short), 0) + coalesce(sum(cache_write_long), 0) AS gravada,
           coalesce(sum(cache_read), 0) AS relida,
           coalesce(sum(output), 0) AS sai
         FROM usage WHERE ts >= ? AND ts < ?${filtro} GROUP BY hora`,
      )
      .all(q.de, q.ate, ...(q.runs ?? [])) as { hora: string | null; chamadas: number; nova: number; gravada: number; relida: number; sai: number }[];
    for (const l of linhas) {
      if (l.hora === null) continue; // ts que o SQL não lê: fora do gráfico, não zero
      const chave = bucketKey(new Date(`${l.hora}:00:00Z`), bucket);
      const b = soma.get(chave) ?? zerado(chave);
      b.entra += l.nova + l.gravada + l.relida;
      b.nova += l.nova;
      b.gravada += l.gravada;
      b.relida += l.relida;
      b.sai += l.sai;
      b.chamadas += l.chamadas;
      soma.set(chave, b);
    }
  }
  // os baldes do período, na ordem (sem DST em São Paulo desde 2019: o passo é fixo)
  const passo = porHora ? HORA : DIA;
  const chaves: string[] = [];
  // por hora, o passo começa na hora cheia: em 24h `de` cai no meio de uma hora, e a de agora ficaria de fora
  const inicio = porHora ? Math.floor(Date.parse(q.de) / HORA) * HORA : Date.parse(q.de);
  for (let t = inicio; t < Date.parse(q.ate); t += passo) chaves.push(bucketKey(new Date(t), bucket));
  // Por hora: todas as horas do período, com zero onde não houve chamada. Dias: do primeiro ao último dia com chamada (zero entre eles);
  // sem chamada nenhuma, o período inteiro zerado. Assim, um agente que trabalhou um dia só mostra um balde.
  if (porHora) return chaves.map((chave) => soma.get(chave) ?? zerado(chave));
  const comDado = chaves.filter((chave) => soma.has(chave));
  if (comDado.length === 0) return chaves.map(zerado);
  return chaves.slice(chaves.indexOf(comDado[0]!), chaves.indexOf(comDado.at(-1)!) + 1).map((chave) => soma.get(chave) ?? zerado(chave));
}
