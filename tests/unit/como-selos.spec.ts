// F81 como-trabalhamos (parte 1): a regra dos selos (anexo C), uma linha por caso: acima, no limite e abaixo.
// Medidas 100% inventadas. Cada número esperado tem a conta ao lado, no próprio caso.
// Ordem dos arrays de `selos`: valores (4, na ordem da tabela), principios (12), calms (C, A, L, M, S), dora (mudança, frequência, recuperação, falhas, conserto).
import { describe, expect, test } from "vitest";
import { type Medida, type Numero, type Selo, selos } from "../../src/lib/como";

type Quadro = ReturnType<typeof selos>;
type Escolhe = (q: Quadro) => Selo;

/** Todos os números zerados. Cada caso mexe só no que a regra lê; o resto fica zero e não decide nada. */
const ZERO: Record<Numero, number> = {
  historias: 10, pararam: 0, semParar: 0, mudouNoMeio: 0, reabertas: 0, prontas: 0, comentarios: 0, perguntas: 0,
  respostas: 0, respostaMin: 0, medianaMin: 0, diasComODono: 0, etapas: 0, etapasAceitas: 0, etapasRecusadas: 0,
  entregas: 0, projetos: 0, diasComEntrega: 0, madrugadaPct: 0, ate400Pct: 0, linhasMediana: 0, checks: 0,
  checksVerdes: 0, comTime: 0, licoes: 0, agentes: 0, tarefasPorVez: 0,
};

/** Uma medida inventada. `dias` é o tamanho do período: com 7, 1/7 é uma entrega por semana. */
function medida(
  n: Partial<Record<Numero, number | null>> = {},
  { dias = 7, dora = {} }: { dias?: number; dora?: Partial<Medida["dora"]> } = {},
): Medida {
  return {
    versao: 1,
    medidoEm: "2026-12-24T12:00:00-03:00",
    githubEm: "2026-12-24T11:50:00-03:00",
    periodo: { de: "2026-12-18", ate: "2026-12-24", dias },
    numeros: { ...ZERO, ...n } as Record<Numero, number | null>,
    dora: { mudanca: [], frequencia: [], recuperacao: { casos: 0, horas: null }, ...dora },
    historia: null,
  };
}

