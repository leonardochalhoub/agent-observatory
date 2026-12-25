// T-20261222-risco-primeiro: quanto tempo passa do começo de um supervisor até a primeira chamada ao modelo de um especialista.
// Pura, sem banco: quem chama lê as linhas e passa aqui.

/** Um supervisor conta quando tem começo; o especialista é um filho que não é juiz e chamou o modelo depois do começo. */
export function primeiroEspecialista(
  runs: { id: number; papel: string | null; role: string | null; inicio: number | null }[],
  primeiraChamada: Map<number, number>,
  filhos: [number, number][],
): { id: number; inicio: number; segundos: number }[] {
  const papelDe = new Map(runs.map((r) => [r.id, r.role]));
  const saida: { id: number; inicio: number; segundos: number }[] = [];
  for (const s of runs) {
    if (s.papel !== "supervisor" || s.inicio === null) continue;
    let menor: number | null = null;
    for (const [pai, filho] of filhos) {
      if (pai !== s.id || !papelDe.has(filho) || papelDe.get(filho) === "judge") continue;
      const chamada = primeiraChamada.get(filho);
      if (chamada === undefined || chamada < s.inicio) continue;
      if (menor === null || chamada < menor) menor = chamada;
    }
    if (menor !== null) saida.push({ id: s.id, inicio: s.inicio, segundos: Math.round((menor - s.inicio) / 1000) });
  }
  return saida;
}
