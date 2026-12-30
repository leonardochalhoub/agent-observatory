// F18a desempenho-relogio: o relógio de cada tarefa em faixas que somam o total. Só leitura; não devolve caminho, conversa nem comando.
import type { OrcaItem, OrcaState } from "./adapters/orca";
import type { Db } from "./db";
import { idDoDespacho, primeirosPedidos } from "./metrics";

export type Parte = "escrevendo" | "conferindo" | "esperando" | "preparando" | "parada";
export interface Faixa { parte: Parte; de: number; ate: number }
export interface Relogio {
  inicio: number; fim: number;
  aberta: boolean;
  faixas: Faixa[];
  esperaRegistrada: boolean;
  vaga: [number, number][];
  juizes: [number, number][];
  repetidas: [number, number][];
}

type Intervalo = [number, number];
type Item = OrcaItem & { historico?: { em: string; para: string }[] };

const PROVA = /folha\.py\\?"? (fundo|aceite)|cvg loop|(ciclo|folha|fatia|fechar|fecha)[\w-]*\.sh|entrega\.py|vaga\.py|vitest|playwright|npm (run )?(test|build|typecheck|lint|ci)\b|\btsc\b|next build|pytest|bin\/test_|gh (pr checks|run )|statusCheck|db (reset|push|lint)|supabase (start|db)/i;
const CHK = [/playwright test[^|;&>\n]*/g, /vitest(?: run)?[^|;&>\n]*/g, /\bnpm (?:run )?test\b[^|;&>\n]*/g, /npm run typecheck|\btsc\b[^|;&>\n]*/g, /npm run build|next build/g, /npm run lint|eslint[^|;&>\n]*/g, /(?:fechar\d?|fecha[\w-]*|retoma[\w-]*)\.sh[^|;&>\n]*/g, /folha\.py\\?"? aceite[^|;&>\n]*|(?:fatia\d?|ciclo|folha)\.sh\\?"? aceite[^|;&>\n]*/g, /pytest[^|;&>\n]*|bin\/test_\w+\.py/g];
const MUDA = /git (commit|merge|apply|cherry-pick|rebase|switch|checkout|pull|reset|revert)|sed -i|cat >|tee |cp |mv |python3? - <<|perl -|entrega\.py|cvg loop|(ciclo|fatia\d?|folha)\.sh\\?"? (loop|c2|assina|bind)|npm (ci|install)|--update-snapshots/;
const RODA = /FUNDO=RODANDO|AINDA_RODANDO|rode de novo|ESPERANDO VAGA|SEM_VAGA|rc=75/;
const VAGA = /ESPERANDO VAGA|SEM_VAGA/;
// no Codex o patch também chega dentro de um comando
const PATCH = /\btools\.apply_patch\b|(?:^|[\n;&]\s*)apply_patch\b/;
const SHELL = new Set(["Bash", "Monitor", "exec", "exec_command", "shell"]);
const EDITA = new Set(["Edit", "Write", "MultiEdit", "NotebookEdit", "Agent", "Task", "apply_patch"]);

const MINUTO = 60_000;
const JUNTO = 10 * MINUTO;
const LETRAS = 6000;

/** Um comando ou uma edição da sessão. `fundo`: `ate` é a hora do aviso de fim; sem resposta, `ate` é null. */
interface Passo { de: number; ate: number | null; fundo: boolean; conferencia: boolean; vaga: boolean; chk: string | null; muda: boolean }
interface Resumo {
  pontos: number[]; // registros (event e usage), em ordem
  ativas: Intervalo[]; // registros próximos e chamadas abertas; o fundo entra depois, porque depende do item
  passos: Passo[];
}
interface Memoria { chave: string; despacho?: string | null; resumo?: Resumo }
const memorias = new WeakMap<Db, Map<number, Memoria>>();

/** Intervalos em ordem, os que se tocam viram um. */
function une(lista: Intervalo[]): Intervalo[] {
  const saida: Intervalo[] = [];
  for (const [de, ate] of [...lista].sort((a, b) => a[0] - b[0])) {
    const ultimo = saida.at(-1);
    if (ultimo && de <= ultimo[1]) ultimo[1] = Math.max(ultimo[1], ate);
    else saida.push([de, ate]);
  }
  return saida;
}

/** Intervalos cortados para dentro de [`de`, `ate`]; os que ficam vazios saem. */
const recorta = (lista: Intervalo[], de: number, ate: number): Intervalo[] =>
  lista.flatMap(([a, b]): Intervalo[] => (Math.max(a, de) < Math.min(b, ate) ? [[Math.max(a, de), Math.min(b, ate)]] : []));

