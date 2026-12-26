// Ajudantes do filtro de período nas telas Factories e Desempenho (folha periodo-factories-desempenho): os nomes em pt, es e en.
// Sem import de runtime: o teste unitário tests/unit/periodo-tela-nomes.spec.ts lê estes nomes e os compara com a tabela de textos.
// Dados inventados: nenhum dado de tela sai daqui, só nomes de botões e de campos.
import type { Page } from "@playwright/test";

export type Lingua = "pt" | "es" | "en";
export type Chave = "24h" | "dia" | "ontem" | "semana" | "mes" | "6meses" | "12meses" | "geral" | "intervalo";

/** Os nomes da tela, na ordem Hoje, Semana, Mês, 6 meses, Personalizado. Os textos novos (Personalizado, Aplicar, De, Até) saem da amostra. */
export const NOMES: Record<Lingua, { grupo: string; botoes: Record<Chave, string>; painel: string; de: string; ate: string; aplicar: string }> = {
  pt: { grupo: "Período", botoes: { "24h": "Últimas 24 horas", ontem: "Ontem", "12meses": "12 meses", geral: "Geral", dia: "Hoje", semana: "Semana", mes: "Mês", "6meses": "6 meses", intervalo: "Personalizado" }, painel: "Personalizado", de: "De", ate: "Até", aplicar: "Aplicar" },
  es: { grupo: "Período", botoes: { "24h": "Últimas 24 horas", ontem: "Ayer", "12meses": "12 meses", geral: "Todo", dia: "Hoy", semana: "Semana", mes: "Mes", "6meses": "6 meses", intervalo: "Personalizado" }, painel: "Personalizado", de: "Desde", ate: "Hasta", aplicar: "Aplicar" },
  en: { grupo: "Period", botoes: { "24h": "Last 24 hours", ontem: "Yesterday", "12meses": "12 months", geral: "All time", dia: "Today", semana: "Week", mes: "Month", "6meses": "6 months", intervalo: "Custom" }, painel: "Custom", de: "From", ate: "To", aplicar: "Apply" },
};

/** As três línguas da tela: cada teste que mostra texto roda nas três. */
export const LINGUAS_TODAS: Lingua[] = ["pt", "es", "en"];

/** Os cinco botões na ordem da amostra, no idioma pedido. */
export const ORDEM = (l: Lingua): string[] => (["24h", "dia", "ontem", "semana", "mes", "6meses", "12meses", "geral", "intervalo"] as Chave[]).map((c) => NOMES[l].botoes[c]);

/** Cookie que escolhe o idioma da tela (o mesmo de factories-idioma.spec.ts). */
export const idioma = (l: Lingua) => ({ name: "obs-idioma-escolhido", value: l });

export const grupo = (page: Page, l: Lingua) => page.getByRole("group", { name: NOMES[l].grupo, exact: true });
/** Personalizado: o nome vira "Personalizado: 01/12/2026 a 10/12/2026" quando há intervalo aplicado, por isso a busca é por início. */
export const personalizado = (page: Page, l: Lingua) => grupo(page, l).getByRole("button", { name: new RegExp(`^${NOMES[l].botoes.intervalo}`) });
export const botao = (page: Page, l: Lingua, c: Exclude<Chave, "intervalo">) => grupo(page, l).getByRole("button", { name: NOMES[l].botoes[c], exact: true });
export const painel = (page: Page, l: Lingua) => page.getByRole("dialog", { name: NOMES[l].painel, exact: true });
export const campo = (page: Page, l: Lingua, quem: "de" | "ate") => painel(page, l).getByLabel(quem === "de" ? NOMES[l].de : NOMES[l].ate, { exact: true });