// Valores (quatro), na ordem da tabela C.
const CASOS_VALORES: [string, Medida, Escolhe, Selo][] = [
  // valor 1, Gente conversando: sim nunca; parte com perguntas > 0
  ["valor 1 acima: 235 perguntas", medida({ perguntas: 235 }), (q) => q.valores[0]!, "parte"], // 235 > 0: parte; a regra não tem sim
  ["valor 1 no limite: 1 pergunta", medida({ perguntas: 1 }), (q) => q.valores[0]!, "parte"], // 1 > 0: parte
  ["valor 1 abaixo: nenhuma pergunta", medida({ perguntas: 0 }), (q) => q.valores[0]!, "nao"], // 0 não é > 0
  ["valor 1 null: perguntas ausente", medida({ perguntas: null }), (q) => q.valores[0]!, "nao"], // número null na conta dá nao

  // valor 2, Software que funciona: ritmo = entregas / dias (dias = 7); sim >= 1, parte >= 1/7
  ["valor 2 acima: 8 entregas em 7 dias", medida({ entregas: 8 }), (q) => q.valores[1]!, "sim"], // 8/7 = 1,14 >= 1
  ["valor 2 no limite do sim: 7 entregas em 7 dias", medida({ entregas: 7 }), (q) => q.valores[1]!, "sim"], // 7/7 = 1 >= 1
  ["valor 2 no limite da parte: 1 entrega em 7 dias", medida({ entregas: 1 }), (q) => q.valores[1]!, "parte"], // 1/7 >= 1/7
  ["valor 2 abaixo: nenhuma entrega", medida({ entregas: 0 }), (q) => q.valores[1]!, "nao"], // 0/7 < 1/7
  ["valor 2 null: entregas ausentes", medida({ entregas: null }), (q) => q.valores[1]!, "nao"], // null na conta

  // valor 3, Trabalhar com quem pede: sim se pararam > 0 e presença >= 0,8; parte se pararam > 0 (presença = dias com o dono / dias, dias = 10)
  ["valor 3 acima: 4 paradas, dono em 9 de 10 dias", medida({ pararam: 4, diasComODono: 9 }, { dias: 10 }), (q) => q.valores[2]!, "sim"], // 9/10 = 0,9 >= 0,8
  ["valor 3 no limite: 4 paradas, dono em 8 de 10 dias", medida({ pararam: 4, diasComODono: 8 }, { dias: 10 }), (q) => q.valores[2]!, "sim"], // 8/10 = 0,8 >= 0,8
  ["valor 3 abaixo do limite da presença: 4 paradas, dono em 7 de 10", medida({ pararam: 4, diasComODono: 7 }, { dias: 10 }), (q) => q.valores[2]!, "parte"], // 0,7 < 0,8, mas 4 > 0
  ["valor 3 abaixo: nenhuma parada", medida({ pararam: 0, diasComODono: 10 }, { dias: 10 }), (q) => q.valores[2]!, "nao"], // 0 não é > 0

  // valor 4, Mudar quando é preciso: sim se mudancas = mudouNoMeio + reabertas > 0; sem parte
  ["valor 4 acima: 2 no meio e 1 reaberta", medida({ mudouNoMeio: 2, reabertas: 1 }), (q) => q.valores[3]!, "sim"], // 2 + 1 = 3 > 0
  ["valor 4 no limite: 1 mudança no meio", medida({ mudouNoMeio: 1, reabertas: 0 }), (q) => q.valores[3]!, "sim"], // 1 + 0 = 1 > 0
  ["valor 4 abaixo: nenhuma mudança", medida({ mudouNoMeio: 0, reabertas: 0 }), (q) => q.valores[3]!, "nao"], // 0 + 0 = 0
  ["valor 4 null: mudouNoMeio ausente", medida({ mudouNoMeio: null, reabertas: 3 }), (q) => q.valores[3]!, "nao"], // null na conta
];

