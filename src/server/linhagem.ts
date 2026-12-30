// Linhagem (tarefa 350): de onde vem cada tabela e cada coluna do banco do painel. O mapa é texto fixo, conferido por teste
// contra o esquema que `openDb` cria. Só dados e funções puras: não faz SQL e não lê linha de tabela.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

export type Lingua = { pt: string; es: string; en: string };
/** De onde vem a coluna: a tabela ou a fonte (`de`) e o arquivo que prova. Sem prova, `null`. */
export type Origem = { de: string; prova: string } | null;
/** A tabela `de` tem a coluna que aponta para a tabela `para`. */
export type Relacao = { de: string; coluna: string; para: string; prova: string };
/** O que vem de fora do banco: a fonte, o nome e o arquivo que a lê. */
export type Fonte = { id: string; nome: Lingua; prova: string };
export type Mapa = {
  tabelas: { nome: string; funcao: Lingua; colunas: { nome: string; origem: Origem }[] }[];
  relacoes: Relacao[];
  fontes: Fonte[];
};
export type Esquema = Record<string, string[]>;
/** O que a tela recebe: as tabelas com tipo e chave, lidos do esquema, e a origem de cada coluna, do mapa. */
export type TabelaTela = { nome: string; funcao: Lingua | null; colunas: { nome: string; tipo: string; pk: boolean; origem: Origem }[] };
export type DadosLinhagem = { tabelas: TabelaTela[]; relacoes: Relacao[]; fontes: Fonte[] };

const INGEST = "src/server/ingest.ts";
const DB = "src/server/db.ts";
const FABRICA = "src/server/adapters/fabrica.ts";
const CONVERSAS = "src/server/agile/conversas.ts";
const PAPEL = "src/server/papel.ts";
const DERIVE = "src/server/derive.ts";

/** Coluna sem origem comprovada. */
const n = (nome: string) => ({ nome, origem: null });
/** Coluna que vem das sessões de agente (Claude Code e Codex), lida e gravada em ingest.ts. */
const s = (nome: string) => ({ nome, origem: { de: "sessoes", prova: INGEST } });
/** Coluna que vem do registro da Fábrica. */
const f = (nome: string, prova = INGEST) => ({ nome, origem: { de: "fabrica", prova } });
/** Coluna que aponta para a execução (`run`), pela chave `run_id` gravada em ingest.ts. */
const r = (nome: string) => ({ nome, origem: { de: "run", prova: INGEST } });

