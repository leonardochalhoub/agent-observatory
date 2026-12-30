// Papel (posição na árvore) e especialista (só por fonte estruturada) de cada agente. Puro (sem I/O): usado no servidor e no cliente.
// Especialista, tabela de prioridade: cada valor pega a fonte de menor número que tiver valor; sem nenhuma, a tela diz o que a sessão é (`semEspecialistaTexto`).
import { type Chave, t, traduz } from "./idioma";

export type Papel = "supervisor" | "worker" | "sub-worker" | "agente" | "executor" | "juiz";
export type Fonte = "0" | "1" | "2" | "3" | "4" | "5" | "6";
export type Catalogo = "AgentSpec" | "Fábrica" | "embutido do Claude Code" | "Converge/Fábrica" | "outro";

/** O papel como o FinOps o escreve (chave da tabela). Executor conta como WORKER. */
export const NOME_DO_PAPEL: Record<Papel, Chave> = { supervisor: "SUPERVISOR", worker: "WORKER", executor: "WORKER", "sub-worker": "SUB-WORKER", juiz: "JUIZ", agente: "Agente" };

/** O papel como a tela escreve; papel que o painel não conhece sai como veio. */
export const papelNaTela = (papel: Papel): string => (NOME_DO_PAPEL[papel] ? t(NOME_DO_PAPEL[papel]) : papel);

/** Entrada de `factory/runs.jsonl` (campo `agentes` do medidor), gravada em `run.declarado`. */
export interface Declarado {
  papel: string;
  especialista: string;
  nome?: string;
  /** tipo do juiz (`codigo` ou `fidelidade`) quando o registro o declara; sem ele, vale a ordem */
  tipo?: string;
}

/** Tipo de juiz: código e SQL, ou fidelidade dos números (o pedido do juiz de fidelidade traz a linha `Judge type: ...`). */
export type Tipo = "codigo" | "fidelidade";
export const TIPO_JUIZ: Record<Tipo, string> = { codigo: "juiz de código e SQL", fidelidade: "juiz de fidelidade dos números" };

/** Tipo do juiz pelo pedido dele: fidelidade quando uma linha do pedido começa com a marca; senão, código. */
export function tipoDoPedido(pedido: string): Tipo {
  return /^Judge type: FIDELITY OF THE NUMBERS/m.test(pedido) ? "fidelidade" : "codigo";
}

const CONTA_DO_TIPO: Record<Tipo, Chave> = { codigo: "{n} de código e SQL", fidelidade: "{n} de fidelidade dos números" };

/** Contagem por tipo dos juízes do grupo, na ordem de `TIPO_JUIZ`; juiz sem tipo não entra. */
export function tiposDoGrupo(membros: { judgment?: { judgeType?: string | null } | null }[]): string[] {
  return (Object.keys(TIPO_JUIZ) as Tipo[]).flatMap((k) => {
    const n = membros.filter((m) => m.judgment?.judgeType === TIPO_JUIZ[k]).length;
    return n ? [t(CONTA_DO_TIPO[k], { n })] : [];
  });
}

const JUIZ_DO_TIPO: Record<Tipo, Chave> = { codigo: "JUIZ de código e SQL", fidelidade: "JUIZ de fidelidade dos números" };

/** Tipo do juiz na tela: o tipo conhecido sai no idioma; vazio vira "tipo não registrado"; tipo que o banco não conhece sai como veio. */
export function tipoDoJuiz(tipo: string | null | undefined): string {
  if (!tipo) return t("JUIZ (tipo não registrado)");
  const conhecido = (Object.keys(TIPO_JUIZ) as Tipo[]).find((k) => TIPO_JUIZ[k] === tipo);
  return conhecido ? t(JUIZ_DO_TIPO[conhecido]) : `JUIZ · ${tipo}`;
}

/** O que a ingestão sabe de uma execução. `subagentType` vem da chamada Agent/Task do pai. */
export interface Entrada {
  kind: "main" | "subagent" | "bot" | "fabrica_role";
  source: string;
  role: string | null;
  name: string | null;
  subagentType: string | null;
  declarado: Declarado[] | null;
  /** execução ligada à folha do registro por prova (loop ou pedido do juiz): o papel dela, as entradas `agentes` da folha e, no juiz, o tipo dele */
  registro?: { papel: string; declarado: Declarado[]; tipo?: Tipo } | null;
  /** especialista que o registro de nascimento (pasta `cvg-wt-*`) ou o `executores` do runs.jsonl declara para a execução (fonte 5) */
  registrado?: string | null;
  /** `agent-setting` do transcript: o agente com que a sessão foi aberta (fonte 0, só sessão principal) */
  agentSetting?: string | null;
  /** especialista da linha `Papel:` do começo do pedido que a Orca entregou (fonte 6) */
  pedido?: string | null;
}

