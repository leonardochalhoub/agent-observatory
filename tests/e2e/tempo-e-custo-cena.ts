// Teca, especialista-telas: cena do bloco "Quanto leva e quanto custa" (body.md). Dados inventados ("Loja Aurora", "Horta", "Delta").
// Formato: o do contrato de servidor T-20261222-tempo-e-custo-na-resposta (seção 1): `tarefas` em /api/finops e a rota
// /api/finops/tarefas (lista). Tempo em minutos; custo em nanodólares (US$ 1 = 1e9). Única peça de teste que conhece esse formato.
import type { Page, Route } from "@playwright/test";
import { readFileSync } from "node:fs";

export type Medida = { tipico: number | null; p90: number | null; media: number | null; n: number; poucas: boolean };
export type Soma = { tarefasNano: number | null; concluidasNano: number | null; outrasNano: number | null; foraNano: number | null; totalNano: number | null; diferencaNano: number | null };
export type Recorte = {
  factory: string | null;
  nome: string | null;
  tempo: Medida;
  custo: Medida;
  top10: { fracao: number | null; nano: number | null; totalNano: number | null };
  papeis: { supervisor: Medida; worker: Medida; "sub-worker": Medida };
  semRegistro: number;
  abertas: { n: number; maisAntigaDias: number | null };
  soma: Soma;
};
export type BlocoTarefas = { periodo: { de: string; ate: string }; atual: Recorte; porFactory: Recorte[] };
export type Linha = { tarefa: number | null; titulo: string; factory: string; minutos: number | null; nanoUsd: number | null; estado: string | null; idadeDias: number | null; execucao: number | null; parcial: boolean };

/** Medida da forma do contrato: com n < 10, `poucas` e sem p90 nem média. */
const med = (tipico: number | null, p90: number | null, media: number | null, n: number): Medida => {
  const poucas = n < 10;
  return { tipico: n ? tipico : null, p90: poucas || !n ? null : p90, media: poucas || !n ? null : media, n, poucas };
};
const nulo = (): Medida => med(null, null, null, 0);
const US = (usd: number) => Math.round(usd * 1e9);
const TOP_NULO = { fracao: null, nano: null, totalNano: null };

// Conta dos números (minutos e US$); "Todas", período do mês (n = 10 tarefas com tempo e 2 sem registro).
// Tempo: 30 40 45 50 60 70 80 90 120 600 min → soma 1.185 → média 118,5 min = 2,0 h; típico = o 5º = 60 min = 1,0 h;
//   p90 = 240 min = 4,0 h (declarado pela cena: a conta de posição 0,9 é feita pelo servidor, em outra folha).
// Custo: típico US$ 6,00; p90 17,63; média 101,20 / 10 = US$ 10,12. Top 10: 49,59 de 101,20 = 49%.
// Soma: tarefas 101,20 + fora de tarefa 10,00 = 111,20 = total do FinOps; diferença 0.
// Factories: Aurora 6 tarefas (tempo 50 min), Delta 4 (poucas), Sem factory 0 com tempo e 1 sem registro.
//   Concluídas por factory = tempo.n + semRegistro: 6 + 5 + 1 = 12 = 10 + 2.
const LISTA_10: Linha[] = [
  { tarefa: 1, titulo: "Loja Aurora: vitrine", factory: "aurora", minutos: 600, nanoUsd: US(17.63), estado: "done", idadeDias: null, execucao: null, parcial: false },
  { tarefa: 2, titulo: "Horta Basalto: colheita", factory: "delta", minutos: 120, nanoUsd: US(9), estado: "done", idadeDias: null, execucao: null, parcial: false },
  { tarefa: 3, titulo: "Cedro: ajuste", factory: "delta", minutos: 90, nanoUsd: US(8), estado: "done", idadeDias: null, execucao: null, parcial: false },
  { tarefa: 4, titulo: "Delta: testes", factory: "delta", minutos: 80, nanoUsd: US(7), estado: "done", idadeDias: null, execucao: null, parcial: false },
  { tarefa: 5, titulo: "Farol: relatório", factory: "aurora", minutos: 70, nanoUsd: US(6), estado: "done", idadeDias: null, execucao: null, parcial: false },
  { tarefa: 6, titulo: "Gávea: mapa", factory: "aurora", minutos: 60, nanoUsd: US(6), estado: "done", idadeDias: null, execucao: null, parcial: false },
  { tarefa: 7, titulo: "Estuário: planilha", factory: "aurora", minutos: 50, nanoUsd: US(5), estado: "done", idadeDias: null, execucao: null, parcial: false },
  { tarefa: 8, titulo: "Aurora: pedido", factory: "aurora", minutos: 45, nanoUsd: US(4), estado: "done", idadeDias: null, execucao: null, parcial: false },
  { tarefa: 9, titulo: "Basalto: layout", factory: "delta", minutos: 40, nanoUsd: US(3), estado: "done", idadeDias: null, execucao: null, parcial: false },
  { tarefa: 10, titulo: "Cedro: texto", factory: "delta", minutos: 30, nanoUsd: US(2), estado: "done", idadeDias: null, execucao: null, parcial: false },
];
const ABERTAS: Linha[] = [
  { tarefa: 21, titulo: "Loja Aurora: legado", factory: "aurora", minutos: null, nanoUsd: null, estado: "in_progress", idadeDias: 40, execucao: null, parcial: false },
  { tarefa: 22, titulo: "Farol: fila", factory: "aurora", minutos: null, nanoUsd: null, estado: "planned", idadeDias: 3, execucao: null, parcial: false },
  { tarefa: 23, titulo: "Cedro: rascunho", factory: "delta", minutos: null, nanoUsd: null, estado: "planned", idadeDias: 1, execucao: null, parcial: false },
];
const SEM_REGISTRO: Linha[] = [
  { tarefa: 31, titulo: "Delta: sem horário", factory: "delta", minutos: null, nanoUsd: US(1.5), estado: "done", idadeDias: null, execucao: null, parcial: false },
  { tarefa: 32, titulo: "Cedro: sem horário", factory: "sem-factory", minutos: null, nanoUsd: US(2), estado: "done", idadeDias: null, execucao: null, parcial: false },
];

