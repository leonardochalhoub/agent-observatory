// Aba de épicos: o registro que a Factory escreve (`factory.jsonl`), só leitura. Uma linha por fato; vale a última de cada campo.
// Linha estragada é contada em `avisos`; a última sem quebra de linha e ilegível é a que está sendo escrita: espera a próxima leitura.
import { readFileSync, statSync, type Stats } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

export const ESCALA: readonly number[] = [1, 2, 3, 5, 8, 13, 21];
export const CORES = ["terracota", "petroleo", "ocre", "ameixa", "oliva", "ardosia", "rosa", "pedra"] as const;
export type Cor = (typeof CORES)[number];

export interface EpicoEscrito {
  chave: string;
  factory: string;
  nome: string;
  objetivo: string;
  prontoQuando: string;
  cor: string;
}
export interface PontosEscritos {
  valor: number;
  origem: "medido" | "estimado";
  porque: string | null;
}
export interface HistoriaEscrita {
  numero: number;
  epico: string | null;
  pontos: PontosEscritos | null;
  nome?: string | null;
  de?: string | null;
}
export type Aviso = { tipo: "sem-registro" } | { tipo: "linha-ilegivel"; n: number };
export interface RegistroLido {
  epicos: Map<string, EpicoEscrito>;
  historias: Map<number, HistoriaEscrita>; // epico já resolvido: null se o épico não existe
  factories: Map<string, { id: string; sigla: string }>;
  avisos: Aviso[];
}

const NOME = "factory.jsonl";
export const CHAVE = /^EP-\d+$/;
const ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Estado de uma leitura antes de resolver os épicos das histórias. */
interface Lido {
  epicos: Map<string, EpicoEscrito>;
  historias: Map<number, { epico: string | null; pontos: PontosEscritos | null; nome?: string | null; de?: string | null }>;
  factories: Map<string, { id: string; sigla: string }>;
  estragadas: number;
}
/** `ok` aplicada; `ignorada` é de uma Factory mais nova (não conta); `ilegivel` conta, salvo a última linha ainda sendo escrita. */
type Resultado = "ok" | "ignorada" | "ilegivel";

/** Diz se o valor é um objeto simples (não nulo e não lista). */
export const objeto = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
/** Sigla de uma factory sem sigla no registro: as três primeiras letras do id, em maiúsculas (B-8). */
export const siglaPadrao = (id: string): string => id.slice(0, 3).toUpperCase();

/** Aplica uma linha de factory; devolve falso, sem mudar nada, se ela é inválida. */
function entraFactory(lido: Lido, l: Record<string, unknown>): boolean {
  const { id, sigla } = l;
  if (typeof id !== "string" || !ID.test(id)) return false;
  if (sigla !== undefined && typeof sigla !== "string") return false;
  const antes = lido.factories.get(id);
  // sigla que não veio fica como estava; sem ela de nenhuma linha, as três primeiras letras do id
  lido.factories.set(id, { id, sigla: typeof sigla === "string" ? sigla : (antes?.sigla ?? siglaPadrao(id)) });
  return true;
}

/** Aplica uma linha de épico sobre o que já havia; devolve falso se ela é inválida. */
function entraEpico(lido: Lido, l: Record<string, unknown>): boolean {
  const { chave } = l;
  if (typeof chave !== "string" || !CHAVE.test(chave)) return false;
  const patch: Partial<Pick<EpicoEscrito, "nome" | "objetivo" | "prontoQuando" | "factory" | "cor">> = {};
  const textos = [
    ["nome", "nome"],
    ["objetivo", "objetivo"],
    ["pronto_quando", "prontoQuando"],
    ["factory", "factory"],
  ] as const;
  for (const [de, para] of textos) {
    const v = l[de];
    if (v === undefined) continue;
    if (typeof v !== "string") return false;
    patch[para] = v;
  }
  const cor = l.cor;
  if (cor !== undefined) {
    if (typeof cor !== "string" || !(CORES as readonly string[]).includes(cor)) return false;
    patch.cor = cor;
  }
  const antes = lido.epicos.get(chave);
  // épico novo precisa de nome e factory; cor ausente em épico novo vira `ocre` (suposição do contrato)
  if (antes === undefined && (patch.nome === undefined || patch.factory === undefined)) return false;
  const base: EpicoEscrito = antes ?? { chave, factory: "", nome: "", objetivo: "", prontoQuando: "", cor: "ocre" };
  lido.epicos.set(chave, { ...base, ...patch });
  return true;
}

