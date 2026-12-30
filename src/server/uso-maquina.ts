// F18a uso da máquina: CPU e RAM lidas na linha do worker de respostas prontas, junto da conta do quadro.
// CPU: delta de os.cpus() desde a leitura anterior desta linha (a primeira não tem com que comparar, então não há CPU).
// RAM: MemAvailable no Linux; os.freemem fora dele. Campo indisponível fica de fora, nunca vira zero.
// Sem timer, sem conexão, sem cache persistente: cada chamada é uma amostra.
import { readFileSync } from "node:fs";
import { cpus, freemem, platform, totalmem } from "node:os";

export interface UsoMaquina {
  cpuPct?: number;
  ramPct?: number;
  ramTotalGb?: number;
}

interface Amostra {
  idle: number;
  total: number;
}

/** A última amostra de CPU desta linha. */
let anterior: Amostra | null = null;

const GB = 1e9;
const KB = 1024;

/** Uma casa decimal basta para a tela; `Math.round` evita 74.99999 virar número feio. */
const pct = (v: number): number => Math.round(v * 10) / 10;

/** Tempo ocioso e total somado dos núcleos, ou `null` se não der para ler. */
function amostraCpu(): Amostra | null {
  try {
    let idle = 0;
    let total = 0;
    for (const n of cpus()) {
      const t = n.times;
      idle += t.idle;
      total += t.user + t.nice + t.sys + t.idle + t.irq;
    }
    return total > 0 ? { idle, total } : null;
  } catch {
    return null;
  }
}

/** Uso de CPU (0 a 100) desde a amostra anterior; vazio na primeira ou se a diferença não fizer sentido. */
function cpuDoDelta(): UsoMaquina {
  const agora = amostraCpu();
  if (agora === null) return {};
  const antes = anterior;
  anterior = agora;
  if (antes === null) return {};
  const dTotal = agora.total - antes.total;
  const dIdle = agora.idle - antes.idle;
  if (!(dTotal > 0) || dIdle < 0 || dIdle > dTotal) return {};
  return { cpuPct: pct(100 * (1 - dIdle / dTotal)) };
}

/** Valor de `MemTotal`/`MemAvailable` em kB do /proc/meminfo; ausente ou inválido vira null. */
function kBDe(texto: string, chave: string): number | null {
  const m = new RegExp(`^${chave}:\\s+(\\d+)\\s+kB`, "m").exec(texto);
  if (m === null) return null;
  const v = Number(m[1]);
  return Number.isFinite(v) && v > 0 ? v : null;
}

/** Memória total (GB) e uso (0 a 100) lidos de `/proc/meminfo`; vazio se não der para ler. */
function ramDoLinux(): UsoMaquina {
  try {
    const texto = readFileSync("/proc/meminfo", "utf8");
    const total = kBDe(texto, "MemTotal");
    if (total === null) return {};
    const uso: UsoMaquina = { ramTotalGb: (total * KB) / GB };
    const disponivel = kBDe(texto, "MemAvailable");
    if (disponivel !== null && disponivel <= total) uso.ramPct = pct(100 * (1 - disponivel / total));
    return uso;
  } catch {
    return {};
  }
}

/** Memória total (GB) e uso (0 a 100) pelo Node, para outros sistemas; vazio se não der para ler. */
function ramDeOutra(): UsoMaquina {
  try {
    const total = totalmem();
    const livre = freemem();
    if (!(total > 0) || !(livre >= 0) || livre > total) return {};
    return { ramTotalGb: total / GB, ramPct: pct(100 * (1 - livre / total)) };
  } catch {
    return {};
  }
}

/**
 * Uso da máquina agora. Devolve só os campos que a medição provou; sem nenhum, `undefined`.
 * Chamada síncrona: roda na linha do worker, dentro da conta da rota.
 */
export function leUsoMaquina(): UsoMaquina | undefined {
  const uso: UsoMaquina = { ...cpuDoDelta(), ...(platform() === "linux" ? ramDoLinux() : ramDeOutra()) };
  return Object.keys(uso).length > 0 ? uso : undefined;
}
