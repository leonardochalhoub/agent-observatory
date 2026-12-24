"use client";
import "./desempenho-ciclo.css";
import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { NOME_DA_CAUSA, tempo } from "./Desempenho";
import { dataCurta, int } from "./format";
import { t, type Chave } from "@/lib/idioma";
import type { LinhaLicao } from "@/server/desempenho";

export const FILTROS = [
  ["todas", "Todas"],
  ["voltou", "O erro voltou"],
  ["cedo", "Cedo para dizer"],
  ["ajudou", "Ajudou"],
  ["trava", "Trava"],
] as const satisfies readonly (readonly [string, Chave])[];
export type Filtro = (typeof FILTROS)[number][0];

type Leitura = LinhaLicao["leitura"];
const ORDEM: Leitura[] = ["voltou", "cedo", "nao-voltou", "ajudou"];
const SELO: Record<Leitura, Chave> = { voltou: "o erro voltou", cedo: "cedo para dizer", "nao-voltou": "não voltou", ajudou: "ajudou" };
const VAZIO: Partial<Record<Filtro, [Chave, Chave]>> = {
  ajudou: ["Nenhuma lição tem prova de que ajudou ainda.", "A conta pede 15 tarefas de cada lado e menos tarefas com o erro do que antes, acima do que o acaso explica."],
  trava: ["Nenhuma lição virou trava ainda.", "Trava é a conferência que recusa o erro antes de gastar. Hoje toda lição depende de alguém ler."],
};

const custo = (l: LinhaLicao) => l.voltouEm.reduce((s, v) => s + v.minutos, 0);
/** A leitura, depois o que mais custou desde a lição; empate: mais tarefas depois. */
const ordena = (a: LinhaLicao, b: LinhaLicao) => ORDEM.indexOf(a.leitura) - ORDEM.indexOf(b.leitura) || custo(b) - custo(a) || b.depois.de - a.depois.de;
const chaveDe = (l: LinhaLicao) => `${l.causa}-${l.tarefa}-${l.desde}`;
const pct = (lado: LinhaLicao["antes"]) => (lado.de ? Math.round((lado.com * 100) / lado.de) : 0);
/** Só há comparação com os dois lados medidos: sem um deles, nada de percentual nem barra. */
const compara = (l: LinhaLicao) => l.antes.de > 0 && l.depois.de > 0;
const dia = (iso: string) => dataCurta(iso).split(" ")[0]!;