export interface Situacao {
  juiz: boolean;
  executor: boolean;
  raiz: boolean;
  /** tem filhos de delegação (sem contar juízes) */
  comFilhos: boolean;
  /** quem delegou: a raiz, outro agente, ou ninguém */
  pai: "raiz" | "outro" | null;
  /** a Orca entregou o pedido desta execução (papel `worker` gravado) */
  entregue?: boolean;
}

/** A única regra do papel, na ordem de precedência. */
export function papelDaPosicao({ juiz, executor, raiz, comFilhos, pai, entregue }: Situacao): Papel {
  if (juiz) return "juiz";
  if (executor) return "executor";
  if (raiz) return comFilhos ? "supervisor" : entregue ? "worker" : "agente";
  return pai === "outro" ? "sub-worker" : "worker";
}

/** Contagem sobre os mesmos papéis dos nós; `demais` são todos menos a raiz. Executor conta como worker. */
export function cabecalho(raiz: Papel, demais: Papel[]): string {
  /** Contagem dos agentes dos papéis dados, com o nome no singular ou no plural. */
  const count = (papeis: Papel[], um: string, varios: string) => {
    const n = demais.filter((p) => papeis.includes(p)).length;
    return `${n} ${n === 1 ? um : varios}`;
  };
  return [
    `1 ${raiz}`,
    count(["worker", "executor"], "worker", "workers"),
    ...(demais.includes("sub-worker") ? [count(["sub-worker"], "sub-worker", "sub-workers")] : []),
    count(["juiz"], "juiz", "juízes"),
  ].join(", ");
}

export interface Candidatos {
  especialista: Partial<Record<Fonte, string>>;
}

export interface Resolvido {
  especialista: string | null;
  especialistaFonte: Fonte | null;
  catalogo: Catalogo | null;
}

const FONTES: Fonte[] = ["0", "1", "2", "3", "4", "5", "6"];

/** Uma frase por fonte: é o texto da janela "ver a fonte". */
export const TEXTO_FONTE: Record<Fonte, string> = {
  "0": "agente com que a sessão foi aberta, gravado no transcript dela",
  "1": "subagent_type da chamada Agent ou Task do transcript do pai, casada pelo id do subagente",
  "2": "avaliador registrado pelo Converge e pela Fábrica",
  "3": "registro de agentes do factory/runs.jsonl, no papel de mesmo nome",
  "4": "role gravado no banco: nome do bot do Orca ou subagente sem chamada do pai",
  "5": "registro de nascimento da pasta do executor, ou executores do factory/runs.jsonl pela sessão ou pela pasta única",
  "6": "linha Papel no começo do pedido que a Orca entregou ao agente",
};

const FABRICA = new Set(["claude-best-practices-specialist", "especialista-telas", "especialista-dados-ts"]);
const EMBUTIDOS = new Set(["general-purpose", "Explore", "Plan", "statusline-setup", "claude-code-guide", "web-fetch"]);
const AGENTSPEC = [
  "genai-architect",
  "the-planner",
  "sql-optimizer",
  "shell-script-specialist",
  "code-reviewer",
  "python-developer",
  "data-quality-analyst",
  "test-generator",
];
const CONHECIDOS = new Set([...FABRICA, ...EMBUTIDOS, ...AGENTSPEC]);

/** Texto que o servidor devolve quando o especialista falta ou não é conhecido; a tela o traduz. */
export const ESPECIALIDADE_NAO_DECLARADA = "especialidade não declarada";