const TODAS: Recorte = {
  factory: null,
  nome: null,
  tempo: med(60, 240, 118.5, 10),
  custo: med(US(6), US(17.63), US(10.12), 10),
  top10: { fracao: 0.49, nano: US(49.59), totalNano: US(101.2) },
  papeis: { supervisor: med(45, 90, 52, 10), worker: med(20, 40, 24, 24), "sub-worker": med(5, null, null, 3) },
  semRegistro: 2,
  abertas: { n: 3, maisAntigaDias: 40 },
  soma: { tarefasNano: US(101.2), concluidasNano: US(101.2), outrasNano: 0, foraNano: US(10), totalNano: US(111.2), diferencaNano: 0 },
};
const AURORA: Recorte = {
  factory: "aurora",
  nome: "Aurora",
  tempo: med(50, 120, 64, 6),
  custo: med(US(5), US(12), US(6.5), 6),
  top10: TOP_NULO,
  papeis: { supervisor: med(40, 80, 44, 6), worker: med(18, 35, 20, 12), "sub-worker": nulo() },
  semRegistro: 0,
  abertas: { n: 2, maisAntigaDias: 40 },
  soma: { tarefasNano: US(36), concluidasNano: US(36), outrasNano: 0, foraNano: US(4), totalNano: US(40), diferencaNano: 0 },
};
const SEMANA: Recorte = {
  ...TODAS,
  tempo: med(30, 45, 40, 3),
  custo: med(US(3), US(3), US(2.67), 3),
  top10: TOP_NULO,
  semRegistro: 0,
  soma: { tarefasNano: US(8), concluidasNano: US(8), outrasNano: 0, foraNano: US(2), totalNano: US(10), diferencaNano: 0 },
};
const POR_FACTORY: Recorte[] = [
  AURORA,
  { factory: "delta", nome: "Delta", tempo: med(80, 90, 82, 4), custo: med(US(7), US(8), US(7), 4), top10: TOP_NULO, papeis: { supervisor: nulo(), worker: nulo(), "sub-worker": nulo() }, semRegistro: 1, abertas: { n: 1, maisAntigaDias: 1 }, soma: { tarefasNano: US(28), concluidasNano: US(28), outrasNano: 0, foraNano: US(2), totalNano: US(30), diferencaNano: 0 } },
  { factory: "sem-factory", nome: "Sem factory", tempo: nulo(), custo: med(US(37.2), US(37.2), US(37.2), 1), top10: TOP_NULO, papeis: { supervisor: nulo(), worker: nulo(), "sub-worker": nulo() }, semRegistro: 1, abertas: { n: 0, maisAntigaDias: null }, soma: { tarefasNano: US(37.2), concluidasNano: US(37.2), outrasNano: 0, foraNano: US(4), totalNano: US(41.2), diferencaNano: 0 } },
];
const PERIODO = { de: "2026-12-01", ate: "2026-12-31" };

/** O bloco que a cena responde para um período. `atual` é sempre o total de todas as factories: /api/finops não recebe factory (decisão 1); a factory escolhida na tela sai de `porFactory`. */
export function blocoPara(periodo: string): BlocoTarefas {
  if (periodo === "semana") return { periodo: { de: "2026-12-21", ate: "2026-12-24" }, atual: SEMANA, porFactory: POR_FACTORY };
  return { periodo: PERIODO, atual: TODAS, porFactory: POR_FACTORY };
}