/** Aplica uma linha de história (épico, pontos e nome); devolve falso se ela é inválida. */
function entraHistoria(lido: Lido, l: Record<string, unknown>): boolean {
  const { numero, epico: epicoLinha, pontos: pontosLinha, origem, porque } = l;
  if (typeof numero !== "number" || !Number.isInteger(numero) || numero < 1) return false;
  if (epicoLinha !== undefined && epicoLinha !== null && (typeof epicoLinha !== "string" || !CHAVE.test(epicoLinha))) return false;
  if (porque !== undefined && porque !== null && typeof porque !== "string") return false;
  let nomePatch: { nome: string | null; de: string | null } | undefined;
  if (l.nome === null) {
    // `nome: null` desfaz sem exigir `de`.
    nomePatch = { nome: null, de: null };
  } else if (l.nome !== undefined) {
    if (typeof l.nome !== "string" || !l.nome.trim() || typeof l.de !== "string" || !l.de.trim()) {
      const anterior = lido.historias.get(numero);
      if (anterior) lido.historias.set(numero, { ...anterior, nome: null, de: null });
      return false;
    }
    nomePatch = { nome: l.nome, de: l.de };
  } else if (l.de !== undefined && (typeof l.de !== "string" || !l.de.trim())) {
    const anterior = lido.historias.get(numero);
    if (anterior) lido.historias.set(numero, { ...anterior, nome: null, de: null });
    return false;
  }
  const antes = lido.historias.get(numero) ?? { epico: null, pontos: null };
  // campo que não veio fica como estava
  const epico = epicoLinha === undefined ? antes.epico : typeof epicoLinha === "string" ? epicoLinha : null;
  let pontos = antes.pontos;
  if (pontosLinha === null) {
    pontos = null; // `pontos: null` desfaz a medida
  } else if (pontosLinha !== undefined) {
    if (typeof pontosLinha !== "number" || !ESCALA.includes(pontosLinha)) return false;
    if (origem !== "medido" && origem !== "estimado") return false;
    pontos = { valor: pontosLinha, origem, porque: typeof porque === "string" ? porque : null };
  }
  lido.historias.set(numero, { ...antes, epico, pontos, ...(nomePatch ?? {}) });
  return true;
}

/** A linha como objeto, ou `null` se não é JSON de objeto. */
function lerLinha(linha: string): Record<string, unknown> | null {
  try {
    const v: unknown = JSON.parse(linha);
    return objeto(v) ? v : null;
  } catch {
    return null;
  }
}

/** Aplica uma linha. Valida antes de mexer: linha ilegível não deixa meia alteração. */
function entra(lido: Lido, linha: string): Resultado {
  const l = lerLinha(linha);
  if (l === null || typeof l.tipo !== "string") return "ilegivel";
  let ok: boolean | null;
  switch (l.tipo) {
    case "factory":
      ok = entraFactory(lido, l);
      break;
    case "epico":
      ok = entraEpico(lido, l);
      break;
    case "historia":
      ok = entraHistoria(lido, l);
      break;
    default:
      ok = null; // tipo desconhecido: Factory mais nova, pula sem contar
  }
  if (ok === null) return "ignorada";
  return ok ? "ok" : "ilegivel";
}

/** Lê o registro inteiro e conta as linhas ilegíveis, menos a última ainda sendo escrita. */
function leArquivo(caminho: string): Lido {
  const lido: Lido = { epicos: new Map(), historias: new Map(), factories: new Map(), estragadas: 0 };
  const linhas = readFileSync(caminho, "utf8").split("\n");
  // sem a quebra no fim, a última linha ainda pode estar sendo escrita: se não dá para ler, espera a próxima vez
  const meia = linhas.at(-1) === "" ? -1 : linhas.length - 1;
  linhas.forEach((linha, i) => {
    if (!linha.trim()) return;
    if (entra(lido, linha) === "ilegivel" && i !== meia) lido.estragadas += 1;
  });
  return lido;
}

/** Resolve os épicos das histórias: épico que não existe vira sem épico (B-6). */
function resolve(lido: Lido): RegistroLido {
  const historias = new Map<number, HistoriaEscrita>();
  for (const [numero, h] of lido.historias) {
    const epico = h.epico !== null && lido.epicos.has(h.epico) ? h.epico : null;
    historias.set(numero, { numero, epico, pontos: h.pontos, ...(h.nome !== undefined ? { nome: h.nome, de: h.de ?? null } : {}) });
  }
  const avisos: Aviso[] = lido.estragadas > 0 ? [{ tipo: "linha-ilegivel", n: lido.estragadas }] : [];
  return { epicos: lido.epicos, historias, factories: lido.factories, avisos };
}

/** Registro vazio com o aviso `sem-registro`: arquivo ausente ou sem permissão de leitura. */
const semRegistro = (): RegistroLido => ({ epicos: new Map(), historias: new Map(), factories: new Map(), avisos: [{ tipo: "sem-registro" }] });

/** Por caminho: a versão (tamanho e hora) do que foi lido. Muda uma, relê; igual, devolve o guardado. */
const guardados = new Map<string, { versao: string; registro: RegistroLido }>();

/** A pasta do registro: `OBS_AGILE`, ou a da Factory no computador. Lida a cada chamada (os testes trocam a variável). */
export const pasta = (): string => process.env.OBS_AGILE || join(homedir(), ".local", "share", "factory", "agile");

/** A situação do arquivo agora, ou `null` se ele não existe. Só lê os metadados. */
function statDo(caminho: string): Stats | null {
  try {
    return statSync(caminho);
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw e;
  }
}

/** Lê o registro da pasta; nunca escreve nela. Arquivo ausente ou sem permissão de leitura: `sem-registro`. */
export function lerRegistro(): RegistroLido {
  const caminho = join(pasta(), NOME);
  // a versão vem ANTES da leitura: se o arquivo mudar no meio, a próxima chamada vê outra versão e relê
  const s = statDo(caminho);
  if (s === null) return semRegistro();
  const versao = `${s.size}:${s.mtimeMs}`;
  const guardado = guardados.get(caminho);
  if (guardado?.versao === versao) return guardado.registro;
  let registro: RegistroLido;
  try {
    registro = resolve(leArquivo(caminho));
  } catch (e) {
    const codigo = (e as NodeJS.ErrnoException).code;
    if (codigo === "EACCES" || codigo === "EPERM" || codigo === "ENOENT") return semRegistro();
    throw e;
  }
  guardados.set(caminho, { versao, registro });
  return registro;
}
