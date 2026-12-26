"use client";
import "./bots.css";
import { useEffect, type ReactNode } from "react";
import { AoVivo } from "./AoVivo";
import { useCaminho } from "./Caminho";
import { useBusca, useLiveCalmo } from "./data";
import { Estado } from "./Estado";
import { useFactory, usePeriodo } from "./FactoryNoTopo";
import { contagem, dataCurta, int, modeloCurto, NO_DATA, tk, usd } from "./format";
import { useIdioma } from "./Idioma";
import { t, type Chave } from "@/lib/idioma";
import type { ContaDosBots, LinhaDoBot } from "@/server/bots";

const COLUNAS: [string, Chave][] = [
  ["bot", "Bot"],
  ["onde", "Onde"],
  ["como", "Como"],
  ["modelos", "Modelos"],
  ["tokens", "Tokens"],
  ["custo", "Custo ≈ US$"],
  ["sessoes", "Sessões"],
  ["ultima", "Última vez"],
];

/** Soma só o que tem dado; sem nenhum, `null`, nunca 0. */
const soma = (valores: (number | null)[]): number | null => {
  const com = valores.filter((v) => v !== null);
  return com.length ? com.reduce((a, b) => a + b, 0) : null;
};
const semSessao = (g: LinhaDoBot["proprio"]) => g.sessoes === 0 && g.chamadasModelo === 0;

/** Lista de uma célula; sem nada, "sem dado". */
const itens = (lista: ReactNode[]) => (lista.length ? <ul>{lista}</ul> : t(NO_DATA));

function Celulas({ linha }: { linha: LinhaDoBot }) {
  const { proprio, onde, ferramentas, tarefas, modelos } = linha;
  const como = ferramentas.slice(0, 3).map((f) => (
    <li key={f.nome}>
      {f.nome} <span className="bots-num">{int(f.chamadas)}</span>
    </li>
  ));
  if (ferramentas.length > 3) como.push(<li key="mais">{tk("mais {n}", { n: int(ferramentas.length - 3) })}</li>);
  if (tarefas.length) como.push(<li key="tarefas">{contagem(tarefas.length, "{n} tarefa", "{n} tarefas")}</li>);
  const { tokens } = proprio;
  const partes: [Chave, number | null][] = tokens
    ? [
        ["entrada", tokens.input],
        ["saída", tokens.output],
        ["cache", soma([tokens.cacheRead, tokens.cacheWriteShort, tokens.cacheWriteLong])],
      ]
    : [];
  const celulas: Record<string, ReactNode> = {
    onde: itens(
      onde.map((o) => (
        <li key={o.projeto}>
          {o.projeto} <span className="bots-num">{int(o.agentes)}</span>
          {o.inferidos > 0 && ` · ${contagem(o.inferidos, "{n} inferido", "{n} inferidos")}`}
        </li>
      )),
    ),
    como: itens(como),
    modelos: itens(
      modelos.flatMap((m) =>
        m.modelo === null
          ? []
          : [
              <li key={m.modelo}>
                <b>{modeloCurto(m.modelo)}</b>
              </li>,
            ],
      ),
    ),
    tokens: itens(
      partes.map(([rotulo, valor]) => (
        <li key={rotulo}>
          {t(rotulo)} <span className="bots-num">{int(valor)}</span>
        </li>
      )),
    ),
    custo: usd(proprio.nanoUsd, proprio.semPreco),
    sessoes: semSessao(proprio) ? t(NO_DATA) : int(proprio.sessoes),
    ultima: dataCurta(linha.ultimaVez),
  };
  return COLUNAS.slice(1).map(([col, rotulo]) => (
    <td key={col} data-col={col} data-rotulo={t(rotulo)}>
      <div>{celulas[col]}</div>
    </td>
  ));
}

/** A página /bots: quatro números e uma linha por bot, na ordem da rota. Só lê `/api/bots`. */
export function Bots() {
  useIdioma();
  const { mostraTitulo } = useCaminho();
  useEffect(() => {
    mostraTitulo("Bots");
    return () => mostraTitulo(null);
  }, [mostraTitulo]);
  const { p, de, ate } = usePeriodo().escolha;
  const factory = useFactory();
  const aoVivo = useLiveCalmo(30_000);
  const pedido = new URLSearchParams({ period: p });
  if (p === "intervalo" && de && ate) {
    pedido.set("from", de);
    pedido.set("to", ate);
  }
  if (factory !== null) pedido.set("factory", factory);
  // sem `trocando`: a tela não mostra o dado de outro período ou factory
  const { data, falhou, tentar, certo } = useBusca<ContaDosBots>(`/api/bots?${pedido}`, aoVivo);

  const total = data?.total.proprio;
  const resumo: [string, Chave, string][] =
    data && total
      ? [
          ["bots", "Bots em uso", int(data.linhas.filter((l) => !semSessao(l.proprio)).length)],
          ["sessoes", "Sessões", semSessao(total) ? t(NO_DATA) : int(total.sessoes)],
          ["tokens", "Tokens", int(total.tokens && soma(Object.values(total.tokens)))],
          ["custo", "Custo ≈ US$", usd(total.nanoUsd, total.semPreco)],
        ]
      : [];

  return (
    <main className="page bots">
      <div className="ao-cab">
        <AoVivo dados={certo} />
      </div>
      {!data ? (
        falhou ? (
          <Estado tipo="erro" acao={{ rotulo: t("Tentar de novo"), onClick: tentar }} />
        ) : (
          <Estado tipo="carregando" linhas={5} />
        )
      ) : (
        <>
          {!data.orcaLido && <p className="bots-aviso">{t("Cadastro dos bots não lido: aparecem só os que têm sessão.")}</p>}
          <dl className="bots-resumo" aria-label={t("Totais dos bots")}>
            {resumo.map(([chave, rotulo, valor]) => (
              <div key={chave} className="card" data-numero={chave}>
                <dt>{t(rotulo)}</dt>
                <dd>{valor}</dd>
              </div>
            ))}
          </dl>
          <p className="bots-nota">{t("Custo é estimativa em equivalente de API, não é cobrança.")}</p>
          {data.linhas.length === 0 ? (
            <Estado tipo="vazio" texto={t("Nenhum bot neste período.")} />
          ) : (
            <div className="bots-lista">
              <table aria-label={t("Lista dos bots")}>
                <thead>
                  <tr>
                    {COLUNAS.map(([col, rotulo]) => (
                      <th key={col} scope="col" data-col={col}>
                        {t(rotulo)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {data.linhas.map((linha) => (
                    <tr key={linha.nome} data-bot={linha.nome}>
                      <th scope="row">{linha.nome}</th>
                      <Celulas linha={linha} />
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </main>
  );
}
