// Linhas de código prontas por dia e por factory (a segunda conta do Engenheiro N vezes).
// Só lê: o git de cada pasta do registro (rev-list, ls-tree, cat-file) e a meta do banco. Roda na thread do vigia, nunca na resposta da API.
// O registro e as pastas são de quem usa o painel: nenhum caminho, nome de repositório ou de arquivo entra aqui, nem nos logs.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { diaAnterior, type DiasCodigo } from "../lib/codigo";
import type { Db } from "./db";

export const CHAVE_META = "codigo_por_dia";
const HORA = 3_600_000;
const DIA = 86_400_000;
const ORCAMENTO_MS = 240_000;
const TEMPO_GIT_MS = 60_000;
const BUFFER = 512 * 1024 * 1024;

export type Tipo = "codigo" | "teste";
export type Registro = { factory: string; pasta: string; ramo: string };
type Par = [number, number];
type Entrada = { c: number; t: number; em: number; fechado: boolean };
type Dias = Record<string, Record<string, Entrada>>;

const EXT = /\.(ts|tsx|js|jsx|mjs|cjs|py|sql|css|sh)$/;
const FORA = /(^|\/)(cvg|factory|data|node_modules|dist|build|\.next|public|vendor|supabase\/types|aulas)\/|package-lock|\.min\.|database\.types|\.d\.ts$|generated/;
const TESTE = /(^|\/)(tests?|e2e|__tests__|fixtures|evals?)\/|\.(test|spec)\./;
const BARRA = new Set([".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs", ".css"]);
const HASH = new Set([".py", ".sh"]);

/** O registro das pastas: `codigo.json` em `tokenomics/`, na pasta de FABRICA_DESEMPENHO_DIR (ou a padrão). Montado por partes. */
export function caminhoDoCodigo(): string {
  return join(process.env.FABRICA_DESEMPENHO_DIR ?? join(homedir(), ".local", "share", "factory"), "tokenomics", "codigo.json");
}

/** `~` e `~/resto` viram a pasta do usuário (antes de qualquer comando do git); qualquer outro valor volta igual. */
export function expandeTil(caminho: string): string {
  if (caminho === "~") return homedir();
  if (caminho.startsWith("~/")) return join(homedir(), caminho.slice(2));
  return caminho;
}

/** `null` se ausente, ilegível ou se o topo não é objeto. Entrada sem `pasta` ou `ramo` (texto) é ignorada. Nunca lança. */
export function lerRegistroDoCodigo(caminho: string): Registro[] | null {
  let topo: unknown;
  try {
    topo = JSON.parse(readFileSync(caminho, "utf8"));
  } catch {
    return null;
  }
  if (typeof topo !== "object" || topo === null || Array.isArray(topo)) return null;
  const saida: Registro[] = [];
  for (const [factory, valor] of Object.entries(topo)) {
    if (typeof valor !== "object" || valor === null || !("pasta" in valor) || !("ramo" in valor)) continue;
    if (typeof valor.pasta !== "string" || typeof valor.ramo !== "string") continue;
    saida.push({ factory, pasta: expandeTil(valor.pasta), ramo: valor.ramo });
  }
  return saida;
}

/** A extensão do caminho, com o ponto; vazia se não há. */
const extensao = (caminho: string): string => caminho.match(/\.[^./]+$/)?.[0] ?? "";

/** Código, teste ou `null` (fora). Pelo caminho do arquivo. */
export function classificaArquivo(caminho: string): Tipo | null {
  if (!EXT.test(caminho) || FORA.test(caminho)) return null;
  return TESTE.test(caminho) ? "teste" : "codigo";
}

/** Linhas que contam: sem linha vazia, sem comentário e (em SQL) sem linha de dado nem `COMMENT ON`. O resto conta. */
export function linhasDeCodigo(caminho: string, texto: string): number {
  const ext = extensao(caminho);
  let bloco = false;
  let n = 0;
  for (const bruta of texto.split("\n")) {
    const linha = bruta.trim();
    if (linha === "") continue;
    if (BARRA.has(ext)) {
      if (bloco) {
        if (linha.includes("*/")) bloco = false;
        continue;
      }
      if (linha.startsWith("/*")) {
        bloco = !linha.includes("*/");
        continue;
      }
      if (linha.startsWith("//")) continue;
    } else if (HASH.has(ext)) {
      if (linha.startsWith("#")) continue;
    } else if (ext === ".sql") {
      if (linha.startsWith("--") || /^comment on/i.test(linha) || /^\(.*\)[,;]?$/.test(linha)) continue;
    }
    n++;
  }
  return n;
}

