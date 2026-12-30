// Conta pura da equipe (aba Tokenomics): sem disco, sem rede e sem DOM. Lê só a chave `equipe` de config/tokenomics.json.
// Fonte de cada número: o campo `de` da config. F2 a F6 e F11 são da spec F93 (fora do repositório, seções 4, 5 e 8);
// "lei" é a legislação trabalhista; "dono" é pedido do dono; "hipótese" não tem fonte.
// Fórmulas:
// - Base do encargo = salário + salário ÷ 12 + salário ÷ 36 (divisores de `itens`).
// - Custo de uma pessoa por mês, nove itens: salário; 13º = salário ÷ 12; terço = salário ÷ 36;
//   FGTS = 8% da base; INSS = 27,8% da base (lei: 20% + 2% + 5,8%; F2); vale = 1.000 (dono);
//   saúde = 709,50 × 2,79 (F3 e F4); odonto = 20 × 2,79 (hipótese e F4); PPR = salário × 1 ÷ 12 (hipótese; F5).
// - Rende da equipe = soma de quantos × rende. Dias brutos = H ÷ (rende × 6,5). Meses brutos = dias ÷ 21.
// - Prazo = trabalho (bruto) + férias (bruto × (12 ÷ 11 − 1), paga) + contratar (meses da config, sem pagamento)
//   + rampa (meses da config, paga). O total é a soma das linhas.
// - N = [horas da equipe baixa ÷ horas do dono alta; provável ÷ provável; alta ÷ baixa]; horas da equipe = dias brutos × pessoas × 6,5.
//   Mão na massa = [H baixo ÷ dono alto; H provável ÷ dono provável; H alto ÷ dono baixo]. Os dois usam horas brutas.
// Nenhum arredondamento aqui: quem arredonda é a tela.

/** Valores na ordem baixo, provável, alto. */
export type Cenario = [number, number, number];
/** Quantas pessoas por id de papel. */
export type Equipe = Record<string, number>;

type Papel = { id: string; nome: string; salario: Cenario; rende: number; de: string };
type Desconto = { meses: number; paga: boolean; de: string };

export type EquipeCfg = {
  horasUteisDia: number;
  diasMes: number;
  papeis: Papel[];
  itens: {
    decimo: { divisor: number; de: string };
    terco: { divisor: number; de: string };
    fgts: { taxa: number; de: string };
    inss: { taxa: number; de: string };
    vale: { valor: number; de: string };
    saude: { porPessoa: number; de: string };
    familia: { fator: number; de: string };
    odonto: { porPessoa: number; de: string };
    ppr: { mesesPorAno: number; de: string };
  };
  equipes: { pessoas: number; quantos: Equipe }[];
  descontos: {
    ferias: { num: number; den: number; de: string };
    contratar: Desconto;
    rampa: Desconto;
    espera: { texto: string };
  };
  referencias: { id: string; titulo: string | null; url: string | null; consulta: string | null; nota: string }[];
};

export type Item = { id: string; valor: number; de: string };
export type LinhaPrazo = { id: "trabalho" | "ferias" | "contratar" | "rampa"; meses: Cenario; custo: Cenario };
export type Prazo = {
  mesesPagos: Cenario;
  linhas: LinhaPrazo[];
  meses: Cenario;
  diasUteis: Cenario;
  custo: Cenario;
};
export type Horas = { H: Cenario | null; dono: Cenario | null };
export type Conta = {
  pessoas: number;
  rende: number;
  salariosMes: Cenario;
  custoMes: Cenario;
  custoAno: number;
  horasEquipe: Cenario | null;
  N: Cenario | null;
  maoNaMassa: Cenario | null;
  prazo: Prazo | null;
  motivo: string | null;
};

/** Monta um cenário chamando `f` para baixo (0), provável (1) e alto (2). */
const tres = (f: (i: 0 | 1 | 2) => number): Cenario => [f(0), f(1), f(2)];
/** Multiplica dois cenários posição a posição. */
const por = (a: Cenario, b: Cenario): Cenario => tres((i) => a[i] * b[i]);
/** Cenário com o mesmo número nas três posições. */
const constante = (n: number): Cenario => [n, n, n];

