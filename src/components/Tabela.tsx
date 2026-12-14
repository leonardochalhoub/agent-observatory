import type { Node } from "@/server/metrics";
import { temperature } from "@/lib/temperature";
import { Capped } from "./Capped";
import { dateTime, duration, firstLine, int, NO_DATA, STATUS, usd } from "./format";
import { nomeDoJuiz } from "./Timeline";

/** Regra do dono: no máximo 30 linhas à vista; o resto é recolhido pelo `Capped`. */
export const VISIVEIS = 30;

export const COLUNAS = [
  { id: "papel", rotulo: "Papel" },
  { id: "modelo", rotulo: "Modelo" },
  { id: "temperatura", rotulo: "Temperatura" },
  { id: "inicio", rotulo: "Início" },
  { id: "fim", rotulo: "Fim" },
  { id: "duracao", rotulo: "Duração" },
  { id: "entrada", rotulo: "Entrada" },
  { id: "saida", rotulo: "Saída" },
  { id: "cacheEscrita", rotulo: "Escrita de cache" },
  { id: "cacheLeitura", rotulo: "Leitura de cache" },
  { id: "custo", rotulo: "Custo" },
  { id: "contexto", rotulo: "Contexto" },
  { id: "estado", rotulo: "Estado" },
] as const;

export type ColunaId = (typeof COLUNAS)[number]["id"];
/** Valor para ordenar: número (datas em ms, tokens, custo) ou texto. `null` = ausente. */
export type Ordem = number | string | null;
export type Celula = { texto: string; ordem: Ordem };
export type Celulas = Record<ColunaId, Celula>;
export type Direcao = "asc" | "desc";

const EM_ANDAMENTO = "em andamento";
const ms = (iso: string | null) => (iso ? Date.parse(iso) : null);

/**
 * Células de um agente, com o texto que o cartão já mostra. Função pura.
 * O relógio não entra: "em andamento" vem de não haver `endedAt`, não de comparar com agora.
 */
export function celulas(no: Node, _agora: number): Celulas {
  const m = no.own;
  const t = m.tokens;
  const temp = temperature(no.model, no.source);
  const rodando = m.endedAt === null;
  const cacheEscrita = t.cacheWriteShort === null && t.cacheWriteLong === null ? null : (t.cacheWriteShort ?? 0) + (t.cacheWriteLong ?? 0);
  // juiz: o papel é "juiz"; sem role, o nome do agente (ou "sem dado" quando não há role)
  const papel = no.role === null || no.role.trim() === ""
    ? `${NO_DATA} · ${firstLine(no.name)}`
    : no.role === "judge" || no.role === "juiz"
      ? ["juiz", nomeDoJuiz(no.name)].filter(Boolean).join(" ")
      : no.role;
  return {
    papel: { texto: papel, ordem: papel },
    modelo: { texto: no.model ?? NO_DATA, ordem: no.model },
    temperatura: { texto: temp.text, ordem: temp.source === null ? null : temp.text },
    inicio: { texto: dateTime(m.startedAt), ordem: ms(m.startedAt) },
    fim: { texto: rodando ? EM_ANDAMENTO : dateTime(m.endedAt), ordem: ms(m.endedAt) },
    duracao: { texto: rodando ? EM_ANDAMENTO : duration(m.durationMs), ordem: rodando ? null : m.durationMs },
    entrada: { texto: int(t.input), ordem: t.input },
    saida: { texto: int(t.output), ordem: t.output },
    cacheEscrita: { texto: int(cacheEscrita), ordem: cacheEscrita },
    cacheLeitura: { texto: int(t.cacheRead), ordem: t.cacheRead },
    custo: { texto: usd(m.nanoUsd, m.missing), ordem: m.nanoUsd },
    contexto: { texto: int(no.maxContext), ordem: no.maxContext },
    estado: { texto: STATUS[no.status] ?? no.status, ordem: no.status },
  };
}

/**
 * Ordena por uma coluna. Valor ausente (`ordem: null`) fica sempre por último, em asc e em desc.
 * Devolve cópia; a lista de entrada não muda.
 */
export function ordenar<L extends { celulas: Celulas }>(linhas: L[], coluna: ColunaId, direcao: Direcao): L[] {
  const sinal = direcao === "asc" ? 1 : -1;
  return [...linhas].sort((a, b) => {
    const x = a.celulas[coluna].ordem;
    const y = b.celulas[coluna].ordem;
    if (x === null || y === null) return x === y ? 0 : x === null ? 1 : -1;
    // cada coluna tem um só tipo de ordem: texto ou número
    const cmp = typeof x === "string" ? x.localeCompare(String(y), "pt-BR") : (x as number) - (y as number);
    return cmp * sinal;
  });
}

/** Uma linha por agente, sem agrupar. Cabeçalho simples; o botão de ordenação fica em `tabela-aba`. */
export function Tabela({ nodes, sort }: { nodes: Node[]; sort?: { coluna: ColunaId; direcao: Direcao } }) {
  const agora = Date.now();
  const linhas = nodes.map((no) => ({ id: no.id, celulas: celulas(no, agora) }));
  const ordenadas = sort ? ordenar(linhas, sort.coluna, sort.direcao) : linhas;
  return (
    <Capped
      items={ordenadas}
      render={(shown) => (
        // cada trecho é uma tabela completa: o `Capped` põe o resto dentro de <details>, que não pode ficar dentro de <table>
        <table>
          <thead>
            <tr>
              {COLUNAS.map((c) => (
                <th key={c.id} scope="col">{c.rotulo}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {shown.map((l) => (
              <tr key={l.id} data-testid="linha-agente">
                {COLUNAS.map((c) => (
                  <td key={c.id} data-coluna={c.id}>{l.celulas[c.id].texto}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    />
  );
}
