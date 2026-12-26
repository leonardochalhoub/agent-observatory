// F38 respostas-prontas: a linha à parte. Faz as contas pesadas com a própria conexão do banco; o site segue livre.
import { parentPort, workerData } from "node:worker_threads";
import { GET as agentes } from "@/app/api/agentes/route";
import { GET as agile } from "@/app/api/agile/route";
import { GET as agileTrabalho } from "@/app/api/agile/trabalho/route";
import { GET as bots } from "@/app/api/bots/route";
import { GET as caminho } from "@/app/api/caminho/route";
import { GET as dashboard } from "@/app/api/dashboard/route";
import { GET as desempenho } from "@/app/api/desempenho/route";
import { GET as factories } from "@/app/api/factories/route";
import { GET as fluxo } from "@/app/api/factories/fluxo/route";
import { GET as faixa } from "@/app/api/faixa/route";
import { GET as finops } from "@/app/api/finops/route";
import { GET as finopsTarefas } from "@/app/api/finops/tarefas/route";
import { GET as quadro } from "@/app/api/quadro/route";
import { GET as runs } from "@/app/api/runs/route";
import { GET as tarefas } from "@/app/api/tarefas/route";
import { GET as tipos } from "@/app/api/tipos/route";
import { GET as tokenomics } from "@/app/api/tokenomics/route";
import { GET as camadas } from "@/app/api/tokenomics/camadas/route";
import { GET as traces } from "@/app/api/traces/route";
import { openDb } from "./db";
import { aquiMesmo, reply } from "./runtime";
import { tabelaDeTraces } from "./traces";

type Rota = (request: Request) => Response | Promise<Response>;
const ROTAS = new Map<string, Rota>([
  ["/api/agentes", agentes],
  ["/api/agile", agile],
  ["/api/agile/trabalho", agileTrabalho],
  ["/api/bots", bots],
  ["/api/caminho", caminho],
  ["/api/dashboard", dashboard],
  ["/api/desempenho", desempenho],
  ["/api/factories", factories],
  ["/api/factories/fluxo", fluxo],
  ["/api/faixa", faixa],
  ["/api/finops", finops],
  ["/api/finops/tarefas", finopsTarefas],
  ["/api/quadro", quadro],
  ["/api/runs", runs],
  ["/api/tarefas", tarefas],
  ["/api/tipos", tipos],
  ["/api/tokenomics", tokenomics],
  ["/api/tokenomics/camadas", camadas],
  ["/api/traces", traces],
  // a tabela da lista de Traces: só a linha à parte conhece este endereço, o site não o publica
  ["/interno/traces", () => reply(tabelaDeTraces)],
]);

const { dbPath } = workerData as { dbPath: string };
aquiMesmo(openDb(dbPath, { readOnly: true }));

parentPort!.on("message", async ({ id, url }: { id: number; url: string }) => {
  let status = 500;
  let corpo = JSON.stringify({ erro: "falha interna" });
  try {
    const rota = ROTAS.get(new URL(url).pathname);
    if (rota === undefined) throw new Error("rota desconhecida");
    const r = await rota(new Request(url));
    status = r.status;
    corpo = await r.text();
  } catch {
    // a rota lançou: 500 sem mensagem, que pode citar caminho ou conteúdo
  }
  parentPort!.postMessage({ id, status, corpo });
});
