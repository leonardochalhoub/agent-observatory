import { type Chave, t } from "@/lib/idioma";
import type { Metric } from "@/server/metrics";
import { LABELS, value } from "./format";
import { useIdioma } from "./Idioma";
import { Num } from "./Provenance";

/** O Codex não registra tarifa nem prazo do cache: a suposição fica à vista (sem número solto na tela). */
export const CODEX_ASSUMPTION: Chave = "Codex: estimado na tarifa Standard, com cache de escrita de trinta minutos (suposição).";
export const CARD_FIELDS = ["usd", "input", "output", "cache_write", "cache_read", "total", "inicio", "fim", "duracao"];
export const TOKEN_FIELDS = ["input", "output", "cache_write", "cache_write_short", "cache_write_long", "cache_read", "reasoning", "total", "usd"];

/** Linhas "rótulo: valor" de um recorte de execuções. */
export function Fields({ metric, runs, fields, running, codex, naoRodou }: { metric: Metric; runs: number[]; fields: string[]; running?: boolean; codex?: boolean; naoRodou?: boolean }) {
  useIdioma();
  return (
    <dl className="fields">
      {fields.map((f) => (
        <div key={f} data-field={f}>
          <dt>{t(codex && f === "cache_write_short" ? "Escrita de cache de trinta min (suposição)" : LABELS[f]!)}</dt>
          <dd>
            <Num text={value(metric, f, running, naoRodou)} src={{ field: f, runs: runs.join(",") }} />
          </dd>
        </div>
      ))}
    </dl>
  );
}
