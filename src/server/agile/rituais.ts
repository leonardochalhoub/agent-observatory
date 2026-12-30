// Agenda da sprint no `rituais.jsonl` da pasta do registro. Só cresce: aceitar, cancelar, apagar, editar e desfazer são linhas novas; nada é apagado.
// Por sprint e chave o estado é uma pilha: cada linha empilha (aceito, cancelado, apagado, editado com `campos`) e desfazer desempilha a última.
// Linha que não lê é contada no log, sem conteúdo (como em `sprints.jsonl`).
import { appendFileSync, mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { CAMPOS_DE_RITUAL, chaveDe, refinamentoDe, rituaisPadrao, validaEdicao, type Campos, type Ritual, type Tipo } from "../../lib/rituais";
import { diaDeSP, sprintDe, sprintDoAno, type Sprint } from "../../lib/sprint";
import { pasta } from "./registro";
import { estadoDasSprints, factoryConhecida, quebraAntes } from "./sprints";

export type Acao = "aceitar" | "editar" | "cancelar" | "apagar" | "desfazer";
export type MotivoRitual =
  | "factory-desconhecida"
  | "chave-desconhecida"
  | "sem-sugestao"
  | "ja-aceita"
  | "fora-da-agenda"
  | "nada-a-desfazer"
  | "campo-invalido"
  | "dia-invalido"
  | "horario-invalido";
export type Resultado = { ok: true } | { ok: false; motivo: MotivoRitual };

/** Um cartão da agenda. `titulo` e `pauta` são `null` sem edição; `editado` diz se algum campo foi mudado. */
export interface Cartao {
  chave: string;
  tipo: Tipo;
  dia: string;
  inicio: number;
  duracao: number;
  titulo: string | null;
  pauta: string | null;
  editado: boolean;
}
export interface EstadoDosRituais {
  factory: string;
  sprint: Sprint;
  /** o dia de hoje em São Paulo (AAAA-MM-DD), pelo relógio do servidor: a coluna dele leva a marca */
  hoje: string;
  /** os cartões visíveis: os padrão, e o Refinamento depois do aceite */
  rituais: Cartao[];
  /** a sugestão, com a razão; `null` sem histórias abertas sem pontos ou se foi cancelada */
  sugestao: (Cartao & { n: number; aceita: boolean }) | null;
}

type TipoDeLinha = "ritual-aceito" | "ritual-cancelado" | "ritual-apagado" | "ritual-editado" | "ritual-desfeito";
/** A linha como é gravada. Campo novo pede texto em `catalogo.ts`. */
export interface LinhaDeRitual {
  v: 1;
  tipo: TipoDeLinha;
  factory: string;
  ano: number;
  numero: number;
  chave: string;
  em: string;
  campos?: Campos;
}
type Status = "aceito" | "cancelado" | "apagado";
type Entrada = { tipo: Status } | { tipo: "editado"; campos: Campos };
type Pilha = Entrada[];

const NOME = "rituais.jsonl";
/** Caminho do arquivo de rituais na pasta do registro. */
const arquivo = (): string => join(pasta(), NOME);
const TIPOS: readonly string[] = ["ritual-aceito", "ritual-cancelado", "ritual-apagado", "ritual-editado", "ritual-desfeito"];
const STATUS: Record<"ritual-aceito" | "ritual-cancelado" | "ritual-apagado", Status> = {
  "ritual-aceito": "aceito",
  "ritual-cancelado": "cancelado",
  "ritual-apagado": "apagado",
};
/** Diz se o valor é um inteiro seguro. */
const inteiro = (v: unknown): v is number => Number.isSafeInteger(v);
const TIPO_DO_CAMPO: Record<(typeof CAMPOS_DE_RITUAL)[number], (v: unknown) => boolean> = {
  /** Diz se o valor é um dia no formato `aaaa-mm-dd`. */
  dia: (v) => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v),
  inicio: inteiro,
  duracao: inteiro,
  /** Diz se o título é texto ou nulo. */
  titulo: (v) => v === null || typeof v === "string",
  /** Diz se a pauta é texto ou nula. */
  pauta: (v) => v === null || typeof v === "string",
};

/** Os campos de uma linha `ritual-editado`: ao menos um, só dos nomes da lista e de tipo certo; senão `null` (linha ilegível). */
function camposDe(v: unknown): Campos | null {
  if (typeof v !== "object" || v === null || Array.isArray(v)) return null;
  const c = v as Record<string, unknown>;
  const chaves = Object.keys(c);
  if (chaves.length === 0) return null;
  for (const k of chaves) {
    if (!(CAMPOS_DE_RITUAL as readonly string[]).includes(k)) return null;
    if (!TIPO_DO_CAMPO[k as keyof typeof TIPO_DO_CAMPO](c[k])) return null;
  }
  return c as Campos;
}