/** Listas que `/api/finops/tarefas` devolve, por medida (a quantidade de cada uma bate com o número que a abre). */
const LISTAS: Record<string, Linha[]> = {
  tempo: LISTA_10,
  custo: LISTA_10,
  top10: LISTA_10,
  "sem-registro": SEM_REGISTRO,
  abertas: ABERTAS,
  supervisor: [{ ...LISTA_10[0]!, execucao: 1, minutos: 90 }],
};

/** Operações de exemplo para "Últimas operações": o filtro de Factory só oferece as factories que aparecem aqui (FI-1 escolhe Aurora). Dados inventados. */
const OPS_PADRAO = [
  { id: 1, agente: "agente-a", titulo: "Loja Aurora: vitrine", quando: "2026-12-10T10:00:00Z", projeto: "Loja Aurora", papel: "worker", modelos: ["modelo-x"], cobranca: "api", factory: "aurora", tokens: 1000, nanoUsd: US(2), missing: 0, calls: 3 },
  { id: 2, agente: "agente-b", titulo: "Horta Basalto: colheita", quando: "2026-12-11T10:00:00Z", projeto: "Horta Basalto", papel: "worker", modelos: ["modelo-x"], cobranca: "api", factory: "delta", tokens: 800, nanoUsd: US(1), missing: 0, calls: 2 },
  { id: 3, agente: "agente-c", titulo: "Conversa avulsa", quando: "2026-12-12T10:00:00Z", projeto: "Sem projeto", papel: "supervisor", modelos: ["modelo-x"], cobranca: "api", factory: "sem-factory", tokens: 500, nanoUsd: US(4), missing: 0, calls: 1 },
];

export type OpcoesDaCena = {
  /** operações de "Últimas operações" (o pedido `more=operacoes`) */
  ops?: unknown[];
  /** muda o bloco antes de responder (ex.: diferença na conta) */
  muda?: (bloco: BlocoTarefas) => BlocoTarefas;
  /** servidor antigo: resposta sem o campo `tarefas` */
  semBloco?: boolean;
};

/** Troca /api/finops e /api/finops/tarefas (não o servidor). O período e a factory pedidos escolhem o bloco. */
export async function comBloco(page: Page, { ops = OPS_PADRAO, muda, semBloco = false }: OpcoesDaCena = {}) {
  await moldeSeHouver(page); // sem TEMPO_MOLDE_CSS, não faz nada
  await page.route(/\/api\/finops\?/, async (route: Route) => {
    const url = new URL(route.request().url());
    if (url.searchParams.get("more") === "operacoes") return route.fulfill({ json: { rows: ops } }).catch(() => {});
    const body = await (await route.fetch()).json();
    if (semBloco) {
      delete body.tarefas;
      return route.fulfill({ json: body }).catch(() => {});
    }
    const bloco = blocoPara(url.searchParams.get("period") ?? "mes");
    const final = muda ? muda(structuredClone(bloco)) : bloco;
    body.tarefas = final;
    // o total da página é o total do recorte escolhido, como no contrato (soma.totalNano)
    body.total = { ...body.total, nanoUsd: final.atual.soma.totalNano, calls: 10, agents: 2, missing: 0 };
    body.byFactory = POR_FACTORY.map((f) => ({ key: f.factory, nome: f.nome, metric: { ...body.total, nanoUsd: f.soma.totalNano } }));
    await route.fulfill({ json: body }).catch(() => {});
  });
  await page.route(/\/api\/finops\/tarefas\?/, async (route: Route) => {
    const q = new URL(route.request().url()).searchParams;
    const medida = q.get("medida") ?? "";
    if (!(medida in LISTAS)) return route.fulfill({ status: 400, json: { erro: "medida" } }).catch(() => {});
    // a lista só filtra pela factory que a URL pede (a única que a tela manda para as listas)
    const fab = q.get("factory");
    const linhas = fab ? LISTAS[medida]!.filter((l) => l.factory === fab) : LISTAS[medida];
    await route.fulfill({ json: { medida, linhas } }).catch(() => {});
  });
}

/**
 * Só para a rodada de verificação antes da assinatura: com TEMPO_MOLDE_CSS=<molde.html>, o <style> do molde entra em toda
 * página do teste (antes do carregamento, por addInitScript), sem a linha de PAINEL. Só no navegador de teste; o repositório não muda.
 */
export async function moldeSeHouver(page: Page) {
  const caminho = process.env.TEMPO_MOLDE_CSS;
  if (!caminho) return;
  const html = readFileSync(caminho, "utf8");
  const css = html.slice(html.indexOf("<style>") + 7, html.indexOf("</style>")).replace("/*PAINEL*/", "");
  await page.addInitScript((texto: string) => {
    const põe = () => {
      const estilo = document.createElement("style");
      estilo.textContent = texto;
      document.documentElement.appendChild(estilo);
    };
    if (document.documentElement) põe();
    else document.addEventListener("readystatechange", põe, { once: true });
  }, css);
}
