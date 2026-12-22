// Contrato do estado de um agente (F18a). Puro (sem I/O): servidor e tela usam o mesmo tipo.
// O servidor calcula o estado em UMA função; a tela só lê estes campos.

export const CODIGOS_ESTADO = ["criado", "andamento", "esperando", "ocioso", "concluido", "falhou", "sem-resultado", "sem-sinal"] as const;
export type CodigoEstado = (typeof CODIGOS_ESTADO)[number];

export interface EstadoAgente {
  codigo: CodigoEstado;
  /** texto na caixa, em português simples */
  texto: string;
  /** por que está neste estado; obrigatório em falhou, sem-resultado e sem-sinal */
  motivo: string | null;
  /** de onde veio ("registro da fábrica, folha X, 22/12 08:33"); diz "dedução" quando for dedução */
  prova: string;
}

export const TEXTO_ESTADO: Record<CodigoEstado, string> = {
  criado: "Criado",
  andamento: "Em andamento",
  esperando: "Esperando worker",
  ocioso: "Ocioso",
  concluido: "Concluído",
  falhou: "Com erro",
  "sem-resultado": "Sem resultado",
  "sem-sinal": "Sem sinal",
};

export const ICONE_ESTADO: Record<CodigoEstado, string> = { criado: "◌", andamento: "●", esperando: "◐", ocioso: "○", concluido: "✓", falhou: "✕", "sem-resultado": "–", "sem-sinal": "?" };
