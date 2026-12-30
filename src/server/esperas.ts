// Tarefa 414: por que uma tarefa levou o tempo que levou. `esperasDe` é conta pura (não lê banco, disco nem relógio) e
// `esperasDaTarefa` só lê o banco; nenhuma devolve texto de nota, comando ou caminho. Instantes de entrada em ms.
import type { OrcaItem, OrcaState } from "./adapters/orca";
import { composicaoDaTarefa, type Trechos } from "./composicao";
import { juntaTrechos, type Trecho } from "./contas-tarefas";
import type { Db } from "./db";
import { tarefasDoOrca } from "./tarefas";

/** Os motivos, em ordem de prioridade: o trecho coberto por dois fica no primeiro. */
const MOTIVOS = ["agente", "conversa-com-bot", "pessoa", "pausa", "outra-tarefa", "vaga", "sem-motivo"] as const;

/** Por que o relógio andou. */
export type Motivo = (typeof MOTIVOS)[number];

/** Um pedaço da linha do tempo; `tarefa` só em `outra-tarefa`. */
export interface Intervalo {
  inicio: string;
  fim: string;
  motivo: Motivo;
  esperado: "agente" | "bot" | "pessoa" | "vaga" | "tarefa" | null;
  tarefa: number | null;
}

/** A sugestão para a maior causa registrada; `frase` vai sem preencher `{tempo}` e `{tarefa}`. */
export interface Melhoria {
  frase: string;
  ms: number;
  tarefa: number | null;
}

/** A análise de uma tarefa. */
export interface Esperas {
  tarefa: number;
  aberta: boolean;
  inicio: string | null;
  fim: string | null;
  totalMs: number | null;
  intervalos: Intervalo[];
  porMotivo: Record<Motivo, number>;
  causaMaior: Motivo | null;
  melhoria: Melhoria | null;
}

/** O que a conta recebe; `tarefas` são os números que existem. */
export interface EntradaDasEsperas {
  tarefa: number;
  inicio: number | null;
  fim: number | null;
  aberta: boolean;
  agentes: Trecho[];
  conversas: Trecho[];
  perguntas: Trecho[];
  vaga: Trecho[];
  mudancas: { em: string; para: string; nota?: string | null }[];
  tarefas: number[];
}

/** Um trecho com o motivo que um registro prova. */
interface Prova {
  de: number;
  ate: number;
  motivo: Motivo;
  tarefa: number | null;
}

const ESPERADO: Record<Motivo, Intervalo["esperado"]> = {
  agente: "agente",
  "conversa-com-bot": "bot",
  pessoa: "pessoa",
  pausa: null,
  "outra-tarefa": "tarefa",
  vaga: "vaga",
  "sem-motivo": null,
};

/** As causas que ganham frase de melhoria, na ordem de desempate. */
const FRASES = [
  ["pessoa", "Responda mais cedo ou junte as perguntas: a espera pela sua resposta tomou {tempo}."],
  ["pausa", "Retome ou cancele a tarefa pausada: a pausa pedida tomou {tempo}."],
  ["outra-tarefa", "Faça antes a tarefa {tarefa} ou separe a parte que não depende dela: a espera por ela tomou {tempo}."],
  ["vaga", "Rode menos ao mesmo tempo ou abra mais vagas: a espera por vaga tomou {tempo}."],
] as const;

