"use client";
import "./desempenho-ciclo.css";
import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { decimal, NOME_DA_CAUSA, tempo } from "./Desempenho";
import { dataCurta, int } from "./format";
import { Sigla, type Chaves } from "./Sigla";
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
/** Diz se a lição entra no filtro escolhido. */
export const mostra = (l: LinhaLicao, filtro: Filtro) => filtro === "todas" || (filtro === "trava" ? l.forma === "trava" : l.leitura === filtro);

const TRACOS = {
  volta: (
    <>
      <path d="M20 11a8 8 0 1 0-2.3 6.3" />
      <path d="M20 4v7h-7" />
    </>
  ),
  cedo: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </>
  ),
  sim: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  texto: <path d="M5 6h14M5 12h14M5 18h8" />,
  trava: (
    <>
      <rect x="5" y="11" width="14" height="9" rx="2" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </>
  ),
  seta: <path d="m6 9 6 6 6-6" />,
};
/** Os desenhos das Lições, das Causas e da faixa. */
export function Desenho({ nome, lado }: { nome: keyof typeof TRACOS; lado: number }) {
  return (
    <svg className="al-desenho" data-desenho={nome} width={lado} height={lado} viewBox="0 0 24 24" aria-hidden="true">
      {TRACOS[nome]}
    </svg>
  );
}

type Leitura = LinhaLicao["leitura"];
const SELO: Record<Leitura, Chave> = { voltou: "o erro voltou", cedo: "cedo para dizer", "nao-voltou": "não voltou", ajudou: "ajudou" };
export const DESENHO_DA_LEITURA = { voltou: "volta", cedo: "cedo", "nao-voltou": "sim", ajudou: "sim" } as const satisfies Record<Leitura, string>;
const VAZIO: Partial<Record<Filtro, [Chave, Chave]>> = {
  ajudou: ["Nenhuma lição tem prova de que ajudou ainda.", "A conta pede 15 tarefas de cada lado e menos tarefas com o erro do que antes, acima do que o acaso explica."],
  trava: ["Nenhuma lição virou trava ainda.", "Trava é a conferência que recusa o erro antes de gastar. Hoje toda lição depende de alguém ler."],
};

/** Chave que identifica a lição na lista. */
const chaveDe = (l: LinhaLicao) => `${l.causa}-${l.tarefa}-${l.desde}`;
/** Percentual de tarefas com o erro, de um lado; sem tarefa, 0. */
const pct = (lado: LinhaLicao["antes"]) => (lado.de ? Math.round((lado.com * 100) / lado.de) : 0);
/** Com menos de 5 tarefas, só a contagem: sem percentual nem barra, e fora da escala. */
const temBarra = (lado: LinhaLicao["antes"]) => lado.de >= 5;
/** Só o dia de uma data ISO. */
const dia = (iso: string) => dataCurta(iso).split(" ")[0]!;

