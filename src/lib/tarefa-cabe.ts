// F64 tarefa-cabe: a altura da caixa da arquitetura na página da tarefa e o lugar da legenda. Função pura, sem DOM.
// Constantes da tabela da folha: borda do grupo 1, margem 16, bordas da caixa 2, linha dos botões 35, legenda no pé 34,
// desenho mínimo 340 e folga da barra 16. O pé usa 71 = 35 + 2 + 34 (linha dos botões, bordas e legenda).
const BORDA_GRUPO = 1;
const MARGEM = 16;
const PISO = 377;
const PE = 71;
const DESENHO_MINIMO = 340;
const FOLGA_BARRA = 16;

export type LugarLegenda = "barra" | "pe" | "fora";

/**
 * Altura em px da caixa da arquitetura e lugar da legenda (`barra`, `pe` ou `fora`). `frase` e `abaixo` omitidos valem 0.
 * Em `barra` e `fora` a altura não desce do piso (377 menos `frase` e `abaixo`); `pe` exige ao menos 340 px de desenho.
 */
export function caixaDaTarefa({
  janela,
  topo,
  rodape,
  livreNaBarra,
  larguraLegenda,
  frase = 0,
  abaixo = 0,
}: {
  janela: number;
  topo: number;
  rodape: number;
  livreNaBarra: number;
  larguraLegenda: number;
  /** altura da frase do passo com a margem de cima: o piso desce o mesmo tanto, para a página não crescer */
  frase?: number;
  /** altura da nota sem dado embaixo do grafo, com a margem de cima: a caixa cede o mesmo tanto, pelo mesmo motivo */
  abaixo?: number;
}): { caixa: number; legenda: LugarLegenda } {
  const a = Math.floor(janela - topo - BORDA_GRUPO - MARGEM - rodape - abaixo);
  const piso = PISO - frase - abaixo;
  if (livreNaBarra >= larguraLegenda + FOLGA_BARRA) return { caixa: Math.max(a, piso), legenda: "barra" };
  if (a - PE >= DESENHO_MINIMO) return { caixa: a, legenda: "pe" };
  return { caixa: Math.max(a, piso), legenda: "fora" };
}
