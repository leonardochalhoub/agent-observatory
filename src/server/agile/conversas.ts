// Conversa inteira de cada tarefa do Orca, guardada no painel. A cópia só é lida, nunca escrita no Orca; o que é novo é pedido a partir de onde ela parou.
import { acontecimentosDoItem, ordemDoEvento, prDoOrca, type EventoDoOrca, type OrcaItem, type OrcaState, type PrDoOrca } from "../adapters/orca";
import { obj, text } from "../adapters/types";
import type { Db } from "../db";
import { lePainel, type Mudanca, type Painel } from "../painel-arquivo";
import { redactJson } from "../redact";
import { marcosDeUmItem, type Marcos } from "../tarefas";
import { lerRegistro } from "./registro";

export interface Autor {
  tipo: "dono" | "orca" | "bot" | "supervisor";
  /** nome só no bot e no supervisor; null quando ninguém sabe mais quem é */
  nome: string | null;
}
/** Um rascunho do supervisor que ainda não virou fala: esperando o seu ok, ou em espera (você disse não). */
export interface Rascunho {
  id: string;
  em: string;
  texto: string;
  estado: "aguardando" | "em-espera";
}
/** `escolhida`: posição da opção escolhida; null sem resposta ou com resposta livre */
export interface Pergunta {
  texto: string;
  opcoes: string[];
  escolhida: number | null;
}
interface Base {
  /** id do Orca (e3263) */
  id: string;
  em: string;
  autor: Autor;
}
export type Acontecimento =
  | (Base & { tipo: "criada"; estado: string | null })
  | (Base & { tipo: "comentario"; texto: string; perguntas: Pergunta[]; responde: { id: string; perguntas: string[] } | null; imagens: number })
  | (Base & { tipo: "situacao"; de: string | null; para: string | null; nota: string | null })
  | (Base & { tipo: "edicao"; campo: "titulo" | "descricao" | "pronto_quando"; de: string | null; para: string | null })
  | (Base & { tipo: "ligacao"; alvo: "execucao" | "pr"; ref: string; titulo: string | null })
  /** o dono mudou pontos ou épico no painel (a troca de épico que o agente gravou sai como bot); `de` e `para` são o que se lê (épico que sumiu: a chave) */
  | (Base & { tipo: "mudanca"; campo: "pontos" | "epico"; de: string | null; para: string | null; daFactory: boolean });
export interface Historia {
  numero: number;
  titulo: string;
  descricao: string | null;
  prontoQuando: string | null;
  estado: string | null;
  bot: string;
  criadaEm: string | null;
  /** a primeira vez em andamento */
  comecouEm: string | null;
  atualizadaEm: string | null;
  terminadaEm: string | null;
  notaFinal: string | null;
  pergunta: OrcaItem["pergunta"];
  espera: OrcaItem["espera"];
  /** os da tarefa e os de cada despacho dela, cada ref uma vez */
  prs: PrDoOrca[];
  /** completa: a cópia vai até o ultimoEvento */
  conversa: { completa: boolean; comentarios: number; doDono: number; acontecimentos: Acontecimento[] };
  /** os marcos da linha do tempo (`marcosDaTarefa`), os mesmos do quadro e da lista */
  marcos: Marcos;
  /** só quando a tarefa tem rascunho do supervisor no painel: os que não viraram fala */
  rascunhos?: Rascunho[];
}

/** Com este tanto de falhas numa volta, ela para: o Orca deve estar fora do ar. */
const FALHAS_POR_VOLTA = 3;

type Comentario = Extract<Acontecimento, { tipo: "comentario" }>;
type Linha = { evento: string; ordem: number; em: string; tipo: string; quem: string; dados: string };

/** Anunciado e não entregue: uid → o último acontecimento anunciado. Só some quando o Orca anuncia outro, ou com o painel reiniciado. */
const semEntrega = new WeakMap<Db, Map<string, string>>();
/** O mapa, por banco, dos acontecimentos anunciados e ainda não entregues. */
const semEntregaDe = (db: Db): Map<string, string> => {
  let m = semEntrega.get(db);
  if (!m) semEntrega.set(db, (m = new Map()));
  return m;
};