export function DesempenhoLicoes({ licoes, filtro, quantas }: { licoes: LinhaLicao[]; filtro: Filtro; quantas: number }) {
  const params = useSearchParams();
  const [todas, setTodas] = useState(false);
  const [aberta, setAberta] = useState<string | null>(null);
  // a mesma escala em todas as linhas, também nas que o filtro esconde
  const maior = Math.max(0, ...licoes.filter(compara).flatMap((l) => [pct(l.antes), pct(l.depois)]));
  const lista = licoes.filter((l) => filtro === "todas" || (filtro === "trava" ? l.forma === "trava" : l.leitura === filtro)).sort(ordena);
  const vistas = todas ? lista : lista.slice(0, quantas);
  const destino = (tarefa: number) => {
    const novo = new URLSearchParams(params.toString());
    novo.delete("visao");
    novo.delete("licao");
    novo.set("tarefa", String(tarefa));
    return `/desempenho?${novo}`;
  };
  const escala = t("Barras de 0 a {max}.", { max: `${maior}%` });
  if (lista.length === 0) {
    const [titulo, texto] =
      licoes.length === 0
        ? (["Ainda não há lição escrita.", "Quando houver, ela aparece aqui com os minutos antes e depois."] as const)
        : (VAZIO[filtro] ?? (["Nenhuma lição com essa leitura agora.", null] as const));
    return (
      <section className="desempenho-caixa">
        <div className="desempenho-vazio">
          <b>{t(titulo)}</b>
          {texto && t(texto)}
        </div>
      </section>
    );
  }
  return (
    <section className="desempenho-caixa al-licoes">
      <div className="al-cab" aria-hidden="true">
        <span>{t("O que mudou")}</span>
        <span className="al-col-tag">{t("Entrou como")}</span>
        <span className="al-escala">{`0 … ${maior}%`}</span>
        <span>{t("Leitura")}</span>
        <span />
      </div>
      <ul>
        {vistas.map((l, i) => {
          const chave = chaveDe(l);
          const abriu = aberta === chave;
          const nome = t(NOME_DA_CAUSA[l.causa]);
          const leitura: Leitura = l.depois.de === 0 ? "cedo" : l.leitura;
          const alterna = () => setAberta(abriu ? null : chave);
          return (
            <li
              key={chave}
              className="al-lin"
              data-licao-i={i}
              onClick={(e) => {
                if (!(e.target as Element).closest("a, button, .al-det")) alterna();
              }}
              onKeyDown={(e) => {
                if (e.key !== "Escape" || !abriu) return;
                e.preventDefault();
                e.currentTarget.querySelector<HTMLElement>("button[aria-expanded]")?.focus();
                setAberta(null);
              }}
            >
              <div className="al-txt">
                <b>{nome}</b>
                <p>{l.licao}</p>
              </div>
              <div className="al-tag">
                <span data-forma={l.forma === "trava" ? "trava" : "texto"}>{t(l.forma === "trava" ? "trava" : "só texto")}</span>
                <small>{t("desde {data}", { data: dia(l.desde) })}</small>
              </div>
              <div className="al-ad">
                {(["antes", "depois"] as const).flatMap((quando) => {
                  const lado = l[quando];
                  return [
                    <span key={quando}>{t(quando)}</span>,
                    compara(l) ? (
                      <span key={`${quando}-barra`} className={`desempenho-barra ${quando}`} aria-hidden="true">
                        <i style={{ width: `${maior ? (pct(lado) * 100) / maior : 0}%`, minWidth: lado.com > 0 ? 2 : 0 }} />
                      </span>
                    ) : (
                      <span key={`${quando}-barra`} />
                    ),
                    <span key={`${quando}-valor`} className="al-valor">
                      {lado.de === 0
                        ? t(quando === "antes" ? "não era medida" : "nenhuma ainda")
                        : compara(l)
                          ? t("{n} de {m} · {pct}%", { n: int(lado.com), m: int(lado.de), pct: pct(lado) })
                          : t("voltou em {n} de {m}", { n: int(lado.com), m: int(lado.de) })}
                    </span>,
                  ];
                })}
              </div>
              <div className="al-selo">
                <span data-leitura={leitura}>{t(SELO[leitura])}</span>
                {leitura === "cedo" && <small>{t("{n} de 15 tarefas depois", { n: int(l.depois.de) })}</small>}
              </div>
              <button
                type="button"
                className="desempenho-abre"
                aria-expanded={abriu}
                aria-controls={abriu ? `al-det-${i}` : undefined}
                aria-label={nome}
                onClick={alterna}
              >
                <svg width="18" height="18" viewBox="0 0 12 12" aria-hidden="true">
                  <path d="M2.5 4.5 6 8l3.5-3.5" />
                </svg>
              </button>
              {abriu && (
                <div className="al-det" id={`al-det-${i}`}>
                  <dl>
                    <dt>{t("Guardada em")}</dt>
                    <dd>{l.onde}</dd>
                  </dl>
                  <h3>
                    {l.voltouEm.length === 0
                      ? t("Ainda não voltou")
                      : t(l.voltouEm.length === 1 ? "Voltou em {n} tarefa" : "Voltou em {n} tarefas", { n: int(l.voltouEm.length) })}
                  </h3>
                  <ul>
                    {l.voltouEm.map((v) => (
                      <li key={v.tarefa}>
                        <a href={destino(v.tarefa)}>{`${v.tarefa} · ${v.titulo}`}</a>
                        <span>{tempo(v.minutos)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <div className="al-pe">
        <p className="al-pe-escala">{escala}</p>
        <p>{t("Contam os últimos 6 meses. Antes e depois mostram o que mudou, não provam que a lição foi a causa.")}</p>
        {lista.length > quantas && (
          <button type="button" className="desempenho-todas" onClick={() => setTodas(!todas)}>
            {todas ? t("Ver menos") : t("Ver todas ({n})", { n: lista.length })}
          </button>
        )}
      </div>
    </section>
  );
}
