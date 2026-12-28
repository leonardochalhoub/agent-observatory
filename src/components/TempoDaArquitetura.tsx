import { ResumoDoTempo } from "@/components/RunTabs";
import type { TempoDoGrupo } from "@/server/contas-tarefas";
import { t } from "@/lib/idioma";
import { dateTime, duration } from "./format";

/** Janela observada e distribuição temporal de um grupo da arquitetura. */
export function TempoDaArquitetura({ tempo, grupo }: { tempo: TempoDoGrupo | null | undefined; grupo?: string }) {
  if (!tempo) return null;
  return (
    <section className="tarefa-tempo-grupo" data-testid="tarefa-tempo-grupo" aria-label={grupo}>
      {grupo && <strong>{grupo}</strong>}
      <div className="tarefa-tempo-janela">
        <span>{t("Início real")}: {dateTime(tempo.inicio)}</span>
        <span>{t("Fim")}: {dateTime(tempo.fim)}</span>
        <span>{t("Decorrido")}: {tempo.decorridoMs === null ? t("sem dado") : duration(tempo.decorridoMs)}</span>
      </div>
      <div className="tarefa-tempo-resumo"><ResumoDoTempo tempo={tempo} /></div>
    </section>
  );
}
