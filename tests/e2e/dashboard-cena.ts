// F13a: cena inventada da página principal, com os tamanhos medidos nos dados reais (título de 130 letras, pergunta de 380,
// relato de 170, custo minúsculo, 17 esperando, custo de cinco algarismos). Nenhum texto é real.
import type { Page } from "@playwright/test";

export const AGORA = "2026-12-22T22:00:00.000Z";
const iso = (min: number) => new Date(Date.parse(AGORA) - min * 60_000).toISOString();
const total = (nanoUsd: number | null, min: number | null, missing = 0) => ({
  tokens: { input: 1, output: 1, cacheWriteShort: 0, cacheWriteLong: 0, cacheRead: 0, total: 2 },
  nanoUsd, missing, calls: 9, startedAt: null, endedAt: null, durationMs: min === null ? null : min * 60_000, agents: 9,
});

export const PERGUNTA =
  "O relatório novo está pronto e bate com a planilha. Falta uma escolha sua: publicar hoje, com as três tabelas antigas ainda no fim da página, ou esperar até amanhã cedo, quando a versão curta fica pronta e as tabelas saem de vez? Publicar hoje não apaga nada, e dá para trocar depois sem perder o endereço da página nem os filtros que você já guardou nesta semana.";
export const TITULO_LONGO =
  "Refazer a página de custos com o total do mês à vista, o maior valor de cada dia marcado e o texto de cada gráfico em linguagem simples";
export const RELATO = "O comando terminou com erro 1 na etapa de conferência e ninguém está refazendo. Faltou o arquivo de exemplo na pasta de testes.";

/** O passo do cartão como o servidor o manda (`marco`): o da coluna, pelo código e pelo texto do estado (folha datas-dos-passos). */
const passoDe = (codigo: string, texto: string): string =>
  codigo === "criado" ? "pedida" : codigo === "concluido" ? "concluida" : codigo === "sem-sinal" ? "ociosa" : codigo === "esperando" ? (texto === "Esperando você" ? "esperandoVoce" : "esperando") : "comecou";
export function cartao(numero: number, titulo: string, codigo: string, texto: string, min: number, resto: Record<string, unknown> = {}) {
  return { numero, titulo, bot: "Bot de engenharia", estado: { codigo, texto }, esperaVoce: false, motivo: null, relato: null, desde: iso(min), workers: 0, total: total(null, null), marco: { passo: passoDe(codigo, texto), em: iso(min) }, ...resto };
}
export type Cartao = ReturnType<typeof cartao>;

const voce = (numero: number, titulo: string, min: number, resto = {}) => cartao(numero, titulo, "esperando", "Esperando você", min, { esperaVoce: true, motivo: "Espera a sua leitura.", ...resto });
const PLANEJADA = [
  cartao(501, "Avisar quando um modelo não tiver preço", "criado", "Planejada", 12),
  cartao(502, TITULO_LONGO, "criado", "Planejada", 300, { motivo: "A última tentativa falhou", relato: "O teste de tela parou no terceiro caso." }),
  cartao(503, "Comparar dois períodos no mesmo gráfico", "criado", "Planejada", 3000, { motivo: "Uma etapa terminou. A próxima está na fila." }),
  cartao(504, "Agrupar as tarefas por projeto", "criado", "Planejada", 4800),
];
const ANDAMENTO = [
  cartao(511, "Corrigir o filtro de período da lista", "andamento", "Em andamento", 3, { workers: 3, total: total(2_150_000_000, 26) }),
  cartao(512, "Escrever os testes do cadastro", "andamento", "Em andamento", 41, { workers: 1, total: total(40_000, 1) }),
  cartao(513, "Separar os erros por tipo", "ocioso", "Entre uma etapa e outra", 7, { total: total(1_530_000_000, 65, 4) }),
];
const ESPERANDO = [
  voce(521, "Publicar a nova versão da página de custos", 9, { motivo: PERGUNTA, total: total(2_950_000_000, 41) }),
  voce(522, "Escolher o desenho da tela inicial", 130, { motivo: "Precisa da sua escolha entre duas telas." }),
  ...Array.from({ length: 9 }, (_, i) => voce(523 + i, `Rever o texto ${i + 1}`, 200 + i)),
  ...Array.from({ length: 6 }, (_, i) => cartao(541 + i, `Atualizar os preços ${i + 1}`, "esperando", "Esperando", 600 + i, { motivo: "Espera a tabela nova do fornecedor." })),
];
export const COM_ERRO = [cartao(551, "Gerar o relatório de presença da turma", "falhou", "Com erro", 2, { motivo: "A última tentativa falhou", relato: RELATO, total: total(1_180_000_000, 12) })];
/** Uma lista de concluídas, da mais nova para a mais antiga. */
export const prontas = (quantas: number) => Array.from({ length: quantas }, (_, i) => cartao(561 + i, `Tarefa pronta ${i + 1}`, "concluido", "Concluída", 5 + i * 90, { total: total(360_000_000 * (i + 1), 12 * (i + 1)) }));
const CONCLUIDA = prontas(31);

