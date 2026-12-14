// Papel e especialista de cada agente, só por fonte estruturada. Puro (sem I/O): usado no servidor e no cliente.
// Tabela de prioridade: cada valor pega a fonte de menor número que tiver valor; sem nenhuma, não declarado.

export type Papel = "supervisor" | "worker" | "juiz" | "executor" | "subagente";
export type Fonte = "1" | "2" | "3" | "4";
export type Catalogo = "AgentSpec" | "Mirante" | "embutido do Claude Code" | "Converge/Fábrica" | "outro";

/** Entrada de `factory/runs.jsonl` (campo `agentes` do medidor), gravada em `run.declarado`. */
export interface Declarado {
  papel: string;
  especialista: string;
  nome?: string;
}

/** O que a ingestão sabe de uma execução. `subagentType` vem da chamada Agent/Task do pai. */
export interface Entrada {
  kind: "main" | "subagent" | "bot" | "fabrica_role";
  source: string;
  role: string | null;
  name: string | null;
  subagentType: string | null;
  declarado: Declarado[] | null;
}

export interface Candidatos {
  papel: Partial<Record<Fonte, Papel>>;
  especialista: Partial<Record<Fonte, string>>;
}

export interface Resolvido {
  papel: Papel | null;
  papelFonte: Fonte | null;
  especialista: string | null;
  especialistaFonte: Fonte | null;
  catalogo: Catalogo | null;
}

const FONTES: Fonte[] = ["1", "2", "3", "4"];

/** Uma frase por fonte: é o texto da janela "ver a fonte". */
export const TEXTO_FONTE: Record<Fonte, string> = {
  "1": "subagent_type da chamada Agent ou Task do transcript do pai, casada pelo id do subagente",
  "2": "papel registrado pelo Converge e pela Fábrica (supervisor, executor ou juiz)",
  "3": "registro de agentes do factory/runs.jsonl, no papel de mesmo nome",
  "4": "role gravado no banco: nome do bot do Orca ou subagente sem chamada do pai",
};

const EMBUTIDOS = new Set(["general-purpose", "Explore", "Plan", "statusline-setup", "claude-code-guide", "web-fetch"]);
const FABRICA_PAPEL: Record<string, Papel> = { supervisor: "supervisor", executor: "executor", judge: "juiz" };
/** papel do medidor (factory/runs.jsonl) que corresponde a cada papel da execução */
const DECLARADO_PAPEL: Record<string, string> = { supervisor: "supervisor", executor: "worker", judge: "juiz" };

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const filled = (v: string | null) => (v !== null && v.trim() !== "" ? v : null);

/** Catálogo de origem: pelo nome, ou pela fonte quando a fonte já diz (avaliador da Fábrica). */
export function catalogOf(valor: string, fonte: Fonte): Catalogo {
  if (fonte === "2" && valor.startsWith("avaliador ")) return "Converge/Fábrica";
  if (valor.startsWith("agentspec:")) return "AgentSpec";
  if (valor === "claude-best-practices-specialist") return "Mirante";
  if (EMBUTIDOS.has(valor)) return "embutido do Claude Code";
  return "outro";
}

/** Valores de cada fonte que a entrada sustenta. Nada sai de texto livre. */
export function candidatos(e: Entrada): Candidatos {
  const papel: Candidatos["papel"] = {};
  const especialista: Candidatos["especialista"] = {};
  const role = filled(e.role);
  if (e.kind === "subagent") {
    const tipo = filled(e.subagentType);
    if (tipo) {
      papel["1"] = "subagente";
      especialista["1"] = tipo;
    }
    papel["4"] = "subagente";
    if (role) especialista["4"] = role;
  } else if (e.kind === "bot") {
    papel["4"] = "worker";
    if (role) especialista["4"] = role;
  } else if (e.kind === "main" && role && FABRICA_PAPEL[role]) {
    // juiz do Codex vem com role "judge" gravado no banco, sem texto livre: papel da fonte 4
    papel["4"] = FABRICA_PAPEL[role];
  } else if (e.kind === "fabrica_role" && role) {
    if (FABRICA_PAPEL[role]) papel["2"] = FABRICA_PAPEL[role];
    const nome = filled(e.name);
    if (role === "judge" && nome) especialista["2"] = `avaliador ${capitalize(nome)}`;
    const alvo = DECLARADO_PAPEL[role];
    const hit = e.declarado?.find((d) => d.papel === alvo);
    if (hit) especialista["3"] = hit.especialista;
  }
  return { papel, especialista };
}

const first = <V>(m: Partial<Record<Fonte, V>>): { valor: V; fonte: Fonte } | undefined => {
  const fonte = FONTES.find((f) => m[f] !== undefined);
  return fonte === undefined ? undefined : { valor: m[fonte] as V, fonte };
};

/** Escolhe por fonte (a de menor número) e deriva o catálogo do especialista. */
export function resolve(c: Candidatos): Resolvido {
  const p = first(c.papel);
  const e = first(c.especialista);
  return {
    papel: p?.valor ?? null,
    papelFonte: p?.fonte ?? null,
    especialista: e?.valor ?? null,
    especialistaFonte: e?.fonte ?? null,
    catalogo: e ? catalogOf(e.valor, e.fonte) : null,
  };
}

export const papelRotulo = (papel: Papel | null): string => papel ?? "não declarado";

export function especialistaRotulo(r: { especialista: string | null; catalogo: Catalogo | null }): string {
  if (!r.especialista) return "não declarado";
  return r.catalogo ? `${r.especialista} (${r.catalogo})` : r.especialista;
}
