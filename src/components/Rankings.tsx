"use client";
import "./agentes-rankings.css";
import { useEffect, useId, useState } from "react";
import type { LinhaDoAgente } from "@/server/agentes";
import { abreviaTokens, rotuloPapel } from "@/lib/agentes";
import { IDIOMAS, type Chave, t } from "@/lib/idioma";
import { ranking, type Grupo, type Item } from "@/lib/rankings";
import { useIdioma } from "./Idioma";
import { contagem, int, usd } from "./format";

/** Abre o detalhe de uma linha; `origem` é o botão do nome, que recebe o foco quando o diálogo fecha. */
export type AbrirAgente = (linha: LinhaDoAgente, origem: HTMLElement) => void;

const SECOES: { grupo: Grupo; titulo: Chave }[] = [
  { grupo: "papel", titulo: "Papéis mais chamados" },
  { grupo: "supervisor", titulo: "Supervisores por especialidade" },
  { grupo: "worker", titulo: "Workers por especialidade" },
];

/** A medida que ordena os três rankings e aparece na linha: chamadas, tokens ou custo (R-6). */
export type Medida = "chamadas" | "tokens" | "custo";
const MEDIDAS: { medida: Medida; rotulo: Chave }[] = [
  { medida: "chamadas", rotulo: "Chamadas" },
  { medida: "tokens", rotulo: "Tokens" },
  { medida: "custo", rotulo: "Custo" },
];
/** Valor do item na medida escolhida; sem dado vai para o fim (-1). */
const valorDe = (i: Item, m: Medida): number => (m === "chamadas" ? i.chamadas : m === "tokens" ? (i.tokens ?? -1) : (i.nanoUsd ?? -1));

/** Uma linha: posição, nome (uma linha), barra do zero atrás do valor da medida escolhida. Três colunas, sem tokens e custo fixos. */
function Linha({ item, grupo, abrir, medida, maximo, posicao, un, local }: { item: Item; grupo: Grupo; abrir: AbrirAgente; medida: Medida; maximo: number; posicao: number | null; un: [string, string, string]; local: string }) {
  const rotulo = grupo === "papel" ? (rotuloPapel(item.chave) ?? t("sem dado")) : (item.chave ?? t("⚠ sem especialidade"));
  const v = valorDe(item, medida);
  const texto =
    medida === "chamadas"
      ? int(item.chamadas)
      : medida === "tokens"
        ? item.tokens === null
          ? t("sem dado")
          : abreviaTokens(item.tokens, un, local)
        : usd(item.nanoUsd, item.semPreco);
  const pct = v > 0 && maximo > 0 ? (v / maximo) * 100 : 0;
  return (
    <tr className={item.chave === null ? "sem-especialidade" : undefined}>
      {/* sem posição, o traço cabe na coluna estreita; o texto fica só para leitor de tela (B-5) */}
      <td className="pos">
        {posicao === null ? (
          <>
            <span aria-hidden="true">—</span>
            <span className="sr-only">{t("sem posição")}</span>
          </>
        ) : (
          int(posicao)
        )}
      </td>
      <th scope="row" className="nome-cel">
        {grupo === "papel" ? (
          <span className="agente-nome">{rotulo}</span>
        ) : (
          <button type="button" className="agente-nome" onClick={(e) => abrir(item.linhas[0]!, e.currentTarget)}>
            {rotulo}
          </button>
        )}
      </th>
      <td className="valor-cel">
        <span className="barra-trilho" aria-hidden="true">
          <span className="barra-preench" style={{ width: `${pct}%` }} />
        </span>
        <span className="valor-texto">{texto}</span>
      </td>
    </tr>
  );
}

/** A 390 px um ranking por vez e de 601 px para cima as três tabelas; a linha sem especialidade fica no fim, sem posição. */
const ESTREITO = "(max-width: 600px)";