/** Meia-noite de São Paulo do dia seguinte: o instante em que o dia fecha. */
export function fimDoDia(dia: string): number {
  return Date.parse(`${dia}T00:00:00-03:00`) + DIA;
}

/** O dia `aaaa-mm-dd` de São Paulo do instante em ms. */
const diaDeSP = (ms: number): string => new Date(ms - 3 * HORA).toISOString().slice(0, 10);
/** O dia depois do dado. */
const diaSeguinte = (dia: string): string => new Date(Date.parse(`${dia}T00:00:00Z`) + DIA).toISOString().slice(0, 10);

/** Um comando do git sem shell, só de leitura. Erro de qualquer tipo sai como exceção (quem chama decide). */
function git(pasta: string, args: string[], entrada?: string): Buffer {
  const saida = execFileSync("git", ["-C", pasta, ...args], { input: entrada, timeout: TEMPO_GIT_MS, maxBuffer: BUFFER, stdio: ["pipe", "pipe", "ignore"] });
  return Buffer.isBuffer(saida) ? saida : Buffer.from(saida);
}

/** Os textos dos blobs pedidos (cat-file --batch). `null` se o git não lê. */
function lerBlobs(pasta: string, shas: string[]): Map<string, string> | null {
  const saida = new Map<string, string>();
  if (shas.length === 0) return saida;
  let bruto: Buffer;
  try {
    bruto = git(pasta, ["cat-file", "--batch"], `${shas.join("\n")}\n`);
  } catch {
    return null;
  }
  let i = 0;
  while (i < bruto.length) {
    const fim = bruto.indexOf(10, i);
    if (fim < 0) break;
    // cabeçalho "<objeto> <tipo> <tamanho>"; "<objeto> missing" não tem conteúdo
    const [sha, , tamanhoTxt] = bruto.subarray(i, fim).toString("utf8").split(" ");
    i = fim + 1;
    if (sha === undefined || tamanhoTxt === undefined) continue;
    const tamanho = Number(tamanhoTxt);
    if (!Number.isInteger(tamanho) || tamanho < 0) return null;
    saida.set(sha, bruto.subarray(i, i + tamanho).toString("utf8"));
    i += tamanho + 1;
  }
  return saida;
}

/**
 * [código, teste] do ramo no instante `ateMs`. `null` se o git não lê (sem repositório, sem ramo, tempo esgotado).
 * `[0, 0]` se não há commit do ramo antes do instante. O cache guarda a contribuição [código, teste] de cada
 * blob, pela chave `sha|tipo|extensão`: o mesmo blob só vale para o mesmo tipo e extensão.
 */
export function contaRepositorio(pasta: string, ramo: string, ateMs: number, cache: Map<string, Par> = new Map()): Par | null {
  if (ramo === "" || ramo.startsWith("-")) return null;
  const antes = new Date(ateMs).toISOString().replace(/\.\d{3}Z$/, "Z");
  let commit: string;
  try {
    commit = git(pasta, ["rev-list", "-1", `--before=${antes}`, ramo, "--"]).toString("utf8").trim();
  } catch {
    return null;
  }
  if (commit === "") return [0, 0];

  let arvore: string;
  try {
    arvore = git(pasta, ["ls-tree", "-r", "-z", commit]).toString("utf8");
  } catch {
    return null;
  }
  // entradas "<modo> <tipo> <objeto>\t<caminho>", separadas por NUL; só blobs que a classificação aceita
  const arquivos: { sha: string; tipo: Tipo; ext: string; caminho: string }[] = [];
  for (const entrada of arvore.split("\0")) {
    const tab = entrada.indexOf("\t");
    if (tab < 0) continue;
    const [, tipoGit, sha] = entrada.slice(0, tab).split(" ");
    const caminho = entrada.slice(tab + 1);
    if (tipoGit !== "blob" || !sha) continue;
    const tipo = classificaArquivo(caminho);
    if (tipo === null) continue;
    arquivos.push({ sha, tipo, ext: extensao(caminho), caminho });
  }

  /** Chave do cache: blob, tipo e extensão. */
  const chave = (a: { sha: string; tipo: Tipo; ext: string }) => `${a.sha}|${a.tipo}|${a.ext}`;
  const faltam = [...new Set(arquivos.filter((a) => !cache.has(chave(a))).map((a) => a.sha))];
  const textos = lerBlobs(pasta, faltam);
  if (textos === null) return null;

  let codigo = 0;
  let teste = 0;
  for (const a of arquivos) {
    let par = cache.get(chave(a));
    if (!par) {
      const texto = textos.get(a.sha);
      if (texto === undefined) return null;
      const linhas = linhasDeCodigo(a.caminho, texto);
      par = a.tipo === "codigo" ? [linhas, 0] : [0, linhas];
      cache.set(chave(a), par);
    }
    codigo += par[0];
    teste += par[1];
  }
  return [codigo, teste];
}

