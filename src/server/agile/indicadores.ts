// Como trabalhamos: os indicadores contados por período e factory. Só lê o banco, o registro da Factory e o catálogo.
// Fontes: `item_evento` (tarefas), `usage` e Orca (times), `factory/runs.jsonl` (etapas), mensagens da pessoa responsável (`event`) e o catálogo de agentes.
import { medidas, type Medida } from "../../lib/medidas";
import { nomeDoProjeto } from "../adapters/fabrica";
import { obj, text } from "../adapters/types";
import { lerCatalogo } from "../agentes";
import type { Db } from "../db";
import { ciclosDoMedidor, type CicloDoMedidor } from "../etapas";
import { donasDe, factoryDaTarefa, SEM_FACTORY, type DeclaradaFactory } from "../factories";
import { clock } from "../metrics";
import { diaBR, mensagensDoDono } from "../tokenomics";

/** O recorte: `from` e `to` entram os dois; sem `factory`, tudo. */
export interface Recorte {
  trecho: { from: Date; to: Date };
  factory?: string;
}

/** Os tempos, em minutos; `null` sem caso. */
export interface Tempos {
  cicloTarefaMin: Medida | null;
  respostaDonoMin: Medida | null;
  etapaMin: Medida | null;
  consertoMin: Medida | null;
}

/** As contagens das tarefas; aqui "história" é a tarefa criada na janela. */
interface DasTarefas {
  historias: number;
  pararam: number;
  semParar: number;
  mudouNoMeio: number;
  reabertas: number;
  prontas: number;
  comentarios: number;
  perguntas: number;
  respostas: number;
}

/** As contagens das etapas do medidor. */
interface DasEtapas {
  etapas: number;
  etapasAceitas: number;
  etapasRecusadas: number;
}

/** Todas as contagens; `null` quando a base é vazia no recorte (o motivo está em `semDado`). */
export type Contagens = { [K in keyof DasTarefas | keyof DasEtapas | "comTime" | "diasComODono" | "agentes"]: number | null };

/** As falhas e os consertos. */
export interface Falhas {
  etapasRecusadas: number | null;
  consertadas: number | null;
  semConserto: number | null;
  tarefasReabertas: number | null;
}

/** A resposta de `indicadores`. */
export interface Indicadores {
  periodo: { de: string; ate: string };
  factory: string | null;
  tempos: Tempos;
  contagens: Contagens;
  falhas: Falhas;
  semDado: Record<string, string>;
  fora: Record<string, string>;
}

/** Um acontecimento de tarefa já lido: o instante em ms e os dados do JSON. */
interface Evento {
  numero: number;
  evento: string;
  tipo: string;
  quem: string;
  em: number;
  dados: Record<string, unknown>;
}

/**
 * O que os indicadores leem do banco, do disco e do git, sem recorte: `casosDeIndicadores` monta uma vez e `recorta` tira
 * dali qualquer período e factory.
 */
export interface Casos {
  /** os acontecimentos de cada tarefa, em ordem, com a factory dela; a identidade é o número da tarefa */
  tarefas: { factory: string; eventos: Evento[] }[];
  /** as tarefas do Orca: quando foram criadas (ms; `NaN` sem data) e quantas execuções com chamada têm */
  orca: { factory: string; criada: number; comUso: number }[];
  /** todos os ciclos do medidor, com a factory do projeto */
  ciclos: (CicloDoMedidor & { factory: string })[];
  /** os instantes das mensagens da pessoa responsável, em ms */
  mensagens: number[];
  /** o tamanho do catálogo de agentes; `null` quando ele não foi lido */
  agentes: number | null;
  /** quando os casos foram lidos, em ms: nenhum dia depois deste conta mensagem */
  lidoEm: number;
}

const SEM_CASO = "sem-caso";
const SEM_LIGACAO = "sem-ligacao-com-factory";
const DO_GITHUB = ["entregas", "projetos", "diasComEntrega", "madrugadaPct", "ate400Pct", "linhasMediana", "checks", "checksVerdes", "dora"];
const NAO_LIDAS = ["licoes", "tarefasPorVez"];

/** O JSON de `dados` como objeto; o que não lê vira vazio e o acontecimento continua contando pelo tipo. */
function dadosDe(texto: string): Record<string, unknown> {
  try {
    return obj(JSON.parse(texto));
  } catch {
    return {};
  }
}

