import { isMainThread } from "node:worker_threads";
import { intervaloDoPedido } from "@/server/factories";
import { PERIODOS } from "@/server/dashboard";
import { type Quadro, quadro } from "@/server/quadro";
import { badRequest, now, reply } from "@/server/runtime";
import { type UsoMaquina, leUsoMaquina } from "@/server/uso-maquina";

/**
 * Sucesso do quadro, com `maquina` (CPU e RAM) só quando a conta roda na linha do worker.
 * No fallback, a conta roda na linha principal e a máquina fica de fora: não se mede CPU ali.
 */
const comMaquina = (corpo: Quadro): Quadro & { maquina?: UsoMaquina } => {
  if (isMainThread) return corpo;
  const maquina = leUsoMaquina();
  return maquina === undefined ? corpo : { ...corpo, maquina };
};

/** Sem `periodo`, a semana. `periodo=intervalo` pede `from` e `to` (as mesmas regras de /api/factories); outro valor é 400. */
export function GET(request: Request) {
  const q = new URL(request.url).searchParams;
  const raw = q.get("periodo") ?? "semana";
  if (raw === "intervalo") {
    const custom = intervaloDoPedido(q);
    if (custom === null) return badRequest();
    return reply((db) => comMaquina(quadro(db, "intervalo", now(), custom)), request);
  }
  const periodo = PERIODOS.find((p) => p === raw);
  if (!periodo) return badRequest();
  return reply((db) => comMaquina(quadro(db, periodo, now())), request);
}
