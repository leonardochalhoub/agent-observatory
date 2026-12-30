// Aba Bots: o nome humano das ferramentas e a ordem das linhas (puro).
import { t, type Chave } from "./idioma";

/** Ferramentas com nome em português; Bash e as que não estão aqui ficam como vieram. */
const FERRAMENTAS: Record<string, Chave> = {
  Read: "Leitura",
  Write: "Escrita",
  Edit: "Edição",
  Grep: "Busca",
  Glob: "Busca",
  WebSearch: "Busca na web",
  WebFetch: "Página da web",
  Agent: "Agente",
  ToolSearch: "Busca de ferramentas",
  Skill: "Habilidade",
  TaskStop: "Parar tarefa",
  ReadNotifications: "Ler notificações",
  AskUserQuestion: "Pergunta ao dono",
};
const ACOES: Record<string, Chave> = {
  execute_sql: "executar SQL",
  query_logs: "consultar registros",
  list_tables: "listar tabelas",
  get_issues: "ver problemas",
  send_message: "enviar mensagem",
  search_docs: "buscar na documentação",
  get_doc: "ver documento",
};
/** Troca "_" por espaço. */
const espacos = (s: string) => s.replace(/_/g, " ");

/** Nome legível do servidor MCP, sem prefixos técnicos e com inicial maiúscula. */
function servidor(bruto: string): string {
  const nome = bruto.startsWith("claude_ai_") ? bruto.slice("claude_ai_".length).split("-")[0]! : (/^plugin_[^_]+_(.+)$/.exec(bruto)?.[1] ?? bruto);
  const limpo = espacos(nome);
  return limpo.charAt(0).toUpperCase() + limpo.slice(1);
}

/** Nome humano da ferramenta; MCP vira "Servidor: ação" e nome desconhecido sai como veio. */
export function nomeDaFerramenta(nome: string): string {
  if (Object.hasOwn(FERRAMENTAS, nome)) return t(FERRAMENTAS[nome]!);
  const mcp = /^mcp__(.+?)__(.+)$/.exec(nome);
  if (!mcp) return nome;
  const acao = mcp[2]!;
  return `${servidor(mcp[1]!)}: ${Object.hasOwn(ACOES, acao) ? t(ACOES[acao]!) : espacos(acao)}`;
}

/** Uma linha por nome humano, da mais chamada para a menos; empate pelo nome. */
export function somaFerramentas(lista: { nome: string; chamadas: number }[]): { nome: string; chamadas: number }[] {
  const somas = new Map<string, number>();
  for (const f of lista) {
    const nome = nomeDaFerramenta(f.nome);
    somas.set(nome, (somas.get(nome) ?? 0) + f.chamadas);
  }
  return [...somas].map(([nome, chamadas]) => ({ nome, chamadas })).sort((a, b) => b.chamadas - a.chamadas || a.nome.localeCompare(b.nome, "pt"));
}

/** As três mais chamadas, somando as de mesmo nome humano, e quantas sobram. */
export function tresFerramentas(lista: { nome: string; chamadas: number }[]): { nomes: string[]; sobra: number } {
  const nomes = somaFerramentas(lista).map((f) => f.nome);
  return { nomes: nomes.slice(0, 3), sobra: Math.max(0, nomes.length - 3) };
}

export type Ordem = { campo: "custo" | "sessoes" | "ultima"; sentido: "ascending" | "descending" };
type Ordenavel = { nome: string; proprio: { nanoUsd: number | null; sessoes: number; chamadasModelo: number }; ultimaVez: string | null };

const VALOR: Record<Ordem["campo"], (l: Ordenavel) => number | null> = {
  /** Custo próprio em nano dólar; `null` sem custo calculado. */
  custo: (l) => l.proprio.nanoUsd,
  /** Sessões próprias; `null` se não há sessão nem chamada de modelo. */
  sessoes: (l) => (l.proprio.sessoes === 0 && l.proprio.chamadasModelo === 0 ? null : l.proprio.sessoes),
  /** Última vez em ms; `null` sem registro. */
  ultima: (l) => (l.ultimaVez === null ? null : Date.parse(l.ultimaVez)),
};

/** Lista nova na ordem pedida; o que falta fica no fim nos dois sentidos e o empate vai pelo nome. */
export function ordenaBots<L extends Ordenavel>(linhas: readonly L[], { campo, sentido }: Ordem): L[] {
  const sinal = sentido === "ascending" ? 1 : -1;
  return [...linhas].sort((a, b) => {
    const [x, y] = [VALOR[campo](a), VALOR[campo](b)];
    const porValor = x === null || y === null ? Number(x === null) - Number(y === null) : (x - y) * sinal;
    return porValor || a.nome.localeCompare(b.nome, "pt");
  });
}
