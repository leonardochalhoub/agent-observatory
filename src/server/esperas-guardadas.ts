// Tarefa 414: a análise de esperas das tarefas encerradas, guardada em `esperas.jsonl` na pasta de dados do painel.
// O arquivo só cresce e leva só números, horas e listas fechadas: nenhum texto de nota, frase, título ou nome.
import { appendFileSync, mkdirSync, readFileSync } from "node:fs";
import { loadavg } from "node:os";
import { join } from "node:path";
import type { OrcaState } from "./adapters/orca";
import { objeto, pasta } from "./agile/registro";
import type { Db } from "./db";
import { esperasDaTarefa, type Esperas, type Intervalo, type Motivo } from "./esperas";
import { clock } from "./metrics";

/** Versão da conta de esperas: mudou a conta, suba o número e as linhas antigas deixam de valer. */
export const VERSAO_DA_CONTA = 1;
const NOME = "esperas.jsonl";
/** A ingestão ainda lê o fim das sessões logo depois do fechamento. */
const FOLGA_DO_FECHO_MS = 2 * 60_000;
/** Carga da máquina a partir da qual as antigas esperam. */
const CARGA_LIMITE = 8;

/** Uma linha do arquivo. */
export interface LinhaDeEsperas {
  v: 1;
  conta: number;
  tarefa: number;
  fechadaEm: string;
  em: string;
  inicio: string | null;
  fim: string | null;
  totalMs: number | null;
  porMotivo: Record<Motivo, number>;
  causaMaior: Motivo | null;
  melhoriaMs: number | null;
  melhoriaTarefa: number | null;
  intervalos: Intervalo[];
  /** nenhuma chamada de modelo entra na conta */
  nanoUsd: 0;
}

/** Diz se a gravação está ligada; só `OBS_GRAVAR_ESPERAS=0` desliga. */
export const gravacaoLigada = (): boolean => process.env.OBS_GRAVAR_ESPERAS !== "0";

/** Tarefas encerradas do Orca: número e hora do fechamento. Sem Orca ou sem `closedAt`, fora. */
export function encerradas(db: Db): Map<number, string> {
  const meta = db.raw.prepare("SELECT value FROM meta WHERE key = 'orca'").get() as { value: string } | undefined;
  const itens = meta ? ((JSON.parse(meta.value) as OrcaState).items ?? []) : [];
  return new Map(
    itens.flatMap((i): [number, string][] => ((i.status === "done" || i.status === "canceled") && i.closedAt ? [[i.number, i.closedAt]] : [])),
  );
}

/** O conteúdo do arquivo; vazio se ele não existe, e outro erro lança. */
function texto(): string {
  try {
    return readFileSync(join(pasta(), NOME), "utf8");
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return "";
    throw e;
  }
}

/** A linha lida, ou `null` se está cortada, estragada ou é de outra conta. */
function daLinha(linha: string): LinhaDeEsperas | null {
  let l: unknown;
  try {
    l = JSON.parse(linha);
  } catch {
    return null;
  }
  if (!objeto(l) || l.v !== 1 || l.conta !== VERSAO_DA_CONTA || typeof l.tarefa !== "number" || typeof l.fechadaEm !== "string") return null;
  return objeto(l.porMotivo) && Array.isArray(l.intervalos) ? (l as unknown as LinhaDeEsperas) : null;
}

/** A última linha da conta atual de cada tarefa. Quem lê confere o `fechadaEm` com o fechamento de agora. */
export function leEsperas(): Map<number, LinhaDeEsperas> {
  const todas = new Map<number, LinhaDeEsperas>();
  for (const linha of texto().split("\n")) {
    const l = daLinha(linha);
    if (l) todas.set(l.tarefa, l);
  }
  return todas;
}

/** Acrescenta a análise numa linha nova; os campos são copiados um a um, para nenhum texto passar. */
function grava(analise: Esperas, fechadaEm: string, agora: number): void {
  const linha: LinhaDeEsperas = {
    v: 1,
    conta: VERSAO_DA_CONTA,
    tarefa: analise.tarefa,
    fechadaEm,
    em: new Date(agora).toISOString(),
    inicio: analise.inicio,
    fim: analise.fim,
    totalMs: analise.totalMs,
    porMotivo: analise.porMotivo,
    causaMaior: analise.causaMaior,
    melhoriaMs: analise.melhoria?.ms ?? null,
    melhoriaTarefa: analise.melhoria?.tarefa ?? null,
    intervalos: analise.intervalos.map(({ inicio, fim, motivo, esperado, tarefa }) => ({ inicio, fim, motivo, esperado, tarefa })),
    nanoUsd: 0,
  };
  const antes = texto();
  // meia linha no fim fica onde está: a nova começa na linha seguinte
  const quebra = antes === "" || antes.endsWith("\n") ? "" : "\n";
  mkdirSync(pasta(), { recursive: true, mode: 0o700 });
  appendFileSync(join(pasta(), NOME), `${quebra}${JSON.stringify(linha)}\n`, { mode: 0o600 });
}

/** A carga média do último minuto. */
const cargaDaMaquina = (): number => loadavg()[0]!;

/** O que a varredura recebe; tudo tem padrão. */
export interface Varredura {
  /** o relógio, em ms; o padrão respeita `OBS_NOW` */
  agora?: () => number;
  carga?: () => number;
  limite?: number;
  /** quando o processo subiu: fechamento depois disso é fecho novo */
  subida?: number;
  /** números pedidos pela rota; quem chama pode acrescentar entre um passo e outro */
  pedidas?: Set<number>;
  calcula?: typeof esperasDaTarefa;
}

/**
 * Analisa uma tarefa encerrada sem linha válida por passo e devolve o número gravado. Primeiro as pedidas e os fechos
 * novos, com qualquer carga; depois as antigas, da mais nova para a mais antiga, só com a carga abaixo do limite.
 * A conta que lança pula a tarefa até a próxima varredura, sem registrar nada.
 */
export function* varreEsperas(db: Db, opcoes: Varredura = {}): Generator<number> {
  const {
    agora = clock,
    carga = cargaDaMaquina,
    limite = CARGA_LIMITE,
    subida = Date.now() - process.uptime() * 1000,
    pedidas = new Set<number>(),
    calcula = esperasDaTarefa,
  } = opcoes;
  if (!gravacaoLigada()) return;
  const tentadas = new Set<number>();
  for (;;) {
    const linhas = leEsperas();
    const faltam = [...encerradas(db)]
      .filter(([n, em]) => !tentadas.has(n) && linhas.get(n)?.fechadaEm !== em && agora() - Date.parse(em) >= FOLGA_DO_FECHO_MS)
      .sort((a, b) => Date.parse(b[1]) - Date.parse(a[1]));
    const escolhida =
      faltam.find(([n]) => pedidas.has(n)) ?? faltam.find(([, em]) => Date.parse(em) >= subida) ?? (carga() < limite ? faltam[0] : undefined);
    if (!escolhida) return;
    const [numero, fechadaEm] = escolhida;
    tentadas.add(numero);
    pedidas.delete(numero);
    let analise: Esperas | null;
    try {
      analise = calcula(db, numero, agora());
    } catch {
      continue;
    }
    if (!analise) continue;
    grava(analise, fechadaEm, agora());
    yield numero;
  }
}
