// Aba Tokenomics: os números medidos (horas de agente, horas do dono, tarefas, custo) e as estimativas do registro privado.
// Só lê o banco e os arquivos. Falta de dado é `null`, nunca zero.
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { pastaDeTeste } from "./adapters/claude-code";
import type { OrcaItem, OrcaState } from "./adapters/orca";
import { codigoDaResposta } from "./codigo";
import type { Db } from "./db";
import { pontosPorTarefa } from "./desempenho";
import { donasDe, factoryDaTarefa, lerDeclaracao, seguemATarefa, SEM_FACTORY, SEM_NOME } from "./factories";
import { gastosDaResposta } from "./gastos";
import { callsByRun, metric } from "./metrics";
import { primeiroEspecialista } from "./risco";
import { tarefasDoOrca, type Tarefa } from "./tarefas";

export const DE = "2026-12-12";
const MINUTO = 60_000;
const HORA = 3_600_000;
const DIA = 24 * HORA;
/** São Paulo: UTC-3 fixo (sem horário de verão desde 2019). */
const FUSO = 3 * HORA;

export type Intervalo = [number, number];
type Tripla = [number, number, number];
interface Cenarios {
  baixo: number;
  provavel: number;
  alto: number;
}
export interface Pessoa extends Cenarios {
  a: Tripla;
  b: Tripla;
  porque: string | null;
}

/** O dia (aaaa-mm-dd) de São Paulo em que cai o instante. */
export const diaBR = (ms: number): string => new Date(ms - FUSO).toISOString().slice(0, 10);
/** O instante da meia-noite de São Paulo que abre o dia. */
const inicioDoDia = (dia: string): number => Date.parse(`${dia}T00:00:00Z`) + FUSO;

/** Arredonda para `n` casas decimais (uma, se não vier). */
const casas = (v: number, n = 1): number => Math.round(v * 10 ** n) / 10 ** n;

/** Os instantes de uma execução viram intervalos: dois a até `pausaMs` um do outro se unem. */
export function intervalosDeAgente(instantesMs: number[], pausaMs = 600_000): Intervalo[] {
  const saida: Intervalo[] = [];
  for (const t of [...instantesMs].sort((a, b) => a - b)) {
    const ultimo = saida.at(-1);
    if (ultimo && t - ultimo[1] <= pausaMs) ultimo[1] = t;
    else saida.push([t, t]);
  }
  return saida;
}

/** Uma janela de comando: do `tool_call` ao primeiro `tool_result` com o mesmo `ref`, na mesma execução. */
export interface Janela {
  de: number;
  ate: number;
  ferramenta: string;
}
/** Ferramentas em que a pessoa ou um agendamento espera: a pausa que elas cobrem não conta. */
const FERRAMENTAS_DE_ESPERA = ["AskUserQuestion", "ScheduleWakeup"];
/** Folga de 1 s nas pontas da janela: a janela que começa ou termina 1 s dentro da pausa ainda cobre. */
const FOLGA_MS = 1_000;

/**
 * Como `intervalosDeAgente`, com janelas de comando (B-1): uma pausa de mais de `pausaMs` conta quando uma janela de
 * comando mais longa que ela a cobre. Uma janela de espera (`FERRAMENTAS_DE_ESPERA`) que a cobre a tira da conta.
 */
export function contaIntervalos(instantesMs: number[], janelas: Janela[], pausaMs = 600_000): Intervalo[] {
  /** As janelas de comando que cobrem a pausa, com a folga nas pontas. */
  const cobertas = (a: number, b: number) => janelas.filter((j) => j.de <= a + FOLGA_MS && j.ate >= b - FOLGA_MS);
  /** Diz se a pausa longa conta como trabalho: nunca sob uma janela de espera; sim sob um comando mais longo que o limite. */
  const contaPausa = (a: number, b: number): boolean => {
    const cobrem = cobertas(a, b);
    if (cobrem.some((j) => FERRAMENTAS_DE_ESPERA.includes(j.ferramenta))) return false;
    return cobrem.some((j) => j.ate - j.de > pausaMs);
  };
  const saida: Intervalo[] = [];
  for (const t of [...instantesMs].sort((a, b) => a - b)) {
    const ultimo = saida.at(-1);
    if (ultimo && (t - ultimo[1] <= pausaMs || contaPausa(ultimo[1], t))) ultimo[1] = t;
    else saida.push([t, t]);
  }
  return saida;
}

/** O resto positivo de `ms` por `p` (ms antes de 1970 também). */
const resto = (ms: number, p: number): number => ((ms % p) + p) % p;
/** A hora de São Paulo de um instante, em 0 a 23. */
const horaBR = (ms: number): number => Math.floor(resto(ms - FUSO, DIA) / HORA);
/** Começo da hora cheia de São Paulo seguinte a `ms` (estrita: em hora cheia, vai para a próxima). */
const proximaHora = (ms: number): number => ms - resto(ms - FUSO, HORA) + HORA;
/** Começo do próximo dia de São Paulo depois de `ms`. */
const proximaMeiaNoite = (ms: number): number => ms - resto(ms - FUSO, DIA) + DIA;

