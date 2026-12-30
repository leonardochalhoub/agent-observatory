// F32: de onde vêm os dados do painel e em que estado está a leitura. Tudo sai do que a leitura já grava (cursor, meta, ingest_issue, usage, item_evento).
import { existsSync } from "node:fs";
import { orcaParadoDesde, type Aviso, type AvisoTipo, type Efeito, type Fonte, type FonteId, type Leitura, type Parte, type ParteId, type Situacao } from "../lib/fontes";
import type { OrcaState } from "./adapters/orca";
import type { Config } from "./config";
import type { Db } from "./db";
import { semPrecoCadastrado } from "./metrics";
import { redact } from "./redact";

/** Sem terminar uma volta há mais que isto, a leitura parou (a volta normal leva cerca de 1 s; com a máquina cheia, já levou 6 s). */
export const PARADA_MS = 120_000;
const EXEMPLOS = 10;

/** A hora da última volta terminada, quando ela tem mais de `PARADA_MS`; em dia ou sem volta nenhuma, `null`. */
export function leituraParada(db: Db, agora: Date): string | null {
  const ultima = (db.raw.prepare("SELECT value FROM meta WHERE key = 'last_ingest'").get() as { value: string } | undefined)?.value;
  const at = ultima ? (JSON.parse(ultima) as { at?: string }).at : undefined;
  return at && agora.getTime() - Date.parse(at) > PARADA_MS ? at : null;
}