// Princípios (doze), na ordem da tabela C.
const CASOS_PRINCIPIOS: [string, Medida, Escolhe, Selo][] = [
  // princípio 1, Entregar valor cedo: mediana em minutos; sim <= 1440 (24 h), parte <= 20160 (14 dias)
  ["princípio 1 acima: mediana de 1000 min", medida({ medianaMin: 1000 }), (q) => q.principios[0]!, "sim"], // 1000 <= 1440
  ["princípio 1 no limite do sim: mediana de 1440 min", medida({ medianaMin: 1440 }), (q) => q.principios[0]!, "sim"], // 1440 <= 1440
  ["princípio 1 no limite da parte: mediana de 20160 min", medida({ medianaMin: 20160 }), (q) => q.principios[0]!, "parte"], // 20160 <= 20160
  ["princípio 1 abaixo: mediana de 20161 min", medida({ medianaMin: 20161 }), (q) => q.principios[0]!, "nao"], // 20161 > 20160
  ["princípio 1 null: mediana ausente", medida({ medianaMin: null }), (q) => q.principios[0]!, "nao"], // null na conta

  // princípio 2, Aceitar mudança: mudancas > 0; sem parte
  ["princípio 2 acima: 2 no meio e 1 reaberta", medida({ mudouNoMeio: 2, reabertas: 1 }), (q) => q.principios[1]!, "sim"], // 3 > 0
  ["princípio 2 no limite: 1 mudança no meio", medida({ mudouNoMeio: 1 }), (q) => q.principios[1]!, "sim"], // 1 > 0
  ["princípio 2 abaixo: nenhuma mudança", medida({ mudouNoMeio: 0, reabertas: 0 }), (q) => q.principios[1]!, "nao"], // 0

  // princípio 3, Entregar a toda hora: ritmo = entregas / dias (dias = 7), como o valor 2
  ["princípio 3 acima: 8 entregas em 7 dias", medida({ entregas: 8 }), (q) => q.principios[2]!, "sim"], // 8/7 >= 1
  ["princípio 3 no limite do sim: 7 entregas em 7 dias", medida({ entregas: 7 }), (q) => q.principios[2]!, "sim"], // 7/7 = 1
  ["princípio 3 no limite da parte: 1 entrega em 7 dias", medida({ entregas: 1 }), (q) => q.principios[2]!, "parte"], // 1/7 >= 1/7
  ["princípio 3 abaixo: nenhuma entrega", medida({ entregas: 0 }), (q) => q.principios[2]!, "nao"], // 0/7

  // princípio 4, Quem pede e quem faz: presença = dias com o dono / dias (dias = 10); sim >= 0,8, parte >= 0,5
  ["princípio 4 acima: dono em 10 de 10 dias", medida({ diasComODono: 10 }, { dias: 10 }), (q) => q.principios[3]!, "sim"], // 10/10 = 1
  ["princípio 4 no limite do sim: dono em 8 de 10 dias", medida({ diasComODono: 8 }, { dias: 10 }), (q) => q.principios[3]!, "sim"], // 8/10 = 0,8
  ["princípio 4 no limite da parte: dono em 5 de 10 dias", medida({ diasComODono: 5 }, { dias: 10 }), (q) => q.principios[3]!, "parte"], // 5/10 = 0,5
  ["princípio 4 abaixo: dono em 4 de 10 dias", medida({ diasComODono: 4 }, { dias: 10 }), (q) => q.principios[3]!, "nao"], // 4/10 = 0,4 < 0,5

  // princípio 5, Dar o que o time precisa: semParar / historias; sim >= 0,5, parte >= 0,25
  ["princípio 5 acima: 10 de 10 sem parar", medida({ historias: 10, semParar: 10 }), (q) => q.principios[4]!, "sim"], // 10/10 = 1
  ["princípio 5 no limite do sim: 5 de 10 sem parar", medida({ historias: 10, semParar: 5 }), (q) => q.principios[4]!, "sim"], // 5/10 = 0,5
  ["princípio 5 no limite da parte: 1 de 4 sem parar", medida({ historias: 4, semParar: 1 }), (q) => q.principios[4]!, "parte"], // 1/4 = 0,25
  ["princípio 5 abaixo: 2 de 10 sem parar", medida({ historias: 10, semParar: 2 }), (q) => q.principios[4]!, "nao"], // 2/10 = 0,2 < 0,25

  // princípio 6, Falar direto: sim nunca; parte com comentarios > 0
  ["princípio 6 acima: 50 comentários", medida({ comentarios: 50 }), (q) => q.principios[5]!, "parte"], // 50 > 0: parte, sem sim
  ["princípio 6 no limite: 1 comentário", medida({ comentarios: 1 }), (q) => q.principios[5]!, "parte"], // 1 > 0
  ["princípio 6 abaixo: nenhum comentário", medida({ comentarios: 0 }), (q) => q.principios[5]!, "nao"], // 0 não é > 0
  ["princípio 6 null: comentários ausentes", medida({ comentarios: null }), (q) => q.principios[5]!, "nao"], // null na conta

  // princípio 7, Progresso é software funcionando: etapasAceitas > 0; sem parte
  ["princípio 7 acima: 35 etapas aceitas", medida({ etapasAceitas: 35 }), (q) => q.principios[6]!, "sim"], // 35 > 0
  ["princípio 7 no limite: 1 etapa aceita", medida({ etapasAceitas: 1 }), (q) => q.principios[6]!, "sim"], // 1 > 0
  ["princípio 7 abaixo: nenhuma etapa aceita", medida({ etapasAceitas: 0 }), (q) => q.principios[6]!, "nao"], // 0
  ["princípio 7 null: etapas aceitas ausentes", medida({ etapasAceitas: null }), (q) => q.principios[6]!, "nao"], // null na conta

  // princípio 8, Um ritmo que dá para manter: madrugadaPct; sim <= 10, parte <= 33
  ["princípio 8 acima: 5% de madrugada", medida({ madrugadaPct: 5 }), (q) => q.principios[7]!, "sim"], // 5 <= 10
  ["princípio 8 no limite do sim: 10% de madrugada", medida({ madrugadaPct: 10 }), (q) => q.principios[7]!, "sim"], // 10 <= 10
  ["princípio 8 no limite da parte: 33% de madrugada", medida({ madrugadaPct: 33 }), (q) => q.principios[7]!, "parte"], // 33 <= 33
  ["princípio 8 abaixo: 34% de madrugada", medida({ madrugadaPct: 34 }), (q) => q.principios[7]!, "nao"], // 34 > 33

  // princípio 9, Cuidado técnico: checksVerdes / checks; sim >= 0,9, parte >= 0,7
  ["princípio 9 acima: 10 de 10 verdes", medida({ checks: 10, checksVerdes: 10 }), (q) => q.principios[8]!, "sim"], // 10/10 = 1
  ["princípio 9 no limite do sim: 9 de 10 verdes", medida({ checks: 10, checksVerdes: 9 }), (q) => q.principios[8]!, "sim"], // 9/10 = 0,9
  ["princípio 9 no limite da parte: 7 de 10 verdes", medida({ checks: 10, checksVerdes: 7 }), (q) => q.principios[8]!, "parte"], // 7/10 = 0,7
  ["princípio 9 abaixo: 6 de 10 verdes", medida({ checks: 10, checksVerdes: 6 }), (q) => q.principios[8]!, "nao"], // 6/10 = 0,6 < 0,7

  // princípio 10, Fazer só o necessário (= CALMS L): ate400Pct; sim >= 50, parte >= 10
  ["princípio 10 acima: 80% até 400 linhas", medida({ ate400Pct: 80 }), (q) => q.principios[9]!, "sim"], // 80 >= 50
  ["princípio 10 no limite do sim: 50% até 400 linhas", medida({ ate400Pct: 50 }), (q) => q.principios[9]!, "sim"], // 50 >= 50
  ["princípio 10 no limite da parte: 10% até 400 linhas", medida({ ate400Pct: 10 }), (q) => q.principios[9]!, "parte"], // 10 >= 10
  ["princípio 10 abaixo: 9% até 400 linhas", medida({ ate400Pct: 9 }), (q) => q.principios[9]!, "nao"], // 9 < 10

  // princípio 11, O time se organiza: comTime / historias; sim >= 0,5, parte >= 0,25
  ["princípio 11 acima: 10 de 10 em time", medida({ historias: 10, comTime: 10 }), (q) => q.principios[10]!, "sim"], // 10/10 = 1
  ["princípio 11 no limite do sim: 5 de 10 em time", medida({ historias: 10, comTime: 5 }), (q) => q.principios[10]!, "sim"], // 5/10 = 0,5
  ["princípio 11 no limite da parte: 1 de 4 em time", medida({ historias: 4, comTime: 1 }), (q) => q.principios[10]!, "parte"], // 1/4 = 0,25
  ["princípio 11 abaixo: 2 de 10 em time", medida({ historias: 10, comTime: 2 }), (q) => q.principios[10]!, "nao"], // 2/10 = 0,2 < 0,25

  // princípio 12, Parar, pensar e ajustar (= CALMS C): licoes > 0; sem parte
  ["princípio 12 acima: 95 lições", medida({ licoes: 95 }), (q) => q.principios[11]!, "sim"], // 95 > 0
  ["princípio 12 no limite: 1 lição", medida({ licoes: 1 }), (q) => q.principios[11]!, "sim"], // 1 > 0
  ["princípio 12 abaixo: nenhuma lição", medida({ licoes: 0 }), (q) => q.principios[11]!, "nao"], // 0
];

