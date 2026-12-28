// Tabela fonte → texto do cartão (especialista; o papel é a posição, em papel-estrutural-c2). Só fixtures sintéticas: nenhum nome real de execução.
import { describe, expect, it } from "vitest";
import { candidatos, catalogOf, especialistaRotulo, resolve, TEXTO_FONTE, type Entrada } from "../../src/lib/papel";

const base: Entrada = { kind: "main", source: "claude-code", role: null, name: "sessao-sintetica", subagentType: null, declarado: null };
const run = (over: Partial<Entrada>) => resolve(candidatos({ ...base, ...over }));
const semNada = { especialista: null, especialistaFonte: null, catalogo: null };

describe("fonte (1): subagent_type da chamada Agent ou Task no transcript do pai", () => {
  it("subagente com prefixo agentspec: especialista AgentSpec da fonte 1", () => {
    expect(run({ kind: "subagent", subagentType: "agentspec:python:code-reviewer" })).toEqual({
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

  it("subagent_type em branco não é fonte: sem role, sem especialista", () => {
    expect(run({ kind: "subagent", subagentType: "   ", role: null })).toEqual(semNada);
  });
});

describe("fonte (2): registro do Converge e da Fábrica (run.role)", () => {
  it("supervisor da Fábrica sem registro no medidor: sem especialista; o papel é a posição, não o role", () => {
    expect(run({ kind: "fabrica_role", source: "fabrica", role: "supervisor", name: "supervisor" })).toEqual(semNada);
  });

  it("juiz da Fábrica com engine codex: especialista avaliador Codex, catálogo Converge/Fábrica", () => {
    expect(run({ kind: "fabrica_role", source: "fabrica", role: "judge", name: "codex" })).toEqual({
      especialista: "avaliador Codex",
      especialistaFonte: "2",
      catalogo: "Converge/Fábrica",
    });
  });

  it("executor da Fábrica: especialista do registro, fonte 3", () => {
    expect(
      run({
        kind: "fabrica_role",
        source: "fabrica",
        role: "executor",
        name: "Hermes",
        declarado: [{ papel: "worker", especialista: "claude-best-practices-specialist" }],
      }),
    ).toEqual({
      especialista: "claude-best-practices-specialist",
      especialistaFonte: "3",
      catalogo: "Fábrica",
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
    ).toEqual({ especialista: "agentspec:architect:genai-architect", especialistaFonte: "3", catalogo: "AgentSpec" });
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
    ).toEqual(semNada);
  });
});

describe("fonte (4): role gravado no banco para os demais", () => {
  it("bot do Orca: o role é só especialista, da fonte 4, catálogo outro", () => {
    expect(run({ kind: "bot", source: "orca", role: "cv-scorer", name: "cv-scorer" })).toEqual({
      especialista: "cv-scorer",
      especialistaFonte: "4",
      catalogo: "outro",
    });
  });

  it("bot com role sintético: especialista 'Líder sintético (outro)' e nenhum papel na candidatura", () => {
    const e = { ...base, kind: "bot" as const, source: "orca", role: "Líder sintético", name: "lider" };
    expect(candidatos(e)).toEqual({ especialista: { "4": "Líder sintético" } });
    expect(especialistaRotulo(resolve(candidatos(e)))).toBe("Líder sintético (outro)");
  });

  it("sessão principal do Codex com role judge no banco: sem especialista inventado", () => {
    expect(run({ kind: "main", source: "codex", role: "judge" })).toEqual(semNada);
  });

  it("subagente sem chamada do pai no banco: o role como especialista, fonte 4", () => {
    expect(run({ kind: "subagent", role: "conselheiro-financas" })).toEqual({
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
    expect(resolve({ especialista: { "1": "a", "3": "b", "4": "c" } })).toMatchObject({ especialista: "a", especialistaFonte: "1" });
    expect(resolve({ especialista: { "3": "b", "4": "c" } })).toMatchObject({ especialista: "b", especialistaFonte: "3" });
    expect(resolve({ especialista: { "4": "c" } })).toMatchObject({ especialista: "c", especialistaFonte: "4" });
    expect(resolve({ especialista: {} })).toEqual(semNada);
  });
});

describe("nenhuma fonte: sem especialista, nunca um padrão", () => {
  it("sessão do Claude Code sem role nem chamada do pai: especialista nulo, e o rótulo diz o que a sessão é", () => {
    const r = run({});
    expect(r).toEqual(semNada);
    expect(especialistaRotulo(r)).toBe("conversa direta, sem especialista");
  });
});

describe("catálogo de origem pelo nome e pela fonte", () => {
  it.each([
    ["agentspec:python:python-developer", "1", "AgentSpec"],
    ["claude-best-practices-specialist", "3", "Fábrica"],
    ["especialista-telas", "3", "Fábrica"],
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
    for (const fonte of ["1", "2", "3", "4"] as const) expect(TEXTO_FONTE[fonte]).toEqual(expect.any(String));
  });
});
