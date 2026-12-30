// Estado do Vigia: lê `estado.json` (escrito pelo agente, só lido aqui) e grava a chave `ligado.json` a cada clique.
// Sem `ligado.json` válido o Vigia está desligado: nada liga sem clique.
import { randomUUID } from "node:crypto";
import { mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { bucketKey } from "@/lib/period";
import { objeto } from "./agile/registro";
import { redact } from "./redact";

export type Situacao = "olhando" | "agindo" | "desligado" | "sem sinal";
export interface Leitura {
  ligado: boolean;
  situacao: Situacao;
  desde: string | null;
  ultimaAcao: string | null;
  custoHoje: number | null;
  custoHora: number | null;
  /** Recém-ligado e ainda sem batida fresca. */
  ligando: boolean;
  batida: string | null;
  custoTotal: number | null;
  modelo: string | null;
  esforco: string | null;
  analisesHoje: number | null;
  pediramOrdem: number | null;
  ordensHoje: number | null;
  respondidas: number | null;
  propostas: number | null;
}

/** Batida mais velha que isso é sem sinal. */
const JANELA_MS = 60_000;
const ESTADOS_DO_AGENTE: readonly string[] = ["olhando", "agindo"];

// Parcial: o teste passa só o trecho que importa, e `process.env` continua servindo de padrão.
/** Pasta do Vigia: a variável `FABRICA_VIGIA_DIR` ou o padrão na pasta pessoal. */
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

/** Texto livre já redigido; outro tipo ou vazio é falta. */
export const texto = (v: unknown): string | null => (typeof v === "string" && v ? redact(v) : null);
/** O valor se for número finito; senão `null`. */
export const conta = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);

/** Diz se o erro é de arquivo inexistente. */
const ausente = (e: unknown) => (e as NodeJS.ErrnoException).code === "ENOENT";

/** Os objetos de um JSONL; linha quebrada (ou ainda sendo escrita) é pulada. Sem o arquivo, `null`; outra falha de leitura lança. */
export function leLinhas(caminho: string): Record<string, unknown>[] | null {
  let bruto: string;
  try {
    bruto = readFileSync(caminho, "utf8");
  } catch (e) {
    if (ausente(e)) return null;
    throw e;
  }
  return bruto.split("\n").flatMap((linha) => {
    try {
      const v: unknown = JSON.parse(linha);
      return objeto(v) ? [v] : [];
    } catch {
      return [];
    }
  });
}

/** As propostas de lição (`propostas/*.md`); a ilegível é pulada. Sem a pasta, `null`. */
export function lePropostas(pasta: string): { causa: string; texto: string; quando: string }[] | null {
  const dir = join(pasta, "propostas");
  let nomes: string[];
  try {
    nomes = readdirSync(dir);
  } catch (e) {
    if (ausente(e)) return null;
    throw e;
  }
  return nomes
    .filter((n) => n.endsWith(".md"))
    .flatMap((n) => {
      try {
        const caminho = join(dir, n);
        return [{ causa: redact(n.slice(0, -3)), texto: redact(readFileSync(caminho, "utf8")), quando: statSync(caminho).mtime.toISOString() }];
      } catch {
        return [];
      }
    });
}

/** Roda a leitura e devolve `null` se ela lançar. */
function ouNada<T>(le: () => T | null): T | null {
  try {
    return le();
  } catch {
    return null;
  }
}

/** Modelo, esforço e as contas de hoje (dia de São Paulo). Sem o arquivo, tudo `null`, nunca zero. */
// ponytail: relê os arquivos inteiros a cada consulta; se crescerem demais, guardar por tamanho e hora como em agile/registro
function contas(agora: Date, pasta: string) {
  const chamadas = ouNada(() => leLinhas(join(pasta, "chamadas.jsonl")));
  const historico = ouNada(() => leLinhas(join(pasta, "historico.jsonl")));
  const hoje = bucketKey(agora, "day");
  /** Diz se o instante cai no mesmo dia de `agora`, no calendário de São Paulo. */
  const deHoje = (v: unknown) => typeof v === "string" && !Number.isNaN(Date.parse(v)) && bucketKey(new Date(v), "day") === hoje;
  const analises = chamadas?.filter((c) => deHoje(c.hora));
  const ordens = historico?.filter((o) => deHoje(o.hora_ordem));
  const ultima = chamadas?.findLast((c) => typeof c.modelo === "string" && c.modelo);
  return {
    modelo: texto(ultima?.modelo),
    esforco: texto(ultima?.nivel),
    analisesHoje: analises?.length ?? null,
    pediramOrdem: analises?.filter((c) => c.necessario === true).length ?? null,
    ordensHoje: ordens?.length ?? null,
    respondidas: ordens?.filter((o) => typeof o.efeito === "string" && o.efeito !== "fechada").length ?? null,
    propostas: ouNada(() => lePropostas(pasta))?.length ?? null,
  };
}

/** Lê o que o Vigia está fazendo agora; não cria nada e não lança por conteúdo ruim. */
export function leVigia(agora: Date, pasta: string = pastaDoVigia()): Leitura {
  const ligadoJson = lêJson(join(pasta, "ligado.json"));
  const chave = objeto(ligadoJson) ? ligadoJson : {};
  const desde = typeof chave.desde === "string" ? chave.desde : null;
  const ligado = chave.ligado === true;

  const estadoJson = lêJson(join(pasta, "estado.json"));
  const estado = objeto(estadoJson) ? estadoJson : null;
  const batida = typeof estado?.batida === "string" && !Number.isNaN(Date.parse(estado.batida)) ? estado.batida : null;
  const comum = {
    ligado,
    desde,
    batida,
    ultimaAcao: texto(estado?.ultima_acao),
    custoHoje: conta(estado?.custo_hoje),
    custoTotal: conta(estado?.custo_total),
    ...contas(agora, pasta),
  };

  if (!ligado) return { ...comum, situacao: "desligado", ligando: false, custoHora: null };

  const doAgente = typeof estado?.estado === "string" && ESTADOS_DO_AGENTE.includes(estado.estado) ? estado.estado : null;
  // batida no futuro conta como agora: a diferença só é velha quando passa da janela
  const fresca = batida !== null && agora.getTime() - Date.parse(batida) <= JANELA_MS;
  if (doAgente === null || !fresca) {
    const ligando = !fresca && desde !== null && agora.getTime() - Date.parse(desde) <= JANELA_MS;
    return { ...comum, situacao: "sem sinal", ligando, custoHora: null };
  }

  return { ...comum, situacao: doAgente as Situacao, ligando: false, custoHora: conta(estado?.custo_hora) };
}

/** O que vai em `ligado.json`. Campo novo pede texto em `catalogo.ts`. */
export type Ligado = { ligado: boolean; desde: string };

/** Grava `ligado.json` de forma atômica: arquivo novo na mesma pasta, depois `rename`. Falhou, lança. */
export function gravaLigado(ligado: boolean, agora: Date, pasta: string = pastaDoVigia()): void {
  mkdirSync(pasta, { recursive: true, mode: 0o700 });
  const temporario = join(pasta, `.ligado.${randomUUID()}.tmp`);
  try {
    writeFileSync(temporario, `${JSON.stringify({ ligado, desde: agora.toISOString() } satisfies Ligado)}\n`, { mode: 0o600, flag: "wx" });
    renameSync(temporario, join(pasta, "ligado.json"));
  } catch (e) {
    rmSync(temporario, { force: true });
    throw e;
  }
}