/** O estado do Orca que o banco guarda (`meta`), ou `null` antes da primeira leitura. */
export const orcaDe = (db: Db): OrcaState | null => {
  const linha = db.raw.prepare("SELECT value FROM meta WHERE key = 'orca'").get() as { value: string } | undefined;
  return linha ? (JSON.parse(linha.value) as OrcaState) : null;
};

/** Só o código do erro: a mensagem pode trazer caminho ou conteúdo. */
const codigoDe = (e: unknown): string => {
  const c = (e as { code?: unknown }).code;
  return typeof c === "string" || typeof c === "number" ? String(c) : "erro";
};

/** A maior ordem gravada da conversa do item; `null` sem nenhuma. */
const ultimaOrdem = (db: Db, uid: string): number | null =>
  (db.raw.prepare("SELECT max(ordem) AS m FROM item_evento WHERE item = ?").get(uid) as { m: number | null }).m;

/** Quantas linhas são novas: grava a página numa transação só dela, sem `await` entre o começo e o fim. */
function gravaPagina(db: Db, uid: string, numero: number, eventos: EventoDoOrca[]): boolean {
  if (!eventos.length) return false;
  const ins = db.raw.prepare("INSERT OR IGNORE INTO item_evento (item, numero, evento, ordem, em, tipo, quem, dados) VALUES (?, ?, ?, ?, ?, ?, ?, ?)");
  let novos = 0;
  db.raw.exec("BEGIN IMMEDIATE");
  try {
    for (const e of eventos) novos += Number(ins.run(uid, numero, e.id, e.ordem, e.em, e.tipo, e.quem, redactJson(e.dados)).changes);
    db.raw.exec("COMMIT");
  } catch (err) {
    db.raw.exec("ROLLBACK");
    throw err;
  }
  return novos > 0;
}

/** Pede as páginas de uma tarefa a partir do que ela já tem. Falha no meio: o que chegou fica. */
async function lerTarefa(db: Db, bin: string, item: { uid: string; number: number }): Promise<boolean> {
  const mais = db.raw.prepare("SELECT evento FROM item_evento WHERE item = ? ORDER BY ordem DESC LIMIT 1").get(item.uid) as { evento: string } | undefined;
  let depois = mais?.evento;
  const usados = new Set<string>(depois ? [depois] : []);
  let entrou = false;
  for (;;) {
    const pagina = await acontecimentosDoItem(bin, item.number, depois);
    if (pagina.uid !== item.uid) throw Object.assign(new Error("resposta de outra tarefa"), { code: "tarefa-trocada" });
    entrou = gravaPagina(db, item.uid, item.number, pagina.eventos) || entrou;
    const proximo = pagina.proximo;
    // sem cursor, ou um cursor que já foi usado: a tarefa acaba aqui
    if (!proximo || usados.has(proximo)) return entrou;
    usados.add(proximo);
    depois = proximo;
  }
}

/**
 * Lê o que falta de cada tarefa do Orca (não `gone`, com último acontecimento, e além do que o painel já tem), da mais mexida
 * para a menos. Uma por vez. Três falhas na volta a param. Devolve se entrou algo novo.
 */
export async function lerConversas(db: Db, bin: string, parou: () => boolean = () => false): Promise<boolean> {
  const state = orcaDe(db);
  if (!state?.items) return false;
  const sem = semEntregaDe(db);
  const fila = state.items
    .flatMap((i) => {
      const fim = ordemDoEvento(i.ultimoEvento);
      if (i.gone || !i.ultimoEvento || fim === undefined || sem.get(i.uid) === i.ultimoEvento) return [];
      if ((ultimaOrdem(db, i.uid) ?? -1) >= fim) return [];
      return [{ uid: i.uid, number: i.number, ultimo: i.ultimoEvento, fim, updatedAt: i.updatedAt ?? "" }];
    })
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt) || b.number - a.number);

  let entrou = false;
  const falhas: string[] = [];
  for (const item of fila) {
    if (parou() || falhas.length >= FALHAS_POR_VOLTA) break;
    try {
      entrou = (await lerTarefa(db, bin, item)) || entrou;
      if ((ultimaOrdem(db, item.uid) ?? -1) < item.fim) sem.set(item.uid, item.ultimo);
    } catch (e) {
      falhas.push(codigoDe(e));
    }
  }
  if (falhas.length) console.error(`leitura das conversas: ${falhas.length} não lidas (${falhas[0]}); a próxima leitura tenta de novo`);
  return entrou;
}

