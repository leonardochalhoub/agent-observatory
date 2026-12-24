// Folha B, saída: a página nova no lugar da antiga, a rota sem os campos antigos e sem cor fixa nos arquivos novos.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { REPO } from "./helpers";

const lerSrc = (p: string) => readFileSync(join(REPO, p), "utf8");

describe("aba Ingestão: saída da folha B", () => {
  test("FS-1: o componente antigo Ingest.tsx sai do repositório", () => {
    expect(existsSync(join(REPO, "src/components/Ingest.tsx"))).toBe(false);
  });

  test("FS-2: a página /ingestao usa o componente novo Fontes", () => {
    expect(lerSrc("src/app/ingestao/page.tsx")).toMatch(/import \{ Fontes \} from "@\/components\/Fontes"/);
  });

  test("FS-3: a rota /api/ingest não devolve mais os campos antigos nem o status inteiro", () => {
    const rota = lerSrc("src/app/api/ingest/route.ts");
    expect(rota).not.toMatch(/ingestStatus/);
    for (const campo of ["issues", "linesRead", "ignored", "files", "lastAt"]) expect(rota, campo).not.toContain(campo);
    expect(rota).toMatch(/leitura/);
  });

  test("FS-4: os testes antigos da aba (I-1 a I-5 e IE-1 a IE-4) saem", () => {
    expect(existsSync(join(REPO, "tests/e2e/ingestao.spec.ts"))).toBe(false);
    expect(existsSync(join(REPO, "tests/e2e/ingest-escopo.spec.ts"))).toBe(false);
  });

  test("FS-5: o componente novo não tem cor fixa nem HTML cru", () => {
    for (const p of ["src/components/Fontes.tsx"]) {
      const t = lerSrc(p);
      expect(t, p).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
      expect(t, p).not.toMatch(/\b(rgb|rgba|hsl|hsla)\(/);
      expect(t, p).not.toMatch(/dangerouslySetInnerHTML|innerHTML/);
    }
  });

  test("FS-7: o Dashboard segue lendo `lastAt` do ingestStatus, que a rota deixa de espalhar", () => {
    expect(lerSrc("src/server/dashboard.ts")).toMatch(/ingestStatus\(db\)\.lastAt/);
    expect(lerSrc("src/server/metrics.ts")).toMatch(/export function ingestStatus\(/);
  });

  test("FS-6: o desenho e a frase existem em um só lugar: o componente novo", () => {
    expect(lerSrc("src/components/Fontes.tsx")).toMatch(/data-testid="fontes-situacao"/);
    expect(lerSrc("src/components/Fontes.tsx")).toMatch(/data-testid="fontes-caminho"/);
  });
});
