"use client";
import "./desempenho.css";
import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { BotaoComposicao } from "./Composicao";
import { RecorteDaLista, useCaminho, type Numeros } from "./Caminho";
import { useBusca, useLiveCalmo } from "./data";
import { AoVivo } from "./AoVivo";
import { Estado } from "./Estado";
import { enderecoDaFactory, pedidoDoPeriodo, useFactory, usePeriodo } from "./FactoryNoTopo";
import { textoDoIntervalo } from "./Periodo";
import { useIdioma } from "./Idioma";
import { contagem as conta, dataCurta, int } from "./format";
import { DesempenhoCausas, linhasDasCausas, type ChaveDaCausa } from "./DesempenhoCausas";
import { DesempenhoLicoes, FILTROS, mostra, type Filtro } from "./DesempenhoLicoes";
import { DesempenhoCiclo, DesempenhoPesa, type Bloco } from "./DesempenhoCiclo";
import { DesempenhoPartida, linhasDaPartida } from "./DesempenhoPartida";
import { Sigla, useSiglas, type Chaves } from "./Sigla";
import { t, localAtual, type Chave } from "@/lib/idioma";
import { causaPrincipal } from "@/lib/desempenho";
import { PERIODOS, curto } from "@/lib/indicadores";
import type { Causa, Desempenho as Resposta, Linha } from "@/server/desempenho";

export const NOME_DA_CAUSA: Record<Causa, Chave> = {
  vaga: "Esperou vaga ou memória",
  parada: "Ficou parada",
  outra: "Esperou outra tarefa",
  juiz: "JUIZ desnecessário",
  testes: "Testes demais",
  preparo: "Refeita por preparo",
  codigo: "Refeita por código",
  pressa: "Pressa",
  escopo: "Escopo cresceu",
  partes: "Muitas partes, uma a uma",
  ferramenta: "Ferramenta quebrada",
};
export const EXPLICA_CAUSA: Record<Causa, Chave> = {
  vaga: "A máquina estava cheia e a tarefa ficou na fila.",
  parada: "Mais de 10 min sem ninguém trabalhando nela.",
  outra: "Só podia seguir depois que outra terminasse.",
  juiz: "Um JUIZ rodou numa tarefa sem risco.",
  testes: "Repetidos sem nada mudar, ou longos demais para o pedido.",
  preparo: "O contrato, o teste ou o ambiente estava errado.",
  codigo: "O WORKER errou e o ciclo voltou.",
  pressa: "Começou sem estimativa, sem contrato ou sem ensaio.",
  escopo: "Nasceram partes novas depois de começar.",
  partes: "Cada parte passou sozinha pela conferência inteira.",
  ferramenta: "Defeito da Factory, do Orca ou da máquina.",
};

// ---------- tempo e resultado ----------

/** Minutos por extenso; 0 é "0". */
export const tempo = (min: number) => (min === 0 ? "0" : curto(min * 60_000));
/** Em lugar estreito: com horas e minutos, sem o "min" final e com dois dígitos ("2 h 04"). */
export const estreito = (min: number) => (min >= 60 && min % 60 ? `${int(Math.floor(min / 60))} h ${String(min % 60).padStart(2, "0")}` : tempo(min));
/** Escreve o número no idioma atual com a quantidade fixa de casas decimais. */
export const decimal = (n: number, casas: number) => n.toLocaleString(localAtual(), { minimumFractionDigits: casas, maximumFractionDigits: casas });
/** Quantas vezes o previsto, com uma casa: a conta da rota. */
const emVezes = (real: number, previsto: number) => Math.round((real * 10) / previsto) / 10;

type Resultado = NonNullable<Linha["resultado"]>;
/** A rota não julga a tarefa aberta: a mesma regra dela, aqui. */
function julga(l: Linha): Resultado | null {
  if (!l.aberta) return l.resultado;
  if (l.previstoMin === null) return null;
  const vezes = emVezes(l.realMin, l.previstoMin);
  return Math.abs(l.realMin - l.previstoMin) < 15 ? "dentro" : vezes < 0.5 ? "abaixo" : vezes <= 1.5 ? "dentro" : vezes <= 2 ? "passou" : "muito-acima";
}
/** Diz se o resultado é "passou" ou "muito acima" do previsto; sem resultado, não. */
const acima = (r: Resultado | null) => r === "passou" || r === "muito-acima";

const SELO: Record<Resultado | "sem" | "andamento", Chave> = {
  abaixo: "Abaixo do previsto",
  dentro: "Dentro do previsto",
  passou: "Passou",
  "muito-acima": "Muito acima",
  sem: "Não comparável",
  andamento: "Em andamento",
};

/** O número do texto já traduzido ganha a marca pedida. */
export const comNumero = (texto: string, marca: (n: string, i: number) => React.ReactNode) => texto.split(/(\d+)/).map((p, i) => (i % 2 ? marca(p, i) : p));
/** Envolve em negrito o número achado dentro de um texto já traduzido. */
export const negrito = (n: string, i: number) => <b key={i}>{n}</b>;

// ---------- a ordem ----------