/** A linha como registro, ou `null` se não é uma linha desta versão. */
function linhaDe(texto: string): LinhaDeRitual | null {
  let v: unknown;
  try {
    v = JSON.parse(texto);
  } catch {
    return null;
  }
  if (typeof v !== "object" || v === null || Array.isArray(v)) return null;
  const { tipo, factory, ano, numero, chave, em } = v as Record<string, unknown>;
  if ((v as { v?: unknown }).v !== 1 || typeof tipo !== "string" || !TIPOS.includes(tipo)) return null;
  if (typeof factory !== "string" || !inteiro(ano) || !inteiro(numero) || typeof chave !== "string" || typeof em !== "string") return null;
  const base = { v: 1 as const, tipo: tipo as TipoDeLinha, factory, ano, numero, chave, em };
  if (tipo === "ritual-editado") {
    const campos = camposDe((v as { campos?: unknown }).campos);
    return campos === null ? null : { ...base, campos };
  }
  // `campos` só existe na linha de edição
  return "campos" in (v as object) ? null : base;
}

/** As linhas que leem, na ordem do arquivo. Sem arquivo, nenhuma. Não cria o arquivo. */
function lerLinhas(): LinhaDeRitual[] {
  let texto: string;
  try {
    texto = readFileSync(arquivo(), "utf8");
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw e;
  }
  const linhas: LinhaDeRitual[] = [];
  let ilegiveis = 0;
  for (const bruta of texto.split("\n")) {
    if (!bruta.trim()) continue;
    const linha = linhaDe(bruta);
    if (linha === null) ilegiveis += 1;
    else linhas.push(linha);
  }
  if (ilegiveis > 0) console.error(`rituais.jsonl: ${ilegiveis} linha(s) ilegível(is) ignorada(s)`);
  return linhas;
}

/** Acrescenta uma linha. Só isto escreve no arquivo. */
function grava(linha: LinhaDeRitual): void {
  mkdirSync(pasta(), { recursive: true, mode: 0o700 });
  const caminho = arquivo();
  appendFileSync(caminho, `${quebraAntes(caminho)}${JSON.stringify(linha)}\n`, { mode: 0o600 });
}

/** As pilhas da sprint, por chave, montadas na ordem do arquivo. */
function pilhasDaSprint(linhas: LinhaDeRitual[], factory: string, sprint: Sprint): Map<string, Pilha> {
  const pilhas = new Map<string, Pilha>();
  for (const l of linhas) {
    if (l.factory !== factory || l.ano !== sprint.ano || l.numero !== sprint.numero) continue;
    const pilha = pilhas.get(l.chave) ?? [];
    pilhas.set(l.chave, pilha);
    if (l.tipo === "ritual-desfeito") pilha.pop();
    else if (l.tipo === "ritual-editado") pilha.push({ tipo: "editado", campos: l.campos! });
    else pilha.push({ tipo: STATUS[l.tipo] });
  }
  return pilhas;
}

/** O que a pilha diz de um cartão: o último estado (aceito, cancelado ou apagado) e os campos que as edições sobrepõem. */
interface Situacao {
  oculto: boolean;
  aceito: boolean;
  editado: boolean;
  campos: Campos;
}
/** Resume as ações do cartão: oculto, aceito, editado e os campos das edições sobrepostos. */
function situacaoDe(pilha: Pilha): Situacao {
  let ultimo: Status | null = null;
  let editado = false;
  let campos: Campos = {};
  for (const e of pilha) {
    if (e.tipo === "editado") {
      editado = true;
      campos = { ...campos, ...e.campos };
    } else ultimo = e.tipo;
  }
  return { oculto: ultimo === "cancelado" || ultimo === "apagado", aceito: ultimo === "aceito", editado, campos };
}

/** Um cartão possível da sprint (padrão ou Refinamento): o padrão dele, a pilha e a situação. */
interface Previsto {
  chave: string;
  base: Ritual;
  pilha: Pilha;
  situacao: Situacao;
}
/** Os cartões possíveis da sprint (os padrão e o Refinamento), com a pilha e a situação de cada um. */
function previstos(sprint: Sprint, pilhas: Map<string, Pilha>): Previsto[] {
  const padrao = rituaisPadrao(sprint).map((base) => ({ base, chave: chaveDe(base) }));
  return [...padrao, { base: refinamentoDe(sprint), chave: "Refinamento" }].map(({ base, chave }) => {
    const pilha = pilhas.get(chave) ?? [];
    return { chave, base, pilha, situacao: situacaoDe(pilha) };
  });
}

