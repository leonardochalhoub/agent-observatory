// F62 agora-na-tela: o passo de agora em palavras (frase da página, linha do cartão e do nó "Na fila"). Puro: sem React.
import { int } from "../components/format";
import type { Agora } from "../server/agora";
import type { QuemEsta, SituacaoQuem } from "../server/quem-esta";
import { relogio, type Chave } from "./idioma";

export type PassoDaTela = Pick<Agora, "etapa" | "desde" | "worker" | "especialista" | "naFrente">;
type Tradutor = (chave: Chave, valores?: Record<string, string | number>) => string;
type Etapa = PassoDaTela["etapa"];

/** Hora de São Paulo em HH:MM (fuso fixo neste projeto); o mesmo `Intl` de `horaSP`, sem importar o servidor. */
const HORA_SP = new Intl.DateTimeFormat("en-GB", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

const FEMININOS = new Set(["alice", "iris", "beatriz", "raquel", "ester", "isabel", "ines", "ruth", "lis", "carmen", "malu", "noemi", "nair", "pilar", "fabi", "irene", "simone", "zoe", "aline", "clarice", "ondine"]);
const MASCULINOS_EM_A = new Set(["juca", "luca", "joca", "zeca"]);

/** Gênero "f" ou "m" pelo primeiro nome (lista de femininos, ou final "a" fora das exceções). Nome desconhecido sem "a" dá "m". */
export function generoDoNome(nome: string): "f" | "m" {
  const n = nome.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
  return FEMININOS.has(n) || (n.endsWith("a") && !MASCULINOS_EM_A.has(n)) ? "f" : "m";
}

/** Tempo negativo (relógio adiantado) conta como menos de 1 min. */
export function tempoDoPasso(desde: string, agoraMs: number, t: Tradutor): string {
  const min = Math.floor((agoraMs - Date.parse(desde)) / 60_000);
  if (min < 1) return t("menos de 1 min");
  // "{n} min" é da tokenomics.json, que format soma em TEXTOS só em execução: daí a conversão, como no tk
  if (min < 60) return t("{n} min" as Chave, { n: int(min) });
  return t("{h} h {m} min", { h: int(Math.floor(min / 60)), m: String(min % 60).padStart(2, "0") });
}

/** `null` quando não se sabe: nunca um zero nem um palpite. */
export function naFrenteDoPasso(p: PassoDaTela, t: Tradutor): string | null {
  if (p.naFrente === null) return null;
  return p.naFrente === 0 ? t("é a próxima") : t("{n} na frente", { n: int(p.naFrente) });
}

/** f e m: com o nome da WORKER; n: sem nome. */
const FRASES: Record<Etapa, { f: Chave; m: Chave; n: Chave }> = {
  fila: {
    f: "A WORKER **{nome}** espera vaga da máquina há **{tempo}**.",
    m: "O WORKER **{nome}** espera vaga da máquina há **{tempo}**.",
    n: "O código espera vaga da máquina há **{tempo}**.",
  },
  escrevendo: {
    f: "A WORKER **{nome}** está escrevendo o código há **{tempo}**.",
    m: "O WORKER **{nome}** está escrevendo o código há **{tempo}**.",
    n: "A folha está escrevendo o código há **{tempo}**.",
  },
  testando: {
    f: "O código da WORKER **{nome}** está em teste há **{tempo}**.",
    m: "O código do WORKER **{nome}** está em teste há **{tempo}**.",
    n: "O código está em teste há **{tempo}**.",
  },
  conferindo: {
    f: "O código da WORKER **{nome}** está sendo conferido em cópia limpa há **{tempo}**.",
    m: "O código do WORKER **{nome}** está sendo conferido em cópia limpa há **{tempo}**.",
    n: "O código está sendo conferido em cópia limpa há **{tempo}**.",
  },
  entregando: {
    f: "A WORKER **{nome}** está entregando o código há **{tempo}**.",
    m: "O WORKER **{nome}** está entregando o código há **{tempo}**.",
    n: "A folha está entregando o código há **{tempo}**.",
  },
};
const FILA_COM_LUGAR: { f: Chave; m: Chave; n: Chave } = {
  f: "A WORKER **{nome}** espera vaga da máquina há **{tempo}**, {fila}.",
  m: "O WORKER **{nome}** espera vaga da máquina há **{tempo}**, {fila}.",
  n: "O código espera vaga da máquina há **{tempo}**, {fila}.",
};

/** Frase da etapa em curso, com `**` no negrito; `agoraMs` em ms de época. Sem WORKER usa a frase neutra; na fila sem `naFrente`, omite o lugar. */
export function fraseDoPasso(p: PassoDaTela, agoraMs: number, t: Tradutor): string {
  const fila = p.etapa === "fila" ? naFrenteDoPasso(p, t) : null;
  const chaves = fila === null ? FRASES[p.etapa] : FILA_COM_LUGAR;
  const chave = chaves[p.worker ? generoDoNome(p.worker) : "n"];
  return t(chave, { nome: p.worker ?? "", tempo: tempoDoPasso(p.desde, agoraMs, t), ...(fila !== null && { fila }) });
}

/** As frases sem passo gravado, uma por situação (B-9); o trabalho de um só WORKER tem a sua. */
const FRASES_QUEM: Record<SituacaoQuem, Chave> = {
  trabalhando: "{n} WORKERS trabalham desde **{hora}**, há **{tempo}**.",
  sozinho: "O SUPERVISOR está sozinho com a tarefa desde **{hora}**, há **{tempo}**.",
  github: "Esperando o teste do GitHub desde **{hora}**, há **{tempo}**.",
  "entre-etapas": "Entre uma etapa e outra desde **{hora}**, há **{tempo}**.",
  ninguem: "Sem ninguém agora desde **{hora}**, há **{tempo}**.",
};
const UM_WORKER: Chave = "O WORKER trabalha desde **{hora}**, há **{tempo}**.";

/** Quem está com a tarefa sem passo gravado: a hora de São Paulo e o tempo desde ela (o relógio é `agoraMs`). Com `**`, o negrito. */
export function fraseDoQuem(quem: QuemEsta, agoraMs: number, t: Tradutor): string {
  const chave = quem.situacao === "trabalhando" && quem.workers === 1 ? UM_WORKER : FRASES_QUEM[quem.situacao];
  const hora = relogio(HORA_SP.format(Date.parse(quem.desde)));
  return t(chave, { n: int(quem.workers), hora, tempo: tempoDoPasso(quem.desde, agoraMs, t) });
}

/** "há X" e o lugar na fila, separados por " · "; `agoraMs` em ms de época. Sem `naFrente`, só o tempo. */
export function linhaDaFila(p: PassoDaTela, agoraMs: number, t: Tradutor): string {
  return [t("há {tempo}", { tempo: tempoDoPasso(p.desde, agoraMs, t) }), naFrenteDoPasso(p, t)].filter(Boolean).join(" · ");
}

const NO_CARTAO: Record<Etapa, Chave> = {
  fila: "na fila · {tempo}",
  escrevendo: "escrevendo · {tempo}",
  testando: "em teste · {tempo}",
  conferindo: "conferindo · {tempo}",
  entregando: "entregando · {tempo}",
};

/** Texto curto do cartão: a etapa e o tempo nela (min, ou h e min); `agoraMs` em ms de época. */
export function cartaoDoPasso(p: PassoDaTela, agoraMs: number, t: Tradutor): string {
  return t(NO_CARTAO[p.etapa], { tempo: tempoDoPasso(p.desde, agoraMs, t) });
}

/** Parte o texto nos pares de `**` (negrito); `**` sem par fica como está. */
export function partesDoTexto(s: string): { texto: string; forte: boolean }[] {
  return s
    .split(/\*\*(.+?)\*\*/)
    .map((texto, i) => ({ texto, forte: i % 2 === 1 }))
    .filter((p) => p.texto !== "");
}
