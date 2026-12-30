// F297 vigia-olho: as regras puras do olho do Vigia (estado desenhado e custo que aparece).
import type { Leitura } from "@/server/vigia";

export type Estado = "olhando" | "agindo" | "desligado" | "sem-sinal" | "ligando";

/** Estado desenhado do olho: desligado vence; sem sinal vira `ligando` se a leitura diz que está ligando, senão `sem-sinal`. */
export function estadoDoOlho(l: Leitura): Estado {
  if (!l.ligado) return "desligado";
  if (l.situacao !== "sem sinal") return l.situacao;
  return l.ligando ? "ligando" : "sem-sinal";
}

/** Valor que não é custo (ausente, negativo, infinito ou NaN) é falta de dado, nunca zero. */
const valor = (v: number | null): number | null => (v !== null && Number.isFinite(v) && v >= 0 ? v : null);

/** O custo por hora só vale com o agente olhando ou agindo. */
export function custoDoVigia(l: Leitura): { hoje: number | null; hora: number | null } {
  const comSinal = l.situacao === "olhando" || l.situacao === "agindo";
  return { hoje: valor(l.custoHoje), hora: comSinal ? valor(l.custoHora) : null };
}
