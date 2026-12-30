// Pessoas das histórias: dado pessoal, só em `pessoas.json` (0600), na pasta do registro, fora do repositório.
// Cada gravação reescreve o arquivo inteiro: apagar uma pessoa tira o nome e o contato dela do computador.
import { randomUUID } from "node:crypto";
import { mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { objeto, pasta } from "./registro";

export interface Pessoa {
  id: number;
  nome: string;
  papel: string;
  contato: string | null;
}
export interface Pessoas {
  /** o número do próximo cadastro: número apagado não volta */
  proximo: number;
  /** por `id`: cadastro novo entra no fim e mudança não troca de lugar */
  pessoas: Pessoa[];
}

const NOME = "pessoas.json";

/** Diz se o valor é um inteiro seguro maior que zero. */
export const numeroValido = (v: unknown): v is number => Number.isSafeInteger(v) && (v as number) > 0;
/** Texto de 1 a `max` letras, sem espaço nas pontas. */
export const textoValido = (v: unknown, max: number): v is string => typeof v === "string" && v !== "" && v === v.trim() && [...v].length <= max;

/** Os dados de um cadastro, sem o número; `null` se algum campo não serve. */
export function dadosDePessoa(nome: unknown, papel: unknown, contato: unknown): Omit<Pessoa, "id"> | null {
  if (!textoValido(nome, 70) || !textoValido(papel, 70)) return null;
  if (contato !== null && !textoValido(contato, 200)) return null;
  return { nome, papel, contato };
}

/** Sem o arquivo, lista vazia. Ilegível ou fora do formato, lança: nada o sobrescreve. */
export function lePessoas(): Pessoas {
  let conteudo: string;
  try {
    conteudo = readFileSync(join(pasta(), NOME), "utf8");
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return { proximo: 1, pessoas: [] };
    throw e;
  }
  const lido: unknown = JSON.parse(conteudo);
  if (!objeto(lido) || !numeroValido(lido.proximo) || !Array.isArray(lido.pessoas)) throw new Error("formato");
  const proximo = lido.proximo;
  const pessoas = lido.pessoas.map((p: unknown): Pessoa => {
    const dados = objeto(p) ? dadosDePessoa(p.nome, p.papel, p.contato) : null;
    if (!objeto(p) || !dados || !numeroValido(p.id) || p.id >= proximo) throw new Error("formato");
    return { id: p.id, ...dados };
  });
  return { proximo, pessoas };
}

/** Grava de forma atômica: arquivo novo 0600 na mesma pasta, depois `rename`. Falhou, o temporário sai e o erro sobe. */
export function gravaPessoas(dados: Pessoas): void {
  mkdirSync(pasta(), { recursive: true, mode: 0o700 });
  const temporario = join(pasta(), `.pessoas.${randomUUID()}.tmp`);
  try {
    writeFileSync(temporario, `${JSON.stringify(dados)}\n`, { mode: 0o600, flag: "wx" });
    renameSync(temporario, join(pasta(), NOME));
  } catch (e) {
    rmSync(temporario, { force: true });
    throw e;
  }
}
