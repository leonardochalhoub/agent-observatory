// Arestas e atributos que dependem de mais de um arquivo: refeitos a partir do banco depois de cada ciclo.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { OrcaState } from "./adapters/orca";
import { provasWorkerShow } from "./adapters/orca-worker-show";
import type { Config } from "./config";
import { TIPO_JUIZ, tipoDoPedido } from "../lib/papel";
import type { Db } from "./db";
import { repoOf } from "./label";
import { saidasDoCodex } from "./estado";
import { deriveAgentes } from "./papel";
import { redact } from "./redact";
import { type EventoDaFabrica, sessoesRecusadas } from "./recusadas";
import { startedDuring } from "./shell";

/** A primeira mensagem do usuário de cada execução; o contexto que o Codex injeta antes dela não é mensagem. `onde` filtra mais (AND …). */
const FIRST_USER = (onde = "") => `SELECT e.run_id, e.body, min(coalesce(e.ts, '')) FROM event e JOIN run r ON r.id = e.run_id
  WHERE e.type = 'message' AND e.name = 'user' AND NOT (r.source = 'codex' AND (e.body LIKE '<environment_context>%'
    OR e.body LIKE '<user_instructions>%' OR e.body LIKE '# AGENTS.md instructions%'))${onde}
  GROUP BY e.run_id`;
interface Primeira {
  run_id: number;
  body: string;
}
/** Resultados de ferramenta que podem anunciar um worker pronto, com o instante da chamada que os produziu. */
// CROSS JOIN fixa a ordem (resultado, depois chamada) e o `+` tira o índice da sessão da chamada, para o `ref` ligar o par.
// Sem isso o SQLite lê todas as chamadas e, para cada uma, a sessão inteira: quem tirar um dos dois volta à leitura lenta.
const READY_RESULTS = `SELECT tr.run_id, tc.ts AS called, tr.body FROM event tr
  CROSS JOIN event tc ON tc.ref = tr.ref AND +tc.run_id = tr.run_id AND tc.type = 'tool_call'
  WHERE tr.type = 'tool_result' AND tr.body LIKE '%dispatchId%' AND (tr.body LIKE '%ready%' OR tr.body LIKE '%state=ready%')`;
/** Comandos Bash de uma sessão, com o instante da chamada e o do resultado (nulo enquanto ela segue em curso). */
// O `+` no `run_id` do resultado tira o índice da sessão dele, para o `ref` ligar o par: sem ele a sessão inteira é varrida por comando.
const BASH_CALLS = `SELECT tc.ts AS called, tr.ts AS returned FROM event tc
  LEFT JOIN event tr ON tr.ref = tc.ref AND +tr.run_id = tc.run_id AND tr.type = 'tool_result'
  WHERE tc.run_id = ? AND tc.type = 'tool_call' AND tc.name = 'Bash'`;
/** Um comando Bash lido: só os instantes da chamada e do resultado, em ms (NaN sem instante). */
interface Comando {
  called: number;
  returned: number;
}
/** Um worker da Orca lido do preâmbulo: a execução, o id do despacho, o preâmbulo, o instante em que nasceu e o que o pedido declara. */
interface Despacho {
  child: Run;
  id: string;
  preamble: string;
  nasceu: number;
  pedido: PedidoDaOrca;
}
/** Quanto a chamada pode começar antes de o worker nascer. */
const WINDOW_MS = 60_000;
/** Comando que voltou até isto antes do nascimento ainda conta como em curso. */
const SLACK_MS = 2_000;
/** Até quando a chamada do `cvg loop` pode ligar um executor: 30 min depois de chamada (o `nohup … &` devolve em segundos). */
const LOOP_WINDOW_MS = 30 * 60_000;

const PREAMBLE = /^(You are working inside Orca|Please carry out this task from my Orca coordinator)/;
/** Linhas do preâmbulo: a conversa do próprio agente e a de quem o despachou (o `--from` do `worker-start`). */
const PROPRIA_CONVERSA = /^Your Orca session ID is: orca_session_id:([0-9A-Za-z-]+)/im;
const CONVERSA_DO_COORDENADOR = /^Your coordinator's Orca session ID is: orca_session_id:([0-9A-Za-z-]+)/im;

/** Papéis que uma linha `Papel:` do pedido pode nomear. */
const PAPEIS_DO_PEDIDO = ["supervisor", "worker", "sub-worker", "juiz"] as const;

/** O que o pedido da Orca declara sobre o próprio worker: a linha `Papel:` do começo da tarefa (nulos quando não há). */
export interface PedidoDaOrca {
  papel: (typeof PAPEIS_DO_PEDIDO)[number] | null;
  nome?: string | null;
  especialista: string | null;
}

/** Linha `Papel: <papel> <nome> | <especialista>`: a primeira não vazia depois de `=== TASK ===`. Citada no meio da tarefa não conta. */
function papelDoPedido(body: string): PedidoDaOrca {
  const at = body.indexOf("=== TASK ===");
  const linha = at < 0 ? undefined : body.slice(at + "=== TASK ===".length).split("\n").map((l) => l.trim()).find((l) => l !== "");
  // quem despacha escreve o papel em maiúsculas ou minúsculas, com ou sem nome: os dois já apareceram
  const m = linha?.match(/^Papel: (supervisor|worker|sub-worker|juiz)(?: (.+?))? \| ([^;]+?)\s*(?:;|$)/i);
  return { papel: PAPEIS_DO_PEDIDO.find((p) => p === m?.[1]?.toLowerCase()) ?? null, nome: m?.[2]?.trim() || null, especialista: m?.[3]?.trim() || null };
}

/**
 * Anúncio do despacho num resultado: a linha `dispatchId=<id> … state=ready`, ou um objeto JSON com `"dispatchId": "<id>"`
 * e `"state": "ready"` (compacto ou em várias linhas, em qualquer ordem, no mesmo objeto: nenhum objeto aninhado entre eles).
 */