/** Os acontecimentos por número de tarefa e em ordem, numa consulta só. Sem hora legível, fica de fora. */
function eventosPorTarefa(db: Db): Map<number, Evento[]> {
  const linhas = db.raw.prepare("SELECT numero, evento, tipo, quem, em, dados FROM item_evento ORDER BY numero, ordem").all() as unknown as {
    numero: number;
    evento: string;
    tipo: string;
    quem: string;
    em: string;
    dados: string;
  }[];
  const porTarefa = new Map<number, Evento[]>();
  for (const l of linhas) {
    const em = Date.parse(l.em);
    if (Number.isNaN(em)) continue;
    const lista = porTarefa.get(l.numero) ?? [];
    lista.push({ numero: l.numero, evento: l.evento, tipo: l.tipo, quem: l.quem, em, dados: dadosDe(l.dados) });
    porTarefa.set(l.numero, lista);
  }
  return porTarefa;
}

/** Quando cada comentário foi feito, pelo id do acontecimento: é a ele que `dados.answers` aponta. */
function horaDosComentarios(tarefas: Evento[][]): Map<string, number> {
  return new Map(tarefas.flat().filter((e) => e.tipo === "commented").map((e) => [e.evento, e.em]));
}

/** Diz se a edição mexeu no título ou no "feito quando"; `fields` vem como objeto ou como lista de nomes. */
function mudouOPedido(fields: unknown): boolean {
  return ["title", "doneMeans"].some((c) => (Array.isArray(fields) ? fields.includes(c) : Object.hasOwn(obj(fields), c)));
}

/**
 * Conta as tarefas pelas definições de `historias()` do programa: cada tarefa uma vez em cada contagem de tarefa;
 * cada comentário, pergunta e resposta uma vez. `perguntadas` é o mapa de `horaDosComentarios`.
 */
function contaTarefas(tarefas: Evento[][], de: number, perguntadas: Map<string, number>) {
  const n: DasTarefas = { historias: 0, pararam: 0, semParar: 0, mudouNoMeio: 0, reabertas: 0, prontas: 0, comentarios: 0, perguntas: 0, respostas: 0 };
  const ciclos: number[] = [];
  const esperas: number[] = [];
  for (const eventos of tarefas) {
    const primeiro = eventos[0]!;
    const nascimento = primeiro.em;
    let comeco: number | null = (text(primeiro.dados.status) ?? "planned") === "in_progress" ? nascimento : null;
    let fim: number | null = null;
    let parou = false;
    let mudou = false;
    let reabriu = false;
    for (const e of eventos) {
      const naJanela = e.em >= de;
      if (e.tipo === "status") {
        const nova = text(e.dados.to);
        if (nova === "in_progress") comeco ??= e.em;
        if (naJanela && nova === "needs_you") parou = true;
        if (naJanela && text(e.dados.from) === "done" && nova !== "done") reabriu = true;
        fim = nova === "done" ? e.em : null;
      } else if (e.tipo === "edited") {
        if (naJanela && comeco !== null && e.em > comeco && mudouOPedido(e.dados.fields)) mudou = true;
      } else if (e.tipo === "commented" && naJanela) {
        n.comentarios++;
        const questoes = obj(e.dados.ask).questions;
        if (Array.isArray(questoes)) n.perguntas += questoes.length;
        const alvo = e.quem === "owner" ? text(e.dados.answers) : undefined;
        const perguntada = alvo ? perguntadas.get(alvo) : undefined;
        if (perguntada !== undefined) {
          n.respostas++;
          esperas.push((e.em - perguntada) / 60_000);
        }
      }
    }
    if (parou) n.pararam++;
    if (nascimento >= de) {
      n.historias++;
      if (!parou) n.semParar++;
    }
    if (mudou) n.mudouNoMeio++;
    else if (reabriu) n.reabertas++;
    if (fim !== null && fim >= de) {
      n.prontas++;
      ciclos.push((fim - nascimento) / 60_000);
    }
  }
  return { n, ciclos, esperas };
}

/** Projeto do medidor → factory declarada (a primeira vale). Repositório que não lê não entra: as etapas dele ficam `sem-factory`. */
function factoryDosProjetos(declaradas: DeclaradaFactory[]): Map<string, string> {
  const porProjeto = new Map<string, string>();
  for (const d of declaradas)
    for (const repo of d.repos) {
      try {
        const projeto = nomeDoProjeto(repo);
        if (!porProjeto.has(projeto)) porProjeto.set(projeto, d.id);
      } catch {
        continue;
      }
    }
  return porProjeto;
}