/** A contagem de linhas guardada no banco; `null` se não há ou não se lê. */
function lerMeta(db: Db): Dias | null {
  const linha = db.raw.prepare("SELECT value FROM meta WHERE key = ?").get(CHAVE_META) as { value: string } | undefined;
  if (!linha) return null;
  try {
    const topo: unknown = JSON.parse(linha.value);
    if (typeof topo !== "object" || topo === null || !("dias" in topo)) return null;
    return topo.dias as Dias;
  } catch {
    return null;
  }
}

/** Atualiza a meta: dia fechado conta uma vez; o de hoje, no máximo de hora em hora. Só as factories do registro entram. */
export function atualizaCodigo(db: Db, agora: Date, de: string, caminho: string = caminhoDoCodigo()): { status: "lido" | "sem-registro"; contados: number } {
  const registro = lerRegistroDoCodigo(caminho);
  if (!registro) {
    db.raw.prepare("DELETE FROM meta WHERE key = ?").run(CHAVE_META);
    return { status: "sem-registro", contados: 0 };
  }
  const inicio = Date.now();
  const ms = agora.getTime();
  const hoje = diaDeSP(ms);
  const antes: Dias = lerMeta(db) ?? {};
  const datas: string[] = [];
  for (let d = diaAnterior(de); d <= hoje; d = diaSeguinte(d)) datas.push(d);

  /** Diz se o dia precisa ser contado de novo. */
  const precisa = (velha: Entrada | undefined, dia: string): boolean => {
    if (!velha) return true;
    // o de hoje é refeito só depois de mais de uma hora da última conta
    return dia < hoje ? !velha.fechado : ms - velha.em > HORA;
  };

  const cache = new Map<string, Par>();
  const dias: Dias = {};
  // cada factory começa com o que já estava: se o orçamento estourar, nada se perde
  const trabalho = registro.map(({ factory, pasta, ramo }) => {
    const novo: Record<string, Entrada> = {};
    for (const dia of datas) {
      const velha = antes[factory]?.[dia];
      if (velha) novo[dia] = velha;
    }
    return { factory, pasta, ramo, novo };
  });
  let contados = 0;
  let falhas = 0;
  let parou = false;
  for (const { factory, pasta, ramo, novo } of trabalho) {
    for (const dia of datas) {
      const velha = antes[factory]?.[dia];
      if (!precisa(velha, dia)) continue;
      if (Date.now() - inicio > ORCAMENTO_MS) {
        parou = true;
        break;
      }
      const instante = dia < hoje ? fimDoDia(dia) : ms;
      const par = contaRepositorio(pasta, ramo, instante, cache);
      if (par === null) {
        falhas++;
        continue;
      }
      novo[dia] = { c: par[0], t: par[1], em: instante, fechado: dia < hoje };
      contados++;
    }
    if (parou) break;
  }
  // uma factory sem nenhum dia (pasta que não é repositório) não entra na meta
  for (const { factory, novo } of trabalho) if (Object.keys(novo).length > 0) dias[factory] = novo;
  if (falhas > 0) console.error(`código por dia: ${falhas} leitura(s) do git sem resultado`);

  // grava só quando algo mudou: uma conta nova, ou factory que saiu do registro
  const trocou = contados > 0 || Object.keys(antes).length !== Object.keys(dias).length || Object.keys(dias).some((f) => !(f in antes));
  if (trocou) db.raw.prepare("INSERT OR REPLACE INTO meta VALUES (?, ?)").run(CHAVE_META, JSON.stringify({ dias }));
  return { status: "lido", contados };
}

/** Os fins de dia de cada factory, do dia anterior a `de` até `ate`. `null` sem meta (ou se o JSON não lê). */
export function codigoDaResposta(db: Db, de: string, ate: string): DiasCodigo | null {
  const dias = lerMeta(db);
  if (!dias) return null;
  const inicio = diaAnterior(de);
  const saida: DiasCodigo = {};
  for (const [factory, porDia] of Object.entries(dias)) {
    const dos: Record<string, [number, number]> = {};
    saida[factory] = dos;
    for (const [dia, e] of Object.entries(porDia)) if (dia >= inicio && dia <= ate) dos[dia] = [e.c, e.t];
  }
  return saida;
}
