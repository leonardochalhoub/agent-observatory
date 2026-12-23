// Estado verdadeiro de cada agente (F18a): junta as provas do banco e entrega a `calcularEstado`.
// Só lê o banco. Uma consulta por tipo de prova, para todos os ids: nunca uma por execução.
import type { EstadoAgente } from "../lib/estado";
import type { Papel } from "../lib/papel";
import type { OrcaState } from "./adapters/orca";
import type { Db } from "./db";
import { calcularEstado, type EntradaEstado } from "./estado";
import { idDoDespacho, judgments, primeirosPedidos } from "./metrics";

/** O que a árvore já sabe, para não ler de novo. `descendentes` é por spawn, sem juízes, e pode trazer o próprio id. */
export interface ContextoEstado {
  /** instante de referência (`clock()`, o mesmo da árvore) */
  agora: number;
  /** papel pela posição (`papelDaPosicao`), por id */
  papel: Map<number, Papel>;
  descendentes: Map<number, number[]>;
}

/** Colunas de `run` que as provas leem. */
interface Execucao {
  id: number;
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
const COLUNAS = "id, source, kind, role, cwd, task_id, tool_use_id, outcome, mtime, ended_at, started_at";

/** Estados de despacho do Orca que o estado conhece; outro valor vira `null`. */
const DESPACHOS = ["completed", "failed", "stopped", "working"] as const;
type EstadoDespacho = (typeof DESPACHOS)[number];
const ehDespacho = (v: string | null | undefined): v is EstadoDespacho => (DESPACHOS as readonly string[]).includes(v ?? "");

/** Filho com escrita nos últimos 30 min conta como ativo. */
const JANELA_ATIVA_MS = 30 * 60_000;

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

const turnoAberto = (r: Execucao): boolean => r.outcome === null && r.source !== "fabrica";
/** Última escrita: o `mtime`; sem ele, o fim registrado. */
const escritaDe = (r: Execucao): number | null => r.mtime ?? instante(r.ended_at);

/** `accepted` do corpo do gate. Corpo que não é JSON, ou sem `accepted` booleano, não conta. */
function aceitoDoGate(corpo: string | null): boolean | null {
  if (corpo === null) return null;
  let valor: unknown;
  try {
    valor = JSON.parse(corpo);
  } catch {
    return null;
  }
  if (typeof valor !== "object" || valor === null || !("accepted" in valor)) return null;
  return typeof valor.accepted === "boolean" ? valor.accepted : null;
}

/** Resultado da folha pelo registro: algum gate `true` aceita; senão algum `false` recusa; senão, nada. */
function resultadoDaFolha(corpos: (string | null)[]): boolean | null {
  const aceitos = corpos.map((c) => aceitoDoGate(c));
  if (aceitos.includes(true)) return true;
  if (aceitos.includes(false)) return false;
  return null;
}

/** Estado de cada despacho do Orca, por `ref` e por `latest`. O `ref` vale primeiro. */
function estadosDoOrca(db: Db): { porRef: Map<string, string | null>; porUltimo: Map<string, string | null> } {
  const porRef = new Map<string, string | null>();
  const porUltimo = new Map<string, string | null>();
  const estado = consulta<{ value: string }>(db, "SELECT value FROM meta WHERE key = 'orca'")[0]?.value;
  for (const item of estado ? ((JSON.parse(estado) as OrcaState).items ?? []) : [])
    for (const d of item.dispatches) {
      porRef.set(d.ref, d.state);
      if (d.latest) porUltimo.set(d.latest, d.state);
    }
  return { porRef, porUltimo };
}

/** Primeiro `tool_result` de cada `ref` (a ordem da tabela): se deu erro e o corpo. */
interface Chamada {
  erro: boolean;
  corpo: string;
}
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

/** Uma tentativa de uma folha; `feita` é a linha do registro marcada `done` (executor não tem: fica `false`). */
interface Tentativa {
  id: number;
  inicio: number;
  feita: boolean;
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
    for (const r of linhas) if (r.task_id !== null) agrupa(tentativasLinha, r.task_id, { id: r.id, inicio: instante(r.started_at) ?? 0, feita: r.outcome === "done" });
  }

  // gate: linha `run` da execução `fabrica` com o mesmo `task_id` (a folha); `titulares` são os registros que o guardam
  const folhas = [...new Set([...tentativasExec.keys(), ...tentativasLinha.keys(), ...folhasLinha])];
  const corposDoGate = new Map<string, (string | null)[]>();
  const titulares = new Map<number, string>();
  if (folhas.length > 0) {
    const gates = consulta<{ id: number; folha: string; corpo: string | null }>(
      db,
      `SELECT r.id AS id, r.task_id AS folha, e.body AS corpo FROM event e JOIN run r ON r.id = e.run_id
        WHERE r.source = 'fabrica' AND e.type = 'gate' AND e.name = 'run' AND r.task_id IN (${marcas(folhas.length)}) ORDER BY e.id`,
      folhas,
    );
    for (const g of gates) {
      agrupa(corposDoGate, g.folha, g.corpo);
      titulares.set(g.id, g.folha);
    }
  }
  const resultado = (folha: string): boolean | null => resultadoDaFolha(corposDoGate.get(folha) ?? []);

