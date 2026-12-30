// Endereços de página no idioma escolhido. O interno (pastas de src/app) é em português; só os segmentos do caminho mudam.
import type { Idioma } from "./idioma";

/** interno (português), espanhol, inglês */
type Nomes = [string, string, string];
const PAGINAS: Nomes[] = [
  ["agentes", "agentes", "agents"],
  ["desempenho", "desempeno", "performance"],
  ["execucoes", "ejecuciones", "runs"],
  ["ingestao", "ingesta", "ingestion"],
  ["linhagem", "linaje", "lineage"],
  ["lista", "lista", "list"],
  ["tarefas", "tareas", "tasks"],
  ["tipos-de-tarefas", "tipos-de-tareas", "task-types"],
  ["vigia", "vigia", "watcher"],
];
/** o segundo segmento, só dentro de /agile */
const DO_AGILE: Nomes[] = [["epicos", "epicas", "epics"]];
const COLUNA: Record<Idioma, 0 | 1 | 2> = { pt: 0, es: 1, en: 2 };

/** O caminho (sem query nem hash) com cada segmento traduzível na coluna pedida, venha em qualquer dos três idiomas. Id e chave não mudam. */
function muda(url: string, coluna: 0 | 1 | 2): string {
  // externo, relativo e /api ficam como vieram
  if (!url.startsWith("/") || url.startsWith("//") || /^\/api([/?#]|$)/.test(url)) return url;
  const corte = url.search(/[?#]/);
  const caminho = corte < 0 ? url : url.slice(0, corte);
  const partes = caminho.split("/");
  /** Troca o segmento `i` do caminho pelo nome na coluna pedida; segmento fora da tabela fica. */
  const troca = (i: number, tabela: Nomes[]) => {
    const nomes = tabela.find((n) => n.includes(partes[i]!));
    if (nomes) partes[i] = nomes[coluna];
  };
  if (partes[1] === "agile") {
    if (partes.length > 2) troca(2, DO_AGILE);
  } else troca(1, PAGINAS);
  return partes.join("/") + url.slice(caminho.length);
}

/** O endereço como a pessoa o vê, no idioma dado. */
export const local = (url: string, idioma: Idioma): string => muda(url, COLUNA[idioma]);
/** O endereço interno, o que o código compara. */
export const canonico = (url: string): string => muda(url, 0);

/** As reescritas do `next.config.ts`: cada caminho traduzido, com ou sem id, leva ao interno. */
export const reescritas = (): { source: string; destination: string }[] =>
  [...PAGINAS.map((n) => n.map((s) => `/${s}`)), ...DO_AGILE.map((n) => n.map((s) => `/agile/${s}`))].flatMap(([interno, ...outros]) =>
    [...new Set(outros)]
      .filter((visivel) => visivel !== interno)
      .flatMap((visivel) => [
        { source: visivel, destination: interno! },
        { source: `${visivel}/:id`, destination: `${interno}/:id` },
      ]),
  );
