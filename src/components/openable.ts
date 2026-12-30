import type { RunSummary } from "@/server/metrics";

// quem pode ser aberto: a lista mostra só estes (o servidor filtra), e o grafo só aceita estes
type R = Pick<RunSummary, "child" | "kind" | "source" | "role">;
/** Verdadeiro para sessão principal, sessão de bot ou supervisor registrado pela Factory. */
const tipoAbrivel = (r: R) => r.kind === "main" || r.kind === "bot" || (r.source === "fabrica" && r.role === "supervisor");
/** Verdadeiro se a execução aparece na lista e pode ser aberta: não é filha e é de um tipo que abre. */
export const openable = (r: R) => !r.child && tipoAbrivel(r);
// filha despachada por spawn: abre como trace próprio, com a linha "Chamado por"
/** Verdadeiro para filha despachada, que abre como trace próprio. */
export const despachada = (r: R) => r.child;
/** Verdadeiro se o endereço da execução pode ser aberto: as da lista e as que têm a marca de parte. */
export const abre = (r: R & { parte?: unknown }) => openable(r) || !!r.parte;
