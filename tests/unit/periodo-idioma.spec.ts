// Periodo base (item 243 v10, parte 1): os textos novos do filtro (Personalizado, Aplicar, os erros do painel, o escopo e o aviso do endereço)
// estão em src/i18n/periodo.json no formato das outras tabelas, [espanhol, inglês], e a tabela de textos da tela os conhece.
// Os textos que já existem (Período, Hoje, Semana, Mês, 6 meses) ficam onde estão e batem com a amostra.
// Mensagens esperadas na base: PI-1 "Failed to load url ../../src/i18n/periodo.json" (o arquivo ainda não existe); PI-2 "expected undefined to deeply equal [...]".
import { expect, test } from "vitest";
import { TEXTOS } from "../../src/lib/idioma";

// [português, espanhol, inglês], copiados da amostra periodo-em-todas.html (a mesma ordem de TEXTOS: [espanhol, inglês])
const NOVOS: [string, [string, string]][] = [
  ["Personalizado", ["Personalizado", "Custom"]],
  ["Aplicar", ["Aplicar", "Apply"]],
  ["Preencha De e Até.", ["Rellena Desde y Hasta.", "Fill in From and To."]],
  ["Data inválida. Use dd/mm/aaaa.", ["Fecha no válida. Usa dd/mm/aaaa.", "Invalid date. Use mm/dd/yyyy."]],
  ["De não pode ser depois de Até.", ["Desde no puede ser posterior a Hasta.", "From can’t be after To."]],
  ["Até não pode ser depois de hoje.", ["Hasta no puede ser posterior a hoy.", "To can’t be after today."]],
  ["{p}, vale para as abas", ["{p}, vale para todas las pestañas", "{p}, applies to all tabs"]],
  ["Período do link inválido; mostrando {p}.", ["Período del enlace no válido; mostrando {p}.", "Period in the link is invalid; showing {p}."]],
];

test("PI-1 src/i18n/periodo.json tem cada texto novo com o par [espanhol, inglês] da amostra (B-13)", async () => {
  // "Personalizado" já mora em casca.json (entrada de outra entrega): o texto vale em qualquer uma das duas tabelas
  const tabela = { ...(await import("../../src/i18n/casca.json")).default, ...(await import("../../src/i18n/periodo.json")).default } as Record<string, string[]>;
  for (const [chave, par] of NOVOS) expect(tabela[chave], chave).toEqual(par);
});

test("PI-2 a tabela de textos da tela (src/lib/idioma.ts) conhece os textos novos, e os antigos do filtro seguem com a tradução da amostra (B-13)", () => {
  const tabela = TEXTOS as unknown as Record<string, string[]>;
  for (const [chave, par] of NOVOS) expect(tabela[chave], chave).toEqual(par);
  expect(tabela["Hoje"]).toEqual(["Hoy", "Today"]);
  expect(tabela["Mês"]).toEqual(["Mes", "Month"]);
  expect(tabela["6 meses"]).toEqual(["6 meses", "6 months"]);
  expect(tabela["Período"]).toEqual(["Período", "Period"]);
});
