// F32: o que a aba Fontes recebe do servidor. Só contagens e horas; caminho de arquivo só vai quando a pessoa abre um aviso.
export type FonteId = "claude" | "codex" | "factory" | "orca";
export type ParteId = "conversas" | "subagentes" | "chamadas" | "resultados" | "contratos" | "aceites" | "recibos" | "licoes" | "decisoes" | "tarefas" | "chats" | "pastas" | "comentarios";

/** `arquivos` no Orca é a quantidade de itens: ele é lido pelo programa, sem arquivo (`bytes` e `linhas` null). */
export interface Parte { id: ParteId; quantos: number; linhas: number | null; bytes: number | null; ultima: string | null }
/** `quantos`: a soma das partes, nas fontes de arquivo; no Orca, só as tarefas. `sumiu`: a pasta dela não existe mais (ou não abre) e já houve arquivo lido dali. */
export interface Fonte { id: FonteId; quantos: number; partes: Parte[]; ultima: string | null; sumiu: boolean }

export type AvisoTipo = "novo" | "consumo" | "quebrada" | "nao-abriu" | "incoerente";
/** `mexe`: entra nos números (consumo, arquivo que não abriu); `nao-mexe`: não tem consumo; `sem-dado`: pode ter tokens e o painel não sabe. */
export type Efeito = "mexe" | "nao-mexe" | "sem-dado";
export interface Aviso { id: string; tipo: AvisoTipo; nome: string | null; linhas: number; desde: string | null; efeito: Efeito; exemplos: { arquivo: string; linha: number }[] }

export type Situacao =
  | { tipo: "em-dia"; quando: string | null }
  | { tipo: "parada"; desde: string }
  | { tipo: "sumiu"; fonte: FonteId }
  | { tipo: "nao-abriu"; quantos: number }
  | { tipo: "orca"; desde: string }
  | { tipo: "primeira"; quantos: number }
  | { tipo: "vazio" };

export interface Leitura {
  agora: string;
  situacao: Situacao;
  conferido: string | null;
  fontes: Fonte[];
  total: { arquivos: number; bytes: number; linhas: number; chamadas: number; desde: string | null; apagados: number };
  avisos: Aviso[];
  confianca: { semTokens: number; semPreco: { modelo: string; chamadas: number }[] };
  /** O Orca é opcional: `true` só quando ele nunca foi lido e o programa não existe. Ausente nas respostas antigas. */
  orcaAusente?: boolean;
}

/** Uma falha do Orca só vira aviso depois de mais de 2 minutos: a conta única, usada pela leitura, pelo Dashboard e pela resposta. */
export const ORCA_PARADO_MS = 120_000;

/** A hora da primeira falha do Orca, se ela já passou de 120 s até `agora`; null se não há falha ou ainda não passou. */
export function orcaParadoDesde(desde: string | null, agora: Date): string | null {
  if (!desde) return null;
  return agora.getTime() - Date.parse(desde) > ORCA_PARADO_MS ? desde : null;
}