/** muito acima, em andamento, passou, dentro, abaixo, sem estimativa. */
function grupo(l: Linha): number {
  if (l.aberta) return 1;
  return l.resultado === "muito-acima" ? 0 : l.resultado === "passou" ? 2 : l.resultado === "dentro" ? 3 : l.resultado === "abaixo" ? 4 : 5;
}
/** Minutos gastos além do previsto (negativo se ficou abaixo); sem estimativa, 0. */
const sobra = (l: Linha) => (l.previstoMin === null ? 0 : l.realMin - l.previstoMin);
/** Ordem padrão da tabela: pelo grupo do resultado, depois pela sobra e pelo tempo real, do maior para o menor. */
const padrao = (a: Linha, b: Linha) =>
  grupo(a) - grupo(b) || (a.aberta ? Number(julga(b) === "muito-acima") - Number(julga(a) === "muito-acima") : 0) || sobra(b) - sobra(a) || b.realMin - a.realMin;

type Coluna = "estimativa" | "previsto" | "real" | "ocioso";
const VALOR: Record<Coluna, (l: Linha) => number | null> = {
  /** Valor de ordenação da coluna Estimativa: minutos previstos, ou null sem estimativa. */
  estimativa: (l) => l.previstoMin,
  /** Valor de ordenação da coluna Previsto: razão entre o real e o previsto, ou null sem estimativa. */
  previsto: (l) => (l.previstoMin === null ? null : l.realMin / l.previstoMin),
  /** Valor de ordenação da coluna de tempo real, em minutos. */
  real: (l) => l.realMin,
  /** Valor de ordenação do tempo ocioso, em minutos, ou null sem dado. */
  ocioso: (l) => l.paradaMin,
};
type Ordem = { coluna: Coluna; desce: boolean } | null;
/** Devolve cópia das linhas na ordem pedida; sem ordem, a padrão; linha sem valor fica sempre no fim. */
function ordena(linhas: Linha[], ordem: Ordem): Linha[] {
  const base = [...linhas].sort(padrao);
  if (!ordem) return base;
  const v = VALOR[ordem.coluna];
  // sem valor fica sempre no fim
  return base.sort((a, b) => {
    const [x, y] = [v(a), v(b)];
    if (x === null || y === null) return Number(x === null) - Number(y === null);
    return ordem.desce ? y - x : x - y;
  });
}

// ---------- o alto de Tarefas ----------

/** Quantas foram comparadas e quantas não passaram do previsto. */
function Alto({ tarefas, numeros }: { tarefas: Linha[]; numeros: Resposta["numeros"] }) {
  const comparadas = tarefas.filter((l) => !l.aberta && l.previstoMin !== null && (numeros.base !== "antes" || l.quando === "antes"));
  const dentro = comparadas.filter((l) => l.resultado === "abaixo" || l.resultado === "dentro").length;
  const pct = comparadas.length ? Math.round((dentro * 100) / comparadas.length) : null;
  const [quantas, naoPassaram] = t("{n} comparadas · {pct}% não passaram do previsto", { n: int(numeros.comparadas), pct: pct ?? 0 }).split(" · ");
  return (
    <p data-testid="desempenho-alto">
      <span data-testid="desempenho-comparadas">{quantas}</span>
      {pct !== null && (
        <>
          {" · "}
          <span data-testid="desempenho-dentro">{naoPassaram}</span>
        </>
      )}
    </p>
  );
}

// ---------- a linha ----------

/** Barra que compara o tempo real com o previsto e mostra quantas vezes deu; sem estimativa, mostra trilha vazia e só o real. */
function Barra({ l }: { l: Linha }) {
  const real = estreito(l.realMin);
  if (l.previstoMin === null) {
    return (
      <>
        <div className="desempenho-pr sem" role="img" aria-label={t("Sem estimativa; real {real}", { real: tempo(l.realMin) })}>
          <span className="trilha" />
        </div>
        <span className="junto">{real}</span>
      </>
    );
  }
  const r = l.realMin / l.previstoMin;
  const fora = !l.aberta && r > 2.5;
  return (
    <>
      <div
        className={["desempenho-pr", l.aberta && "aberta", fora && "fora"].filter(Boolean).join(" ")}
        data-resultado={julga(l) ?? undefined}
        role="img"
        aria-label={t("Previsto {previsto}, real {real}", { previsto: tempo(l.previstoMin), real: tempo(l.realMin) })}
      >
        <span className="trilha" />
        <span className={r > 1 ? "r1" : "r1 so"} style={{ width: `${Math.min(r, 1) * 40}%` }} />
        {r > 1 && <span className="r2" style={{ width: fora ? "calc(60% - 15px)" : `${(Math.min(r, 2.5) - 1) * 40}%` }} />}
        <span className="traco" />
        {fora && (
          <svg className="fim" width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
            <path d="M2 2.5 5.5 6 2 9.5M6.5 2.5 10 6 6.5 9.5" />
          </svg>
        )}
      </div>
      <span className="desempenho-razao">{decimal(r, r < 9.95 ? 1 : 0)}×</span>
      <span className="junto">{`${estreito(l.previstoMin)} → ${real}`}</span>
    </>
  );
}

