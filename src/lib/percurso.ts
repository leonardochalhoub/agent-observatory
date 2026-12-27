// Percurso da pergunta do Teste Simples: os marcos que o registro prova, na ordem, e onde a pergunta está no mapa. Puro: serve na tela e no servidor.
import type { RegistroTesteSimples } from "../server/teste-simples";

/** As etapas do mapa da Factory que um registro do Teste Simples prova, na ordem em que acontecem. */
export const ETAPAS_DO_PERCURSO = ["pedido", "plano", "implementa", "release"] as const;
export type EtapaDoPercurso = (typeof ETAPAS_DO_PERCURSO)[number];

export interface PassoDaPergunta {
  etapa: EtapaDoPercurso;
  marco: "pedido" | "supervisor" | "worker" | "resposta";
  /** ISO, com o instante em que o marco foi provado */
  hora: string;
}

/** "aqui": o último marco · "passou": um marco anterior · "pulada": etapa antes do último marco que não tem marco. */
export type EstadoNaEtapa = "aqui" | "passou" | "pulada";

const HORA = new Intl.DateTimeFormat("en-GB", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" });

/** HH:MM:SS no horário de São Paulo. */
export const horaDeSaoPaulo = (iso: string): string => HORA.format(new Date(iso));

/** O pedido sempre é o primeiro passo; cada tempo numérico vira o marco da sua etapa. `null` não entra: zero entra. Em `em` ilegível não há onde pôr o percurso. */
export function percursoDe(registro: Pick<RegistroTesteSimples, "em" | "tempos">): PassoDaPergunta[] {
  const inicio = Date.parse(registro.em);
  if (!Number.isFinite(inicio)) return [];
  const passos: PassoDaPergunta[] = [{ etapa: "pedido", marco: "pedido", hora: new Date(inicio).toISOString() }];
  const marcos: [EtapaDoPercurso, PassoDaPergunta["marco"], number | null | undefined][] = [
    ["plano", "supervisor", registro.tempos?.supervisorMs],
    ["implementa", "worker", registro.tempos?.primeiroWorkerMs],
    ["release", "resposta", registro.tempos?.respostaMs],
  ];
  for (const [etapa, marco, ms] of marcos) {
    if (typeof ms === "number" && Number.isFinite(ms)) passos.push({ etapa, marco, hora: new Date(inicio + ms).toISOString() });
  }
  return passos;
}

/** Onde a pergunta está numa etapa do mapa; `null` quando a etapa não é do percurso ou a pergunta ainda não chegou nela. */
export function estadoNaEtapa(passos: readonly PassoDaPergunta[], etapa: string): EstadoNaEtapa | null {
  const ultimo = passos.at(-1);
  if (!ultimo) return null;
  if (passos.some((p) => p.etapa === etapa)) return ultimo.etapa === etapa ? "aqui" : "passou";
  const ordem: readonly string[] = ETAPAS_DO_PERCURSO;
  const indice = ordem.indexOf(etapa);
  return indice >= 0 && indice < ordem.indexOf(ultimo.etapa) ? "pulada" : null;
}

/** O balão anda até a etapa de agora só quando nenhum marco anterior falta; com lacuna, ele salta. */
export function balaoAnda(passos: readonly PassoDaPergunta[]): boolean {
  const ultimo = passos.at(-1);
  if (!ultimo) return false;
  return ETAPAS_DO_PERCURSO.slice(0, ETAPAS_DO_PERCURSO.indexOf(ultimo.etapa)).every((e) => passos.some((p) => p.etapa === e));
}
