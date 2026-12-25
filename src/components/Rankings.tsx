"use client";
import "./agentes-rankings.css";
import { useId } from "react";
import type { LinhaDoAgente } from "@/server/agentes";
import { rotuloPapel } from "@/lib/agentes";
import { type Chave, t } from "@/lib/idioma";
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

/** Uma linha da tabela. Papel é grupo, não agente: o nome sai como texto. Especialidade abre o detalhe da linha dela. */
function Linha({ item, grupo, abrir }: { item: Item; grupo: Grupo; abrir: AbrirAgente }) {
  const rotulo = grupo === "papel" ? (rotuloPapel(item.chave) ?? t("sem dado")) : (item.chave ?? t("⚠ sem especialidade"));
  return (
    <tr className={item.chave === null ? "sem-especialidade" : undefined}>
      <td className="numero-col">{item.posicao === null ? t("sem posição") : int(item.posicao)}</td>
      <th scope="row">
        {grupo === "papel" ? (
          <span className="agente-nome">{rotulo}</span>
        ) : (
          <button type="button" className="agente-nome" onClick={(e) => abrir(item.linhas[0]!, e.currentTarget)}>
            {rotulo}
          </button>
        )}
        <span className="pequeno so-estreito">
          {t("Tokens")}: {int(item.tokens)}
        </span>
      </th>
      <td className="numero-col">{int(item.chamadas)}</td>
      <td className="numero-col so-largo">{int(item.tokens)}</td>
      <td className="numero-col">{usd(item.nanoUsd, item.semPreco)}</td>
    </tr>
  );
}

function Tabela({ titulo, grupo, itens, semEspecialidade, abrir }: { titulo: Chave; grupo: Grupo; itens: Item[]; semEspecialidade: number; abrir: AbrirAgente }) {
  return (
    <div className="ranking-caixa">
      <table className="ranking">
        <caption>{t(titulo)}</caption>
        <thead>
          <tr>
            <th scope="col">{t("Posição")}</th>
            <th scope="col">{t("Nome")}</th>
            <th scope="col" className="numero-col">
              {t("Chamadas")}
            </th>
            <th scope="col" className="numero-col so-largo">
              {t("Tokens")}
            </th>
            <th scope="col" className="numero-col">
              {t("Custo")}
            </th>
          </tr>
        </thead>
        <tbody>
          {itens.map((item) => (
            <Linha key={item.chave ?? "sem-especialidade"} item={item} grupo={grupo} abrir={abrir} />
          ))}
        </tbody>
      </table>
      {grupo === "worker" && semEspecialidade > 0 && (
        <p className="ranking-nota">
          {t("{texto}, sem posição", { texto: contagem(semEspecialidade, "{n} execução sem especialidade", "{n} execuções sem especialidade") })}
        </p>
      )}
    </div>
  );
}

/** A seção "Rankings" da página Agentes: três tabelas (papéis, supervisores e workers), a conta dos nunca chamados e a frase de abertura. */
export function Rankings({ linhas, abrir }: { linhas: LinhaDoAgente[]; abrir: AbrirAgente }) {
  useIdioma();
  const id = useId();
  const secoes = SECOES.map((s) => ({ ...s, r: ranking(linhas, s.grupo) }));
  // nunca chamado conta o mesmo em qualquer grupo: a seção usa a conta de papéis
  const { r: papeis } = secoes[0]!;
  return (
    <section className="rankings" aria-labelledby={`${id}-titulo`}>
      <h2 id={`${id}-titulo`}>{t("Rankings")}</h2>
      <p className="rankings-frase">{t("Quem foi chamado mais, por papel e por especialidade.")}</p>
      {papeis.itens.length === 0 ? (
        <p role="status">{t("Nenhum agente chamado neste período.")}</p>
      ) : (
        secoes.map(({ grupo, titulo, r }) => <Tabela key={grupo} titulo={titulo} grupo={grupo} itens={r.itens} semEspecialidade={r.semEspecialidade} abrir={abrir} />)
      )}
      {papeis.naoChamados > 0 && (
        <p className="ranking-fora">{t("Fora dos rankings: {texto}", { texto: contagem(papeis.naoChamados, "{n} nunca chamado", "{n} nunca chamados") })}</p>
      )}
    </section>
  );
}
