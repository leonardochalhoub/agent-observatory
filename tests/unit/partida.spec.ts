// Tarefa 274, a conta do ponto de partida: função pura `partidaDe` em src/server/partida.ts. Tudo inventado (Loja Aurora); a conta de cada número fica ao lado.
import { describe, expect, test } from "vitest";
import { partidaDe, type Receita, type Rodada } from "../../src/server/partida";

const PERIODO = { from: new Date(Date.UTC(2026, 11, 1)), to: new Date(Date.UTC(2027, 0, 1)) };
const FILTRO = { periodo: PERIODO, factory: null };
/** minuto `t` de 20/12/2026, 08:00 UTC */
const hora = (t: number) => new Date(Date.UTC(2026, 11, 20, 8) + t * 60_000).toISOString();

/** Uma rodada: `t` é o minuto do início (a ordem do laço), fim 30 min depois. O tempo do laço é `cicloS - esperaVagaS - pausaS`. */
const rodada = (folha: string, t: number, mais: Partial<Rodada> = {}): Rodada => ({
  projeto: "Loja Aurora", folha, grupo: "tela-S", inicio: hora(t), fim: hora(t + 30),
  aceita: true, executores: 1, cicloS: 600, esperaVagaS: 0, pausaS: 0, receita: null,
  modeloGravado: "claude-sonnet-5-5", modeloConversa: "claude-haiku-5-5", esforcoConversa: "medium",
  fabrica: "Padaria", ...mais,
});

/** `n` partes de uma rodada cada, com o mesmo tipo e os mesmos números */
const lote = (grupo: string | undefined, n: number, mais: Partial<Rodada> = {}, prefixo = `loja-${grupo}`): Rodada[] =>
  Array.from({ length: n }, (_, i) => rodada(`${prefixo}-${i + 1}`, 0, { grupo, ...mais }));

const fato = (estado: Receita["estado"], mais: Partial<Receita> = {}): Receita => ({
  grupo: "banco-S", versao: "v2", estado, hora: "2026-12-19T10:00:00.000Z", motivo: null, licao: "Antes de assinar, meça a tabela", ...mais,
});

describe("partidaDe: quais tipos aparecem", () => {
  test("A-1: só tipo com 8 partes ou mais, do que mais aparece ao que menos, empate pelo nome", () => {
    const dez = [
      ...lote("tela-S", 9), ...lote("tela-XS", 8), ...lote("tela-M", 8), ...lote("dado-S", 8), ...lote("dado-XS", 8),
      ...lote("ferramenta-S", 8), ...lote("texto-S", 8), ...lote("texto-M", 8),
      ...lote("dado-M", 7), // 7 partes: fica fora da tabela
      ...lote("banco-S", 7), // 7 partes: fica fora da tabela
    ];
    const { linhas, fora } = partidaDe(dez, [], FILTRO);
    // 8 tipos com 8 ou mais partes. Empate de 8 pelo nome, em ordem de código: dado-S < dado-XS < ferramenta-S < tela-M < tela-XS < texto-M < texto-S
    expect(linhas.map((l) => l.grupo)).toEqual(["tela-S", "dado-S", "dado-XS", "ferramenta-S", "tela-M", "tela-XS", "texto-M", "texto-S"]);
    expect(linhas[0]!.partes).toBe(9); // 9 partes de tela-S
    expect(fora).toBe(0);
  });

  test("A-4: partes sem tipo gravado não entram em linha nenhuma e vão para 'fora'", () => {
    const antigas = lote(undefined, 20, {}, "antiga");
    // 20 partes sem `grupo`: fora = 20; nenhuma linha
    expect(partidaDe(antigas, [], FILTRO)).toEqual({ linhas: [], fora: 20 });
  });

  test("grupo fora dos nomes conhecidos conta como 'fora' e não derruba a conta", () => {
    const misto = [...lote("tela-XL", 1, {}, "loja-xl"), ...lote("tela-S", 8)];
    // 1 parte com grupo 'tela-XL' (não existe) -> fora = 1; tela-S tem 8 partes -> 1 linha
    const { linhas, fora } = partidaDe(misto, [], FILTRO);
    expect(fora).toBe(1);
    expect(linhas.map((l) => l.grupo)).toEqual(["tela-S"]);
  });
});

