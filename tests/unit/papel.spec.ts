// Tabela fonte → texto do cartão (papel e especialista). Só fixtures sintéticas: nenhum nome real de execução.
import { describe, expect, it } from "vitest";
import { candidatos, catalogOf, especialistaRotulo, papelRotulo, resolve, TEXTO_FONTE, type Entrada } from "../../src/lib/papel";

const base: Entrada = { kind: "main", source: "claude-code", role: null, name: "sessao-sintetica", subagentType: null, declarado: null };
const run = (over: Partial<Entrada>) => resolve(candidatos({ ...base, ...over }));
const semNada = { papel: null, papelFonte: null, especialista: null, especialistaFonte: null, catalogo: null };

describe("fonte (1): subagent_type da chamada Agent ou Task no transcript do pai", () => {
  it("subagente com prefixo agentspec: papel subagente e especialista AgentSpec, ambos da fonte 1", () => {
    expect(run({ kind: "subagent", subagentType: "agentspec:python:code-reviewer" })).toEqual({
      papel: "subagente",
      papelFonte: "1",
      especialista: "agentspec:python:code-reviewer",
      especialistaFonte: "1",
      catalogo: "AgentSpec",
    });
  });

  it("nome sem prefixo e embutido do Claude Code (general-purpose) vai ao catálogo embutido", () => {
    expect(run({ kind: "subagent", subagentType: "general-purpose" })).toMatchObject({
      especialista: "general-purpose",
      especialistaFonte: "1",
      catalogo: "embutido do Claude Code",
    });
  });

  it("nome sem prefixo fora dos catálogos conhecidos (definido no projeto) vai a outro", () => {
    expect(run({ kind: "subagent", subagentType: "cv-scorer" })).toMatchObject({ especialista: "cv-scorer", catalogo: "outro" });
  });

  it("subagent_type em branco não é fonte: o subagente continua papel da fonte 4, sem especialista", () => {
    expect(run({ kind: "subagent", subagentType: "   ", role: null })).toEqual({
      papel: "subagente",
      papelFonte: "4",
      especialista: null,
      especialistaFonte: null,
      catalogo: null,
    });
  });
});

describe("fonte (2): papel do Converge e da Fábrica (run.role)", () => {
  it("supervisor da Fábrica sem registro no medidor: papel supervisor e especialista não declarado", () => {
    expect(run({ kind: "fabrica_role", source: "fabrica", role: "supervisor", name: "supervisor" })).toEqual({
      ...semNada,
      papel: "supervisor",
      papelFonte: "2",
    });
  });

  it("juiz da Fábrica com engine codex: juiz · avaliador Codex, catálogo Converge/Fábrica", () => {
    expect(run({ kind: "fabrica_role", source: "fabrica", role: "judge", name: "codex" })).toEqual({
      papel: "juiz",
      papelFonte: "2",
      especialista: "avaliador Codex",
      especialistaFonte: "2",
      catalogo: "Converge/Fábrica",
    });
  });

  it("executor da Fábrica: papel executor da fonte 2 e especialista do registro, fonte 3", () => {
    expect(
      run({
        kind: "fabrica_role",
        source: "fabrica",
        role: "executor",
        name: "Hermes",
        declarado: [{ papel: "worker", especialista: "claude-best-practices-specialist" }],
      }),
    ).toEqual({
      papel: "executor",
      papelFonte: "2",
      especialista: "claude-best-practices-specialist",
      especialistaFonte: "3",
      catalogo: "Mirante",
    });
  });
});

describe("fonte (3): registro agentes do factory/runs.jsonl", () => {
  it("supervisor com registro: especialista da fonte 3 e catálogo AgentSpec", () => {
    expect(
      run({
        kind: "fabrica_role",
        source: "fabrica",
        role: "supervisor",
        name: "supervisor",
        declarado: [{ papel: "supervisor", especialista: "agentspec:architect:genai-architect" }],
      }),
    ).toMatchObject({ papel: "supervisor", papelFonte: "2", especialista: "agentspec:architect:genai-architect", especialistaFonte: "3", catalogo: "AgentSpec" });
  });

  it("registro de outro papel não casa: o executor não pega o especialista do supervisor", () => {
    expect(
      run({
        kind: "fabrica_role",
        source: "fabrica",
        role: "executor",
        name: "Hermes",
        declarado: [{ papel: "supervisor", especialista: "agentspec:architect:genai-architect" }],
      }),
    ).toMatchObject({ papel: "executor", especialista: null, especialistaFonte: null, catalogo: null });
  });
});

