"use client";
// Tarefa 415: por que a tarefa levou aquele tempo. Só mostra o que `/api/tarefas/<n>/esperas` devolve.
import "./tempo.css";
import { useParams } from "next/navigation";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { useBatida, useBusca } from "@/components/data";
import { Estado } from "@/components/Estado";
import { dateTime, duration } from "@/components/format";
import { useIdioma } from "@/components/Idioma";
import { faixa, parte, porTamanho, sugestao, TRABALHO, type Pedaco } from "@/lib/esperas";
import TEXTOS_DAQUI from "@/i18n/esperas.json";
import { localAtual, t as geral, type Chave as ChaveGeral } from "@/lib/idioma";
import type { Intervalo, Motivo } from "@/server/esperas";
import type { LinhaDeEsperas } from "@/server/esperas-guardadas";

type Resposta = { situacao: "desligada" | "aberta" | "sem-analise" } | { situacao: "pronta"; analise: LinhaDeEsperas };

// A tabela desta página é lida aqui porque `src/lib/idioma.ts` ficou fora do contrato; somá-la lá tira este `t` local.
type Chave = ChaveGeral | keyof typeof TEXTOS_DAQUI;
/** Traduz pelos textos desta página; o que não está neles vem da tabela geral. */
function t(chave: Chave, valores: Record<string, string | number> = {}): string {
  if (!Object.hasOwn(TEXTOS_DAQUI, chave)) return geral(chave as ChaveGeral, valores);
  const [es, en] = TEXTOS_DAQUI[chave as keyof typeof TEXTOS_DAQUI];
  const lingua = localAtual().slice(0, 2);
  const texto = lingua === "es" ? es! : lingua === "en" ? en! : chave;
  return texto.replace(/\{(\w+)\}/g, (lugar, nome: string) => String(valores[nome] ?? lugar));
}

const NOMES: Record<Motivo, Chave> = {
  agente: "Agente trabalhando",
  "conversa-com-bot": "Conversa com bot",
  pessoa: "Esperando você",
  pausa: "Pausa pedida",
  "outra-tarefa": "Esperando outra tarefa",
  vaga: "Esperando vaga",
  "sem-motivo": "Sem motivo registrado",
};
const ICONES: Partial<Record<Motivo, string>> = { pessoa: "◉", "outra-tarefa": "⇄", vaga: "▣", pausa: "‖" };
const INDISPONIVEL: Record<"desligada" | "aberta" | "sem-analise", Chave> = {
  desligada: "A gravação das análises está desligada.",
  aberta: "A tarefa está em andamento: a análise sai quando ela for encerrada.",
  "sem-analise": "A análise desta tarefa está sendo preparada.",
};

/** O número não se separa da unidade na quebra de linha. */
const dur = (ms: number) => duration(ms).replace(/(\d) /g, "$1\u00a0");

/** Quem ou o que o trecho esperava. */
function quem(i: Intervalo) {
  if (i.esperado === "pessoa") return t("você");
  if (i.esperado === "agente") return t("um agente");
  if (i.esperado === "bot") return t("um bot");
  if (i.esperado === "vaga") return t("uma vaga");
  if (i.esperado === "tarefa" && i.tarefa !== null) return <a href={`/tarefas/${i.tarefa}/tempo`}>{t("Tarefa {n}", { n: i.tarefa })}</a>;
  return t("não registrado");
}

/** Uma faixa de 32 px entre `de` e `ate`; o pedaço misto é um botão que amplia o trecho dele. */
function Faixa({ trechos, de, ate, destaque, amplia, nome }: { trechos: Intervalo[]; de: number; ate: number; destaque: Motivo | null; amplia: (p: Pedaco) => void; nome: string }) {
  const caixa = useRef<HTMLDivElement>(null);
  const [colunas, setColunas] = useState(1000);
  useEffect(() => {
    if (!caixa.current) return;
    const observador = new ResizeObserver(([e]) => setColunas(Math.max(1, Math.round(e!.contentRect.width))));
    observador.observe(caixa.current);
    return () => observador.disconnect();
  }, []);
  const pedacos = faixa(trechos, de, ate, colunas);
  const primeiroMisto = pedacos.find((p) => p.motivo === "misto");
  /** Entre os intervalos mistos anda-se pelas setas: a faixa tem uma só parada de Tab. */
  const setas = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    const botoes = [...caixa.current!.querySelectorAll("button")];
    botoes[botoes.indexOf(e.currentTarget) + (e.key === "ArrowLeft" ? -1 : 1)]?.focus();
  };
  return (
    <div className="pt-linha">
      <div ref={caixa} className="pt-faixa" role="group" aria-label={nome} data-testid="pt-faixa">
        {pedacos.map((p) => {
          const estilo = { left: `${((p.de - de) * 100) / (ate - de)}%`, width: `${((p.ate - p.de) * 100) / (ate - de)}%` };
          const apagado = destaque !== null && !p.indices.some((i) => trechos[i]!.motivo === destaque);
          const rotulo = `${p.motivo === "misto" ? t("Intervalo misto") : t(NOMES[p.motivo])} · ${dateTime(new Date(p.de).toISOString())} – ${dateTime(new Date(p.ate).toISOString())}`;
          return p.motivo === "misto" ? (
            <button key={p.de} type="button" className="pt-pedaco" data-motivo="misto" data-apagado={apagado || undefined} style={estilo} title={rotulo} aria-label={rotulo} tabIndex={p === primeiroMisto ? 0 : -1} onKeyDown={setas} onClick={() => amplia(p)} />
          ) : (
            <span key={p.de} className="pt-pedaco" data-motivo={p.motivo} data-apagado={apagado || undefined} style={estilo} title={rotulo} />
          );
        })}
      </div>
      <p className="pt-pontas">
        <span>{dateTime(new Date(de).toISOString())}</span>
        <span>{dateTime(new Date(ate).toISOString())}</span>
      </p>
    </div>
  );
}

