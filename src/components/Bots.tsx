"use client";
import "./bots.css";
import { useEffect, useState, type ReactNode } from "react";
import { AoVivo } from "./AoVivo";
import { BotGaveta } from "./BotGaveta";
import { useCaminho } from "./Caminho";
import { useBusca, useLiveCalmo } from "./data";
import { Estado } from "./Estado";
import { useFactory, usePeriodo } from "./FactoryNoTopo";
import { contagem, dataCurta, int, modeloCurto, NO_DATA, resumido, usd } from "./format";
import { useIdioma } from "./Idioma";
import { ordenaBots, tresFerramentas, type Ordem } from "@/lib/bots-tela";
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
/** Verdadeiro quando o bot não tem sessão nem chamada de modelo. */
const semSessao = (g: LinhaDoBot["proprio"]) => g.sessoes === 0 && g.chamadasModelo === 0;

/** Lista de uma célula; sem nada, "sem dado". */
const itens = (lista: ReactNode[]) => (lista.length ? <ul>{lista}</ul> : t(NO_DATA));
/** Texto corrido: os nomes separados por vírgula e, se sobra, "e mais N"; sem nada, "sem dado". */
const corrido = (nomes: string[], sobra: number) =>
  nomes.length ? [nomes.join(", "), sobra > 0 ? t("e mais {n}", { n: int(sobra) }) : ""].filter(Boolean).join(" ") : t(NO_DATA);

/** O custo nunca quebra; a nota de parcial vai à parte. */
const custo = (nano: number | null, semPreco: number) => (
  <>
    <span className="bots-valor">{usd(nano)}</span>
    {nano !== null && semPreco > 0 && <span className="bots-parcial">{t("parcial ({n} sem dado)", { n: semPreco })}</span>}
  </>
);

/** Células de uma linha da tabela de bots: projetos, ferramentas, modelos e gasto; lista vazia mostra que falta o dado e parte sem preço vem marcada. */
function Celulas({ linha }: { linha: LinhaDoBot }) {
  const { proprio, onde, ferramentas, modelos } = linha;
  const projetos = onde.slice(0, 2).map((o) => (o.inferidos > 0 ? `${o.projeto} (${contagem(o.inferidos, "{n} deduzido", "{n} deduzidos")})` : o.projeto));
  const como = tresFerramentas(ferramentas);
  const nomesDeModelo = modelos.flatMap((m) => (m.modelo === null ? [] : [m.modelo]));
  const vistos = nomesDeModelo.slice(0, nomesDeModelo.length > 3 ? 2 : 3);
  const linhasDeModelo = vistos.map((m) => (
    <li key={m}>
      <b>{modeloCurto(m)}</b>
    </li>
  ));
  if (nomesDeModelo.length > vistos.length) linhasDeModelo.push(<li key="mais">{t("e mais {n}", { n: int(nomesDeModelo.length - vistos.length) })}</li>);
  const { tokens } = proprio;
  const partes: [Chave, number | null][] = tokens
    ? [
        ["entrada", tokens.input],
        ["saída", tokens.output],
        ["cache", soma([tokens.cacheRead, tokens.cacheWriteShort, tokens.cacheWriteLong])],
      ]
    : [];
  const celulas: Record<string, ReactNode> = {
    onde: corrido(projetos, onde.length - projetos.length),
    como: corrido(como.nomes, como.sobra),
    modelos: itens(linhasDeModelo),
    tokens: itens(
      partes.map(([rotulo, valor]) => (
        <li key={rotulo}>
          {t(rotulo)} <span className="bots-num">{int(valor)}</span>
        </li>
      )),
    ),
    custo: custo(proprio.nanoUsd, proprio.semPreco),
    sessoes: semSessao(proprio) ? t(NO_DATA) : int(proprio.sessoes),
    ultima: dataCurta(linha.ultimaVez),
  };
  return COLUNAS.slice(1).map(([col, rotulo]) => (
    <td key={col} data-col={col} data-rotulo={t(rotulo)}>
      <div>{celulas[col]}</div>
    </td>
  ));
}