function anuncia(body: string, id: string, linha: RegExp): boolean {
  const despacho = new RegExp('"dispatchId"\\s*:\\s*"' + id + '"');
  let texto = body;
  for (let camada = 0; camada < 4; camada++) {
    // linha do `worker-list` (com `outcome=` ou `liveness=`) lista quem já existe: não prova que este comando criou o worker
    const linhas = texto.split("\n").filter((l) => linha.test(l) && !/(?<![\w])(?:outcome|liveness)=/.test(l));
    if (linhas.length) return linhas.length === 1 && /(?<![\w])state=ready(?![\w-])/.test(linhas[0]!);

    const objetos = texto.match(/\{[^{}]*\}/g) ?? [];
    const comId = objetos.filter((objeto) => despacho.test(objeto));
    if (comId.length) {
      const prontos = objetos.filter((objeto) => /"state"\s*:\s*"ready"/.test(objeto));
      return comId.length === 1 && prontos.length === 1 && comId[0] === prontos[0];
    }

    // O transcript pode guardar o recibo do tool result como uma string JSON escapada.
    // Só desescapamos barras e aspas, e a camada seguinte ainda precisa provar um objeto local.
    const decodificado = texto.replace(/\\([\\"])/g, "$1");
    if (decodificado === texto) break;
    texto = decodificado;
  }
  return false;
}

/**
 * Conversa citada no pedido (`orca_session_id` do preâmbulo): se o Orca diz que é de um bot, a única sessão da pasta desse
 * bot com comando Bash em curso quando o worker nasceu. Em curso: começou até 60 s antes e ainda não voltou, ou voltou no
 * máximo 2 s antes do nascimento. Zero ou mais de uma sessão não liga. Só ids e horas são lidos.
 */
function sessaoDoBot(comandosDe: (id: number) => Comando[], sessoesDe: Map<string, Run[]>, orca: OrcaState, preamble: string, born: number): Run | undefined {
  const session = preamble.match(/orca_session_id:\s*([0-9A-Za-z-]+)/)?.[1];
  const bot = session ? orca.chats[session] : undefined;
  const pastas = new Set(orca.worktrees.filter((w) => w.bot === bot).map((w) => w.path));
  const emCurso = [...new Set([...pastas].flatMap((p) => sessoesDe.get(p) ?? []))].filter((s) =>
    comandosDe(s.id).some((c) => c.called <= born && c.called >= born - WINDOW_MS && (Number.isNaN(c.returned) || c.returned >= born - SLACK_MS)),
  );
  return emCurso.length === 1 ? emCurso[0] : undefined;
}

/**
 * Workers da Orca: a primeira mensagem que traz o preâmbulo com `--dispatch-id`, com a execução que nasceu (com hora) e o que o
 * pedido declara. Subagente e juiz ficam de fora. Olha só as execuções das mensagens que recebe.
 */
function despachados(primeiras: Primeira[], byId: Map<number, Run>): Despacho[] {
  return primeiras.flatMap((m): Despacho[] => {
    const body = String(m.body);
    // só o preâmbulo, no começo da mensagem: transcript colado num pedido ou id citado na tarefa não contam
    const preamble = body.split("=== TASK ===")[0]!.trimStart();
    const id = PREAMBLE.test(preamble) && preamble.includes("You are a dispatched worker") ? preamble.match(/--dispatch-id (ctx_[0-9a-f]+)/)?.[1] : undefined;
    const child = byId.get(Number(m.run_id));
    if (!id || !child?.started_at || child.kind === "subagent" || isJudge(child)) return [];
    return [{ child, id, preamble, nasceu: Date.parse(child.started_at), pedido: papelDoPedido(body) }];
  });
}

/**
 * Worker da Orca → quem o abriu, pelo que ficou registrado (nenhum comando é lido). Primeiro, o registro do próprio Orca nos
 * dois preâmbulos: o coordenador que o worker cita é a conversa de uma única sessão despachada. Sem isso (quem abriu não foi
 * despachado, como o chat de um bot), o `--dispatch-id` do preâmbulo
 * (primeira mensagem do worker) e um anúncio `state=ready` (linha ou JSON) no resultado de uma ferramenta chamada pouco
 * antes de ele nascer. Zero ou mais de uma sessão candidata: sem ligação, por nenhuma outra via de pasta. Sem anúncio
 * nenhum, vale a conversa citada no pedido (`sessaoDoBot`). Devolve cada worker da Orca com o que o pedido declara.
 */
function deriveDispatch(db: Db, byId: Map<number, Run>, edge: Link, orca: OrcaState | null, primeiras: Primeira[]): Map<number, PedidoDaOrca> {
  const pedidos = new Map<number, PedidoDaOrca>();
  const provas = new Map(provasWorkerShow(db).map((p) => [p.childRunId, p]));
  const results = (db.raw.prepare(READY_RESULTS).all() as any[]).filter((r) => !isJudge(byId.get(Number(r.run_id))!));
  // comandos de cada sessão, lidos uma vez por leitura: vários workers do mesmo bot não repetem a consulta
  const bash = db.raw.prepare(BASH_CALLS);
  const lidos = new Map<number, Comando[]>();
  /** Os comandos Bash da execução `id`, com chamada e resultado em ms; consulta uma vez e guarda para a leitura. Sem comando, lista vazia. */
  const comandosDe = (id: number): Comando[] => {
    const cache = lidos.get(id) ?? (bash.all(id) as { called: string | null; returned: string | null }[])
      .map((c): Comando => ({ called: Date.parse(c.called ?? ""), returned: Date.parse(c.returned ?? "") }));
    lidos.set(id, cache);
    return cache;
  };
  // sessões por pasta, sem subagente nem juiz: a pasta do bot diz quais são as dele
  const sessoesDe = new Map<string, Run[]>();
  for (const r of byId.values()) if (r.cwd && r.kind !== "subagent" && !isJudge(r)) sessoesDe.set(r.cwd, [...(sessoesDe.get(r.cwd) ?? []), r]);
  const despachos = despachados(primeiras, byId);
  const donasDaConversa = new Map<string, Run[]>();
  for (const { child, preamble } of despachos) {
    const conversa = preamble.match(PROPRIA_CONVERSA)?.[1];
    if (conversa) donasDaConversa.set(conversa, [...(donasDaConversa.get(conversa) ?? []), child]);
  }
  for (const { child, id, preamble, nasceu: born, pedido } of despachos) {
    // worker da Orca só liga pelo despacho: sem candidato único, nem a pasta-mãe adivinha um criador
    pedidos.set(child.id, pedido);
    // o Codex segue exigindo a prova oficial do `worker-show` (abaixo)
    const donas = child.source === "codex" ? [] : donasDaConversa.get(preamble.match(CONVERSA_DO_COORDENADOR)?.[1] ?? "") ?? [];
    if (donas.length === 1 && donas[0]!.id !== child.id) {
      edge(donas[0]!, child, "spawn", "dispatch", `${id}: o coordenador no preâmbulo do worker é a conversa desta sessão`);
      continue;
    }
    const official = provas.get(child.id);
    const own = new RegExp(`(?<![\\w])dispatchId=${id}(?![0-9a-f])`);
    const parents = new Set<number>();
    for (const r of results) {
      const before = born - Date.parse(r.called);
      if (r.run_id !== child.id && before > 0 && before <= WINDOW_MS && anuncia(String(r.body), id, own)) parents.add(Number(r.run_id));
    }
    if (parents.size === 1) {
      edge(byId.get([...parents][0]!)!, child, "spawn", "dispatch", `${id}: \`state=ready\` no resultado de uma ferramenta e preâmbulo do worker`);
    } else if (official && official.childDispatchId === id && official.parentRunId !== child.id && byId.has(official.parentRunId)) {
      edge(byId.get(official.parentRunId)!, child, "spawn", "worker-show", `${official.childDispatchId} criado por ${official.parentDispatchId}; prova oficial worker-show, run ${official.runId}`);
    } else if (parents.size === 0 && orca && child.source !== "codex") {
      const sessao = sessaoDoBot(comandosDe, sessoesDe, orca, preamble, born);
      if (sessao) edge(sessao, child, "spawn", "conversa", "conversa do bot citada no pedido: a única sessão da pasta dele com comando em curso quando o worker nasceu; chamada não provada", true);
    }
  }
  return pedidos;
}

/** `aberto_por` de uma sessão: quem a abriu (`id` da sessão de origem) e como (`via`). */
interface Aberto {
  id: string;
  via: unknown;
}
/** Diz se o item é um `aberto_por` utilizável: objeto com `id` em texto. */
const isAberto = (a: unknown): a is Aberto => typeof a === "object" && a !== null && typeof (a as { id?: unknown }).id === "string";
/** Lê o JSON de `aberto_por` e fica só com os itens válidos; texto que não é JSON ou não é lista dá lista vazia. */
function abertosPor(texto: string): Aberto[] {
  try {
    const lista: unknown = JSON.parse(texto);
    return Array.isArray(lista) ? lista.filter(isAberto) : [];
  } catch {
    return [];
  }
}

/**
 * Sessão que diz quem a abriu (`aberto_por` com `via: subprocess`): liga a sessão à origem quando nenhuma outra prova já a
 * ligou (lido na tabela `edge`), a origem está no banco e a ligação não fecha um ciclo. `compact`, `resume` e `teleport`
 * são a mesma conversa que continua e não ligam. Juiz e subagente ficam de fora.
 */
function deriveAbertas(db: Db, byId: Map<number, Run>, byExt: Map<string, Run>, edge: Link) {
  const temPai = db.raw.prepare("SELECT 1 FROM edge WHERE kind = 'spawn' AND to_id = ? LIMIT 1");
  const filhos = db.raw.prepare("SELECT to_id FROM edge WHERE kind = 'spawn' AND from_id = ?");
  // a aresta origem→sessão fecha um ciclo quando a sessão já chega à origem pelas arestas de criação
  /** Diz se a execução `de` chega à execução `ate` seguindo arestas de criação, em qualquer profundidade. */
  const chega = (de: number, ate: number): boolean => {
    const vistos = new Set<number>([de]);
    for (const id of vistos)
      for (const f of filhos.all(id) as { to_id: number }[]) {
        if (f.to_id === ate) return true;
        vistos.add(f.to_id);
      }
    return false;
  };
  /** Diz se a execução é juiz, pela pasta ou pedido (`isJudge`) ou pelo papel já gravado. */
  const juiz = (r: Run) => isJudge(r) || r.role === "judge";
  for (const { id: sessaoId, aberto_por } of db.raw.prepare("SELECT id, aberto_por FROM run WHERE aberto_por IS NOT NULL").all() as { id: number; aberto_por: string }[]) {
    const sessao = byId.get(sessaoId);
    if (!sessao || sessao.kind === "subagent" || juiz(sessao) || temPai.get(sessaoId)) continue;
    for (const { id, via } of abertosPor(aberto_por)) {
      const origem = byExt.get(id);
      if (via !== "subprocess" || !origem || origem.id === sessaoId || origem.kind === "subagent" || juiz(origem) || chega(sessaoId, origem.id)) continue;
      edge(origem, sessao, "spawn", "derived-from", "`derived-from` do transcript: sessão aberta por subprocesso desta origem");
      break;
    }
  }
}

/** Juiz não é worker nem participante: nenhuma ligação inferida ou por texto chega nele. */
const isJudge = (r: Run) => r.source === "codex" && (!!r.verifier || /\/cvg-judge-[^/]*\/*$/.test(r.cwd ?? ""));
/** O pedido do verificador do `cvg` marca o juiz em qualquer pasta. */
const isVerifierPrompt = (body: string) => body.startsWith("You are an adversarial verifier.") && body.includes("You are reviewing a change for task ");

// O `+` tira o índice da sessão da chamada, para o `ref` ligar o par (`event_ref`), como em BASH_CALLS.
/**
 * Resultados de ferramenta que podem provar quem chamou um juiz (marca `juiz`) ou quem rodou um executor do `cvg loop`
 * (marca `executor`), com o instante da chamada. Uma leitura só para os dois: a tabela de eventos é grande.
 */
const PROVAS = `SELECT tr.run_id, tc.ts AS called, tr.ts AS returned, tr.body,
    tr.body LIKE '%CHECK_VERIFY=%' OR tr.body LIKE '%TASK_LOOP=%' OR tr.body LIKE '%cvg-wt-%' AS juiz,
    tr.body LIKE '%cvg-wt-%' OR tr.body LIKE '%cvg/execution/T-%' OR tr.body LIKE '%TASK_LOOP=%' OR tr.body LIKE '%FUNDO=%' OR tr.body LIKE '%worktree removed%' AS executor
  FROM event tr LEFT JOIN event tc ON tc.ref = tr.ref AND +tc.run_id = tr.run_id AND tc.type = 'tool_call'
  WHERE tr.type = 'tool_result' AND (tr.body LIKE '%cvg-wt-%' OR tr.body LIKE '%TASK_LOOP=%' OR tr.body LIKE '%CHECK_VERIFY=%'
    OR tr.body LIKE '%cvg/execution/T-%' OR tr.body LIKE '%FUNDO=%' OR tr.body LIKE '%worktree removed%')`;
/** Chamadas Bash que citam `cvg loop`, com o instante da chamada e o do resultado (nulo enquanto ela segue em curso). */
const LOOP_CALLS = `SELECT tc.run_id, tc.ts AS called, tr.ts AS returned, tc.body FROM event tc
  LEFT JOIN event tr ON tr.ref = tc.ref AND +tr.run_id = tc.run_id AND tr.type = 'tool_result'
  WHERE tc.type = 'tool_call' AND tc.name = 'Bash' AND tc.body LIKE '%cvg loop%'`;
/** Resultados de `exec` do Codex que citam isolamento de worktree, só com a chamada pareada pelo `call_id`. */
const ISOLAMENTO_EXEC = `SELECT tr.run_id, tr.ts AS returned, tr.body FROM event tr
  JOIN event tc ON tc.ref = tr.ref AND +tc.run_id = tr.run_id AND tc.type = 'tool_call' AND tc.name = 'exec'
  WHERE tr.type = 'tool_result' AND tr.body LIKE '%isolation: worktree %'`;
/** Até quando, depois do início do executor Codex, o primeiro resultado de isolamento pode chegar. */
const ISOLAMENTO_JANELA_MS = 10_000;

const PARECER = "reasoning    ";
/** Começo de um bloco de parecer que serve de chave; o menor bloco possível tem 34 letras. */
const COMECO = 30;

/**
 * Juiz (`isJudge`) sai da lista. Quem o chamou é quem tem, num resultado de
 * ferramenta, o parecer que ele registrou (`reasoning    <texto>` seguido de `CHECK_VERIFY=`); nenhum comando é lido.
 * Provada: uma só sessão cuja chamada cobre o juiz inteiro. Inferida: ninguém cobre e uma só sessão o mostra depois
 * (execução em segundo plano). Sem chamador único por aí, juiz do `cvg loop` tenta `proveByLoop`.
 */
function deriveJudges(db: Db, byId: Map<number, Run>, edge: Link, results: Result[], primeiras: Primeira[]) {
  const mark = db.raw.prepare("UPDATE run SET role = 'judge' WHERE id = ?");
  const answer = db.raw.prepare("SELECT body FROM event WHERE run_id = ? AND type = 'message' AND name = 'assistant' ORDER BY ts DESC, id DESC LIMIT 1");
  const forget = db.raw.prepare("DELETE FROM judgment WHERE run_id = ?");
  const judgment = db.raw.prepare("INSERT OR REPLACE INTO judgment (run_id, verdict, judge_type) VALUES (?, ?, ?)");
  // primeira mensagem de cada execução: o pedido que diz o tipo do juiz
  const pedidos = new Map(primeiras.map((m) => [Number(m.run_id), String(m.body)]));
  const judges: { run: Run; why: string | null; block: string; verdict: string }[] = [];
  const said = new Map<string, number>();
  for (const run of byId.values()) {
    if (!isJudge(run)) continue;
    mark.run(run.id);
    forget.run(run.id); // a transcrição cresce: vale só a última resposta
    let v: { verdict?: unknown; reasoning?: unknown };
    try {
      v = JSON.parse(String((answer.get(run.id) as any)?.body)) ?? {};
    } catch {
      continue; // resposta ausente ou fora do formato: sem veredito e sem ligação
    }
    if (v.verdict !== "UPHELD" && v.verdict !== "REFUTED") continue;
    // sem motivo o parecer está fora do formato (não vira julgamento), mas as provas do loop seguem valendo
    const why = typeof v.reasoning === "string" && v.reasoning.trim() ? v.reasoning : null;
    if (why) judgment.run(run.id, v.verdict, TIPO_JUIZ[tipoDoPedido(pedidos.get(run.id) ?? "")]);
    judges.push({ run, why, block: `${PARECER}${why}\nCHECK_VERIFY=${v.verdict}`, verdict: v.verdict });
    if (why) said.set(why, (said.get(why) ?? 0) + 1); // parecer repetido vale mesmo com veredito oposto
  }
  // o parecer só está em resultado com `CHECK_VERIFY=`: a busca dele olha só esses
  const pareceres = results.filter((r) => String(r.body).includes("CHECK_VERIFY="));
  // o bloco de um parecer só pode estar onde algum `PARECER` começa igual a ele: cada juiz olha só esses resultados
  const porComeco = new Map<string, Result[]>();
  for (const r of pareceres) {
    const body = String(r.body);
    for (let i = body.indexOf(PARECER); i >= 0; i = body.indexOf(PARECER, i + 1)) {
      const comeco = body.slice(i, i + COMECO);
      const lista = porComeco.get(comeco);
      if (!lista) porComeco.set(comeco, [r]);
      else if (lista.at(-1) !== r) lista.push(r);
    }
  }
  const indice = indiceDe(results);
  for (const { run, why, block, verdict } of judges) {
    const { started_at: from, ended_at: to } = run;
    if (!from || !to) continue;
    // quem mostra o parecer antes de o juiz terminar não o chamou
    const seen = why && said.get(why) === 1 ? (porComeco.get(block.slice(0, COMECO)) ?? []).filter((r) => r.returned >= to && String(r.body).includes(block)) : [];
    const covering = new Set(seen.filter((r) => r.called && r.called <= from).map((r) => Number(r.run_id)));
    const callers = covering.size ? covering : new Set(seen.map((r) => Number(r.run_id)));
    if (callers.size === 1) {
      edge(byId.get([...callers][0]!)!, run, "spawn", "juiz", covering.size
        ? "parecer do juiz no resultado da ferramenta que estava em execução enquanto ele rodava"
        : "parecer do juiz lido depois num resultado de ferramenta; chamada não provada", !covering.size);
      continue;
    }
    const proof = proveByLoop(run, verdict, indice, byId);
    if (proof && (!callers.size || callers.has(proof.from))) edge(byId.get(proof.from)!, run, "spawn", "juiz", proof.evidence, proof.inferred);
    else if (!seen.length && why && said.get(why) === 1) {
      // parecer que a saída da ferramenta cortou: só o começo dele aparece, e a sessão que o mostrou cobriu o juiz
      const cortada = proveByCorte(run, why, verdict, pareceres);
      if (cortada) edge(byId.get(cortada)!, run, "spawn", "juiz", "começo do parecer cortado no resultado da ferramenta que cobriu a execução do juiz; chamada não provada", true);
    }
  }
}

/** Parecer cortado: uma linha `reasoning    <começo do parecer, 80 letras ou mais>` seguida de `CHECK_VERIFY=<veredito>`, num resultado que cobriu o juiz. Uma sessão só; nenhum comando é lido. */
function proveByCorte(run: Run, why: string, verdict: string, results: Result[]): number | undefined {
  const { started_at: from, ended_at: to } = run;
  if (!from || !to) return;
  const found = new Set<number>();
  for (const r of results) {
    if (!r.called || r.called > from || r.returned < to) continue;
    const linhas = String(r.body).split(/\r?\n/);
    const achou = linhas.some((l, i) => {
      const texto = l.match(/^reasoning {4}(.*)$/)?.[1] ?? "";
      return texto.length >= 80 && why.startsWith(texto) && linhas[i + 1] === `CHECK_VERIFY=${verdict}`;
    });
    if (achou) found.add(Number(r.run_id));
  }
  return found.size === 1 ? [...found][0] : undefined;
}

/** Começo e fim de um nome de pasta, id ou veredito: nada colado. */
// `-` pode vir antes: linha removida de um diff
const START = String.raw`(?<![\p{L}\p{N}_])`;
const END = String.raw`(?![\p{L}\p{N}_-])`;
/** Escapa o texto para entrar literal numa expressão regular. */
const literal = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** Linha em que o `cvg loop` fala da pasta: `isolation: worktree`, `KEPT for inspection` ou o `git worktree remove` do fim. */
const loopLineOf = (path: string) => new RegExp(String.raw`^(?:isolation: worktree |worktree KEPT for inspection: |  git -C .+ worktree remove --force )${literal(path)}(?=[ \t\r]|$)`, "mu");

/**
 * Nomes que um texto cita: `cvg-wt-` e `T-AAAAMMDD-` seguidos do trecho de letra, número, `_` ou `-`. Ocorrências que se
 * sobrepõem contam todas (a pasta `cvg-wt-T-…` cita também a folha `T-…`).
 */
const CITA = /(?=(cvg-wt-[\p{L}\p{N}_-]*|T-\d{8}-[\p{L}\p{N}_-]*))/gu;
/** O conjunto de nomes `cvg-wt-*` e `T-AAAAMMDD-*` que o texto cita; sem nenhum, conjunto vazio. */
const nomesCitados = (texto: string): Set<string> => new Set([...texto.matchAll(CITA)].map((m) => m[1]!));
/** Chave do índice para uma pasta `cvg-wt-*`: o trecho do começo (ponto e o que vier depois ficam de fora). */
const chaveDaPasta = (dir: string) => dir.match(/^cvg-wt-[\p{L}\p{N}_-]*/u)?.[0];
/** Chave do índice para uma folha `T-AAAAMMDD-*`; sem esse formato, nulo, e a busca segue em todos. */
const chaveDaFolha = (folha: string) => folha.match(/^T-\d{8}-[\p{L}\p{N}_-]*/u)?.[0];

/** Resultados de uma volta: todos, e os que citam cada nome. Montado uma vez por volta; nada disso passa de uma volta para outra. */
interface Indice {
  todos: Result[];
  porNome: Map<string, Result[]>;
}
/** Indexa os resultados de ferramenta pelos nomes que cada um cita, para cada prova ler só os seus. */
function indiceDe(todos: Result[]): Indice {
  const porNome = new Map<string, Result[]>();
  for (const r of todos)
    for (const nome of nomesCitados(String(r.body))) {
      const lista = porNome.get(nome);
      if (lista) lista.push(r);
      else porNome.set(nome, [r]);
    }
  return { todos, porNome };
}
/** Só os resultados que citam o nome; sem nome (folha fora do formato), todos. */
const citando = ({ todos, porNome }: Indice, nome: string | undefined): Result[] => (nome === undefined ? todos : (porNome.get(nome) ?? []));

/**
 * Juiz do `cvg loop` roda na pasta `cvg-wt-*` do executor. Provas em ordem, só com resultados de sessões de fora dessa
 * pasta; a primeira que achar alguma sessão decide: uma liga, duas ou mais não ligam. Nenhum comando é lido.
 */
function proveByLoop(judge: Run, verdict: string, indice: Indice, byId: Map<number, Run>): { from: number; evidence: string; inferred: boolean } | undefined {
  // a última `cvg-wt-*` do caminho: worktree aninhada é a do juiz
  const [, path, dir] = judge.cwd?.match(/^(.*\/(cvg-wt-[^/]+))/) ?? [];
  const { started_at: from, ended_at: to } = judge;
  if (!path || !dir || !from || !to) return;
  const name = literal(dir);
  /** Fica com os resultados de sessões cuja pasta está fora da pasta do juiz. */
  const outside = (rs: Result[]) => rs.filter((r) => !`${byId.get(Number(r.run_id))!.cwd ?? ""}/`.startsWith(`${path}/`));
  /** Diz se a chamada começou até o início do juiz e o resultado voltou depois do fim dele; sem hora da chamada, não. */
  const covers = (r: Result) => !!r.called && r.called <= from && r.returned > to;
  const names = new RegExp(START + name + END, "u");
  const loopLine = loopLineOf(path);
  const task = dir.match(/T-\d{8}-[\p{L}\p{N}_-]+/u)?.[0];
  const taskName = task ? new RegExp(START + literal(task) + END, "u") : undefined;
  const mark = new RegExp(`${START}(?:CHECK_VERIFY=${verdict}${END}|TASK_LOOP=)`, "u");
  // cada prova só lê os resultados que citam o nome que ela procura (a pasta, ou a folha do juiz)
  const daPasta = citando(indice, chaveDaPasta(dir));
  const proofs: { candidatos: Result[]; match: (r: Result) => boolean; evidence: string; inferred: boolean }[] = [
    { candidatos: daPasta, match: /** Aceita o resultado que cobriu o juiz inteiro e cita a pasta dele. */ (r) => covers(r) && names.test(r.body), evidence: "pasta do worktree do juiz no resultado da ferramenta que cobriu a execução dele", inferred: false },
    { candidatos: daPasta, match: /** Aceita o resultado posterior ao início do juiz com a linha do `cvg loop` sobre a pasta. */ (r) => r.returned > from && loopLine.test(r.body), evidence: "linha do `cvg loop` sobre a pasta do juiz num resultado de ferramenta; chamada não provada", inferred: true },
    { candidatos: task ? citando(indice, chaveDaFolha(task)) : [], match: /** Aceita o resultado que cobriu o juiz e traz o id da folha com o desfecho do loop. */ (r) => covers(r) && !!taskName?.test(r.body) && mark.test(r.body), evidence: "id da folha e desfecho do loop no resultado da ferramenta que cobriu o juiz; chamada não provada", inferred: true },
  ];
  for (const { candidatos, match, evidence, inferred } of proofs) {
    // o teste da prova vem antes do filtro de pasta: é o que restringe, e os dois filtros são puros
    const found = new Set(outside(candidatos.filter(match)).map((r) => Number(r.run_id)));
    if (found.size) return found.size === 1 ? { from: [...found][0]!, evidence, inferred } : undefined;
  }
}

/** Candidato a executor do `cvg loop`: Claude ou Codex na `cvg-wt-*`, nem subagente. */
const isLoopExecutor = (r: Run) => (r.source === "claude-code" || r.source === "codex") && r.kind !== "subagent" && /\/cvg-wt-[^/]+/.test(r.cwd ?? "");

/**
 * Liga o executor do loop ao supervisor: aresta `loop`, e o `project` do executor passa a ser o repositório do
 * supervisor (`repoOf` mostra isso no lugar de "cópia temporária"). Quem não liga segue com o projeto da pasta.
 */
function ligaExecutor(db: Db, edge: Link, sup: Run, exec: Run, evidence: string, inferred: boolean) {
  edge(sup, exec, "spawn", "loop", evidence, inferred);
  db.raw.prepare("UPDATE run SET project = ? WHERE id = ?").run(repoOf(sup.cwd, sup.project), exec.id);
}

/**
 * Registro da folha (evento `registro`, do `supervisor_sessao` e `executores` do runs.jsonl): o supervisor Claude liga
 * a cada executor, achado pela sessão ou, sem ela, pela única sessão de loop com a pasta. Supervisor sem sessão no
 * banco e corpo que não é JSON são ignorados. Dois supervisores para o mesmo executor: nenhum liga.
 * Devolve os executores que o registro decidiu, ligados ou não: as outras provas não passam por eles.
 * Executor que o registro de nascimento já decidiu não passa por aqui.
 */
function deriveRegistro(db: Db, byId: Map<number, Run>, byExt: Map<string, Run>, edge: Link, nascidos: Set<number>): Set<number> {
  /** A execução Claude de id externo `ext`, sem subagente; `undefined` se o valor não é texto ou não há essa sessão. */
  const claude = (ext: unknown): Run | undefined => {
    const r = typeof ext === "string" ? byExt.get(ext) : undefined;
    return r && r.source === "claude-code" && r.kind !== "subagent" ? r : undefined;
  };
  const supervisors = new Map<number, Set<number>>();
  const porPasta = new Map<string, Run[]>();
  for (const r of byId.values()) {
    if (!r.cwd || !isLoopExecutor(r)) continue;
    const lista = porPasta.get(r.cwd);
    if (lista) lista.push(r);
    else porPasta.set(r.cwd, [r]);
  }
  for (const e of db.raw.prepare("SELECT body FROM event WHERE type = 'registro'").all() as any[]) {
    let registro: any;
    try {
      registro = JSON.parse(String(e.body));
    } catch {
      continue; // corpo que não é JSON não liga nada
    }
    const sup = claude(registro?.supervisor_sessao?.claude);
    if (!sup || !Array.isArray(registro.executores)) continue;
    for (const ex of registro.executores) {
      const pasta = typeof ex?.pasta === "string" ? (porPasta.get(ex.pasta) ?? []) : [];
      const exec = claude(ex?.sessao) ?? (pasta.length === 1 ? pasta[0] : undefined);
      if (!exec || !isLoopExecutor(exec) || nascidos.has(exec.id)) continue;
      const set = supervisors.get(exec.id) ?? new Set<number>();
      supervisors.set(exec.id, set.add(sup.id));
    }
  }
  for (const [execId, sups] of supervisors)
    if (sups.size === 1) ligaExecutor(db, edge, byId.get([...sups][0]!)!, byId.get(execId)!, "registro da folha: supervisor_sessao e executores do runs.jsonl", false);
  return new Set(supervisors.keys());
}

/** Linha do registro global de nascimento que o `cvg` grava ao lançar cada executor. */
export interface Nascimento {
  /** "" na linha de supervisor que não traz pasta */
  pasta: string;
  papel: string;
  /** "" na linha de supervisor que não traz pai */
  pai: string;
  /** sessão Claude do supervisor (só a linha de papel `supervisor`) */
  sessao: string | null;
  /** Motor de quem nasceu, quando declarado pelo registro. */
  motor?: string | null;
  /** Nome declarado no nascimento. */
  nome?: string | null;
  /** Sessão Orca associada ao supervisor, quando registrada. */
  orca?: string | null;
  esforco: string | null;
  especialista: string | null;
}

/** Registro de nascimento (JSON Lines): linha quebrada ou sem `pasta`, `papel` e `pai` é ignorada; arquivo ausente vale vazio. */
export function lerNascimentos(path: string | null): Nascimento[] {
  if (!path) return [];
  let texto: string;
  try {
    texto = readFileSync(path, "utf8");
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw e;
  }
  return texto.split("\n").flatMap((linha): Nascimento[] => {
    try {
      const o = JSON.parse(linha);
      if (typeof o?.papel !== "string") return [];
      const supervisor = o.papel === "supervisor";
      // `pasta` e `pai` só são opcionais na linha de supervisor
      if (!supervisor && (typeof o.pasta !== "string" || typeof o.pai !== "string")) return [];
      return [{ pasta: typeof o.pasta === "string" ? o.pasta : "", papel: o.papel, pai: typeof o.pai === "string" ? o.pai : "", sessao: typeof o.sessao === "string" ? o.sessao : null, motor: typeof o.motor === "string" ? o.motor : null, nome: typeof o.nome === "string" ? o.nome : null, orca: typeof o.orca === "string" ? o.orca : null, esforco: typeof o.esforco === "string" ? o.esforco : null, especialista: typeof o.especialista === "string" ? o.especialista : null }];
    } catch {
      return [];
    }
  });
}

/** `executores` de uma linha do factory/runs.jsonl: a pasta, a sessão (id da execução, ou null) e o especialista que ela declara. */
interface ExecutorDeclarado {
  pasta: string;
  sessao: string | null;
  especialista: string;
}

/** Lê o `executores` de cada `factory/runs.jsonl` dos repositórios: linha quebrada ou sem executor com especialista não vale; arquivo ausente vale vazio. */
function lerExecutores(repos: string[]): ExecutorDeclarado[] {
  return repos.flatMap((repo) => {
    let texto: string;
    try {
      texto = readFileSync(join(repo, "factory", "runs.jsonl"), "utf8");
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code === "ENOENT") return [];
      throw e;
    }
    return texto.split("\n").flatMap((linha): ExecutorDeclarado[] => {
      try {
        const executores = JSON.parse(linha)?.executores;
        if (!Array.isArray(executores)) return [];
        return executores.flatMap((ex): ExecutorDeclarado[] =>
          typeof ex?.pasta === "string" && typeof ex.especialista === "string" && ex.especialista.trim() !== ""
            ? [{ pasta: ex.pasta, sessao: typeof ex.sessao === "string" ? ex.sessao : null, especialista: ex.especialista }]
            : []);
      } catch {
        return [];
      }
    });
  });
}

/** Linhas de nascimento aplicáveis a uma sessão Codex: id explícito vence; pasta só vale se há sessão única nela. */
function linhasCodexAplicaveis(byId: Map<number, Run>, linhas: Nascimento[]): Map<number, Nascimento[]> {
  /** A pasta `cvg-wt-*` do caminho da execução (a última, se aninhada); `undefined` fora dela. */
  const pastaDe = (run: Run) => run.cwd?.match(/^(.*\/cvg-wt-[^/]+)/)?.[1];
  const porPasta = new Map<string, Run[]>();
  const porSessao = new Map<string, Nascimento[]>();
  const linhasPorPasta = new Map<string, Nascimento[]>();
  for (const run of byId.values()) {
    const pasta = pastaDe(run);
    if (run.source === "codex" && run.kind !== "subagent" && pasta)
      porPasta.set(pasta, [...(porPasta.get(pasta) ?? []), run]);
  }
  for (const linha of linhas) {
    if (linha.papel !== "executor") continue;
    if (linha.sessao) porSessao.set(linha.sessao, [...(porSessao.get(linha.sessao) ?? []), linha]);
    else linhasPorPasta.set(linha.pasta, [...(linhasPorPasta.get(linha.pasta) ?? []), linha]);
  }
  const aplicaveis = new Map<number, Nascimento[]>();
  for (const run of byId.values()) {
    if (run.source !== "codex" || run.kind === "subagent") continue;
    const exatas = porSessao.get(run.external_id);
    if (exatas?.length) {
      aplicaveis.set(run.id, exatas);
      continue;
    }
    const pasta = pastaDe(run);
    if (pasta && porPasta.get(pasta)?.length === 1) {
      const encontradas = linhasPorPasta.get(pasta);
      if (encontradas?.length) aplicaveis.set(run.id, encontradas);
    }
  }
  return aplicaveis;
}

/**
 * Especialista que o registro declara para cada execução (fonte 5), só para executor `cvg-wt-*`: Claude mantém a linha de
 * nascimento pela pasta; Codex usa só as linhas aplicáveis à sessão (id explícito ou pasta com uma sessão única). O
 * `executores` do runs.jsonl continua ligado pela sessão ou, sem ela, pela pasta única. Valores conflitantes não escolhem.
 */
function especialistasRegistrados(byId: Map<number, Run>, nascimentos: Nascimento[], executores: ExecutorDeclarado[]): Map<number, string> {
  const execucoes = [...byId.values()].filter(isLoopExecutor);
  /** A pasta `cvg-wt-*` do caminho (a última, se aninhada); `undefined` sem caminho ou fora dela. */
  const pastaDe = (cwd: string | null | undefined) => cwd?.match(/^(.*\/cvg-wt-[^/]+)/)?.[1];
  const valores = new Map<number, Set<string>>();
  /** Junta o especialista aos já declarados para a execução. */
  const declara = (run: Run, especialista: string) => valores.set(run.id, (valores.get(run.id) ?? new Set<string>()).add(especialista));
  const nascidos = new Map<string, Set<string>>();
  for (const l of nascimentos) {
    if (l.papel !== "executor" || l.especialista === null || l.especialista.trim() === "") continue;
    nascidos.set(l.pasta, (nascidos.get(l.pasta) ?? new Set<string>()).add(l.especialista));
  }
  const codexLinhas = linhasCodexAplicaveis(byId, nascimentos);
  for (const run of execucoes) {
    const pasta = pastaDe(run.cwd);
    if (pasta && run.source === "claude-code") for (const v of nascidos.get(pasta) ?? []) declara(run, v);
    if (run.source === "codex") {
      const linhas = codexLinhas.get(run.id) ?? [];
      if (new Set(linhas.map((l) => l.pai)).size === 1)
        for (const l of linhas) if (l.especialista?.trim()) declara(run, l.especialista);
    }
  }
  for (const ex of executores) {
    const alvos = ex.sessao !== null
      ? execucoes.filter((r) => r.external_id === ex.sessao)
      : execucoes.filter((r) => pastaDe(r.cwd) === ex.pasta);
    if (alvos.length === 1) declara(alvos[0]!, ex.especialista);
  }
  return new Map([...valores].filter(([, vs]) => vs.size === 1).map(([id, vs]): [number, string] => [id, [...vs][0]!]));
}

/**
 * Supervisor que o registro de nascimento declara: a sessão principal da linha (pasta em `/tmp/` é teste da Fábrica e não
 * vale) e o especialista dela, quando não é vazio. Usado pelo `derive` e pela declaração na hora; a última linha vale.
 */
export function supervisoresDoRegistro(byExt: Map<string, { id: number; source: string; kind: string }>, linhas: Nascimento[]): { supervisores: Set<number>; especialistas: Map<number, string>; nomes: Map<number, string> } {
  const supervisores = new Set<number>();
  const especialistas = new Map<number, string>();
  const nomes = new Map<number, string>();
  for (const l of linhas) {
    if (l.papel !== "supervisor" || !l.sessao || l.pasta.startsWith("/tmp/")) continue;
    const sup = byExt.get(l.sessao);
    const motorCodex = l.motor === "codex";
    if (!sup || sup.kind !== "main" || (motorCodex ? sup.source !== "codex" : sup.source !== "claude-code")) continue;
    supervisores.add(sup.id);
    if (l.especialista?.trim()) especialistas.set(sup.id, l.especialista);
    if (l.nome?.trim()) nomes.set(sup.id, l.nome);
  }
  return { supervisores, especialistas, nomes };
}

/** Pai que o `cvg` grava quando não sabe quem lançou o executor. */
const PAI_DESCONHECIDO = "pai desconhecido";

/**
 * Registro de nascimento, primeira prova de ligação: o executor `cvg-wt-*` cuja pasta é a de uma linha de papel `executor`
 * liga ao supervisor Claude que é o `pai` dessa linha, com aresta não inferida. Pais diferentes para a mesma pasta, pai
 * desconhecido ou sessão inexistente não ligam, e o motivo vai para `soltos`. Esforço único da pasta preenche as chamadas
 * do executor que o transcript não trouxe. Devolve os executores que o registro decidiu, ligados ou não, e os motivos
 * dos que ficaram soltos. Nenhum texto do registro vai para a evidência.
 */
function deriveNascimentos(db: Db, byId: Map<number, Run>, byExt: Map<string, Run>, edge: Link, linhas: Nascimento[], dispatchClaimed: ReadonlySet<number> = new Set()) {
  const pais = new Map<string, Set<string>>();
  const esforcos = new Map<string, Set<string>>();
  for (const l of linhas) {
    if (l.papel !== "executor") continue;
    pais.set(l.pasta, (pais.get(l.pasta) ?? new Set<string>()).add(l.pai));
    if (l.esforco) esforcos.set(l.pasta, (esforcos.get(l.pasta) ?? new Set<string>()).add(l.esforco));
  }
  const fillEffort = db.raw.prepare("UPDATE usage SET effort = ? WHERE run_id = ? AND effort IS NULL");
  const claimed = new Set<number>();
  const motivos = new Map<number, string>();
  const { supervisores } = supervisoresDoRegistro(byExt, linhas);
  const codexPais = new Set([...supervisores].map((id) => byId.get(id)?.external_id).filter((id): id is string => typeof id === "string"));
  const codexLinhas = linhasCodexAplicaveis(byId, linhas);
  /** A única execução supervisora que o `pai` do nascimento nomeia, por id de sessão ou, no Codex, pelo id do Orca; nenhuma ou várias dão `undefined`. */
  const paiRegistrado = (pai: string): Run | undefined => {
    const candidatos = new Map<number, Run>();
    const direto = byExt.get(pai);
    if (direto && (direto.source === "claude-code" || (direto.source === "codex" && direto.kind === "main" && codexPais.has(direto.external_id))))
      candidatos.set(direto.id, direto);
    for (const linha of linhas) {
      if (linha.papel !== "supervisor" || linha.motor !== "codex" || linha.orca !== pai || !linha.sessao) continue;
      const supervisor = byExt.get(linha.sessao);
      if (supervisor?.source === "codex" && supervisor.kind === "main" && codexPais.has(supervisor.external_id)) candidatos.set(supervisor.id, supervisor);
    }
    return candidatos.size === 1 ? [...candidatos.values()][0] : undefined;
  };
  for (const run of byId.values()) {
    const pasta = run.cwd?.match(/^(.*\/cvg-wt-[^/]+)/)?.[1];
    let ps = pasta && isLoopExecutor(run) ? pais.get(pasta) : undefined;
    if (!pasta || !ps || dispatchClaimed.has(run.id)) continue;
    if (run.source === "codex") {
      const linhasAplicaveis = codexLinhas.get(run.id) ?? [];
      const paisAplicaveis = new Set(linhasAplicaveis.map((l) => l.pai));
      if (!linhasAplicaveis.length || paisAplicaveis.size !== 1) continue;
      ps = paisAplicaveis;
    }
    claimed.add(run.id);
    const es = esforcos.get(pasta);
    if (es?.size === 1) fillEffort.run([...es][0]!, run.id);
    if (ps.size > 1) {
      motivos.set(run.id, "dois candidatos");
      continue;
    }
    const sup = paiRegistrado([...ps][0]!);
    if (!sup || sup.kind === "subagent") {
      motivos.set(run.id, PAI_DESCONHECIDO);
      continue;
    }
    edge(sup, run, "spawn", "nascimento", "registro de nascimento: a linha de papel executor desta pasta nomeia este supervisor");
  }
  return { claimed, motivos };
}

/** Executor `cvg-wt-*` sem aresta de criação: o motivo do registro de nascimento, ou o de quem nasceu sem linha. */
function soltosDe(byId: Map<number, Run>, ligados: Set<number>, motivos: Map<number, string>): Record<number, string> {
  const soltos: Record<number, string> = {};
  for (const run of byId.values()) {
    if (!isLoopExecutor(run) || ligados.has(run.id)) continue;
    soltos[run.id] = motivos.get(run.id) ?? "lançado por script, antes do registro de nascimento";
  }
  return soltos;
}

/** Folha → repositório dela, pela linha do runs.jsonl (só essa linha traz `ended_at`). Folha em dois repositórios não tem um só. */
function folhasDaFabrica(byId: Map<number, Run>): Map<string, Run> {
  const repos = new Map<string, Map<string, Run>>();
  for (const r of byId.values()) {
    if (r.source !== "fabrica" || r.role !== "supervisor" || !r.ended_at || !r.task_id || !r.cwd) continue;
    repos.set(r.task_id, (repos.get(r.task_id) ?? new Map<string, Run>()).set(r.cwd, r));
  }
  return new Map([...repos].filter(([, m]) => m.size === 1).map(([folha, m]): [string, Run] => [folha, [...m.values()][0]!]));
}

/**
 * Sessões Claude que podem supervisionar a folha de uma linha da Fábrica: no repositório dela ou no workspace do Orca com
 * o nome do projeto. Filtradas uma vez por repositório e projeto, não uma vez por executor.
 */
function supervisoresPorRepositorio(byId: Map<number, Run>): (linha: Run) => Run[] {
  const sessoes = [...byId.values()].filter((s) => s.source === "claude-code" && s.kind !== "subagent" && !!s.cwd && !/\/cvg-(wt|judge)-/.test(s.cwd));
  const lidos = new Map<string, Run[]>();
  return (linha) => {
    const chave = `${linha.cwd}\n${linha.project}`;
    let achadas = lidos.get(chave);
    if (!achadas) {
      const repo = linha.cwd!;
      const workspace = new RegExp(`/orca/workspaces/${literal(linha.project)}/`);
      achadas = sessoes.filter((s) => s.cwd === repo || s.cwd!.startsWith(repo + "/") || workspace.test(s.cwd!));
      lidos.set(chave, achadas);
    }
    return achadas;
  };
}

/**
 * Prova da folha: o task_id do executor, sem o número e sem `-cN`/`-d`, é de uma linha da Fábrica. Liga ao único
 * supervisor Claude, fora de `cvg-wt-*`, na pasta desse repositório (ou no workspace do Orca com o nome dele) cuja
 * janela cobre a do executor. Dois candidatos ou nenhum não ligam. Inferida: nenhuma chamada é provada.
 */
function proveByFolha(run: Run, folhas: Map<string, Run>, supervisoresDe: (linha: Run) => Run[]): { from: number; evidence: string; inferred: boolean } | undefined {
  const { started_at: from, ended_at: to } = run;
  const folha = run.task_id?.replace(/-\d+$/, "").replace(/-(c\d+|d)$/, "");
  const linha = folha ? folhas.get(folha) : undefined;
  if (!folha || !linha?.cwd || !from || !to) return;
  const found = supervisoresDe(linha).filter((s) => s.id !== run.id && !!s.started_at && !!s.ended_at && s.started_at <= from && to <= s.ended_at);
  if (found.length !== 1) return;
  return { from: found[0]!.id, evidence: `folha ${folha} do runs.jsonl: único supervisor Claude no repositório cuja janela cobre o executor; criação não provada`, inferred: true };
}

/** Chamada do `cvg loop` lida uma vez por volta: instantes em ms (NaN sem instante, que não liga) e o comando. */
interface Chamada {
  run_id: number;
  called: number;
  returned: number;
  command: string | undefined;
}
/** Converte as linhas do banco em chamadas do `cvg loop`, com instantes em ms; o fim vale no mínimo 30 min após a chamada e, sem resultado, fica em aberto. */
function chamadasDe(calls: LoopCall[]): Chamada[] {
  return calls.map((c) => {
    // NaN (sem instante) não passa nas comparações: a chamada sem `ts` não liga
    const called = c.called ? Date.parse(c.called) : NaN;
    const returned = c.returned ? Math.max(Date.parse(c.returned), called + LOOP_WINDOW_MS) : Infinity;
    return { run_id: c.run_id, called, returned, command: commandOf(c.body) };
  });
}
/** Chamadas do `cvg loop` por nome que o comando cita (folha ou pasta): cada chamada entra uma vez por nome. */
function porFolhaDe(chamadas: Chamada[]): Map<string, Chamada[]> {
  const porFolha = new Map<string, Chamada[]>();
  for (const c of chamadas)
    for (const nome of nomesCitados(c.command ?? "")) {
      const lista = porFolha.get(nome);
      if (lista) lista.push(c);
      else porFolha.set(nome, [c]);
    }
  return porFolha;
}

/**
 * Prova pelo comando: a chamada Bash de um supervisor cujo comando contém `cvg loop` e o id da folha como palavra inteira
 * em qualquer lugar (`--issue <caminho>/T-AAAAMMDD-<folha>.md`, `S=…; … --issue "$S"`, `folha.py fundo … -- cvg loop …`),
 * com o início do executor entre o instante da chamada e o fim da janela: o maior entre o do resultado e 30 min depois
 * da chamada (sem resultado, a chamada segue em curso). Chamada em segundo plano (`nohup … &`) devolve em segundos e o
 * executor nasce depois, dentro dessa janela. Só o id da folha é lido; o comando não vai para a evidência. Id de outra
 * folha ou de outro ciclo (`-c2`) não casa. Devolve os supervisores que cobrem o executor.
 * Simplificação: 30 min fixos (upgrade: ler o fim do processo em segundo plano).
 */
function proveByComando(run: Run, path: string, chamadas: Chamada[], porFolha: Map<string, Chamada[]>, byId: Map<number, Run>): { from: number[]; evidence: string } | undefined {
  const folha = run.task_id?.replace(/-\d+$/, "");
  const start = run.started_at ? Date.parse(run.started_at) : NaN;
  if (!folha || Number.isNaN(start)) return;
  const folhaNoComando = new RegExp(String.raw`(?<![\p{L}\p{N}_-])${literal(folha)}(?![\p{L}\p{N}_-])`, "u");
  // só as chamadas cujo comando cita a folha; folha fora do formato `T-AAAAMMDD-`, todas
  const chave = chaveDaFolha(folha);
  const candidatas = chave === undefined ? chamadas : (porFolha.get(chave) ?? []);
  const found = new Set<number>();
  for (const c of candidatas) {
    if (!(c.called <= start && start <= c.returned)) continue;
    if (`${byId.get(c.run_id)?.cwd ?? ""}/`.startsWith(`${path}/`)) continue; // o próprio executor não é supervisor
    const command = c.command;
    if (command?.includes("cvg loop") && folhaNoComando.test(command)) found.add(c.run_id);
  }
  if (!found.size) return;
  return { from: [...found], evidence: `id da folha ${folha} no comando \`cvg loop\` da chamada Bash que cobriu o início do executor; chamada provada` };
}

/** O `command` do corpo JSON de uma chamada Bash; corpo que não é JSON ou sem `command` não dá comando. */
function commandOf(body: unknown): string | undefined {
  try {
    const command = JSON.parse(String(body))?.command;
    return typeof command === "string" ? command : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Executor do `cvg loop` (sessão em `cvg-wt-*`, nem juiz nem subagente) liga ao supervisor que o rodou. Ordem das provas:
 * a do comando (`proveByComando`) vence; sem ela, a da F8a (`proveExecutor`) e a da folha (`proveByFolha`) juntas:
 * supervisores diferentes não ligam. Dois supervisores que cobrem o comando não ligam, e nenhuma outra prova desempata.
 * Os executores que o registro já decidiu (`claimed`) não passam aqui. Sem prova, segue solto.
 */
function deriveExecutors(db: Db, byId: Map<number, Run>, edge: Link, claimed: Set<number>, results: Result[]) {
  const rename = db.raw.prepare("UPDATE run SET name = ? WHERE id = ?");
  const indice = indiceDe(results);
  // o fim do loop não cita a pasta: a lista de quem o mostra é montada uma vez, e cada executor só a percorre
  const fim = results.filter((r) => /FUNDO=|worktree removed/.test(String(r.body)));
  const chamadas = chamadasDe((db.raw.prepare(LOOP_CALLS).all() as any[]).filter((c) => !isJudge(byId.get(Number(c.run_id))!)));
  const porFolha = porFolhaDe(chamadas);
  const folhas = folhasDaFabrica(byId);
  const supervisoresDe = supervisoresPorRepositorio(byId);
  for (const run of byId.values()) {
    // Codex só recebe vínculo do registro de nascimento. As provas temporais do loop pertencem às sessões Claude.
    if (run.source !== "claude-code" || isJudge(run) || run.kind === "subagent" || claimed.has(run.id)) continue;
    // a última `cvg-wt-*` do caminho: worktree aninhada é a do executor
    const [, path, dir] = run.cwd?.match(/^(.*\/(cvg-wt-[^/]+))/) ?? [];
    if (!path || !dir) continue;
    const pelo = proveByComando(run, path, chamadas, porFolha, byId);
    if (pelo && pelo.from.length > 1) continue; // dois supervisores cobrem o início do executor: nenhuma outra prova desempata
    const pela = pelo ? undefined : proveExecutor(run, path, dir, indice, fim, byId);
    const pelaFolha = pelo ? undefined : proveByFolha(run, folhas, supervisoresDe);
    // as duas provas valem juntas: supervisores diferentes não ligam; se coincidem (ou uma só existe), liga com a da F8a
    const proof = pelo
      ? { from: pelo.from[0]!, evidence: pelo.evidence, inferred: false }
      : pela && pelaFolha && pela.from !== pelaFolha.from ? undefined : (pela ?? pelaFolha);
    if (!proof) continue;
    ligaExecutor(db, edge, byId.get(proof.from)!, run, proof.evidence, proof.inferred);
    // `T-AAAAMMDD-fol-c2-1235` → folha `fol`, ciclo `c2`; sem sufixo de ciclo é `c1`; sem task_id não há folha para nomear
    const [, folha, ciclo] = run.task_id?.replace(/-\d+$/, "").match(/^T-\d{8}-(.+?)(?:-(c\d+|d))?$/) ?? [];
    if (folha) rename.run(`executor ${folha} · ${ciclo ?? "c1"}`, run.id);
  }
}

/**
 * Executor Codex do `cvg loop` sem nascimento global: liga ao único supervisor Codex cujo `exec`, pareado pelo `call_id`,
 * devolveu `isolation: worktree <pasta exata>` no `output` decodificado. O primeiro desse resultado tem de chegar até
 * 10 s depois do início do executor; confirmações repetidas do mesmo supervisor não mudam a prova. Dois supervisores que
 * isolam a pasta não ligam. Texto genérico de script, pasta parecida ou chamada sem par não provam nada.
 */
function deriveCodexExecutors(db: Db, byId: Map<number, Run>, edge: Link, claimed: Set<number>) {
  const execs = [...byId.values()].filter((r) => r.source === "codex" && !isJudge(r) && isLoopExecutor(r) && !claimed.has(r.id));
  if (!execs.length) return;
  const isolamentos = (db.raw.prepare(ISOLAMENTO_EXEC).all() as any[]).flatMap((r) => {
    const sup = byId.get(Number(r.run_id));
    return sup?.source === "codex" && !isJudge(sup) && r.returned ? [{ sup, returned: Date.parse(r.returned), body: String(r.body) }] : [];
  });
  for (const run of execs) {
    const [, path, dir] = run.cwd?.match(/^(.*\/(cvg-wt-[^/]+))/) ?? [];
    const from = run.started_at ? Date.parse(run.started_at) : NaN;
    if (!path || !dir || Number.isNaN(from)) continue;
    const linha = new RegExp(String.raw`^isolation: worktree ${literal(path)}(?=[ \t\r]|$)`, "mu");
    // o próprio executor e as sessões de dentro da pasta não são supervisores
    const provas = isolamentos.filter((i) => i.sup.id !== run.id && !`${i.sup.cwd ?? ""}/`.startsWith(`${path}/`) && saidasDoCodex(i.body).some((s) => linha.test(s)));
    if (!provas.length) continue;
    const primeiro = Math.min(...provas.map((i) => i.returned));
    if (!(from <= primeiro && primeiro <= from + ISOLAMENTO_JANELA_MS)) continue;
    const supervisores = new Set(provas.map((i) => i.sup.id));
    if (supervisores.size !== 1) continue;
    ligaExecutor(db, edge, byId.get([...supervisores][0]!)!, run, `isolation: worktree ${dir} no resultado do exec pareado pelo call_id; chamada provada`, false);
  }
}

/** Acha pelos resultados de ferramenta a sessão que rodou o executor, tentando as provas em ordem; duas sessões na primeira prova que casa, ou nenhuma prova, dão `undefined`. */
function proveExecutor(run: Run, path: string, dir: string, indice: Indice, fim: Result[], byId: Map<number, Run>): { from: number; evidence: string; inferred: boolean } | undefined {
  const { started_at: from, ended_at: to } = run;
  if (!from || !to) return;
  /** Fica com os resultados de sessões cuja pasta está fora da pasta do executor. */
  const outside = (rs: Result[]) => rs.filter((r) => !`${byId.get(Number(r.run_id))!.cwd ?? ""}/`.startsWith(`${path}/`));
  // a chamada estava em curso quando o executor começou
  /** Diz se a ferramenta estava em execução quando o executor começou; sem hora da chamada, não. */
  const running = (r: Result) => !!r.called && r.called <= from && from <= r.returned;
  const names = new RegExp(START + literal(dir) + END, "u");
  const loop = loopLineOf(path);
  // id da folha sem o sufixo numérico: `-c2` não casa com `-c1`
  const leaf = run.task_id ? new RegExp(START + literal(run.task_id.replace(/-\d+$/, "")) + END, "u") : undefined;
  // cada prova só lê os resultados que citam o nome que ela procura; o fim do loop vem da lista de `fim`
  const daPasta = citando(indice, chaveDaPasta(dir));
  const daFolha = leaf && run.task_id ? citando(indice, chaveDaFolha(run.task_id.replace(/-\d+$/, ""))) : [];
  const proofs: { candidatos: Result[]; match: (r: Result) => boolean; evidence: string; inferred: boolean }[] = [
    { candidatos: daPasta, match: /** Aceita o resultado em execução no início do executor que cita a pasta dele. */ (r) => running(r) && names.test(r.body), evidence: "pasta do worktree do executor no resultado da ferramenta que estava em execução quando ele começou", inferred: false },
    { candidatos: daPasta, match: /** Aceita o resultado posterior ao início do executor com a linha do `cvg loop` sobre a pasta. */ (r) => r.returned > from && loop.test(r.body), evidence: "linha do `cvg loop` sobre a pasta do executor num resultado de ferramenta; chamada não provada", inferred: true },
    { candidatos: daFolha, match: /** Aceita o resultado em execução no início do executor que cita o id da folha. */ (r) => running(r) && !!leaf?.test(r.body), evidence: "id da folha no resultado da ferramenta que estava em execução quando o executor começou; chamada não provada", inferred: true },
    { candidatos: fim, match: /** Aceita o resultado que cobriu a execução inteira do executor (lista de fins de loop). */ (r) => !!r.called && r.called <= from && r.returned >= to, evidence: "fim do loop no resultado da ferramenta que cobriu a execução do executor; chamada não provada", inferred: true },
  ];
  for (const { candidatos, match, evidence, inferred } of proofs) {
    // o teste da prova vem antes do filtro de pasta: é o que restringe, e os dois filtros são puros
    const found = new Set(outside(candidatos.filter(match)).map((r) => Number(r.run_id)));
    if (found.size) return found.size === 1 ? { from: [...found][0]!, evidence, inferred } : undefined;
  }
}

interface Result {
  run_id: number;
  called: string | null;
  returned: string;
  body: string;
}

/** Linha de `PROVAS`; as marcas vêm 0, 1 ou nulo. */
interface Prova extends Result {
  juiz: number;
  executor: number;
}

interface LoopCall {
  run_id: number;
  called: string | null;
  returned: string | null;
  body: string;
}

interface Run {
  id: number;
  external_id: string;
  source: string;
  kind: string;
  cwd: string | null;
  project: string;
  role: string | null;
  task_id: string | null;
  parent_ext: string | null;
  tool_use_id: string | null;
  started_at: string | null;
  ended_at: string | null;
  /** `derived-from` do transcript: quem abriu a sessão, como JSON de `[{id, via}]` */
  aberto_por: string | null;
  /** primeiro pedido é o do verificador; calculado em `derive`, não é coluna */
  verifier?: boolean;
}

/** Refaz as arestas entre execuções e os atributos que dependem de mais de um arquivo (papel, juízo, projeto, cobrança) e grava no banco; `orca` nulo pula as provas do Orca. */
export function derive(db: Db, config: Config, orca: OrcaState | null) {
  /** Roda a consulta no banco e devolve todas as linhas. */
  const q = (sql: string, ...args: (string | number)[]) => db.raw.prepare(sql).all(...args) as any[];
  const runs = q("SELECT * FROM run") as Run[];
  const byId = new Map(runs.map((r) => [r.id, r]));
  const byExt = new Map(runs.map((r) => [r.external_id, r]));

  // antes de qualquer ligação: `isJudge` depende disto
  const primeiras = q(FIRST_USER()) as Primeira[];
  for (const m of primeiras) {
    const run = byId.get(Number(m.run_id));
    if (run) run.verifier = isVerifierPrompt(String(m.body));
  }

  db.raw.exec("DELETE FROM edge WHERE origin <> 'fabrica'");
  const insert = db.raw.prepare("INSERT OR IGNORE INTO edge (from_id, to_id, kind, evidence, inferred, origin, origin_removed) VALUES (?, ?, ?, ?, ?, ?, ?)");
  // criação comprovada, mesmo sem um pai único para ligar (parent_thread_id, parentWorktreeId)
  const spawned = new Set(runs.filter((r) => r.parent_ext).map((r) => r.id));
  /** Grava a aresta entre duas execuções com a origem e a prova; ignora a de uma execução para ela mesma e a repetida. */
  const edge = (from: Run, to: Run, kind: "spawn" | "handoff" | "participated", origin: string, evidence: string, inferred = false, gone = false) => {
    if (from.id === to.id) return;
    insert.run(from.id, to.id, kind, gone ? `${evidence} (já removido do Orca)` : evidence, inferred ? 1 : 0, origin, gone ? 1 : 0);
    if (kind === "spawn") spawned.add(to.id);
  };

  const toolEvents = db.raw.prepare("SELECT run_id, type, body, error FROM event WHERE ref = ?");
  const outcome = db.raw.prepare("UPDATE run SET outcome = ?, inferred = 0 WHERE id = ?");
  for (const child of runs) {
    if (!child.parent_ext) continue;
    const events = child.tool_use_id ? (toolEvents.all(child.tool_use_id) as any[]) : [];
    const call = events.find((e) => e.type === "tool_call" && e.run_id !== child.id);
    const parent = (call && byId.get(Number(call.run_id))) ?? byExt.get(child.parent_ext);
    if (parent) {
      const evidence = call
        ? `meta.json do subagente (toolUseId ${child.tool_use_id}) casado com a chamada da ferramenta`
        : child.source === "codex"
          ? "parent_thread_id registrado pelo Codex"
          : "transcript dentro da pasta subagents da sessão";
      edge(parent, child, "spawn", "subagent", evidence);
    }
    const result = events.find((e) => e.type === "tool_result");
    // agente em segundo plano devolve na hora um aviso de lançamento, não o resultado
    if (result && !String(result.body).startsWith("Async agent launched")) outcome.run(result.error ? "failed" : "done", child.id);
  }

  // sessão Claude → `codex exec`: só com um único id de sessão Codex na saída da própria ferramenta,
  // e a sessão filha começada enquanto a ferramenta rodava
  for (const e of q(`SELECT tr.run_id, tr.mark, tc.ts AS called, tr.ts AS returned FROM event tr
      JOIN event tc ON tc.ref = tr.ref AND tc.type = 'tool_call' AND +tc.run_id = tr.run_id
      JOIN run r ON r.id = tr.run_id
      WHERE tr.type = 'tool_result' AND r.source = 'claude-code' AND tc.mark = 'codex-exec' AND tr.mark IS NOT NULL`)) {
    // dois ids ou mais: algum foi citado (log, resposta), e não se sabe qual é o da sessão criada
    const ids = String(e.mark).split(",");
    const child = ids.length === 1 ? byExt.get(ids[0]!) : undefined;
    if (child?.source === "codex" && startedDuring(child.started_at, e.called, e.returned)) edge(byId.get(Number(e.run_id))!, child, "spawn", "codex", "id da sessão Codex na saída de `codex exec`");
  }

  db.raw.exec("UPDATE run SET kind = 'main', role = NULL WHERE kind = 'bot'");
  // o despacho Orca é prova própria e prioritária para WORKER; não deixa o nascimento da Fábrica relabelar a origem
  const pedidos = deriveDispatch(db, byId, edge, orca, primeiras);
  const dispatched = new Set(pedidos.keys());
  // o registro de nascimento é a primeira prova de ligação dos executores que não vieram de despacho Orca
  const linhasNascimento = lerNascimentos(config.nascimentos);
  const nascimento = deriveNascimentos(db, byId, byExt, edge, linhasNascimento, dispatched);
  const provas = (q(PROVAS) as Prova[]).filter((r) => !isJudge(byId.get(Number(r.run_id))!));
  deriveJudges(db, byId, edge, provas.filter((r) => r.juiz), primeiras);
  // o registro da folha antes das provas: o executor que ele decidiu não passa por elas
  const claimed = deriveRegistro(db, byId, byExt, edge, nascimento.claimed);
  for (const id of nascimento.claimed) claimed.add(id);
  deriveExecutors(db, byId, edge, claimed, provas.filter((r) => r.executor));
  deriveCodexExecutors(db, byId, edge, claimed);
  // o que o Orca prova como criado, com ou sem aresta: a reconciliação lê daqui quando não o alcança
  const proven = orca ? deriveOrca(db, runs, orca, edge, spawned, dispatched) : [];
  db.raw.prepare("INSERT OR REPLACE INTO meta VALUES ('orca_proven', ?)").run(JSON.stringify(proven));
  // depois do Orca (a aresta dele vale primeiro) e antes das ligações por tarefa
  deriveAbertas(db, byId, byExt, edge);

  // só depois de todas as provas de criação, as do Orca inclusive
  // mesma tarefa e horário dentro da sessão, sem prova de criação
  for (const child of runs) {
    if (child.source !== "codex" || isJudge(child) || !child.task_id || !child.started_at || spawned.has(child.id)) continue;
    for (const r of runs)
      if (r.source === "claude-code" && r.kind !== "subagent" && r.task_id === child.task_id && r.started_at && r.ended_at && r.started_at <= child.started_at && child.started_at <= r.ended_at)
        edge(r, child, "participated", "tarefa", `mesma tarefa ${child.task_id} no branch ou cwd, dentro do horário; criação não provada`, true);
  }

  // o que sobrou sem aresta de criação, com o motivo: a árvore mostra quem não liga e por quê
  const ligados = new Set(q("SELECT DISTINCT to_id FROM edge WHERE kind = 'spawn'").map((e) => Number(e.to_id)));
  db.raw.prepare("INSERT OR REPLACE INTO meta VALUES ('soltos', ?)").run(JSON.stringify(soltosDe(byId, ligados, nascimento.motivos)));

  // modo de cobrança: override por projeto, senão o observado; subagente herda o da sessão
  db.raw.exec("UPDATE run SET billing = coalesce(observed_billing, 'unknown')");
  db.raw.exec(`UPDATE run SET billing = coalesce((SELECT p.billing FROM run p WHERE p.external_id = run.parent_ext), 'unknown')
    WHERE kind = 'subagent' AND observed_billing IS NULL`);
  const override = db.raw.prepare("UPDATE run SET billing = ? WHERE project = ?");
  for (const [project, mode] of Object.entries(config.billing_override)) override.run(mode, redact(project)); // o projeto no banco é o redigido
  // depois de papel de Orca e de juiz: eles são fontes do papel; o especialista do registro entra como fonte 5
  const registrados = especialistasRegistrados(byId, linhasNascimento, lerExecutores(config.factory_repos));
  // supervisor nascido: a sessão Claude `main` da linha, com o especialista que a linha declara (fonte 5)
  const { supervisores, especialistas, nomes } = supervisoresDoRegistro(byExt, linhasNascimento);
  for (const [id, especialista] of especialistas) registrados.set(id, especialista);
  const gravarNome = db.raw.prepare("UPDATE run SET name = ? WHERE id = ?");
  for (const [id, nome] of nomes) gravarNome.run(nome, id);
  deriveAgentes(db, registrados, supervisores, pedidos);
  // as sessões que a Fábrica recusou (B-1): a lista vai sempre, mesmo `[]`, para "nada recusado" não virar "sem dado"
  const eventosDaFabrica = q("SELECT key, name, body FROM event WHERE type IN ('gate', 'registro') AND name IN ('run', 'registro')") as EventoDaFabrica[];
  db.raw.prepare("INSERT OR REPLACE INTO meta VALUES ('recusadas', ?)").run(JSON.stringify(sessoesRecusadas(eventosDaFabrica)));
}

/**
 * Declaração na hora: com o `derive` em espera, o supervisor que o registro de nascimento declara e as execuções com id maior
 * que `depois` (o maior que o último `derive` viu) ganham papel e especialista já, pelas mesmas regras do `derive`. Só lê o que
 * o registro e as mensagens de cada execução dizem; as arestas novas ficam para o `derive` completo. Devolve os ids que mudaram.
 */
export function declaraNaHora(db: Db, config: Config, depois: number): Set<number> {
  const byId = new Map<number, Run>((db.raw.prepare("SELECT * FROM run").all() as any[]).map((r) => [r.id, r]));
  const byExt = new Map([...byId.values()].map((r) => [r.external_id, r]));
  const linhas = lerNascimentos(config.nascimentos);
  const { supervisores, especialistas } = supervisoresDoRegistro(byExt, linhas);
  const registrados = especialistasRegistrados(byId, linhas, lerExecutores(config.factory_repos));
  for (const [id, especialista] of especialistas) registrados.set(id, especialista);
  const so = new Set([...supervisores, ...[...byId.keys()].filter((id) => id > depois)]);
  const primeiras = db.raw.prepare(FIRST_USER(" AND e.run_id IN (SELECT value FROM json_each(?))")).all(JSON.stringify([...so])) as unknown as Primeira[];
  const pedidos = new Map(despachados(primeiras, byId).map((d): [number, PedidoDaOrca] => [d.child.id, d.pedido]));
  return deriveAgentes(db, registrados, supervisores, pedidos, so);
}

type Link = (from: Run, to: Run, kind: "spawn" | "handoff" | "participated", origin: string, evidence: string, inferred?: boolean, gone?: boolean) => void;

/** Liga execuções pelas pastas e mensagens do Orca (bot, worktree filha e handoff); devolve as execuções que o Orca prova como criadas, com a marca de removida. */
function deriveOrca(db: Db, runs: Run[], orca: OrcaState, edge: Link, spawned: Set<number>, dispatched: Set<number>) {
  const at = new Map<string, Run[]>();
  for (const r of runs) {
    if (r.kind === "subagent" || r.source === "fabrica" || isJudge(r) || !r.cwd) continue;
    at.set(r.cwd, [...(at.get(r.cwd) ?? []), r]);
  }
  /**
   * A única execução da pasta ativa em `when` (início <= when <= fim + 60 s); nenhuma ou várias: não se atribui.
   * Worktree comum (não é pasta de bot) com uma só execução dispensa o horário: não há outra candidata.
   */
  const active = ({ path, bot }: OrcaState["worktrees"][number], when: string | null) => {
    const all = at.get(path) ?? [];
    if (!bot && all.length === 1) return all[0];
    const list = all.filter((r) => when && r.started_at && r.ended_at && r.started_at <= when && Date.parse(when) <= Date.parse(r.ended_at) + 60_000);
    return list.length === 1 ? list[0] : undefined;
  };

  const proven: { id: string; gone: boolean }[] = [];
  const bot = db.raw.prepare("UPDATE run SET kind = 'bot', role = ? WHERE id = ?");
  // o que existe hoje primeiro: a mesma aresta vista antes e agora não sai como removida
  const worktrees = [...orca.worktrees].sort((a, b) => Number(!!a.gone) - Number(!!b.gone));
  for (const w of worktrees) {
    if (w.bot) for (const r of at.get(w.path) ?? []) bot.run(w.bot, r.id);
    if (w.parent)
      for (const r of at.get(w.path) ?? []) {
        spawned.add(r.id);
        proven.push({ id: r.external_id, gone: !!w.gone });
      }
    const parent = w.parent ? worktrees.find((p) => p.id === w.parent) : undefined;
    if (!parent) continue;
    for (const child of at.get(w.path) ?? []) {
      if (dispatched.has(child.id)) continue;
      const from = active(parent, child.started_at);
      if (from) edge(from, child, "spawn", "orca", "parentWorktreeId em `orca worktree ps`", false, !!w.gone || !!parent.gone);
    }
  }

  const botWorktree = new Map([...worktrees].reverse().filter((w) => w.bot).map((w) => [w.bot!, w]));
  const goneChats = new Set(orca.goneChats);
  const byId = new Map(runs.map((r) => [r.id, r]));
  for (const e of db.raw.prepare("SELECT run_id, ts, body FROM event WHERE type = 'message' AND name = 'user' AND body LIKE '%From: ORCA_SESSION_ID:%'").all() as any[]) {
    const session = String(e.body).match(/^From: ORCA_SESSION_ID:\s*(\S+)/m)?.[1];
    const sender = session ? botWorktree.get(orca.chats[session] ?? "") : undefined;
    // handoff não é criação: vale a última execução do remetente começada antes da mensagem
    const from = sender ? [...(at.get(sender.path) ?? [])].filter((r) => r.started_at && e.ts && r.started_at <= e.ts).sort((a, b) => a.started_at!.localeCompare(b.started_at!)).at(-1) : undefined;
    const to = byId.get(Number(e.run_id));
    if (from && to && to.kind !== "subagent" && !isJudge(to)) edge(from, to, "handoff", "orca", "cabeçalho From: ORCA_SESSION_ID no prompt, casado com os chats do Orca", true, !!sender!.gone || goneChats.has(session!));
  }
  return proven;
}
