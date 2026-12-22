/**
 * Temperatura que o provedor usa para um modelo. Não vem do log (Claude Code e Codex não a gravam):
 * é a regra pública de cada provedor, com a fonte dela. Função pura, sem I/O.
 */
export interface Temperature {
  text: string;
  /** null quando não há regra: não há linha de fonte */
  source: string | null;
}

const NONE: Temperature = { text: "não registrado", source: null };
const CODEX: Temperature = { text: "padrão do provedor · não ajustável no Codex", source: "o config do Codex não tem chave de temperatura, só model_reasoning_effort" };
const FIXED: Temperature = { text: "1,0 · padrão fixo da API", source: "a API recusa outro valor (400)" };
const REMOVED: Temperature = { text: "fixa · parâmetro removido pela API", source: "a API recusa o parâmetro (400); não há valor público" };
const DEFAULT: Temperature = { text: "1,0 · padrão da API", source: "o Claude Code não envia temperatura" };

/** Primeira regra que vale; modelo nunca é alterado, o texto devolvido é o da tabela. */
export function temperature(model: string | null | undefined, provider?: string): Temperature {
  if (!model || !model.trim()) return NONE;
  if (provider === "codex" || model.startsWith("gpt-")) return CODEX;
  // Modelo com espaço nas bordas não é casado: o valor não é alterado, então não é reconhecido.
  if (model !== model.trim()) return NONE;
  if (model === "claude-sonnet-5-5" || model === "claude-sonnet-5-6" || model === "claude-haiku-5-5") return FIXED;
  if (model === "claude-opus-5-5" || model === "claude-opus-5-6") return REMOVED;
  if (model.startsWith("claude-")) return DEFAULT;
  return NONE;
}
