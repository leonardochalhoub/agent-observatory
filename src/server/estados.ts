// Estado verdadeiro de cada agente (F18a): junta as provas do banco e entrega a `calcularEstado`.
// Só lê o banco. Uma consulta por tipo de prova, para todos os ids: nunca uma por execução.
import type { EstadoAgente } from "../lib/estado";
import type { Papel } from "../lib/papel";
import type { OrcaState } from "./adapters/orca";
import { aplicaCorrecoes, camposDoGate, type LinhaDeGate } from "./correcao";
import type { Db } from "./db";
import { calcularEstado, type EntradaEstado, pastaDoLaco, saidasDoCodex, terminouNaPasta } from "./estado";
import { esperasDoGithub } from "./espera-github";
import { idDoDespacho, judgments, primeirosPedidos } from "./metrics";
import { FECHADOS, voltas } from "./volta";

/** O que a árvore já sabe, para não ler de novo. `descendentes` é por spawn, sem juízes, e pode trazer o próprio id. */
export interface ContextoEstado {
  /** instante de referência (`clock()`, o mesmo da árvore) */
  agora: number;
  /** papel pela posição (`papelDaPosicao`), por id */
  papel: Map<number, Papel>;
  descendentes: Map<number, number[]>;
  /** folhas com passo vivo em teste (`folhasEmTeste`): o executor delas é "Em teste" (F62 B-10); vazio por padrão */
  folhasEmTeste?: ReadonlySet<string>;
}

/** Etapas do passo em que o código do WORKER está em prova (F62 B-3 e B-10). */
const EM_TESTE = new Set<string>(["testando", "conferindo", "entregando"]);
/** Diz se a etapa de um passo é de teste. */
export const ehEmTeste = (etapa: string): boolean => EM_TESTE.has(etapa);

/** As folhas com passo vivo em teste, sem o `-N` final (a mesma conta de `folhaDoExecutor`). */
export function folhasEmTeste(passos: { etapa: string; folha: string }[]): Set<string> {
  return new Set(passos.filter((p) => ehEmTeste(p.etapa)).map((p) => p.folha.replace(/-\d+$/, "")));
}

/** Colunas de `run` que as provas leem. */
interface Execucao {
  id: number;
  external_id: string;
  source: string;
  kind: string;
  role: string | null;
  cwd: string | null;
  task_id: string | null;
  tool_use_id: string | null;
  outcome: string | null;
  mtime: number | null;
  ended_at: string | null;
  started_at: string | null;
}
const COLUNAS = "id, external_id, source, kind, role, cwd, task_id, tool_use_id, outcome, mtime, ended_at, started_at";

/** Estados de despacho do Orca que o estado conhece; outro valor vira `null`. */
const DESPACHOS = ["completed", "failed", "stopped", "working"] as const;
type EstadoDespacho = (typeof DESPACHOS)[number];
/** Diz se o texto é um dos estados de despacho conhecidos. */
const ehDespacho = (v: string | null | undefined): v is EstadoDespacho => (DESPACHOS as readonly string[]).includes(v ?? "");

/** Filho com escrita nos últimos 30 min conta como ativo. */
const JANELA_ATIVA_MS = 30 * 60_000;

/** Resposta da chamada de um agente em segundo plano: só diz que foi lançado, não é o resultado. */
const LANCADO = "Async agent launched";

/** Status do aviso de fim (`<task-notification>`): `completed` entregou; `failed`, `stopped` e `killed` terminaram com erro. Outro valor não conta. */
const FIM_DO_AVISO: Record<string, "ok" | "erro"> = { completed: "ok", failed: "erro", stopped: "erro", killed: "erro" };

/** Consulta parametrizada: o SQL é fixo e os valores vão em `args`. */
function consulta<T>(db: Db, sql: string, args: (string | number)[] = []): T[] {
  return db.raw.prepare(sql).all(...args) as unknown as T[];
}

/** Uma marca `?` por valor, separadas por vírgula (lista vazia não deve chegar aqui). */
const marcas = (n: number): string => Array.from({ length: n }, () => "?").join(",");

