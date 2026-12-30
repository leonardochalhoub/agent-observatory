import { useLayoutEffect, useRef, useState } from "react";
import { especialistaRotulo, papelNaTela } from "@/lib/papel";
import { type Chave, localAtual, t, traduz } from "@/lib/idioma";
import { acimaDe200k } from "@/lib/detalhe";
import type { Node } from "@/server/metrics";
import { esforcoTexto } from "@/lib/esforco";
import { temperature } from "@/lib/temperature";
import { comHora, cortaNome, tituloDoNo } from "@/lib/titulo";
import { Capped } from "./Capped";
import type { Abrir } from "./Detail";
import { dataCurta, dateTime, duration, firstLine, int, modeloCurto, NO_DATA, STATUS, usd } from "./format";
import { useIdioma } from "./Idioma";
import { Num } from "./Provenance";
import { nomeDoJuiz } from "./Timeline";

/** Regra do dono: no máximo 30 linhas à vista; o resto é recolhido pelo `Capped`. */
export const VISIVEIS = 30;

export const COLUNAS = [
  { id: "papel", rotulo: "Papel" },
  { id: "nome", rotulo: "Nome" },
  { id: "especialista", rotulo: "Especialista" },
  { id: "modelo", rotulo: "Modelo" },
  { id: "temperatura", rotulo: "Temperatura" },
  { id: "esforco", rotulo: "Esforço" },
  { id: "inicio", rotulo: "Início" },
  { id: "fim", rotulo: "Fim" },
  { id: "duracao", rotulo: "Duração" },
  { id: "entrada", rotulo: "Entrada" },
  { id: "saida", rotulo: "Saída" },
  { id: "total", rotulo: "Total" },
  { id: "cacheEscrita", rotulo: "Escrita de cache" },
  { id: "cacheLeitura", rotulo: "Leitura de cache" },
  { id: "custo", rotulo: "Equivalente" },
  { id: "contexto", rotulo: "Contexto" },
  { id: "estado", rotulo: "Estado" },
] as const;

export type ColunaId = (typeof COLUNAS)[number]["id"];
/** Valor para ordenar: número (datas em ms, tokens, custo) ou texto. `null` = ausente. */
export type Ordem = number | string | null;
/** `completo`: texto inteiro quando `texto` foi cortado; vai no `title` da célula. `modelo`: nome técnico, só na coluna do modelo. */
export type Celula = { texto: string; ordem: Ordem; completo?: string; modelo?: string };
export type Celulas = Record<ColunaId, Celula>;
export type Direcao = "asc" | "desc";
export type Ordenacao = { coluna: ColunaId; direcao: Direcao };

/** Colunas com número de procedência: a célula vira um `Num` com o campo de `FIELD_RULES`. */
const CAMPO: Partial<Record<ColunaId, string>> = {
  entrada: "input", saida: "output", total: "total", cacheEscrita: "cache_write", cacheLeitura: "cache_read",
  custo: "usd", inicio: "inicio", fim: "fim", duracao: "duracao", contexto: "contexto",
};

const EM_ANDAMENTO: Chave = "em andamento";
/** Data ISO em milissegundos; sem data, devolve null. */
const ms = (iso: string | null) => (iso ? Date.parse(iso) : null);

/**
 * Células de um agente, com o texto que o cartão já mostra. Função pura.
 * O relógio não entra: "em andamento" vem de não haver `endedAt`, não de comparar com agora.
 * `nomeComHora` (de `comHora`) troca o nome só quando há repetido; sem ele, o nome é o de `tituloDoNo`.
 */
