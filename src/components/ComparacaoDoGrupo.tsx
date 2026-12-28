"use client";
import { useEffect, useState } from "react";
import { t } from "@/lib/idioma";
import type { Comparacao } from "@/server/contas-tarefas";
import { contagem, duration, numero } from "./format";
import { useIdioma } from "./Idioma";

export function ComparacaoDoGrupo({ tarefa, trabalhoMs, desenhado = true }: { tarefa: number | null; trabalhoMs: number | null; desenhado?: boolean }) {
  useIdioma();
  const [resultado, setResultado] = useState<{ tarefa: number; comparacao: Comparacao | null } | null>(null);

  useEffect(() => {
    if (!desenhado || tarefa === null) return;
    const pedido = new AbortController();
    let proximo = 0;
    const quadro = requestAnimationFrame(() => {
      proximo = requestAnimationFrame(() => {
        void fetch(`/api/comparacao-tempo?tarefa=${tarefa}`, { signal: pedido.signal })
          .then(async (r) => {
            if (!r.ok) throw new Error();
            return (await r.json()) as { comparacao: Comparacao | null };
          })
          .then(({ comparacao }) => {
            if (!pedido.signal.aborted) setResultado({ tarefa, comparacao });
          })
          .catch(() => {
            if (!pedido.signal.aborted) setResultado({ tarefa, comparacao: null });
          });
      });
    });
    return () => {
      cancelAnimationFrame(quadro);
      cancelAnimationFrame(proximo);
      pedido.abort();
    };
  }, [desenhado, tarefa]);

  const pendente = tarefa !== null && resultado?.tarefa !== tarefa;
  const comparacao = resultado && resultado.tarefa === tarefa ? resultado.comparacao : null;
  return (
    <section className="comparacao-grupo" data-testid="comparacao-grupo" aria-label={t("Comparação com o mesmo grupo")} aria-busy={pendente}>
      {pendente ? <p>{t("Calculando a comparação")}</p> : comparacao && comparacao.casos >= 8
        ? <Medidas c={comparacao} trabalhoMs={trabalhoMs} />
        : <p>{t("Comparação com o mesmo grupo: sem dado, o painel ainda não calcula essa comparação.")}</p>}
    </section>
  );
}

function Medidas({ c, trabalhoMs }: { c: Comparacao; trabalhoMs: number | null }) {
  const razao = trabalhoMs !== null && c.mediana.trabalhoMs > 0 ? trabalhoMs / c.mediana.trabalhoMs : null;
  return (
    <>
      <p className="comparacao-titulo">{t("Comparação com o mesmo grupo")}</p>
      <p>{contagem(c.casos, "{n} caso", "{n} casos")}</p>
      {razao !== null && <p>{t("Trabalho deste grupo: {razao}× a mediana", { razao: numero(razao, 1) })}</p>}
      <ul>
        <li>{t("Mediana trabalho: {tempo}", { tempo: duration(c.mediana.trabalhoMs) })}</li>
        <li>{t("Mediana espera: {tempo}", { tempo: duration(c.mediana.esperaMs) })}</li>
      </ul>
      {c.casos >= 20 && c.p90 && c.p99 && (
        <ul>
          <li>{t("p90 trabalho: {tempo}", { tempo: duration(c.p90.trabalhoMs) })}</li>
          <li>{t("p99 trabalho: {tempo}", { tempo: duration(c.p99.trabalhoMs) })}</li>
          <li>{t("p90 espera: {tempo}", { tempo: duration(c.p90.esperaMs) })}</li>
          <li>{t("p99 espera: {tempo}", { tempo: duration(c.p99.esperaMs) })}</li>
        </ul>
      )}
      <a href={c.href}>{t("Ver no Desempenho ›")}</a>
    </>
  );
}
