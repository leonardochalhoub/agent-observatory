// F32: de onde vêm os dados do painel e em que estado está a leitura. Tudo sai do que a leitura já grava (cursor, meta, ingest_issue, usage).
import { existsSync } from "node:fs";
import type { Aviso, AvisoTipo, Fonte, FonteId, Leitura, Parte, ParteId, Situacao } from "@/lib/fontes";
import type { OrcaState } from "./adapters/orca";
import type { Config } from "./config";
import type { Db } from "./db";
import { semPrecoCadastrado } from "./metrics";
import { redact } from "./redact";

/** Sem terminar uma volta há mais que isto, a leitura parou (a volta normal leva cerca de 1 s; com a máquina cheia, já levou 6 s). */
export const PARADA_MS = 120_000;
const EXEMPLOS = 10;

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
  ["orca", ["tarefas", "chats", "pastas"]],
];
const parteDe = (path: string, codex: string[]): [FonteId, ParteId] => {
  if (codex.some((raiz) => path.startsWith(`${raiz}/`))) return ["codex", "conversas"];
  const achou = PARTES.find(([re]) => re.test(path));
  return achou ? [achou[1], achou[2]] : ["claude", "conversas"];
};

const maior = (a: string | null, b: string | null) => (a === null || (b !== null && b > a) ? b : a);
const iso = (ms: number) => new Date(ms).toISOString();

function porArquivo(db: Db, config: Config) {
  const partes = new Map<string, Parte>();
  let apagados = 0;
  for (const c of db.raw.prepare("SELECT path, size, mtime, line, removed FROM cursor").all() as any[]) {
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

function doOrca(orca: OrcaState | null): Parte[] {
  const itens = orca?.items ?? [];
  const parte = (id: ParteId, quantos: number, ultima: string | null = null): Parte => ({ id, quantos, linhas: null, bytes: null, ultima });
  return [
    parte("tarefas", itens.length, itens.reduce<string | null>((m, i) => maior(m, i.updatedAt ?? null), null)),
    parte("chats", Object.keys(orca?.chats ?? {}).length),
    parte("pastas", (orca?.worktrees ?? []).length),
  ];
}

const DESCONHECIDO = /^tipo desconhecido( com consumo)?(?:: (.+))?$/;
const tipoDe = (motivo: string, ignorada: boolean): AvisoTipo => {
  const m = DESCONHECIDO.exec(motivo);
  if (m) return m[1] ? "consumo" : "novo";
  if (motivo.startsWith("falha ao ler o arquivo")) return "nao-abriu";
  return ignorada ? "quebrada" : "incoerente";
};

/** Um aviso por motivo, do mais grave ao menos; os exemplos vão com o nome curto do arquivo, sem o caminho. */
function avisos(db: Db): Aviso[] {
  const grupos = new Map<string, Aviso>();
  for (const r of db.raw.prepare("SELECT reason, ignored, count(*) AS n FROM ingest_issue GROUP BY reason, ignored").all() as any[]) {
    const tipo = tipoDe(r.reason, Number(r.ignored) === 1);
    const nome = DESCONHECIDO.exec(r.reason)?.[2] ?? null;
    const id = nome === null ? tipo : `${tipo}:${nome}`;
    const a = grupos.get(id) ?? { id, tipo, nome, linhas: 0, desde: null, exemplos: [] };
    a.linhas += Number(r.n);
    if (a.exemplos.length < EXEMPLOS)
      for (const e of db.raw.prepare("SELECT path, line FROM ingest_issue WHERE reason = ? ORDER BY rowid DESC LIMIT ?").all(r.reason, EXEMPLOS - a.exemplos.length) as any[])
        a.exemplos.push({ arquivo: redact(String(e.path)), linha: Number(e.line) });
    grupos.set(id, a);
  }
  const peso: AvisoTipo[] = ["nao-abriu", "consumo", "incoerente", "quebrada", "novo"];
  return [...grupos.values()].sort((a, b) => peso.indexOf(a.tipo) - peso.indexOf(b.tipo) || b.linhas - a.linhas);
}

export function leitura(db: Db, config: Config, agora: Date): Leitura {
  const meta = (key: string) => (db.raw.prepare("SELECT value FROM meta WHERE key = ?").get(key) as { value: string } | undefined)?.value ?? null;
  const ultima = meta("last_ingest");
  const conferido = ultima ? ((JSON.parse(ultima) as { at?: string }).at ?? null) : null;
  const orcaDesde = meta("orca_error_since");
  const guardado = meta("orca");
  const { partes, apagados } = porArquivo(db, config);
  const orca = doOrca(guardado ? (JSON.parse(guardado) as OrcaState) : null);
  const raizes: Partial<Record<FonteId, string[]>> = { claude: [config.claude_projects], codex: config.codex_roots };
  const fontes = ORDEM.map(([id, ids]): Fonte => {
    const lista = id === "orca" ? orca : ids.map((p) => partes.get(`${id} ${p}`)).filter((p): p is Parte => p !== undefined);
    const sumiu = lista.length > 0 && !!raizes[id] && !raizes[id]!.some((r) => existsSync(r));
    return { id, partes: lista, ultima: lista.reduce<string | null>((m, p) => maior(m, p.ultima), null), sumiu };
  });
  const dosArquivos = [...partes.values()];
  const soma = (campo: "quantos" | "linhas" | "bytes") => dosArquivos.reduce((s, p) => s + (p[campo] ?? 0), 0);
  const uso = db.raw.prepare("SELECT count(*) AS n, min(ts) AS desde, sum(input IS NULL AND output IS NULL) AS sem FROM usage").get() as { n: number; desde: string | null; sem: number | null };
  const lista = avisos(db);
  const naoAbriu = lista.find((a) => a.tipo === "nao-abriu")?.linhas ?? 0;
  const novidade = fontes.reduce<string | null>((m, f) => maior(m, f.ultima), null);
  const sumida = fontes.find((f) => f.sumiu);
  const situacao: Situacao =
    conferido === null
      ? dosArquivos.length ? { tipo: "primeira", quantos: soma("quantos") } : { tipo: "vazio" }
      : agora.getTime() - Date.parse(conferido) > PARADA_MS ? { tipo: "parada", desde: conferido }
      : sumida ? { tipo: "sumiu", fonte: sumida.id }
      : naoAbriu ? { tipo: "nao-abriu", quantos: naoAbriu }
      : orcaDesde ? { tipo: "orca", desde: orcaDesde }
      : dosArquivos.length ? { tipo: "em-dia", quando: novidade } : { tipo: "vazio" };
  return {
    agora: agora.toISOString(),
    situacao,
    conferido,
    fontes,
    total: { arquivos: soma("quantos"), bytes: soma("bytes"), linhas: soma("linhas"), chamadas: Number(uso.n), desde: uso.desde, apagados },
    avisos: lista,
    confianca: { semTokens: Number(uso.sem ?? 0), semPreco: semPrecoCadastrado(db) },
  };
}
