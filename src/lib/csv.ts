// Os CSV das operações do FinOps e da lista de Traces (tarefa 346). Puro, sem DOM e sem `fetch`; o idioma é o de agora.
// Só dados: título, nome, tarefa e agente ficam de fora.
import type { TraceRow } from "@/server/traces";
import { STATUS, tk } from "@/components/format";
import { type Chave, localAtual, t, traduz } from "./idioma";
import { type Operacao, SEM_FABRICA } from "./operacoes";
import { NOME_DO_PAPEL } from "./papel";
import { formatDateTime } from "./period";

export type Celula = string | number | null;

export const COBRANCA: Record<string, Chave> = { subscription: "Pela assinatura", api: "Pago por uso", unknown: "Não identificada" };

/** `true` quando o idioma atual é en-US. */
const ingles = () => localAtual() === "en-US";
/** Separador de colunas: vírgula em inglês, ponto e vírgula nos outros idiomas. */
const separador = () => (ingles() ? "," : ";");

/** Formata a célula: vírgula decimal fora do inglês, apóstrofo contra fórmula e aspas quando preciso; `null` sai vazio. */
export function celulaCsv(valor: Celula): string {
  if (valor === null) return "";
  if (typeof valor === "number") return ingles() ? String(valor) : String(valor).replace(".", ",");
  // a planilha lê como fórmula o que começa assim: o apóstrofo a mantém texto
  const texto = /^[=+\-@\t\r]/.test(valor) ? `'${valor}` : valor;
  return texto.includes(separador()) || /["\n\r]/.test(texto) ? `"${texto.replaceAll('"', '""')}"` : texto;
}

/** CSV com BOM, cabeçalho e linhas terminadas em CRLF. */
export function montaCsv(cabecalho: string[], linhas: Celula[][]): string {
  return `\uFEFF${[cabecalho, ...linhas].map((l) => `${l.map(celulaCsv).join(separador())}\r\n`).join("")}`;
}

/** "AAAA-MM-DD HH:MM" de São Paulo. */
function quando(iso: string): string {
  const d = formatDateTime(new Date(iso));
  return `${d.slice(6, 10)}-${d.slice(3, 5)}-${d.slice(0, 2)} ${d.slice(11, 16)}`;
}

/** Nome `<base>-AAAA-MM-DD.csv` com o dia de São Paulo. */
export function nomeDoCsv(base: "finops-operacoes" | "traces", agora: Date): string {
  return `${base}-${quando(agora.toISOString()).slice(0, 10)}.csv`;
}

/** US$ com até 6 casas, sem símbolo. */
const dolares = (nano: number | null) => (nano === null ? null : Math.round(nano / 1000) / 1e6);

/** CSV das operações do FinOps, com custo em US$ (até 6 casas) e horário de São Paulo. Sem custo, as células de US$ e de custo parcial saem vazias. */
export function csvDasOperacoes(lista: Operacao[], o: { projeto: (k: string) => string; fabricas: Map<string, string>; modelo: string }): string {
  return montaCsv(
    [t("Execução"), t("Quando"), t("Projeto"), t("Factory"), t("Papel"), t("Modelo"), t("Cobrança"), t("Tokens"), t("Equivalente em US$"), t("Custo parcial")],
    lista.map((x) => [
      x.id,
      quando(x.quando),
      o.projeto(x.projeto),
      x.factory === SEM_FABRICA ? t("Sem factory") : (o.fabricas.get(x.factory) ?? t("(sem nome)")),
      t(NOME_DO_PAPEL[x.papel]),
      o.modelo || x.modelos.join(" + "),
      Object.hasOwn(COBRANCA, x.cobranca) ? t(COBRANCA[x.cobranca]!) : x.cobranca,
      x.tokens,
      dolares(x.nanoUsd),
      x.nanoUsd === null ? null : x.missing > 0 ? tk("sim") : t("não"),
    ]),
  );
}

/** CSV da lista de Traces, com duração em segundos e custo em US$; início, duração e custo nulos saem vazios. */
export function csvDosTraces(linhas: TraceRow[], projeto: (x: TraceRow) => string): string {
  return montaCsv(
    [t("Execução"), t("Papel"), t("Especialista"), t("Projeto"), t("Modelo"), t("Esforço"), t("Temperatura"), t("Início"), t("Duração (s)"), t("Tokens"), t("Equivalente em US$"), t("Situação"), t("Erros"), t("Spans"), tk("Ferramentas")],
    linhas.map((x) => [
      x.id,
      t(NOME_DO_PAPEL[x.papel]),
      x.especialista,
      projeto(x),
      x.model,
      x.effort,
      traduz(x.temperature),
      x.startedAt === null ? null : quando(x.startedAt),
      x.durationMs === null ? null : Math.round(x.durationMs / 1000),
      x.tokens,
      dolares(x.nanoUsd),
      STATUS[x.status] ? t(STATUS[x.status]!) : x.status,
      x.errors,
      x.spans,
      x.tools,
    ]),
  );
}

/** Todas as páginas, na ordem: a lista pode mudar entre uma e outra, então um `id` não entra duas vezes. */
export async function todasAsLinhas<T extends { id: number }>(pagina: (offset: number) => Promise<{ count: number; rows: T[] }>): Promise<T[]> {
  const todas = new Map<number, T>();
  for (let offset = 0; ; ) {
    const { count, rows } = await pagina(offset);
    for (const linha of rows) if (!todas.has(linha.id)) todas.set(linha.id, linha);
    offset += rows.length;
    if (rows.length === 0 || offset >= count) return [...todas.values()];
  }
}