// As cinco lentes CALMS, na ordem C, A, L, M, S.
const CASOS_CALMS: [string, Medida, Escolhe, Selo][] = [
  ["CALMS C acima: 95 lições", medida({ licoes: 95 }), (q) => q.calms[0]!, "sim"], // 95 > 0
  ["CALMS C abaixo: nenhuma lição", medida({ licoes: 0 }), (q) => q.calms[0]!, "nao"], // 0
  ["CALMS A acima: 40 conferências automáticas", medida({ checks: 40 }), (q) => q.calms[1]!, "sim"], // 40 > 0
  ["CALMS A abaixo: nenhuma conferência", medida({ checks: 0 }), (q) => q.calms[1]!, "nao"], // 0
  ["CALMS L acima: 50% até 400 linhas", medida({ ate400Pct: 50 }), (q) => q.calms[2]!, "sim"], // 50 >= 50
  ["CALMS L no limite da parte: 10% até 400 linhas", medida({ ate400Pct: 10 }), (q) => q.calms[2]!, "parte"], // 10 >= 10
  ["CALMS L abaixo: 9% até 400 linhas", medida({ ate400Pct: 9 }), (q) => q.calms[2]!, "nao"], // 9 < 10
  ["CALMS M acima: 40 etapas medidas", medida({ etapas: 40 }), (q) => q.calms[3]!, "sim"], // 40 > 0
  ["CALMS M abaixo: nenhuma etapa medida", medida({ etapas: 0 }), (q) => q.calms[3]!, "nao"], // 0
  ["CALMS S acima: 7 agentes na biblioteca", medida({ agentes: 7 }), (q) => q.calms[4]!, "sim"], // 7 > 0
  ["CALMS S abaixo: nenhum agente", medida({ agentes: 0 }), (q) => q.calms[4]!, "nao"], // 0
];