/** Tarefas que o Orca ainda mostra e que anunciam conversa; quantos comentários o painel já tem delas; quantas ainda não chegaram ao fim. */
export function resumoDasConversas(db: Db): { tarefas: number; comentarios: number; faltam: number } {
  const tarefas = (orcaDe(db)?.items ?? []).filter((i) => !i.gone && i.ultimoEvento);
  const porTarefa = new Map(
    (db.raw.prepare("SELECT item, max(ordem) AS m, sum(tipo = 'commented') AS c FROM item_evento GROUP BY item").all() as { item: string; m: number; c: number }[]).map((r) => [r.item, r]),
  );
  let comentarios = 0;
  let faltam = 0;
  for (const i of tarefas) {
    const guardada = porTarefa.get(i.uid);
    comentarios += guardada?.c ?? 0;
    const fim = ordemDoEvento(i.ultimoEvento);
    if (fim === undefined || !guardada || guardada.m < fim) faltam++;
  }
  return { tarefas: tarefas.length, comentarios, faltam };
}

/** As perguntas do pedido com as opções, ainda sem escolha; sem texto, a pergunta sai. */
const perguntasDo = (ask: Record<string, unknown>): Pergunta[] =>
  (Array.isArray(ask.questions) ? ask.questions : []).flatMap((q: unknown) => {
    const p = obj(q);
    const texto = text(p.prompt);
    if (!texto) return [];
    const opcoes: string[] = (Array.isArray(p.options) ? p.options : []).flatMap((o: unknown) => {
      const label = text(obj(o).label);
      return label ? [label] : [];
    });
    return [{ texto, opcoes, escolhida: null }];
  });

/**
 * A resposta marca a opção de cada pergunta pela linha `<pergunta> → <opção>` (a linha inteira). Com uma pergunta só, a resposta
 * inteira igual à opção também vale. Resposta parcial ou livre não marca nenhuma.
 */
function escolhe(perguntas: Pergunta[], resposta: string): void {
  const linhas = resposta.split("\n").map((l) => l.trim());
  for (const p of perguntas) {
    const j = p.opcoes.findIndex((opcao) => linhas.includes(`${p.texto} → ${opcao}`) || (perguntas.length === 1 && resposta.trim() === opcao));
    if (j >= 0) p.escolhida = j;
  }
}

type Na = { em: string; a: Acontecimento };

/**
 * Os rascunhos do supervisor da tarefa. O publicado vira fala dele na hora da decisão; os outros ficam na lista,
 * "aguardando" (sem decisão) ou "em-espera" (você disse não). `rascunhos` é `null` sem rascunho no painel.
 */
function rascunhosDoPainel(numero: number, painel: Painel): { falas: Na[]; rascunhos: Rascunho[] | null } {
  const meus = (painel.rascunhos ?? []).filter((r) => r.tarefa === numero);
  if (!meus.length) return { falas: [], rascunhos: null };
  const falas: Na[] = [];
  const rascunhos: Rascunho[] = [];
  for (const r of meus) {
    const decisao = (painel.decisoes ?? []).find((d) => d.rascunho === r.id && d.tarefa === numero);
    if (decisao?.decisao === "publicar") {
      falas.push({ em: decisao.em, a: { id: `painel-publicado-${r.id}`, em: decisao.em, autor: { tipo: "supervisor", nome: "Supervisor" }, tipo: "comentario", texto: r.texto, perguntas: [], responde: null, imagens: 0 } });
    } else {
      rascunhos.push({ id: r.id, em: r.em, texto: r.texto, estado: decisao ? "em-espera" : "aguardando" });
    }
  }
  return { falas, rascunhos };
}

/** O autor de uma mudança do painel: o agente, na troca de épico que ele gravou (`quem` "agente"); nos outros casos, a pessoa responsável pelo projeto. */
const autorDaMudanca = (m: Mudanca): Autor => (m.tipo === "epico-da-tarefa" && m.quem === "agente" ? { tipo: "bot", nome: "Agente" } : { tipo: "dono", nome: null });

/**
 * Cada mudança, cada comentário do dono e cada rascunho publicado no painel entra depois do último acontecimento do Orca com hora menor ou igual;
 * a ordem dos do Orca não muda. Devolve também quantos comentários do painel a tarefa tem (`doDono` são só os do dono) e os rascunhos que não viraram fala.
 */