/** Papel da config pelo id, com salário em R$ por mês. Id desconhecido lança `Error`. */
function papel(cfg: EquipeCfg, id: string): Papel {
  const p = cfg.papeis.find((x) => x.id === id);
  if (!p) throw new Error(`papel desconhecido: ${id}`);
  return p;
}

// Quantas pessoas de cada papel da config. Papel fora da config com gente é erro, não some em silêncio.
/** Pares de papel e quantidade, na ordem da config; papel ausente na equipe vale 0. Id fora da config com gente lança `Error`. */
function pessoasPorPapel(cfg: EquipeCfg, eq: Equipe): [Papel, number][] {
  for (const [id, n] of Object.entries(eq)) if (n !== 0) papel(cfg, id);
  return cfg.papeis.map((p): [Papel, number] => [p, eq[p.id] ?? 0]);
}

/** Cópia da composição (pessoas por papel) da equipe com esse total de pessoas. Total sem equipe na config lança `Error`. */
export function equipeDoConfig(cfg: EquipeCfg, pessoas: number): Equipe {
  const e = cfg.equipes.find((x) => x.pessoas === pessoas);
  if (!e) throw new Error(`equipe de ${pessoas} pessoas não está na config`);
  return { ...e.quantos };
}

/** Nova equipe com uma pessoa a mais ou a menos no papel, nunca abaixo de 0. Papel desconhecido lança `Error`. */
export function ajusta(cfg: EquipeCfg, eq: Equipe, id: string, delta: 1 | -1): Equipe {
  papel(cfg, id);
  return { ...eq, [id]: Math.max(0, (eq[id] ?? 0) + delta) };
}

/** Os nove itens do custo mensal de uma pessoa, em R$ sem arredondar, cada um com a fonte. `i`: 0 baixo, 1 provável, 2 alto. Papel desconhecido lança `Error`. */
export function itensPessoa(cfg: EquipeCfg, id: string, i: 0 | 1 | 2): Item[] {
  const p = papel(cfg, id);
  const s = p.salario[i];
  const it = cfg.itens;
  const base = s + s / it.decimo.divisor + s / it.terco.divisor;
  return [
    { id: "salario", valor: s, de: p.de },
    { id: "decimo", valor: s / it.decimo.divisor, de: it.decimo.de },
    { id: "terco", valor: s / it.terco.divisor, de: it.terco.de },
    { id: "fgts", valor: it.fgts.taxa * base, de: it.fgts.de },
    { id: "inss", valor: it.inss.taxa * base, de: it.inss.de },
    { id: "vale", valor: it.vale.valor, de: it.vale.de },
    { id: "saude", valor: it.saude.porPessoa * it.familia.fator, de: `${it.saude.de}; ${it.familia.de}` },
    { id: "odonto", valor: it.odonto.porPessoa * it.familia.fator, de: `${it.odonto.de}; ${it.familia.de}` },
    { id: "ppr", valor: (s * it.ppr.mesesPorAno) / 12, de: it.ppr.de },
  ];
}

/** Custo mensal de uma pessoa do papel, em R$ sem arredondar. Papel desconhecido lança `Error`. */
export function custoPessoaMes(cfg: EquipeCfg, id: string, i: 0 | 1 | 2): number {
  return itensPessoa(cfg, id, i).reduce((s, it) => s + it.valor, 0);
}

/** Custo mensal da equipe em R$, nos três cenários; equipe vazia dá zeros. Papel desconhecido com gente lança `Error`. */
export function custoEquipeMes(cfg: EquipeCfg, eq: Equipe): Cenario {
  const c = pessoasPorPapel(cfg, eq);
  return tres((i) => c.reduce((s, [p, n]) => s + n * custoPessoaMes(cfg, p.id, i), 0));
}

