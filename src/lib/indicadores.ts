// Os textos dos indicadores da página principal (e dos cartões da folha seguinte). Puro: serve no servidor e na tela.
import type { Periodo } from "../server/dashboard";
import { localAtual, t, type Chave } from "./idioma";

export type { Periodo };

export interface Contagem {
  aceitas: number;
  total: number;
}

/** Número formatado no idioma de agora. */
const num = (n: number) => n.toLocaleString(localAtual());

/** Os períodos da página, com o nome do botão e o nome curto que vai no título do cartão. São chaves da tabela de idiomas. */
export const PERIODOS: readonly [Periodo, Chave, Chave][] = [
  ["24h", "24 h", "últimas 24 horas"],
  ["dia", "Hoje", "hoje"],
  ["ontem", "Ontem", "ontem"],
  ["semana", "Semana", "semana"],
  ["mes", "Mês", "mês"],
  ["6meses", "6 meses", "6 meses"],
  ["12meses", "12 meses", "12 meses"],
  ["geral", "Geral", "geral"],
];

/** Chave desconhecida (ou repetida, ou um nome de objeto como `__proto__`) vira Semana. */
export function lePeriodo(valor: unknown): Periodo {
  return PERIODOS.find(([chave]) => chave === valor)?.[0] ?? "semana";
}

/** Quanto mudou, em porcentagem inteira, com o que se compara. Sem base não inventa; antes 0 com agora > 0 diz "antes: 0". */
export function variacao(agora: number | null, antes: number | null, rotulo?: string): string | null {
  if (agora === null || antes === null || rotulo === undefined) return null;
  if (antes === 0 && agora === 0) return t("{pct}% sobre {rotulo}", { pct: 0, rotulo });
  if (antes === 0) return t("antes: 0");
  const pct = Math.round(((agora - antes) / Math.abs(antes)) * 100);
  const seta = pct > 0 ? "▲ " : pct < 0 ? "▼ " : "";
  return `${seta}${t("{pct}% sobre {rotulo}", { pct: num(Math.abs(pct)), rotulo })}`;
}

/** Porcentagem inteira de aceitas; sem etapa, nenhuma (não é zero). */
export function porcento(c: Contagem): number | null {
  return c.total === 0 ? null : Math.round((c.aceitas / c.total) * 100);
}

/** "151 de 187 etapas · ▲ 32 pontos": a diferença sai das duas porcentagens que a tela mostra. */
export function linhaDoAceite(agora: Contagem, antes: Contagem | null): string {
  if (agora.total === 0) return t("nenhuma etapa no período");
  const valores = { n: num(agora.aceitas), total: num(agora.total) };
  const etapas = agora.total === 1 ? t("{n} de {total} etapa", valores) : t("{n} de {total} etapas", valores);
  const pa = antes === null ? null : porcento(antes);
  if (pa === null) return etapas;
  const d = porcento(agora)! - pa;
  if (d === 0) return `${etapas} · ${t("{n} pontos", { n: 0 })}`;
  const pontos = Math.abs(d) === 1 ? t("{n} ponto", { n: 1 }) : t("{n} pontos", { n: num(Math.abs(d)) });
  return `${etapas} · ${d > 0 ? "▲" : "▼"} ${pontos}`;
}

/** Duração curta: "45 s", "12 min", "1 h 5 min", "401 h". Arredonda antes de escolher a unidade: 59,6 s não vira "60 s". */
export function curto(ms: number): string {
  const s = Math.round(ms / 1000);
  if (s < 60) return `${s} s`;
  const min = Math.round(ms / 60_000);
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const resto = min % 60;
  return resto === 0 ? `${num(h)} h` : `${num(h)} h ${resto} min`;
}

/** Há quanto tempo: "agora", "há 5 min", "há 2 h", "há 3 dias". Relógio adiantado conta como agora. */
export function ha(iso: string, agora: number): string {
  const d = agora - Date.parse(iso);
  if (d < 60_000) return t("agora");
  const min = Math.floor(d / 60_000);
  if (min < 60) return t("há {n} min", { n: num(min) });
  const h = Math.floor(min / 60);
  if (h < 24) return t("há {n} h", { n: num(h) });
  const dias = Math.floor(min / 1440);
  return dias === 1 ? t("há {n} dia", { n: 1 }) : t("há {n} dias", { n: num(dias) });
}