function comPainel(doOrca: Acontecimento[], numero: number, painel: Painel): { acontecimentos: Acontecimento[]; comentarios: number; doDono: number; rascunhos: Rascunho[] | null } {
  // o id é a posição da linha no arquivo do painel, que só cresce
  const minhasComentarios = (painel.comentarios ?? []).map((c, i) => ({ c, i })).filter(({ c }) => c.tarefa === numero);
  const minhas = painel.mudancas
    .map((m, i) => ({ m, id: `painel-${i}` }))
    .filter(({ m }) => m.tarefa === numero)
    .sort((a, b) => Date.parse(a.m.em) - Date.parse(b.m.em));
  const { falas, rascunhos } = rascunhosDoPainel(numero, painel);
  if (!minhas.length && !minhasComentarios.length && !falas.length) return { acontecimentos: doOrca, comentarios: 0, doDono: 0, rascunhos };
  const registro = lerRegistro().epicos;
  /** O texto do valor de uma mudança: o número ou o nome do épico; `null` sem valor. */
  const lido = (v: number | string | null): string | null =>
    v === null ? null : typeof v === "number" ? String(v) : ((painel.epicos.get(v) ?? registro.get(v))?.nome ?? v);
  const comoAcontecimento: Na[] = [
    ...minhas.map(({ m, id }): Na => ({
      em: m.em,
      a: { id, em: m.em, autor: autorDaMudanca(m), tipo: "mudanca", campo: m.tipo === "pontos" ? "pontos" : "epico", de: lido(m.antes), para: lido(m.depois), daFactory: m.valor === null },
    })),
    ...minhasComentarios.map(({ c, i }): Na => ({
      em: c.em,
      a: { id: `painel-comentario-${i}`, em: c.em, autor: { tipo: "dono", nome: null }, tipo: "comentario", texto: c.texto, perguntas: [], responde: null, imagens: 0 },
    })),
    ...falas,
  ].sort((x, y) => Date.parse(x.em) - Date.parse(y.em));
  const depoisDe = new Map<number, Acontecimento[]>();
  for (const { em, a } of comoAcontecimento) {
    let lugar = -1;
    doOrca.forEach((o, i) => {
      if (Date.parse(o.em) <= Date.parse(em)) lugar = i;
    });
    depoisDe.set(lugar, [...(depoisDe.get(lugar) ?? []), a]);
  }
  return {
    acontecimentos: [...(depoisDe.get(-1) ?? []), ...doOrca.flatMap((a, i) => [a, ...(depoisDe.get(i) ?? [])])],
    comentarios: minhasComentarios.length + falas.length,
    doDono: minhasComentarios.length,
    rascunhos,
  };
}

