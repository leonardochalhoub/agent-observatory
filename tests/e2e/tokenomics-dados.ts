// F76 tokenomics-historia: resposta INVENTADA de `GET /api/tokenomics`, no formato de contas.json (anexo B da spec).
// Nenhum nome, tarefa, conversa, salário ou número é real. Factories: "Padaria Aurora", "Horta Vizinha", "Oficina do Vale".
// Todo número esperado nos testes tem a conta escrita ao lado (comentário), feita à mão a partir desta tabela.
// O mesmo objeto alimenta a prova no navegador de teste (TOKENOMICS_AMOSTRA), que nunca roda no eval.

/** Janela de 7 dias: "tudo" tem 7 dias, então o aviso de "poucos dias" não aparece (menos de 7). */
export const JANELA = { de: "2026-12-18", ate: "2026-12-24", geradoEm: "2026-12-24T12:00:00-03:00" };

/** Uma tarefa concluída que volta com a estimativa do segundo cenário: usada no teste de atualização ao vivo. */
const T8_CONCLUIDA = {
  n: 8, titulo: "Horta Vizinha: busca", factory: "horta", situacao: "concluida", pontos: null,
  inicio: "2026-12-23", fim: "2026-12-23", relogioMin: 60, horasAgente: 1, usd: 1, paradas: 0, esperaMin: 0,
  nivel: 5, produto: true, pessoa: { baixo: 4, provavel: 5, alto: 6, a: [4, 5, 6], b: [4, 5, 6], porque: "Duas estimativas às cegas." },
  refaz: null, esperaDono: false, fora: null, agentes: 1,
};