const ORDENAVEIS: Record<string, Ordem["campo"]> = { custo: "custo", sessoes: "sessoes", ultima: "ultima" };

/** A página /bots: quatro números e uma linha por bot; começa pelo maior custo. Só lê `/api/bots`. */
export function Bots() {
  useIdioma();
  const { mostraTitulo } = useCaminho();
  useEffect(() => {
    mostraTitulo("Bots");
    return () => mostraTitulo(null);
  }, [mostraTitulo]);
  const { p, de, ate } = usePeriodo().escolha;
  const factory = useFactory();
  const [ordem, setOrdem] = useState<Ordem>({ campo: "custo", sentido: "descending" });
  const [aberto, setAberto] = useState<string | null>(null);
  const aoVivo = useLiveCalmo(30_000);
  const pedido = new URLSearchParams({ period: p });
  if (p === "intervalo" && de && ate) {
    pedido.set("from", de);
    pedido.set("to", ate);
  }
  if (factory !== null) pedido.set("factory", factory);
  // sem `trocando`: a tela não mostra o dado de outro período ou factory
  const { data, falhou, tentar, certo } = useBusca<ContaDosBots>(`/api/bots?${pedido}`, aoVivo);

  const linhaAberta = data?.linhas.find((l) => l.nome === aberto);
  const total = data?.total.proprio;
  const totalDeTokens = total?.tokens ? soma(Object.values(total.tokens)) : null;
  const resumo: [string, Chave, ReactNode][] =
    data && total
      ? [
          ["bots", "Bots em uso", int(data.linhas.filter((l) => !semSessao(l.proprio)).length)],
          ["sessoes", "Sessões", semSessao(total) ? t(NO_DATA) : int(total.sessoes)],
          [
            "tokens",
            "Tokens",
            <>
              <span className="bots-longo">{int(totalDeTokens)}</span>
              <span className="bots-curto">{resumido(totalDeTokens)}</span>
            </>,
          ],
          ["custo", "Custo ≈ US$", custo(total.nanoUsd, total.semPreco)],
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
                <dd aria-label={chave === "tokens" ? int(totalDeTokens) : undefined}>{valor}</dd>
              </div>
            ))}
          </dl>
          <p className="bots-nota">{t("Custo é estimativa em equivalente de API, não é cobrança.")}</p>
          <p className="bots-nota bots-legenda">{t("Deduzido: a ligação do bot com o agente foi deduzida, não declarada; o nome do projeto vem da pasta.")}</p>
          {data.linhas.length === 0 ? (
            <Estado tipo="vazio" texto={t("Nenhum bot neste período.")} />
          ) : (
            <div className="bots-lista">
              <table aria-label={t("Lista dos bots")}>
                <thead>
                  <tr>
                    {COLUNAS.map(([col, rotulo]) => {
                      const campo = ORDENAVEIS[col];
                      const ativa = campo === ordem.campo;
                      return (
                        <th key={col} scope="col" data-col={col} aria-sort={ativa ? ordem.sentido : undefined}>
                          {campo ? (
                            <button type="button" onClick={() => setOrdem({ campo, sentido: ativa && ordem.sentido === "descending" ? "ascending" : "descending" })}>
                              {t(rotulo)}{" "}
                              <span className="bots-seta" aria-hidden="true">
                                {!ativa ? "↕" : ordem.sentido === "descending" ? "▼" : "▲"}
                              </span>
                            </button>
                          ) : (
                            t(rotulo)
                          )}
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody>
                  {ordenaBots(data.linhas, ordem).map((linha) => (
                    <tr key={linha.nome} data-bot={linha.nome}>
                      <th scope="row">
                        <button type="button" className="bots-nome" aria-haspopup="dialog" onClick={() => setAberto(linha.nome)}>
                          {linha.nome}
                        </button>
                      </th>
                      <Celulas linha={linha} />
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
      {linhaAberta && <BotGaveta key={linhaAberta.nome} linha={linhaAberta} aoFechar={() => setAberto(null)} />}
    </main>
  );
}
