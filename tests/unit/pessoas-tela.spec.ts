// Folha pessoas-e-subtarefas-tela: o que dá para conferir sem servidor. A tela em si está em tests/e2e/pessoas-tela.spec.ts.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";
import { REPO } from "./helpers";

const ler = (p: string) => readFileSync(join(REPO, p), "utf8");

test("PT-U1 (B-2): os componentes não guardam nem registram dado de pessoa no navegador", () => {
  for (const arquivo of ["src/components/Pessoas.tsx", "src/components/Subtarefas.tsx"])
    expect(ler(arquivo), arquivo).not.toMatch(/localStorage|sessionStorage|indexedDB|document\.cookie|console\.|URLSearchParams\([^)]*(nome|contato)/);
});

test("PT-U2 (B-8): os três README citam a visão Pessoas depois da Agenda, e o CLAUDE.md conta oito visões", () => {
  expect(ler("README.md")).toMatch(/\*\*Calendar\*\*.*\*\*People\*\*/);
  expect(ler("README.pt-BR.md")).toMatch(/\*\*Agenda\*\*.*\*\*Pessoas\*\*/);
  expect(ler("README.es.md")).toMatch(/\*\*Agenda\*\*.*\*\*Personas\*\*/);
  expect(ler("CLAUDE.md")).toContain("oito visões por `?visao=`");
});
