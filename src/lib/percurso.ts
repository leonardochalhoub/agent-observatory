// Percurso da pergunta do Teste Simples: os marcos que o registro prova, na ordem, e onde a pergunta está no mapa. Puro: serve na tela e no servidor.
import type { RegistroTesteSimples } from "../server/teste-simples";

/** As etapas do mapa da Factory que um registro do Teste Simples prova, na ordem em que acontecem. Release não entra: não há registro dele; a resposta tem hora própria (`horaDaResposta`). */
export const ETAPAS_DO_PERCURSO = ["pedido", "plano", "implementa"] as const;
export type EtapaDoPercurso = (typeof ETAPAS_DO_PERCURSO)[number];

export interface PassoDaPergunta {
  etapa: EtapaDoPercurso;
  marco: "pedido" | "supervisor" | "worker";
  /** ISO, com o instante em que o marco foi provado */
  hora: string;
}

/** "aqui": o último marco · "passou": um marco anterior · "pulada": etapa antes do último marco que não tem marco. */
export type EstadoNaEtapa = "aqui" | "passou" | "pulada";

/** "andando": em andamento · "respondida": concluído com resposta medida · "parada": qualquer outro fim, ou ocupado. */
export type SituacaoDoMapa = "andando" | "respondida" | "parada";

/** O que a tela do mapa precisa de uma pergunta: os marcos, a situação, a hora da resposta e a chave (muda com a pergunta). */
export interface PercursoDoMapa {
  passos: PassoDaPergunta[];
  soTeste: boolean;
  situacao: SituacaoDoMapa;
  /** ISO da resposta, ou `null` sem resposta medida */
  respostaEm: string | null;
  chave: string;
}

/** Um trecho do mapa: de uma etapa até outra; sem `ate`, vai para a roda. Tracejado não é caminho. */
export interface LinhaDoMapa {
  de: string;
  ate?: string;
  pontos: string;
  tracejada?: boolean;
}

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
  ];
  for (const [etapa, marco, ms] of marcos) {
    if (typeof ms === "number" && Number.isFinite(ms)) passos.push({ etapa, marco, hora: new Date(inicio + ms).toISOString() });
  }
  return passos;
}

/** A hora em que a resposta foi registrada, ou `null` sem `respostaMs` numérico. Fica no fim do teste, fora das etapas. */
export function horaDaResposta(registro: Pick<RegistroTesteSimples, "em" | "tempos">): string | null {
  const inicio = Date.parse(registro.em);
  const ms = registro.tempos?.respostaMs;
  if (!Number.isFinite(inicio) || typeof ms !== "number" || !Number.isFinite(ms)) return null;
  return new Date(inicio + ms).toISOString();
}

/** A situação do mapa: em andamento é "andando"; concluído com `respostaMs` numérico é "respondida" (zero também); o resto é "parada". */
export function situacaoDoMapa(registro: Pick<RegistroTesteSimples, "em" | "estado" | "tempos">): SituacaoDoMapa {
  if (registro.estado === "em andamento") return "andando";
  const ms = registro.tempos?.respostaMs;
  if (registro.estado === "concluido" && typeof ms === "number" && Number.isFinite(ms)) return "respondida";
  return "parada";
}

/** Um trecho do mapa está provado só quando liga duas etapas com marco, uma logo depois da outra. A resposta não tem marco na lista: o trecho até ela está provado quando a pergunta foi respondida e o último marco é Implementa. Sem destino (a roda, a volta), não está. */
export function ligacaoProvada(passos: readonly PassoDaPergunta[], de: string, ate: string | undefined, respondida = false): boolean {
  if (ate === "resposta") return respondida && passos.at(-1)?.etapa === de;
  const indice = passos.findIndex((p) => p.etapa === de);
  return ate !== undefined && indice >= 0 && passos[indice + 1]?.etapa === ate;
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

/** Os pontos do caminho de `de` até `ate` pelas setas (sem as tracejadas), na ordem; o ponto de junção entra uma vez. `[]` sem caminho ou quando `de` é `ate`. */
export function trajeto(linhas: readonly LinhaDoMapa[], de: string, ate: string): [number, number][] {
  if (de === ate) return [];
  const setas = linhas.filter((l): l is LinhaDoMapa & { ate: string } => !l.tracejada && l.ate !== undefined);
  // busca em largura: cada etapa guarda a seta que a alcançou pela primeira vez
  const chegada = new Map<string, LinhaDoMapa>();
  const vistas = new Set([de]);
  const fila = [de];
  for (let i = 0; i < fila.length; i++) {
    for (const seta of setas) {
      if (seta.de !== fila[i] || vistas.has(seta.ate)) continue;
      vistas.add(seta.ate);
      chegada.set(seta.ate, seta);
      fila.push(seta.ate);
    }
  }
  if (!chegada.has(ate)) return [];
  const caminho: LinhaDoMapa[] = [];
  for (let etapa = ate; etapa !== de; etapa = chegada.get(etapa)!.de) caminho.unshift(chegada.get(etapa)!);
  return caminho.flatMap((seta, i) => {
    const pontos = seta.pontos.split(" ").map((p) => p.split(",").map(Number) as [number, number]);
    return i === 0 ? pontos : pontos.slice(1);
  });
}