describe("partidaDe: número por linha (A-2)", () => {
  test("A-2: partes, 1ª tentativa, metade e 8 de cada 10 batem com a conta à mão", () => {
    const tela: Rodada[] = [
      // P1: aceita de primeira. (660 - 60) = 600 s = 10 min
      rodada("loja-p1", 0, { cicloS: 660, esperaVagaS: 60 }),
      // P2: aceita de primeira. 900 s = 15 min
      rodada("loja-p2", 100, { cicloS: 900 }),
      // P3: refeita (a 1ª não foi aceita), uma parte só. (600 - 60) + 480 = 1020 s = 17 min
      rodada("loja-p3", 200, { aceita: false, cicloS: 600, pausaS: 60 }),
      rodada("loja-p3-c2", 300, { cicloS: 480 }),
      // P4: nunca aceita. Conta em partes; fora do tempo e da 1ª tentativa
      rodada("loja-p4", 400, { aceita: false, cicloS: 1200 }),
      // P5: aceita, mas com 2 executores: não conta na 1ª tentativa. (1200 - 120) = 1080 s = 18 min
      rodada("loja-p5", 500, { executores: 2, cicloS: 1200, esperaVagaS: 120 }),
      // P6, P7, P8: aceitas de primeira. 600 s = 10 min cada
      rodada("loja-p6", 600),
      rodada("loja-p7", 700, { modeloConversa: "claude-sonnet-5-6" }),
      rodada("loja-p8", 800, { modeloConversa: null }),
    ];
    expect(partidaDe(tela, [], FILTRO).linhas).toEqual([{
      grupo: "tela-S",
      modelo: "claude-haiku-5-5", // alias gravado é claude-sonnet-5-5; o modelo da conversa é o que vale
      esforco: "medium",
      partes: 8, // P1 a P8
      primeira: 5, // P1, P2, P6, P7, P8 (P3 e P4 começaram sem aceite; P5 tem 2 executores)
      metadeMin: 10, // tempos com registro: 10, 15, 17, 18, 10, 10, 10 -> ordenados 10 10 10 10 15 17 18; 4º valor = 10
      oitoMin: 17, // ceil(0,8 x 7) = 6º valor = 17
      receita: null,
      vezes: 6, // P1 a P6 começaram com Haiku; P7 com Sonnet 5.6; P8 sem registro
    }]);
  });

  test("apelido gravado sem conversa: modelo é null ('não registrado'), nunca o apelido", () => {
    const sem = lote("tela-S", 8, { modeloConversa: null, esforcoConversa: null });
    expect(partidaDe(sem, [], FILTRO).linhas[0]).toMatchObject({ modelo: null, esforco: null, vezes: 0 });
  });

  test("empate no 'começa com': 4 Haiku e 4 Sonnet 5.6 -> o de nome menor, Haiku (decisão)", () => {
    const empate = [
      ...lote("tela-S", 4, { modeloConversa: "claude-haiku-5-5" }, "loja-h"),
      ...lote("tela-S", 4, { modeloConversa: "claude-sonnet-5-6", esforcoConversa: "low" }, "loja-s"),
    ];
    expect(partidaDe(empate, [], FILTRO).linhas[0]).toMatchObject({ modelo: "claude-haiku-5-5", esforco: "medium", vezes: 4 });
  });

  test("metade e 8 de cada 10 pelo valor observado mais próximo, sem interpolar", () => {
    // minutos 10, 10, 10, 12, 20, 30, 40, 50 -> metade: 4º = 12 (interpolada seria 16); 8 de cada 10: 7º = 40
    const minutos = [10, 10, 10, 12, 20, 30, 40, 50];
    const dado = minutos.map((m, i) => rodada(`loja-dado-${i + 1}`, 0, { grupo: "dado-XS", cicloS: m * 60 }));
    expect(partidaDe(dado, [], FILTRO).linhas[0]).toMatchObject({ metadeMin: 12, oitoMin: 40 });
  });

  test("D4: uma parte refeita conta uma vez e soma o tempo de todas as rodadas até o aceite", () => {
    // Com a -d depois do aceite, a soma errada (600 + 900 = 25 min) mudaria a mediana.
    // Tempos: 'loja-w' 10 min (aceita); 'loja-w-d' é posterior ao aceite e fica de fora.
    // Outros 7 partes: 20, 20, 20, 30, 30, 30, 30. Ordenados com w: 10 20 20 20 30 30 30 30 -> 4º = 20
    const refeita = [
      rodada("loja-w", 0, { grupo: "tela-XS", cicloS: 600 }),
      rodada("loja-w-d", 100, { grupo: "tela-XS", aceita: false, cicloS: 900 }),
      ...[1, 2, 3].map((i) => rodada(`loja-v-${i}`, 0, { grupo: "tela-XS", cicloS: 1200 })),
      ...[1, 2, 3, 4].map((i) => rodada(`loja-u-${i}`, 0, { grupo: "tela-XS", cicloS: 1800 })),
    ];
    const linha = partidaDe(refeita, [], FILTRO).linhas[0]!;
    expect(linha.partes).toBe(8); // loja-w + loja-w-d = 1 parte; 3 + 4 = 7; total 8
    expect(linha.metadeMin).toBe(20);
  });

  test("D4: a refeita com -c2 e -d conta uma parte só, mas 'cartao-a' e 'cartao-b' sem 'cartao' são duas", () => {
    // 'loja-x' + 'loja-x-d' = 1; 'loja-y' = 1; 'cartao-a' = 1; 'cartao-b' = 1 (-a e -b nomeiam partes distintas; só -c<n> e -d em diante são refeita); 'loja-z-1..4' = 4. Total 8.
    const partes = [
      rodada("loja-x", 0, { grupo: "dado-S", aceita: false }),
      rodada("loja-x-d", 100, { grupo: "dado-S" }),
      rodada("loja-y", 0, { grupo: "dado-S" }),
      rodada("cartao-a", 0, { grupo: "dado-S" }),
      rodada("cartao-b", 0, { grupo: "dado-S" }),
      ...lote("dado-S", 4, {}, "loja-z"),
    ];
    expect(partidaDe(partes, [], FILTRO).linhas[0]!.partes).toBe(8);
  });

  test("tempo: sem espera de vaga gravada, o tempo fica sem dado (null), nunca zero", () => {
    // espera_vaga_s só existe desde 23/12: sem ela, a parte fica sem tempo; conta em partes e na 1ª tentativa
    const antes = lote("tela-S", 8, { esperaVagaS: null });
    expect(partidaDe(antes, [], FILTRO).linhas[0]).toMatchObject({ partes: 8, primeira: 8, metadeMin: null, oitoMin: null });
  });

  test("parte em andamento (sem fim) não entra na conta", () => {
    const andando = [...lote("tela-S", 8), rodada("loja-andando", 0, { fim: null })];
    expect(partidaDe(andando, [], FILTRO).linhas[0]!.partes).toBe(8);
  });
});

