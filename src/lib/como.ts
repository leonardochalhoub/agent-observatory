// Como trabalhamos (F81, parte 1): tipos da medida e a régua dos selos (anexo C). Função pura: serve na tela e no servidor.
// Sem `node:` e sem React. Falta de número (null) ou divisão por zero dá "nao", nunca NaN nem "sim" de graça.

export type Selo = "sim" | "parte" | "nao";

type Tres = { pt: string; es: string; en: string };

export type Numero =
  | "historias" | "pararam" | "semParar" | "mudouNoMeio" | "reabertas" | "prontas" | "comentarios" | "perguntas" | "respostas"
  | "respostaMin" | "medianaMin" | "diasComODono" | "etapas" | "etapasAceitas" | "etapasRecusadas" | "entregas" | "projetos"
  | "diasComEntrega" | "madrugadaPct" | "ate400Pct" | "linhasMediana" | "checks" | "checksVerdes" | "comTime" | "licoes"
  | "agentes" | "tarefasPorVez";

export interface Medida {
  versao: 1;
  medidoEm: string;
  githubEm: string | null;
  periodo: { de: string; ate: string; dias: number }; // "2026-12-12", dias >= 1
  numeros: Record<Numero, number | null>;
  dora: {
    mudanca: { projeto: string; min: number }[];
    frequencia: { projeto: string; porDia: number }[];
    recuperacao: { casos: number; horas: number | null };
  };
  historia: {
    tarefa: number;
    abre: Tres;
    cenas: { em: string; titulo: Tres; texto: Tres }[]; // em: "2026-12-22T21:30", hora de Brasília
    nanoUsd: number | null;
  } | null;
}

export type RespostaComo =
  | { estado: "ok"; medida: Medida }
  | { estado: "sem-medida"; motivo: "ausente" | "ilegivel" | "versao" };

type Quadro = { valores: Selo[]; principios: Selo[]; calms: Selo[]; dora: Selo[] };

/** Diz se é um número finito; `null`, NaN e infinito não são. */
const finito = (v: number | null): v is number => v !== null && Number.isFinite(v);

/** a / b, ou null se falta um dos dois ou o divisor é zero. */
function razao(a: number | null, b: number | null): number | null {
  if (!finito(a) || !finito(b) || b === 0) return null;
  return a / b;
}

/** a + b, ou null se falta um dos dois. */
function soma(a: number | null, b: number | null): number | null {
  return finito(a) && finito(b) ? a + b : null;
}

/** sim se o valor é maior que zero, senão nao. Sem "sim" quando a regra só admite parte. */
function positivo(v: number | null, selo: "sim" | "parte"): Selo {
  return finito(v) && v > 0 ? selo : "nao";
}

/** Valor "quanto mais, melhor": sim a partir de `sim`, parte a partir de `parte` (se houver). */
function acima(v: number | null, sim: number, parte?: number): Selo {
  if (!finito(v)) return "nao";
  if (v >= sim) return "sim";
  return parte !== undefined && v >= parte ? "parte" : "nao";
}

/** Valor "quanto menos, melhor": sim até `sim`, parte até `parte` (se houver). */
function abaixo(v: number | null, sim: number, parte?: number): Selo {
  if (!finito(v)) return "nao";
  if (v <= sim) return "sim";
  return parte !== undefined && v <= parte ? "parte" : "nao";
}

/** DORA por projeto: vale o pior projeto. Lista vazia é nao (não há projeto para medir). */
function todos(valores: number[], simSe: (v: number) => boolean, parteSe: (v: number) => boolean): Selo {
  if (valores.length === 0 || !valores.every(finito)) return "nao";
  if (valores.every(simSe)) return "sim";
  return valores.every(parteSe) ? "parte" : "nao";
}

/** Valor 3 (Trabalhar com quem pede): pararam > 0 dá parte; sim exige também presença >= 0,8. */
function valor3(pararam: number | null, presenca: number | null): Selo {
  if (!finito(pararam) || !finito(presenca)) return "nao";
  if (pararam <= 0) return "nao";
  return presenca >= 0.8 ? "sim" : "parte";
}

/** Recuperação: sim com 5 casos ou mais e até 24 h; parte com 1 caso ou mais. */
function recuperacao(casos: number | null, horas: number | null): Selo {
  if (!finito(casos) || !finito(horas)) return "nao";
  if (casos >= 5 && horas <= 24) return "sim";
  return casos >= 1 ? "parte" : "nao";
}

/** A cor de cada ideia do anexo C, na ordem da tabela. */
export function selos(m: Medida): Quadro {
  const n = m.numeros;
  const dias = m.periodo.dias;
  const presenca = razao(n.diasComODono, dias);
  const mudancas = soma(n.mudouNoMeio, n.reabertas);
  const ritmo = razao(n.entregas, dias);
  const semPararDaHistoria = razao(n.semParar, n.historias);
  const comTimeDaHistoria = razao(n.comTime, n.historias);
  const verdes = razao(n.checksVerdes, n.checks);

  return {
    valores: [
      positivo(n.perguntas, "parte"), // 1 Gente conversando: nunca sim
      acima(ritmo, 1, 1 / 7), // 2 Software que funciona
      valor3(n.pararam, presenca), // 3 Trabalhar com quem pede
      positivo(mudancas, "sim"), // 4 Mudar quando é preciso
    ],
    principios: [
      abaixo(n.medianaMin, 1440, 20160), // 1 Entregar valor cedo
      positivo(mudancas, "sim"), // 2 Aceitar mudança
      acima(ritmo, 1, 1 / 7), // 3 Entregar a toda hora
      acima(presenca, 0.8, 0.5), // 4 Quem pede e quem faz
      acima(semPararDaHistoria, 0.5, 0.25), // 5 Dar o que o time precisa
      positivo(n.comentarios, "parte"), // 6 Falar direto: nunca sim
      positivo(n.etapasAceitas, "sim"), // 7 Progresso é software funcionando
      abaixo(n.madrugadaPct, 10, 33), // 8 Um ritmo que dá para manter
      acima(verdes, 0.9, 0.7), // 9 Cuidado técnico
      acima(n.ate400Pct, 50, 10), // 10 Fazer só o necessário
      acima(comTimeDaHistoria, 0.5, 0.25), // 11 O time se organiza
      positivo(n.licoes, "sim"), // 12 Parar, pensar e ajustar
    ],
    calms: [
      positivo(n.licoes, "sim"), // C
      positivo(n.checks, "sim"), // A
      acima(n.ate400Pct, 50, 10), // L
      positivo(n.etapas, "sim"), // M
      positivo(n.agentes, "sim"), // S
    ],
    dora: [
      todos(m.dora.mudanca.map((p) => p.min), (v) => v <= 1440, (v) => v <= 10080), // mudança
      todos(m.dora.frequencia.map((p) => p.porDia), (v) => v >= 1, (v) => v >= 1 / 7), // frequência
      recuperacao(m.dora.recuperacao.casos, m.dora.recuperacao.horas), // recuperação
      "nao", // falhas: nenhuma conta ainda liga a falha à entrega
      "nao", // conserto: nenhuma conta ainda marca o conserto
    ],
  };
}
