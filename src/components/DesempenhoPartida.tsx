"use client";
import "./desempenho-partida.css";
import { useState } from "react";
import { tempo } from "./Desempenho";
import { dataCurta, int, modeloCurto } from "./format";
import { t, type Chave } from "@/lib/idioma";
import type { LinhaPartida, Partida } from "@/server/partida";

const TIPO = new Map<string, Chave>([["tela", "Tela"], ["dado", "Dado"], ["banco", "Banco"], ["ferramenta", "Ferramenta"], ["texto", "Texto"]]);
const TAMANHO = new Map<string, Chave>(Object.entries({ XS: "mínima", S: "pequena", M: "média" } as const));

/** As linhas que a tela mostra: só tipo conhecido, do que mais aparece ao que menos. */
export function linhasDaPartida(linhas: LinhaPartida[]): LinhaPartida[] {
  return linhas
    .filter(({ grupo }) => {
      const [tipo = "", tamanho = ""] = grupo.split("-");
      return TIPO.has(tipo) && TAMANHO.has(tamanho) && grupo === `${tipo}-${tamanho}`;
    })
    .sort((a, b) => b.partes - a.partes || (a.grupo < b.grupo ? -1 : 1));
}

/** Só o dia de uma data ISO. */
const dia = (iso: string) => dataCurta(iso).split(" ")[0]!;

/** Frase da receita do tipo (em teste, saiu ou ganho); em uso sem queda medida, nada. */
function fraseDaReceita(r: NonNullable<LinhaPartida["receita"]>): string | null {
  const data = dia(r.desde);
  if (r.estado === "em-teste") return t("em teste desde {data}: {n} com ela, {m} sem", { data, n: int(r.com), m: int(r.sem) });
  if (r.estado === "saiu") return t("saiu em {data}: {motivo}", { data, motivo: r.motivo ?? t("não registrado") });
  // em uso sem queda medida não é ganho
  return r.quedaMin === null ? null : t("desde {data}, {tempo} a menos", { data, tempo: tempo(r.quedaMin) });
}

/** Linha de um tipo de trabalho: modelo inicial, aceite e tempos; o que falta aparece como não registrado. */
function Linha({ l, maximo }: { l: LinhaPartida; maximo: number }) {
  const [aberta, setAberta] = useState(false);
  const [tipo = "", tamanho = ""] = l.grupo.split("-");
  const frase = l.receita && fraseDaReceita(l.receita);
  const licao = l.receita?.licao ?? null;
  const id = `partida-licao-${l.grupo}`;
  /** Largura em % de um tempo sobre o maior. */
  const pct = (min: number) => `${maximo ? (min * 100) / maximo : 0}%`;
  /** Minutos por extenso, ou "não registrado". */
  const minutos = (min: number | null) => (min === null ? t("não registrado") : tempo(min));
  return (
    <tr
      className="ap-lin"
      data-testid="partida-linha"
      data-grupo={l.grupo}
      onKeyDown={(e) => {
        if (e.key !== "Escape" || !aberta) return;
        e.preventDefault();
        e.currentTarget.querySelector<HTMLElement>("button")?.focus();
        setAberta(false);
      }}
    >
      <td className="ap-tipo">
        <b data-testid="partida-tipo">{`${t(TIPO.get(tipo)!)}, ${t(TAMANHO.get(tamanho)!)}`}</b>
        {frase &&
          (licao === null ? (
            <span className="ap-rec" data-testid="partida-receita">{frase}</span>
          ) : (
            <button type="button" className="ap-rec" data-testid="partida-receita" aria-expanded={aberta} aria-controls={aberta ? id : undefined} onClick={() => setAberta(!aberta)}>
              {frase}
              <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
                <path d="M2.5 4.5 6 8l3.5-3.5" />
              </svg>
            </button>
          ))}
      </td>
      <td className="ap-modelo">
        <span className="ap-cel">{t("Começa com")}</span>
        <span data-testid="partida-modelo" title={t("{n} de {m} primeiras rodadas", { n: int(l.vezes), m: int(l.partes) })}>
          {l.modelo === null ? (
            t("não registrado")
          ) : (
            <>
              <b>{modeloCurto(l.modelo)}</b> {l.esforco}
            </>
          )}
        </span>
      </td>
      <td className="ap-num ap-partes">
        <span className="ap-cel">{t("Partes feitas")}</span>
        <span data-testid="partida-partes">{int(l.partes)}</span>
      </td>
      <td className="ap-num ap-primeira">
        <span className="ap-cel">{t("Aceitas na 1ª tentativa")}</span>
        <span data-testid="partida-primeira">{`${Math.round((l.primeira * 100) / l.partes)}%`}</span>
      </td>
      <td className="ap-tempo">
        <span className="ap-barra" data-testid="partida-barra" aria-hidden="true">
          {l.oitoMin !== null && <i style={{ width: pct(l.oitoMin) }} />}
          {l.metadeMin !== null && <u style={{ left: pct(l.metadeMin) }} />}
        </span>
        <span className="ap-valores">
          <span>
            {t("metade em")} <b data-testid="partida-metade">{minutos(l.metadeMin)}</b>
          </span>
          <span>
            {t("8 de 10 em")} <b data-testid="partida-oito">{minutos(l.oitoMin)}</b>
          </span>
        </span>
      </td>
      {aberta && (
        <td className="ap-licao" id={id}>
          <b>{t("Lição")}</b> <span data-testid="partida-licao">{licao}</span>
        </td>
      )}
    </tr>
  );
}

/** Visão Ponto de partida: tabela por tipo de trabalho; sem 8 partes, avisa. */
export function DesempenhoPartida({ partida }: { partida: Partida | undefined }) {
  const linhas = linhasDaPartida(partida?.linhas ?? []);
  const maximo = Math.max(0, ...linhas.map((l) => l.oitoMin ?? 0));
  return (
    <section className="desempenho-caixa ap-caixa" data-testid="partida-tabela">
      {linhas.length === 0 ? (
        <p className="desempenho-vazio" data-testid="partida-vazio">{t("Nenhum tipo de trabalho tem 8 partes neste período.")}</p>
      ) : (
        <table className="ap-tabela">
          <thead>
            <tr data-testid="partida-cabecalho">
              <th scope="col">{t("Tipo de trabalho")}</th>
              <th scope="col">{t("Começa com")}</th>
              <th scope="col" className="ap-num">{t("Partes feitas")}</th>
              <th scope="col" className="ap-num">{t("Aceitas na 1ª tentativa")}</th>
              <th scope="col" className="ap-th-tempo">
                {t("Tempo até ficar pronta")}
                <small>{`${t("metade em")} · ${t("8 de 10 em")}`}</small>
              </th>
            </tr>
          </thead>
          <tbody>
            {linhas.map((l) => (
              <Linha key={l.grupo} l={l} maximo={maximo} />
            ))}
          </tbody>
        </table>
      )}
      <div className="ap-pe">
        {linhas.length > 0 && (
          <>
            <p data-testid="partida-nota">{t("Modelo do WORKER na primeira rodada do tipo: o que trabalhou de verdade.")}</p>
            <p data-testid="partida-rodape">{t("Barras de 0 a {max} min, contando as partes refeitas e sem a espera por vaga.", { max: int(maximo) })}</p>
          </>
        )}
        {!!partida?.fora && <p data-testid="partida-fora">{t("{n} partes de antes ficaram fora: a Factory ainda não gravava o tipo.", { n: int(partida.fora) })}</p>}
      </div>
    </section>
  );
}
