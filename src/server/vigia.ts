// Estado do Vigia: lê `estado.json` (escrito pelo agente, só lido aqui) e grava a chave `ligado.json` a cada clique.
// Sem `ligado.json` válido o Vigia está desligado: nada liga sem clique.
import { randomUUID } from "node:crypto";
import { mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { objeto } from "./agile/registro";

export type Situacao = "olhando" | "agindo" | "desligado" | "sem sinal";
export interface Leitura {
  ligado: boolean;
  situacao: Situacao;
  desde: string | null;
  ultimaAcao: string | null;
  custoHoje: number | null;
  custoHora: number | null;
}

/** Batida mais velha que isso é sem sinal. */
const JANELA_MS = 60_000;
const ESTADOS_DO_AGENTE: readonly string[] = ["olhando", "agindo"];

// Parcial: o teste passa só o trecho que importa, e `process.env` continua servindo de padrão.
export function pastaDoVigia(env: Partial<NodeJS.ProcessEnv> = process.env): string {
  return env.FABRICA_VIGIA_DIR || join(homedir(), ".local", "state", "fabrica", "vigia");
}

/** O JSON do arquivo, ou `undefined` se ele não existe, não lê ou não é JSON. Nunca lança. */
function lêJson(caminho: string): unknown {
  try {
    return JSON.parse(readFileSync(caminho, "utf8"));
  } catch {
    return undefined;
  }
}

/** Lê o que o Vigia está fazendo agora; não cria nada e não lança por conteúdo ruim. */
export function leVigia(agora: Date, pasta: string = pastaDoVigia()): Leitura {
  const ligadoJson = lêJson(join(pasta, "ligado.json"));
  const chave = objeto(ligadoJson) ? ligadoJson : {};
  const desde = typeof chave.desde === "string" ? chave.desde : null;
  const ligado = chave.ligado === true;

  const estadoJson = lêJson(join(pasta, "estado.json"));
  const estado = objeto(estadoJson) ? estadoJson : null;
  const custoHoje = typeof estado?.custo_hoje === "number" ? estado.custo_hoje : null;
  const ultimaAcao = typeof estado?.ultima_acao === "string" ? estado.ultima_acao : null;

  if (!ligado) return { ligado: false, situacao: "desligado", desde, ultimaAcao, custoHoje, custoHora: null };

  const batida = typeof estado?.batida === "string" ? Date.parse(estado.batida) : NaN;
  const doAgente = typeof estado?.estado === "string" && ESTADOS_DO_AGENTE.includes(estado.estado) ? estado.estado : null;
  // batida no futuro conta como agora: a diferença só é velha quando passa da janela
  const semSinal = doAgente === null || Number.isNaN(batida) || agora.getTime() - batida > JANELA_MS;
  if (semSinal) return { ligado: true, situacao: "sem sinal", desde, ultimaAcao, custoHoje, custoHora: null };

  const situacao = doAgente as Situacao;
  const custoHora = typeof estado?.custo_hora === "number" ? estado.custo_hora : null;
  return { ligado: true, situacao, desde, ultimaAcao, custoHoje, custoHora };
}

/** Grava `ligado.json` de forma atômica: arquivo novo na mesma pasta, depois `rename`. Falhou, lança. */
export function gravaLigado(ligado: boolean, agora: Date, pasta: string = pastaDoVigia()): void {
  mkdirSync(pasta, { recursive: true, mode: 0o700 });
  const temporario = join(pasta, `.ligado.${randomUUID()}.tmp`);
  try {
    writeFileSync(temporario, `${JSON.stringify({ ligado, desde: agora.toISOString() })}\n`, { mode: 0o600, flag: "wx" });
    renameSync(temporario, join(pasta, "ligado.json"));
  } catch (e) {
    rmSync(temporario, { force: true });
    throw e;
  }
}