/** O cartão como a agenda mostra: o padrão com os campos editados por cima. */
function cartaoDe(p: Previsto): Cartao {
  const c = p.situacao.campos;
  return {
    chave: p.chave,
    tipo: p.base.tipo,
    dia: c.dia ?? p.base.dia,
    inicio: c.inicio ?? p.base.inicio,
    duracao: c.duracao ?? p.base.duracao,
    titulo: c.titulo ?? null,
    pauta: c.pauta ?? null,
    editado: p.situacao.editado,
  };
}

/**
 * Está na agenda: não cancelado nem apagado; o Refinamento só com o aceite ou com histórias sem pontos (`semPontos` > 0).
 * É a mesma regra para mostrar, editar, cancelar e apagar.
 */
const naAgenda = (p: Previsto, semPontos: number): boolean => !p.situacao.oculto && (p.chave !== "Refinamento" || p.situacao.aceito || semPontos > 0);

/** A sprint da agenda: a aberta da factory, ou a que Iniciar começa. */
function sprintDaAgenda(factory: string, agora: Date): Sprint {
  const estado = estadoDasSprints(factory, agora);
  if (estado.aberta !== null) return sprintDoAno(estado.aberta.ano, estado.aberta.numero);
  return estado.proxima ?? sprintDe(diaDeSP(agora));
}

/** O que a agenda mostra agora. Não escreve. `semPontos` é o número de histórias abertas sem pontos da factory. */
export function estadoDosRituais(factory: string, agora: Date, semPontos: number): EstadoDosRituais {
  const sprint = sprintDaAgenda(factory, agora);
  const lista = previstos(sprint, pilhasDaSprint(lerLinhas(), factory, sprint));
  const refino = lista.find((p) => p.chave === "Refinamento")!;
  const rituais = lista.filter((p) => p.chave !== "Refinamento" && naAgenda(p, semPontos)).map(cartaoDe);
  if (naAgenda(refino, semPontos) && refino.situacao.aceito) rituais.push(cartaoDe(refino));
  const sugestao = semPontos > 0 && !refino.situacao.oculto ? { ...cartaoDe(refino), n: semPontos, aceita: refino.situacao.aceito } : null;
  return { factory, sprint, hoje: diaDeSP(agora), rituais, sugestao };
}

/**
 * Aceita, cancela, apaga, edita ou desfaz o cartão da chave. Recusa sem gravar nada.
 * `campos` vale só para `editar` (mover e editar, num só tipo de ação). A validação vem antes do estado do cartão.
 */
export function acaoDoRitual(factory: string, acao: Acao, chave: string, agora: Date, semPontos: number, campos?: unknown): Resultado {
  if (!factoryConhecida(factory)) return { ok: false, motivo: "factory-desconhecida" };
  const sprint = sprintDaAgenda(factory, agora);
  const p = previstos(sprint, pilhasDaSprint(lerLinhas(), factory, sprint)).find((x) => x.chave === chave);
  if (!p) return { ok: false, motivo: "chave-desconhecida" };
  /** Grava a ação no arquivo e devolve sucesso. */
  const linha = (tipo: TipoDeLinha, extra?: Campos): Resultado => {
    grava({ v: 1, tipo, factory, ano: sprint.ano, numero: sprint.numero, chave, em: agora.toISOString(), ...(extra ? { campos: extra } : {}) });
    return { ok: true };
  };
  /** Resposta de recusa com o motivo, sem gravar. */
  const recusa = (motivo: MotivoRitual): Resultado => ({ ok: false, motivo });

  if (acao === "desfazer") return p.pilha.length === 0 ? recusa("nada-a-desfazer") : linha("ritual-desfeito");
  if (acao === "aceitar") {
    if (chave !== "Refinamento" || semPontos === 0) return recusa("sem-sugestao");
    if (p.situacao.aceito) return recusa("ja-aceita");
    if (p.situacao.oculto) return recusa("fora-da-agenda");
    return linha("ritual-aceito");
  }
  if (acao === "editar") {
    const v = validaEdicao(sprint, cartaoDe(p), campos);
    if (!v.ok) return recusa(v.motivo);
    if (!naAgenda(p, semPontos)) return recusa("fora-da-agenda");
    return linha("ritual-editado", v.campos);
  }
  if (!naAgenda(p, semPontos)) return recusa("fora-da-agenda");
  return linha(acao === "cancelar" ? "ritual-cancelado" : "ritual-apagado");
}
