"use client";
import "./desempenho-causas.css";
import { useRef } from "react";
import { useSearchParams } from "next/navigation";
import { EXPLICA_CAUSA, NOME_DA_CAUSA, estreito } from "./Desempenho";
import { int } from "./format";
import { t } from "@/lib/idioma";
import { curto } from "@/lib/indicadores";
import type { Causa, Desempenho as Resposta, Linha, LinhaCausa } from "@/server/desempenho";

/** "nada" é a linha dos minutos sem explicação, que a rota não manda como causa. */
export type ChaveDaCausa = Causa | "nada";
export interface LinhaDaCausa {
  causa: ChaveDaCausa;
  minutos: number;
  parte: number;
  tarefas: { tarefa: number; titulo: string; minutos: number }[];
}

/** As causas da rota e, no fim, o que passou do previsto sem causa (do mesmo conjunto dos quatro números). */
export function linhasDasCausas(causas: LinhaCausa[], tarefas: Linha[], base: Resposta["numeros"]["base"]): LinhaDaCausa[] {
  const linhas: LinhaDaCausa[] = causas.map((c) => ({
    causa: c.causa,
    minutos: c.minutos,
    parte: c.parte,
    tarefas: c.tarefas.flatMap((n) => {
      const l = tarefas.find((x) => x.tarefa === n);
      const minutos = l?.causas.find((x) => x.causa === c.causa)?.minutos;
      return l && minutos !== undefined ? [{ tarefa: n, titulo: l.titulo, minutos }] : [];
    }),
  }));
  const passadas = tarefas.filter((l) => !l.aberta && (l.resultado === "passou" || l.resultado === "muito-acima") && (base !== "antes" || l.quando === "antes"));
  const sem = passadas
    .flatMap((l) => (l.semExplicacaoMin ? [{ tarefa: l.tarefa, titulo: l.titulo, minutos: l.semExplicacaoMin }] : []))
    .sort((a, b) => b.minutos - a.minutos);
  if (sem.length) {
    const minutos = sem.reduce((s, l) => s + l.minutos, 0);
    const excesso = passadas.reduce((s, l) => s + l.realMin - (l.previstoMin ?? 0), 0);
    linhas.push({ causa: "nada", minutos, parte: minutos / excesso, tarefas: sem });
  }
  return linhas;
}

const porCento = (parte: number) => {
  const pct = Math.round(parte * 100);
  return pct === 0 && parte > 0 ? "<1%" : `${pct}%`;
};

export function DesempenhoCausas({ linhas, aberta, abre }: { linhas: LinhaDaCausa[]; aberta: ChaveDaCausa | null; abre: (causa: ChaveDaCausa | null) => void }) {
  const params = useSearchParams();
  const corpo = useRef<HTMLTableSectionElement>(null);
  const maior = Math.max(0, ...linhas.map((l) => l.minutos));
  const destino = (tarefa: number) => {
    const novo = new URLSearchParams(params.toString());
    novo.delete("visao");
    novo.set("tarefa", String(tarefa));
    return `/desempenho?${novo}`;
  };
  const tecla = (e: React.KeyboardEvent) => {
    const tr = (e.target as HTMLElement).closest("tr");
    if (e.key !== "Escape" || aberta === null || (tr?.dataset.causa ?? tr?.dataset.detalhe) !== aberta) return;
    e.preventDefault();
    corpo.current?.querySelector<HTMLElement>(`tr[data-causa="${aberta}"] .desempenho-abre`)?.focus();
    abre(null);
  };
  return (
    <section className="desempenho-caixa">
      <header>
        <h2>{t("Por que demorou")}</h2>
        <p>{t("Só as tarefas comparadas que passaram do previsto. Cada minuto a mais entra numa causa só.")}</p>
      </header>
      {linhas.length === 0 ? (
        <div className="desempenho-vazio">
          <b>{t("Nada passou do previsto.")}</b>
          {t("Quando passar, a causa aparece aqui com os minutos.")}
        </div>
      ) : (
        <table role="table" className="desempenho-tabela dc-causas">
          <thead>
            <tr>
              <th scope="col" className="k-nome">{t("Causa")}</th>
              <th scope="col" className="k-qtas">{t("Tarefas")}</th>
              <th scope="col" className="k-tempo">{t("Tempo perdido")}</th>
              <th scope="col" className="k-parte">{t("Parte")}</th>
              <th scope="col" className="k-ex">{t("Exemplo")}</th>
              <th scope="col" className="k-abre"><span className="sr-only">{t("Detalhes")}</span></th>
            </tr>
          </thead>
          <tbody ref={corpo} onKeyDown={tecla}>
            {linhas.flatMap((l, i) => {
              const abriu = aberta === l.causa;
              const nome = l.causa === "nada" ? t("Sem explicação") : t(NOME_DA_CAUSA[l.causa]);
              const alterna = () => abre(abriu ? null : l.causa);
              const exemplo = l.tarefas[0];
              return [
                <tr key={l.causa} className={abriu ? "desempenho-lin abriu" : "desempenho-lin"} data-causa={l.causa} onClick={alterna}>
                  <td className="k-nome">
                    <b className="desempenho-tit">{nome}</b>
                    <small>{l.causa === "nada" ? t("Minutos sem registro.") : t(EXPLICA_CAUSA[l.causa])}</small>
                  </td>
                  <td className="k-qtas">{int(l.tarefas.length)}</td>
                  <td className="k-tempo">
                    <div className="dc-barra">
                      <span className="desempenho-proporcao" aria-hidden="true">
                        <i className={i === 0 && l.causa !== "nada" ? "dc-maior" : undefined} style={{ width: `${maior ? (l.minutos * 100) / maior : 0}%` }} />
                      </span>
                      <b>{estreito(l.minutos)}</b>
                    </div>
                    <small className="dc-junto">
                      {t(l.tarefas.length === 1 ? "{pct} do total · {n} tarefa" : "{pct} do total · {n} tarefas", { pct: porCento(l.parte), n: int(l.tarefas.length) })}
                    </small>
                  </td>
                  <td className="k-parte">{porCento(l.parte)}</td>
                  <td className="k-ex">
                    {exemplo && (
                      <>
                        <span className="desempenho-n">{exemplo.tarefa}</span>
                        {exemplo.titulo}
                      </>
                    )}
                  </td>
                  <td className="k-abre">
                    <button
                      type="button"
                      className="desempenho-abre"
                      aria-expanded={abriu}
                      aria-label={t(abriu ? "Fechar tarefas de {causa}" : "Abrir tarefas de {causa}", { causa: nome })}
                      onClick={(e) => {
                        e.stopPropagation();
                        alterna();
                      }}
                    >
                      <svg width="14" height="14" viewBox="0 0 12 12" aria-hidden="true">
                        <path d="M2.5 4.5 6 8l3.5-3.5" />
                      </svg>
                    </button>
                  </td>
                </tr>,
                ...(abriu
                  ? [
                      <tr key={`det-${l.causa}`} className="desempenho-det" data-detalhe={l.causa}>
                        <td colSpan={6}>
                          <ul className="dc-lista">
                            {l.tarefas.map((x) => (
                              <li key={x.tarefa}>
                                <a href={destino(x.tarefa)}>{`${x.tarefa} · ${x.titulo}`}</a>
                                <i aria-hidden="true" />
                                <span>{curto(x.minutos * 60_000)}</span>
                              </li>
                            ))}
                          </ul>
                        </td>
                      </tr>,
                    ]
                  : []),
              ];
            })}
          </tbody>
        </table>
      )}
    </section>
  );
}