/** Selo do resultado da tarefa (ou "Em andamento"), com notas sobre a estimativa; sem comparação, diz "Não comparável". */
function Selo({ l }: { l: Linha }) {
  const chave = l.aberta ? "andamento" : (l.resultado ?? "sem");
  const vezes = l.aberta && l.previstoMin !== null ? emVezes(l.realMin, l.previstoMin) : 0;
  return (
    <>
      <span className="desempenho-selo" data-resultado={chave}>
        {chave === "andamento" ? (
          <span className="giro" aria-hidden="true" />
        ) : (
          <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
            {chave === "dentro" && <path d="M2 3.6h8v1.7H2zM2 6.9h8v1.7H2z" />}
            {chave === "abaixo" && <path d="M1.5 3.5h9L6 9.5z" />}
            {chave === "passou" && <path d="M1.5 8.5h9L6 2.5z" />}
            {chave === "muito-acima" && <path d="M1.5 6h9L6 1zM1.5 11h9L6 6z" />}
            {chave === "sem" && <path d="M2 5.2h8v1.7H2z" />}
          </svg>
        )}
        {t(SELO[chave])}
      </span>
      {vezes > 1 && <span className="nota">{t("já em {r}× o previsto", { r: decimal(vezes, 1) })}</span>}
      {!l.aberta && l.previstoMin !== null && l.quando === "depois" && <span className="nota">{t("estimada depois")}</span>}
      {l.retomada && <span className="nota">{t("estimada na retomada")}</span>}
      <span className="so-pequena">{l.previstoMin === null ? estreito(l.realMin) : `${estreito(l.previstoMin)} → ${estreito(l.realMin)}`}</span>
    </>
  );
}

/** Texto "N ponto" ou "N pontos" no idioma atual. */
const pontosDe = (n: number) => t(n === 1 ? "{n} ponto" : "{n} pontos", { n });

/** Número da coluna: em destaque; zero fica apagado. */
const contagem = (n: number, texto: string) => <span className={n ? "forte" : "zero"}>{texto}</span>;
const SEM_VALOR = <span className="zero">–</span>;

/** Situação da lição da linha: escrita, falta ou não precisa; tarefa aberta ou sem estimativa mostra traço. */
function Licao({ l }: { l: Linha }) {
  if (l.aberta || l.previstoMin === null) return SEM_VALOR;
  if (l.licao.estado === "nao-precisa") return <span className="zero">{t("não precisa")}</span>;
  const escrita = l.licao.estado === "escrita";
  return (
    <span className="desempenho-licao" data-estado={l.licao.estado}>
      <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true">
        {escrita ? <path d="M3 8.5 6.5 12 13 4.5" /> : <path d="M10.8 2.6 13.4 5.2 5.4 13.2 2.4 13.6 2.8 10.6Z" />}
      </svg>
      {t(escrita ? "escrita" : "falta")}
    </span>
  );
}

/** B-3: quanto tempo a tarefa rodou antes da estimativa (a frase cabe em três linhas). */
const ANTES = (l: Linha) => (l.retomada ? t("+ {tempo} antes da estimativa", { tempo: estreito(l.retomada.minutos) }) : null);

/** Linha da tabela de tarefas com estimativa, real, resultado, causa principal e botão que abre os detalhes; sem dado, mostra traço ou o aviso. */
function LinhaDaTarefa({ l, chave, aberta, comFactory, alterna }: { l: Linha; chave: string | undefined; aberta: boolean; comFactory: boolean; alterna: (pelaSeta: boolean) => void }) {
  const principal = causaPrincipal(l);
  return (
    <tr className="desempenho-lin" data-tarefa={l.tarefa} data-aberta={aberta || undefined} onClick={() => alterna(false)}>
      <td className="c-t">
        {chave ? (
          <Sigla numero={l.tarefa} chave={chave} />
        ) : (
          <>
            <span className="numero">{l.tarefa}</span>{" "}
          </>
        )}
        <span className="titulo">{l.titulo}</span>
        <span className="sub">
          {l.pontos !== null && (
            <span className="pts">
              {comNumero(pontosDe(l.pontos), (n, i) => <span key={i} className="desempenho-chip">{n}</span>)}
              {" · "}
            </span>
          )}
          {`${dataCurta(l.retomada?.desde ?? l.inicio)} → ${l.fim === null ? t("agora") : dataCurta(l.fim)}`}
          {comFactory && l.factory !== null && (
            <span className="fac">
              <span className="desempenho-sep"> · </span>
              {l.factoryNome ?? l.factory}
            </span>
          )}
        </span>
      </td>
      <td className="c-e">{l.pontos === null ? SEM_VALOR : <span className="desempenho-chip" title={pontosDe(l.pontos)}>{l.pontos}</span>}</td>
      <td className="c-p">
        {l.previstoMin === null ? (
          <span className="zero">{t("sem estimativa")}</span>
        ) : (
          <>
            <span className="valor">{estreito(l.previstoMin)}</span>
            {l.quando === "antes" && <span className="nota">{t("antes")}</span>}
            {l.quando === "depois" && <span className="depois">{t("depois")}</span>}
          </>
        )}
      </td>
      <td className="c-b">
        <Barra l={l} />
        {l.retomada && <span className="nota desempenho-antes">{ANTES(l)}</span>}
      </td>
      <td className="c-rr">
        {estreito(l.realMin)}
        {l.retomada && <span className="nota">{ANTES(l)}</span>}
      </td>
      <td className="c-s"><Selo l={l} /></td>
      <td className="c-o">{l.paradaMin ? estreito(l.paradaMin) : <span className="zero">{estreito(0)}</span>}</td>
      <td className="c-te">{contagem(l.testes.vezes, l.testes.vezes ? `+${l.testes.vezes}` : "0")}</td>
      <td className="c-j">{contagem(l.juizes, String(l.juizes))}</td>
      <td className="c-c">
        {principal === null ? (
          SEM_VALOR
        ) : (
          <>
            {principal.causa === null ? t("Sem explicação") : t(NOME_DA_CAUSA[principal.causa])}
            <small>{tempo(principal.minutos)}</small>
          </>
        )}
      </td>
      <td className="c-l"><Licao l={l} /></td>
      <td className="c-a">
        <button
          type="button"
          className="desempenho-abre"
          aria-expanded={aberta}
          aria-controls={aberta ? `desempenho-det-${l.tarefa}` : undefined}
          aria-label={t(aberta ? "Fechar detalhes da tarefa {n}" : "Abrir detalhes da tarefa {n}", { n: l.tarefa })}
          onClick={(e) => {
            e.stopPropagation();
            alterna(true);
          }}
        >
          <svg width="14" height="14" viewBox="0 0 12 12" aria-hidden="true">
            <path d="M2.5 4.5 6 8l3.5-3.5" />
          </svg>
        </button>
      </td>
    </tr>
  );
}