export function celulas(no: Node, _agora: number, nomeComHora?: string): Celulas {
  const m = no.own;
  const tk = m.tokens;
  const temp = temperature(no.model, no.source);
  const rodando = m.endedAt === null;
  const cacheEscrita = tk.cacheWriteShort === null && tk.cacheWriteLong === null ? null : (tk.cacheWriteShort ?? 0) + (tk.cacheWriteLong ?? 0);
  const nomeDoPapel = papelNaTela(no.papel);
  const papel = no.papel === "juiz" ? [nomeDoPapel, nomeDoJuiz(no.name)].filter(Boolean).join(" ") : nomeDoPapel;
  const especialista = especialistaRotulo(no);
  const titulo = tituloDoNo({ name: no.name, model: no.model, juiz: no.papel === "juiz" });
  const completo = nomeComHora ?? titulo;
  // o corte de 60 vale só para o nome base: a hora e o (n) que vêm de `comHora` ficam sempre à vista
  const sufixo = completo.startsWith(titulo) ? completo.slice(titulo.length) : "";
  return {
    papel: { texto: papel, ordem: papel },
    nome: { texto: cortaNome(firstLine(titulo), 60 - [...sufixo].length) + sufixo, ordem: firstLine(completo) || null, completo },
    especialista: { texto: especialista, ordem: no.especialista ? especialista : null },
    modelo: { texto: modeloCurto(no.model) ?? t(NO_DATA), ordem: no.model, modelo: no.model ?? undefined },
    temperatura: {
      texto: traduz(temp.text),
      ordem: temp.source === null ? null : temp.text,
      completo: temp.source ? t("fonte da temperatura: {fonte}", { fonte: traduz(temp.source) }) : undefined,
    },
    esforco: { texto: esforcoTexto(no.effort), ordem: no.effort },
    inicio: { texto: dataCurta(m.startedAt), ordem: ms(m.startedAt), completo: dateTime(m.startedAt) },
    fim: rodando
      ? { texto: t(EM_ANDAMENTO), ordem: ms(m.endedAt) }
      : { texto: dataCurta(m.endedAt), ordem: ms(m.endedAt), completo: dateTime(m.endedAt) },
    duracao: { texto: rodando ? t(EM_ANDAMENTO) : duration(m.durationMs), ordem: rodando ? null : m.durationMs },
    entrada: { texto: int(tk.input), ordem: tk.input },
    saida: { texto: int(tk.output), ordem: tk.output },
    total: { texto: int(tk.total), ordem: tk.total },
    cacheEscrita: { texto: int(cacheEscrita), ordem: cacheEscrita },
    cacheLeitura: { texto: int(tk.cacheRead), ordem: tk.cacheRead },
    custo: { texto: usd(m.nanoUsd, m.missing), ordem: m.nanoUsd },
    contexto: { texto: int(no.maxContext), ordem: no.maxContext },
    estado: { texto: traduz(STATUS[no.status] ?? no.status), ordem: no.status },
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
    const cmp = typeof x === "string" ? x.localeCompare(String(y), localAtual()) : (x as number) - (y as number);
    return cmp * sinal;
  });
}

/** Próxima ordenação ao clicar no cabeçalho: inativa → asc; asc → desc; desc → nenhuma. Função pura. */
export function proximaOrdem(atual: Ordenacao | null, coluna: ColunaId): Ordenacao | null {
  if (atual?.coluna !== coluna) return { coluna, direcao: "asc" };
  return atual.direcao === "asc" ? { coluna, direcao: "desc" } : null;
}

/** Valor de `aria-sort` do cabeçalho: só a coluna ativa tem sentido; as outras são "none". Função pura. */
export function ariaSort(atual: Ordenacao | null, coluna: ColunaId): "ascending" | "descending" | "none" {
  if (atual?.coluna !== coluna) return "none";
  return atual.direcao === "asc" ? "ascending" : "descending";
}

/**
 * Uma linha por agente, sem agrupar. `sort` é a ordenação inicial; o clique (ou Enter/espaço) no
 * cabeçalho troca a ordem. Linhas focáveis por Tab; clique ou Enter/espaço na linha abre o detalhe.
 */