/** Identificador completo quando o nome depois do último `:` é das listas acima, ou quando o nome está no catálogo (`doCatalogo`). O texto colado sai: vale a palavra que fecha o texto ou a que o abre (antes de `;`), e o que vem antes dela com espaço não é identificador. Sem nome conhecido, `null`. */
export function especialistaConhecido(valor: string | null | undefined, doCatalogo: ReadonlySet<string> = new Set()): string | null {
  const palavras = (valor ?? "").trim().split(/\s+/).filter((p) => p !== "");
  if (palavras.length === 0) return null;
  const inteiro = valor!.trim();
  if (doCatalogo.has(inteiro)) return inteiro; // nome do catálogo pode ter espaço
  const fim = palavras[palavras.length - 1]!;
  const inicio = palavras[0]!.replace(/[;,|]+$/, "");
  return [fim, inicio].find((c) => {
    const curto = c.slice(c.lastIndexOf(":") + 1);
    return CONHECIDOS.has(curto) || doCatalogo.has(c) || doCatalogo.has(curto);
  }) ?? null;
}

/** O que o servidor devolve do especialista: o identificador completo quando conhecido; o texto de não declarada quando falta ou não é conhecido. */
export const especialistaDoServidor = (valor: string | null | undefined, doCatalogo?: ReadonlySet<string>): string =>
  especialistaConhecido(valor, doCatalogo) ?? ESPECIALIDADE_NAO_DECLARADA;

/** papel do medidor (factory/runs.jsonl) que corresponde a cada papel da execução */
const DECLARADO_PAPEL: Record<string, string> = { supervisor: "supervisor", executor: "worker", judge: "juiz" };

/** Primeira letra em maiúscula. */
const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** O próprio texto; `null` se ausente, vazio ou só espaços. */
const filled = (v: string | null) => (v !== null && v.trim() !== "" ? v : null);

/** Catálogo de origem: pelo nome, ou pela fonte quando a fonte já diz (avaliador da Fábrica). */
export function catalogOf(valor: string, fonte: Fonte): Catalogo {
  if (fonte === "2" && valor.startsWith("avaliador ")) return "Converge/Fábrica";
  if (valor.startsWith("agentspec:")) return "AgentSpec";
  if (FABRICA.has(valor)) return "Fábrica";
  if (EMBUTIDOS.has(valor)) return "embutido do Claude Code";
  return "outro";
}

/** Valores de cada fonte que a entrada sustenta. Nada sai de texto livre; o role é especialista, nunca papel. */
export function candidatos(e: Entrada): Candidatos {
  const especialista: Candidatos["especialista"] = {};
  const role = filled(e.role);
  const aberto = filled(e.agentSetting ?? null);
  if (e.kind === "main" && aberto) especialista["0"] = aberto;
  if (e.kind === "subagent") {
    const tipo = filled(e.subagentType);
    if (tipo) especialista["1"] = tipo;
    if (role) especialista["4"] = role;
  } else if (e.kind === "bot") {
    if (role) especialista["4"] = role;
  } else if (e.kind === "fabrica_role" && role) {
    const nome = filled(e.name);
    if (role === "judge" && nome) especialista["2"] = `avaliador ${capitalize(nome)}`;
    const alvo = DECLARADO_PAPEL[role];
    const hit = e.declarado?.find((d) => d.papel === alvo);
    if (hit) especialista["3"] = hit.especialista;
  }
  // o registro da folha só vale com um único especialista do papel dela: dois valores não se escolhem
  if (e.registro) {
    const { papel, declarado, tipo } = e.registro;
    const valores = new Set(porTipo(declarado.filter((d) => d.papel === papel), tipo).map((d) => filled(d.especialista)).filter((v): v is string => v !== null));
    if (valores.size === 1) especialista["3"] = [...valores][0]!;
  }
  // o registro de nascimento e o runs.jsonl valem só depois das fontes 1 a 4; sem valor, a execução segue sem
  const registrado = filled(e.registrado ?? null);
  if (registrado) especialista["5"] = registrado;
  // a linha Papel do pedido da Orca vale só quando nenhuma fonte de cima dá
  const pedido = filled(e.pedido ?? null);
  if (pedido) especialista["6"] = pedido;
  return { especialista };
}

/** Entradas do papel que valem para o tipo: sem tipo ou com uma só, todas; com 2 ou mais e `tipo` em alguma, as de mesmo tipo; sem `tipo`, a ordem (1ª código, 2ª fidelidade). */
function porTipo(entradas: Declarado[], tipo: Tipo | undefined): Declarado[] {
  if (!tipo || entradas.length < 2) return entradas;
  if (entradas.some((d) => typeof d.tipo === "string")) return entradas.filter((d) => d.tipo === tipo);
  return [entradas[tipo === "codigo" ? 0 : 1]!];
}