/** Instante ISO em milissegundos; ausente ou inválido, `null`. */
function instante(iso: string | null): number | null {
  if (iso === null) return null;
  const t = Date.parse(iso);
  return Number.isNaN(t) ? null : t;
}

/** A folha de uma pasta de executor da Fábrica: `task_id` sem o número final que o loop acrescenta. Fora disso, `null`. */
function folhaDoExecutor(r: Execucao): string | null {
  if (r.kind !== "main" || !/cvg-wt-/.test(r.cwd ?? "") || r.role === "judge" || r.task_id === null) return null;
  return r.task_id.replace(/-\d+$/, "");
}

/** Diz se a execução não tem resultado; as da Factory não contam como turno aberto. */
const turnoAberto = (r: Execucao): boolean => r.outcome === null && r.source !== "fabrica";
/** Última escrita: o `mtime`; sem ele, o fim registrado. */
const escritaDe = (r: Execucao): number | null => r.mtime ?? instante(r.ended_at);

/** Resultado da folha pelo registro, com as correções já aplicadas (`aplicaCorrecoes`): algum `accepted` `true` aceita; senão algum `false` recusa; senão, nada. */
function resultadoDaFolha(corrigidas: LinhaDeGate[]): boolean | null {
  const aceitos = corrigidas.map((l) => l.aceita);
  if (aceitos.includes(true)) return true;
  if (aceitos.includes(false)) return false;
  return null;
}

/**
 * A linha do registro que conta a tentativa do executor: a mesma hora de fim e, quando a linha traz `started_at`, o mesmo
 * início (evento gravado antes do `started_at` vale só a hora). Sem uma linha única para ela, `undefined`.
 */
function linhaDaTentativa(t: Tentativa, corrigidas: LinhaDeGate[]): LinhaDeGate | undefined {
  if (t.fim === undefined || t.fim === null) return undefined;
  const mesmaHora = corrigidas.filter((l) => instante(l.fim) === t.fim);
  const exatas = mesmaHora.filter((l) => l.inicio !== null && instante(l.inicio) === t.inicio);
  const candidatas = exatas.length > 0 ? exatas : mesmaHora.filter((l) => l.inicio === null);
  return candidatas.length === 1 ? candidatas[0] : undefined;
}

/** Despacho do Orca como o estado o lê: a situação e o fim (`settledAt`; estado gravado antes pode não ter). */
interface DespachoOrca {
  estado: string | null;
  fim: string | null | undefined;
}

/** Despacho do Orca de cada `ref` e de cada `latest`. O `ref` vale primeiro. */
function estadosDoOrca(db: Db): { porRef: Map<string, DespachoOrca>; porUltimo: Map<string, DespachoOrca> } {
  const porRef = new Map<string, DespachoOrca>();
  const porUltimo = new Map<string, DespachoOrca>();
  const estado = consulta<{ value: string }>(db, "SELECT value FROM meta WHERE key = 'orca'")[0]?.value;
  const orca = estado ? (JSON.parse(estado) as OrcaState) : undefined;
  for (const item of orca?.items ?? [])
    for (const d of item.dispatches) {
      const valor: DespachoOrca = { estado: d.state, fim: d.settledAt };
      porRef.set(d.ref, valor);
      if (d.latest) porUltimo.set(d.latest, valor);
    }
  // sub-despacho (WORKER aberto por SUPERVISOR) não está em item nenhum: vale o fim do `worker-list`; o do item tem preferência
  for (const [ref, fim] of Object.entries(orca?.workers ?? {}))
    if (!porRef.has(ref) && !porUltimo.has(ref)) porRef.set(ref, { estado: fim, fim: null });
  return { porRef, porUltimo };
}

