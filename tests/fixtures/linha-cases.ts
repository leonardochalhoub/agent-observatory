// Tabela fechada dos casos de borda da linha do tempo (spec linha-r2): uma linha por célula, lida pelo unit e pelo e2e.
export const h = (hhmm: string, day = "13") => `2026-12-${day}T${hhmm}:00.000Z`;
export const NOW = h("14:00");

export interface Agent {
  start: string | null;
  end: string | null;
  status?: "done" | "running";
  inferred?: boolean;
}
export interface Lane {
  /** posição em % da faixa; null = sem barra */
  bar: [left: number, width: number] | null;
  noStart?: boolean;
  text?: string;
}
export interface Case {
  id: string;
  name: string;
  agents: Agent[];
  lanes: Lane[];
  /** eixo: instante e se é "antes de" (nenhum início naquele instante) */
  from: { iso: string; before?: boolean } | null;
  to: { iso: string; now?: boolean } | null;
}

const full: Agent = { start: h("12:00"), end: h("13:00") };
const axis = (a: string, b: string) => ({ from: { iso: a }, to: { iso: b } });

export const CASES: Case[] = [
  { id: "C3", name: "com início, sem fim e parado: sem barra, o início vale para o eixo", agents: [full, { start: h("11:00"), end: null }], lanes: [{ bar: [50, 50] }, { bar: null, text: "sem fim registrado" }], ...axis(h("11:00"), h("13:00")) },
  { id: "C4", name: "rodando sem fim: vai até agora e o eixo acaba em agora", agents: [full, { start: h("13:00"), end: null, status: "running" }], lanes: [{ bar: [0, 50] }, { bar: [50, 50], text: "em andamento" }], from: { iso: h("12:00") }, to: { iso: NOW, now: true } },
  { id: "C4a", name: "rodando com último horário gravado: ainda vai até agora", agents: [{ start: h("12:00"), end: h("13:00"), status: "running" }], lanes: [{ bar: [0, 100], text: "em andamento" }], from: { iso: h("12:00") }, to: { iso: NOW, now: true } },
  { id: "C4b", name: "rodando com início depois de agora: só o traço, sem largura negativa", agents: [full, { start: h("15:00"), end: null, status: "running" }], lanes: [{ bar: [0, 100 / 3] }, { bar: [100, 0], text: "em andamento" }], from: { iso: h("12:00") }, to: { iso: h("15:00") } },
  { id: "C4c", name: "fim gravado depois de agora, com outro rodando: o eixo não chama esse horário de agora", agents: [{ start: h("12:00"), end: h("16:00") }, { start: h("12:00"), end: null, status: "running" }], lanes: [{ bar: [0, 100] }, { bar: [0, 50], text: "em andamento" }], ...axis(h("12:00"), h("16:00")) },
  { id: "C5", name: "sem início, com fim: listrada até o fim, e o eixo considera o fim", agents: [full, { start: null, end: h("14:00") }], lanes: [{ bar: [0, 50] }, { bar: [0, 100], noStart: true, text: "sem início registrado" }], ...axis(h("12:00"), h("14:00")) },
  { id: "C6", name: "sem início e sem fim, parado: sem barra", agents: [full, { start: null, end: null }], lanes: [{ bar: [0, 100] }, { bar: null, text: "sem início registrado" }], ...axis(h("12:00"), h("13:00")) },
  { id: "C7", name: "sem início, rodando: listrada até agora", agents: [full, { start: null, end: null, status: "running" }], lanes: [{ bar: [0, 50] }, { bar: [0, 100], noStart: true, text: "sem início registrado" }], from: { iso: h("12:00") }, to: { iso: NOW, now: true } },
  { id: "W1", name: "nenhum agente com início: os fins continuam no eixo", agents: [{ start: null, end: h("12:00") }, { start: null, end: h("13:00") }], lanes: [{ bar: [0, 0], noStart: true, text: "sem início registrado" }, { bar: [0, 100], noStart: true, text: "sem início registrado" }], from: { iso: h("12:00"), before: true }, to: { iso: h("13:00") } },
  { id: "W1a", name: "só um agente rodando e sem início: eixo sem começo, barra até agora", agents: [{ start: null, end: null, status: "running" }], lanes: [{ bar: [0, 100], noStart: true, text: "em andamento" }], from: null, to: { iso: NOW, now: true } },
  { id: "W2", name: "nenhum horário: eixo sem dado e nenhuma barra", agents: [{ start: null, end: null }], lanes: [{ bar: null, text: "sem início registrado" }], from: null, to: null },
  { id: "W3", name: "1 agente: a barra ocupa o eixo inteiro", agents: [full], lanes: [{ bar: [0, 100] }], ...axis(h("12:00"), h("13:00")) },
  { id: "W4", name: "período que cruza o dia (São Paulo): datas completas e posição proporcional", agents: [{ start: h("02:00"), end: h("02:50") }, { start: h("02:50"), end: h("03:20") }], lanes: [{ bar: [0, 62.5] }, { bar: [62.5, 37.5] }], ...axis(h("02:00"), h("03:20")) },
  { id: "W5", name: "fim sem início anterior ao primeiro início: o eixo começa antes dele", agents: [full, { start: null, end: h("11:00") }], lanes: [{ bar: [50, 50] }, { bar: [0, 0], noStart: true, text: "sem início registrado" }], from: { iso: h("11:00"), before: true }, to: { iso: h("13:00") } },
  { id: "W6", name: "todos os horários iguais: sem início fica listrada, com início só o traço", agents: [{ start: h("12:00"), end: h("12:00") }, { start: null, end: h("12:00") }], lanes: [{ bar: [0, 0] }, { bar: [0, 100], noStart: true, text: "sem início registrado" }], ...axis(h("12:00"), h("12:00")) },
  { id: "I1", name: "inferido com barra, com e sem início: listrado e dito", agents: [{ ...full, inferred: true }, { start: null, end: h("13:00"), inferred: true }, full], lanes: [{ bar: [0, 100], text: "(inferido)" }, { bar: [0, 100], noStart: true, text: "(inferido)" }, { bar: [0, 100] }], ...axis(h("12:00"), h("13:00")) },
  { id: "I2", name: "inferido sem barra: só o texto", agents: [full, { start: null, end: null, inferred: true }], lanes: [{ bar: [0, 100] }, { bar: null, text: "(inferido)" }], ...axis(h("12:00"), h("13:00")) },
];