const PARTES: [RegExp, FonteId, ParteId][] = [
  [/\/subagents\/model-calls\//, "claude", "chamadas"],
  [/\/subagents\//, "claude", "subagentes"],
  [/\/factory\/runs\.jsonl$/, "factory", "resultados"],
  [/\/cvg\/tasks\/T-[^/]*\.md$/, "factory", "contratos"],
  [/\/cvg\/\.taskspec\/acceptance\//, "factory", "aceites"],
  [/\/cvg\/receipts\//, "factory", "recibos"],
  [/\/cvg\/docs\/lessons\//, "factory", "licoes"],
  [/\/docs\/adr\//, "factory", "decisoes"],
];
const ORDEM: [FonteId, ParteId[]][] = [
  ["claude", ["conversas", "subagentes", "chamadas"]],
  ["codex", ["conversas"]],
  ["factory", ["resultados", "contratos", "aceites", "licoes", "recibos", "decisoes"]],
  ["orca", ["tarefas", "chats", "pastas", "comentarios"]],
];
/** Fonte e parte a que um arquivo lido pertence, pelo caminho; o que nenhuma regra reconhece conta como conversa do Claude Code. */
const parteDe = (path: string, codex: string[]): [FonteId, ParteId] => {
  if (codex.some((raiz) => path.startsWith(`${raiz}/`))) return ["codex", "conversas"];
  const achou = PARTES.find(([re]) => re.test(path));
  return achou ? [achou[1], achou[2]] : ["claude", "conversas"];
};

/** O mais recente de dois instantes ISO; `null` só quando os dois faltam. */
const maior = (a: string | null, b: string | null) => (a === null || (b !== null && b > a) ? b : a);
/** Converte milissegundos desde 1970 em texto ISO. */
const iso = (ms: number) => new Date(ms).toISOString();

/** Soma, por fonte e parte, arquivos, linhas, bytes e data mais recente dos cursores, e o total de apagados. */
function porArquivo(db: Db, config: Config) {
  const partes = new Map<string, Parte>();
  let apagados = 0;
  const cursores = db.raw.prepare("SELECT path, size, mtime, line, removed FROM cursor").all() as { path: string; size: number; mtime: number; line: number; removed: number }[];
  for (const c of cursores) {
    const [fonte, id] = parteDe(c.path, config.codex_roots);
    const chave = `${fonte} ${id}`;
    const p = partes.get(chave) ?? { id, quantos: 0, linhas: 0, bytes: 0, ultima: null };
    p.quantos++;
    p.linhas! += Number(c.line);
    p.bytes! += Math.max(0, Number(c.size));
    if (Number(c.mtime) > 0) p.ultima = maior(p.ultima, iso(Number(c.mtime)));
    partes.set(chave, p);
    apagados += Number(c.removed);
  }
  return { partes, apagados };
}

/** O Orca conta tarefas, chats e pastas da última cópia dele, e os comentários que estão no banco (`item_evento`). */
function doOrca(db: Db, orca: OrcaState | null): Parte[] {
  const itens = orca?.items ?? [];
  /** Monta uma parte do Orca: tem quantidade e data, sem linhas nem bytes (`null`). */
  const parte = (id: ParteId, quantos: number, ultima: string | null = null): Parte => ({ id, quantos, linhas: null, bytes: null, ultima });
  const comentarios = db.raw.prepare("SELECT count(*) AS n FROM item_evento WHERE tipo = 'commented'").get() as { n: number };
  return [
    parte("tarefas", itens.length, itens.reduce<string | null>((m, i) => maior(m, i.updatedAt ?? null), null)),
    parte("chats", Object.keys(orca?.chats ?? {}).length),
    parte("pastas", (orca?.worktrees ?? []).length),
    parte("comentarios", Number(comentarios.n)),
  ];
}

const DESCONHECIDO = /^tipo desconhecido( com consumo)?(?:: (.+))?$/;
/** Classifica o aviso de leitura pelo motivo: tipo novo, tipo com consumo, arquivo que não abriu, linha quebrada ou incoerente. */
const tipoDe = (motivo: string, ignorada: boolean): AvisoTipo => {
  const m = DESCONHECIDO.exec(motivo);
  if (m) return m[1] ? "consumo" : "novo";
  if (motivo.startsWith("falha ao ler o arquivo")) return "nao-abriu";
  return ignorada ? "quebrada" : "incoerente";
};

/** O que cada tipo de aviso faz com os números: consumo e arquivo que não abriu mexem; linha sem consumo não mexe; o resto pode ter tokens e o painel não sabe. */
const EFEITO: Record<AvisoTipo, Efeito> = { consumo: "mexe", "nao-abriu": "mexe", novo: "nao-mexe", quebrada: "sem-dado", incoerente: "sem-dado" };

/** O caminho sai sem a pasta pessoal (`/home/<quem>` vira `~`), depois da redação comum. */
const semPastaPessoal = (path: string) => redact(path).replace(/^\/(?:home|Users)\/[^/]+/, "~");

/** Um aviso por (tipo, nome do tipo), do mais grave ao menos; cada um com até dez exemplos. Linha antiga sem nome fica num grupo só. */
function avisos(db: Db): Aviso[] {
  const grupos = new Map<string, Aviso>();
  const motivos = db.raw.prepare("SELECT reason, ignored, count(*) AS n FROM ingest_issue GROUP BY reason, ignored").all() as { reason: string; ignored: number; n: number }[];
  for (const r of motivos) {
    const tipo = tipoDe(r.reason, Number(r.ignored) === 1);
    const nome = DESCONHECIDO.exec(r.reason)?.[2] ?? null;
    const id = nome === null ? tipo : `${tipo}:${nome}`;
    const a = grupos.get(id) ?? { id, tipo, nome, linhas: 0, desde: null, efeito: EFEITO[tipo], exemplos: [] };
    a.linhas += Number(r.n);
    if (a.exemplos.length < EXEMPLOS) {
      const exemplos = db.raw.prepare("SELECT path, line FROM ingest_issue WHERE reason = ? ORDER BY rowid DESC LIMIT ?").all(r.reason, EXEMPLOS - a.exemplos.length) as { path: string; line: number }[];
      for (const e of exemplos) a.exemplos.push({ arquivo: semPastaPessoal(e.path), linha: Number(e.line) });
    }
    grupos.set(id, a);
  }
  const peso: AvisoTipo[] = ["nao-abriu", "consumo", "incoerente", "quebrada", "novo"];
  return [...grupos.values()].sort((a, b) => peso.indexOf(a.tipo) - peso.indexOf(b.tipo) || b.linhas - a.linhas);
}

/** Estado da leitura das fontes em `agora`: o que há de cada fonte, avisos, consumo e situação da ingestão. */
export function leitura(db: Db, config: Config, agora: Date): Leitura {
  /** Valor gravado na tabela meta, ou `null` se a chave não existe. */
  const meta = (key: string) => (db.raw.prepare("SELECT value FROM meta WHERE key = ?").get(key) as { value: string } | undefined)?.value ?? null;
  const ultima = meta("last_ingest");
  const conferido = ultima ? ((JSON.parse(ultima) as { at?: string }).at ?? null) : null;
  const parada = leituraParada(db, agora);
  const orcaParado = orcaParadoDesde(meta("orca_error_since"), agora);
  const guardado = meta("orca");
  const { partes, apagados } = porArquivo(db, config);
  const orca = doOrca(db, guardado ? (JSON.parse(guardado) as OrcaState) : null);
  const raizes: Partial<Record<FonteId, string[]>> = { claude: [config.claude_projects], codex: config.codex_roots };
  const fontes = ORDEM.map(([id, ids]): Fonte => {
    const lista = id === "orca" ? orca : ids.map((p) => partes.get(`${id} ${p}`)).filter((p): p is Parte => p !== undefined);
    const sumiu = lista.length > 0 && !!raizes[id] && !raizes[id]!.some((r) => existsSync(r));
    // a linha do Orca conta só as tarefas; as de arquivo somam as partes
    const quantos = id === "orca" ? (lista.find((p) => p.id === "tarefas")?.quantos ?? 0) : lista.reduce((s, p) => s + p.quantos, 0);
    return { id, quantos, partes: lista, ultima: lista.reduce<string | null>((m, p) => maior(m, p.ultima), null), sumiu };
  });
  const arquivos = fontes.filter((f) => f.id !== "orca");
  const totalArquivos = arquivos.reduce((s, f) => s + f.quantos, 0);
  const dosArquivos = [...partes.values()];
  /** Soma linhas ou bytes das partes lidas de arquivo; o que falta conta zero. */
  const soma = (campo: "linhas" | "bytes") => dosArquivos.reduce((s, p) => s + (p[campo] ?? 0), 0);
  const uso = db.raw.prepare("SELECT count(*) AS n, min(ts) AS desde, sum(input IS NULL AND output IS NULL) AS sem FROM usage").get() as { n: number; desde: string | null; sem: number | null };
  const lista = avisos(db);
  const naoAbriu = lista.find((a) => a.tipo === "nao-abriu")?.linhas ?? 0;
  const novidade = fontes.reduce<string | null>((m, f) => maior(m, f.ultima), null);
  const sumida = fontes.find((f) => f.sumiu);
  // a ordem é a de gravidade: a primeira que bater é a situação
  const situacao: Situacao =
    parada !== null ? { tipo: "parada", desde: parada }
    : sumida ? { tipo: "sumiu", fonte: sumida.id }
    : naoAbriu > 0 ? { tipo: "nao-abriu", quantos: naoAbriu }
    : orcaParado !== null ? { tipo: "orca", desde: orcaParado }
    : totalArquivos === 0 ? { tipo: "vazio" }
    : conferido === null ? { tipo: "primeira", quantos: totalArquivos }
    : { tipo: "em-dia", quando: novidade };
  return {
    agora: agora.toISOString(),
    situacao,
    conferido,
    fontes,
    total: { arquivos: totalArquivos, bytes: soma("bytes"), linhas: soma("linhas"), chamadas: Number(uso.n), desde: uso.desde, apagados },
    avisos: lista,
    confianca: { semTokens: Number(uso.sem ?? 0), semPreco: semPrecoCadastrado(db) },
    // o Orca opcional: a chave só aparece quando a marca existe (sem ela, a resposta é a de sempre)
    ...(meta("orca_ausente") !== null ? { orcaAusente: true } : {}),
  };
}
