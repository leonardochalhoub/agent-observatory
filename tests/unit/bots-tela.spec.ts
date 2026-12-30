// T345 bots-tela (eval_1): a aba Bots no menu, a página e o período da faixa. Só lê o código; a tela se prova em tests/e2e/bots-tela.spec.ts.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";

const RAIZ = join(__dirname, "..", "..");
const ler = (p: string) => (existsSync(join(RAIZ, p)) ? readFileSync(join(RAIZ, p), "utf8") : "");

describe("aba Bots", () => {
  test("BU-1 o menu tem Bots logo depois de Agentes e antes de Tipos de Tarefas", () => {
    const menu = [...ler("src/components/MaisPaginas.tsx").matchAll(/nome: "([^"]+)", href: "(\/[^"]*)"/g)].map((m) => m[2]);
    expect(menu).toEqual(["/desempenho", "/ingestao", "/agentes", "/bots", "/tipos-de-tarefas", "/linhagem", "/vigia", "/teste-simples", "/factory-school"]);
  });
  test("BU-2 a página existe e monta a tela dos bots", () => {
    expect(ler("src/app/bots/page.tsx"), "falta src/app/bots/page.tsx").toMatch(/Bots/);
  });
  test("BU-3 a barra leva o período para /bots", () => {
    const lista = /const LEVAM_PERIODO = \[([^\]]*)\]/.exec(ler("src/components/ThemeButton.tsx"))?.[1] ?? "";
    expect(lista).toContain('"/bots"');
  });
  test("BU-4 a tela usa os números de format.ts, sem cor fixa nem formatação própria", () => {
    const tela = ler("src/components/Bots.tsx");
    expect(tela, "falta src/components/Bots.tsx").not.toBe("");
    expect(tela).not.toMatch(/toLocaleString|Intl\.|#[0-9a-fA-F]{3,8}\b|rgba?\(/);
    expect(ler("src/components/bots.css")).not.toMatch(/#[0-9a-fA-F]{3,8}\b|rgba?\(|text-overflow/);
  });
});
