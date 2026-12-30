// Tarefa 404: o texto da aula confere com docs/factory-school.md.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { CAMADAS, CASOS, CREDITOS, DATA_AULA, IMAGENS, METRICAS, PARTES, PERCURSO, textosDaAula, VERSAO_AULA } from "../../src/lib/factory-school";

const DOC = readFileSync(join(__dirname, "..", "..", "docs", "factory-school.md"), "utf8");
const numeros = (s: string) => s.match(/\d+(?:[.,:]\d+)*/g) ?? [];
const KEBAB = /^[a-z0-9]+(-[a-z0-9]+)*$/;

describe("aula Factory School", () => {
  test("cada parte tem âncora única sem acento, título e frases", () => {
    const ids = PARTES.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const p of PARTES) {
      expect(p.id).toMatch(KEBAB);
      expect(p.titulo.length, p.id).toBeGreaterThan(0);
      expect(p.frases.length, p.id).toBeGreaterThan(0);
      for (const f of p.frases) expect(f.length, f).toBeLessThanOrEqual(160);
    }
    expect([VERSAO_AULA, DATA_AULA]).toEqual(["1.0", "2026-12-30"]);
  });
  test("sete camadas completas, seis etapas, três casos e três imagens", () => {
    expect(CAMADAS.map((p) => p.camada)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    for (const p of CAMADAS) expect([p.resposta, p.exemplo, p.evidencia].every(Boolean), p.id).toBe(true);
    expect([PERCURSO.length, CASOS.length, IMAGENS.length]).toEqual([6, 3, 3]);
  });
  test("todo número dos textos está no documento", () => {
    const doDoc = new Set(numeros(DOC));
    const fora = textosDaAula().flatMap((s) => numeros(s).filter((n) => !doDoc.has(n)).map((n) => `${n} em «${s}»`));
    expect(fora).toEqual([]);
  });
  test("a tabela de métricas é a do documento", () => {
    const n = (v: number) => v.toLocaleString("pt-BR");
    const d = (v: number) => v.toLocaleString("pt-BR", { minimumFractionDigits: 2 });
    // as linhas do documento na ordem em que aparecem: os números conferem uma a uma
    const linhas = [...DOC.matchAll(/^\| ([^|*]+?) \| ([\d.]+ \| [\d.]+ \| [\d.]+ \/ [^|]+?) \|$/gm)];
    expect(linhas.length).toBe(METRICAS.linhas.length);
    METRICAS.linhas.forEach((m, i) => expect(linhas[i]![2]).toBe(`${n(m.ciclos)} | ${n(m.folhas)} | ${n(m.aceitos)} / ${d(m.mediana)} / ${d(m.p90)} / ${d(m.p99)}`));
    // só três projetos aparecem descritos em vez de nomeados; os outros levam o nome do documento
    const descritas = METRICAS.linhas.filter((m, i) => m.factory !== linhas[i]![1]).map((m) => m.factory);
    expect(descritas).toEqual(["um app de finanças pessoais", "um projeto de educação", "um buscador de vagas"]);
    const t = METRICAS.total;
    expect(DOC).toContain(`| **Total** | **${n(t.ciclos)}** | **${n(t.folhas)}** | **${n(t.aceitos)} / ${d(t.mediana)} / ${d(t.p90)} / ${d(t.p99)}** |`);
  });
  test("diz que não roda sozinha, credita sem alegar aprovação e não leva caminho pessoal", () => {
    const tudo = textosDaAula().join("\n");
    expect(tudo).toContain("A Factory não roda sozinha.");
    expect(tudo).toContain("sem aprovação dos palestrantes");
    expect(tudo).not.toMatch(/~\/|\/home\/|\.pdf|aprovad[ao] pel/i);
    expect(DOC).toContain(CREDITOS.url);
  });
});