/** Primeiro `tool_result` de cada `ref` (a ordem da tabela): se deu erro e o corpo. */
interface Chamada {
  erro: boolean;
  corpo: string;
}
/** O primeiro resultado de ferramenta de cada `ref`, lido numa consulta só; sem `refs`, mapa vazio. */
function resultadosDasChamadas(db: Db, refs: string[]): Map<string, Chamada> {
  const primeiro = new Map<string, Chamada>();
  if (refs.length === 0) return primeiro;
  const linhas = consulta<{ ref: string; body: string | null; error: number }>(
    db,
    `SELECT ref, body, error FROM event WHERE type = 'tool_result' AND ref IN (${marcas(refs.length)}) ORDER BY id`,
    refs,
  );
  for (const l of linhas) if (!primeiro.has(l.ref)) primeiro.set(l.ref, { erro: l.error !== 0, corpo: l.body ?? "" });
  return primeiro;
}

/** Uma tentativa de uma folha; `feita` é a linha do registro marcada `done` (executor não tem: fica `false`); `fim` é a hora de fim, só na linha do registro. */
interface Tentativa {
  id: number;
  inicio: number;
  feita: boolean;
  fim?: number | null;
}
interface Decisao {
  aceita: boolean | null;
  superada: boolean;
}

/** Acrescenta `valor` à lista de `chave` (cria a lista na primeira vez). */
function agrupa<K, V>(mapa: Map<K, V[]>, chave: K, valor: V): void {
  const lista = mapa.get(chave);
  if (lista) lista.push(valor);
  else mapa.set(chave, [valor]);
}

/** Executor (B-2): a última tentativa por início (empate pelo id) recebe o resultado da folha; as anteriores são `superada`. */
function decidirExecutores(tentativas: Tentativa[], resultado: boolean | null, decisao: Map<number, Decisao>): void {
  const ordem = [...tentativas].sort((a, b) => a.inicio - b.inicio || a.id - b.id);
  const ultima = ordem[ordem.length - 1];
  for (const t of ordem) decisao.set(t.id, t === ultima ? { aceita: resultado, superada: false } : { aceita: null, superada: true });
}

/**
 * Linha do registro (B-4): `done` aceita; com outra linha `done` da mesma folha, `superada`; senão, folha recusada
 * pelo gate dá `aceita: false`; sem resultado, `null`.
 */
function decidirLinhas(linhas: Tentativa[], resultado: boolean | null, decisao: Map<number, Decisao>): void {
  const alguma = linhas.some((t) => t.feita);
  for (const t of linhas) {
    if (t.feita) decisao.set(t.id, { aceita: true, superada: false });
    else if (alguma) decisao.set(t.id, { aceita: null, superada: true });
    else decisao.set(t.id, { aceita: resultado === false ? false : null, superada: false });
  }
}

/**
 * Decisão de cada tentativa de folha, com as tentativas de toda a base e não só as da árvore: executor (B-2) pela
 * última tentativa; linha do registro (B-4) pela linha `done`. Registro que guarda o `gate` leva o resultado da folha.
 */