// ---------- a linha aberta ----------

const PARTES: [keyof Linha["partes"], Chave][] = [
  ["conferindo", "Conferindo"],
  ["escrevendo", "Escrevendo"],
  ["preparando", "Preparando"],
  ["esperando", "Esperando o dono"],
  ["parada", "Parada"],
];

/** Frase da lição nos detalhes: a escrita, o motivo registrado ou por que ainda não há. */
function textoDaLicao(l: Linha): string {
  const { estado, frase, motivo } = l.licao;
  if (estado === "escrita") return frase ?? "";
  if (l.previstoMin === null) return t("Sem estimativa não dá para aprender com o tempo.");
  if (estado === "falta") return t("Falta escrever a lição.");
  if (motivo !== null) return motivo;
  if (l.aberta) return t("Sai no fim da tarefa.");
  return t(l.resultado === "passou" ? "Só é exigida quando passa muito do previsto." : "Não precisa: não passou do previsto.");
}

/** A frase traduzida, partida no `{tempo}`, com o tempo em destaque. */
function soma(chave: Chave, valor: string) {
  const [antes, depois] = t(chave).split("{tempo}");
  return (
    <p className="desempenho-soma">
      {antes}
      <b>{valor}</b>
      {depois}
    </p>
  );
}

/** Linha aberta da tarefa: para onde foi o tempo, as causas do excesso e a lição; parte sem medida aparece como não registrada. */
function Detalhe({ l }: { l: Linha }) {
  const causas = [...l.causas].sort((a, b) => b.minutos - a.minutos);
  const semExplicacao = l.semExplicacaoMin ?? 0;
  const excesso = causas.reduce((s, c) => s + c.minutos, semExplicacao);
  return (
    <tr className="desempenho-det" id={`desempenho-det-${l.tarefa}`}>
      <td colSpan={12}>
        <section className="tempo">
          <h3 tabIndex={-1}>{t("Para onde foi o tempo")}</h3>
          {PARTES.map(([parte, nome]) => {
            const min = l.partes[parte];
            const pct = min === null || !l.relogioMin ? null : Math.round((min * 100) / l.relogioMin);
            return (
              <div key={parte} className="desempenho-parte" data-parte={parte}>
                <span>{t(nome)}</span>
                <span className="desempenho-proporcao" aria-hidden="true"><i style={{ width: `${pct ?? 0}%` }} /></span>
                <span className="valor">{min === null ? t("não registrado") : estreito(min)}</span>
                <span className="valor">{pct === null ? "" : `${pct}%`}</span>
              </div>
            );
          })}
          {soma("Relógio: {tempo}", tempo(l.relogioMin))}
          <BotaoComposicao tarefa={l.tarefa} />
        </section>
        <section className="causas">
          <h3>{t("Causas")}</h3>
          {excesso > 0 ? (
            <>
              <ul className="desempenho-causas">
                {causas.map((c) => (
                  <li key={c.causa}>
                    <b>{t(NOME_DA_CAUSA[c.causa])}</b> <span>{tempo(c.minutos)}</span>
                    <span className="nota">{t(EXPLICA_CAUSA[c.causa])}</span>
                    {c.de !== null && c.ate !== null && <span className="nota">{`${dataCurta(c.de)} → ${dataCurta(c.ate)}`}</span>}
                    {c.origem === "anotada" && <span className="nota">{t("anotada")}</span>}
                  </li>
                ))}
                {semExplicacao > 0 && (
                  <li>
                    <b>{t("Sem explicação")}</b> <span>{tempo(semExplicacao)}</span>
                    <span className="nota">{t("Minutos sem registro.")}</span>
                  </li>
                )}
              </ul>
              {soma("{tempo} acima do previsto", tempo(excesso))}
            </>
          ) : (
            <p>{t(l.aberta ? "As causas saem quando a tarefa termina." : l.previstoMin === null ? "Sem estimativa não dá para dizer o que passou." : "Nada a explicar: não passou do previsto.")}</p>
          )}
        </section>
        <section className="desempenho-ficha">
          <h3>{t("Ficha")}</h3>
          <dl>
            <div>
              <dt>{t("Estimativa")}</dt>
              <dd>
                {l.previstoMin === null ? (
                  t("sem estimativa")
                ) : (
                  <>
                    {[tempo(l.previstoMin), l.quando && t(l.quando), l.tetoMin !== null && t("teto {tempo}", { tempo: tempo(l.tetoMin) })].filter(Boolean).join(" · ")}
                    {l.pontos !== null && <span className="bloco">{l.razao === null ? pontosDe(l.pontos) : `${pontosDe(l.pontos)}: ${l.razao}`}</span>}
                    {l.revisoes.map((r) => (
                      <span key={r.hora} className="bloco">{t("revista em {data}: {tempo}, {motivo}", { data: dataCurta(r.hora), tempo: tempo(r.previstoMin), motivo: r.motivo })}</span>
                    ))}
                  </>
                )}
              </dd>
            </div>
            {l.parecidas.length > 0 && (
              <div>
                <dt>{t("Parecidas")}</dt>
                <dd>
                  {l.parecidas.map((p) => (
                    <a key={p.tarefa} className="bloco" href={`/tarefas/${p.tarefa}`}>{`${p.tarefa} · ${pontosDe(p.pontos)}`}</a>
                  ))}
                </dd>
              </div>
            )}
            <div>
              <dt>{t("Início e fim")}</dt>
              <dd>
                {`${dataCurta(l.retomada?.desde ?? l.inicio)} → ${l.fim === null ? t("ainda não terminou") : dataCurta(l.fim)}`}
                {l.retomada && <span className="bloco">{`${ANTES(l)}: ${dataCurta(l.retomada.desde)} → ${dataCurta(l.inicio)}`}</span>}
              </dd>
            </div>
            <div>
              <dt>{t("Testes")}</dt>
              <dd>{l.testes.vezes ? t("repetidos sem mudar o código: {n}, em {tempo}", { n: l.testes.vezes, tempo: tempo(l.testes.minutos) }) : t("nenhum repetido sem mudar o código")}</dd>
            </div>
            <div>
              <dt>{t("JUÍZES")}</dt>
              <dd>{l.juizes || t("nenhum")}</dd>
            </div>
            <div>
              <dt>{t("Lição")}</dt>
              <dd>
                {textoDaLicao(l)}
                {l.licao.onde !== null && <span className="bloco">{t("Escrita em {onde}", { onde: l.licao.onde })}</span>}
              </dd>
            </div>
          </dl>
          <a className="dc-abrir" href={`/tarefas/${l.tarefa}`}>{t("Abrir a tarefa {n}", { n: l.tarefa })}</a>
        </section>
      </td>
    </tr>
  );
}