/** Valor e fonte da fonte de menor número presente ("0" a "6"); `undefined` se nenhuma tem valor. */
const first = <V>(m: Partial<Record<Fonte, V>>): { valor: V; fonte: Fonte } | undefined => {
  const fonte = FONTES.find((f) => m[f] !== undefined);
  return fonte === undefined ? undefined : { valor: m[fonte] as V, fonte };
};

/** Escolhe por fonte (a de menor número) e deriva o catálogo do especialista. */
export function resolve(c: Candidatos): Resolvido {
  const e = first(c.especialista);
  return {
    especialista: e?.valor ?? null,
    especialistaFonte: e?.fonte ?? null,
    catalogo: e ? catalogOf(e.valor, e.fonte) : null,
  };
}

/** O que a sessão é quando nenhuma fonte nomeia o especialista. `temPai`: delegação ou `derived-from` do transcript. */
export function semEspecialistaTexto(r: { supervisor: boolean; executor: boolean; temPai: boolean; entregue?: boolean }): string {
  if (r.supervisor) return "SUPERVISOR da Factory";
  if (r.executor || r.entregue) return "aberto sem especialista";
  return r.temPai ? "chamada direta, aberta sem especialista" : "conversa direta, sem especialista";
}

/** Sessão aberta por despacho que ainda não disse a especialidade: `abrindo` até 2 min, depois `sem-declaracao` (aviso). */
export type Abertura = "abrindo" | "sem-declaracao";
/** Depois deste tempo do começo da sessão, sem declaração, o painel avisa. */
export const PRAZO_DA_DECLARACAO_MS = 120_000;
export const TEXTO_ABERTURA: Record<Abertura, string> = { abrindo: "abrindo", "sem-declaracao": "abriu sem dizer a especialidade" };

/** Abertura pelo tempo: nula sem a marca de despacho sem declaração, ou sem começo para medir. `agora` é o relógio do painel. */
export function aberturaDe(semDeclaracao: boolean, startedAt: string | null, agora: number): Abertura | null {
  const inicio = startedAt === null ? NaN : Date.parse(startedAt);
  if (!semDeclaracao || Number.isNaN(inicio)) return null;
  return agora - inicio >= PRAZO_DA_DECLARACAO_MS ? "sem-declaracao" : "abrindo";
}

/** Cor do aviso: só o aviso de 2 min tem cor; `abrindo` segue com a cor da linha. */
export const classeDaAbertura = (abertura: Abertura | null | undefined): string | undefined => (abertura === "sem-declaracao" ? "selo-warn" : undefined);

/** Nome da origem na tela: a Fábrica sai "Factory" nos três idiomas; o resto passa pela tabela. Origem que a tabela não conhece sai como veio. */
const NA_TELA = new Map<string, string>([["Fábrica", "Factory"], ["Converge/Fábrica", "Converge/Factory"]]);
/** Origem como a tela mostra, traduzida ("Fábrica" vira "Factory"); origem desconhecida sai como veio. */
export const catalogoNaTela = (catalogo: string): string => traduz(NA_TELA.get(catalogo) ?? catalogo);

/** Nome na tela do especialista: o que vem depois do último `:`, com a origem entre parênteses; o texto de não declarada sai sem origem. */
export function especialistaRotulo(r: { especialista: string | null; catalogo: Catalogo | null; semEspecialista?: string | null }): string {
  if (!r.especialista) return traduz(r.semEspecialista ?? "conversa direta, sem especialista");
  if (r.especialista === ESPECIALIDADE_NAO_DECLARADA) return traduz(ESPECIALIDADE_NAO_DECLARADA);
  const nome = r.especialista.split(":").pop()!.trim();
  return r.catalogo ? `${nome} (${catalogoNaTela(r.catalogo)})` : nome;
}

/** `agentspec:architect:genai-architect` → `genai-architect`: o trecho depois do último `:`. */
export const especialistaCurto = (especialista: string): string => especialista.split(":").pop()!.trim();

/** Nome da caixa: onde o papel é "agente", o nome curto do especialista (depois do último `:`) ou o que a sessão é; os outros papéis saem pela tabela (maiúsculas). */
export function rotuloPapel(n: { papel: Papel; especialista: string | null; semEspecialista?: string | null }): string {
  if (n.papel !== "agente") return papelNaTela(n.papel);
  if (n.especialista) return especialistaCurto(n.especialista);
  return t(n.semEspecialista?.startsWith("chamada direta") ? "chamada direta" : "conversa direta");
}