/** `lista` sem os `furos` (em ordem e sem sobreposição). */
function menos(lista: Intervalo[], furos: Intervalo[]): Intervalo[] {
  return lista.flatMap(([de, ate]) => {
    const saida: Intervalo[] = [];
    let x = de;
    for (const [a, b] of furos) {
      if (b <= x || a >= ate) continue;
      if (a > x) saida.push([x, a]);
      x = b;
    }
    if (x < ate) saida.push([x, ate]);
    return saida;
  });
}

/** O comando de dentro do corpo da chamada; corpo cortado ou que não é JSON (Codex) também serve. */
function comandoDe(corpo: string): string {
  try {
    const v = JSON.parse(corpo) as { command?: unknown; cmd?: unknown };
    const c = v.command ?? v.cmd;
    return typeof c === "string" ? c : Array.isArray(c) ? c.join(" ") : corpo;
  } catch {
    const texto = /"(?:command|cmd)":\s*"((?:[^"\\]|\\.)*)/.exec(corpo)?.[1];
    if (texto === undefined) return corpo;
    try {
      return JSON.parse(`"${texto}"`) as string;
    } catch {
      return texto; // o corte caiu no meio de um escape
    }
  }
}

interface Linha { id: number; ts: string | null; type: string; name: string | null; ref: string | null; corpo: string | null }

/** Resume uma sessão: instantes dos registros, trechos ativos e passos de edição e de comando (ms). */
function resume(db: Db, id: number): Resumo {
  const nomes = [...SHELL].map((n) => `'${n}'`).join(", ");
  const linhas = db.raw.prepare(`SELECT id, ts, type, name, ref,
      CASE WHEN type = 'tool_call' AND name IN (${nomes}) THEN substr(body, 1, ${LETRAS})
           WHEN type = 'message' AND name = 'user' AND instr(body, '<task-notification>') > 0 THEN body END AS corpo
    FROM event WHERE run_id = ? ORDER BY id`).all(id) as unknown as Linha[];
  const usos = db.raw.prepare("SELECT ts FROM usage WHERE run_id = ?").all(id) as { ts: string | null }[];
  const pontos = [...linhas, ...usos].map((l) => Date.parse(l.ts ?? "")).filter((t) => !Number.isNaN(t)).sort((a, b) => a - b);

  const respostas = new Map<string, { id: number; ts: number }>();
  const avisos = new Map<string, number>();
  for (const l of linhas) {
    const ts = Date.parse(l.ts ?? "");
    if (Number.isNaN(ts)) continue;
    if (l.type === "tool_result" && l.ref !== null && !respostas.has(l.ref)) respostas.set(l.ref, { id: l.id, ts });
    if (l.type === "message" && l.corpo !== null)
      for (const [, ref] of l.corpo.matchAll(/<tool-use-id>([^<]+)<\/tool-use-id>/g)) if (!avisos.has(ref!)) avisos.set(ref!, ts);
  }

  const chamadas: Intervalo[] = [];
  const passos: Passo[] = [];
  const ler = new Map<number, Passo>(); // id da resposta → o comando cuja resposta importa
  for (const l of linhas) {
    const de = Date.parse(l.ts ?? "");
    if (l.type !== "tool_call" || Number.isNaN(de)) continue;
    const resposta = l.ref === null ? undefined : respostas.get(l.ref);
    const volta = resposta && resposta.ts >= de ? resposta.ts : null;
    if (volta !== null) chamadas.push([de, volta]);
    const nome = l.name ?? "";
    if (EDITA.has(nome)) passos.push({ de, ate: volta, fundo: false, conferencia: false, vaga: false, chk: null, muda: true });
    if (!SHELL.has(nome)) continue;
    const comando = comandoDe(l.corpo ?? "");
    const prova = PROVA.test(comando);
    const aviso = l.ref !== null && (nome === "Bash" || nome === "Monitor") && (prova || /\bsleep\b/.test(comando)) ? avisos.get(l.ref) : undefined;
    const fundo = aviso !== undefined && aviso >= de;
    const ate = fundo ? aviso : volta;
    const conferencia = fundo || prova || (ate !== null && ate - de >= MINUTO);
    const achados = CHK.flatMap((re) => comando.match(re) ?? []).map((t) => t.trim());
    const passo: Passo = { de, ate, fundo, conferencia, vaga: false, chk: achados.length ? [...new Set(achados)].sort().join("\n") : null, muda: MUDA.test(comando) || PATCH.test(comando) };
    passos.push(passo);
    if (resposta && (conferencia || passo.chk !== null)) ler.set(resposta.id, passo);
  }

  const ids = [...ler.keys()];
  for (let i = 0; i < ids.length; i += 500) {
    const lote = ids.slice(i, i + 500);
    const corpos = db.raw.prepare(`SELECT id, substr(body, 1, ${LETRAS}) AS corpo FROM event WHERE id IN (${lote.map(() => "?").join(",")})`).all(...lote) as { id: number; corpo: string | null }[];
    for (const { id: resposta, corpo } of corpos) {
      const passo = ler.get(resposta)!;
      passo.vaga = VAGA.test(corpo ?? "");
      if (RODA.test(corpo ?? "")) passo.chk = null;
    }
  }

  const proximos: Intervalo[] = pontos.slice(1).flatMap((t, i): Intervalo[] => (t - pontos[i]! <= JUNTO ? [[pontos[i]!, t]] : []));
  return { pontos, ativas: une([...proximos, ...chamadas]), passos: passos.sort((a, b) => a.de - b.de) };
}