function decisoesDasFolhas(db: Db, visiveis: Execucao[]): Map<number, Decisao> {
  const decisao = new Map<number, Decisao>();
  const folhasExec = [
    ...new Set(
      visiveis.flatMap((r) => {
        const folha = folhaDoExecutor(r);
        return folha === null ? [] : [folha];
      }),
    ),
  ];
  const folhasLinha = [...new Set(visiveis.flatMap((r) => (r.source === "fabrica" && r.task_id !== null ? [r.task_id] : [])))];

  // executores: a folha é prefixo do `task_id` (folha + "-" + número); a folha exata confere depois, em JS
  const tentativasExec = new Map<string, Tentativa[]>();
  if (folhasExec.length > 0) {
    const onde = folhasExec.map(() => "(task_id = ? OR substr(task_id, 1, ?) = ?)").join(" OR ");
    const args = folhasExec.flatMap((f) => [f, f.length + 1, `${f}-`]);
    for (const r of consulta<Execucao>(db, `SELECT ${COLUNAS} FROM run WHERE kind = 'main' AND cwd LIKE '%cvg-wt-%' AND role IS NOT 'judge' AND (${onde})`, args)) {
      const folha = folhaDoExecutor(r);
      if (folha !== null) agrupa(tentativasExec, folha, { id: r.id, inicio: instante(r.started_at) ?? 0, feita: false });
    }
  }

  // linhas do registro: a folha é o próprio `task_id`. Juiz não é tentativa (tem veredito). O registro que guarda o
  // `gate` é o da folha, não uma tentativa: fica fora e recebe o resultado da folha abaixo.
  const tentativasLinha = new Map<string, Tentativa[]>();
  if (folhasLinha.length > 0) {
    const linhas = consulta<Execucao>(
      db,
      `SELECT ${COLUNAS} FROM run WHERE source = 'fabrica' AND role IS NOT 'judge' AND task_id IN (${marcas(folhasLinha.length)})
         AND NOT EXISTS (SELECT 1 FROM event e WHERE e.run_id = run.id AND e.type = 'gate' AND e.name = 'run')`,
      folhasLinha,
    );
    for (const r of linhas) if (r.task_id !== null) agrupa(tentativasLinha, r.task_id, { id: r.id, inicio: instante(r.started_at) ?? 0, feita: r.outcome === "done", fim: instante(r.ended_at) });
  }

  // gate: linha `run` da execução `fabrica` com o mesmo `task_id` (a folha); `titulares` são os registros que o guardam
  const folhas = [...new Set([...tentativasExec.keys(), ...tentativasLinha.keys(), ...folhasLinha])];
  const linhasDoGate = new Map<string, LinhaDeGate[]>();
  const titulares = new Map<number, string>();
  if (folhas.length > 0) {
    const gates = consulta<{ id: number; folha: string; corpo: string | null; fim: string | null; ordem: number }>(
      db,
      `SELECT r.id AS id, r.task_id AS folha, e.body AS corpo, e.ts AS fim, e.id AS ordem FROM event e JOIN run r ON r.id = e.run_id
        WHERE r.source = 'fabrica' AND e.type = 'gate' AND e.name = 'run' AND r.task_id IN (${marcas(folhas.length)}) ORDER BY e.id`,
      folhas,
    );
    for (const g of gates) {
      agrupa(linhasDoGate, g.folha, { ordem: g.ordem, execucao: String(g.id), fim: g.fim, ...camposDoGate(g.corpo) });
      titulares.set(g.id, g.folha);
    }
  }
  // as linhas de cada folha já com as correções: a correção sai da lista e troca o `aceita` do alvo
  const corrigidas = new Map<string, LinhaDeGate[]>([...linhasDoGate].map(([folha, linhas]): [string, LinhaDeGate[]] => [folha, aplicaCorrecoes(linhas)]));
  /** Folha com alguma correção: o desfecho vem da linha corrigida, e não do `outcome` da execução (que a correção não reescreve). */
  const comCorrecao = (folha: string): boolean => (linhasDoGate.get(folha) ?? []).some((l) => l.correcao);
  /** Desfecho da folha pelo gate, com as correções: verdadeiro, falso ou `null` sem prova. */
  const resultado = (folha: string): boolean | null => resultadoDaFolha(corrigidas.get(folha) ?? []);

  for (const [folha, tentativas] of tentativasExec) decidirExecutores(tentativas, resultado(folha), decisao);
  for (const [folha, linhas] of tentativasLinha) {
    // folha com correção: cada linha do registro vale o `aceita` corrigido da linha que a registrou
    const porLinha = comCorrecao(folha) ? linhas.map((t) => ({ ...t, feita: linhaDaTentativa(t, corrigidas.get(folha) ?? [])?.aceita === true })) : linhas;
    decidirLinhas(porLinha, resultado(folha), decisao);
  }
  // o registro que guarda o `gate` leva o mesmo critério da vencedora: `done` aceita; senão, o resultado da folha
  for (const r of visiveis) {
    const folha = titulares.get(r.id);
    if (folha !== undefined) decisao.set(r.id, { aceita: r.outcome === "done" && !comCorrecao(folha) ? true : resultado(folha), superada: false });
  }
  return decisao;
}

