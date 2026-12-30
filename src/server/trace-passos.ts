// A história de uma execução em passos: cada resposta do modelo com as ferramentas que ela chamou, lendo só as linhas da própria execução.
import { homedir } from "node:os";
import type { Db } from "./db";
import { callSpans } from "./metrics";
import { redact } from "./redact";
import { between, epoch, ioParts, lastBefore, separaPedido, type IoEvent, type IoMessage } from "./spans";

export type TipoDeFerramenta = "leitura" | "edicao" | "arquivo" | "comando" | "busca" | "worker" | "ferramenta";

export type Frase =
  | { tipo: "texto"; texto: string }
  | { tipo: "pediu"; conta: { o: TipoDeFerramenta; n: number }[] }
  | { tipo: "semTexto" }
  | { tipo: "leu" | "editou" | "criou"; arquivo: string; pasta: string }
  | { tipo: "buscou"; texto: string; pasta: string }
  | { tipo: "rodou" | "rodouComando" | "procurou" | "chamou" | "skill" | "pesquisou" | "pagina" | "usou"; texto: string }
  | { tipo: "avaliou"; veredito: string | null };

export interface PassoDoTrace {
  /** o mesmo id de `/io`: `m<usage.id>`, `f<event.id>`, `j<run.id>` */
  id: string;
  kind: "modelo" | "ferramenta" | "julgamento";
  frase: Frase;
  /** desde o início da execução pedida */
  inicioMs: number | null;
  duracaoMs: number | null;
  erro: boolean;
  filhos?: PassoDoTrace[];
  /** execução do agente que esta chamada abriu */
  trace?: number;
  /** começo literal do que voltou (na resposta, do texto dela), numa linha; só em /passos */
  resumo?: string | null;
  /** o que há para abrir no /io, sem contar o contexto nem o raciocínio vazio; só em /passos */
  tem?: { entrada: boolean; saida: boolean };
  /** só na resposta: o custo, da mesma conta dos spans; sem preço ou contagem, null */
  nanoUsd?: number | null;
}

export interface PassosDoTrace {
  recebeu: IoMessage | null;
  entregou: IoMessage | null;
  contexto: { id: string; nome: string; caracteres: number }[];
  passos: PassoDoTrace[];
  total: number;
  ferramentas: number;
  erros: number;
}

type Evento = IoEvent & { id: number; ts: string | null; error: number; at: number | null };

interface Entrada {
  passo: PassoDoTrace;
  numero: number;
  at: number | null;
  /** mensagens literais do passo, montadas só quando pedidas (o arquivo JSON) */
  recebeu: Evento[];
  respondeu: Evento[];
}

const LETRAS_DO_TEXTO = 200;
const LETRAS_DO_COMANDO = 80;

/** Redige antes de cortar; o corte conta letras, sem partir um par substituto. */
const curto = (texto: string, letras = LETRAS_DO_TEXTO) => Array.from(redact(texto).replace(/\s+/g, " ").trim()).slice(0, letras).join("");

/** Sem a pasta da execução nem a cópia de trabalho; a pasta pessoal vira `~`. */
function caminho(bruto: string, cwd: string | null): string {
  let p = bruto;
  if (cwd && (p === cwd || p.startsWith(`${cwd}/`))) p = p.slice(cwd.length + 1);
  p = p.replace(/^\/tmp\/cvg-wt-[^/]+(\/|$)/, "");
  const casa = homedir();
  if (p === casa || p.startsWith(`${casa}/`)) p = `~${p.slice(casa.length)}`;
  return redact(p);
}

/** Campo de texto do corpo da chamada. Corpo cortado no banco não é JSON inteiro: o campo sai do trecho que ficou. */
function campos(body: string | null): (nome: string) => string | undefined {
  let json: Record<string, unknown> | undefined;
  try {
    const lido: unknown = JSON.parse(body ?? "");
    if (lido && typeof lido === "object") json = lido as Record<string, unknown>;
  } catch {
    // segue pelo trecho
  }
  return (nome) => {
    if (json) {
      const v = json[nome];
      if (Array.isArray(v)) return v.join(" ") || undefined;
      return typeof v === "string" && v ? v : undefined;
    }
    const achado = new RegExp(`"${nome}"\\s*:\\s*("(?:\\\\.|[^"\\\\])*")`).exec(body ?? "")?.[1];
    try {
      return achado ? (JSON.parse(achado) as string) || undefined : undefined;
    } catch {
      return undefined;
    }
  };
}