/**
 * Memória das sessões em dia: as chaves (último registro e quantos são) saem de uma consulta; o que mudou é esquecido.
 * O id do despacho do 1º pedido é lido aqui, só das sessões novas ou mudadas.
 */
function lembra(db: Db): Map<number, Memoria> {
  const anterior = memorias.get(db);
  const atual = new Map<number, Memoria>();
  const chaves = db.raw.prepare(`SELECT run_id, group_concat(c) AS chave FROM (
      SELECT run_id, 'e' || MAX(id) || ':' || COUNT(*) AS c FROM event GROUP BY run_id
      UNION ALL SELECT run_id, 'u' || MAX(id) || ':' || COUNT(*) FROM usage GROUP BY run_id
    ) GROUP BY run_id`).all() as { run_id: number; chave: string }[];
  for (const { run_id, chave } of chaves) {
    const m = anterior?.get(run_id);
    atual.set(run_id, m?.chave === chave ? m : { chave });
  }
  const novas = [...atual].filter(([, m]) => m.despacho === undefined).map(([id]) => id);
  for (let i = 0; i < novas.length; i += 500) {
    const lote = novas.slice(i, i + 500);
    const pedidos = primeirosPedidos(db, lote);
    for (const id of lote) {
      const pedido = pedidos.get(id);
      atual.get(id)!.despacho = (pedido === undefined ? undefined : idDoDespacho(pedido)) ?? null;
    }
  }
  memorias.set(db, atual);
  return atual;
}

/** Cada `ref` fica com um item só: o de `startedAt` mais novo (sem horário perde); no empate, o número maior. */
function donosDosRefs(itens: Item[]): Map<string, number> {
  const donos = new Map<string, { numero: number; inicio: number }>();
  for (const item of itens)
    for (const d of item.dispatches) {
      const inicio = Date.parse(d.startedAt ?? "") || -Infinity;
      const dono = donos.get(d.ref);
      if (!dono || inicio > dono.inicio || (inicio === dono.inicio && item.number > dono.numero)) donos.set(d.ref, { numero: item.number, inicio });
    }
  return new Map([...donos].map(([ref, d]) => [ref, d.numero]));
}

/** Os trechos em que o item esteve no estado `para`; cada estado vale até o seguinte. */
function noEstado(item: Item, para: string, limite: number): Intervalo[] {
  const h = item.historico ?? [];
  return une(h.flatMap((x, i): Intervalo[] => (x.para === para ? [[Date.parse(x.em), i + 1 < h.length ? Date.parse(h[i + 1]!.em) : limite]] : [])));
}

/** Corta [inicio, fim] nas bordas das listas; cada pedaço leva a 1ª parte que o cobre. */
function emFaixas(inicio: number, fim: number, ordem: [Parte, Intervalo[]][]): Faixa[] {
  const listas = ordem.map(([parte, lista]) => ({ parte, lista: une(recorta(lista, inicio, fim)), i: 0 }));
  const cortes = [...new Set([inicio, fim, ...listas.flatMap((l) => l.lista.flat())])].sort((a, b) => a - b);
  /** Une faixas vizinhas da mesma parte. */
  const junta = (faixas: Faixa[]): Faixa[] => {
    const saida: Faixa[] = [];
    for (const f of faixas) {
      const ultima = saida.at(-1);
      if (ultima?.parte === f.parte) ultima.ate = f.ate;
      else saida.push({ ...f });
    }
    return saida;
  };
  const pedacos = cortes.slice(1).map((ate, n): Faixa => {
    const de = cortes[n]!;
    const achada = listas.find((l) => {
      while (l.i < l.lista.length && l.lista[l.i]![1] <= de) l.i++;
      return l.i < l.lista.length && l.lista[l.i]![0] <= de;
    });
    return { parte: achada?.parte ?? "parada", de, ate };
  });
  return junta(junta(pedacos).map((f) => (f.parte === "parada" && f.ate - f.de <= JUNTO ? { ...f, parte: "preparando" } : f)));
}

