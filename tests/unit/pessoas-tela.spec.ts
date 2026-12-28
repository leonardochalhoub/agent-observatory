// Folha pessoas-e-subtarefas-tela: o que dá para conferir sem servidor. A tela em si está em tests/e2e/pessoas-tela.spec.ts.
import { readdirSync, readFileSync } from "node:fs";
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

test("PT-U3 (amostra): os textos do convite têm os três idiomas em agile.json, sem repetir a chave, e o rótulo antigo saiu", () => {
  const pasta = join(REPO, "src/i18n");
  const tabelas = readdirSync(pasta).filter((a) => a.endsWith(".json")).map((a) => [a, JSON.parse(ler(`src/i18n/${a}`)) as Record<string, string[]>] as const);
  const textos = {
    "Baixar convite (.ics)": ["Descargar invitación (.ics)", "Download invite (.ics)"],
    "Baixa um arquivo de agenda. Nada é enviado.": ["Descarga un archivo de calendario. No se envía nada.", "Downloads a calendar file. Nothing is sent."],
    "Convite baixado: {d}, {h} (horário de São Paulo).": ["Invitación descargada: {d}, {h} (hora de São Paulo).", "Invite downloaded: {d}, {h} (São Paulo time)."],
  };
  for (const [chave, par] of Object.entries(textos)) {
    const onde = tabelas.filter(([, tabela]) => Object.hasOwn(tabela, chave));
    expect(onde.map(([a]) => a), chave).toEqual(["agile.json"]);
    expect(onde[0]![1][chave], chave).toEqual(par);
  }
  expect(tabelas.filter(([, tabela]) => Object.hasOwn(tabela, "Baixar convite")).map(([a]) => a)).toEqual([]);
});
