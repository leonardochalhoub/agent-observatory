// Tarefa 415: respostas inventadas de `GET /api/tarefas/<n>/esperas`, na forma da rota (Loja Aurora).
// Só importa tipos do servidor, para o Playwright carregar sem o banco; `pagina-tempo-dados.spec.ts` confere com a conta real.
import type { LinhaDeEsperas } from "../../src/server/esperas-guardadas";
import type { Intervalo, Motivo } from "../../src/server/esperas";

/** A tarefa longa das fixtures. */
export const TAREFA = 901;
/** A tarefa que um trecho cita como esperada. */
export const TAREFA_CITADA = 902;

/** O que a rota responde com a tarefa existente; número desconhecido é 404. */
export type RespostaDeEsperas =
  | { situacao: "pronta"; analise: LinhaDeEsperas }
  | { situacao: "sem-analise" | "aberta" | "desligada" };

const T0 = Date.UTC(2026, 11, 20, 12);
const ESPERADO: Record<Motivo, Intervalo["esperado"]> = {
  agente: "agente",
  "conversa-com-bot": "bot",
  pessoa: "pessoa",
  pausa: null,
  "outra-tarefa": "tarefa",
  vaga: "vaga",
  "sem-motivo": null,
};

/** Um passo da linha: o motivo e quantos segundos durou. */
type Passo = [Motivo, number];

/** Monta a linha do arquivo a partir de passos seguidos; dois vizinhos nunca repetem o motivo. */
function linha(passos: Passo[], melhoriaMs: number | null): LinhaDeEsperas {
  const porMotivo: Record<Motivo, number> = { agente: 0, "conversa-com-bot": 0, pessoa: 0, pausa: 0, "outra-tarefa": 0, vaga: 0, "sem-motivo": 0 };
  let relogio = T0;
  const intervalos = passos.map(([motivo, segundos]): Intervalo => {
    const inicio = new Date(relogio).toISOString();
    relogio += segundos * 1000;
    porMotivo[motivo] += segundos * 1000;
    const tarefa = motivo === "outra-tarefa" ? TAREFA_CITADA : null;
    return { inicio, fim: new Date(relogio).toISOString(), motivo, esperado: ESPERADO[motivo], tarefa };
  });
  let causaMaior: Motivo | null = null;
  for (const m of Object.keys(porMotivo) as Motivo[])
    if (m !== "agente" && m !== "conversa-com-bot" && porMotivo[m] > (causaMaior ? porMotivo[causaMaior] : 0)) causaMaior = m;
  const fim = new Date(relogio).toISOString();
  return {
    v: 1,
    conta: 1,
    tarefa: TAREFA,
    fechadaEm: fim,
    em: new Date(relogio + 180_000).toISOString(),
    inicio: new Date(T0).toISOString(),
    fim,
    totalMs: relogio - T0,
    porMotivo,
    causaMaior,
    melhoriaMs,
    melhoriaTarefa: null,
    intervalos,
    nanoUsd: 0,
  };
}

/** 200 vezes um silêncio de 629 s seguido de um trabalho curto de 19 s: 36 h, 400 trechos. */
const curtos = (): Passo[] =>
  Array.from({ length: 200 }, (_, i): Passo[] => [["sem-motivo", 629], [i % 10 === 0 ? "agente" : "conversa-com-bot", 19]]).flat();

/** 36 h, quase tudo sem motivo, com uma espera curta pela pessoa e outra pela tarefa citada (há sugestão). */
export const longa = (): LinhaDeEsperas => {
  const passos = curtos();
  passos[101] = ["pessoa", 19];
  passos[201] = ["outra-tarefa", 19];
  passos[301] = ["pessoa", 19];
  return linha(passos, 38_000);
};

/** 36 h sem nenhuma causa conhecida: sem sugestão. */
export const semCausa = (): LinhaDeEsperas => linha(curtos(), null);

/** Registro antigo sem relógio: sem total, sem trechos. */
export const semRelogio = (): LinhaDeEsperas => ({ ...linha([], null), inicio: null, fim: null, totalMs: null });

/** As respostas da rota, uma por situação; a tarefa em andamento vem só com `aberta`, sem análise parcial. */
export const respostas = (): Record<"longa" | "semCausa" | "semRelogio" | "semAnalise" | "aberta" | "desligada", RespostaDeEsperas> => ({
  longa: { situacao: "pronta", analise: longa() },
  semCausa: { situacao: "pronta", analise: semCausa() },
  semRelogio: { situacao: "pronta", analise: semRelogio() },
  semAnalise: { situacao: "sem-analise" },
  aberta: { situacao: "aberta" },
  desligada: { situacao: "desligada" },
});