// ---------- a tabela ----------

/** Classe da célula, nome e como o cabeçalho ordena (`resultado` volta à ordem da tela). */
const COLUNAS: [string, Chave, Coluna | "resultado" | null][] = [
  ["c-t", "Tarefa", null],
  ["c-e", "Pontos", null],
  ["c-p", "Estimativa", "estimativa"],
  ["c-b", "Previsto × real", "previsto"],
  ["c-rr", "Tempo real", "real"],
  ["c-s", "Resultado", "resultado"],
  ["c-o", "Tempo ocioso", "ocioso"],
  ["c-te", "Testes a mais", null],
  ["c-j", "JUÍZES", null],
  ["c-c", "Causa principal", null],
  ["c-l", "Lição", null],
  ["c-a", "Detalhes", null],
];
const PRIMEIRAS = 12;

/** Caixa "Tarefas: estimativa e realidade" com ordenação, filtro do que passou e detalhes; sem tarefa, explica o porquê. */
function Tarefas({ tarefas, siglas, numeros, comFactory, trilho, espera }: { tarefas: Linha[]; siglas: Chaves; numeros: Resposta["numeros"]; comFactory: boolean; trilho: (lado: React.ReactNode) => React.ReactNode; espera: string | null }) {
  const param = useSearchParams().get("tarefa");
  const [so, setSo] = useState(false);
  const [ordem, setOrdem] = useState<Ordem>(null);
  const [todas, setTodas] = useState(false);
  const [aberta, setAberta] = useState<number | null>(null);
  const [focar, setFocar] = useState(false);
  const [rolar, setRolar] = useState<number | null>(null);
  const aplicado = useRef<string | null>(null);
  const raiz = useRef<HTMLDivElement>(null);

  const lista = ordena(so ? tarefas.filter((l) => acima(julga(l))) : tarefas, ordem);
  const vistas = todas ? lista : lista.slice(0, PRIMEIRAS);

  // ?tarefa=N: abre uma vez por valor; o aviso ao vivo não reabre o que a pessoa fechou
  useEffect(() => {
    if (param === aplicado.current) return;
    aplicado.current = param;
    const n = param !== null && /^\d+$/.test(param) ? Number(param) : null;
    if (n === null || !tarefas.some((l) => l.tarefa === n)) return;
    setSo(false);
    if (ordena(tarefas, ordem).findIndex((l) => l.tarefa === n) >= PRIMEIRAS) setTodas(true);
    setFocar(false);
    setAberta(n);
    setRolar(n);
  }, [param, tarefas, ordem]);

  // a linha pode entrar na tela só no desenho seguinte (fora das 12)
  useEffect(() => {
    if (rolar === null) return;
    const tr = raiz.current?.querySelector(`tr[data-tarefa="${rolar}"]`);
    if (!tr) return;
    tr.scrollIntoView({ block: "center" });
    setRolar(null);
  });

  useEffect(() => {
    if (focar) raiz.current?.querySelector<HTMLElement>(".desempenho-det h3[tabindex]")?.focus();
  }, [aberta, focar]);

  useEffect(() => {
    if (aberta === null) return;
    /** Esc fecha a linha aberta e devolve o foco à seta dela. */
    const tecla = (e: KeyboardEvent) => {
      const alvo = e.target as Node;
      if (e.key !== "Escape" || e.defaultPrevented || (alvo !== document.body && !raiz.current?.contains(alvo))) return;
      raiz.current?.querySelector<HTMLElement>(`tr[data-tarefa="${aberta}"] .desempenho-abre`)?.focus();
      setAberta(null);
    };
    document.addEventListener("keydown", tecla);
    return () => document.removeEventListener("keydown", tecla);
  }, [aberta]);

  /** Ordena pela coluna clicada, invertendo se já era ela; "Resultado" volta à ordem padrão. */
  const clica = (coluna: Coluna | "resultado") => setOrdem((o) => (coluna === "resultado" ? null : { coluna, desce: o?.coluna === coluna ? !o.desce : true }));

  return (
    <div ref={raiz}>
      {trilho(
        <button type="button" role="switch" aria-checked={so} className="desempenho-so" onClick={() => setSo(!so)}>
          <i aria-hidden="true" />
          {t("Ver só o que passou")}
        </button>,
      )}
      <section className="desempenho-caixa">
        <header>
          <h2>{t("Tarefas: estimativa e realidade")}</h2>
          <Alto tarefas={tarefas} numeros={numeros} />
          <p>{t("Dentro do previsto: até 1,5× ou menos de 15 min de diferença. Passou: até 2×. Muito acima: mais de 2×. Abaixo: menos da metade.")}</p>
          <p className="legenda-pequena">{t("O traço em cada barra é o previsto.")}</p>
        </header>
        {lista.length === 0 ? (
          <div className="desempenho-vazio">
            {so && tarefas.length > 0 ? (
              <>
                <p>{t("Nenhuma tarefa passou do previsto.")}</p>
                <p>{t("Desligue “Ver só o que passou” para ver as outras.")}</p>
              </>
            ) : (
              <p>{t("Nenhuma tarefa neste período.")}</p>
            )}
          </div>
        ) : (
          <table className="desempenho-tabela">
            <thead>
              <tr>
                {COLUNAS.map(([classe, nome, coluna]) => {
                  // sem ordem escolhida vale a da tela: pelo resultado, do pior para o melhor
                  const marcada = ordem ? ordem.coluna === coluna : coluna === "resultado";
                  const desce = ordem?.desce ?? true;
                  return (
                    <th key={classe} scope="col" className={classe} aria-sort={marcada ? (desce ? "descending" : "ascending") : undefined}>
                      {coluna ? (
                        <>
                          <button type="button" onClick={() => clica(coluna)}>
                            {t(nome)}
                            {marcada && <span aria-hidden="true">{desce ? " ↓" : " ↑"}</span>}
                          </button>
                          <span className="th-nome">{t(nome)}</span>
                        </>
                      ) : classe === "c-a" ? (
                        <span className="sr-only">{t(nome)}</span>
                      ) : (
                        t(nome)
                      )}
                      {classe === "c-b" && (
                        <span className="desempenho-legenda">
                          <i aria-hidden="true" />
                          {t("é o previsto")}
                        </span>
                      )}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {vistas.flatMap((l) => [
                <LinhaDaTarefa
                  key={l.tarefa}
                  l={l}
                  chave={siglas[l.tarefa]}
                  aberta={aberta === l.tarefa}
                  comFactory={comFactory}
                  alterna={(pelaSeta) => {
                    setFocar(pelaSeta);
                    setAberta(aberta === l.tarefa ? null : l.tarefa);
                  }}
                />,
                ...(aberta === l.tarefa ? [<Detalhe key={`det-${l.tarefa}`} l={l} />] : []),
              ])}
            </tbody>
          </table>
        )}
        <div className="desempenho-rodape">
          <p className="desempenho-pe">
            {t("Horários de Brasília (UTC−3). Tempo real não conta a espera pelo dono.")}
            {espera !== null && ` ${espera}`}
          </p>
          {lista.length > PRIMEIRAS && (
            <button type="button" className="desempenho-todas" onClick={() => setTodas(!todas)}>
              {todas ? t("Ver só 12") : t("Ver todas ({n})", { n: lista.length })}
            </button>
          )}
        </div>
      </section>
    </div>
  );
}

// ---------- a página ----------

const VISOES = [
  ["licoes", "Lições"],
  ["causas", "Causas"],
  ["tarefas", "Tarefas"],
  ["partida", "Ponto de partida"],
] as const satisfies readonly (readonly [string, Chave])[];
type Visao = (typeof VISOES)[number][0];

const AVISO: Record<Resposta["avisos"][number]["tipo"], Chave> = {
  "sem-arquivo": "Não há registro de estimativas neste computador.",
  "linha-ilegivel": "Linhas do registro de estimativas que não puderam ser lidas: {n}.",
  "espera-nao-registrada": "Tarefas sem registro da espera pelo dono: {n}. Nelas o tempo real é o relógio inteiro.",
};

/** O texto de um número da lista da faixa. Função de módulo: a faixa a recebe e não muda a cada render. */
const escreve = (n: number) => conta(n, "{n} tarefa", "{n} tarefas");

/** Aba Desempenho: ciclo, o que mais pesa e a visão escolhida (lições, causas, tarefas ou ponto de partida); mostra carregando, erro ou vazio quando falta dado. */
export function Desempenho() {
  useIdioma();
  const siglas = useSiglas();
  const params = useSearchParams();
  // o período vem do endereço (o grupo da faixa o troca); sem ele, a semana
  const { escolha } = usePeriodo();
  const pedido = pedidoDoPeriodo(escolha);
  const { alvo, mostraTitulo, mostraNumeros, fabricas } = useCaminho();
  const recorte = alvo?.startsWith("factory=") ? alvo : null;
  // a factory escolhida na faixa (o id); a aba mostra só ela quando há recorte
  const factory = useFactory();
  const aoVivo = useLiveCalmo(30_000);
  // com factory, o último dado segue na tela (marcado como antigo) até o novo chegar
  const { data, falhou, tentar, trocando, certo } = useBusca<Resposta>(`/api/desempenho?${pedido}${recorte ? `&${recorte}` : ""}`, aoVivo, { trocando: true });
  // a conta da faixa sai do pedido sem factory= (só ele traz porFactory); sem recorte, é a da própria aba
  const contaDaFaixa = useBusca<Resposta>(recorte ? `/api/desempenho?${pedido}` : null, aoVivo);
  const contada = recorte ? contaDaFaixa.data : data;
  // o nome do período no texto de "sem tarefas": o do botão, ou o intervalo De e Até
  const rotuloDoPeriodo = escolha.p === "intervalo" && escolha.de && escolha.ate ? textoDoIntervalo({ de: escolha.de, ate: escolha.ate }) : t(PERIODOS.find(([chave]) => chave === escolha.p)?.[1] ?? "Semana");
  // sem a conta, a linha fica sem número (nunca zero)
  const numeros = useMemo<Numeros>(() => {
    if (!contada?.porFactory) return null;
    // "Sem factory" é o que sobra do total; as declaradas vêm do servidor
    const declaradas = Object.entries(contada.porFactory).filter(([id]) => id !== "sem-factory");
    const total = contada.tarefas.length;
    const porId: Record<string, number> = Object.fromEntries(declaradas);
    porId["sem-factory"] = total - declaradas.reduce((soma, [, n]) => soma + n, 0);
    return { texto: escreve, total, porId };
  }, [contada]);
  // a factory sem tarefa medida no período: só quando o dado dela já chegou (não o antigo)
  const vazia = recorte !== null && data !== null && !trocando && data.tarefas.length === 0;
  const nomeDaFactory = (fabricas?.find((f) => f.id === factory)?.nome ?? factory ?? "").replace(/^Factory /, "");
  // o link da página de uma tarefa (`?tarefa=` sem `visao`) abre Tarefas
  const visao: Visao = VISOES.find(([chave]) => chave === params.get("visao"))?.[0] ?? (params.get("visao") === null && params.has("tarefa") ? "tarefas" : "licoes");
  const filtro: Filtro = FILTROS.find(([chave]) => chave === params.get("licao"))?.[0] ?? "todas";
  const [causaAberta, setCausaAberta] = useState<ChaveDaCausa | null>(null);
  const [focar, setFocar] = useState<ChaveDaCausa | null>(null);
  const raiz = useRef<HTMLDivElement>(null);
  /** Aplica a mudança aos parâmetros do endereço e só cria entrada no histórico se algo mudou. */
  const navega = (muda: (novo: URLSearchParams) => void) => {
    const novo = new URLSearchParams(params.toString());
    muda(novo);
    if (novo.toString() !== params.toString()) window.history.pushState(null, "", `${window.location.pathname}?${novo}`);
  };
  /** Troca a visão no endereço, com o filtro de lição pedido. */
  const vai = (nova: Visao, licao: Filtro = "todas") =>
    navega((novo) => {
      novo.delete("tarefa");
      novo.delete("licao");
      novo.set("visao", nova);
      if (licao !== "todas") novo.set("licao", licao);
    });
  /** Troca o filtro das lições no endereço. */
  const filtra = (chave: Filtro) =>
    navega((novo) => {
      if (chave === "todas") novo.delete("licao");
      else novo.set("licao", chave);
    });
  /** Abre a visão Causas com a causa pedida aberta e com o foco. */
  const abreCausa = (causa: ChaveDaCausa) => {
    setCausaAberta(causa);
    setFocar(causa);
    vai("causas");
  };
  /** Leva do bloco do ciclo à visão que o detalha, já filtrada. */
  const abreBloco = (bloco: Bloco) => vai(bloco === "erro" ? "tarefas" : "licoes", bloco === "trava" ? "trava" : bloco === "ganho" ? "ajudou" : "todas");
  // vindo da faixa: o foco vai para a seta quando a tabela de causas já está na tela
  useEffect(() => {
    if (focar === null) return;
    const seta = raiz.current?.querySelector<HTMLElement>(`tr[data-causa="${focar}"] .desempenho-abre`);
    if (!seta) return;
    seta.focus();
    setFocar(null);
  });
  // o nome da aba vai para a faixa (o h1 mora lá); a conta vai para as linhas da lista dela
  useEffect(() => {
    mostraTitulo("Desempenho");
    return () => mostraTitulo(null);
  }, [mostraTitulo]);
  useEffect(() => {
    mostraNumeros(numeros);
    return () => mostraNumeros(null);
  }, [numeros, mostraNumeros]);
  const causas = data ? linhasDasCausas(data.causas, data.tarefas, data.numeros.base) : [];
  const quantas: Record<Visao, number> = { tarefas: data?.tarefas.length ?? 0, causas: causas.length, licoes: data?.licoes.length ?? 0, partida: linhasDaPartida(data?.partida?.linhas ?? []).length };
  const visoes = (
    <div role="group" aria-label={t("Visão")} className="dc-visoes">
      {VISOES.map(([chave, rotulo]) => (
        <button key={chave} type="button" data-testid={`visao-${chave}`} aria-pressed={visao === chave} onClick={() => visao !== chave && vai(chave)}>
          {t(rotulo)}
          <small>{int(quantas[chave])}</small>
        </button>
      ))}
    </div>
  );
  /** Faixa com os botões das visões e o controle que a visão puser ao lado. */
  const trilho = (lado: React.ReactNode) => (
    <div className="desempenho-trilho">
      {visoes}
      {lado}
    </div>
  );
  const filtros = (
    <div role="group" aria-label={t("Mostrar lições")} className="desempenho-filtros">
      {FILTROS.map(([chave, rotulo]) => (
        <button key={chave} type="button" data-testid={`licao-filtro-${chave}`} aria-pressed={filtro === chave} onClick={() => filtra(chave)}>
          {t(rotulo)}{" "}
          <small>{int(data?.licoes.filter((l) => mostra(l, chave)).length ?? 0)}</small>
        </button>
      ))}
    </div>
  );
  // na visão Tarefas, a espera não registrada vai para o pé
  const espera = visao === "tarefas" ? data?.avisos.find((a) => a.tipo === "espera-nao-registrada") : undefined;
  const avisos = data?.avisos.filter((a) => a !== espera) ?? [];
  return (
    <div className="desempenho" ref={raiz}>
      <div className="desempenho-cab">
        <div className="filtros">
          <RecorteDaLista />
        </div>
        <AoVivo dados={certo} />
      </div>
      {!data && falhou ? (
        <Estado tipo="erro" acao={{ rotulo: t("Tentar de novo"), onClick: tentar }} />
      ) : (
        <div aria-busy={trocando} style={trocando ? { opacity: 0.55 } : undefined}>
          {avisos.length > 0 && (
            <ul className="desempenho-avisos" data-testid="desempenho-avisos">
              {avisos.map((a) => (
                <li key={a.tipo}>{t(AVISO[a.tipo], { n: a.n ?? "" })}</li>
              ))}
            </ul>
          )}
          <DesempenhoCiclo data={data} abre={abreBloco} />
          <DesempenhoPesa data={data} linhas={causas} abre={abreCausa} />
          {!data ? (
            <Estado tipo="carregando" linhas={6} />
          ) : vazia ? (
            <>
              {trilho(null)}
              <Estado
                tipo="vazio"
                texto={t("A factory «{nome}» não tem tarefas medidas em {periodo}.", { nome: nomeDaFactory, periodo: rotuloDoPeriodo })}
                acao={{ rotulo: t("Todas as factories"), onClick: /** Volta a faixa para todas as factories, no endereço. */ () => window.history.pushState(null, "", `${window.location.pathname}${enderecoDaFactory(window.location.search, null)}`) }}
              />
            </>
          ) : visao === "tarefas" ? (
            <Tarefas
              tarefas={data.tarefas}
              siglas={siglas}
              numeros={data.numeros}
              comFactory={recorte === null}
              trilho={trilho}
              espera={espera ? t(AVISO[espera.tipo], { n: espera.n ?? "" }) : null}
            />
          ) : visao === "causas" ? (
            <>
              {trilho(null)}
              <DesempenhoCausas siglas={siglas} linhas={causas} aberta={causaAberta} abre={setCausaAberta} {...{ comparadas: data.numeros.comparadas, base: data.numeros.base }} />
            </>
          ) : visao === "partida" ? (
            <>
              {trilho(null)}
              <DesempenhoPartida partida={data.partida} />
            </>
          ) : (
            <>
              {trilho(filtros)}
              <DesempenhoLicoes key={filtro} siglas={siglas} licoes={data.licoes} filtro={filtro} quantas={recorte?.startsWith("factory=") ? 2 : 3} />
            </>
          )}
        </div>
      )}
    </div>
  );
}
