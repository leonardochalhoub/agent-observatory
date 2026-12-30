// Planos aceitos da aba Agile. O aceite é um pedido à parte: confere a proposta de novo com o catálogo guardado agora e grava o plano inteiro,
// um arquivo por conteúdo, em `OBS_AGILE/planos`. Não escreve no registro da Factory nem no `painel.jsonl`.
import { createHash, randomUUID } from "node:crypto";
import { linkSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { BASE } from "@/server/prontas";
import { runtime } from "@/server/runtime";
import { objeto, pasta } from "./registro";
import { proporDecomposicao, type CatalogoAgile, type CodigoErro, type ItemCatalogo, type ItemProposto, type RespostaSimulada } from "./proposta";

/** Pasta dentro de `OBS_AGILE`: um arquivo `<id>.jsonl` por plano, com uma linha. */
const PASTA = "planos";
/** Mesmo endereço que a rota da proposta lê do cache do painel. */
const ENDERECO_AGILE = `${BASE}/api/agile`;

/** Um plano aceito, exatamente como fica no arquivo. Nada além destes campos é gravado. */
export interface Plano {
  /** impressão do conteúdo (spec e itens): a mesma proposta aceita de novo tem o mesmo id */
  id: string;
  itens: ItemProposto[];
  /** hora do aceite que gravou o plano; quem repete o aceite recebe esta mesma */
  em: string;
  /** só a impressão da spec: o texto dela não é guardado */
  origem: { impressaoSpec: string };
}
export type ResultadoAceite = { ok: true; plano: Plano; novo: boolean } | { ok: false; erro: { codigo: CodigoErro; motivo: string } };
export interface Listagem {
  planos: Plano[];
  /** arquivos de `planos/` que não têm a forma do plano: contados, não somem em silêncio */
  ilegiveis: number;
}

/** O código do erro de sistema (ex.: `EEXIST`), ou `erro`. A mensagem pode trazer caminho: não sai daqui. */
export const codigoDe = (e: unknown): string => (typeof e === "object" && e !== null && "code" in e && typeof e.code === "string" ? e.code : "erro");

/** SHA-256 do texto em hexadecimal. */
const impressao = (texto: string): string => createHash("sha256").update(texto).digest("hex");

/** Um item com só os campos do plano, na mesma ordem sempre. */
function itemDoPlano(it: ItemProposto): ItemProposto {
  return {
    tipo: it.tipo,
    id: it.id,
    titulo: it.titulo,
    resumo: it.resumo,
    pontos: it.pontos,
    prontoQuando: it.prontoQuando,
    pai: it.pai,
    dependeDe: [...it.dependeDe],
    ordem: it.ordem,
    motivo: it.motivo,
    referencias: [...it.referencias],
  };
}

/** Um épico da resposta guardada de `/api/agile`: id, título e objetivo (o resumo). `null` se a forma não bate. */
function itemDoEpico(v: unknown): ItemCatalogo | null {
  if (!objeto(v) || typeof v.chave !== "string" || typeof v.nome !== "string" || typeof v.objetivo !== "string") return null;
  return { id: v.chave, titulo: v.nome, resumo: v.objetivo };
}

/** Uma história da resposta guardada. A árvore não guarda resumo de história: vai vazio, sem inventar. */
function itemDaHistoria(v: unknown): ItemCatalogo | null {
  if (!objeto(v) || typeof v.chave !== "string" || typeof v.titulo !== "string") return null;
  return { id: v.chave, titulo: v.titulo, resumo: "" };
}

/** Todos os itens passam pelo leitor, ou nenhum: catálogo pela metade não sai. */
function todos(itens: unknown[], leitor: (v: unknown) => ItemCatalogo | null): ItemCatalogo[] | null {
  const saida: ItemCatalogo[] = [];
  for (const v of itens) {
    const item = leitor(v);
    if (item === null) return null;
    saida.push(item);
  }
  return saida;
}

/** Projeta o corpo guardado de `/api/agile` para o catálogo; `null` se não for JSON da forma esperada. */
function catalogoDoCorpo(corpo: string): CatalogoAgile | null {
  let agile: unknown;
  try {
    agile = JSON.parse(corpo);
  } catch {
    return null;
  }
  if (!objeto(agile)) return null;
  const { epicos, historias } = agile;
  if (!Array.isArray(epicos) || !Array.isArray(historias)) return null;
  const e = todos(epicos, itemDoEpico);
  const h = todos(historias, itemDaHistoria);
  return e !== null && h !== null ? { epicos: e, historias: h } : null;
}

/**
 * O catálogo sai só da resposta já guardada de `/api/agile`: não calcula a árvore e não espera conta nova.
 * Sem resposta guardada, com erro ou fora da forma, `null`. Nunca vem do cliente.
 */
export function catalogoGuardado(): CatalogoAgile | null {
  const guardada = runtime().naHora?.guardadas().find((g) => g.url === ENDERECO_AGILE);
  if (guardada === undefined || guardada.status !== 200) return null;
  return catalogoDoCorpo(guardada.corpo);
}

/** A linha de um plano; `null` se não tem a forma gravada. Dado fora da forma não vira plano. */
function lePlano(texto: string): Plano | null {
  let v: unknown;
  try {
    v = JSON.parse(texto);
  } catch {
    return null;
  }
  if (!objeto(v)) return null;
  const { id, itens, em, origem } = v;
  if (typeof id !== "string" || !Array.isArray(itens) || typeof em !== "string" || !objeto(origem) || typeof origem.impressaoSpec !== "string") return null;
  return { id, itens: itens as ItemProposto[], em, origem: { impressaoSpec: origem.impressaoSpec } };
}

/**
 * Publica o plano inteiro ou nada: escreve num temporário exclusivo na mesma pasta e cria o destino com `link`,
 * que falha se ele já existe. Quem perde a corrida recebe a linha que venceu, com a hora dela. Nunca substitui um plano.
 */
function publica(plano: Plano): { plano: Plano; novo: boolean } {
  const dir = join(pasta(), PASTA);
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  const destino = join(dir, `${plano.id}.jsonl`);
  const temp = join(dir, `.${plano.id}.${randomUUID()}.tmp`);
  try {
    writeFileSync(temp, `${JSON.stringify(plano)}\n`, { flag: "wx", mode: 0o600 });
    linkSync(temp, destino);
    return { plano, novo: true };
  } catch (e) {
    if (codigoDe(e) !== "EEXIST") throw e;
    const vencedor = lePlano(readFileSync(destino, "utf8"));
    if (vencedor === null) throw new Error("plano guardado fora da forma");
    return { plano: vencedor, novo: false };
  } finally {
    rmSync(temp, { force: true });
  }
}

/**
 * Aceita a proposta: confere de novo com as regras de `proporDecomposicao` e o catálogo atual; o que veio da página não vale por si.
 * Recusa devolve o código e o motivo, sem gravar nada. Falha de gravação lança.
 */
export async function aceitaPlano(pedido: { spec: string; proposta: unknown }, catalogo: CatalogoAgile): Promise<ResultadoAceite> {
  const { spec, proposta } = pedido;
  // a proposta da página é dado: a validação dela é a mesma de quem a gerou
  const conferida = await proporDecomposicao({ spec, catalogo }, async () => proposta as RespostaSimulada);
  if (!conferida.ok) return { ok: false, erro: conferida.erro };
  const itens = conferida.proposta.itens.map(itemDoPlano);
  const plano: Plano = {
    id: impressao(JSON.stringify({ spec, itens })),
    itens,
    em: new Date().toISOString(),
    origem: { impressaoSpec: impressao(spec) },
  };
  return { ok: true, ...publica(plano) };
}

/** Todos os planos guardados, do aceite mais antigo ao mais novo. Sem a pasta, lista vazia. Só lê. */
export function listaPlanos(): Listagem {
  const dir = join(pasta(), PASTA);
  let nomes: string[];
  try {
    nomes = readdirSync(dir)
      .filter((n) => n.endsWith(".jsonl"))
      .sort();
  } catch (e) {
    if (codigoDe(e) === "ENOENT") return { planos: [], ilegiveis: 0 };
    throw e;
  }
  const planos: Plano[] = [];
  let ilegiveis = 0;
  for (const nome of nomes) {
    const plano = lePlano(readFileSync(join(dir, nome), "utf8"));
    if (plano === null) ilegiveis += 1;
    else planos.push(plano);
  }
  // a hora do aceite é ISO: a ordem de texto é a do tempo
  planos.sort((a, b) => (a.em < b.em ? -1 : a.em > b.em ? 1 : 0));
  return { planos, ilegiveis };
}
