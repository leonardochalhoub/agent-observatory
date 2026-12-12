export type Provider = "anthropic" | "openai";
export type Source = "claude-code" | "codex" | "orca" | "fabrica";
export type Billing = "subscription" | "api" | "unknown";

export interface Tokens {
  input: number | null;
  output: number | null;
  cacheWriteShort: number | null;
  cacheWriteLong: number | null;
  cacheRead: number | null;
  reasoning: number | null;
}
