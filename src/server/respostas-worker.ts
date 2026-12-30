// F38 respostas-prontas: a linha à parte. Faz as contas pesadas com a própria conexão do banco; o site segue livre.
import { parentPort, workerData } from "node:worker_threads";
import { GET as agentes } from "@/app/api/agentes/route";
import { GET as agile } from "@/app/api/agile/route";
import { GET as agileTrabalho } from "@/app/api/agile/trabalho/route";
import { GET as bots } from "@/app/api/bots/route";
import { GET as caminho } from "@/app/api/caminho/route";
import { GET as comparacaoTempo } from "@/app/api/comparacao-tempo/route";
import { GET as dashboard } from "@/app/api/dashboard/route";
import { GET as desempenho } from "@/app/api/desempenho/route";
import { GET as factories } from "@/app/api/factories/route";
import { GET as fluxo } from "@/app/api/factories/fluxo/route";
import { GET as faixa } from "@/app/api/faixa/route";
import { GET as finops } from "@/app/api/finops/route";
import { GET as finopsTarefas } from "@/app/api/finops/tarefas/route";
import { GET as ingest } from "@/app/api/ingest/route";
import { GET as lista } from "@/app/api/lista/route";
import { GET as quadro } from "@/app/api/quadro/route";
import { GET as runs } from "@/app/api/runs/route";
import { GET as siglas } from "@/app/api/siglas/route";
import { GET as tarefas } from "@/app/api/tarefas/route";
import { GET as tarefa } from "@/app/api/tarefas/[n]/route";
import { GET as composicao } from "@/app/api/tarefas/[n]/composicao/route";
import { GET as tipos } from "@/app/api/tipos/route";
import { GET as spec } from "@/app/api/tarefas/[n]/spec/route";
import { GET as arvoreDaExecucao } from "@/app/api/runs/[id]/tree/route";
import { GET as tokenomics } from "@/app/api/tokenomics/route";
import { GET as camadas } from "@/app/api/tokenomics/camadas/route";
import { GET as traces } from "@/app/api/traces/route";
import { openDb } from "./db";
import { comparacoesDeTempo } from "./metrics";
import { aquiMesmo, COMPARACAO_GERAL, reply } from "./runtime";
import { tabelaDeTraces } from "./traces";

// o contexto só é usado pelas rotas dinâmicas ([n] da tarefa, [id] da execução); as outras recebem e ignoram
type Contexto = { params: Promise<{ n: string; id: string }> };
type Rota = (request: Request, contexto: Contexto) => Response | Promise<Response>;
const ROTAS = new Map<string, Rota>([
  ["/api/agentes", agentes],
  ["/api/agile", agile],
  ["/api/agile/trabalho", agileTrabalho],
  ["/api/bots", bots],
  ["/api/caminho", caminho],
  ["/api/comparacao-tempo", comparacaoTempo],
  ["/api/dashboard", dashboard],
  ["/api/desempenho", desempenho],
  ["/api/factories", factories],
  ["/api/factories/fluxo", fluxo],
  ["/api/faixa", faixa],
  ["/api/finops", finops],
  ["/api/finops/tarefas", finopsTarefas],
  ["/api/ingest", ingest],
  ["/api/lista", lista],
  ["/api/quadro", quadro],
  ["/api/runs", runs],
  ["/api/siglas", siglas],
  ["/api/tarefas", tarefas],
  ["/api/tarefas/[n]", tarefa],
  ["/api/tarefas/[n]/composicao", composicao],
  ["/api/tarefas/[n]/spec", spec],
  ["/api/runs/[id]/tree", arvoreDaExecucao],
  ["/api/tipos", tipos],
  ["/api/tokenomics", tokenomics],
  ["/api/tokenomics/camadas", camadas],
  ["/api/traces", traces],
  // a tabela da lista de Traces: só a linha à parte conhece este endereço, o site não o publica
  ["/interno/traces", () => reply(tabelaDeTraces)],
  // a comparação de todas as tarefas numa conta: a rota do site tira dela a da tarefa pedida
  [COMPARACAO_GERAL, () => reply(comparacoesDeTempo)],
]);

const { dbPath } = workerData as { dbPath: string };
aquiMesmo(openDb(dbPath, { readOnly: true }));

// /api/tarefas/<n> (e /composicao, /spec) e /api/runs/<id>/tree (só dígitos, até 15) caem nas entradas com [n] e [id]; o número vai no contexto da rota
const TAREFA = /^\/api\/tarefas\/(\d{1,15})(\/composicao|\/spec)?$/;
const ARVORE = /^\/api\/runs\/(\d{1,15})\/tree$/;

parentPort!.on("message", async ({ id, url }: { id: number; url: string }) => {
  let status = 500;
  let corpo = JSON.stringify({ erro: "falha interna" });
  try {
    const { pathname } = new URL(url);
    const porNumero = TAREFA.exec(pathname);
    const daExecucao = ARVORE.exec(pathname);
    const rota = ROTAS.get(porNumero ? `/api/tarefas/[n]${porNumero[2] ?? ""}` : daExecucao ? "/api/runs/[id]/tree" : pathname);
    if (rota === undefined) throw new Error("rota desconhecida");
    const r = await rota(new Request(url), { params: Promise.resolve({ n: porNumero?.[1] ?? "", id: daExecucao?.[1] ?? "" }) });
    status = r.status;
    corpo = await r.text();
  } catch {
    // a rota lançou: 500 sem mensagem, que pode citar caminho ou conteúdo
  }
  parentPort!.postMessage({ id, status, corpo });
});