const PAUSA = /^\s*(?:pausad[oa](?![a-zà-ú])|parad[oa](?![a-zà-ú])[^.;!?]*?(?<![a-zà-ú])(?:a (?:seu )?pedido|por voc[eê])(?![a-zà-ú]))/i;
const COMECA_PARADA = /^\s*(?:paus|parad)/i;
const PESSOA = /\b(?:espera|esperando|aguarda|aguardando)\s+(?:(?:o|a)\s+)?(?:dono|resposta|decisão|nota|voc[eê]|sua|seu)(?![a-zà-ú])/i;
const FORMAS = [
  /\b(?:espera|esperando|aguarda|aguardando)\s+(?:a|o|as|os)\s+#?(\d+)\b(?![./]\d)/gi,
  /\b(?:espera|esperando|aguarda|aguardando|quando|depois d[ao])\b[^.;]{0,80}?\b(?:tarefa|item)\s+#?(\d+)\b/gi,
  /\b(?:espera|esperando|aguarda|aguardando)\b[^.;]{0,60}?\((\d{2,4})\)/gi,
  /\b(?:quando\s+a|depois\s+d(?:a|ela))\s+#?(\d+)\b(?![./]\d)/gi,
];
const AVISA = /\bme (?:avisa|acorda)\b/i;
const CITADA = /\b(?:tarefa|item)\s+#?(\d+)\b/gi;

const VAGA = /^(?:ESPERANDO VAGA|SEM_VAGA|FUNDO=SEM_VAGA)/m;

/** A tarefa que a nota diz esperar; sem prova, `null`. */
function esperada(nota: string, propria: number, existentes: number[]): number | null {
  if (PESSOA.test(nota) || COMECA_PARADA.test(nota)) return null;
  /** Os números que a forma acha e que são de outra tarefa existente. */
  const validos = (forma: RegExp) => [...nota.matchAll(forma)].map((m) => Number(m[1])).filter((n) => n !== propria && existentes.includes(n));
  for (const forma of FORMAS) {
    const [primeiro] = validos(forma);
    if (primeiro !== undefined) return primeiro;
  }
  const citadas = new Set(AVISA.test(nota) ? validos(CITADA) : []);
  return citadas.size === 1 ? [...citadas][0]! : null;
}

/** O que as mudanças de situação provam; cada situação vale até a seguinte, e a última até o `fim`. Instante inválido é ignorado. */
function provasDasMudancas(entrada: EntradaDasEsperas, fim: number): Prova[] {
  const validas = entrada.mudancas
    .map((m) => ({ ...m, ms: Date.parse(m.em) }))
    .filter((m) => Number.isFinite(m.ms))
    .sort((a, b) => a.ms - b.ms);
  return validas.flatMap((m, i): Prova[] => {
    const trecho = { de: m.ms, ate: validas[i + 1]?.ms ?? fim };
    if (m.para === "needs_you") return [{ ...trecho, motivo: "pessoa", tarefa: null }];
    if (m.para !== "waiting" || !m.nota) return [];
    if (PAUSA.test(m.nota)) return [{ ...trecho, motivo: "pausa", tarefa: null }];
    const tarefa = esperada(m.nota, entrada.tarefa, entrada.tarefas);
    return tarefa === null ? [] : [{ ...trecho, motivo: "outra-tarefa", tarefa }];
  });
}

/** Reparte o relógio entre os motivos, sem buraco nem sobreposição; vizinhos de mesmo motivo e tarefa viram um. */
function reparte(provas: Prova[], inicio: number, fim: number): Prova[] {
  const emOrdem = [...provas].sort((a, b) => MOTIVOS.indexOf(a.motivo) - MOTIVOS.indexOf(b.motivo));
  const cortes = [...new Set([inicio, fim, ...provas.flatMap((p) => [p.de, p.ate])])]
    .filter((t) => t >= inicio && t <= fim)
    .sort((a, b) => a - b);
  const linha: Prova[] = [];
  for (let i = 1; i < cortes.length; i++) {
    const de = cortes[i - 1]!;
    const ate = cortes[i]!;
    const dona = emOrdem.find((p) => p.de <= de && p.ate >= ate);
    const motivo = dona?.motivo ?? "sem-motivo";
    const tarefa = dona?.tarefa ?? null;
    const anterior = linha.at(-1);
    if (anterior && anterior.motivo === motivo && anterior.tarefa === tarefa) anterior.ate = ate;
    else linha.push({ de, ate, motivo, tarefa });
  }
  return linha;
}

