"use client";
import "./desempenho-causas.css";
import { NOME_DA_CAUSA } from "./Desempenho";
import { dateTime, int } from "./format";
import { t } from "@/lib/idioma";
import type { LinhaLicao } from "@/server/desempenho";

/** Quanto caiu; sem um dos lados, diz qual falta. */
function Queda({ antes, depois }: { antes: number | null; depois: number | null }) {
  if (antes === null) return t(depois === null ? "ainda sem tarefa antes nem depois da lição" : "ainda sem tarefa antes da lição");
  if (depois === null) return t("ainda sem tarefa depois da lição");
  if (antes === 0 && depois === 0) return t("sem tempo perdido");
  if (depois >= antes) return t("não diminuiu");
  return <b>{t("{pct}% a menos", { pct: Math.round(((antes - depois) * 100) / antes) })}</b>;
}

export function DesempenhoLicoes({ licoes }: { licoes: LinhaLicao[] }) {
  // a mesma escala em todas as linhas
  const maior = Math.max(0, ...licoes.flatMap((l) => [l.antesMin ?? 0, l.depoisMin ?? 0]));
  return (
    <section className="desempenho-caixa">
      <header>
        <h2>{t("O que a Factory aprendeu")}</h2>
        <p>{t("Minutos perdidos por tarefa com a mesma causa, antes e depois da mudança.")}</p>
      </header>
      {licoes.length === 0 ? (
        <div className="desempenho-vazio">
          <b>{t("Ainda não há lição escrita.")}</b>
          {t("Quando houver, ela aparece aqui com os minutos antes e depois.")}
        </div>
      ) : (
        <table role="table" className="desempenho-tabela dc-licoes">
          <thead>
            <tr>
              <th scope="col" className="k-nome">{t("Causa")}</th>
              <th scope="col" className="k-licao">{t("O que mudou")}</th>
              <th scope="col" className="k-onde">{t("Onde ficou")}</th>
              <th scope="col" className="k-desde">{t("Desde")}</th>
              <th scope="col" className="k-ad">{t("Minutos por tarefa")}</th>
            </tr>
          </thead>
          <tbody>
            {licoes.map((l, i) => (
              <tr key={i} data-licao={l.causa}>
                <td className="k-nome"><b className="desempenho-tit">{t(NOME_DA_CAUSA[l.causa])}</b></td>
                <td className="k-licao">{l.licao}</td>
                <td className="k-onde"><span className="forte">{l.onde}</span></td>
                <td className="k-desde">{dateTime(l.desde).slice(0, 10)}</td>
                <td className="k-ad">
                  <div className="dc-ad">
                    {([["antes", l.antesMin], ["depois", l.depoisMin]] as const).flatMap(([lado, min]) => [
                      <span key={lado}>{t(lado)}</span>,
                      <span key={`${lado}-barra`} className={`desempenho-proporcao ${lado}${min === null ? " sem" : ""}`} aria-hidden="true">
                        <i style={min === null ? undefined : { width: `${maior ? (min * 100) / maior : 0}%`, minWidth: min > 0 ? 2 : 0 }} />
                      </span>,
                      <span key={`${lado}-valor`} className="dc-valor">{min === null ? "" : `${int(min)} min`}</span>,
                    ])}
                  </div>
                  <div className="dc-queda"><Queda antes={l.antesMin} depois={l.depoisMin} /></div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