/** Minutos de agente por hora de São Paulo, por dia: 24 inteiros por dia com trabalho; dia sem trabalho não sai. */
export function minutosPorHora(intervalos: Intervalo[]): Record<string, number[]> {
  const saida: Record<string, number[]> = {};
  for (const [a, b] of intervalos) {
    for (let de = a; de < b; ) {
      const fim = Math.min(b, proximaHora(de));
      const dia = diaBR(de);
      (saida[dia] ??= new Array<number>(24).fill(0))[horaBR(de)]! += (fim - de) / MINUTO;
      de = fim;
    }
  }
  for (const horas of Object.values(saida)) for (let h = 0; h < 24; h++) horas[h] = Math.round(horas[h]!);
  return saida;
}

/** Horas de uma execução por dia de São Paulo: corta na meia-noite de cada dia. */
export function horasAbertasPorDia(inicioMs: number, fimMs: number): Record<string, number> {
  const saida: Record<string, number> = {};
  for (let de = inicioMs; de < fimMs; ) {
    const fim = Math.min(fimMs, proximaMeiaNoite(de));
    const dia = diaBR(de);
    saida[dia] = (saida[dia] ?? 0) + (fim - de) / HORA;
    de = fim;
  }
  return saida;
}

/** Horas do período que já passaram: a partir de 12/12 (ou do início, se for depois) até o agora ou o fim; nunca negativo. */
export function horasQuePassaram(inicioMs: number, fimMs: number, agoraMs: number): number {
  const de = Math.max(inicioMs, inicioDoDia(DE));
  return Math.max(0, Math.min(fimMs, agoraMs) - de) / HORA;
}

/** Junta os intervalos que se sobrepõem ou se tocam, para o tempo de relógio não contar duas vezes. */
export function uniao(l: Intervalo[]): Intervalo[] {
  const saida: Intervalo[] = [];
  for (const [a, b] of [...l].sort((x, y) => x[0] - y[0])) {
    const ultimo = saida.at(-1);
    if (ultimo && a <= ultimo[1]) ultimo[1] = Math.max(ultimo[1], b);
    else saida.push([a, b]);
  }
  return saida;
}

/** Soma das durações dos intervalos, em ms. */
export const somaMs = (l: Intervalo[]): number => l.reduce((s, [a, b]) => s + b - a, 0);

/** O máximo de intervalos de tamanho positivo ao mesmo tempo; os que só se tocam não são paralelos. */
export function pico(l: Intervalo[]): number {
  const bordas = l.flatMap(([a, b]): [number, number][] => (b > a ? [[a, 1], [b, -1]] : [])).sort((x, y) => x[0] - y[0] || x[1] - y[1]);
  let abertos = 0;
  let maximo = 0;
  for (const [, d] of bordas) maximo = Math.max(maximo, (abertos += d));
  return maximo;
}

/** Blocos de mensagens a até `gapMin` uma da outra, com folga antes e depois; o bloco conta no dia em que começou. */
export function horasDoDono(instantesMs: number[], gapMin: number, antesMin = 2, depoisMin = 3): { horas: number | null; porDia: Record<string, number> } {
  const msPorDia = new Map<string, number>();
  let total = 0;
  for (const [a, b] of intervalosDeAgente(instantesMs, gapMin * MINUTO)) {
    const ms = b - a + (antesMin + depoisMin) * MINUTO;
    const dia = diaBR(a);
    msPorDia.set(dia, (msPorDia.get(dia) ?? 0) + ms);
    total += ms;
  }
  return { horas: instantesMs.length ? total / HORA : null, porDia: Object.fromEntries([...msPorDia].map(([d, ms]) => [d, ms / HORA])) };
}