const ROTULOS: Record<string, string> = { dia: "22/12/2026", semana: "21/12/2026 a 27/12/2026", mes: "01/12/2026 a 31/12/2026", "6meses": "01/07/2026 a 31/12/2026" };

export type Colunas = Record<"planejada" | "andamento" | "esperando" | "erro" | "concluida", Cartao[]>;
export const colunas = (c: Partial<Colunas> = {}): Colunas => ({ planejada: PLANEJADA, andamento: ANDAMENTO, esperando: ESPERANDO, erro: [], concluida: CONCLUIDA, ...c });

/** Resposta de `/api/quadro`: em cada coluna, um cartão para cada tarefa que o total conta. */
export function quadroFalso(periodo = "semana", c: Colunas = colunas()) {
  const nomes = { planejada: "Planejada", andamento: "Em andamento", esperando: "Esperando", erro: "Com erro", concluida: "Concluída" };
  const lista = (Object.keys(nomes) as (keyof Colunas)[]).map((id) => ({ id, nome: nomes[id], total: c[id].length, cartoes: c[id] }));
  return { periodo: { chave: periodo, rotulo: ROTULOS[periodo] ?? "" }, total: 200, canceladas: 2, concluidasFora: 20, concluidasAntes: 28 as number | null, colunas: lista };
}

/** Resposta de `/api/dashboard`, com o que cada caso muda. */
export function dashboardFalso(periodo = "semana", muda: Record<string, unknown> = {}) {
  return {
    periodo: { chave: periodo, de: "2026-12-21T03:00:00.000Z", ate: "2026-12-28T03:00:00.000Z", rotulo: ROTULOS[periodo] ?? "" },
    anterior: { de: "2026-12-14T03:00:00.000Z", ate: "2026-12-15T22:00:00.000Z", rotulo: "a semana anterior" } as unknown,
    semComparacao: null as string | null,
    custo: { nanoUsd: 12_873_880_000_000 as number | null, antes: 11_500_000_000_000 as number | null, semPreco: 0, modelosSemPreco: [] as string[] },
    execucoes: { total: 1491, antes: 896 as number | null },
    tempo: { ms: 1_443_600_000 as number | null, antes: 1_443_600_000 as number | null },
    aceite: { aceitas: 151, total: 187, antes: { aceitas: 70, total: 142 } as { aceitas: number; total: number } | null },
    leitura: { em: AGORA as string | null, orcaForaDesde: null as string | null, arquivosComErro: 0, arquivos: [] as string[] },
    ...muda,
  };
}

export interface Cena {
  dashboard: (periodo: string) => unknown;
  quadro: (periodo: string) => unknown;
  /** período de cada pedido, na ordem */
  pedidos: { dashboard: string[]; quadro: string[] };
}

/** Troca as duas rotas do servidor pela cena; quem chama pode mudar `dashboard` e `quadro` no meio do teste. `null` = erro 500. */
export async function cena(page: Page, inicio: Partial<Omit<Cena, "pedidos">> = {}): Promise<Cena> {
  const c: Cena = { dashboard: (p) => dashboardFalso(p), quadro: (p) => quadroFalso(p), pedidos: { dashboard: [], quadro: [] }, ...inicio };
  for (const rota of ["dashboard", "quadro"] as const)
    await page.route(`**/api/${rota}?*`, async (route) => {
      const periodo = new URL(route.request().url()).searchParams.get("periodo") ?? "(sem)";
      c.pedidos[rota].push(periodo);
      const json = c[rota](periodo);
      await (json === null ? route.fulfill({ status: 500, json: { error: "falha de propósito" } }) : route.fulfill({ json: json as object }));
    });
  return c;
}

/** EventSource falso: o teste decide quando chega um aviso. Chame antes do primeiro `goto`. */
export async function avisosFalsos(page: Page) {
  await page.addInitScript(() => {
    const w = window as any;
    w.__fontes = [];
    w.EventSource = class extends EventTarget {
      constructor() { super(); w.__fontes.push(this); }
      close() {}
    };
  });
  let n = 0;
  return {
    pronto: () => page.waitForFunction(() => (window as any).__fontes.length > 0),
    manda: (runIds: number[] = [1]) =>
      page.evaluate((data) => (window as any).__fontes.at(-1).dispatchEvent(Object.assign(new Event("change"), { data })), JSON.stringify({ ts: `t${++n}`, runIds })),
  };
}