const TIPOS: Record<string, TipoDeFerramenta> = {
  Read: "leitura",
  Edit: "edicao",
  MultiEdit: "edicao",
  NotebookEdit: "edicao",
  Write: "arquivo",
  Bash: "comando",
  bash: "comando",
  exec: "comando",
  exec_command: "comando",
  "shell": "comando", // entre aspas: static.spec proíbe a opção de shell em src
  local_shell_call: "comando",
  Grep: "busca",
  Glob: "busca",
  WebSearch: "busca",
  WebFetch: "busca",
  Agent: "worker",
  Task: "worker",
};

/** O tipo da ferramenta pelo nome; desconhecida ou sem nome, `ferramenta`. */
const tipoDe = (nome: string | null): TipoDeFerramenta => (nome && Object.hasOwn(TIPOS, nome) ? TIPOS[nome]! : "ferramenta");

/** A frase do tipo da ferramenta; sem o campo que ela pede, só diz que usou a ferramenta. */
function fraseDe(nome: string | null, body: string | null, cwd: string | null): Frase {
  const campo = campos(body);
  const tipo = tipoDe(nome);
  const arquivo = campo("file_path") ?? campo("notebook_path");
  if ((tipo === "leitura" || tipo === "edicao" || tipo === "arquivo") && arquivo) {
    const p = caminho(arquivo, cwd);
    const corte = p.lastIndexOf("/");
    return { tipo: tipo === "leitura" ? "leu" : tipo === "edicao" ? "editou" : "criou", arquivo: p.slice(corte + 1), pasta: p.slice(0, Math.max(corte, 0)) };
  }
  if (tipo === "comando") {
    const descricao = campo("description");
    if (descricao) return { tipo: "rodou", texto: curto(descricao) };
    // no Codex a chamada livre traz o comando cru, sem JSON
    const comando = campo("command") ?? campo("cmd") ?? (body && !body.startsWith("{") ? body : undefined);
    if (comando) return { tipo: "rodouComando", texto: curto(comando, LETRAS_DO_COMANDO) };
  }
  /** Frase do tipo com o valor encurtado; `undefined` sem valor. */
  const com = (t: "procurou" | "chamou" | "skill" | "pesquisou" | "pagina", valor: string | undefined): Frase | undefined => (valor ? { tipo: t, texto: curto(valor) } : undefined);
  let frase: Frase | undefined;
  if (nome === "Grep") {
    const padrao = campo("pattern");
    if (padrao) frase = { tipo: "buscou", texto: curto(padrao), pasta: caminho(campo("path") ?? "", cwd) };
  } else if (nome === "Glob") frase = com("procurou", campo("pattern"));
  else if (tipo === "worker") frase = com("chamou", campo("description") ?? campo("subagent_type"));
  else if (nome === "Skill") frase = com("skill", campo("skill"));
  else if (nome === "WebSearch") frase = com("pesquisou", campo("query"));
  else if (nome === "WebFetch") {
    const url = campo("url");
    frase = com("pagina", url && (URL.canParse(url) ? new URL(url).host : url));
  }
  if (frase) return frase;
  const mcp = /^mcp__(.+?)__(.+)$/.exec(nome ?? "");
  return { tipo: "usou", texto: curto(mcp ? `${mcp[2]} (${mcp[1]})` : (nome ?? "nome não registrado")) };
}