// Começos de texto que não são fala do dono (listas A a D do contrato). Nenhum nome de projeto, serviço ou pessoa.
const NAO_E_FALA = [
  // A: avisos de sistema e de ferramenta
  "Look around:", "Orca restarted", "Teto da folha", "You have ", "[Your ", "<orca_context>", "Name this chat", "Generate a short",
  "You are executing", "You are working", "Tarefa:", "<task-notification", "<system-reminder", "[SYSTEM", "[Orca",
  "This session is being continued", "Caveat:", "<command-", "<local-command", "[Request interrupted", "<bash-", "Papel:", "Automation", "[Artifact",
  "Base directory for this skill", "[Image: source:", "Another Claude session", "Card google-setup", "One line per fact",
  "# Update Config Skill", "# Define Command", "# Design Command", "[imagem omitida] [Orca",
  // B: pedidos automáticos ou de agente
  "Alarme ", "Siga skills/", "Please carry out", "<cross-session", "Card de configuração de serviço externo", "Owner's rules",
  // C: prompts de coordenador a trabalhador
  "Os comandos `npx", "Um ajuste só", "# Dossiê", "Revise (somente", "Revise os testes", "Spec: cvg", "Continue a tarefa", "Continue a task_",
  "Use a ferramenta", "Sem usar ferramentas", "Falta achar a saída", "Situação: os gates", "Ela não está editando",
  // D: alarmes e automações
  "[The skills from your", "Alerta ", "Fila de ", "Your name is ", "Relatório semanal em português, para o dono", "Avaliação semanal do plano",
  "[Agent mail", "## First run", "## Skills", "- item ", "Siga a skill", "Alerta diário", "Daily Factory loop", "Resumo semanal de projeto.",
  "Fila do dia", "Confira o worker", "Teto do ", "Configuração de serviço externo iniciada", "Resumo semanal do ",
];
/** Em qualquer posição: avisos do Orca e carta de outro agente. */
const EXCLUI_NO_MEIO = ["──── From:", "[Orca: it is ", "[Orca: if this needs"];
/** Avisos colados à fala: saem antes do julgamento (o colchete ou a linha deles). */
const AVISO_COLADO = /^(?:\[(?:Since your last|Orca: if)[^\]]*\]|If your owner's message[^\n]*)\s*/;
/** Começos de aviso que pode ocupar um bloco `<<< >>>` ou um parágrafo inteiro. */
const AVISO_DO_COMECO = /^(?:\[Orca|\[Your |If your owner's message)/;
const FIM_DO_CONTEXTO = "</orca_context>";

/** Diz se o texto começa como aviso ou pedido automático, e não como fala. */
const comecaComoAviso = (t: string): boolean => NAO_E_FALA.some((p) => t.startsWith(p));

/** O texto da fala do dono, sem o contexto e os avisos do começo; `null` quando não é fala. */
export function falaDoDono(texto: string): string | null {
  const contexto = texto.lastIndexOf(FIM_DO_CONTEXTO);
  let t = (contexto < 0 ? texto : texto.slice(contexto + FIM_DO_CONTEXTO.length)).trim();
  if (EXCLUI_NO_MEIO.some((p) => t.includes(p))) return null;
  for (;;) {
    const aviso = AVISO_DO_COMECO.test(t);
    const bloco = aviso ? t.lastIndexOf("\n>>>\n") : -1;
    if (bloco >= 0) t = t.slice(bloco + "\n>>>\n".length).trim();
    else if (AVISO_COLADO.test(t)) t = t.replace(AVISO_COLADO, "");
    else if (aviso) {
      const fim = t.indexOf("\n\n");
      if (fim < 0 || t.startsWith("[Your SOUL")) return null;
      t = t.slice(fim + 2).trim();
    } else break;
  }
  // os prefixos que começam com colchete valem antes de o colchete sair
  if (comecaComoAviso(t)) return null;
  t = t.replace(/^\[[^\]]*\]\s*/, "");
  return t === "" || comecaComoAviso(t) ? null : t;
}

/** A mesma fala entregue de novo (fila e entrega) difere em espaços e marcas de imagem; fala curta nunca é cópia. */
const chaveDaCopia = (fala: string): string | null => (fala.length > 25 ? fala.replace(/\[Image #\d+\]|\s/g, "").slice(0, 200) : null);

/** Os instantes (ms) das falas do dono no banco. Subagente recebe o pedido de outro agente, não do dono. */
export function mensagensDoDono(db: Db, janela?: { de: string; ate: string }): number[] {
  const linhas = db.raw
    .prepare(
      `SELECT e.ts, e.body, r.project FROM event e JOIN run r ON r.id = e.run_id
       WHERE e.type = 'message' AND e.name = 'user' AND e.ts IS NOT NULL AND e.ref IS NOT 'automatico'
         AND r.source = 'claude-code' AND r.kind NOT IN ('subagent', 'fabrica_role')
       ORDER BY e.ts, e.id`,
    )
    .all() as unknown as { ts: string; body: string | null; project: string }[];
  const contada = new Map<string, number>(); // chave da fala → hora da cópia que contou
  const saida: number[] = [];
  for (const l of linhas) {
    // a pasta também é conferida aqui: a linha gravada antes da marca `automatico` não a tem
    if (pastaDeTeste(l.project)) continue;
    const fala = falaDoDono(l.body ?? "");
    const ms = Date.parse(l.ts);
    if (fala === null || Number.isNaN(ms)) continue;
    // a janela vale antes da cópia: fala de fora não serve de referência
    if (janela && (diaBR(ms) < janela.de || diaBR(ms) > janela.ate)) continue;
    const chave = chaveDaCopia(fala);
    if (chave !== null) {
      const antes = contada.get(chave);
      if (antes !== undefined && ms - antes <= HORA) continue;
      contada.set(chave, ms);
    }
    saida.push(ms);
  }
  return saida;
}

/** Arquivo de estimativas, na pasta de desempenho da Factory (`FABRICA_DESEMPENHO_DIR` ou o padrão). */
export const caminhoDasEstimativas = (): string => join(process.env.FABRICA_DESEMPENHO_DIR ?? join(homedir(), ".local/share/factory"), "tokenomics", "estimativas.jsonl");

export interface Estimativa {
  a?: Tripla;
  b?: Tripla;
  porque?: string;
  classe?: string;
}
export interface Estimativas {
  ausente: boolean;
  quebradas: number;
  porNumero: Map<number, Estimativa>;
  terceira: Record<string, unknown> | null;
}

/** Diz se o valor é um objeto que não é nulo nem lista. */
const objeto = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
/** Diz se o valor é uma lista de três números finitos. */
const tripla = (v: unknown): v is Tripla => Array.isArray(v) && v.length === 3 && v.every((x) => typeof x === "number" && Number.isFinite(x));

/** Os únicos campos da terceira estimativa que saem para o consumidor; o resto do registro não passa daqui. */
const CAMPOS_TERCEIRA = ["prs", "prsLidos", "entregas", "min", "max", "porTamanho"] as const;
/** Copia só os campos liberados da terceira estimativa. */
const terceiraPublica = (v: Record<string, unknown>): Record<string, unknown> => {
  const saida: Record<string, unknown> = {};
  for (const campo of CAMPOS_TERCEIRA) if (campo in v) saida[campo] = v[campo];
  return saida;
};

/** Leitura tolerante do registro: linha que não lê é contada; arquivo ausente não é erro (outra falha é). */
export function lerEstimativas(caminho: string): Estimativas {
  const saida: Estimativas = { ausente: false, quebradas: 0, porNumero: new Map(), terceira: null };
  let texto: string;
  try {
    texto = readFileSync(caminho, "utf8");
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e;
    return { ...saida, ausente: true };
  }
  for (const bruta of texto.split("\n")) {
    if (!bruta.trim()) continue;
    let linha: unknown;
    try {
      linha = JSON.parse(bruta);
    } catch {
      linha = null;
    }
    if (objeto(linha) && objeto(linha.terceira)) saida.terceira = terceiraPublica(linha.terceira);
    else if (objeto(linha) && typeof linha.n === "number") {
      const atual = saida.porNumero.get(linha.n) ?? {};
      if (tripla(linha.a)) atual.a = linha.a;
      if (tripla(linha.b)) atual.b = linha.b;
      if (typeof linha.porque === "string") atual.porque = linha.porque;
      if (typeof linha.classe === "string") atual.classe = linha.classe;
      saida.porNumero.set(linha.n, atual);
    } else saida.quebradas++;
  }
  return saida;
}

/** Junta as duas estimativas: o menor baixo, a média dos prováveis e o maior alto. */
export function pessoaDe(a: Tripla, b: Tripla, porque: string | null): Pessoa {
  return { baixo: Math.min(a[0], b[0]), provavel: casas((a[1] + b[1]) / 2), alto: Math.max(a[2], b[2]), a, b, porque };
}

/** A média, por cenário, das pessoas já estimadas com os mesmos pontos; sem par, `null`. */
export function pelosPontos(pontos: number | null, tarefas: { pontos: number | null; pessoa: Cenarios | null }[]): (Cenarios & { n: number }) | null {
  if (pontos === null) return null;
  const pares = tarefas.flatMap((t) => (t.pontos === pontos && t.pessoa ? [t.pessoa] : []));
  if (!pares.length) return null;
  /** Média de um cenário entre os pares, com uma casa. */
  const media = (k: keyof Cenarios) => casas(pares.reduce((s, p) => s + p[k], 0) / pares.length);
  return { baixo: media("baixo"), provavel: media("provavel"), alto: media("alto"), n: pares.length };
}

/** Sem as duas estimativas, vale a média das já estimadas com os mesmos pontos (R-4); a média não alimenta outra média. */
export function comPelosPontos<T extends { situacao: string; produto: boolean; pontos: number | null; pessoa: (Cenarios & Partial<Pessoa>) | null }>(lidas: T[]) {
  return lidas.map((t) => {
    if (t.pessoa || t.situacao !== "concluida" || !t.produto) return t;
    const m = pelosPontos(t.pontos, lidas);
    return m ? { ...t, pessoa: { baixo: m.baixo, provavel: m.provavel, alto: m.alto, porque: null, pelosPontos: m.n } } : t;
  });
}

const SITUACAO: Record<string, "concluida" | "andamento" | "espera" | "planejada"> = {
  done: "concluida",
  in_progress: "andamento",
  needs_you: "espera",
  waiting: "espera",
  planned: "planejada",
};

/** As paradas e a reabertura saem do histórico do Orca; sem histórico, não há o que afirmar (`null`). */
function doHistorico(item: OrcaItem | undefined, agora: number) {
  if (!item?.historico) return { paradas: null, esperaMin: null, nivel: null, refaz: null };
  let anterior: string | null = null;
  let desde: number | null = null;
  let esperaMs = 0;
  let paradas = 0;
  let reaberturas = 0;
  for (const m of [...item.historico].sort((a, b) => Date.parse(a.em) - Date.parse(b.em))) {
    if (m.para === "needs_you" && anterior !== null && anterior !== "needs_you") paradas++;
    if (anterior === "done" && m.para !== "done") reaberturas++;
    if (m.para === "needs_you") desde ??= Date.parse(m.em);
    else if (desde !== null) {
      esperaMs += Date.parse(m.em) - desde;
      desde = null;
    }
    anterior = m.para;
  }
  if (desde !== null) esperaMs += agora - desde;
  return {
    paradas,
    esperaMin: Math.round(esperaMs / MINUTO),
    nivel: paradas === 0 ? 5 : paradas <= 2 ? 4 : 3,
    // o histórico do Orca não traz o motivo da reabertura
    refaz: reaberturas ? { motivo: null, n: reaberturas } : null,
  };
}

/** `cambio` e `fontes` vêm da configuração da folha base; ausente ou ilegível, `null`. */
function lerConfiguracao() {
  try {
    const lida: unknown = JSON.parse(readFileSync("config/tokenomics.json", "utf8"));
    if (objeto(lida)) return { config: "ok" as const, cambio: lida.cambio ?? null, fontes: lida.fontes ?? null };
  } catch {
    // dito em `janela.config`; a resposta segue
  }
  return { config: "ausente" as const, cambio: null, fontes: null };
}

/** Os instantes (eventos e usos com hora) de cada execução que conta, numa consulta só. */
function intervalosDasExecucoes(db: Db): Map<number, Intervalo[]> {
  const ids = (db.raw.prepare("SELECT DISTINCT u.run_id AS id FROM usage u JOIN run r ON r.id = u.run_id WHERE r.kind <> 'fabrica_role'").all() as { id: number }[]).map((r) => r.id);
  const json = JSON.stringify(ids);
  const instantes = new Map<number, number[]>(ids.map((id) => [id, []]));
  const consulta = db.raw.prepare(
    `SELECT run_id, ts FROM event WHERE run_id IN (SELECT value FROM json_each(?1)) AND ts IS NOT NULL
     UNION ALL SELECT run_id, ts FROM usage WHERE run_id IN (SELECT value FROM json_each(?1)) AND ts IS NOT NULL`,
  );
  for (const l of consulta.iterate(json) as Iterable<{ run_id: number; ts: string }>) {
    const ms = Date.parse(l.ts);
    if (!Number.isNaN(ms)) instantes.get(l.run_id)!.push(ms);
  }
  // as janelas de comando: do tool_call ao primeiro tool_result com o mesmo ref (uma consulta; a chamada sem resposta não entra)
  const janelas = new Map<number, Janela[]>(ids.map((id) => [id, []]));
  const primeiro = new Map<number, { run_id: number; ferramenta: string; de: number; ate: number }>();
  const comandos = db.raw.prepare(
    `SELECT tc.id AS chamada, tc.run_id, tc.name AS ferramenta, tc.ts AS de, tr.ts AS ate
     FROM event tc JOIN event tr ON +tr.run_id = tc.run_id AND tr.ref = tc.ref AND tr.type = 'tool_result'
     WHERE tc.type = 'tool_call' AND tc.ref IS NOT NULL AND tc.ts IS NOT NULL AND tr.ts IS NOT NULL
       AND tc.run_id IN (SELECT value FROM json_each(?1))`,
  );
  for (const l of comandos.iterate(json) as Iterable<{ chamada: number; run_id: number; ferramenta: string | null; de: string; ate: string }>) {
    const [de, ate] = [Date.parse(l.de), Date.parse(l.ate)];
    if (Number.isNaN(de) || Number.isNaN(ate) || ate <= de) continue;
    const atual = primeiro.get(l.chamada);
    // o primeiro tool_result com o mesmo ref fecha a janela
    if (atual === undefined || ate < atual.ate) primeiro.set(l.chamada, { run_id: l.run_id, ferramenta: l.ferramenta ?? "?", de, ate });
  }
  for (const j of primeiro.values()) janelas.get(j.run_id)!.push({ de: j.de, ate: j.ate, ferramenta: j.ferramenta });
  return new Map([...instantes].map(([id, l]) => [id, contaIntervalos(l, janelas.get(id) ?? [])]));
}

/** A conta de cada execução, guardada por banco: só se refaz quando o último ingest muda (B-12). */
const contaGuardada = new WeakMap<Db, { ingestao: string; porExecucao: Map<number, Intervalo[]> }>();

/** `meta.last_ingest` é gravado no fim do ingest, depois de todas as linhas: a conta guardada nunca lê linha pela metade. */
function intervalosGuardados(db: Db): Map<number, Intervalo[]> {
  const ingestao = (db.raw.prepare("SELECT value FROM meta WHERE key = 'last_ingest'").get() as { value: string } | undefined)?.value;
  if (ingestao === undefined) return intervalosDasExecucoes(db);
  const guardada = contaGuardada.get(db);
  if (guardada?.ingestao === ingestao) return guardada.porExecucao;
  const porExecucao = intervalosDasExecucoes(db);
  contaGuardada.set(db, { ingestao, porExecucao });
  return porExecucao;
}

/**
 * Horas de agente de cada factory no trecho (`to` exclusivo): a conta de intervalos da aba Tokenomics, cortada nos limites
 * do trecho. "Sem factory" são os bots. Quem não teve agente no trecho não aparece (quem chama lê como zero).
 */
export function trabalhoDeAgente(db: Db, trecho: { from: Date; to: Date }, dona: Map<number, string>): Record<string, number> {
  const [de, ate] = [trecho.from.getTime(), trecho.to.getTime()];
  const porFactory: Record<string, number> = {};
  for (const [id, intervalos] of intervalosGuardados(db)) {
    const factory = dona.get(id) ?? SEM_FACTORY;
    for (const [a, b] of intervalos) {
      const dentro = Math.min(b, ate) - Math.max(a, de);
      if (dentro > 0) porFactory[factory] = (porFactory[factory] ?? 0) + dentro;
    }
  }
  return porFactory;
}

/** Soma em nano-dólar; `null` quando nenhuma chamada tem preço. */
const somaNula = (xs: (number | null)[]): number | null => xs.reduce<number | null>((s, x) => (x === null ? s : (s ?? 0) + x), null);
/** Nano-dólar em dólar; `null` continua `null`. */
const dolar = (nano: number | null): number | null => (nano === null ? null : nano / 1e9);
/** O instante em que este processo subiu (ms): a chegada só conta o que foi lido depois dele. */
const arranque = (): number => Date.now() - process.uptime() * 1000;

/**
 * As tentativas recusadas pela Fábrica (`meta` 'recusadas', gravada pelo `derive`): uma por sessão com chamada no período.
 * O custo é tudo ou nada: uma chamada sem preço deixa a tentativa sem custo calculado (`null`); `somaNula` não serve aqui.
 * Sem a chave, `null`: falta o registro, e a lista vazia não entra no lugar dele.
 */
function tentativasRecusadas(db: Db, dona: Map<number, string>, naJanela: (dia: string) => boolean): { dia: string; factory: string; nano: number | null }[] | null {
  const linha = db.raw.prepare("SELECT value FROM meta WHERE key = 'recusadas'").get() as { value: string } | undefined;
  if (!linha) return null;
  const lida: unknown = JSON.parse(linha.value);
  const sessoes = Array.isArray(lida) ? (lida as unknown[]).filter((s): s is string => typeof s === "string") : [];
  const ids = (db.raw.prepare("SELECT id FROM run WHERE external_id IN (SELECT value FROM json_each(?1))").all(JSON.stringify(sessoes)) as unknown as { id: number }[]).map((r) => r.id);
  const saida: { dia: string; factory: string; nano: number | null }[] = [];
  for (const [id, lista] of callsByRun(db, ids)) {
    // o dia é o da última chamada com instante; sem nenhum, a tentativa não cai em dia nenhum e não entra
    const instantes = lista.flatMap((c) => (c.ts === null ? [] : [Date.parse(c.ts)])).filter((ms) => !Number.isNaN(ms));
    if (!instantes.length) continue;
    const dia = diaBR(Math.max(...instantes));
    if (!naJanela(dia)) continue;
    const m = metric(lista);
    saida.push({ dia, factory: dona.get(id) ?? SEM_FACTORY, nano: m.missing === 0 ? m.nanoUsd : null });
  }
  return saida;
}

/** Monta a resposta da aba Tokenomics, de `DE` até hoje: por dia e factory, por tarefa, horas da pessoa, gastos, risco e estimativas. O que não se mede sai `null`. */
export function montaContas(db: Db, agora: Date, subiuEm = arranque()) {
  const ate = diaBR(agora.getTime());
  const dias: string[] = [];
  for (let t = inicioDoDia(DE); diaBR(t) <= ate; t += DIA) dias.push(diaBR(t));
  /** Diz se o dia está no período da conta. */
  const naJanela = (dia: string) => dia >= DE && dia <= ate;

  const declaradas = lerDeclaracao().declaradas;
  const factories = [...declaradas.map((d) => ({ id: d.id, nome: d.nome, produto: d.id !== "principal" })), { id: SEM_FACTORY, nome: SEM_NOME, produto: false }];
  const tarefas = tarefasDoOrca(db, agora.getTime());
  const base = donasDe(db).peloProjeto;
  const dona = seguemATarefa(base, tarefas);

  const intervalos = intervalosGuardados(db);
  const chamadas = callsByRun(db, [...intervalos.keys()]);

  // por dia e factory (e a linha `todas`): os intervalos cortados na meia-noite e o custo das chamadas do dia
  const celulas = new Map<string, { pedacos: Intervalo[]; nano: number | null }>();
  /** As somas do dia para a factory e para a linha "todas", criadas na primeira vez. */
  const celulasDe = (dia: string, factory: string) =>
    ["todas", factory].map((f) => {
      const chave = `${dia}|${f}`;
      let c = celulas.get(chave);
      if (!c) celulas.set(chave, (c = { pedacos: [], nano: null }));
      return c;
    });
  for (const [id, lista] of intervalos) {
    const factory = dona.get(id) ?? SEM_FACTORY;
    for (const [a, b] of lista) {
      let de = a;
      do {
        const dia = diaBR(de);
        const fim = Math.min(b, inicioDoDia(dia) + DIA);
        if (naJanela(dia)) for (const c of celulasDe(dia, factory)) c.pedacos.push([de, fim]);
        de = fim;
      } while (de < b);
    }
    for (const chamada of chamadas.get(id) ?? []) {
      const ms = chamada.ts === null ? NaN : Date.parse(chamada.ts);
      if (Number.isNaN(ms) || !naJanela(diaBR(ms))) continue;
      for (const c of celulasDe(diaBR(ms), factory)) c.nano = somaNula([c.nano, chamada.nanoUsd]);
    }
  }
  // horas de execução por dia e factory (e `todas`): as execuções com uso e início e fim gravados, cortadas na meia-noite
  const abertas = new Map<string, number>();
  /** Acumula horas de execução numa chave de dia e factory. */
  const somaAbertas = (chave: string, h: number) => abertas.set(chave, (abertas.get(chave) ?? 0) + h);
  const datas = db.raw.prepare("SELECT id, started_at, ended_at FROM run WHERE id IN (SELECT value FROM json_each(?1))").all(JSON.stringify([...intervalos.keys()])) as unknown as { id: number; started_at: string | null; ended_at: string | null }[];
  for (const r of datas) {
    if (!r.started_at || !r.ended_at) continue;
    const [a, b] = [Date.parse(r.started_at), Date.parse(r.ended_at)];
    if (Number.isNaN(a) || Number.isNaN(b)) continue;
    const factory = dona.get(r.id) ?? SEM_FACTORY;
    for (const [dia, h] of Object.entries(horasAbertasPorDia(a, b))) {
      if (!naJanela(dia)) continue;
      somaAbertas(`${dia}|${factory}`, h);
      somaAbertas(`${dia}|todas`, h);
    }
  }
  // horas de agente por factory, hora a hora de São Paulo (sem a linha "todas": a soma é feita no navegador)
  const deFactory = new Map<string, Intervalo[]>();
  for (const [id, lista] of intervalos) {
    const factory = dona.get(id) ?? SEM_FACTORY;
    let juntos = deFactory.get(factory);
    if (!juntos) deFactory.set(factory, (juntos = []));
    for (const i of lista) juntos.push(i);
  }
  const horasDoDia: Record<string, Record<string, number[]>> = {};
  for (const [factory, lista] of deFactory) {
    const porDia = Object.entries(minutosPorHora(lista)).filter(([dia]) => naJanela(dia));
    if (porDia.length) horasDoDia[factory] = Object.fromEntries(porDia);
  }

  // horas de agente do dia: os mesmos minutos inteiros do mapa ("todas" soma as factories), sem arredondar de novo
  /** Horas de agente do dia, a partir dos mesmos minutos inteiros do mapa hora a hora. */
  const horasDeAgente = (dia: string, factory: string): number =>
    (factory === "todas" ? Object.values(horasDoDia) : [horasDoDia[factory] ?? {}]).reduce((s, porDia) => s + (porDia[dia]?.reduce((a, m) => a + m, 0) ?? 0), 0) / 60;

  /** A linha de um dia e factory; sem trabalho medido, horas de agente, relógio, média e pico são `null`. */
  const linhaDoDia = (dia: string, factory: string) => {
    const c = celulas.get(`${dia}|${factory}`);
    const aberta = abertas.get(`${dia}|${factory}`);
    const horasAbertas = aberta === undefined ? null : casas(aberta);
    if (!c?.pedacos.length) return { dia, factory, horasAgente: null, horasRelogio: null, media: null, pico: null, usd: dolar(c?.nano ?? null), horasAbertas };
    const agente = somaMs(c.pedacos);
    const relogio = somaMs(uniao(c.pedacos));
    return { dia, factory, horasAgente: horasDeAgente(dia, factory), horasRelogio: casas(relogio / HORA), media: relogio ? casas(agente / relogio, 2) : null, pico: pico(c.pedacos), usd: dolar(c.nano), horasAbertas };
  };
  const porDia = dias.flatMap((dia) => ["todas", ...factories.map((f) => f.id).filter((id) => celulas.has(`${dia}|${id}`))].map((f) => linhaDoDia(dia, f)));

  const estimativas = lerEstimativas(caminhoDasEstimativas());
  const pontos = pontosPorTarefa();
  const meta = db.raw.prepare("SELECT value FROM meta WHERE key = 'orca'").get() as { value: string } | undefined;
  const itens = new Map((meta ? ((JSON.parse(meta.value) as OrcaState).items ?? []) : []).map((i) => [i.number, i]));
  const produtos = new Set(factories.filter((f) => f.produto).map((f) => f.id));

  /** A linha da tarefa; cancelada, de situação desconhecida ou concluída fora do período não sai. */
  const daTarefa = (t: Tarefa) => {
    const situacao = SITUACAO[t.estado ?? ""];
    const fim = situacao === "concluida" ? (t.terminadaEm ?? t.atualizadaEm) : null;
    // canceladas e de situação desconhecida ficam de fora; concluída, só a que terminou na janela
    if (!situacao || (situacao === "concluida" && !(fim && naJanela(diaBR(Date.parse(fim)))))) return [];
    const factory = factoryDaTarefa(t, base);
    const estimativa = estimativas.porNumero.get(t.numero);
    const produto = produtos.has(factory) && estimativa?.classe !== "manutencao";
    const concluida = situacao === "concluida";
    const lista = t.execucoes.flatMap((id) => intervalos.get(id) ?? []);
    const comecos = [...t.despachos.map((d) => (d.inicio === null ? NaN : Date.parse(d.inicio))), ...lista.map((i) => i[0])].filter(Number.isFinite);
    const item = itens.get(t.numero);
    return [
      {
        n: t.numero,
        titulo: t.titulo,
        factory,
        situacao,
        pontos: pontos.get(t.numero) ?? null,
        inicio: comecos.length ? new Date(comecos.reduce((a, b) => Math.min(a, b))).toISOString() : null,
        fim,
        relogioMin: lista.length ? Math.round(somaMs(uniao(lista)) / MINUTO) : null,
        horasAgente: lista.length ? casas(somaMs(lista) / HORA) : null,
        usd: dolar(somaNula(t.execucoes.flatMap((id) => chamadas.get(id) ?? []).map((c) => c.nanoUsd))),
        ...doHistorico(item, agora.getTime()),
        produto,
        pessoa: concluida && produto && estimativa?.a && estimativa.b ? pessoaDe(estimativa.a, estimativa.b, estimativa.porque ?? null) : null,
        esperaDono: item?.status === "needs_you",
        fora: !concluida || produto ? null : factory === SEM_FACTORY ? "sem-factory" : "manutencao",
        agentes: t.execucoes.length || null,
      },
    ];
  };
  const lidas = tarefas.flatMap(daTarefa);
  const comPessoa = comPelosPontos(lidas);

  const falas = mensagensDoDono(db, { de: DE, ate });
  const respostas = (db.raw.prepare("SELECT em FROM item_evento WHERE quem = 'owner'").all() as { em: string }[]).map((r) => Date.parse(r.em)).filter(Number.isFinite);
  /** Quantos instantes caem no período. */
  const contados = (l: number[]) => l.filter((ms) => naJanela(diaBR(ms))).length;
  const [baixo, provavel, alto] = [10, 20, 30].map((gap) => horasDoDono([...falas, ...respostas], gap).porDia);
  /** Horas com uma casa; dia sem dado é `null`. */
  const horas = (v: number | undefined) => (v === undefined ? null : casas(v));

  // o risco medido: do começo de cada supervisor até a primeira chamada ao modelo do primeiro especialista (risco.ts)
  const runs = (db.raw.prepare("SELECT id, papel, role, started_at FROM run").all() as unknown as { id: number; papel: string | null; role: string | null; started_at: string | null }[]).map((r) => {
    const ms = r.started_at ? Date.parse(r.started_at) : NaN;
    return { id: r.id, papel: r.papel, role: r.role, inicio: Number.isNaN(ms) ? null : ms };
  });
  const primeiraChamada = new Map<number, number>();
  for (const l of db.raw.prepare("SELECT run_id, MIN(ts) AS ts FROM usage WHERE ts IS NOT NULL GROUP BY run_id").all() as unknown as { run_id: number; ts: string }[]) {
    const ms = Date.parse(l.ts);
    if (!Number.isNaN(ms)) primeiraChamada.set(l.run_id, ms);
  }
  const filhos = (db.raw.prepare("SELECT from_id, to_id FROM edge WHERE kind = 'spawn'").all() as unknown as { from_id: number; to_id: number }[]).map((l): [number, number] => [l.from_id, l.to_id]);
  const primeiro = primeiroEspecialista(runs, primeiraChamada, filhos)
    .map((s) => ({ dia: diaBR(s.inicio), factory: dona.get(s.id) ?? SEM_FACTORY, segundos: s.segundos }))
    .filter((x) => naJanela(x.dia));

  const { config, cambio, fontes } = lerConfiguracao();
  const faltaEstimativa = comPessoa.some((t) => t.situacao === "concluida" && t.produto && !t.pessoa);
  return {
    janela: {
      de: DE,
      ate,
      geradoEm: agora.toISOString(),
      estimativas: estimativas.ausente ? "ausente" : faltaEstimativa ? "parcial" : "ok",
      config,
      horasPassadas: casas(horasQuePassaram(inicioDoDia(DE), agora.getTime(), agora.getTime())),
    },
    factories,
    horasDoDia,
    dias: porDia,
    tarefas: comPessoa,
    dono: {
      porDia: dias.map((dia) => ({ dia, baixo: horas(baixo![dia]), provavel: horas(provavel![dia]), alto: horas(alto![dia]) })),
      mensagens: contados(falas),
      respostas: contados(respostas),
    },
    // o primeiro nível de "Cada centavo tem dono": as chamadas que a conta acima já leu
    gastos: gastosDaResposta(db, chamadas, dona, diaBR, agora, subiuEm),
    risco: { primeiro, recusadas: tentativasRecusadas(db, dona, naJanela) },
    // a segunda conta do Engenheiro: só lê a meta que o vigia grava (codigo.ts); sem ela, null
    codigo: codigoDaResposta(db, DE, ate),
    cambio,
    fontes,
    // sem a linha no registro o campo não sai (TK-R1)
    ...(estimativas.terceira ? { terceira: estimativas.terceira } : {}),
  };
}