export const MAPA: Mapa = {
  tabelas: [
    { nome: "run", funcao: { pt: "Cada execução: uma conversa de agente, uma sessão ou uma etapa da Fábrica.", es: "Cada ejecución: una conversación de agente, una sesión o una etapa de la Fábrica.", en: "Each run: an agent conversation, a session or a Factory step." },
      colunas: [n("id"), s("external_id"), s("source"), s("kind"), s("name"), s("title"), s("role"), s("project"), s("cwd"), s("branch"), f("task_id"), s("parent_ext"), s("tool_use_id"), s("billing"), s("observed_billing"), s("started_at"), s("ended_at"), s("start_path"), s("start_line"), s("start_read_at"), s("end_path"), s("end_line"), s("end_read_at"), f("outcome"), s("inferred"), s("src_path"), s("src_line"), s("read_at"), s("mtime"), s("origin_removed"), { nome: "papel", origem: { de: "edge", prova: PAPEL } }, { nome: "especialista", origem: { de: "edge", prova: DERIVE } }, f("catalogo", PAPEL), n("fontes"), f("declarado"), s("agente_aberto"), s("aberto_por")] },
    { nome: "event", funcao: { pt: "Cada acontecimento de uma execução: mensagem, chamada de ferramenta ou erro.", es: "Cada evento de una ejecución: mensaje, llamada de herramienta o error.", en: "Each event of a run: message, tool call or error." },
      colunas: [n("id"), r("run_id"), s("ts"), s("type"), s("name"), s("body"), s("truncated"), s("ref"), s("error"), s("mark"), s("src_path"), s("src_line"), s("read_at"), s("key")] },
    { nome: "usage", funcao: { pt: "Cada chamada ao modelo, com as quantidades de entrada, saída e cache.", es: "Cada llamada al modelo, con las cantidades de entrada, salida y caché.", en: "Each model call, with input, output and cache amounts." },
      colunas: [n("id"), s("source"), s("message_id"), r("run_id"), s("ts"), s("provider"), s("model"), s("input"), s("output"), s("cache_write_short"), s("cache_write_long"), s("cache_read"), s("reasoning"), s("speed"), s("geo"), s("effort"), s("request_id"), s("purpose"), s("src_path"), s("src_line"), s("read_at"), s("origins")] },
    { nome: "decision", funcao: { pt: "Cada decisão registrada numa execução: quem decidiu, o quê e por quê.", es: "Cada decisión registrada en una ejecución: quién decidió, qué y por qué.", en: "Each decision recorded in a run: who decided, what and why." },
      colunas: [n("id"), r("run_id"), f("task_id"), f("who"), f("what"), f("why"), f("evidence_ref"), f("ts"), f("src_path"), f("src_line"), f("read_at"), f("key")] },
    { nome: "judgment", funcao: { pt: "O veredito do juiz sobre cada execução da Fábrica.", es: "El veredicto del juez sobre cada ejecución de la Fábrica.", en: "The judge's verdict on each Factory run." },
      colunas: [r("run_id"), f("verdict"), f("passes"), f("judge_type", FABRICA), f("judge_temperature", FABRICA)] },
    { nome: "edge", funcao: { pt: "As ligações entre execuções: quem abriu quem.", es: "Los vínculos entre ejecuciones: quién abrió a quién.", en: "Links between runs: who started whom." },
      colunas: [r("from_id"), r("to_id"), n("kind"), n("evidence"), n("inferred"), n("origin"), s("origin_removed")] },
    { nome: "cost_state", funcao: { pt: "O custo que a própria fonte informa, por execução e modelo.", es: "El costo que informa la propia fuente, por ejecución y modelo.", en: "The cost the source reports itself, per run and model." },
      colunas: [r("run_id"), s("model"), s("input"), s("output"), s("cache_write"), s("cache_read"), n("cost_usd"), s("src_path"), s("src_line")] },
    { nome: "cursor", funcao: { pt: "Até onde o painel leu cada arquivo de origem.", es: "Hasta dónde leyó el panel cada archivo de origen.", en: "How far the dashboard has read each source file." },
      colunas: [s("path"), s("inode"), s("size"), s("mtime"), s("offset"), s("line"), s("state"), s("updated_at"), s("removed"), s("tail"), s("side")] },
    { nome: "ingest_issue", funcao: { pt: "Linhas de arquivo que o painel não conseguiu ler, com o motivo.", es: "Líneas de archivo que el panel no pudo leer, con el motivo.", en: "File lines the dashboard could not read, with the reason." },
      colunas: [s("path"), s("line"), s("reason"), s("ignored")] },
    { nome: "meta", funcao: { pt: "Pares de chave e valor com o estado do painel.", es: "Pares de clave y valor con el estado del panel.", en: "Key and value pairs with the dashboard's state." },
      colunas: [n("key"), n("value")] },
    { nome: "item_evento", funcao: { pt: "Cada acontecimento de uma tarefa do Orca: criada, comentada, mudou de situação.", es: "Cada evento de una tarea de Orca: creada, comentada, cambió de situación.", en: "Each event of an Orca task: created, commented, status changed." },
      colunas: ["item", "numero", "evento", "ordem", "em", "tipo", "quem", "dados"].map((nome) => ({ nome, origem: { de: "orca", prova: CONVERSAS } })) },
    { nome: "mudanca_situacao", funcao: { pt: "Cada mudança de situação de uma tarefa, para auditoria.", es: "Cada cambio de situación de una tarea, para auditoría.", en: "Each status change of a task, for audit." },
      colunas: ["item", "numero", "evento", "anterior", "nova", "em", "origem"].map((nome) => ({ nome, origem: { de: "item_evento", prova: DB } })) },
  ],
  relacoes: [
    { de: "event", coluna: "run_id", para: "run", prova: INGEST },
    { de: "usage", coluna: "run_id", para: "run", prova: INGEST },
    { de: "decision", coluna: "run_id", para: "run", prova: INGEST },
    { de: "judgment", coluna: "run_id", para: "run", prova: INGEST },
    { de: "edge", coluna: "from_id", para: "run", prova: INGEST },
    { de: "edge", coluna: "to_id", para: "run", prova: INGEST },
    { de: "cost_state", coluna: "run_id", para: "run", prova: INGEST },
    { de: "run", coluna: "parent_ext", para: "run", prova: INGEST },
    { de: "mudanca_situacao", coluna: "evento", para: "item_evento", prova: DB },
  ],
  fontes: [
    { id: "sessoes", nome: { pt: "Sessões de agentes (Claude Code e Codex)", es: "Sesiones de agentes (Claude Code y Codex)", en: "Agent sessions (Claude Code and Codex)" }, prova: INGEST },
    { id: "fabrica", nome: { pt: "Registro da Fábrica (factory/runs.jsonl)", es: "Registro de la Fábrica (factory/runs.jsonl)", en: "Factory log (factory/runs.jsonl)" }, prova: FABRICA },
    { id: "orca", nome: { pt: "Tarefas e histórico do Orca", es: "Tareas e historial de Orca", en: "Orca tasks and history" }, prova: "src/server/adapters/orca.ts" },
  ],
};