/** A frase para a maior causa registrada; sem nenhuma com tempo, `null`. */
function melhoriaDe(linha: Prova[], porMotivo: Record<Motivo, number>): Melhoria | null {
  let maior: (typeof FRASES)[number] | null = null;
  for (const causa of FRASES) if (porMotivo[causa[0]] > (maior ? porMotivo[maior[0]] : 0)) maior = causa;
  if (!maior) return null;
  const [motivo, frase] = maior;
  const porTarefa = new Map<number, number>();
  if (motivo === "outra-tarefa")
    for (const p of linha) if (p.motivo === motivo && p.tarefa !== null) porTarefa.set(p.tarefa, (porTarefa.get(p.tarefa) ?? 0) + p.ate - p.de);
  const tarefa = [...porTarefa].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
  return { frase, ms: porMotivo[motivo], tarefa };
}

/** A linha do tempo de uma tarefa, o total por motivo, a causa maior e a melhoria. */
export function esperasDe(entrada: EntradaDasEsperas): Esperas {
  const { inicio, fim } = entrada;
  /** O instante em ISO; sem instante válido, `null`. */
  const iso = (ms: number | null) => (ms !== null && Number.isFinite(ms) ? new Date(ms).toISOString() : null);
  const porMotivo = Object.fromEntries(MOTIVOS.map((m) => [m, 0])) as Record<Motivo, number>;
  const base = { tarefa: entrada.tarefa, aberta: entrada.aberta, inicio: iso(inicio), fim: iso(fim), porMotivo };
  if (inicio === null || fim === null || base.inicio === null || base.fim === null || fim < inicio)
    return { ...base, totalMs: null, intervalos: [], causaMaior: null, melhoria: null };

  /** Os trechos recebidos como prova de um motivo. */
  const de = (trechos: Trecho[], motivo: Motivo): Prova[] => trechos.map(([a, b]) => ({ de: a, ate: b, motivo, tarefa: null }));
  /** Descarta o trecho com instante inválido ou invertido. */
  const validos = (trechos: Trecho[]) => trechos.filter(([a, b]) => Number.isFinite(a) && Number.isFinite(b) && b >= a);
  const linha = reparte(
    [
      // os agentes juntam como em `composicao.ts`, para o total ser o mesmo de lá
      ...de(juntaTrechos(validos(entrada.agentes)), "agente"),
      ...de(validos(entrada.conversas), "conversa-com-bot"),
      ...de(validos(entrada.perguntas), "pessoa"),
      ...de(validos(entrada.vaga), "vaga"),
      ...provasDasMudancas(entrada, fim),
    ],
    inicio,
    fim,
  );
  for (const p of linha) porMotivo[p.motivo] += p.ate - p.de;

  let causaMaior: Motivo | null = null;
  for (const m of MOTIVOS)
    if (m !== "agente" && m !== "conversa-com-bot" && porMotivo[m] > (causaMaior ? porMotivo[causaMaior] : 0)) causaMaior = m;

  return {
    ...base,
    totalMs: fim - inicio,
    intervalos: linha.map((p) => ({ inicio: iso(p.de)!, fim: iso(p.ate)!, motivo: p.motivo, esperado: ESPERADO[p.motivo], tarefa: p.tarefa })),
    causaMaior,
    melhoria: melhoriaDe(linha, porMotivo),
  };
}

/**
 * Os trechos de espera por vaga dos registros de UMA execução, em ordem: da chamada cuja resposta diz que faltou vaga
 * até o primeiro registro depois da resposta (sem ele, até a resposta). Sem a chamada ou sem hora, não há trecho.
 */
