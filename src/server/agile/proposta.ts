// Proposta de decomposição de uma spec em épicos, histórias e sub-histórias. Pura: a execução simulada entra por parâmetro e nada é lido, gravado ou chamado daqui. Sem chamada real ao modelo (parte 2).
import { ESCALA } from "./registro";

export interface ItemCatalogo {
  id: string;
  titulo: string;
  resumo: string;
}
/** O que já existe no painel: épicos e histórias. Montado no servidor, nunca vindo do cliente. */
export interface CatalogoAgile {
  epicos: ItemCatalogo[];
  historias: ItemCatalogo[];
}
export type TipoItem = "epico" | "historia" | "sub-historia";
export interface ItemProposto {
  tipo: TipoItem;
  id: string;
  titulo: string;
  resumo: string;
  pontos: number;
  prontoQuando: string;
  dependeDe: string[];
  pai: string | null;
  ordem: number;
  motivo: string;
  /** trechos literais da spec que o item cobre */
  referencias: string[];
}
export interface PedidoSimulado {
  spec: string;
  catalogo: CatalogoAgile;
}
export interface RespostaSimulada {
  itens: ItemProposto[];
}
export interface Proposta {
  itens: ItemProposto[];
}
export type CodigoErro =
  | "spec_vazia"
  | "execucao_falhou"
  | "resposta_malformada"
  | "id_duplicado"
  | "catalogo_conflito"
  | "titulo_duplicado"
  | "pai_invalido"
  | "dependencia_ausente"
  | "escala_invalida"
  | "ciclo"
  | "ordem_invalida"
  | "referencia_ausente"
  | "item_orfao"
  | "cobertura_faltante"
  | "trecho_repetido_entre_irmaos";
export type ResultadoProposta =
  | { ok: true; proposta: Proposta }
  | { ok: false; erro: { codigo: CodigoErro; motivo: string } };
export type Executar = (pedido: PedidoSimulado) => Promise<RespostaSimulada>;

const falha = (codigo: CodigoErro, motivo: string): ResultadoProposta => ({ ok: false, erro: { codigo, motivo } });
const texto = (v: unknown): v is string => typeof v === "string" && v.trim() !== "";
const listaDeTextos = (v: unknown): v is string[] => Array.isArray(v) && v.every(texto);
const normal = (t: string): string => t.trim().toLowerCase();

/** Trechos da spec: frases e linhas, na ordem em que aparecem. Só leitura. */
function trechosDa(spec: string): string[] {
  return spec
    .split(/\r?\n|(?<=[.!?])\s+/)
    .map((t) => t.trim())
    .filter((t) => t !== "");
}

/** Lê um item da resposta; `null` se algum campo não tem a forma esperada. Campos extras são descartados. */
function lerItem(v: unknown): ItemProposto | null {
  if (typeof v !== "object" || v === null) return null;
  const o = v as Record<string, unknown>;
  const { tipo, id, titulo, resumo, pontos, prontoQuando, dependeDe, pai, ordem, motivo, referencias } = o;
  if (tipo !== "epico" && tipo !== "historia" && tipo !== "sub-historia") return null;
  if (!texto(id) || !texto(titulo) || !texto(resumo) || !texto(prontoQuando) || !texto(motivo)) return null;
  if (typeof pontos !== "number") return null;
  if (!Number.isInteger(ordem) || (ordem as number) < 1) return null;
  if (!listaDeTextos(dependeDe) || !listaDeTextos(referencias)) return null;
  const paiLido: string | null | undefined = pai === null ? null : texto(pai) ? pai : undefined;
  if (paiLido === undefined) return null;
  return { tipo, id, titulo, resumo, pontos, prontoQuando, dependeDe, pai: paiLido, ordem: ordem as number, motivo, referencias };
}

function lerResposta(bruta: unknown): ItemProposto[] | null {
  if (typeof bruta !== "object" || bruta === null) return null;
  const brutos = (bruta as { itens?: unknown }).itens;
  if (!Array.isArray(brutos)) return null;
  const itens: ItemProposto[] = [];
  for (const b of brutos) {
    const item = lerItem(b);
    if (item === null) return null;
    itens.push(item);
  }
  return itens;
}