/** O nome da folha sem os sufixos finais de nova tentativa (`-c<número>` ou `-d`): `a-c2-d` vira `a`; `b-dados` não muda. */
function folhaDaTentativa(folha: string): string {
  return folha.replace(/(?:-c\d+|-d)+$/, "");
}

/**
 * Conserto, por (projeto, folha sem o sufixo de nova tentativa): a primeira aceita depois de recusada, medida do início da
 * primeira recusa ao fim da aceita. A sequência entra na janela pelo início dessa recusa. `ciclos` já vem cortado no fim da janela.
 */
function contaConsertos(ciclos: CicloDoMedidor[], de: number): { minutos: number[]; semConserto: number } {
  const recusadaDesde = new Map<string, number>();
  const minutos: number[] = [];
  for (const { projeto, etapa } of [...ciclos].sort((a, b) => Date.parse(a.etapa.inicio) - Date.parse(b.etapa.inicio))) {
    const chave = JSON.stringify([projeto, folhaDaTentativa(etapa.folha)]);
    const desde = recusadaDesde.get(chave);
    if (!etapa.aceita) {
      if (desde === undefined) recusadaDesde.set(chave, Date.parse(etapa.inicio));
    } else if (desde !== undefined) {
      recusadaDesde.delete(chave);
      if (desde >= de) minutos.push((Date.parse(etapa.fim) - desde) / 60_000);
    }
  }
  return { minutos, semConserto: [...recusadaDesde.values()].filter((desde) => desde >= de).length };
}

/** A medida com a mediana arredondada a `casas`, para comparar com o programa; sem caso, `null`. */
function arredondada(valores: number[], casas: number): Medida | null {
  const m = medidas(valores);
  return m && { ...m, mediana: Math.round(m.mediana * 10 ** casas) / 10 ** casas };
}

/**
 * Os dias de São Paulo com fala da pessoa responsável: os dos acontecimentos dela (`doDono`) e os das mensagens, do primeiro dia da
 * janela ao último (até quando os casos foram lidos).
 */
function diasDoDono({ mensagens, lidoEm }: Casos, de: number, ate: number, doDono: number[]): number {
  const dias = new Set(doDono.map(diaBR));
  const primeiro = diaBR(de);
  const ultimo = diaBR(Math.min(ate, lidoEm));
  for (const dia of mensagens.map(diaBR)) if (dia >= primeiro && dia <= ultimo) dias.add(dia);
  return dias.size;
}

/** Lê tudo de que os indicadores precisam, sem recorte. É a parte cara; só lê. */
export function casosDeIndicadores(db: Db): Casos {
  const donas = donasDe(db);
  const daFactory = new Map(donas.tarefas.map((t) => [t.numero, factoryDaTarefa(t, donas.peloProjeto)]));
  /** A factory da tarefa; a que não está no Orca fica sem factory. */
  const factoryDe = (numero: number): string => daFactory.get(numero) ?? SEM_FACTORY;
  const porProjeto = factoryDosProjetos(donas.declaradas);
  const comUso = new Set((db.raw.prepare("SELECT DISTINCT run_id FROM usage").all() as unknown as { run_id: number }[]).map((l) => l.run_id));
  return {
    tarefas: [...eventosPorTarefa(db)].map(([numero, eventos]) => ({ factory: factoryDe(numero), eventos })),
    orca: donas.tarefas.map((t) => ({
      factory: factoryDe(t.numero),
      criada: Date.parse(t.criadaEm ?? ""),
      comUso: t.execucoes.filter((id) => comUso.has(id)).length,
    })),
    ciclos: ciclosDoMedidor(db).map((c) => ({ ...c, factory: porProjeto.get(c.projeto) ?? SEM_FACTORY })),
    mensagens: mensagensDoDono(db),
    agentes: lerCatalogo()?.length ?? null,
    lidoEm: clock(),
  };
}

