// Percurso da pergunta do Teste Simples: os marcos que o registro prova, na ordem, e onde a pergunta está no mapa. Puro: serve na tela e no servidor.
import { relogio } from "./idioma";
import type { Etapa, GiroResumo } from "../server/giro";
import type { RegistroTesteSimples } from "../server/teste-simples";

/** As etapas do mapa da Factory que um registro do Teste Simples prova, na ordem em que acontecem. Release não entra: não há registro dele; a resposta tem hora própria (`horaDaResposta`). */
export const ETAPAS_DO_PERCURSO = ["pedido", "plano", "implementa"] as const;
export type EtapaDoPercurso = (typeof ETAPAS_DO_PERCURSO)[number];
/** As nove etapas do giro completo, na ordem: são os ids das fichas do mapa. */
export const ETAPAS_DO_GIRO: readonly Etapa[] = ["pedido", "spec", "aprova", "plano", "implementa", "verifica", "evidencia", "pr", "release"];

/** Um marco do percurso: a etapa e de quem é a prova. A pergunta usa `PassoDaPergunta<EtapaDoPercurso>`; o giro, o padrão. */
export interface PassoDaPergunta<E extends string = string> {
  etapa: E;
  marco: "pedido" | "supervisor" | "worker" | "giro";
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
  /** A ordem das etapas do percurso. Sem ela, são as três da pergunta; com ela, é um giro e os textos dizem "giro". */
  etapas?: readonly string[];
}

/** Um trecho do mapa: de uma etapa até outra; sem `ate`, vai para a roda. Tracejado não é caminho. */
export interface LinhaDoMapa {
  de: string;
  ate?: string;
  pontos: string;
  tracejada?: boolean;
}