// Horas do Lead provável convertidas em reais: horas × custo do Lead ÷ (dias do mês × hora útil).
/** Converte horas em R$ pelo custo provável do papel "lider". Config sem esse papel lança `Error`. */
export function seuTempoReais(cfg: EquipeCfg, horas: number): number {
  return (horas * custoPessoaMes(cfg, "lider", 1)) / (cfg.diasMes * cfg.horasUteisDia);
}

/** Prazo e custo somando trabalho, férias, contratação e rampa; `bruto` em meses, custo em R$. Linha não paga custa 0 e fica fora dos meses pagos. */
function prazoDe(cfg: EquipeCfg, bruto: Cenario, custoMes: Cenario): Prazo {
  const { ferias, contratar, rampa } = cfg.descontos;
  const fatorFerias = ferias.num / ferias.den - 1;
  const mesesFerias = tres((i) => bruto[i] * fatorFerias);
  const mesesContratar = constante(contratar.meses);
  const mesesRampa = constante(rampa.meses);
  const linhas: LinhaPrazo[] = [
    { id: "trabalho", meses: bruto, custo: por(bruto, custoMes) },
    { id: "ferias", meses: mesesFerias, custo: por(mesesFerias, custoMes) },
    { id: "contratar", meses: mesesContratar, custo: contratar.paga ? por(mesesContratar, custoMes) : constante(0) },
    { id: "rampa", meses: mesesRampa, custo: rampa.paga ? por(mesesRampa, custoMes) : constante(0) },
  ];
  const meses = tres((i) => linhas.reduce((s, l) => s + l.meses[i], 0));
  const linhasPagas = linhas.filter((l) => l.id === "contratar" ? contratar.paga : l.id === "rampa" ? rampa.paga : true);
  const mesesPagos = tres((i) => linhasPagas.reduce((s, l) => s + l.meses[i], 0));
  return {
    linhas,
    meses,
    mesesPagos,
    diasUteis: tres((i) => meses[i] * cfg.diasMes),
    custo: tres((i) => linhas.reduce((s, l) => s + l.custo[i], 0)),
  };
}

/** Conta completa da equipe: salários e custo em R$, horas, razões N e mão na massa, e prazo. Sem quem construa ou sem horas, `motivo` diz qual e horas e prazo ficam `null`; as razões também ficam `null` sem horas pessoais positivas. */
export function contaEquipe(cfg: EquipeCfg, eq: Equipe, horas: Horas): Conta {
  const c = pessoasPorPapel(cfg, eq);
  const pessoas = c.reduce((s, [, n]) => s + n, 0);
  const rende = c.reduce((s, [p, n]) => s + n * p.rende, 0);
  const custoMes = custoEquipeMes(cfg, eq);
  const { H, dono } = horas;
  // Horas do dono valem só se houver quem construa e nenhuma faixa for zero: senão a divisão não tem sentido.
  const donoOk: Cenario | null = dono !== null && rende > 0 && dono.every((d) => d > 0) ? dono : null;

  // Sem quem construa não há prazo; sem H também não há. Os dois motivos são a falta de dado, nunca zero.
  const motivo = rende === 0 ? "falta quem construa" : H === null ? "sem horas" : null;
  const dias = H !== null && rende > 0 ? tres((i) => H[i] / (rende * cfg.horasUteisDia)) : null;
  const horasEquipe = dias === null ? null : tres((i) => dias[i] * pessoas * cfg.horasUteisDia);

  return {
    pessoas,
    rende,
    salariosMes: tres((i) => c.reduce((s, [p, n]) => s + n * p.salario[i], 0)),
    custoMes,
    custoAno: custoMes[1] * 12,
    horasEquipe,
    N: horasEquipe !== null && donoOk !== null ? [horasEquipe[0] / donoOk[2], horasEquipe[1] / donoOk[1], horasEquipe[2] / donoOk[0]] : null,
    maoNaMassa: H !== null && donoOk !== null ? [H[0] / donoOk[2], H[1] / donoOk[1], H[2] / donoOk[0]] : null,
    prazo: dias === null ? null : prazoDe(cfg, tres((i) => dias[i] / cfg.diasMes), custoMes),
    motivo,
  };
}