// As cinco medidas de entrega do DORA, na ordem: mudança, frequência, recuperação, falhas, conserto.
const CASOS_DORA: [string, Medida, Escolhe, Selo][] = [
  // DORA mudança: todo projeto; sim se min <= 1440, parte se min <= 10080
  ["DORA mudança acima: Aurora 900 min e Boreal 1440 min", medida({}, { dora: { mudanca: [{ projeto: "Aurora", min: 900 }, { projeto: "Boreal", min: 1440 }] } }), (q) => q.dora[0]!, "sim"], // 900 e 1440 <= 1440
  ["DORA mudança: Aurora 1000 min e Boreal 2000 min", medida({}, { dora: { mudanca: [{ projeto: "Aurora", min: 1000 }, { projeto: "Boreal", min: 2000 }] } }), (q) => q.dora[0]!, "parte"], // 2000 > 1440, mas <= 10080
  ["DORA mudança no limite da parte: Aurora 10080 min", medida({}, { dora: { mudanca: [{ projeto: "Aurora", min: 10080 }] } }), (q) => q.dora[0]!, "parte"], // 10080 <= 10080
  ["DORA mudança abaixo: Aurora 1000 e Boreal 10081 min", medida({}, { dora: { mudanca: [{ projeto: "Aurora", min: 1000 }, { projeto: "Boreal", min: 10081 }] } }), (q) => q.dora[0]!, "nao"], // 10081 > 10080: um projeto fora derruba o todo
  ["DORA mudança com lista vazia", medida({}, { dora: { mudanca: [] } }), (q) => q.dora[0]!, "nao"], // sem projeto nenhum: nao, nunca sim

  // DORA frequência: todo projeto; sim se porDia >= 1, parte se porDia >= 1/7
  ["DORA frequência acima: Aurora 2 e Boreal 1 por dia", medida({}, { dora: { frequencia: [{ projeto: "Aurora", porDia: 2 }, { projeto: "Boreal", porDia: 1 }] } }), (q) => q.dora[1]!, "sim"], // 2 e 1 >= 1
  ["DORA frequência no limite da parte: Aurora 1/7 por dia", medida({}, { dora: { frequencia: [{ projeto: "Aurora", porDia: 1 / 7 }] } }), (q) => q.dora[1]!, "parte"], // 1/7 >= 1/7
  ["DORA frequência abaixo: Aurora 0,1 por dia", medida({}, { dora: { frequencia: [{ projeto: "Aurora", porDia: 0.1 }] } }), (q) => q.dora[1]!, "nao"], // 0,1 < 1/7 = 0,142...
  ["DORA frequência com lista vazia", medida({}, { dora: { frequencia: [] } }), (q) => q.dora[1]!, "nao"], // sem projeto nenhum: nao

  // DORA recuperação: sim se casos >= 5 e horas <= 24; parte se casos >= 1
  ["DORA recuperação acima: 5 casos e mediana de 6 h", medida({}, { dora: { recuperacao: { casos: 5, horas: 6 } } }), (q) => q.dora[2]!, "sim"], // 5 >= 5 e 6 <= 24
  ["DORA recuperação no limite do sim: 5 casos e 24 h", medida({}, { dora: { recuperacao: { casos: 5, horas: 24 } } }), (q) => q.dora[2]!, "sim"], // 5 >= 5 e 24 <= 24
  ["DORA recuperação no limite da parte: 1 caso e 30 h", medida({}, { dora: { recuperacao: { casos: 1, horas: 30 } } }), (q) => q.dora[2]!, "parte"], // 1 >= 1, poucos casos para o sim
  ["DORA recuperação com 5 casos e 25 h", medida({}, { dora: { recuperacao: { casos: 5, horas: 25 } } }), (q) => q.dora[2]!, "parte"], // 5 >= 5, mas 25 > 24
  ["DORA recuperação abaixo: nenhum caso", medida({}, { dora: { recuperacao: { casos: 0, horas: null } } }), (q) => q.dora[2]!, "nao"], // 0 casos: nao (horas null, sem conta)
  ["DORA recuperação null: 5 casos e horas ausentes", medida({}, { dora: { recuperacao: { casos: 5, horas: null } } }), (q) => q.dora[2]!, "nao"], // horas null na conta
];