describe("fonte (4): role gravado no banco para os demais", () => {
  it("bot do Orca: papel worker e o role como especialista, da fonte 4, catálogo outro", () => {
    expect(run({ kind: "bot", source: "orca", role: "cv-scorer", name: "cv-scorer" })).toEqual({
      papel: "worker",
      papelFonte: "4",
      especialista: "cv-scorer",
      especialistaFonte: "4",
      catalogo: "outro",
    });
  });

  it("sessão principal do Codex com role judge no banco: papel juiz da fonte 4, sem especialista inventado", () => {
    expect(run({ kind: "main", source: "codex", role: "judge" })).toEqual({
      papel: "juiz",
      papelFonte: "4",
      especialista: null,
      especialistaFonte: null,
      catalogo: null,
    });
  });
  it("subagente sem chamada do pai no banco: papel subagente e o role como especialista, fonte 4", () => {
    expect(run({ kind: "subagent", role: "conselheiro-financas" })).toEqual({
      papel: "subagente",
      papelFonte: "4",
      especialista: "conselheiro-financas",
      especialistaFonte: "4",
      catalogo: "outro",
    });
  });
});

describe("conflito entre fontes: vence a de número menor", () => {
  it("(1) vence (4): subagent_type do pai contra o role do banco", () => {
    expect(run({ kind: "subagent", subagentType: "agentspec:python:code-reviewer", role: "general-purpose" })).toMatchObject({
      especialista: "agentspec:python:code-reviewer",
      especialistaFonte: "1",
    });
  });

  it("(2) vence (3): o juiz com engine codex não troca para o especialista do registro", () => {
    expect(
      run({
        kind: "fabrica_role",
        source: "fabrica",
        role: "judge",
        name: "codex",
        declarado: [{ papel: "juiz", especialista: "agentspec:python:code-reviewer" }],
      }),
    ).toMatchObject({ especialista: "avaliador Codex", especialistaFonte: "2" });
  });

  it("resolve: 1 vence 3 e 4; 3 vence 4; sem nenhuma fonte o resultado é nulo", () => {
    expect(resolve({ papel: {}, especialista: { "1": "a", "3": "b", "4": "c" } })).toMatchObject({ especialista: "a", especialistaFonte: "1" });
    expect(resolve({ papel: {}, especialista: { "3": "b", "4": "c" } })).toMatchObject({ especialista: "b", especialistaFonte: "3" });
    expect(resolve({ papel: {}, especialista: { "4": "c" } })).toMatchObject({ especialista: "c", especialistaFonte: "4" });
    expect(resolve({ papel: {}, especialista: {} })).toEqual(semNada);
  });
});

describe("nenhuma fonte: não declarado, nunca um padrão", () => {
  it("sessão do Claude Code sem role nem chamada do pai: tudo nulo, e os rótulos dizem não declarado", () => {
    const r = run({});
    expect(r).toEqual(semNada);
    expect(papelRotulo(r.papel)).toBe("não declarado");
    expect(especialistaRotulo(r)).toBe("não declarado");
  });
});

describe("catálogo de origem pelo nome e pela fonte", () => {
  it.each([
    ["agentspec:python:python-developer", "1", "AgentSpec"],
    ["claude-best-practices-specialist", "3", "Mirante"],
    ["general-purpose", "1", "embutido do Claude Code"],
    ["Explore", "1", "embutido do Claude Code"],
    ["Plan", "1", "embutido do Claude Code"],
    ["statusline-setup", "1", "embutido do Claude Code"],
    ["claude-code-guide", "1", "embutido do Claude Code"],
    ["web-fetch", "1", "embutido do Claude Code"],
    ["avaliador Codex", "2", "Converge/Fábrica"],
    ["cv-scorer", "4", "outro"],
  ] as const)("%s (fonte %s) vai ao catálogo %s", (valor, fonte, catalogo) => {
    expect(catalogOf(valor, fonte)).toBe(catalogo);
  });
});

describe("texto do cartão", () => {
  it("especialista mostra nome e catálogo; cada fonte tem texto para o botão ver a fonte", () => {
    expect(especialistaRotulo({ especialista: "agentspec:python:code-reviewer", catalogo: "AgentSpec" })).toBe("agentspec:python:code-reviewer (AgentSpec)");
    expect(papelRotulo("subagente")).toBe("subagente");
    for (const fonte of ["1", "2", "3", "4"] as const) expect(TEXTO_FONTE[fonte]).toEqual(expect.any(String));
  });
});