export function Tabela({ nodes, sort, abrir }: { nodes: Node[]; sort?: Ordenacao; abrir?: Abrir }) {
  useIdioma();
  const [ordem, setOrdem] = useState<Ordenacao | null>(sort ?? null);
  const caixa = useRef<HTMLDivElement>(null);
  // mede a distância do topo da caixa até o topo do documento; a altura máxima do CSS usa essa distância para caber na janela
  useLayoutEffect(() => {
    const el = caixa.current;
    if (!el) return;
    /** Guarda no CSS a distância da caixa ao topo do documento, para a altura da tabela caber na janela. */
    const medir = () => el.style.setProperty("--tabela-topo", `${el.getBoundingClientRect().top + window.scrollY}px`);
    medir();
    window.addEventListener("resize", medir);
    return () => window.removeEventListener("resize", medir);
  }, []);
  const agora = Date.now();
  // nomes repetidos nesta execução (a árvore que a tela mostra) ganham a hora de início
  const nomes = comHora(nodes.map((no) => ({ id: no.id, texto: tituloDoNo({ name: no.name, model: no.model, juiz: no.papel === "juiz" }), inicio: no.own.startedAt })));
  const linhas = nodes.map((no) => ({ id: no.id, celulas: celulas(no, agora, nomes.get(no.id)), acima: acimaDe200k(no.maxContext) }));
  const ordenadas = ordem ? ordenar(linhas, ordem.coluna, ordem.direcao) : linhas;
  return (
    <div ref={caixa} className="tabela-rolagem" data-testid="tabela-rolagem">
      <Capped
        items={ordenadas}
        render={(shown) => (
          // cada trecho é uma tabela completa: o `Capped` põe o resto dentro de <details>, que não pode ficar dentro de <table>
          <table>
            <thead>
              <tr>
                {COLUNAS.map((c) => (
                  <th key={c.id} scope="col" data-coluna={c.id} aria-sort={ariaSort(ordem, c.id)}>
                    <button type="button" onClick={() => setOrdem(proximaOrdem(ordem, c.id))}>
                      {t(c.rotulo)}
                      {ordem?.coluna === c.id && <span className="seta" aria-hidden="true">{ordem.direcao === "asc" ? "▲" : "▼"}</span>}
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {shown.map((l) => (
                <tr
                  key={l.id}
                  data-testid="linha-agente"
                  tabIndex={0}
                  // Enter ou espaço na própria linha; um botão dentro da célula (fonte) é outro gesto
                  onKeyDown={(e) => {
                    if (e.target !== e.currentTarget || (e.key !== "Enter" && e.key !== " ")) return;
                    e.preventDefault();
                    abrir?.(String(l.id), e.currentTarget);
                  }}
                  onClick={(e) => {
                    if (!(e.target as HTMLElement).closest("button")) abrir?.(String(l.id), e.currentTarget);
                  }}
                >
                  {COLUNAS.map((c) => {
                    const campo = CAMPO[c.id];
                    // contexto sem valor não tem chamada a apontar: texto puro, sem data-field
                    const comFonte = campo !== undefined && (c.id !== "contexto" || l.celulas.contexto.ordem !== null);
                    return (
                      <td key={c.id} data-coluna={c.id} data-field={comFonte ? campo : undefined} title={l.celulas[c.id].completo} data-operacao={c.id === "nome" ? true : undefined}>
                        {/* o data-field fica no td; o Num não repete (dois data-field no mesmo número) */}
                        {comFonte ? <Num text={l.celulas[c.id].texto} src={{ field: campo, runs: String(l.id) }} /> : c.id === "nome" ? <span className="nome-clamp">{l.celulas[c.id].texto}</span> : l.celulas[c.id].modelo ? <strong title={l.celulas[c.id].modelo}>{l.celulas[c.id].texto}</strong> :l.celulas[c.id].texto}
                        {c.id === "contexto" && l.acima && <strong className="selo-warn"> ▲ &gt;200k</strong>}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      />
    </div>
  );
}