describe("partidaDe: período e factory (R-5)", () => {
  test("parte cujo fim fica fora do período não entra", () => {
    const fora = [...lote("tela-S", 7), rodada("loja-velha", 0, { fim: "2026-11-30T12:00:00.000Z" })];
    // 7 partes no período: não chega a 8, nenhuma linha
    expect(partidaDe(fora, [], FILTRO).linhas).toEqual([]);
  });

  test("filtro por factory: só as partes da factory escolhida; null conta todas", () => {
    const dias = [...lote("tela-S", 8, { fabrica: "Padaria" }), ...lote("tela-S", 2, { fabrica: "Oficina" }, "loja-oficina")];
    expect(partidaDe(dias, [], { periodo: PERIODO, factory: "Padaria" }).linhas[0]!.partes).toBe(8);
    expect(partidaDe(dias, [], { periodo: PERIODO, factory: "Oficina" }).linhas).toEqual([]);
    expect(partidaDe(dias, [], FILTRO).linhas[0]!.partes).toBe(10);
  });
});

describe("partidaDe: receita (A-3)", () => {
  // 8 partes de banco-S: 3 com a receita nova (versão 2, lado nova), 5 com a atual. Tempos: nova 10 min (600 s), atual 15 min (900 s).
  const banco = [
    ...[1, 2, 3].map((i) => rodada(`loja-banco-${i}`, 0, { grupo: "banco-S", cicloS: 600, receita: { versao: "v2", lado: "nova" } })),
    ...[4, 5, 6, 7, 8].map((i) => rodada(`loja-banco-${i}`, 0, { grupo: "banco-S", cicloS: 900, receita: { versao: "v1", lado: "atual" } })),
  ];

  test("em teste: 'com' e 'sem' contam partes pelo lado da primeira rodada; sem queda", () => {
    const receita = partidaDe(banco, [fato("em-teste")], FILTRO).linhas[0]!.receita;
    expect(receita).toEqual({ versao: "v2", estado: "em-teste", desde: "2026-12-19T10:00:00.000Z", com: 3, sem: 5, quedaMin: null, motivo: null, licao: "Antes de assinar, meça a tabela" });
  });

  test("em uso com 40 de cada lado: queda = metade sem (15) - metade com (10) = 5 min", () => {
    const provada = [
      ...lote("tela-M", 40, { cicloS: 600, receita: { versao: "v2", lado: "nova" } }, "loja-nova"),
      ...lote("tela-M", 40, { cicloS: 900, receita: { versao: "v1", lado: "atual" } }, "loja-atual"),
    ];
    const receita = partidaDe(provada, [fato("ajudou", { grupo: "tela-M" })], FILTRO).linhas[0]!.receita;
    expect(receita).toEqual({ versao: "v2", estado: "em-uso", desde: "2026-12-19T10:00:00.000Z", com: 40, sem: 40, quedaMin: 5, motivo: null, licao: "Antes de assinar, meça a tabela" });
  });

  test("R-3: 'nao_ajudou' saiu; 'inconclusivo' e 'nao_demonstrado' não aparecem (não são ganho nem teste)", () => {
    expect(partidaDe(banco, [fato("nao_ajudou", { motivo: "não ficou mais rápida" })], FILTRO).linhas[0]!.receita).toMatchObject({ estado: "saiu", motivo: "não ficou mais rápida", quedaMin: null });
    expect(partidaDe(banco, [fato("inconclusivo")], FILTRO).linhas[0]!.receita).toBeNull();
    expect(partidaDe(banco, [fato("nao_demonstrado")], FILTRO).linhas[0]!.receita).toBeNull();
  });

  test("o último fato de cada versão vale: de em teste para em uso, com a data do último", () => {
    const provada = [
      ...lote("tela-M", 9, { cicloS: 600, receita: { versao: "v2", lado: "nova" } }, "loja-nova"),
      ...lote("tela-M", 9, { cicloS: 900, receita: { versao: "v1", lado: "atual" } }, "loja-atual"),
    ];
    const fatos = [fato("em-teste", { grupo: "tela-M" }), fato("ajudou", { grupo: "tela-M", hora: "2026-12-28T10:00:00.000Z" })];
    // metade sem 15 min - metade com 10 min = 5; quem decide a prova é a Factory
    expect(partidaDe(provada, fatos, FILTRO).linhas[0]!.receita).toMatchObject({ estado: "em-uso", desde: "2026-12-28T10:00:00.000Z", com: 9, sem: 9, quedaMin: 5 });
  });

  test("os lados contam desde o primeiro fato da versão, em qualquer período e factory", () => {
    const antes = lote("banco-S", 4, { inicio: "2026-12-18T08:00:00.000Z", fim: "2026-12-18T09:00:00.000Z", receita: { versao: "v1", lado: "atual" } }, "loja-antes"); // antes do teste: não é "sem ela"
    expect(partidaDe([...banco, ...antes], [fato("em-teste")], FILTRO).linhas[0]!.receita).toMatchObject({ com: 3, sem: 5 });
  });

  test("saiu: traz o motivo da Factory e nenhuma queda", () => {
    const receita = partidaDe(banco, [fato("saiu", { motivo: "foi recusada mais vezes" })], FILTRO).linhas[0]!.receita;
    expect(receita).toMatchObject({ estado: "saiu", motivo: "foi recusada mais vezes", quedaMin: null });
  });

  test("colisão: duas receitas do mesmo tipo, vale a de maior versão", () => {
    const receitas = [fato("saiu", { versao: "v10", motivo: "nova" }), fato("em-teste", { versao: "v9" })];
    expect(partidaDe(banco, receitas, FILTRO).linhas[0]!.receita).toMatchObject({ versao: "v10", estado: "saiu" });
  });

  test("sem receita, a linha não tem receita (null), e não fala em ganho", () => {
    expect(partidaDe(lote("tela-S", 8), [], FILTRO).linhas[0]!.receita).toBeNull();
  });
});
