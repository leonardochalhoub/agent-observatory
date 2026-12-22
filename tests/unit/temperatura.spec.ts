import { describe, expect, test } from "vitest";
import { temperature } from "../../src/lib/temperature";

const CODEX = { text: "padrão do provedor · não ajustável no Codex", source: "o config do Codex não tem chave de temperatura, só model_reasoning_effort" };
const NONE = { text: "não registrado", source: null };

describe("temperatura por regra do provedor (B-1)", () => {
  test("modelo ausente, vazio ou só espaço: não registrado", () => {
    expect(temperature(null)).toEqual(NONE);
    expect(temperature(undefined)).toEqual(NONE);
    expect(temperature("")).toEqual(NONE);
    expect(temperature("   ")).toEqual(NONE);
  });

  test("modelo desconhecido: não registrado", () => {
    expect(temperature("modelo não registrado")).toEqual(NONE);
    expect(temperature("llama-3")).toEqual(NONE);
  });

  test("claude-sonnet-5-5 e claude-haiku-5-5: 1,0 fixo, a API recusa outro valor", () => {
    const want = { text: "1,0 · padrão fixo da API", source: "a API recusa outro valor (400)" };
    expect(temperature("claude-sonnet-5-5")).toEqual(want);
    expect(temperature("claude-haiku-5-5")).toEqual(want);
  });

  test("modelos 5.6: o Sonnet segue a regra do Sonnet 5.5 e o Opus a do Opus 5.5", () => {
    expect(temperature("claude-sonnet-5-6")).toEqual(temperature("claude-sonnet-5-5"));
    expect(temperature("claude-opus-5-6")).toEqual(temperature("claude-opus-5-5"));
    expect(temperature("claude-sonnet-5-6").text).toBe("1,0 · padrão fixo da API");
    expect(temperature("claude-opus-5-6").text).toBe("fixa · parâmetro removido pela API");
  });

  test("claude-opus-5-5: fixa, parâmetro removido pela API", () => {
    expect(temperature("claude-opus-5-5")).toEqual({
      text: "fixa · parâmetro removido pela API",
      source: "a API recusa o parâmetro (400); não há valor público",
    });
  });

  test("outros claude-*: 1,0 padrão da API, o Claude Code não envia temperatura", () => {
    const want = { text: "1,0 · padrão da API", source: "o Claude Code não envia temperatura" };
    expect(temperature("claude-opus-5")).toEqual(want);
    expect(temperature("claude-sonnet-5-5-x")).toEqual(want);
    expect(temperature("claude-opus-5-5-x")).toEqual(want);
  });

  test("gpt-* e provedor codex: padrão do provedor, com a fonte do Codex", () => {
    expect(temperature("gpt-5", "codex")).toEqual(CODEX);
    expect(temperature("gpt-teste")).toEqual(CODEX);
    expect(temperature("claude-sonnet-5-5", "codex")).toEqual(CODEX);
  });

  test("ordem: provedor codex vence o modelo claude", () => {
    expect(temperature("claude-haiku-5-5", "codex").text).toBe(CODEX.text);
  });

  test("o modelo devolvido não é alterado: sem trim", () => {
    expect(temperature(" claude-haiku-5-5")).toEqual(NONE);
    expect(temperature("claude-haiku-5-5 ")).toEqual(NONE);
  });
});