/** Junta o esquema lido (com tipo e chave) à origem do mapa. Tabela que o mapa não conhece sai sem descrição e sem origem. */
export function juntaEsquema(esquema: { nome: string; colunas: { nome: string; tipo: string; pk: boolean }[] }[], mapa: Mapa): TabelaTela[] {
  return esquema.map((tabela) => {
    const no = mapa.tabelas.find((x) => x.nome === tabela.nome);
    return {
      nome: tabela.nome,
      funcao: no?.funcao ?? null,
      colunas: tabela.colunas.map((c) => ({ ...c, origem: no?.colunas.find((x) => x.nome === c.nome)?.origem ?? null })),
    };
  });
}

/** Problemas entre o mapa e o esquema: tabela ou coluna que falta, que sobra ou que não existe, e prova que não existe ou não cita a coluna. Lista vazia quer dizer que bate. */
export function confereMapa(mapa: Mapa, esquema: Esquema, raiz: string): string[] {
  const problemas: string[] = [];
  const fontes = new Set(mapa.fontes.map((f) => f.id));
  /** Problemas de uma prova do mapa: arquivo que não existe ou não cita a coluna; vazio se está certa. */
  const provaDe = (rotulo: string, prova: string, coluna: string | null): string[] => {
    const caminho = join(raiz, prova);
    if (!existsSync(caminho)) return [`prova de ${rotulo} não existe: ${prova}`];
    if (coluna !== null && !readFileSync(caminho, "utf8").includes(coluna)) return [`prova de ${rotulo} não cita ${coluna}: ${prova}`];
    return [];
  };
  for (const nome of Object.keys(esquema)) if (!mapa.tabelas.some((t) => t.nome === nome)) problemas.push(`tabela ${nome} existe no banco e falta no mapa`);
  for (const tabela of mapa.tabelas) {
    const colunas = esquema[tabela.nome];
    if (!colunas) {
      problemas.push(`tabela ${tabela.nome} está no mapa e não existe no banco`);
      continue;
    }
    for (const c of colunas) if (!tabela.colunas.some((x) => x.nome === c)) problemas.push(`coluna ${tabela.nome}.${c} existe no banco e falta no mapa`);
    for (const c of tabela.colunas) {
      if (!colunas.includes(c.nome)) problemas.push(`coluna ${tabela.nome}.${c.nome} está no mapa e não existe no banco`);
      if (c.origem) {
        if (!(c.origem.de in esquema) && !fontes.has(c.origem.de)) problemas.push(`origem de ${tabela.nome}.${c.nome} aponta para ${c.origem.de}, que não existe`);
        problemas.push(...provaDe(`${tabela.nome}.${c.nome}`, c.origem.prova, c.nome));
      }
    }
  }
  for (const r of mapa.relacoes) {
    if (!esquema[r.de]?.includes(r.coluna)) problemas.push(`relação ${r.de}.${r.coluna} não existe no banco`);
    if (!(r.para in esquema)) problemas.push(`relação de ${r.de} aponta para a tabela ${r.para}, que não existe no banco`);
    problemas.push(...provaDe(`${r.de}.${r.coluna}`, r.prova, r.coluna));
  }
  for (const f of mapa.fontes) problemas.push(...provaDe(`fonte ${f.id}`, f.prova, null));
  return problemas;
}