/** Chamada em segundo plano que já terminou: quem a lançou e as marcas que casam o aviso de fim com ela. */
interface Lancado {
  id: number;
  pai: number;
  toolUse: string | null;
  tarefa: string | null;
}

/** Sufixo do `external_id` depois do último `-` (`…:agent-a` vira `a`); sem `-`, `null`. */
function tarefaDoExterno(externo: string): string | null {
  const i = externo.lastIndexOf("-");
  return i === -1 ? null : externo.slice(i + 1);
}

/** Marcas de cada bloco `<task-notification>`, em ordem. O bloco vai até o fechamento, ou até o fim do corpo se vier cortado. Cada marca vale dentro do seu bloco. */
const MARCA = /<(task-id|tool-use-id|status)>([^<]*)<\/\1>/g;
/** As marcas de cada bloco `<task-notification>` do corpo; sem bloco, lista vazia. */
function blocosDoAviso(corpo: string): Map<string, string>[] {
  return corpo.split("<task-notification>").slice(1).map((parte) => {
    const fim = parte.indexOf("</task-notification>");
    const marcas = new Map<string, string>();
    for (const m of (fim === -1 ? parte : parte.slice(0, fim)).matchAll(MARCA)) marcas.set(m[1]!, m[2]!.trim());
    return marcas;
  });
}

/**
 * Fim dos agentes em segundo plano pelo aviso `<task-notification>` dos pais: uma consulta só para todos os pais, em
 * ordem de `id` (o último aviso vence). Casa pelo `tool-use-id` ou pelo `task-id` do filho, entre os filhos do mesmo pai.
 */
function fimPelosAvisos(db: Db, lancados: Lancado[]): Map<number, "ok" | "erro"> {
  const fim = new Map<number, "ok" | "erro">();
  if (lancados.length === 0) return fim;
  const pais = [...new Set(lancados.map((l) => l.pai))];
  const avisos = consulta<{ run_id: number; body: string }>(
    db,
    `SELECT run_id, body FROM event WHERE run_id IN (${marcas(pais.length)})
       AND ((type = 'context' AND name = 'blob') OR (type = 'message' AND name = 'user')) AND body LIKE '%<task-notification>%' ORDER BY id`,
    pais,
  );
  for (const aviso of avisos)
    for (const m of blocosDoAviso(aviso.body)) {
      const status = m.get("status");
      if (status === undefined || !Object.hasOwn(FIM_DO_AVISO, status)) continue;
      const alvo = lancados.find(
        (l) => l.pai === aviso.run_id && ((l.toolUse !== null && m.get("tool-use-id") === l.toolUse) || (l.tarefa !== null && m.get("task-id") === l.tarefa)),
      );
      if (alvo) fim.set(alvo.id, FIM_DO_AVISO[status]!);
    }
  return fim;
}

/** Veredito do juiz (ledger `judgment`): UPHELD aceita, REFUTED recusa; outro valor não decide. */
function veredictoDe(verdict: string | null): "aceito" | "refutado" | null {
  return verdict === "UPHELD" ? "aceito" : verdict === "REFUTED" ? "refutado" : null;
}

/**
 * Executor Codex do laço que o SUPERVISOR que o lançou encerrou: o resultado desse pai, pareado por `call_id`, traz o término
 * da pasta exata do executor. Resultado de outro supervisor não conta.
 */
function terminosDoLaco(db: Db, execucoes: Execucao[], paiDe: Map<number, number>): Set<number> {
  const alvos = execucoes.flatMap((r) => {
    const pai = paiDe.get(r.id);
    const pasta = r.source === "codex" ? pastaDoLaco(r.cwd) : null;
    return pai === undefined || pasta === null ? [] : [{ id: r.id, pai, pasta }];
  });
  const feitos = new Set<number>();
  if (alvos.length === 0) return feitos;
  const pais = [...new Set(alvos.map((a) => a.pai))];
  const resultados = consulta<{ run_id: number; body: string | null }>(
    db,
    `SELECT tr.run_id, tr.body FROM event tr JOIN event tc ON tc.ref = tr.ref AND +tc.run_id = tr.run_id AND tc.type = 'tool_call'
      WHERE tr.type = 'tool_result' AND tr.run_id IN (${marcas(pais.length)}) AND tr.body LIKE '%accept-task:%'`,
    pais,
  );
  for (const a of alvos)
    if (resultados.some((x) => x.run_id === a.pai && terminouNaPasta(saidasDoCodex(x.body ?? ""), a.pasta))) feitos.add(a.id);
  return feitos;
}

