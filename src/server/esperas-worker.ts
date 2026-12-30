// Tarefa 414: a linha à parte das análises de esperas. Varre ao nascer, a cada minuto e a cada número pedido pela rota.
// Lê o banco sem escrever; quem grava o `esperas.jsonl` é `esperas-guardadas.ts`. Sem `try` na varredura: falha derruba
// a linha, e o próximo pedido abre outra.
import { isMainThread, parentPort, Worker, workerData } from "node:worker_threads";
import type { Config } from "./config";
import { openDb } from "./db";
import { gravacaoLigada, varreEsperas } from "./esperas-guardadas";
import { aquiMesmo, runtime } from "./runtime";

const INTERVALO_MS = 60_000;

/** O que a linha recebe ao nascer; a chave própria evita que outra linha que importe este arquivo comece a varrer. */
interface Partida {
  esperas: { dbPath: string; config: Config };
}

/** O laço da linha à parte: uma tarefa por vez, deixando entrar os pedidos entre uma e outra. */
function trabalha({ dbPath, config }: Partida["esperas"]): void {
  const db = openDb(dbPath, { readOnly: true });
  aquiMesmo(db, config);
  const pedidas = new Set<number>();
  const limite = Number(process.env.OBS_ESPERAS_CARGA) || undefined;
  let varrendo = false;
  /** Uma varredura inteira; se já há uma, ela mesma vê os pedidos novos. */
  const varre = async () => {
    if (varrendo) return;
    varrendo = true;
    for (const passo of varreEsperas(db, { pedidas, limite })) await new Promise((solta) => setImmediate(solta, passo));
    varrendo = false;
  };
  parentPort!.on("message", (numero: number | null) => {
    if (numero !== null) pedidas.add(numero);
    void varre();
  });
  setInterval(() => void varre(), INTERVALO_MS);
  void varre();
}

const loja = globalThis as typeof globalThis & { esperas?: Worker };

/** Liga a linha (uma por processo) e, com número, põe a tarefa na fila. Falha em abrir não chega a quem pediu. */
export function pedeEsperas(numero?: number): void {
  if (!gravacaoLigada() || process.env.OBS_SO_CONTAS === "1") return;
  try {
    let linha = loja.esperas;
    if (!linha) {
      const partida: Partida = { esperas: { dbPath: process.env.OBS_DB || "data/obs.db", config: runtime().config } };
      const nova = new Worker(new URL("./esperas-worker.ts", import.meta.url), { workerData: partida });
      nova.unref();
      /** A linha saiu: o próximo pedido abre outra. */
      const cai = () => {
        if (loja.esperas === nova) loja.esperas = undefined;
      };
      // sem a mensagem do erro: pode citar caminho ou conteúdo
      nova.on("error", cai);
      nova.on("exit", cai);
      loja.esperas = linha = nova;
    }
    linha.postMessage(numero ?? null);
  } catch {
    // sem o erro: pode citar caminho
  }
}

if (!isMainThread && (workerData as Partial<Partida> | null)?.esperas) trabalha((workerData as Partida).esperas);