/** A tarefa com a conversa na ordem do Orca; `null` quando o Orca nunca mostrou esse número. */
export function historia(db: Db, numero: number): Historia | null {
  const state = orcaDe(db);
  const item = (state?.items ?? []).find((i) => i.number === numero);
  if (!state || !item) return null;
  const bots = state.bots ?? {};
  /** O autor do acontecimento: a pessoa, o Orca ou um bot (nome `null` se desconhecido). */
  const autorDe = (quem: string): Autor => {
    if (quem === "owner") return { tipo: "dono", nome: null };
    if (quem === "orca") return { tipo: "orca", nome: null };
    return { tipo: "bot", nome: Object.hasOwn(bots, quem) ? bots[quem]! : null };
  };
  const prs = new Map<string, PrDoOrca>();
  for (const p of [...(item.prs ?? []), ...(item.dispatches ?? []).flatMap((d) => prDoOrca(d.pr) ?? [])]) if (!prs.has(p.ref)) prs.set(p.ref, p);
  /** O título do despacho com essa referência; `null` se não há. */
  const tituloDoDespacho = (ref: string): string | null => (item.dispatches ?? []).find((d) => d.ref === ref || d.latest === ref)?.title || null;

  const painel = lePainel();
  const linhas = db.raw.prepare("SELECT evento, ordem, em, tipo, quem, dados FROM item_evento WHERE item = ? ORDER BY ordem").all(item.uid) as Linha[];
  const acontecimentos: Acontecimento[] = [];
  const comentarios = new Map<string, Comentario>();
  let totalComentarios = 0;
  let doDono = 0;
  for (const l of linhas) {
    const base = { id: l.evento, em: l.em, autor: autorDe(l.quem) };
    const d = obj(JSON.parse(l.dados));
    switch (l.tipo) {
      case "made":
        acontecimentos.push({ ...base, tipo: "criada", estado: text(d.status) ?? null });
        break;
      case "status":
        acontecimentos.push({ ...base, tipo: "situacao", de: text(d.from) ?? null, para: text(d.to) ?? null, nota: text(d.note) ?? null });
        break;
      case "commented": {
        const ask = obj(d.ask);
        const perguntas = perguntasDo(ask);
        // com `ask`, o texto é o contexto: `text` só repete as perguntas
        const c: Comentario = { ...base, tipo: "comentario", texto: (d.ask !== undefined ? text(ask.context) : text(d.text)) ?? "", perguntas, responde: null, imagens: Array.isArray(d.images) ? d.images.length : 0 };
        const resposta = text(d.answers);
        if (resposta) {
          const alvo = comentarios.get(resposta);
          c.responde = { id: resposta, perguntas: alvo?.perguntas.map((p) => p.texto) ?? [] };
          if (alvo) escolhe(alvo.perguntas, text(d.text) ?? "");
        }
        acontecimentos.push(c);
        comentarios.set(l.evento, c);
        totalComentarios++;
        if (l.quem === "owner") doDono++;
        break;
      }
      case "edited": {
        const campos = obj(d.fields);
        const titulo = Object.hasOwn(campos, "title");
        if (titulo) acontecimentos.push({ ...base, tipo: "edicao", campo: "titulo", de: text(obj(campos.title).from) ?? null, para: text(obj(campos.title).to) ?? null });
        if (Object.hasOwn(campos, "description")) acontecimentos.push({ ...base, tipo: "edicao", campo: "descricao", de: null, para: null });
        if (Object.hasOwn(campos, "doneMeans")) acontecimentos.push({ ...base, tipo: "edicao", campo: "pronto_quando", de: null, para: null });
        break;
      }
      case "linked":
        for (const link of Array.isArray(d.links) ? d.links : []) {
          const s = text(link);
          if (s?.startsWith("dispatch:") && s.length > 9) {
            const ref = s.slice(9);
            acontecimentos.push({ ...base, tipo: "ligacao", alvo: "execucao", ref, titulo: tituloDoDespacho(ref) });
          } else if (s?.startsWith("pr:") && s.length > 3) {
            const ref = s.slice(3);
            acontecimentos.push({ ...base, tipo: "ligacao", alvo: "pr", ref, titulo: prs.get(ref)?.titulo ?? null });
          }
        }
        break;
      // espera, automação e tipos novos ficam só na cópia
    }
  }

  const fim = ordemDoEvento(item.ultimoEvento);
  const ultima = linhas.at(-1)?.ordem;
  const comecou = acontecimentos.find((a) => (a.tipo === "situacao" && a.para === "in_progress") || (a.tipo === "criada" && a.estado === "in_progress"));
  const painelDaTarefa = comPainel(acontecimentos, item.number, painel);
  return {
    numero: item.number,
    titulo: item.title,
    descricao: item.description ?? null,
    prontoQuando: item.prontoQuando ?? null,
    estado: item.status ?? null,
    bot: item.bot,
    criadaEm: item.createdAt ?? null,
    comecouEm: comecou?.em ?? null,
    atualizadaEm: item.updatedAt ?? null,
    terminadaEm: item.closedAt ?? null,
    notaFinal: item.notaFinal ?? null,
    pergunta: item.pergunta ?? null,
    espera: item.espera ?? null,
    prs: [...prs.values()],
    conversa: {
      completa: fim !== undefined && ultima !== undefined && ultima >= fim,
      comentarios: totalComentarios + painelDaTarefa.comentarios,
      doDono: doDono + painelDaTarefa.doDono,
      acontecimentos: painelDaTarefa.acontecimentos,
    },
    marcos: marcosDeUmItem(db, item),
    ...(painelDaTarefa.rascunhos ? { rascunhos: painelDaTarefa.rascunhos } : {}),
  };
}