/** Ranking de um grupo, com barra pela medida; quem não tem o dado fica sem posição. */
function Tabela({ titulo, grupo, itens, semEspecialidade, abrir, topo, estreito, ativo, expandido, aoExpandir, medida, un, local }: { titulo: Chave; grupo: Grupo; itens: Item[]; semEspecialidade: number; abrir: AbrirAgente; topo: number; estreito: boolean; ativo: boolean; expandido: boolean; aoExpandir: () => void; medida: Medida; un: [string, string, string]; local: string }) {
  // sem posição: a linha sem especialidade e a que não tem o dado da medida escolhida (tokens ou custo nulos); vão para o fim e não contam no topo
  /** Diz se o item tem o dado para ganhar posição. */
  const temPosicao = (i: Item) => i.chave !== null && (medida === "tokens" ? i.tokens !== null : medida === "custo" ? i.nanoUsd !== null : true);
  const ordenados = itens.filter(temPosicao).sort((a, b) => valorDe(b, medida) - valorDe(a, medida));
  const posicionados = ordenados.map((i, n) => ({ ...i, posicao: n + 1 }));
  const sem = itens.filter((i) => !temPosicao(i));
  // a 390 px (três linhas no topo) uma linha escondida sozinha não ganha botão: as quatro aparecem (B-6); no desktop, qualquer linha escondida tem botão
  const escondidas = posicionados.length - topo;
  const botao = escondidas >= (estreito ? 2 : 1);
  const mostrados = expandido || !botao ? posicionados : posicionados.slice(0, topo);
  const maximo = Math.max(0, ...posicionados.map((i) => valorDe(i, medida)));
  const rotuloMedida = t(MEDIDAS.find((m) => m.medida === medida)!.rotulo);
  return (
    <div className="ranking-caixa" data-ativo={ativo ? "true" : "false"}>
      <table className="ranking">
        <caption>{t(titulo)}</caption>
        {/* a largura das colunas vem daqui: o cabeçalho é só para leitor de tela e não dá a medida à tabela fixa */}
        <colgroup>
          <col className="col-pos" />
          <col />
          <col className="col-valor" />
        </colgroup>
        <thead>
          <tr>
            <th scope="col" className="sr-only">
              {t("Posição")}
            </th>
            <th scope="col" className="sr-only">
              {t("Nome")}
            </th>
            <th scope="col" className="sr-only">
              {rotuloMedida}
            </th>
          </tr>
        </thead>
        <tbody>
          {mostrados.map((item) => (
            <Linha key={item.chave ?? "sem-especialidade"} item={item} grupo={grupo} abrir={abrir} medida={medida} maximo={maximo} posicao={item.posicao} un={un} local={local} />
          ))}
          {sem.map((item) => (
            <Linha key={item.chave ?? "sem-especialidade"} item={item} grupo={grupo} abrir={abrir} medida={medida} maximo={maximo} posicao={null} un={un} local={local} />
          ))}
        </tbody>
      </table>
      {botao && (
        <button type="button" className="ver-todos" onClick={aoExpandir}>
          {expandido ? t("Recolher") : t("Ver todos ({n})", { n: int(posicionados.length) })}
        </button>
      )}
      {grupo === "worker" && semEspecialidade > 0 && (
        <p className="ranking-nota">
          {t("{texto}, sem posição", { texto: contagem(semEspecialidade, "{n} execução sem especialidade", "{n} execuções sem especialidade") })}
        </p>
      )}
    </div>
  );
}

/** A seção "Rankings" da página Agentes: o seletor de medida, as três tabelas e a conta dos nunca chamados. */
export function Rankings({ linhas, abrir }: { linhas: LinhaDoAgente[]; abrir: AbrirAgente }) {
  const { idioma } = useIdioma();
  const id = useId();
  const [estreito, setEstreito] = useState(false);
  const [escolhido, setEscolhido] = useState<Grupo>("papel");
  const [medida, setMedida] = useState<Medida>("chamadas");
  const [expandidos, setExpandidos] = useState<Record<Grupo, boolean>>({ papel: false, supervisor: false, worker: false });
  useEffect(() => {
    const m = window.matchMedia(ESTREITO);
    /** Acompanha se a tela está estreita. */
    const ler = () => setEstreito(m.matches);
    ler();
    m.addEventListener("change", ler);
    return () => m.removeEventListener("change", ler);
  }, []);
  const secoes = SECOES.map((s) => ({ ...s, r: ranking(linhas, s.grupo) }));
  // nunca chamado conta o mesmo em qualquer grupo: a seção usa a conta de papéis
  const { r: papeis } = secoes[0]!;
  const un: [string, string, string] = [t("mil"), t("mi"), t("bi")];
  const local = IDIOMAS[idioma].lang;
  return (
    <section className="rankings" aria-labelledby={`${id}-titulo`}>
      <h2 id={`${id}-titulo`} className="sr-only">
        {t("Rankings")}
      </h2>
      {papeis.itens.length === 0 ? (
        <p role="status">{t("Nenhum agente chamado neste período.")}</p>
      ) : (
        <>
          <div className="rankings-medida" role="group" aria-label={t("Medir por")}>
            {MEDIDAS.map(({ medida: m, rotulo }) => (
              <button key={m} type="button" aria-pressed={medida === m} onClick={() => setMedida(m)}>
                {t(rotulo)}
              </button>
            ))}
          </div>
          <div className="rankings-seletor" role="group" aria-label={t("Rankings")}>
            {secoes.map(({ grupo, titulo }) => (
              <button key={grupo} type="button" aria-pressed={escolhido === grupo} onClick={() => setEscolhido(grupo)}>
                {t(titulo)}
              </button>
            ))}
          </div>
          <div className="rankings-caixas">
            {secoes.map(({ grupo, titulo, r }) => (
              <Tabela
                key={grupo}
                titulo={titulo}
                grupo={grupo}
                itens={r.itens}
                semEspecialidade={r.semEspecialidade}
                abrir={abrir}
                topo={estreito ? 3 : 5}
                estreito={estreito}
                ativo={!estreito || escolhido === grupo}
                expandido={expandidos[grupo]}
                aoExpandir={() => setExpandidos((e) => ({ ...e, [grupo]: !e[grupo] }))}
                medida={medida}
                un={un}
                local={local}
              />
            ))}
          </div>
        </>
      )}
      {papeis.naoChamados > 0 && (
        <p className="ranking-fora">{t("Fora dos rankings: {texto}", { texto: contagem(papeis.naoChamados, "{n} nunca chamado", "{n} nunca chamados") })}</p>
      )}
    </section>
  );
}