export const DADOS = {
  janela: JANELA,
  factories: [
    { id: "padaria", nome: "Padaria Aurora", produto: true },
    { id: "horta", nome: "Horta Vizinha", produto: true },
    { id: "oficina", nome: "Oficina do Vale", produto: false },
    { id: "sem-factory", nome: "Sem factory", produto: false },
  ],
  /** Por dia e factory ("todas" é o total). Horas em número, como em contas.json. */
  dias: [
    { dia: "2026-12-20", factory: "todas", horasAgente: 6, horasRelogio: 4, media: 1.5, pico: 3, usd: 5 },
    { dia: "2026-12-21", factory: "todas", horasAgente: 9, horasRelogio: 6, media: 2, pico: 4, usd: 7 },
    { dia: "2026-12-22", factory: "todas", horasAgente: 12, horasRelogio: 8, media: 2.5, pico: 5, usd: 9 },
    { dia: "2026-12-23", factory: "todas", horasAgente: 15, horasRelogio: 10, media: 3, pico: 6, usd: 11 },
    { dia: "2026-12-22", factory: "padaria", horasAgente: 5, horasRelogio: 3, media: 1, pico: 2, usd: 4 },
    { dia: "2026-12-23", factory: "padaria", horasAgente: 8, horasRelogio: 5, media: 2, pico: 3, usd: 5 },
    { dia: "2026-12-21", factory: "horta", horasAgente: 3, horasRelogio: 2, media: 1, pico: 1, usd: 1 },
    { dia: "2026-12-23", factory: "horta", horasAgente: 4, horasRelogio: 3, media: 1, pico: 2, usd: 2 },
  ],
  tarefas: [
    // T1-T5: concluídas, de factory de produto, com estimativa (entram na conta)
    { n: 1, titulo: "Loja Aurora: tela de pedidos", factory: "padaria", situacao: "concluida", pontos: null, inicio: "2026-12-22", fim: "2026-12-22", relogioMin: 120, horasAgente: 3, usd: 4, paradas: 0, esperaMin: 0, nivel: 5, produto: true, pessoa: { baixo: 10, provavel: 12, alto: 14, a: [10, 12, 14], b: [10, 12, 14], porque: "Duas estimativas às cegas." }, refaz: null, esperaDono: false, fora: null, agentes: 2 },
    { n: 2, titulo: "Loja Aurora: cadastro de clientes", factory: "padaria", situacao: "concluida", pontos: null, inicio: "2026-12-23", fim: "2026-12-23", relogioMin: 300, horasAgente: 6, usd: 9, paradas: 1, esperaMin: 30, nivel: 4, produto: true, pessoa: { baixo: 20, provavel: 24, alto: 28, a: [20, 24, 28], b: [20, 24, 28], porque: "Duas estimativas às cegas." }, refaz: null, esperaDono: true, fora: null, agentes: 3 },
    { n: 3, titulo: "Loja Aurora: relatório de vendas", factory: "padaria", situacao: "concluida", pontos: null, inicio: "2026-12-23", fim: "2026-12-23", relogioMin: 480, horasAgente: 9, usd: 14, paradas: 3, esperaMin: 90, nivel: 3, produto: true, pessoa: { baixo: 30, provavel: 36, alto: 42, a: [30, 36, 42], b: [30, 36, 42], porque: "Duas estimativas às cegas." }, refaz: null, esperaDono: false, fora: null, agentes: 3 },
    { n: 4, titulo: "Horta Vizinha: página inicial", factory: "horta", situacao: "concluida", pontos: null, inicio: "2026-12-21", fim: "2026-12-21", relogioMin: 60, horasAgente: 2, usd: 2, paradas: 0, esperaMin: 0, nivel: 5, produto: true, pessoa: { baixo: 8, provavel: 10, alto: 12, a: [8, 10, 12], b: [8, 10, 12], porque: "Duas estimativas às cegas." }, refaz: null, esperaDono: false, fora: null, agentes: 1 },
    { n: 5, titulo: "Horta Vizinha: pagamento", factory: "horta", situacao: "concluida", pontos: null, inicio: "2026-12-22", fim: "2026-12-23", relogioMin: 240, horasAgente: 7, usd: 6, paradas: 2, esperaMin: 45, nivel: 4, produto: true, pessoa: { baixo: 16, provavel: 20, alto: 24, a: [16, 20, 24], b: [16, 20, 24], porque: "Duas estimativas às cegas." }, refaz: null, esperaDono: false, fora: null, agentes: 2 },
    // T6 e T7: fora da conta (manutenção e sem factory), com motivo próprio
    { n: 6, titulo: "Oficina do Vale: ajuste de ferramenta", factory: "oficina", situacao: "concluida", pontos: null, inicio: "2026-12-22", fim: "2026-12-22", relogioMin: 30, horasAgente: 1, usd: 0.5, paradas: 0, esperaMin: 0, nivel: 5, produto: false, pessoa: null, refaz: null, esperaDono: false, fora: "manutencao", agentes: 1 },
    { n: 7, titulo: "Tarefa avulsa de teste", factory: "sem-factory", situacao: "concluida", pontos: null, inicio: "2026-12-21", fim: "2026-12-21", relogioMin: 15, horasAgente: 0.5, usd: 0.2, paradas: 0, esperaMin: 0, nivel: 5, produto: false, pessoa: null, refaz: null, esperaDono: false, fora: "sem-factory", agentes: 1 },
    // T8: não terminou (andamento); na atualização ao vivo ela termina (T8_CONCLUIDA)
    { n: 8, titulo: "Horta Vizinha: busca", factory: "horta", situacao: "andamento", pontos: null, inicio: "2026-12-23", fim: null, relogioMin: null, horasAgente: null, usd: null, paradas: 1, esperaMin: 20, nivel: 4, produto: true, pessoa: null, refaz: null, esperaDono: false, fora: null, agentes: 1 },
    // T9: concluída, sem estimativa e sem registro de tempo
    { n: 9, titulo: "Loja Aurora: exportação", factory: "padaria", situacao: "concluida", pontos: null, inicio: "2026-12-23", fim: "2026-12-23", relogioMin: null, horasAgente: null, usd: null, paradas: 0, esperaMin: 0, nivel: 5, produto: true, pessoa: null, refaz: null, esperaDono: false, fora: null, agentes: null },
    // T10: planejada, sem data
    { n: 10, titulo: "Horta Vizinha: relatório semanal", factory: "horta", situacao: "planejada", pontos: null, inicio: null, fim: null, relogioMin: null, horasAgente: null, usd: null, paradas: null, esperaMin: null, nivel: null, produto: true, pessoa: null, refaz: null, esperaDono: false, fora: null, agentes: null },
  ],
  /** Horas do dono por dia, em faixa. Soma de 20 a 23/12: baixo 20, provável 34, alto 28. */
  dono: {
    porDia: [
      { dia: "2026-12-20", baixo: 2, provavel: 4, alto: 4 },
      { dia: "2026-12-21", baixo: 4, provavel: 7, alto: 6 },
      { dia: "2026-12-22", baixo: 6, provavel: 9, alto: 8 },
      { dia: "2026-12-23", baixo: 8, provavel: 14, alto: 10 },
    ],
    mensagens: 300,
    respostas: 120,
  },
  /** Só o time de 8 pessoas: a cena usa "Uma equipe de 8 pessoas, 5 constroem, 5 horas úteis". */
  times: [
    {
      id: "equipe-8", pessoas: 8, constroem: 5,
      papeis: [
        { papel: "Engenheiro de software", quantos: 5, salario: [5000, 9000, 12000], fonte: 3 },
        { papel: "Gerente de produto", quantos: 1, salario: [4000, 8000, 11000], fonte: 2 },
        { papel: "Engenheiro de qualidade", quantos: 2, salario: [3500, 5000, 7000], fonte: 11 },
      ],
      horasUteisDia: [4, 5, 6], encargos: [1.44, 1.71, 1.9], fonteHoras: null, fonteEncargos: [6],
    },
  ],
  cambio: { brlPorUsd: 5.5, data: "2026-12-23", fonte: 9 },
  fontes: [{ n: 9, titulo: "Cotação de teste", quem: "Fonte inventada", url: "https://example.com/cambio", consulta: "2026-12-23", trecho: "Cotação inventada para teste." }],
};