export function trechosDeVaga(eventos: { ts: string | null; type: string; ref: string | null; body: string | null }[]): Trecho[] {
  /** A hora do registro em ms; sem hora válida, `NaN`. */
  const hora = (e: { ts: string | null } | undefined) => Date.parse(e?.ts ?? "");
  const chamadas = new Map<string, number>();
  return eventos.flatMap((e, i): Trecho[] => {
    if (e.ref === null) return [];
    if (e.type === "tool_call") chamadas.set(e.ref, hora(e));
    if (e.type !== "tool_result" || !VAGA.test(e.body ?? "")) return [];
    const de = chamadas.get(e.ref) ?? NaN;
    const depois = hora(eventos.slice(i + 1).find((x) => Number.isFinite(hora(x))));
    const ate = Number.isFinite(depois) ? depois : hora(e);
    return Number.isFinite(de) && ate >= de ? [[de, ate]] : [];
  });
}

/** As mudanças de situação do item: as de `item_evento`; sem nenhuma, as do histórico que veio com o item. */
function mudancasDoItem(db: Db, item: OrcaItem): EntradaDasEsperas["mudancas"] {
  const linhas = db.raw
    .prepare(
      `SELECT em, COALESCE(json_extract(dados, '$.to'), json_extract(dados, '$.status')) AS para, json_extract(dados, '$.note') AS nota
       FROM item_evento WHERE item = ? AND tipo IN ('status', 'made') AND json_valid(dados) ORDER BY ordem`,
    )
    .all(item.uid) as { em: string; para: unknown; nota: unknown }[];
  const lidas = linhas.flatMap((l) => (typeof l.para === "string" ? [{ em: l.em, para: l.para, nota: typeof l.nota === "string" ? l.nota : null }] : []));
  return lidas.length ? lidas : (item.historico ?? []);
}

/** Os trechos de espera por vaga das execuções; o histórico só é lido das que têm um resultado citando a falta de vaga. */
function vagaDasExecucoes(db: Db, ids: number[]): Trecho[] {
  if (!ids.length) return [];
  const comVaga = db.raw
    .prepare(
      `SELECT DISTINCT run_id FROM event WHERE run_id IN (${ids.map(() => "?").join(",")}) AND type = 'tool_result'
       AND (instr(body, 'ESPERANDO VAGA') > 0 OR instr(body, 'SEM_VAGA') > 0)`,
    )
    .all(...ids) as { run_id: number }[];
  const eventos = db.raw.prepare("SELECT ts, type, ref, CASE WHEN type = 'tool_result' THEN body END AS body FROM event WHERE run_id = ? ORDER BY id");
  return comVaga.flatMap((r) => trechosDeVaga(eventos.all(r.run_id) as Parameters<typeof trechosDeVaga>[0]));
}

/** A análise de esperas de uma tarefa do banco, até `agora`; número desconhecido, `null`. Só lê. */
export function esperasDaTarefa(db: Db, numero: number, agora: number): Esperas | null {
  let repartidos: Trechos | undefined;
  const composicao = composicaoDaTarefa(db, numero, agora, (t) => (repartidos = t));
  if (!composicao || !repartidos) return null;
  const tarefas = tarefasDoOrca(db, agora);
  const meta = db.raw.prepare("SELECT value FROM meta WHERE key = 'orca'").get() as { value: string } | undefined;
  const item = meta ? (JSON.parse(meta.value) as OrcaState).items?.find((i) => i.number === numero) : undefined;
  const { relogio } = composicao;
  const { agentes, ...conversas } = repartidos.intervalos;
  return esperasDe({
    tarefa: numero,
    inicio: relogio.inicio === null ? null : Date.parse(relogio.inicio),
    fim: relogio.fim === null ? null : Date.parse(relogio.fim),
    aberta: relogio.aberta,
    agentes,
    conversas: Object.values(conversas).flat(),
    perguntas: repartidos.perguntas,
    vaga: vagaDasExecucoes(db, tarefas.find((t) => t.numero === numero)?.execucoes ?? []),
    mudancas: item ? mudancasDoItem(db, item) : [],
    tarefas: tarefas.map((t) => t.numero),
  });
}