/** A linha aberta: onde o erro voltou e o que se sabe da lição. */
function Detalhe({ l, siglas, id, destino }: { l: LinhaLicao; siglas: Chaves; id: string; destino: (tarefa: number) => string }) {
  const voltas = l.voltouEm.length;
  const custou = l.voltouEm.reduce((s, v) => s + v.minutos, 0);
  const numero = /(?<!\d)\d{3}(?!\d)/.exec(l.onde)?.[0];
  const { minutos: antes } = l.antes;
  const { minutos: depois } = l.depois;
  return (
    <div className="al-det" id={id}>
      <section>
        <h3>{voltas === 0 ? t("Ainda não voltou") : t(voltas === 1 ? "Voltou em {n} tarefa" : "Voltou em {n} tarefas", { n: int(voltas) })}</h3>
        {voltas === 0 ? (
          <p>
            {l.depois.de === 0
              ? t("Nenhuma tarefa começou depois desta lição. A conta precisa de 15.")
              : t(l.depois.de === 1 ? "Só {n} tarefa começou depois desta lição. A conta precisa de 15." : "Só {n} tarefas começaram depois desta lição. A conta precisa de 15.", { n: int(l.depois.de) })}
          </p>
        ) : (
          <ul>
            {l.voltouEm.map((v) => (
              <li key={v.tarefa}>
                <Sigla numero={v.tarefa} chave={siglas[v.tarefa]} />
                <a href={destino(v.tarefa)}>{siglas[v.tarefa] ? v.titulo : `${v.tarefa} · ${v.titulo}`}</a>
                <span>{tempo(v.minutos)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section>
        <h3>{t("Sobre a lição")}</h3>
        <dl>
          <dt>{t("Guardada em")}</dt>
          <dd>{numero ? t("lição {n} da Factory", { n: numero }) : t("skill de lições da Factory")}</dd>
          <dt>{t("Escrita em")}</dt>
          <dd>{l.tarefa ? t("{data}, pela tarefa {n}", { data: dataCurta(l.desde), n: l.tarefa }) : dataCurta(l.desde)}</dd>
          {voltas > 0 && (
            <>
              <dt>{t("Custou desde então")}</dt>
              <dd>{t(voltas === 1 ? "{tempo}, somando a tarefa" : "{tempo}, somando as {n} tarefas", { tempo: tempo(custou), n: int(voltas) })}</dd>
            </>
          )}
          {antes !== null && depois !== null && (
            <>
              <dt>{t("Minutos por tarefa")}</dt>
              <dd>{t("{n} antes, {m} depois", { n: decimal(antes, 1), m: decimal(depois, 1) })}</dd>
            </>
          )}
          {voltas >= 2 && l.forma !== "trava" && (
            <>
              <dt>{t("O que falta")}</dt>
              <dd>{t("virar trava, para barrar antes de gastar")}</dd>
            </>
          )}
        </dl>
      </section>
    </div>
  );
}

/** Visão Lições: antes e depois de cada lição, com a leitura; sem lição, explica o porquê. */
export function DesempenhoLicoes({ licoes, siglas, filtro, quantas }: { licoes: LinhaLicao[]; siglas: Chaves; filtro: Filtro; quantas: number }) {
  const params = useSearchParams();
  const [todas, setTodas] = useState(false);
  const [aberta, setAberta] = useState<string | null>(null);
  // a mesma escala em todas as linhas, também nas que o filtro esconde
  const maior = Math.max(0, ...licoes.flatMap((l) => [l.antes, l.depois]).filter(temBarra).map(pct));
  // a ordem é a da rota
  const lista = licoes.filter((l) => mostra(l, filtro));
  const vistas = todas ? lista : lista.slice(0, quantas);
  /** Endereço da visão Tarefas já na tarefa pedida. */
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
        <span>{t("Lição")}</span>
        <span className="al-col-tag">{t("Entrou como")}</span>
        <span className="al-escala">
          <span>{t("Tarefas com esse erro")}</span>
          <span>0</span>
          <span>{`${maior}%`}</span>
        </span>
        <span>{t("Leitura")}</span>
        <span />
      </div>
      <ul>
        {vistas.map((l, i) => {
          const chave = chaveDe(l);
          const abriu = aberta === chave;
          const nome = t(NOME_DA_CAUSA[l.causa]);
          const leitura: Leitura = l.depois.de === 0 ? "cedo" : l.leitura;
          const forma = l.forma === "trava" ? "trava" : "texto";
          const ultima = l.voltouEm.map((v) => v.fim).sort().at(-1);
          /** Abre ou fecha a lição. */
          const alterna = () => setAberta(abriu ? null : chave);
          return (
            <li
              key={chave}
              className="al-lin"
              data-licao-i={i}
              data-aberta={abriu || undefined}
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
                <span data-forma={forma}>
                  <Desenho nome={forma} lado={12} />
                  {t(forma === "trava" ? "trava" : "só texto")}
                </span>
                <small>{t("desde {data}", { data: dia(l.desde) })}</small>
              </div>
              <div className="al-ad">
                {(["antes", "depois"] as const).flatMap((quando) => {
                  const lado = l[quando];
                  return [
                    <span key={quando} className="al-quando" data-lado={quando}>
                      {t(quando)}
                    </span>,
                    <span key={`${quando}-valor`} className="al-valor" data-lado={quando}>
                      {lado.de === 0 ? (
                        t(quando === "antes" ? "não era medida" : "nenhuma ainda")
                      ) : (
                        <>
                          <b>{int(lado.com)}</b> {t("de {n}", { n: int(lado.de) })}
                          {temBarra(lado) && ` · ${pct(lado)}%`}
                        </>
                      )}
                    </span>,
                    <span key={`${quando}-barra`} className={`desempenho-barra ${quando}${temBarra(lado) ? "" : " sem"}`} aria-hidden="true">
                      {temBarra(lado) && <i style={{ width: `${maior ? (pct(lado) * 100) / maior : 0}%`, minWidth: lado.com > 0 ? 2 : 0 }} />}
                    </span>,
                  ];
                })}
              </div>
              <div className="al-selo">
                <span data-leitura={leitura}>
                  <Desenho nome={DESENHO_DA_LEITURA[leitura]} lado={12} />
                  {t(SELO[leitura])}
                </span>
                {leitura === "voltou" && ultima !== undefined && <small>{t("última vez em {data}", { data: dia(ultima) })}</small>}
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
                <Desenho nome="seta" lado={18} />
              </button>
              {abriu && <Detalhe l={l} siglas={siglas} id={`al-det-${i}`} destino={destino} />}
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
