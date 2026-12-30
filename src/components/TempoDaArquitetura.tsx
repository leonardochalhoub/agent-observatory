"use client";
import { useParams } from "next/navigation";
import { BotaoComposicao } from "@/components/Composicao";
import { ResumoDoTempo } from "@/components/RunTabs";
import type { TempoDoGrupo } from "@/server/contas-tarefas";
import { t } from "@/lib/idioma";
import { dateTime, duration } from "./format";

/** Janela observada e distribuição temporal de um grupo da arquitetura. */
export function TempoDaArquitetura({ tempo, grupo }: { tempo: TempoDoGrupo | null | undefined; grupo?: string }) {
  // a página da tarefa não passa o número: ele vem do endereço
  const numero = Number(useParams<{ numero?: string }>()?.numero);
  if (!tempo) return null;
  return (
    <section className="tarefa-tempo-grupo" data-testid="tarefa-tempo-grupo" aria-label={grupo}>
      {grupo && <strong>{grupo}</strong>}
      <div className="tarefa-tempo-janela">
        <span>{t("Início real")}: {dateTime(tempo.inicio)}</span>
        <span>{t("Fim")}: {dateTime(tempo.fim)}</span>
        <span>{t("Decorrido")}: {tempo.decorridoMs === null ? t("sem dado") : duration(tempo.decorridoMs)}</span>
        {/* a composição é da tarefa inteira: em "Ver todos" (um bloco por grupo) ela não se repete */}
        {!grupo && numero > 0 && <BotaoComposicao tarefa={numero} />}
      </div>
      <div className="tarefa-tempo-resumo"><ResumoDoTempo tempo={tempo} /></div>
    </section>
  );
}