const HORA = new Intl.DateTimeFormat("en-GB", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" });

/** HH:MM:SS no horário de São Paulo; em inglês, 12 h com AM ou PM. */
export const horaDeSaoPaulo = (iso: string): string => relogio(HORA.format(new Date(iso)));

/** O pedido sempre é o primeiro passo; cada tempo numérico vira o marco da sua etapa. `null` não entra: zero entra. Em `em` ilegível não há onde pôr o percurso. */
export function percursoDe(registro: Pick<RegistroTesteSimples, "em" | "tempos">): PassoDaPergunta<EtapaDoPercurso>[] {
  const inicio = Date.parse(registro.em);
  if (!Number.isFinite(inicio)) return [];
  const passos: PassoDaPergunta<EtapaDoPercurso>[] = [{ etapa: "pedido", marco: "pedido", hora: new Date(inicio).toISOString() }];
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

/** Os passos de um giro completo: uma etapa feita com hora, em ordem, até a primeira que não é. Sem giro, nenhum passo; sem resposta medida. */
export function percursoDoGiro(giro: GiroResumo | null): PercursoDoMapa {
  const passos: PassoDaPergunta[] = [];
  for (const e of giro?.etapas ?? []) {
    if (e.estado !== "feita" || e.em === null) break;
    passos.push({ etapa: e.id, marco: "giro", hora: e.em });
  }
  return {
    passos,
    soTeste: true,
    situacao: giro?.estado === "em andamento" ? "andando" : "parada",
    respostaEm: null,
    chave: giro?.id ?? "",
    etapas: ETAPAS_DO_GIRO,
  };
}

/** Um trecho do mapa está provado só quando liga duas etapas com marco, uma logo depois da outra. A resposta não tem marco na lista: o trecho até ela está provado quando a pergunta foi respondida e o último marco é Implementa. Sem destino (a roda, a volta), não está. */
export function ligacaoProvada(passos: readonly PassoDaPergunta[], de: string, ate: string | undefined, respondida = false): boolean {
  if (ate === "resposta") return respondida && passos.at(-1)?.etapa === de;
  const indice = passos.findIndex((p) => p.etapa === de);
  return ate !== undefined && indice >= 0 && passos[indice + 1]?.etapa === ate;
}

/** Onde o percurso está numa etapa do mapa; `null` quando a etapa não está na ordem ou o percurso ainda não chegou nela. Sem `etapas`, a ordem é a da pergunta. */
export function estadoNaEtapa(passos: readonly PassoDaPergunta[], etapa: string, etapas: readonly string[] = ETAPAS_DO_PERCURSO): EstadoNaEtapa | null {
  const ultimo = passos.at(-1);
  if (!ultimo) return null;
  if (passos.some((p) => p.etapa === etapa)) return ultimo.etapa === etapa ? "aqui" : "passou";
  const indice = etapas.indexOf(etapa);
  return indice >= 0 && indice < etapas.indexOf(ultimo.etapa) ? "pulada" : null;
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

/** A altura de uma caixa do mapa, nas unidades do desenho (a mesma do `.fluxo-no`). */
export const ALTURA_DA_CAIXA = 82;

/** Uma caixa do mapa nas unidades do desenho: de `x0` a `x1`, e de `y` até `y + ALTURA_DA_CAIXA`. */
export interface CaixaDoMapa {
  x0: number;
  x1: number;
  y: number;
}

type Ponto = [number, number];

/** Canto superior direito da caixa, onde o balão fica; em unidades do desenho. */
const cantoDeCima = (c: CaixaDoMapa): Ponto => [c.x1, c.y];

/** Ponto da borda mais próximo; um ponto de fora é antes encaixado na caixa. */
function naBorda(c: CaixaDoMapa, [px, py]: Ponto): Ponto {
  const y1 = c.y + ALTURA_DA_CAIXA;
  const x = Math.min(Math.max(px, c.x0), c.x1);
  const y = Math.min(Math.max(py, c.y), y1);
  const folgas: [number, Ponto][] = [
    [x - c.x0, [c.x0, y]],
    [c.x1 - x, [c.x1, y]],
    [y - c.y, [x, c.y]],
    [y1 - y, [x, y1]],
  ];
  return folgas.reduce((a, b) => (b[0] < a[0] ? b : a))[1];
}

/** Distância no sentido horário do canto superior esquerdo até um ponto da borda, em unidades do desenho (de 0 ao perímetro). */
function distanciaNaBorda(c: CaixaDoMapa, [x, y]: Ponto): number {
  const w = c.x1 - c.x0;
  const h = ALTURA_DA_CAIXA;
  if (y === c.y) return x - c.x0;
  if (x === c.x1) return w + (y - c.y);
  if (y === c.y + h) return w + h + (c.x1 - x);
  return 2 * w + h + (c.y + h - y);
}

/** Caminho pela borda, de `a` até `b`, pelo lado mais curto, com os cantos na ordem. */
function pelaBorda(c: CaixaDoMapa, a: Ponto, b: Ponto): Ponto[] {
  const ini = naBorda(c, a);
  const fim = naBorda(c, b);
  const w = c.x1 - c.x0;
  const perimetro = 2 * (w + ALTURA_DA_CAIXA);
  const sa = distanciaNaBorda(c, ini);
  const frente = (distanciaNaBorda(c, fim) - sa + perimetro) % perimetro;
  const sentido = frente <= perimetro - frente ? 1 : -1;
  const trecho = sentido === 1 ? frente : perimetro - frente;
  const cantos = [[c.x0, c.y], [c.x1, c.y], [c.x1, c.y + ALTURA_DA_CAIXA], [c.x0, c.y + ALTURA_DA_CAIXA]] as Ponto[];
  const noCaminho = cantos
    .map((q) => ({ q, andou: (sentido * (distanciaNaBorda(c, q) - sa) + perimetro) % perimetro }))
    .filter(({ andou }) => andou > 0 && andou < trecho)
    .sort((m, n) => m.andou - n.andou)
    .map(({ q }) => q);
  return [ini, ...noCaminho, fim];
}

/** O trajeto do balão nas unidades do mapa: sai do canto de cima à direita da caixa de origem, anda pela borda até o começo da seta, segue a seta e, na caixa de destino, anda pela borda até o canto de cima à direita. Sem seta, `[]`. Nenhum trecho passa por dentro da origem nem do destino. */
export function trajetoDoBalao(de: CaixaDoMapa, ate: CaixaDoMapa, seta: readonly Ponto[]): Ponto[] {
  if (seta.length === 0) return [];
  const saida = pelaBorda(de, cantoDeCima(de), seta[0]!);
  const chegada = pelaBorda(ate, seta[seta.length - 1]!, cantoDeCima(ate));
  const pontos = [...saida, ...seta.slice(1, -1), ...chegada];
  return pontos.filter((p, i) => i === 0 || p[0] !== pontos[i - 1]![0] || p[1] !== pontos[i - 1]![1]);
}
