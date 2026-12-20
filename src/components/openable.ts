import type { RunSummary } from "@/server/metrics";

// quem pode ser aberto: a lista mostra só estes (o servidor filtra), e o grafo só aceita estes
type R = Pick<RunSummary, "child" | "kind" | "source" | "role">;
const tipoAbrivel = (r: R) => r.kind === "main" || r.kind === "bot" || (r.source === "fabrica" && r.role === "supervisor");
export const openable = (r: R) => !r.child && tipoAbrivel(r);
// filha despachada por spawn: abre como trace próprio, com a linha "Parte de"
export const despachada = (r: R) => r.child && r.role !== "judge" && tipoAbrivel(r);
export const abre = (r: R & { parte?: unknown }) => openable(r) || !!r.parte;
