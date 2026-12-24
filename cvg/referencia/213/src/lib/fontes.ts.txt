// F32: o que a aba Fontes recebe do servidor. Só contagens e horas; caminho de arquivo só vai quando a pessoa abre um aviso.
export type FonteId = "claude" | "codex" | "factory" | "orca";
export type ParteId = "conversas" | "subagentes" | "chamadas" | "resultados" | "contratos" | "aceites" | "recibos" | "licoes" | "decisoes" | "tarefas" | "chats" | "pastas";

/** `arquivos` no Orca é a quantidade de itens: ele é lido pelo programa, sem arquivo (`bytes` e `linhas` null). */
export interface Parte { id: ParteId; quantos: number; linhas: number | null; bytes: number | null; ultima: string | null }
/** `sumiu`: a pasta dela não existe mais (ou não abre) e já houve arquivo lido dali. */
export interface Fonte { id: FonteId; partes: Parte[]; ultima: string | null; sumiu: boolean }

export type AvisoTipo = "novo" | "consumo" | "quebrada" | "nao-abriu" | "incoerente";
export interface Aviso { id: string; tipo: AvisoTipo; nome: string | null; linhas: number; desde: string | null; exemplos: { arquivo: string; linha: number }[] }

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
}
