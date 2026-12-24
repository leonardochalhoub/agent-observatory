// A conta da ordem do quadro (pura). `lista` é a ordem que o dono guardou; `natural`, a coluna na regra de hoje, já sem a Revisão.

/** Os de `lista` que estão em `natural`, na ordem de `lista`; depois o resto de `natural`, na ordem dele. */
export function aplicaOrdem(natural: readonly number[], lista: readonly number[]): number[] {
  const naColuna = new Set(natural);
  const naLista = new Set(lista);
  return [...lista.filter((n) => naColuna.has(n)), ...natural.filter((n) => !naLista.has(n))];
}

/** O trecho vai para a frente, na ordem dele; o resto da lista segue como estava. */
export function aplicaTopo(lista: readonly number[], trecho: readonly number[]): number[] {
  const movidos = new Set(trecho);
  return [...trecho, ...lista.filter((n) => !movidos.has(n))];
}

/** Volta à ordem automática: tira só os números dados. */
export function aplicaAutomatica(lista: readonly number[], numeros: readonly number[]): number[] {
  const fora = new Set(numeros);
  return lista.filter((n) => !fora.has(n));
}