/** Confere a resposta contra a spec e o catálogo. Primeiro erro vence; nada é aceito pela metade. */
function conferir(itens: ItemProposto[], trechos: string[], catalogo: CatalogoAgile): ResultadoProposta {
  const ids = new Map<string, ItemProposto>();
  for (const it of itens) {
    if (ids.has(it.id)) return falha("id_duplicado", `id repetido na resposta: ${it.id}`);
    ids.set(it.id, it);
  }

  // Catálogo: um id do catálogo é reuso (mesmo tipo); título igual a outro item do catálogo é duplicata.
  const noCatalogo = new Map<string, TipoItem>();
  const titulosDoCatalogo = new Map<string, string>();
  for (const e of catalogo.epicos) {
    noCatalogo.set(e.id, "epico");
    titulosDoCatalogo.set(normal(e.titulo), e.id);
  }
  for (const h of catalogo.historias) {
    noCatalogo.set(h.id, "historia");
    titulosDoCatalogo.set(normal(h.titulo), h.id);
  }
  for (const it of itens) {
    const existente = noCatalogo.get(it.id);
    if (existente !== undefined) {
      // Só épico do catálogo pode ser reaproveitado; história existente, pelo id, não volta como proposta.
      if (existente !== "epico" || it.tipo !== "epico") return falha("catalogo_conflito", `${it.id} já existe no catálogo como ${existente}; só épico pode ser reaproveitado`);
      continue;
    }
    const dono = titulosDoCatalogo.get(normal(it.titulo));
    if (dono !== undefined) return falha("titulo_duplicado", `${it.id} repete o título de ${dono}, que já está no catálogo`);
  }

  // Hierarquia: épico não tem pai; história pai é épico; sub-história pai é história.
  const tipoDe = (id: string): TipoItem | undefined => ids.get(id)?.tipo ?? noCatalogo.get(id);
  for (const it of itens) {
    if (it.tipo === "epico" && it.pai !== null) return falha("pai_invalido", `épico ${it.id} não pode ter pai`);
    if (it.tipo === "sub-historia" && it.pai === null) return falha("pai_invalido", `sub-história ${it.id} sem história pai`);
    if (it.pai !== null) {
      const esperado: TipoItem = it.tipo === "historia" ? "epico" : "historia";
      if (tipoDe(it.pai) !== esperado) return falha("pai_invalido", `${it.id}: pai ${it.pai} não é ${esperado} conhecido`);
    }
  }

  for (const it of itens) {
    for (const d of it.dependeDe) {
      if (!ids.has(d) && !noCatalogo.has(d)) return falha("dependencia_ausente", `${it.id} depende de ${d}, que não existe`);
    }
  }

  for (const it of itens) {
    if (!ESCALA.includes(it.pontos)) return falha("escala_invalida", `${it.id}: pontos fora da escala do projeto`);
  }

  // Ciclo: cada rodada libera os itens cujas dependências internas já saíram; se ninguém sai, há ciclo.
  const pendentes = new Map(itens.map((it) => [it.id, new Set(it.dependeDe.filter((d) => ids.has(d)))]));
  const feitos = new Set<string>();
  while (feitos.size < itens.length) {
    const prontos = [...pendentes].filter(([id, deps]) => !feitos.has(id) && [...deps].every((d) => feitos.has(d)));
    if (prontos.length === 0) return falha("ciclo", "as dependências formam um ciclo");
    for (const [id] of prontos) feitos.add(id);
  }

  // Ordem: cada número uma vez, e nenhuma dependência interna vem depois de quem depende dela.
  const ordens = new Set<number>();
  for (const it of itens) {
    if (ordens.has(it.ordem)) return falha("ordem_invalida", `ordem ${it.ordem} repetida`);
    ordens.add(it.ordem);
  }
  for (const it of itens) {
    for (const d of it.dependeDe) {
      const dep = ids.get(d);
      if (dep !== undefined && dep.ordem >= it.ordem) return falha("ordem_invalida", `${d} precisa vir antes de ${it.id}`);
    }
  }

  // Referências: todo trecho citado existe na spec; todo item cita ao menos um.
  for (const it of itens) {
    if (it.referencias.length === 0) return falha("item_orfao", `${it.id} não cita trecho da spec`);
    for (const r of it.referencias) {
      if (!trechos.includes(r)) return falha("referencia_ausente", `${it.id} cita trecho que não está na spec`);
    }
  }
  // Cobertura: todo trecho precisa de uma história ou sub-história que o cite. Citação só do épico não cobre.
  const citados = new Set(itens.filter((it) => it.tipo !== "epico").flatMap((it) => it.referencias));
  const faltante = trechos.findIndex((t) => !citados.has(t));
  if (faltante !== -1) return falha("cobertura_faltante", `trecho ${faltante + 1} da spec não tem história ou sub-história`);

  // Irmãos (mesmo pai) não disputam o mesmo trecho: senão o escopo entra duas vezes.
  const porPai = new Map<string | null, Set<string>>();
  for (const it of itens) {
    const grupo = porPai.get(it.pai) ?? new Set<string>();
    porPai.set(it.pai, grupo);
    for (const r of new Set(it.referencias)) {
      if (grupo.has(r)) return falha("trecho_repetido_entre_irmaos", `${it.id} disputa com um irmão um trecho já citado`);
      grupo.add(r);
    }
  }

  return { ok: true, proposta: { itens: [...itens].sort((a, b) => a.ordem - b.ordem) } };
}

/**
 * Propõe a decomposição de uma spec. `executar` é a execução simulada (injetada); a resposta dela é tratada como dado não confiável e conferida antes de virar proposta.
 * Não grava nada: não toca painel, registro nem arquivo.
 */
export async function proporDecomposicao(input: PedidoSimulado, executar: Executar): Promise<ResultadoProposta> {
  const { spec, catalogo } = input;
  if (!texto(spec)) return falha("spec_vazia", "a spec está vazia");
  let bruta: unknown;
  try {
    bruta = await executar({ spec, catalogo });
  } catch {
    // A mensagem da execução não sai daqui: pode carregar trecho da spec.
    return falha("execucao_falhou", "a execução simulada falhou");
  }
  const itens = lerResposta(bruta);
  if (itens === null) return falha("resposta_malformada", "a resposta simulada não tem a forma esperada");
  return conferir(itens, trechosDa(spec), catalogo);
}
