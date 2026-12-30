// F330: quantas vagas há, desde quando cada uma está livre e o motivo que a fila escreveu. Só lê o banco e o registro da fila.
import { closeSync, fstatSync, openSync, readSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import type { OrcaState } from "./adapters/orca";
import type { Db } from "./db";

export type MotivoDaVaga = "fila-vazia" | "memoria" | "reservada" | "espera-outra" | "abrindo";
export interface Vagas {
  limite: number;
  /** itens do Orca, não `gone`, em `in_progress` */
  ocupadas: number;
  /** uma por vaga livre, a mais antiga primeiro; `desde` é `null` sem prova da hora */
  vazias: { desde: string | null; atrasada: boolean }[];
  motivo: MotivoDaVaga | null;
  /** hora da linha do registro que deu o motivo */
  motivoDesde: string | null;
}

const PADRAO = 7;
const FIM_DO_REGISTRO = 64 * 1024;
const ATRASO_MS = 60_000;
const DIA_MS = 86_400_000;
const LINHA = /^(\d\d)\/(\d\d) (\d\d):(\d\d):(\d\d) (\d+) em andamento \[[\d, ]*\]: (.+)$/;

/** Limite de vagas lido do texto; o que não for inteiro positivo cai no padrão. */
function limiteDe(valor: string | undefined): number {
  const n = /^\d+$/.test(valor ?? "") ? Number(valor) : 0;
  return Number.isSafeInteger(n) && n > 0 ? n : PADRAO;
}

/** O fim do registro da fila; ausente ou ilegível, vazio. Sem log: a mensagem do erro traz o caminho. */
function fimDoRegistro(): string {
  const caminho = process.env.OBS_FILA || join(homedir(), ".local/state/professor/log/vaga-cheia.log");
  try {
    // só arquivo comum: abrir um FIFO travaria o servidor
    if (!statSync(caminho).isFile()) return "";
    const fd = openSync(caminho, "r");
    try {
      const { size } = fstatSync(fd);
      const buffer = Buffer.alloc(Math.min(size, FIM_DO_REGISTRO));
      const lidos = readSync(fd, buffer, 0, buffer.length, size - buffer.length);
      return buffer.toString("utf8", 0, lidos);
    } finally {
      closeSync(fd);
    }
  } catch {
    return "";
  }
}

/** Hora de parede de São Paulo (UTC-3, sem horário de verão desde 2019) em ms UTC. */
const deSaoPaulo = (ano: number, mes: number, dia: number, h: number, min: number, s: number): number => Date.UTC(ano, mes - 1, dia, h + 3, min, s);

/** Traduz o motivo escrito no registro da fila; `null` se não for conhecido. */
function motivoDe(texto: string): MotivoDaVaga | null {
  if (texto === "fila vazia") return "fila-vazia";
  if (texto === "memória") return "memoria";
  if (texto.startsWith("a vaga que falta é a do ")) return "reservada";
  if (texto === "todas esperam a trilha") return "espera-outra";
  if (texto === "abre") return "abrindo";
  return null;
}

/** O motivo da última linha de estado, só quando a contagem dela é a do Orca. O texto da linha não sai daqui. */
function motivoDaFila(ocupadas: number, agora: Date): Pick<Vagas, "motivo" | "motivoDesde"> {
  const sem = { motivo: null, motivoDesde: null };
  const linha = fimDoRegistro()
    .split("\n")
    .map((l) => LINHA.exec(l.trimEnd()))
    .findLast((achado) => achado !== null);
  if (!linha || Number(linha[6]) !== ocupadas) return sem;
  const motivo = motivoDe(linha[7]!);
  if (motivo === null) return sem;
  const [dia, mes, h, min, s] = linha.slice(1, 6).map(Number) as [number, number, number, number, number];
  // o registro não tem ano: o de agora em São Paulo; se cair no futuro, o anterior
  const ano = new Date(agora.getTime() - 3 * 3_600_000).getUTCFullYear();
  const neste = deSaoPaulo(ano, mes, dia, h, min, s);
  const instante = neste - agora.getTime() > DIA_MS ? deSaoPaulo(ano - 1, mes, dia, h, min, s) : neste;
  return { motivo, motivoDesde: new Date(instante).toISOString() };
}

/**
 * Refaz o conjunto em andamento pela ordem das mudanças: a vaga k está livre desde a última vez em que a contagem caiu de k
 * para menos. Devolve a hora por k, ou `null` quando o histórico não chega à contagem que o Orca mostra.
 */
function livresDesde(db: Db, uids: string[], ocupadas: number): Map<number, string> | null {
  // consulta pela chave (item, evento); o desempate na mesma hora é o número do evento
  const linhas = db.raw
    .prepare("SELECT item, nova, em FROM mudanca_situacao WHERE item IN (SELECT value FROM json_each(?)) ORDER BY em, CAST(substr(evento, 2) AS INTEGER)")
    .all(JSON.stringify(uids)) as { item: string; nova: string; em: string }[];
  const andando = new Set<string>();
  const desde = new Map<number, string>();
  for (const l of linhas) {
    const antes = andando.size;
    if (l.nova === "in_progress") andando.add(l.item);
    else andando.delete(l.item);
    for (let k = andando.size + 1; k <= antes; k++) desde.set(k, l.em);
  }
  return andando.size === ocupadas ? desde : null;
}

/** As vagas de agora; `null` sem itens do Orca. A fila é uma só: não há filtro de factory nem de período. */
export function vagasDe(db: Db, agora: Date): Vagas | null {
  const linha = db.raw.prepare("SELECT value FROM meta WHERE key = 'orca'").get() as { value: string } | undefined;
  const itens = linha ? ((JSON.parse(linha.value) as OrcaState).items ?? []) : [];
  if (itens.length === 0) return null;
  const presentes = itens.filter((i) => !i.gone);
  const ocupadas = presentes.filter((i) => i.status === "in_progress").length;
  const limite = limiteDe(process.env.OBS_VAGAS);
  const { motivo, motivoDesde } = motivoDaFila(ocupadas, agora);
  const desde = livresDesde(db, presentes.map((i) => i.uid), ocupadas);
  // da vaga de número mais alto, que esvaziou primeiro, para a mais baixa
  const vazias = Array.from({ length: Math.max(0, limite - ocupadas) }, (_, i) => {
    const quando = desde?.get(limite - i) ?? null;
    return { desde: quando, atrasada: motivo === "abrindo" && quando !== null && agora.getTime() - Date.parse(quando) > ATRASO_MS };
  });
  return { limite, ocupadas, vazias, motivo, motivoDesde };
}
