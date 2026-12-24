// Folha pecas-do-quadro (tarefa 280): as peças do quadro do Dashboard ficam exportadas para servir também à aba Agile.
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { PontosDaHistoria } from "../../src/components/agile-pecas";

const exporta = (texto: string, nome: string) => new RegExp(`export\\s+(function|const|type|interface)\\s+${nome}\\b|export\\s*\\{[^}]*\\b${nome}\\b`).test(texto);
const ler = (arquivo: string) => readFileSync(new URL(`../../src/components/${arquivo}`, import.meta.url), "utf8");

test("PQ-1 Quadro.tsx exporta as peças que os dois quadros usam", () => {
  const texto = ler("Quadro.tsx");
  for (const nome of ["useOrdem", "useFala", "useColuna", "CabecaColuna", "AbasDoQuadro", "Lista", "Marcado", "padrao"]) expect(exporta(texto, nome), nome).toBe(true);
  expect(texto, "gancho opcional de filtro").toContain("passa?:");
});

test("PQ-2 agile-pecas.tsx tem as peças da aba Agile e Agile.tsx segue entregando as da Conversa", () => {
  const texto = ler("agile-pecas.tsx");
  for (const nome of ["Icone", "Fala", "Sinal", "PontosDaHistoria", "iniciais", "realca", "semAcento", "conta", "contagem", "NOMES", "ICONES"]) expect(exporta(texto, nome), nome).toBe(true);
  const agile = ler("Agile.tsx");
  for (const nome of ["Icone", "Sinal", "iniciais"]) expect(exporta(agile, nome), nome).toBe(true);
});

test("PQ-3 pontos mudados pelo dono dizem quando no title; sem mudança, não", () => {
  const html = (mudado?: { em: string }) =>
    renderToStaticMarkup(createElement(PontosDaHistoria, { h: { coluna: "planejada", pontos: { valor: 3, origem: "estimado", porque: null, etapas: null, mudado } } as never }));
  expect(html({ em: "2026-12-22T15:00:00.000Z" })).toContain("mudado por você, ");
  expect(html()).not.toContain("mudado por você");
});
