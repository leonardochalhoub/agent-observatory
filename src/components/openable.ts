import type { RunSummary } from "@/server/metrics";

// quem pode ser aberto: a lista mostra só estes (o servidor filtra), e o grafo só aceita estes
export const openable = (r: Pick<RunSummary, "child" | "kind" | "source" | "role">) =>
  !r.child && (r.kind === "main" || r.kind === "bot" || (r.source === "fabrica" && r.role === "supervisor"));
