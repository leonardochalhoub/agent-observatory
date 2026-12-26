// F65 trace-na-ordem: cena sintética da página /traces/<id>. Dados inventados ("Loja Aurora"), rotas mockadas com a forma do anexo A.
// O servidor da folha 1 (trace-passos) não precisa existir: as rotas /passos e /json são interceptadas aqui.
import type { Page } from "@playwright/test";

export const TRACE_ID = 9800;
export const PAI_ID = 9790;

export const trace = {
  id: TRACE_ID, name: "Agente da Loja Aurora", papel: "worker", especialista: "agentspec:python:python-developer", project: "loja-aurora", tarefa: "Vitrine nova",
  semProva: null, model: "claude-sonnet-5-5", effort: "low", temperature: "1,0 · padrão fixo da API", startedAt: "2026-12-13T12:00:00.000Z", endedAt: "2026-12-13T12:01:30.000Z",
  durationMs: 90_000, tokens: 1_000, nanoUsd: 2_500_000_000, spans: 58, tools: 38, errors: 1, status: "done",
  tokensBy: { input: 100, output: 200, cacheWriteShort: 300, cacheWriteLong: 0, cacheRead: 400 }, turnos: 3, chamadas: 5, contextoMax: 123_456,
};
export const pai = { id: PAI_ID, name: "Supervisor da Loja Aurora", papel: "supervisor" };
export const filhos = [{ id: 9801, name: "Subagente de preços", papel: "sub-worker" }, { id: 9802, name: "Juiz da vitrine", papel: "juiz" }];

export const msg = (role: string, text: string, extra: object = {}) => ({ role, name: null, text, truncated: false, cutAtBytes: null, segredos: 0, fonte: "/tmp/sintetico.jsonl:7", ...extra });

// 40 linhas inteiras: o bloco de texto tem mais linhas do que cabe em qualquer janela do teste
export const LONGO = Array.from({ length: 40 }, (_, i) => `Linha ${i + 1} da entrega da Loja Aurora.`).join("\n");
export const RECEBEU = msg("user", `Monte a vitrine da Loja Aurora.\n\n${LONGO}`);
export const ENTREGOU = msg("assistant", LONGO);

const modelo = (n: number, filhos: object[] = [], texto: string | null = `Vou montar a vitrine ${n}`) => ({
  id: `m${n}`, kind: "modelo", inicioMs: (1_000 + n * 4_000) as number | null, duracaoMs: 3_000, erro: false,
  frase: texto === null ? { tipo: "semTexto" } : { tipo: "texto", texto }, tokens: 120, nanoUsd: 1_000_000, filhos, resumo: texto, tem: { entrada: true, saida: true },
});
export const ferramenta = (id: string, inicioMs: number | null, frase: object, erro = false, nome = "Read") => ({ id, kind: "ferramenta", ferramenta: nome, inicioMs, duracaoMs: 80, erro, frase, resumo: `trecho de ${id}` as string | null, tem: { entrada: true, saida: true } });

/** 58 passos (20 respostas, 38 ferramentas), um erro: a ferramenta f3-2 (rodou os testes). */
export function passosDe58() {
  const passos = Array.from({ length: 20 }, (_, i) => {
    const n = i + 1;
    const qtd = n <= 18 ? 2 : 1;
    const filhos = Array.from({ length: qtd }, (__, j) => {
      const id = `f${n}-${j + 1}`;
      if (n === 3 && j === 1) return ferramenta(id, 13_000 + 1_000, { tipo: "rodou", texto: "npm test" }, true, "Bash");
      return ferramenta(id, 1_000 + n * 4_000 + 500 + j * 100, { tipo: "leu", arquivo: `item-${n}-${j + 1}.ts`, pasta: "src/vitrine" });
    });
    return modelo(n, filhos);
  });
  return { recebeu: RECEBEU, entregou: ENTREGOU, contexto: [], passos, total: 58, ferramentas: 38, erros: 1 };
}

/** Uma resposta com 9 ferramentas; a oitava (f1-8) falhou. Pelo corte de 5, mostra 3 + a que falhou + "+ 5 ferramentas". */
export function passosDeNove() {
  const filhos = Array.from({ length: 9 }, (_, j) =>
    j === 7 ? ferramenta(`f1-${j + 1}`, 2_000, { tipo: "rodou", texto: "npm test" }, true, "Bash") : ferramenta(`f1-${j + 1}`, 2_000 + j * 100, { tipo: "leu", arquivo: `arquivo-${j + 1}.ts`, pasta: "src" }));
  return { recebeu: RECEBEU, entregou: ENTREGOU, contexto: [], passos: [modelo(1, filhos)], total: 10, ferramentas: 9, erros: 1 };
}

/** O JSON de um passo do /io: a entrada e a saída do passo, com o texto inventado do id. */
export const io = (passo: string) => ({
  kind: passo.startsWith("f") ? "ferramenta" : "modelo",
  input: [msg("user", `Entrada do passo ${passo}`)],
  output: [msg("assistant", `Saída do passo ${passo}`)],
});

export interface Cena {
  passos?: object;
  trace?: object;
  json?: object;
  /** resposta do /io por id do passo: texto inventado, ou erro */
  io?: (passo: string) => object | "falha";
}

/** Registra as rotas da página. Devolve a lista dos pedidos /api que a página fez (caminho, sem a query). */
export async function cena(page: Page, opts: Cena = {}) {
  const pedidos: string[] = [];
  page.on("request", (r) => {
    const caminho = new URL(r.url()).pathname;
    if (caminho.startsWith("/api/")) pedidos.push(caminho);
  });
  // a página de um trace sempre tem a faixa do caminho (36 px): sem ela, as medidas do anexo C (linhas de texto que cabem) saem outras
  await page.route("**/api/caminho?*", (route) => route.fulfill({ json: { passos: [{ tipo: "factory", nome: "Factory da Loja Aurora", href: "/factories/loja-aurora" }, { tipo: "trace", nome: "Agente da Loja Aurora", href: null }], abas: null } }));
  await page.route(`**/api/traces/${TRACE_ID}`, (route) => route.fulfill({ json: { trace: opts.trace ?? trace, pai, filhos } }));
  await page.route(`**/api/traces/${TRACE_ID}/passos`, (route) => route.fulfill({ json: opts.passos ?? passosDe58() }));
  await page.route(`**/api/traces/${TRACE_ID}/json*`, (route) =>
    route.fulfill({ json: opts.json ?? { trace, passos: [] }, headers: { "content-disposition": `attachment; filename="trace-${TRACE_ID}.json"` } }));
  await page.route(`**/api/runs/${TRACE_ID}/spans/*/io`, (route) => {
    const passo = route.request().url().split("/").at(-2)!;
    const resposta = opts.io ? opts.io(passo) : io(passo);
    if (resposta === "falha") return route.fulfill({ status: 500, json: { error: "falha" } });
    return route.fulfill({ json: resposta });
  });
  return { apis: () => pedidos.slice() };
}