/** De onde veio a leitura: a prova que decidiu, em português simples. Sem prova de registro, a leitura é da sessão. */
function origemDe(r: Execucao, decide: Decisao | undefined, despacho: EstadoDespacho | null, resultadoPai: "ok" | "erro" | null): string {
  if (r.source === "fabrica" || (decide !== undefined && (decide.aceita !== null || decide.superada))) return "registro da Factory";
  if (despacho !== null) return "registro da Orca";
  if (resultadoPai !== null) return "resposta recebida por quem o chamou";
  return "transcrição da sessão";
}

/**
 * Estado de cada execução de `ids` (uma entrada por id que existe no banco). Ids sem linha no banco ficam de fora.
 * Descendentes e papel vêm do `contexto`; o resto é lido aqui, em uma consulta por tipo de prova.
 */
export function estadosDe(db: Db, ids: number[], contexto: ContextoEstado): Map<number, EstadoAgente> {
  const saida = new Map<number, EstadoAgente>();
  if (ids.length === 0) return saida;
  const { agora, papel } = contexto;
  /** Os descendentes da execução, sem ela mesma. */
  const descendentesDe = (id: number): number[] => (contexto.descendentes.get(id) ?? []).filter((d) => d !== id);

  const alvo = new Set<number>(ids.flatMap((id) => [id, ...descendentesDe(id)]));
  const porId = new Map<number, Execucao>(consulta<Execucao>(db, `SELECT ${COLUNAS} FROM run WHERE id IN (${marcas(alvo.size)})`, [...alvo]).map((r): [number, Execucao] => [r.id, r]));
  const visiveis = ids.flatMap((id) => {
    const r = porId.get(id);
    return r ? [r] : [];
  });
  if (visiveis.length === 0) return saida;

  const marcados = visiveis.map((r) => r.id);
  const encerrados = visiveis.filter((r) => papel.get(r.id) === "worker" && r.outcome === "done").map((r) => r.id);
  const comTextoFinal = new Set(encerrados.length === 0 ? [] : consulta<{ id: number }>(
    db,
    `SELECT r.id FROM run r WHERE r.id IN (${marcas(encerrados.length)}) AND (
       SELECT e.name FROM event e WHERE e.run_id = r.id AND e.type = 'end_turn' AND e.src_line > 0
       ORDER BY e.src_line DESC, e.id DESC LIMIT 1
     ) = 'com-texto'`,
    encerrados,
  ).map((r) => r.id));

  const comResposta = new Set(consulta<{ id: number }>(db, `SELECT DISTINCT run_id AS id FROM usage WHERE run_id IN (${marcas(marcados.length)})`, marcados).map((x) => x.id));
  // pai de cada filho por spawn (o primeiro, se houver mais de um)
  const paiDe = new Map<number, number>();
  for (const l of consulta<{ id: number; pai: number }>(db, `SELECT to_id AS id, from_id AS pai FROM edge WHERE kind = 'spawn' AND to_id IN (${marcas(marcados.length)})`, marcados))
    if (!paiDe.has(l.id)) paiDe.set(l.id, l.pai);
  const comPai = new Set(paiDe.keys());
  // o pai do executor do laço diz se o SUPERVISOR trabalha: a linha dele entra aqui, se ainda não estiver na lista
  const paisDosExecutores = [...new Set(visiveis.flatMap((r) => {
    const pai = folhaDoExecutor(r) === null ? undefined : paiDe.get(r.id);
    return pai === undefined ? [] : [pai];
  }))];
  const faltamPais = paisDosExecutores.filter((p) => !porId.has(p));
  if (faltamPais.length > 0) for (const r of consulta<Execucao>(db, `SELECT ${COLUNAS} FROM run WHERE id IN (${marcas(faltamPais.length)})`, faltamPais)) porId.set(r.id, r);
  const julgados = judgments(db);
  const orca = estadosDoOrca(db);
  // o pedido só importa quando há despacho do Orca: sem ele, não se lê o texto de nenhuma execução
  const temDespacho = orca.porRef.size + orca.porUltimo.size > 0;
  const pedidos = temDespacho ? primeirosPedidos(db, [...new Set([...marcados, ...paisDosExecutores])]) : new Map<number, string>();
  const chamadas = resultadosDasChamadas(
    db,
    visiveis.flatMap((r) => (r.tool_use_id === null ? [] : [r.tool_use_id])),
  );
  const decisoes = decisoesDasFolhas(db, visiveis);
  const terminos = terminosDoLaco(db, visiveis, paiDe);

  // filho ativo: turno aberto e escrita nos últimos 30 min
  /** Diz se o turno está aberto e a última escrita é dos últimos 30 min. */
  const ativo = (r: Execucao): boolean => {
    const escrita = escritaDe(r);
    return turnoAberto(r) && escrita !== null && agora - escrita <= JANELA_ATIVA_MS;
  };

  // despacho do Orca da execução: o `--dispatch-id` do primeiro pedido, achado em `ref` ou `latest`
  /** O despacho do Orca pelo `--dispatch-id` do primeiro pedido; `undefined` sem pedido ou sem despacho. */
  const dispatchDe = (r: Execucao): DespachoOrca | undefined => {
    const pedido = pedidos.get(r.id);
    const idDespacho = pedido === undefined ? undefined : idDoDespacho(pedido);
    return idDespacho === undefined ? undefined : (orca.porRef.get(idDespacho) ?? orca.porUltimo.get(idDespacho));
  };
  // SUPERVISOR que voltou (F48): despacho fechado, com resposta dele depois do fim; o despacho conta como `working`
  const fechados = visiveis.flatMap((r) => {
    const d = dispatchDe(r);
    return d !== undefined && d.estado !== null && FECHADOS.includes(d.estado) ? [{ supervisor: r.id, execucoes: [r.id, ...descendentesDe(r.id)], settledAt: d.fim }] : [];
  });
  const voltaram = voltas(db, fechados, agora);
  /** Estado do despacho da execução (`working` para supervisor que voltou); `null` se desconhecido. */
  const despachoDe = (r: Execucao): EstadoDespacho | null => {
    if (voltaram.has(r.id)) return "working";
    const valor = dispatchDe(r)?.estado;
    return ehDespacho(valor) ? valor : null;
  };
  // o SUPERVISOR trabalha: despacho `working`; sem despacho, turno aberto e recente
  /** Diz se o pai trabalha: despacho `working` ou, sem despacho, turno aberto e recente. */
  const supervisorTrabalha = (pai: Execucao | undefined): boolean => {
    if (pai === undefined) return false;
    const despacho = despachoDe(pai);
    return despacho === null ? ativo(pai) : despacho === "working";
  };

  // agentes em segundo plano que já foram lançados e não estão ativos: o aviso de fim deles, em uma consulta só
  const lancados: Lancado[] = [];
  for (const r of visiveis) {
    const chamada = r.tool_use_id === null ? undefined : chamadas.get(r.tool_use_id);
    const pai = paiDe.get(r.id);
    if (chamada !== undefined && !chamada.erro && chamada.corpo.startsWith(LANCADO) && pai !== undefined && !ativo(r))
      lancados.push({ id: r.id, pai, toolUse: r.tool_use_id, tarefa: tarefaDoExterno(r.external_id) });
  }
  const fimDoAviso = fimPelosAvisos(db, lancados);
  // SUPERVISOR com despacho `working` e turno encerrado: a espera do GitHub em segundo plano, numa consulta só
  const esperas = esperasDoGithub(
    db,
    visiveis.filter((r) => despachoDe(r) === "working" && !turnoAberto(r)).map((r) => r.id),
    agora,
  );

  for (const r of visiveis) {
    const papelDoId = papel.get(r.id);
    const juiz = r.role === "judge" || papelDoId === "juiz";
    const aberto = turnoAberto(r);

    const despacho = despachoDe(r);

    const decide = decisoes.get(r.id);
    const veredito = veredictoDe(julgados.get(r.id)?.verdict ?? null);
    const filhosAtivos = descendentesDe(r.id).some((d) => {
      const filho = porId.get(d);
      return filho !== undefined && ativo(filho);
    });
    const temPai = comPai.has(r.id) || r.tool_use_id !== null;
    const folha = folhaDoExecutor(r);
    const semFolha = folha === null;
    const podeContinuar = despacho === "working" || r.kind === "bot" || (r.source === "claude-code" && r.kind === "main" && !temPai && despacho === null && semFolha && !juiz);

    // resultado entregue ao pai: a primeira resposta do `tool_use_id`; com erro, "erro". "Async agent launched" não é resultado: vale o aviso de fim (ou nada, se ainda ativo)
    const chamada = r.tool_use_id === null ? undefined : chamadas.get(r.tool_use_id);
    const resultadoPai: "ok" | "erro" | null = chamada === undefined ? null : chamada.erro ? "erro" : chamada.corpo.startsWith(LANCADO) ? (fimDoAviso.get(r.id) ?? null) : "ok";
    const paiDoRegistro = paiDe.get(r.id);

    const entrada: EntradaEstado = {
      agora,
      papel: papelDoId ?? "",
      nascido: true,
      respondeu: comResposta.has(r.id) || !aberto,
      endTurnComTexto: comTextoFinal.has(r.id) && dispatchDe(r) === undefined,
      turnoAberto: aberto,
      ferramentaPendente: false,
      ultimaEscrita: escritaDe(r),
      podeContinuar,
      aceita: decide?.aceita ?? null,
      superada: decide?.superada ?? false,
      despacho,
      resultadoPai,
      filhosAtivos,
      veredito,
      githubDesde: esperas.get(r.id) ?? null,
      // executor de folha: "Em teste" quando o SUPERVISOR trabalha ou quando a folha tem passo vivo em teste (F62 B-10)
      emTeste: folha !== null && (supervisorTrabalha(paiDoRegistro === undefined ? undefined : porId.get(paiDoRegistro)) || (contexto.folhasEmTeste?.has(folha) ?? false)),
      terminouLaco: terminos.has(r.id),
      origem: veredito !== null
        ? "veredito do JUIZ no registro da Factory"
        : terminos.has(r.id) ? "resultado do exec do supervisor, pareado por call_id" : origemDe(r, decide, despacho, resultadoPai),
    };
    saida.set(r.id, calcularEstado(entrada));
  }
  return saida;
}

/** Descendentes por spawn de cada raiz, sem juízes e com a própria raiz. Uma consulta recursiva para todas as raízes. */
export function descendentesPorSpawn(db: Db, raizes: number[]): Map<number, number[]> {
  const mapa = new Map<number, number[]>();
  if (raizes.length === 0) return mapa;
  const linhas = consulta<{ raiz: number; id: number }>(
    db,
    `WITH RECURSIVE arvore(raiz, id) AS (
       SELECT id, id FROM run WHERE id IN (${marcas(raizes.length)})
       UNION
       SELECT arvore.raiz, e.to_id FROM arvore
         JOIN edge e ON e.from_id = arvore.id AND e.kind = 'spawn'
         JOIN run r ON r.id = e.to_id AND r.role IS NOT 'judge'
     ) SELECT raiz, id FROM arvore`,
    raizes,
  );
  for (const l of linhas) agrupa(mapa, l.raiz, l.id);
  return mapa;
}
