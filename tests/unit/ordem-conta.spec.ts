// Conta da ordem do quadro (pura: sem banco e sem arquivo). Números inventados: 1 a 5 são as tarefas a b c d e; 6 é a n; 7 é uma de outra coluna.
// Cada caso sai da tabela "A conta da ordem" da spec. `natural` é a coluna na regra de hoje; `lista` é a ordem guardada.
import { expect, test } from "vitest";

// O módulo ainda não existe na base: cada teste falha com a mensagem do que falta, e não com erro de import.
async function funcao(nome: string): Promise<(...args: any[]) => any> {
  const mod: any = await import("../../src/lib/ordem").catch(() => ({}));
  expect(typeof mod[nome], `src/lib/ordem.ts exporta ${nome}`).toBe("function");
  return mod[nome];
}

const A = 1, B = 2, C = 3, D = 4, E = 5, N = 6, SETE = 7;

test("O-1 (B-1) subir: solta d entre a e b, com nada ordenado, dá a d b c e", async () => {
  const topo = await funcao("aplicaTopo");
  const ordena = await funcao("aplicaOrdem");
  const lista = topo([], [A, D]); // o trecho vai do topo até d: a d
  expect(lista).toEqual([A, D]);
  expect(ordena([A, B, C, D, E], lista)).toEqual([A, D, B, C, E]);
});

test("O-2 (B-1) descer: solta a entre c e d, com nada ordenado, dá b c a d e", async () => {
  const topo = await funcao("aplicaTopo");
  const ordena = await funcao("aplicaOrdem");
  const lista = topo([], [B, C, A]);
  expect(ordena([A, B, C, D, E], lista)).toEqual([B, C, A, D, E]);
});

test("O-3 (B-1) tarefa nova entra logo depois das ordenadas: a d n b c e", async () => {
  const topo = await funcao("aplicaTopo");
  const ordena = await funcao("aplicaOrdem");
  const lista = topo([], [A, D]); // a d fixos; n é a mais recente, então vem primeiro entre os outros
  expect(ordena([N, A, B, C, D, E], lista)).toEqual([A, D, N, B, C, E]);
});

test("O-4 (B-1) voltar à ordem automática tira a d da lista e a coluna volta a a b c d e", async () => {
  const automatica = await funcao("aplicaAutomatica");
  const ordena = await funcao("aplicaOrdem");
  const lista = automatica([A, D], [A, D]);
  expect(lista).toEqual([]);
  expect(ordena([A, B, C, D, E], lista)).toEqual([A, B, C, D, E]);
});

test("O-5 (B-1) filtro ligado: com b d e à vista, solta e entre b e d e dá a b c e d", async () => {
  const topo = await funcao("aplicaTopo");
  const ordena = await funcao("aplicaOrdem");
  // o trecho é a coluna inteira do topo até e, com a c escondidas pelo filtro
  const lista = topo([], [A, B, C, E]);
  expect(ordena([A, B, C, D, E], lista)).toEqual([A, B, C, E, D]);
});

test("O-6 (B-1) filtro ligado no fim: com a e c à vista, solta a depois de c e dá b c a d e", async () => {
  const topo = await funcao("aplicaTopo");
  const ordena = await funcao("aplicaOrdem");
  const lista = topo([], [B, C, A]);
  expect(ordena([A, B, C, D, E], lista)).toEqual([B, C, A, D, E]);
});

test("O-7 (B-1) faixa de um épico: a3 antes de a2, em a1 b1 a2 b2 a3, dá a1 b1 a3 a2 b2", async () => {
  const topo = await funcao("aplicaTopo");
  const ordena = await funcao("aplicaOrdem");
  // a1=1, b1=2, a2=3, b2=4, a3=5: o trecho vai do topo da coluna até a3
  const lista = topo([], [A, B, E]);
  expect(ordena([A, B, C, D, E], lista)).toEqual([A, B, E, C, D]);
});

test("O-8 (B-2) mudou de coluna: d começa a trabalhar e é a primeira de Em andamento", async () => {
  const ordena = await funcao("aplicaOrdem");
  // a lista é d a; em Em andamento só entram b e d; a não está nesta coluna e não aparece
  expect(ordena([B, D], [D, A])).toEqual([D, B]);
});

test("O-9 (B-2) em Revisão, d sai da conta e guarda o lugar; ao voltar, é a primeira", async () => {
  const ordena = await funcao("aplicaOrdem");
  const lista = [D, A];
  // com d em Revisão, a regra de hoje passa a coluna sem ela
  expect(ordena([A, B, C, E], lista)).toEqual([A, B, C, E]);
  // ao voltar, d volta na frente, no lugar guardado
  expect(ordena([A, B, C, D, E], lista)).toEqual([D, A, B, C, E]);
});

test("O-10 (B-2) número que não existe na coluna, ou de tarefa cancelada, é ignorado", async () => {
  const ordena = await funcao("aplicaOrdem");
  // 99 não existe e 77 é de outra coluna: nenhum dos dois vira cartão
  expect(ordena([A, B, C], [99, C, SETE])).toEqual([C, A, B]);
});

test("O-11 (B-1) a lista guarda o lugar de quem está em outra coluna", async () => {
  const topo = await funcao("aplicaTopo");
  // 7 está em Esperando: o topo de Planejada não a tira da lista
  expect(topo([SETE, D], [A, D])).toEqual([A, D, SETE]);
});

test("O-12 (B-1) coluna com um ou dois cartões: ordem certa, sem cartão sobrando nem faltando", async () => {
  const ordena = await funcao("aplicaOrdem");
  expect(ordena([B], [B])).toEqual([B]);
  expect(ordena([B, A], [A])).toEqual([A, B]);
  expect(ordena([A, B], [])).toEqual([A, B]);
  expect(ordena([], [A])).toEqual([]);
});

test("O-13 (B-3) voltar à automática tira só os listados; os outros da lista ficam na ordem", async () => {
  const automatica = await funcao("aplicaAutomatica");
  expect(automatica([A, D, SETE], [D])).toEqual([A, SETE]);
});

test("O-14 (B-3) o trecho do topo vai na frente, na ordem dele, e a lista antiga segue depois", async () => {
  const topo = await funcao("aplicaTopo");
  expect(topo([C, B], [E, A])).toEqual([E, A, C, B]);
});
