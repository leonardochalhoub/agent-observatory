// F38 respostas-prontas, parte 2a: as respostas prontas guardadas num arquivo ao lado do banco, com a versão do build e a hora.
// Lê só o que é da mesma versão, tem status 200 e hora de até VALE_ARQUIVO_MS atrás; o resto sai sem erro e sem log.
import { chmodSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";

export const ARQUIVO = "respostas-prontas.json";
/** Uma resposta lida do arquivo vale até 30 min depois de gerada. */
export const VALE_ARQUIVO_MS = 30 * 60_000;

/** Uma resposta pronta como vai para o arquivo: endereço, status, corpo e a hora em que a conta começou. */
export interface Guardada {
  url: string;
  status: number;
  corpo: string;
  em: number;
}

/** A pasta do banco mais o nome do arquivo: o `obs.db` mantém o nome histórico; outra base ganha o seu, estável, para não dividir respostas com a outra. */
export function caminhoDoArquivo(dbPath: string): string {
  const nome = basename(dbPath);
  return join(dirname(dbPath), nome === "obs.db" ? ARQUIVO : `respostas-prontas-${nome}.json`);
}

/** A versão do build é o conteúdo de `.next/BUILD_ID`; sem o arquivo, vazia. */
export function versaoDoBuild(raiz: string): string {
  try {
    return readFileSync(join(raiz, ".next", "BUILD_ID"), "utf8").trim();
  } catch {
    // sem o erro: pode citar caminho
    return "";
  }
}

/** Grava pelo `.novo` (modo 600) e troca pelo nome final de uma vez. Falha devolve falso; nunca lança nem escreve no log. */
export function gravaArquivo(caminho: string, versao: string, guardadas: Guardada[]): boolean {
  if (versao === "") return false;
  const novo = `${caminho}.novo`;
  try {
    writeFileSync(novo, JSON.stringify({ versao, guardadas }), { mode: 0o600 });
    // um `.novo` sobrado de uma queda mantém o modo antigo; o modo tem de ser 600 mesmo assim
    chmodSync(novo, 0o600);
    renameSync(novo, caminho);
    return true;
  } catch {
    return false;
  }
}

/** Diz se o valor é um objeto que não é lista. */
const ehObjeto = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
/** Diz se o valor é uma lista. */
const ehLista = (v: unknown): v is unknown[] => Array.isArray(v);

/** Uma entrada só entra se for resposta 200 de corpo texto e hora de 0 a `vale` ms atrás; o resto é descartado. */
function entradaValida(e: unknown, agora: number, vale: number): Guardada | null {
  if (!ehObjeto(e)) return null;
  const { url, status, corpo, em } = e;
  if (typeof url !== "string" || status !== 200 || typeof corpo !== "string" || typeof em !== "number") return null;
  const idade = agora - em;
  if (!(idade >= 0 && idade <= vale)) return null;
  return { url, status: 200, corpo, em };
}

/** Lê o arquivo só se for da mesma versão, com entradas de até `vale` ms; qualquer falha de arquivo, versão ou forma devolve lista vazia. Nunca lança nem escreve no log. */
export function leArquivo(caminho: string, versao: string, agora: number, vale = VALE_ARQUIVO_MS): Guardada[] {
  if (versao === "") return [];
  try {
    const dados: unknown = JSON.parse(readFileSync(caminho, "utf8"));
    if (!ehObjeto(dados) || dados.versao !== versao || !ehLista(dados.guardadas)) return [];
    const boas: Guardada[] = [];
    for (const e of dados.guardadas) {
      const g = entradaValida(e, agora, vale);
      if (g !== null) boas.push(g);
    }
    return boas;
  } catch {
    return [];
  }
}