/** A análise pronta: resposta, linha do tempo, motivos e trechos. */
function Analise({ analise }: { analise: LinhaDeEsperas & { totalMs: number; inicio: string; fim: string } }) {
  const { totalMs, porMotivo, causaMaior, intervalos } = analise;
  const [motivo, setMotivo] = useState<Motivo | null>(null);
  const [zoom, setZoom] = useState<{ de: number; ate: number } | null>(null);
  const de = Date.parse(analise.inicio);
  const ate = Date.parse(analise.fim);
  const melhoria = sugestao(porMotivo, analise.melhoriaMs);
  const motivos = porTamanho(porMotivo);
  const maior = motivos[0]?.[1] ?? 0;
  const lista = intervalos.filter((i) => (motivo === null || i.motivo === motivo) && (zoom === null || (Date.parse(i.fim) > zoom.de && Date.parse(i.inicio) < zoom.ate)));
  /** Amplia o trecho de um pedaço misto; o que não dá para ampliar mais fica na lista. */
  const amplia = (p: Pedaco) => setZoom({ de: p.de, ate: p.ate });
  const valores = (ms: number) => ({ total: dur(totalMs), tempo: dur(ms), parte: parte(ms, totalMs) });
  return (
    <>
      <p className="pt-total" data-testid="pt-total">
        {t("Relógio do pedido ao fim: {tempo}", { tempo: dur(totalMs) })}
      </p>
      <p className="pt-resposta" data-testid="pt-resposta">
        {causaMaior === null
          ? t("Das {total}, nenhuma espera foi registrada.", { total: dur(totalMs) })
          : causaMaior === "sem-motivo"
            ? t("Das {total}, {tempo} ({parte}) ficaram sem motivo registrado.", valores(porMotivo[causaMaior]))
            : t("Das {total}, {tempo} ({parte}) foram de {motivo}.", { ...valores(porMotivo[causaMaior]), motivo: t(NOMES[causaMaior]) })}
      </p>
      {causaMaior === "sem-motivo" && melhoria && (
        <p data-testid="pt-parcial">{t("Maior causa conhecida (parcial): {motivo}, {tempo}.", { motivo: t(NOMES[melhoria.motivo]), tempo: dur(porMotivo[melhoria.motivo]) })}</p>
      )}
      {melhoria && (
        <p className="pt-sugestao" data-testid="pt-sugestao">
          {t(melhoria.frase, { tempo: dur(porMotivo[melhoria.motivo]), tarefa: analise.melhoriaTarefa ?? "" })}
          {melhoria.motivo === "outra-tarefa" && analise.melhoriaTarefa !== null && (
            <>
              {" "}
              <a href={`/tarefas/${analise.melhoriaTarefa}/tempo`}>{t("Tarefa {n}", { n: analise.melhoriaTarefa })}</a>
            </>
          )}
        </p>
      )}
      <section aria-labelledby="pt-h-linha">
        <h2 id="pt-h-linha">{t("Linha do tempo")}</h2>
        <Faixa trechos={intervalos} de={de} ate={ate} destaque={motivo} amplia={amplia} nome={t("Linha do tempo")} />
        {zoom && (
          <div data-testid="pt-zoom">
            <p className="pt-zoom-cab">
              <span>{t("Trecho ampliado")}</span>
              <button type="button" onClick={() => setZoom(null)}>
                {t("Fechar ampliação")}
              </button>
            </p>
            <Faixa trechos={intervalos} de={zoom.de} ate={zoom.ate} destaque={motivo} amplia={amplia} nome={t("Trecho ampliado")} />
          </div>
        )}
      </section>
      <div className="pt-baixo">
        <section aria-labelledby="pt-h-motivos">
          <h2 id="pt-h-motivos">{t("Motivos")}</h2>
          {motivo !== null && (
            <button type="button" className="pt-todos" onClick={() => setMotivo(null)}>
              {t("Ver todos")}
            </button>
          )}
          {([["Espera", false], ["Trabalho", true]] as const).map(([grupo, trabalho]) => {
            const linhas = motivos.filter(([m]) => TRABALHO.includes(m) === trabalho);
            if (!linhas.length) return null;
            return (
              <div key={grupo}>
                <h3>{t(grupo)}</h3>
                <ul data-testid={trabalho ? "pt-trabalho" : "pt-espera"}>
                  {linhas.map(([m, ms]) => (
                    <li key={m}>
                      <button type="button" className="pt-motivo" data-motivo={m} aria-pressed={motivo === m} onClick={() => setMotivo(motivo === m ? null : m)}>
                        <span>
                          <span aria-hidden="true">{ICONES[m]} </span>
                          {t(NOMES[m])}
                        </span>
                        <span className="pt-barra" aria-hidden="true">
                          <i style={{ width: `${(ms * 100) / maior}%` }} />
                        </span>
                        <span className="pt-numero">{dur(ms)}</span>
                        <span className="pt-numero">{parte(ms, totalMs)}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </section>
        <section aria-labelledby="pt-h-trechos">
          <h2 id="pt-h-trechos">{t("Trechos")}</h2>
          <div className="pt-rolo" tabIndex={0} role="region" aria-labelledby="pt-h-trechos">
            <table data-testid="pt-trechos">
              <thead>
                <tr>
                  <th scope="col">{t("Início")}</th>
                  <th scope="col">{t("Fim")}</th>
                  <th scope="col">{t("Duração")}</th>
                  <th scope="col">{t("Motivo")}</th>
                  <th scope="col">{t("Quem era esperado")}</th>
                </tr>
              </thead>
              <tbody>
                {lista.map((i) => (
                  <tr key={i.inicio}>
                    <td>{dateTime(i.inicio)}</td>
                    <td>{dateTime(i.fim)}</td>
                    <td className="pt-numero">{dur(Date.parse(i.fim) - Date.parse(i.inicio))}</td>
                    <td>{t(NOMES[i.motivo])}</td>
                    <td>{quem(i)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </>
  );
}

/** O que há para mostrar da resposta: a análise, ou a frase que diz o que falta. */
function Conteudo({ dados }: { dados: Resposta }) {
  if (dados.situacao === "pronta") {
    const { analise } = dados;
    if (analise.totalMs !== null && analise.inicio !== null && analise.fim !== null)
      return <Analise analise={{ ...analise, totalMs: analise.totalMs, inicio: analise.inicio, fim: analise.fim }} />;
  }
  return (
    <div data-testid="pt-indisponivel">
      <p>
        <b>{t("Análise ainda indisponível")}</b>
      </p>
      <p>{t(dados.situacao === "pronta" ? "Falta a hora do pedido ou da conclusão." : INDISPONIVEL[dados.situacao])}</p>
    </div>
  );
}

/** A página `/tarefas/<n>/tempo`. */
export default function Page() {
  const { numero } = useParams<{ numero: string }>();
  useIdioma();
  const n = encodeURIComponent(numero);
  const { data, falhou, nao, tentar } = useBusca<Resposta>(`/api/tarefas/${n}/esperas`, useBatida(10_000), { minimo: 10_000 });
  return (
    <main className="pt">
      <a href={`/tarefas/${n}`}>‹ {t("Voltar à tarefa")}</a>
      <h1>{t("Por que levou esse tempo?")}</h1>
      {nao ? (
        <Estado tipo="vazio" texto={t("Tarefa não encontrada")} acao={{ rotulo: t("Voltar às tarefas"), href: "/tarefas" }} />
      ) : data ? (
        <Conteudo dados={data} />
      ) : falhou ? (
        <Estado tipo="erro" acao={{ rotulo: t("Tentar de novo"), onClick: tentar }} />
      ) : (
        <Estado tipo="carregando" />
      )}
      <nav className="pt-rodape" aria-label={t("Ver também")}>
        <a href={`/desempenho?tarefa=${n}&periodo=6meses`}>{t("Desempenho desta tarefa, com parecidas e lição ›")}</a>
        <a href="/desempenho?visao=licoes&periodo=6meses">{t("Lições ›")}</a>
      </nav>
    </main>
  );
}
