// Segunda conta do Engenheiro N vezes: as linhas de código prontas no período e a conta pelo tamanho do código.
// Pura: sem DOM, sem disco, sem rede. Os números e a fonte vêm de config/tokenomics.json (bloco `codigo`).

export type Linhas = { codigo: number; teste: number };
/** factory → dia de São Paulo → [código, teste] no fim desse dia */
export type DiasCodigo = Record<string, Record<string, [number, number]>>;
export type Cenario = "baixo" | "provavel" | "alto";
export type CodigoCfg = {
  de?: string;
  pessoasMes: number;
  fator: number;
  cenarios: Record<Cenario, { B: number; E: number }>;
  fonte: { titulo: string; url: string };
};
export type ContaCodigo = { linhas: Linhas | null; soDeUma: boolean; horas: [number, number, number] | null; N: [number, number, number] | null };

const CENARIOS: readonly Cenario[] = ["baixo", "provavel", "alto"];
const DIA_MS = 86_400_000;

/** O dia de São Paulo que vem antes (AAAA-MM-DD). */
export function diaAnterior(dia: string): string {
  return new Date(Date.parse(`${dia}T00:00:00Z`) - DIA_MS).toISOString().slice(0, 10);
}

/** Linhas de uma factory no período: fim de `ate` menos fim do dia anterior a `de`, nunca abaixo de zero. `null` sem um dos dois fins. */
function linhasDeUma(fins: Record<string, [number, number]>, de: string, ate: string): Linhas | null {
  const inicio = fins[diaAnterior(de)];
  const fim = fins[ate];
  if (!inicio || !fim) return null;
  return { codigo: Math.max(0, fim[0] - inicio[0]), teste: Math.max(0, fim[1] - inicio[1]) };
}

/** Linhas de código e de teste (≥ 0) prontas entre `de` e `ate` (AAAA-MM-DD), por factory; `null` na que não tem os dois fins do período. */
export function linhasPorFactory(dias: DiasCodigo, de: string, ate: string): Record<string, Linhas | null> {
  return Object.fromEntries(Object.entries(dias).map(([factory, fins]) => [factory, linhasDeUma(fins, de, ate)]));
}

/** Com `factory` null, soma todas (sem dado se alguma não tem o período, ou se não há factory). Com uma, só a dela. */
export function linhasDoPeriodo(dias: DiasCodigo, de: string, ate: string, factory: string | null): Linhas | null {
  const porFactory = linhasPorFactory(dias, de, ate);
  if (factory !== null) return porFactory[factory] ?? null;
  const todas = Object.values(porFactory);
  if (todas.length === 0) return null;
  let codigo = 0;
  let teste = 0;
  for (const l of todas) {
    if (!l) return null;
    codigo += l.codigo;
    teste += l.teste;
  }
  return { codigo, teste };
}

/** Pessoas-mês de um código de `codigo` linhas: 2,45 × E × (0,7 × k)^B, com k em mil linhas. */
export function pessoasMes(codigo: number, cfg: CodigoCfg, cenario: Cenario): number {
  if (codigo <= 0) return 0;
  const { B, E } = cfg.cenarios[cenario];
  return cfg.pessoasMes * E * (cfg.fator * (codigo / 1000)) ** B;
}

/** Horas (baixo, provável, alto) e N pelo tamanho do código. `null` sem dados; `horas` é `null` se alguma factory não tem o período; `N` é `null` sem horas ou com hora pessoal ausente ou ≤ 0. */
export function contaDoCodigo(
  dias: DiasCodigo | null,
  cfg: CodigoCfg,
  filtro: { de: string; ate: string; f: string | null; dono: readonly (number | null)[]; horasPorMes: number },
): ContaCodigo | null {
  if (dias === null || Object.keys(dias).length === 0) return null;
  const linhas = linhasDoPeriodo(dias, filtro.de, filtro.ate, filtro.f);
  const soDeUma = filtro.f !== null;
  const porFactory = Object.values(linhasPorFactory(dias, filtro.de, filtro.ate));

  // as horas são de todas as factories: uma só sem o fim do período deixa o total sem dado
  /** Soma das pessoas-mês de todas as factories no cenário; `null` se alguma não tem dado. */
  const pessoas = (cenario: Cenario): number | null => {
    let soma = 0;
    for (const l of porFactory) {
      if (!l) return null;
      soma += pessoasMes(l.codigo, cfg, cenario);
    }
    return soma;
  };
  /** Horas do cenário (pessoas-mês × horas por mês); `null` sem as pessoas-mês. */
  const horaDe = (cenario: Cenario): number | null => {
    const p = pessoas(cenario);
    return p === null ? null : p * filtro.horasPorMes;
  };
  const [hBaixo, hProvavel, hAlto] = CENARIOS.map(horaDe);
  const horas: [number, number, number] | null = hBaixo === null || hProvavel === null || hAlto === null ? null : [hBaixo, hProvavel, hAlto];

  // N cruzado como a conta principal: a equipe baixa ÷ suas horas altas, a provável ÷ provável, a alta ÷ baixa
  const [d0, d1, d2] = [filtro.dono[0], filtro.dono[1], filtro.dono[2]];
  /** Verdadeiro só para número maior que zero. */
  const positivo = (d: number | null | undefined): d is number => typeof d === "number" && d > 0;
  let N: [number, number, number] | null = null;
  if (horas && positivo(d0) && positivo(d1) && positivo(d2)) N = [horas[0] / d2, horas[1] / d1, horas[2] / d0];

  return { linhas, soDeUma, horas, N };
}