/** `comecos`: tarefa → hora da 1ª estimativa "antes" (B-7); sem ela, o começo é o de sempre. */
export function relogioPorTarefa(db: Db, agora: number, comecos: Map<number, number> = new Map()): Map<number, Relogio> {
  const saida = new Map<number, Relogio>();
  const meta = db.raw.prepare("SELECT value FROM meta WHERE key = 'orca'").get() as { value: string } | undefined;
  const itens: Item[] = meta ? ((JSON.parse(meta.value) as OrcaState).items ?? []) : [];
  if (!itens.length) return saida;

  const memoria = lembra(db);
  /** Resumo da sessão, calculado uma vez e guardado; vazio se ela não tem registro. */
  const resumo = (id: number): Resumo => {
    const m = memoria.get(id);
    if (!m) return { pontos: [], ativas: [], passos: [] };
    return (m.resumo ??= resume(db, id));
  };
  const donos = donosDosRefs(itens);
  const ids = new Set(itens.flatMap((i) => i.dispatches.flatMap((d) => [d.ref, d.latest])));
  const supervisorasDe = new Map<string, number[]>();
  const supervisoras = new Set<number>();
  for (const [id, m] of memoria)
    if (m.despacho && ids.has(m.despacho)) {
      supervisoras.add(id);
      const lista = supervisorasDe.get(m.despacho);
      if (lista) lista.push(id);
      else supervisorasDe.set(m.despacho, [id]);
    }

  const sessoes = db.raw.prepare("SELECT id, kind, role, papel FROM run").all() as { id: number; kind: string; role: string | null; papel: string | null }[];
  const fabrica = new Set(sessoes.filter((s) => s.kind === "fabrica_role").map((s) => s.id));
  const juiz = new Set(sessoes.filter((s) => s.role === "judge" || s.papel === "judge").map((s) => s.id));
  const arestas = new Map<number, number[]>();
  for (const e of db.raw.prepare("SELECT from_id, to_id FROM edge").all() as { from_id: number; to_id: number }[]) {
    const lista = arestas.get(e.from_id);
    if (lista) lista.push(e.to_id);
    else arestas.set(e.from_id, [e.to_id]);
  }
  /** Execuções alcançadas pelas raízes no grafo, sem as raízes, as supervisoras e as da Fábrica. */
  const alcancadas = (raizes: number[]): number[] => {
    const vistas = new Set(raizes);
    const fila = [...raizes];
    for (const de of fila)
      for (const para of arestas.get(de) ?? [])
        if (!vistas.has(para) && !supervisoras.has(para) && !fabrica.has(para)) {
          vistas.add(para);
          fila.push(para);
        }
    return fila.slice(raizes.length);
  };

  for (const item of itens) {
    const esperando = noEstado(item, "waiting", agora);
    const escrevendo: Intervalo[] = [], conferindo: Intervalo[] = [], preparando: Intervalo[] = [];
    const juizes: Intervalo[] = [], vaga: Intervalo[] = [], repetidas: Intervalo[] = [];
    const janelas: Intervalo[] = [];
    const registros: number[] = []; // das supervisoras, dentro das janelas
    const janelasDe = new Map<number, Intervalo[]>(); // supervisora → as janelas dela neste item
    let aberta = false;

    // 1ª passada: os despachos que valem hoje, cada um com o seu começo e o seu fim
    const achados = item.dispatches.flatMap((d): { sups: number[]; de: number; acerto: number | null }[] => {
      if (donos.get(d.ref) !== item.number || d.startedAt === null) return [];
      const sups = [...new Set([d.ref, d.latest].flatMap((id) => (id ? (supervisorasDe.get(id) ?? []) : [])))];
      const comeco = Math.min(Date.parse(d.startedAt), ...(d.latest && d.latest !== d.ref ? (supervisorasDe.get(d.ref) ?? []) : []).map((s) => resumo(s).pontos[0] ?? Infinity));
      const acerto = d.settledAt === null ? null : Date.parse(d.settledAt);
      const de = sups.reduce((menor, s) => Math.min(menor, resumo(s).pontos.find((t) => t >= comeco) ?? Infinity), Infinity);
      if (de === Infinity || (acerto !== null && de > acerto)) return [];
      return [{ sups, de, acerto }];
    });
    // B-7: com a estimativa "antes", valem só os despachos que chegam até a hora dela
    const combinado = comecos.get(item.number);
    const chegam = combinado === undefined ? [] : achados.filter((a) => a.acerto === null || a.acerto >= combinado);

    // 2ª passada: o que cada despacho conta
    for (const { sups, de, acerto } of chegam.length ? chegam : achados) {
      const outras = alcancadas(sups).filter((s) => (resumo(s).pontos[0] ?? -Infinity) >= de - MINUTO);
      const todas = [...sups, ...outras];
      const emAberto = acerto === null && item.status !== "done" && item.status !== "canceled";
      const ate = emAberto ? agora : todas.reduce((maior, s) => resumo(s).pontos.reduce((m, t) => (t <= (acerto ?? Infinity) && t > m ? t : m), maior), de);
      if (ate < de) continue;
      aberta ||= emAberto;
      janelas.push([de, ate]);

      for (const s of todas) {
        const r = resumo(s);
        const fundos = r.passos.flatMap((p): Intervalo[] => (p.fundo ? [[p.de, p.ate!]] : []));
        const ativas = recorta([...r.ativas, ...menos(fundos, esperando)], de, ate);
        vaga.push(...recorta(r.passos.flatMap((p): Intervalo[] => (p.vaga && p.ate !== null ? [[p.de, p.ate]] : [])), de, ate));
        if (!sups.includes(s)) {
          (juiz.has(s) ? juizes : escrevendo).push(...ativas);
          continue;
        }
        preparando.push(...ativas);
        const provas = r.passos.flatMap((p): Intervalo[] => (p.conferencia && p.ate !== null ? (p.fundo ? menos([[p.de, p.ate]], esperando) : [[p.de, p.ate]]) : []));
        conferindo.push(...recorta(provas, de, ate));
        for (const t of r.pontos) if (t >= de && t <= ate) registros.push(t); // sem `push(...)`: sessão longa estoura a pilha
        const lista = janelasDe.get(s);
        if (lista) lista.push([de, ate]);
        else janelasDe.set(s, [[de, ate]]);
      }
    }
    if (!janelas.length) continue;

    const inicio = Math.min(...(chegam.length ? [combinado!] : []), ...janelas.map((j) => j[0]));
    const ultimo = aberta ? agora : Math.max(...janelas.map((j) => j[1]));
    // B-1: tarefa concluída vai até a hora da conclusão, se ela for depois do último despacho (NaN não passa)
    const concluiu = item.status === "done" || item.status === "canceled" ? Date.parse(item.historico?.findLast((h) => h.para === item.status)?.em ?? "") : NaN;
    const fim = concluiu > ultimo ? concluiu : ultimo;

    // repetida: a mudança vale de qualquer hora da sessão; a conferência, só de dentro das janelas do item
    for (const [s, suas] of janelasDe) {
      const feitas = new Set<string>();
      for (const p of resumo(s).passos) {
        if (p.muda) feitas.clear();
        if (p.chk === null || p.ate === null || p.ate - p.de < 20_000 || !suas.some(([a, b]) => p.de >= a && p.de <= b)) continue;
        if (feitas.has(p.chk)) repetidas.push(...recorta([[p.de, p.ate]], inicio, ultimo));
        feitas.add(p.chk);
      }
    }

    // esperando: item em needs_you num vão de mais de 60 s sem registro da supervisora
    const marcas = [inicio, ...registros.sort((a, b) => a - b), fim];
    const vaos = marcas.slice(1).flatMap((t, i): Intervalo[] => (t - marcas[i]! > MINUTO ? [[marcas[i]!, t]] : []));
    const esperaDoDono = noEstado(item, "needs_you", fim).flatMap(([a, b]) => recorta(vaos, a, b));

    saida.set(item.number, {
      inicio,
      fim,
      aberta,
      faixas: emFaixas(inicio, fim, [["escrevendo", escrevendo], ["conferindo", [...conferindo, ...juizes]], ["esperando", esperaDoDono], ["preparando", preparando]]),
      esperaRegistrada: item.historico !== undefined,
      vaga: une(vaga),
      juizes: une(juizes),
      repetidas: une(repetidas),
    });
  }
  return saida;
}
