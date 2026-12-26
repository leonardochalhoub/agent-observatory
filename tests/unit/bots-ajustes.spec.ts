// T345 bots-ajustes (eval_1): o nome humano das ferramentas, a ordem das linhas e o número resumido. Dados inventados.
import { afterEach, describe, expect, test } from "vitest";
import { resumido } from "../../src/components/format";
import { define } from "../../src/lib/idioma";

let falta: string | null = null;
const M: any = await import("../../src/lib/bots-tela").catch((e) => {
  falta = `src/lib/bots-tela.ts não carrega: ${String(e?.message ?? e).split("\n")[0]}`;
  return {};
});
const pronto = () => {
  if (falta) throw new Error(falta);
};
afterEach(() => define("pt"));

describe("bots-ajustes", () => {
  test("BA-U1 o nome humano de cada ferramenta, também de MCP", () => {
    pronto();
    const nomes = (l: string[]) => l.map((n) => M.nomeDaFerramenta(n));
    expect(nomes(["Bash", "Read", "Write", "Edit", "Grep", "Glob", "WebSearch", "WebFetch"])).toEqual(["Bash", "Leitura", "Escrita", "Edição", "Busca", "Busca", "Busca na web", "Página da web"]);
    expect(nomes(["mcp__claude_ai_Supabase-loja-aurora__execute_sql", "mcp__claude_ai_Gmail__send_message", "mcp__plugin_loja_docs__get_doc", "mcp__loja_aurora__contar_caixas", "FerramentaNova"])).toEqual([
      "Supabase: executar SQL",
      "Gmail: enviar mensagem",
      "Docs: ver documento",
      "Loja aurora: contar caixas",
      "FerramentaNova",
    ]);
    define("en");
    expect(nomes(["Read", "mcp__claude_ai_Supabase-loja-aurora__execute_sql"])).toEqual(["Reading", "Supabase: run SQL"]);
  });

  test("BA-U2 três nomes, somando os iguais, e quantos sobram", () => {
    pronto();
    // Grep 6 + Glob 5 = Busca 11 passa Read 10; sobram Write e Edit = 2
    const lista = [["Bash", 40], ["Read", 10], ["Grep", 6], ["Glob", 5], ["Write", 3], ["Edit", 1]].map(([nome, chamadas]) => ({ nome, chamadas }));
    expect(M.tresFerramentas(lista)).toEqual({ nomes: ["Bash", "Busca", "Leitura"], sobra: 2 });
    expect(M.tresFerramentas([])).toEqual({ nomes: [], sobra: 0 });
  });

  test("BA-U3 a ordem por custo, sessões e última vez, com o que falta sempre no fim", () => {
    pronto();
    const linha = (nome: string, nanoUsd: number | null, sessoes: number, ultimaVez: string | null) => ({ nome, proprio: { nanoUsd, sessoes, chamadasModelo: sessoes }, ultimaVez });
    const linhas = [
      linha("Vitrine", null, 0, null),
      linha("Balcão", 90, 3, "2026-12-19T12:00:00.000Z"),
      linha("Forno", null, 8, "2026-12-18T12:00:00.000Z"),
      linha("Estoque", 5, 20, "2026-12-20T12:00:00.000Z"),
    ];
    const ordem = (campo: string, sentido: string) => M.ordenaBots(linhas, { campo, sentido }).map((l: any) => l.nome);
    expect(ordem("custo", "descending")).toEqual(["Balcão", "Estoque", "Forno", "Vitrine"]);
    expect(ordem("custo", "ascending")).toEqual(["Estoque", "Balcão", "Forno", "Vitrine"]);
    expect(ordem("sessoes", "descending")).toEqual(["Estoque", "Forno", "Balcão", "Vitrine"]);
    expect(ordem("sessoes", "ascending")).toEqual(["Balcão", "Forno", "Estoque", "Vitrine"]);
    expect(ordem("ultima", "descending")).toEqual(["Estoque", "Balcão", "Forno", "Vitrine"]);
    expect(ordem("ultima", "ascending")).toEqual(["Forno", "Balcão", "Estoque", "Vitrine"]);
    expect(linhas[0]!.nome).toBe("Vitrine"); // não muda a lista que recebeu
  });

  test("BA-U4 o número resumido, com até duas casas e a unidade do idioma", () => {
    expect([resumido(null), resumido(999), resumido(5_853_500), resumido(3_950_000_000), resumido(999_999)]).toEqual(["sem dado", "999", "5,85 mi", "3,95 bi", "1 mi"]);
    define("en");
    expect(resumido(3_950_000_000)).toBe("3.95 B");
  });
});