  for (const [folha, tentativas] of tentativasExec) decidirExecutores(tentativas, resultado(folha), decisao);
  for (const [folha, linhas] of tentativasLinha) decidirLinhas(linhas, resultado(folha), decisao);
  // o registro que guarda o `gate` leva o mesmo critério da vencedora: `done` aceita; senão, o resultado da folha
  for (const r of visiveis) {
    const folha = titulares.get(r.id);
    if (folha !== undefined) decisao.set(r.id, { aceita: r.outcome === "done" ? true : resultado(folha), superada: false });
  }
  return decisao;
}

/** Veredito do juiz (ledger `judgment`): UPHELD aceita, REFUTED recusa; outro valor não decide. */
function veredictoDe(verdict: string | null): "aceito" | "refutado" | null {
  return verdict === "UPHELD" ? "aceito" : verdict === "REFUTED" ? "refutado" : null;
}

/** De onde veio a leitura: a prova que decidiu, em português simples. Sem prova de registro, a leitura é da sessão. */
function origemDe(r: Execucao, decide: Decisao | undefined, despacho: EstadoDespacho | null, resultadoPai: "ok" | "erro" | null): string {
  if (r.source === "fabrica" || (decide !== undefined && (decide.aceita !== null || decide.superada))) return "registro da Fábrica";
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
  const descendentesDe = (id: number): number[] => (contexto.descendentes.get(id) ?? []).filter((d) => d !== id);

  const alvo = new Set<number>(ids.flatMap((id) => [id, ...descendentesDe(id)]));
  const porId = new Map<number, Execucao>(consulta<Execucao>(db, `SELECT ${COLUNAS} FROM run WHERE id IN (${marcas(alvo.size)})`, [...alvo]).map((r): [number, Execucao] => [r.id, r]));
  const visiveis = ids.flatMap((id) => {
    const r = porId.get(id);
    return r ? [r] : [];
  });
  if (visiveis.length === 0) return saida;

  const marcados = visiveis.map((r) => r.id);
  const comResposta = new Set(consulta<{ id: number }>(db, `SELECT DISTINCT run_id AS id FROM usage WHERE run_id IN (${marcas(marcados.length)})`, marcados).map((x) => x.id));
  const comPai = new Set(consulta<{ id: number }>(db, `SELECT DISTINCT to_id AS id FROM edge WHERE kind = 'spawn' AND to_id IN (${marcas(marcados.length)})`, marcados).map((x) => x.id));
  const julgados = judgments(db);
  const orca = estadosDoOrca(db);
  // o pedido só importa quando há despacho do Orca: sem ele, não se lê o texto de nenhuma execução
  const temDespacho = orca.porRef.size + orca.porUltimo.size > 0;
  const pedidos = temDespacho ? primeirosPedidos(db, marcados) : new Map<number, string>();
  const chamadas = resultadosDasChamadas(
    db,
    visiveis.flatMap((r) => (r.tool_use_id === null ? [] : [r.tool_use_id])),
  );
  const decisoes = decisoesDasFolhas(db, visiveis);

  // filho ativo: turno aberto e escrita nos últimos 30 min
  const ativo = (r: Execucao): boolean => {
    const escrita = escritaDe(r);
    return turnoAberto(r) && escrita !== null && agora - escrita <= JANELA_ATIVA_MS;
  };

  for (const r of visiveis) {
    const papelDoId = papel.get(r.id);
    const juiz = r.role === "judge" || papelDoId === "juiz";
    const aberto = turnoAberto(r);

    // despacho do Orca: o `--dispatch-id` do primeiro pedido, achado em `ref` ou `latest`
    const pedido = pedidos.get(r.id);
    const idDespacho = pedido === undefined ? undefined : idDoDespacho(pedido);
    const valor = idDespacho === undefined ? undefined : orca.porRef.has(idDespacho) ? orca.porRef.get(idDespacho) : orca.porUltimo.get(idDespacho);
    const despacho = ehDespacho(valor) ? valor : null;

    const decide = decisoes.get(r.id);
    const veredito = veredictoDe(julgados.get(r.id)?.verdict ?? null);
    const filhosAtivos = descendentesDe(r.id).some((d) => {
      const filho = porId.get(d);
      return filho !== undefined && ativo(filho);
    });
    const temPai = comPai.has(r.id) || r.tool_use_id !== null;
    const semFolha = folhaDoExecutor(r) === null;
    const podeContinuar = despacho === "working" || r.kind === "bot" || (r.source === "claude-code" && r.kind === "main" && !temPai && despacho === null && semFolha && !juiz);

    // resultado entregue ao pai: a primeira resposta do `tool_use_id`; com erro, "erro"; "Async agent launched" não é resultado
    const chamada = r.tool_use_id === null ? undefined : chamadas.get(r.tool_use_id);
    const resultadoPai: "ok" | "erro" | null = chamada === undefined ? null : chamada.erro ? "erro" : chamada.corpo.startsWith("Async agent launched") ? null : "ok";

    const entrada: EntradaEstado = {
      agora,
      papel: papelDoId ?? "",
      nascido: true,
      respondeu: comResposta.has(r.id) || !aberto,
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
      origem: veredito !== null ? "veredito do juiz no registro da Fábrica" : origemDe(r, decide, despacho, resultadoPai),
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