/** Primeira linha com texto, sem `*`, `#` nem crase. */
function primeiraLinha(body: string): string {
  const linha = redact(body)
    .replace(/[*#`]/g, "")
    .split("\n")
    .find((l) => l.trim());
  return linha ? curto(linha) : "";
}

/** Hora crescente, sem hora ao fim; empate pelo id. */
const ordem = (a: { at: number | null; numero: number }, b: { at: number | null; numero: number }) =>
  (a.at ?? Number.MAX_SAFE_INTEGER) - (b.at ?? Number.MAX_SAFE_INTEGER) || a.numero - b.numero;

/** Lê a execução e monta os passos; execução inexistente ou sintética, undefined. */
function le(db: Db, id: number) {
  const run = db.raw.prepare("SELECT source, cwd, started_at FROM run WHERE id = ? AND kind != 'fabrica_role'").get(id) as { source: string; cwd: string | null; started_at: string | null } | undefined;
  if (!run) return undefined;

  const eventos = (
    db.raw.prepare("SELECT id, ts, type, name, ref, body, truncated, error, src_path, src_line FROM event WHERE run_id = ? AND type IN ('message', 'tool_call', 'tool_result', 'context')").all(id) as unknown as Evento[]
  )
    .map((e) => ({ ...e, at: epoch(e.ts) }))
    .sort((a, b) => ordem({ at: a.at, numero: a.id }, { at: b.at, numero: b.id }));
  const usos = (db.raw.prepare("SELECT id, ts FROM usage WHERE run_id = ?").all(id) as { id: number; ts: string | null }[]).map((u) => ({ numero: u.id, at: epoch(u.ts) }));
  const julgamento = db.raw.prepare("SELECT verdict FROM judgment WHERE run_id = ?").get(id) as { verdict: string | null } | undefined;
  // uma leitura só da tabela de execuções, para todas as chamadas a agentes desta
  const agentes = new Map(
    (
      db.raw
        .prepare("SELECT id, tool_use_id FROM run WHERE kind != 'fabrica_role' AND tool_use_id IN (SELECT ref FROM event WHERE run_id = ? AND type = 'tool_call' AND name IN ('Agent', 'Task')) ORDER BY id DESC")
        .all(id) as { id: number; tool_use_id: string }[]
    ).map((r): [string, number] => [r.tool_use_id, r.id]),
  );

  const inicio = epoch(run.started_at);
  /** Ms entre o início do trace e o instante; `null` se falta um dos dois. */
  const desde = (at: number | null) => (at === null || inicio === null ? null : at - inicio);
  const carimbos = eventos.flatMap((e) => (e.at === null ? [] : [e.at]));

  // Ligação evento-resposta: só Claude Code e Codex, e só com instante único.
  // Claude: a resposta produz em [instante, próximo). Codex: o uso vem depois, então a janela é (anterior, instante].
  const claude = run.source === "claude-code";
  const vezes = new Map<number, number>();
  for (const u of usos) if (u.at !== null) vezes.set(u.at, (vezes.get(u.at) ?? 0) + 1);
  const instantes = [...vezes.keys()].sort((a, b) => a - b);
  const liga = claude || run.source === "codex";

  const respostas: Entrada[] = usos.map((u) => {
    const antes = u.at === null ? undefined : lastBefore(carimbos, u.at);
    const passo: PassoDoTrace = { id: `m${u.numero}`, kind: "modelo", frase: { tipo: "semTexto" }, inicioMs: desde(antes ?? null), duracaoMs: antes === undefined ? null : u.at! - antes, erro: false };
    return { passo, numero: u.numero, at: u.at, recebeu: [], respondeu: [] };
  });
  const porInstante = new Map(respostas.flatMap((r): [number, Entrada][] => (r.at !== null && vezes.get(r.at) === 1 ? [[r.at, r]] : [])));
  /** quantos instantes de resposta vêm antes de `t` (com `inclusive`, contando o próprio `t`) */
  const antesDe = (t: number, inclusive: boolean) => {
    let lo = 0;
    let hi = instantes.length;
    while (lo < hi) {
      const meio = (lo + hi) >> 1;
      if (instantes[meio]! < t || (inclusive && instantes[meio] === t)) lo = meio + 1;
      else hi = meio;
    }
    return lo;
  };
  /** A resposta do modelo ligada ao instante de índice `i`; `undefined` quando não há ligação. */
  const resposta = (i: number) => (liga && instantes[i] !== undefined ? porInstante.get(instantes[i]) : undefined);
  /** A resposta que produziu o evento; `undefined` sem hora ou sem ligação. */
  const produziu = (e: Evento) => (e.at === null ? undefined : resposta(claude ? antesDe(e.at, true) - 1 : antesDe(e.at, false)));
  /** A resposta que recebeu o evento; `undefined` sem hora ou sem ligação. */
  const consumiu = (e: Evento) => (e.at === null ? undefined : resposta(antesDe(e.at, claude)));

  const resultados = new Map<string, Evento>();
  for (const e of [...eventos].sort((a, b) => a.id - b.id)) if (e.type === "tool_result" && e.ref !== null && !resultados.has(e.ref!)) resultados.set(e.ref!, e);

  const soltos: Entrada[] = [];
  const filhos = new Map<Entrada, PassoDoTrace[]>();
  const todas: Entrada[] = [...respostas];
  const contexto: Evento[] = [];
  const { pedido, automatico } = separaPedido(eventos, run.source);
  let entrega: Evento | undefined;

  // uma passada, na ordem da hora: as listas saem ordenadas
  for (const e of eventos) {
    const usuario = e.type === "message" && e.name === "user";
    const agente = e.type === "message" && e.name === "assistant";
    if (agente && e.body !== null) entrega = e;
    const parte = e.type === "context" ? e : automatico.get(e);
    if (parte) contexto.push(parte);

    if (usuario || e.type === "context" || e.type === "tool_result") consumiu(e)?.recebeu.push(e);
    const dona = e.type === "tool_call" || agente || (e.type === "message" && e.name === "thinking") ? produziu(e) : undefined;
    dona?.respondeu.push(e);
    if (dona && agente && dona.passo.frase.tipo === "semTexto") {
      const texto = primeiraLinha(e.body ?? "");
      if (texto) dona.passo.frase = { tipo: "texto", texto };
    }

    if (e.type !== "tool_call") continue;
    const resultado = e.ref === null ? undefined : resultados.get(e.ref!);
    const trace = tipoDe(e.name) === "worker" && e.ref ? agentes.get(e.ref) : undefined;
    const passo: PassoDoTrace = {
      id: `f${e.id}`,
      kind: "ferramenta",
      frase: fraseDe(e.name, e.body, run.cwd),
      inicioMs: desde(e.at),
      duracaoMs: between(e.ts, resultado?.ts),
      erro: !!resultado?.error,
      ...(trace === undefined ? {} : { trace }),
    };
    const entrada: Entrada = { passo, numero: e.id, at: e.at, recebeu: [e], respondeu: resultado ? [resultado] : [] };
    todas.push(entrada);
    if (dona) filhos.set(dona, [...(filhos.get(dona) ?? []), passo]);
    else soltos.push(entrada);
  }

  for (const r of respostas) {
    const dela = filhos.get(r);
    if (!dela) continue;
    r.passo.filhos = dela;
    if (r.passo.frase.tipo !== "semTexto") continue;
    const conta = new Map<TipoDeFerramenta, number>();
    for (const e of r.respondeu)
      if (e.type === "tool_call") conta.set(tipoDe(e.name), (conta.get(tipoDe(e.name)) ?? 0) + 1);
    r.passo.frase = { tipo: "pediu", conta: [...conta].map(([o, n]) => ({ o, n })) };
  }

  if (julgamento) {
    const passo: PassoDoTrace = { id: `j${id}`, kind: "julgamento", frase: { tipo: "avaliou", veredito: julgamento.verdict === null ? null : redact(julgamento.verdict) }, inicioMs: null, duracaoMs: null, erro: false };
    const entrada: Entrada = { passo, numero: id, at: null, recebeu: pedido ? [pedido] : [], respondeu: [] };
    todas.push(entrada);
    soltos.push(entrada);
  }

  const raiz = [...respostas, ...soltos].sort(ordem);
  return { pedido, entrega, contexto, raiz, todas };
}

/** A mensagem do evento, para abrir no passo; `null` sem evento. */
const uma = (e: Evento | undefined): IoMessage | null => (e ? ioParts([e])[0]! : null);

/** Item de contexto com o nome e o tamanho em caracteres do texto redigido. */
const itemDeContexto = (e: Evento): PassosDoTrace["contexto"][number] => ({ id: `e${e.id}`, nome: redact(e.name ?? "context"), caracteres: redact(e.body ?? "").length });

/** Diz se o evento tem corpo. */
const temTexto = (e: Evento) => e.body !== null;

/** Redige, tira `*`, `#` e crase e só então corta; sem texto, null. */
const resumoDe = (eventos: Evento[]) => curto(eventos.map((e) => redact(e.body ?? "")).join(" ").replace(/[*#`]/g, "")) || null;

/** O que o passo mostra fechado e o que ele tem para abrir. */
function fechado({ passo, recebeu, respondeu }: Entrada): Pick<PassoDoTrace, "resumo" | "tem"> {
  if (passo.kind === "ferramenta") return { resumo: resumoDe(respondeu), tem: { entrada: true, saida: respondeu.some(temTexto) } };
  if (passo.kind === "julgamento") return { resumo: null, tem: { entrada: recebeu.some(temTexto), saida: false } };
  const ditas = respondeu.filter((e) => e.type === "message" && e.name === "assistant");
  return {
    resumo: resumoDe(ditas),
    tem: {
      entrada: recebeu.some((e) => e.type !== "context" && temTexto(e)),
      saida: respondeu.some((e) => e.type === "tool_call" || (e.name === "thinking" ? !!e.body?.trim() : temTexto(e))),
    },
  };
}

/** A história do trace em passos, com o custo das chamadas em nano dólar; `undefined` se a execução não existe. */
export function passosDoTrace(db: Db, id: number): PassosDoTrace | undefined {
  const lido = le(db, id);
  if (!lido) return undefined;
  const { todas } = lido;
  const custos = new Map(callSpans(db, id).map((c) => [`m${c.id}`, c.nanoUsd]));
  for (const t of todas) Object.assign(t.passo, fechado(t), t.passo.kind === "modelo" ? { nanoUsd: custos.get(t.passo.id) ?? null } : {});
  return {
    recebeu: uma(lido.pedido),
    entregou: uma(lido.entrega),
    contexto: lido.contexto.map(itemDeContexto),
    passos: lido.raiz.map((r) => r.passo),
    total: todas.length,
    ferramentas: todas.filter((t) => t.passo.kind === "ferramenta").length,
    erros: todas.filter((t) => t.passo.erro).length,
  };
}

/** No arquivo o corte se chama `cortado`. */
const literais = (eventos: Evento[]) => ioParts(eventos).map(({ truncated, ...m }) => ({ ...m, cortado: truncated }));

/**
 * Todos os passos em lista plana (o filho logo depois da resposta, com `pai`), com o texto literal.
 * O pedido (`recebeu`) e a entrega (`entregou`) saem como na tela, mesmo sem passos.
 * As linhas são lidas já; o texto de cada passo só é montado quando o iterador chega nele.
 */
export function passosCompletos(db: Db, id: number) {
  const lido = le(db, id);
  if (!lido) return undefined;
  const porId = new Map(lido.todas.map((t) => [t.passo.id, t]));
  /** Percorre os passos e os filhos, um por vez, com o que cada um recebeu e respondeu. */
  function* passos() {
    for (const { passo } of lido!.raiz) {
      for (const [p, pai] of [[passo, null] as const, ...(passo.filhos ?? []).map((f) => [f, passo.id] as const)]) {
        const { filhos: _, resumo: _r, tem: _t, ...dados } = p;
        const { recebeu, respondeu } = porId.get(p.id)!;
        yield { ...dados, pai, recebeu: literais(recebeu), respondeu: literais(respondeu) };
      }
    }
  }
  const contexto = lido.contexto.map((e) => {
    const [m] = ioParts([{ ...e, body: e.body ?? "" }]);
    return { ...itemDeContexto(e), texto: m!.text, cortado: m!.truncated, fonte: m!.fonte };
  });
  return { recebeu: uma(lido.pedido), entregou: uma(lido.entrega), contexto, passos: passos() };
}