/** Os indicadores do recorte, tirados dos casos já lidos. Pura: não lê banco, disco nem git, e não muda `casos`. */
export function recorta(casos: Casos, { trecho, factory }: Recorte): Indicadores {
  const de = trecho.from.getTime();
  const ate = trecho.to.getTime();
  const periodo = { de: diaBR(de), ate: diaBR(ate) };
  /** Diz se o caso é da factory pedida; sem factory no recorte, todos são. */
  const daPedida = (caso: { factory: string }): boolean => factory === undefined || caso.factory === factory;

  const ateOTermino = casos.tarefas
    .map((t) => ({ factory: t.factory, eventos: t.eventos.filter((e) => e.em <= ate) }))
    .filter((t) => t.eventos.length > 0);
  const tarefas = ateOTermino.filter(daPedida).map((t) => t.eventos);
  const { n, ciclos: ciclosDeTarefa, esperas } = contaTarefas(tarefas, de, horaDosComentarios(ateOTermino.map((t) => t.eventos)));
  const temTarefas = tarefas.length > 0;

  const ateOFim = casos.ciclos.filter((c) => Date.parse(c.etapa.fim) <= ate && daPedida(c));
  const etapas = ateOFim.filter((c) => Date.parse(c.etapa.fim) >= de);
  const aceitas = etapas.filter((c) => c.etapa.aceita).length;
  const conserto = contaConsertos(ateOFim, de);
  const temEtapas = etapas.length > 0;

  const semDado: Record<string, string> = {};
  /** O número, se a base dele existe no recorte; senão `null`, com o motivo. */
  const ou = (campo: string, temBase: boolean, valor: () => number, motivo = SEM_CASO): number | null => {
    if (temBase) return valor();
    semDado[campo] = motivo;
    return null;
  };

  // tarefas criadas na janela com 2 ou mais execuções que têm chamada em `usage`: o mesmo que `total.agents >= 2`
  const comTime = ou("comTime", temTarefas, () => casos.orca.filter((t) => daPedida(t) && t.criada >= de && t.criada <= ate && t.comUso >= 2).length);

  let diasComODono: number | null = null;
  let agentes: number | null = null;
  if (factory !== undefined) {
    semDado.diasComODono = SEM_LIGACAO;
    semDado.agentes = SEM_LIGACAO;
  } else {
    const dias = diasDoDono(casos, de, ate, tarefas.flat().filter((e) => e.quem === "owner" && e.em >= de).map((e) => e.em));
    diasComODono = ou("diasComODono", temTarefas || dias > 0, () => dias);
    agentes = ou("agentes", casos.agentes !== null, () => casos.agentes!, "catalogo-nao-lido");
  }

  const tempos: Tempos = {
    cicloTarefaMin: arredondada(ciclosDeTarefa, 0),
    respostaDonoMin: arredondada(esperas, 1),
    etapaMin: medidas(etapas.map((c) => c.etapa.minutos)),
    consertoMin: medidas(conserto.minutos),
  };
  for (const [campo, medida] of Object.entries(tempos)) if (medida === null) semDado[campo] = SEM_CASO;

  /** Uma contagem de tarefa, sobre a base das tarefas. */
  const deTarefa = (campo: keyof DasTarefas) => ou(campo, temTarefas, () => n[campo]);
  const etapasRecusadas = ou("etapasRecusadas", temEtapas, () => etapas.length - aceitas);

  return {
    periodo,
    factory: factory ?? null,
    tempos,
    contagens: {
      historias: deTarefa("historias"),
      pararam: deTarefa("pararam"),
      semParar: deTarefa("semParar"),
      mudouNoMeio: deTarefa("mudouNoMeio"),
      reabertas: deTarefa("reabertas"),
      prontas: deTarefa("prontas"),
      comentarios: deTarefa("comentarios"),
      perguntas: deTarefa("perguntas"),
      respostas: deTarefa("respostas"),
      comTime,
      diasComODono,
      etapas: ou("etapas", temEtapas, () => etapas.length),
      etapasAceitas: ou("etapasAceitas", temEtapas, () => aceitas),
      etapasRecusadas,
      agentes,
    },
    falhas: {
      etapasRecusadas,
      consertadas: ou("consertadas", temEtapas, () => conserto.minutos.length),
      semConserto: ou("semConserto", temEtapas, () => conserto.semConserto),
      tarefasReabertas: ou("tarefasReabertas", temTarefas, () => n.reabertas),
    },
    semDado,
    fora: Object.fromEntries([...DO_GITHUB.map((c) => [c, "github-nao-lido"]), ...NAO_LIDAS.map((c) => [c, "fonte-nao-lida"])]),
  };
}

/** Os indicadores de Como Trabalhamos do recorte. Só lê. */
export function indicadores(db: Db, recorte: Recorte): Indicadores {
  return recorta(casosDeIndicadores(db), recorte);
}