const CASOS: [string, Medida, Escolhe, Selo][] = [...CASOS_VALORES, ...CASOS_PRINCIPIOS, ...CASOS_CALMS, ...CASOS_DORA];

describe("A-4: cada regra do anexo C, acima, no limite e abaixo", () => {
  test.each(CASOS)("%s", (_nome, m, escolhe, quer) => {
    expect(escolhe(selos(m))).toBe(quer);
  });
});

describe("A-4: as medidas que nunca passam de parte, e as que não fecham a conta", () => {
  test("DORA falhas e DORA conserto são nao mesmo com todos os números bons", () => {
    const perfeita = medida(
      { historias: 10, semParar: 10, checks: 10, checksVerdes: 10, licoes: 95, agentes: 7, etapas: 40, etapasAceitas: 35, entregas: 14, mudouNoMeio: 2, perguntas: 30, comentarios: 4 },
      { dora: { mudanca: [{ projeto: "Aurora", min: 1 }], frequencia: [{ projeto: "Aurora", porDia: 3 }], recuperacao: { casos: 9, horas: 1 } } },
    );
    const q = selos(perfeita);
    expect(q.dora[3]).toBe("nao"); // nenhuma conta: falta ligar a falha à entrega
    expect(q.dora[4]).toBe("nao"); // nenhuma conta: falta marcar o conserto
  });

  test("divisão por zero dá nao, nunca NaN (historias, checks e comTime zerados)", () => {
    const q = selos(medida({ historias: 0, semParar: 0, comTime: 0, checks: 0, checksVerdes: 0 }));
    expect(q.principios[4]).toBe("nao"); // 0/0
    expect(q.principios[10]).toBe("nao"); // 0/0
    expect(q.principios[8]).toBe("nao"); // 0/0
    expect(q.calms[1]).toBe("nao"); // checks 0
  });

  test("nenhum selo sai como NaN ou fora de sim, parte e nao", () => {
    const q = selos(medida({ historias: 0, checks: 0 }));
    const todos = [...q.valores, ...q.principios, ...q.calms, ...q.dora];
    expect(todos).toHaveLength(4 + 12 + 5 + 5);
    for (const s of todos) expect(["sim", "parte", "nao"]).toContain(s);
  });

  test("lista de projetos vazia nas duas medidas DORA é nao (o texto 'ainda não medimos' é da tela)", () => {
    const q = selos(medida({}, { dora: { mudanca: [], frequencia: [] } }));
    expect(q.dora[0]).toBe("nao");
    expect(q.dora[1]).toBe("nao");
  });
});