/** Os números que o teste lê depois de `T8_CONCLUIDA` entrar: T8 passa a concluída, com pessoa 4/5/6. */
export const DADOS_DEPOIS = { ...DADOS, tarefas: DADOS.tarefas.map((t) => (t.n === 8 ? T8_CONCLUIDA : t)) };

/** F76 tokenomics-equipe: três equipes inventadas (3, 8 e 20 pessoas). A de 8 é a de `DADOS`, sem mudança. Salários inventados. */
const TIME_8 = DADOS.times[0]!;
export const TIMES_TRES = [
  {
    id: "equipe-3", pessoas: 3, constroem: 2,
    papeis: [
      { papel: "Gerente de produto", quantos: 1, salario: [4000, 8000, 11000], fonte: 2 },
      { papel: "Engenheiro de software", quantos: 2, salario: [5000, 9000, 12000], fonte: 3 },
    ],
    horasUteisDia: [4, 5, 6], encargos: [1.44, 1.71, 1.9], fonteHoras: null, fonteEncargos: [6],
  },
  TIME_8,
  {
    id: "equipe-20", pessoas: 20, constroem: 12,
    papeis: [
      { papel: "Engenheiro de software", quantos: 12, salario: [5000, 9000, 12000], fonte: 3 },
      { papel: "Gerente de produto", quantos: 1, salario: [4000, 8000, 11000], fonte: 2 },
      { papel: "Engenheiro de qualidade", quantos: 7, salario: [3500, 5000, 7000], fonte: 11 },
    ],
    horasUteisDia: [4, 5, 6], encargos: [1.44, 1.71, 1.9], fonteHoras: null, fonteEncargos: [6],
  },
];
/** Os mesmos dados, com as três equipes: é o que os testes de `tokenomics-equipe` e a amostra recebem. */
export const DADOS_TRES = { ...DADOS, times: TIMES_TRES };
export const DADOS_DEPOIS_TRES = { ...DADOS_DEPOIS, times: TIMES_TRES };

