import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { REPO } from "./helpers";

// Ramo encerrado não é destino de trabalho: a linha que o cita passa só se o proibir ou disser que ele está encerrado.
const RAMOS_ENCERRADOS = ["painel-v1"];
const PROIBE_OU_ENCERRA = ["nunca", "nenhum", "não", "must not", "encerrad"];
const LICAO_052 = "factory-toolkit/skills/factory-licoes/licoes/licao-052.md";

/** Arquivos de regra versionados. `.claude/sdd/` é documento histórico e fica de fora. */
function ehArquivoDeRegra(caminho: string): boolean {
  if (caminho.startsWith(".claude/sdd/")) return false;
  if (caminho === "CLAUDE.md" || caminho === "AGENTS.md" || caminho.startsWith(".claude/rules/")) return true;
  if (!caminho.endsWith(".md")) return false;
  return /^docs\/[^/]+$/.test(caminho)
    || caminho.startsWith("factory-toolkit/skills/")
    || caminho.startsWith("factory-toolkit/templates/");
}

/** Números (a partir de 1) das linhas que citam ramo encerrado sem o proibir nem dizer que ele está encerrado. */
function linhasQueMandamUsarRamoEncerrado(texto: string): number[] {
  return texto.split("\n").flatMap((linha, i) => {
    const minuscula = linha.toLowerCase();
    const cita = RAMOS_ENCERRADOS.some((ramo) => minuscula.includes(ramo));
    const proibe = PROIBE_OU_ENCERRA.some((palavra) => minuscula.includes(palavra));
    return cita && !proibe ? [i + 1] : [];
  });
}

const lerDoRepo = (caminho: string): string => readFileSync(join(REPO, caminho), "utf8");
const arquivosVersionados = (): string[] =>
  execFileSync("git", ["ls-files"], { cwd: REPO, encoding: "utf8" }).split("\n");

describe("regra do repositório não manda usar ramo encerrado", () => {
  test("B-1: nenhuma linha dos arquivos de regra manda usar ramo encerrado", () => {
    const arquivos = arquivosVersionados().filter(ehArquivoDeRegra);
    expect(arquivos).toContain("CLAUDE.md");
    expect(arquivos).toContain(LICAO_052);
    const achados = arquivos.flatMap((arquivo) =>
      linhasQueMandamUsarRamoEncerrado(lerDoRepo(arquivo)).map((n) => `${arquivo}:${n}`));
    expect(achados, "arquivo:linha que manda usar ramo encerrado").toEqual([]);
  });

  test("B-2: texto que manda usar ramo encerrado é acusado; linha que o proíbe passa; .claude/sdd/ fica de fora", () => {
    const texto = [
      "Abra o PR contra `origin/painel-v1`.",
      "Nunca abra PR contra `painel-v1`.",
      "Nenhum push novo para `painel-v1`.",
      "O ramo `painel-v1` está encerrado.",
      "Use a `main` como base.",
    ].join("\n");
    expect(linhasQueMandamUsarRamoEncerrado(texto)).toEqual([1]);
    expect(ehArquivoDeRegra(".claude/rules/limites.md")).toBe(true);
    expect(ehArquivoDeRegra(".claude/sdd/features/SPEC_RESTANTE_PAINEL_V1.md")).toBe(false);
  });

  test("B-3: a lição 052 cria o protótipo a partir de origin/main e não cita o ramo encerrado", () => {
    const licao = lerDoRepo(LICAO_052);
    expect(licao).toMatch(/git worktree add --detach \S+ origin\/main/);
    expect(linhasQueMandamUsarRamoEncerrado(licao)).toEqual([]);
  });
});