/** A resposta de "um dia só" e de "três dias" sai da mesma tabela: o navegador é que filtra. */
export const TAREFA_1 = "1|padaria";
export const TAREFA_8 = "8|horta";
export const TAREFA_9 = "9|padaria";

/** F76 tokenomics-acertos: `DADOS` com a T9 estimada pelos pontos (média de 3) e a T11, concluída sem pontos nem estimativa. */
export const DADOS_PONTOS = {
  ...DADOS,
  tarefas: [
    ...DADOS.tarefas.map((t) => (t.n === 9 ? { ...t, pontos: 5, pessoa: { baixo: 7, provavel: 17, alto: 40, porque: null, pelosPontos: 3 } } : t)),
    { n: 11, titulo: "Loja Aurora: estoque", factory: "padaria", situacao: "concluida", pontos: null, inicio: "2026-12-23", fim: "2026-12-23", relogioMin: null, horasAgente: null, usd: null, paradas: 0, esperaMin: 0, nivel: 5, produto: true, pessoa: null, refaz: null, esperaDono: false, fora: null, agentes: null },
  ],
};

/** Resposta de `/api/factories` com as factories de DADOS (a aba pede as factories à parte desde a folha 293). Ids e nomes são os de DADOS. */
export function fabricasDe(periodo: string) {
  const com = (id: string, nome: string) => ({ id, nome, estado: "parada", agentesAgora: 0, execucoes: 1, concluidas: 1, ultimaAtividade: null });
  return {
    periodo: { chave: periodo, rotulo: periodo },
    avisos: [],
    factories: [com("padaria", "Padaria Aurora"), com("horta", "Horta Vizinha"), com("oficina", "Oficina do Vale")],
    sem: { ...com("sem-factory", "Sem factory"), estado: "sem-registro" },
  };
}

// T-20261222-equipes-lado-a-lado: 12 tarefas concluídas, 6 em cada factory de produto (Padaria Aurora e Horta Vizinha), dentro de 18 a 24/12.
// Conta feita antes, fora do repositório, com src/lib/equipe.ts. Horas de pessoa de cada tarefa: 400, 500 e 600 (baixo, provável, alto);
// H = [4.800, 6.000, 7.200]. Dono: 6, 8 e 10 horas (um dia, 22/12). Tokens: 1.000 em 21/12 e 1.000 em 22/12 = US$ 2.000.
// Factory: 2.000 × 5,6568 + horas do dono × custo do Lead ÷ 136,5 = R$ 12.637 / R$ 13.078 / R$ 13.519.
// Sem `risco` na resposta: o cartão da factory diz "sem dado".
export const DADOS_LADO = {
  janela: JANELA,
  factories: DADOS.factories,
  dias: [
    { dia: "2026-12-21", factory: "todas", horasAgente: 6, horasRelogio: 4, media: 1.5, pico: 3, usd: 1000 },
    { dia: "2026-12-22", factory: "todas", horasAgente: 9, horasRelogio: 6, media: 2, pico: 4, usd: 1000 },
  ],
  tarefas: Array.from({ length: 12 }, (_, i) => ({
    n: i + 1,
    titulo: `Loja Aurora: pedido ${i + 1}`,
    factory: i % 2 === 0 ? "padaria" : "horta",
    situacao: "concluida",
    pontos: null,
    inicio: i < 6 ? "2026-12-21" : "2026-12-22",
    fim: i < 6 ? "2026-12-21" : "2026-12-22",
    relogioMin: 60,
    horasAgente: 1,
    usd: null,
    paradas: 0,
    esperaMin: 0,
    nivel: 5,
    produto: true,
    pessoa: { baixo: 400, provavel: 500, alto: 600, a: [400, 500, 600], b: [400, 500, 600], porque: "Duas estimativas às cegas." },
    refaz: null,
    esperaDono: false,
    fora: null,
    agentes: 1,
  })),
  dono: { porDia: [{ dia: "2026-12-22", baixo: 6, provavel: 8, alto: 10 }], mensagens: 3, respostas: 2 },
};
