// SPEC_F84 parte 3 (agile-quadro): ordem das faixas, abertas por padrão, prontas e endereço do quadro por épico.
// Função pura, sem DOM e sem banco. Módulo que este teste importa: src/lib/quadro-agile.ts (novo), com:
//   faixasDoQuadro(hs, epicos, por)     -> faixas na ordem da tela. Épico: a ordem de `epicos`, "sem épico" no fim.
//                                          Responsável: quem tem mais histórias abertas primeiro; no empate, o nome.
//                                          Nada: uma faixa só (tipo "tudo"). Faixa sem história não entra.
//   temAlgoAberto(hs)                   -> alguma história fora de Concluída.
//   abertaPorPadrao(hs, quantasVivas)   -> abre se tem andamento, erro ou espera você; senão, se há menos de 4 faixas vivas.
//   separaFaixas(faixas)                -> { vivas: [{ faixa, aberta }], prontas: faixas }. Pronta = só concluídas.
//   leEndereco(busca, conhecidos)       -> { visao, por, epico, bots, faixas: { abre, fecha } }. Valor que não existe é ignorado.
//   faixaAberta(padrao, faixas, chave)  -> o que a pessoa mexeu ganha; o resto segue o padrão.
//   trocaPor(endereco, por)             -> troca o agrupamento e apaga as faixas mexidas.
// Épicos e pessoas inventados. Cada número esperado tem a conta ao lado.
import { expect, test } from "vitest";
import {
  abertaPorPadrao,
  faixaAberta,
  faixasDoQuadro,
  leEndereco,
  separaFaixas,
  temAlgoAberto,
  trocaPor,
} from "../../src/lib/quadro-agile";

type Coluna = "planejada" | "andamento" | "esperando" | "erro" | "concluida";
interface H {
  numero: number;
  epico: string | null;
  bot: string;
  coluna: Coluna;
  esperaVoce: boolean;
}
const h = (numero: number, epico: string | null, bot: string, coluna: Coluna, esperaVoce = false): H => ({
  numero,
  epico,
  bot,
  coluna,
  esperaVoce,
});

// Cinco épicos na ordem da resposta do servidor.
const EPICOS = [
  { chave: "EP-1", nome: "Pão quente na hora certa" },
  { chave: "EP-2", nome: "Estoque sem pressa" },
  { chave: "EP-3", nome: "Rega por horário" },
  { chave: "EP-4", nome: "Ferramenta na mão" },
  { chave: "EP-5", nome: "Vitrine de outono" },
];
const CONHECIDOS = { epicos: ["EP-1", "EP-2", "EP-3", "EP-7"], pessoas: ["Caixa", "Bruno"] };

// ---------- ordem das faixas ----------

test("QF-1: por épico, as faixas seguem a ordem de `epicos`, não a de chegada; épico sem história não aparece", () => {
  // EP-3 chega antes de EP-1 na lista. Saída: EP-1 e EP-3 (ordem de `epicos`). EP-2 não tem história: fora.
  const hs = [h(1, "EP-3", "Caixa", "planejada"), h(2, "EP-1", "Caixa", "andamento")];
  expect(faixasDoQuadro(hs, EPICOS, "epico").map((f) => f.chave)).toEqual(["EP-1", "EP-3"]);
});

test("QF-2: \"Ainda sem épico\" (chave null) vem depois de todos os épicos, mesmo sendo a primeira história", () => {
  // Histórias: 1 sem épico, 2 do EP-2. Saída: EP-2 e depois null.
  const hs = [h(1, null, "Caixa", "planejada"), h(2, "EP-2", "Caixa", "andamento")];
  expect(faixasDoQuadro(hs, EPICOS, "epico").map((f) => f.chave)).toEqual(["EP-2", null]);
});

test("QF-3: por responsável, quem tem mais histórias abertas vem primeiro; no empate, o nome; concluídas não contam", () => {
  // Abertas (fora de Concluída): Ana 1, Bruno 2 (planejada e andamento), Clara 2 (esperando e planejada), Dora 0 (3 concluídas).
  // Saída: Bruno e Clara (2 cada, empate pelo nome: Bruno < Clara), Ana (1), Dora (0). Dora continua na tela: tem histórias.
  const hs = [
    h(8, "EP-2", "Dora", "concluida"),
    h(1, "EP-1", "Ana", "planejada"),
    h(4, "EP-2", "Clara", "esperando"),
    h(2, "EP-1", "Bruno", "planejada"),
    h(6, "EP-2", "Dora", "concluida"),
    h(3, "EP-1", "Bruno", "andamento"),
    h(5, "EP-2", "Clara", "planejada"),
    h(7, "EP-2", "Dora", "concluida"),
  ];
  const f = faixasDoQuadro(hs, EPICOS, "bot");
  expect(f.map((x) => x.chave)).toEqual(["Bruno", "Clara", "Ana", "Dora"]);
  expect(f.at(-1)!.hs).toHaveLength(3); // Dora: 3 concluídas, nenhuma aberta
});

test("QF-4: por nada, uma faixa só (tipo \"tudo\") com as histórias na ordem recebida", () => {
  // Duas histórias: 9 e 3 (nesta ordem). Saída: 1 faixa, com 9 e 3 nessa ordem.
  const hs = [h(9, "EP-1", "Caixa", "planejada"), h(3, "EP-2", "Bruno", "andamento")];
  const f = faixasDoQuadro(hs, EPICOS, "nada");
  expect(f).toHaveLength(1);
  expect(f[0]!.tipo).toBe("tudo");
  expect(f[0]!.hs.map((x) => x.numero)).toEqual([9, 3]);
});

// ---------- abertas por padrão ----------

test("QA-1: faixa com andamento abre mesmo com 5 faixas vivas", () => {
  expect(abertaPorPadrao([h(1, "EP-1", "Ana", "andamento")], 5)).toBe(true);
});

test("QA-2: faixa com erro abre mesmo com 5 faixas vivas", () => {
  expect(abertaPorPadrao([h(1, "EP-1", "Ana", "erro")], 5)).toBe(true);
});

test("QA-3: faixa com \"espera você\" abre mesmo com 5 faixas vivas", () => {
  expect(abertaPorPadrao([h(1, "EP-1", "Ana", "esperando", true)], 5)).toBe(true);
});

test("QA-4: esperando sem \"espera você\" não abre com 4 faixas vivas (a regra é só de espera você)", () => {
  expect(abertaPorPadrao([h(1, "EP-1", "Ana", "esperando", false)], 4)).toBe(false);
});

test("QA-5: faixa só com planejadas fica fechada com 4 faixas vivas e abre com 3", () => {
  // Quatro faixas vivas: não é menos de quatro, e a planejada não conta como "algo que pede atenção".
  expect(abertaPorPadrao([h(1, "EP-4", "Ana", "planejada")], 4)).toBe(false);
  expect(abertaPorPadrao([h(1, "EP-4", "Ana", "planejada")], 3)).toBe(true);
});

test("QS-1 (A-3): com cinco épicos inventados, abrem as três com algo andando, esperando ou com erro; o quarto (só planejadas) fecha; o quinto vai a prontas", () => {
  // EP-1 andamento; EP-2 espera você; EP-3 erro; EP-4 só planejada; EP-5 só concluídas.
  // Vivas: EP-1, EP-2, EP-3, EP-4 = 4 (não menos de 4). Então EP-1, EP-2 e EP-3 abrem pela regra de andamento/erro/espera;
  // EP-4 fecha. EP-5 não tem nada aberto: vai a prontas.
  const hs = [
    h(1, "EP-1", "Ana", "andamento"),
    h(2, "EP-2", "Bruno", "esperando", true),
    h(3, "EP-3", "Clara", "erro"),
    h(4, "EP-4", "Dora", "planejada"),
    h(5, "EP-5", "Eva", "concluida"),
  ];
  const s = separaFaixas(faixasDoQuadro(hs, EPICOS, "epico"));
  expect(s.vivas.map((v) => [v.faixa.chave, v.aberta])).toEqual([
    ["EP-1", true],
    ["EP-2", true],
    ["EP-3", true],
    ["EP-4", false],
  ]);
  expect(s.prontas.map((f) => f.chave)).toEqual(["EP-5"]);
});

test("QS-2 (A-3): com menos de quatro faixas vivas, todas abrem, mesmo só com planejadas", () => {
  // Três épicos vivos, todos só com planejadas: 3 < 4, então os três abrem.
  const hs = [h(1, "EP-1", "Ana", "planejada"), h(2, "EP-2", "Bruno", "planejada"), h(3, "EP-3", "Clara", "planejada")];
  const s = separaFaixas(faixasDoQuadro(hs, EPICOS, "epico"));
  expect(s.vivas.map((v) => v.aberta)).toEqual([true, true, true]);
});

// ---------- prontas ----------

test("QP-1: faixa só com concluídas não é viva; com uma planejada junto, é viva", () => {
  expect(temAlgoAberto([h(1, "EP-5", "Eva", "concluida"), h(2, "EP-5", "Eva", "concluida")])).toBe(false);
  expect(temAlgoAberto([h(1, "EP-5", "Eva", "concluida"), h(2, "EP-5", "Eva", "planejada")])).toBe(true);
});

test("QP-2: separaFaixas põe a pronta fora das vivas, sem contar como aberta", () => {
  // Uma faixa viva (EP-1, planejada) e uma pronta (EP-5). Vivas: 1, prontas: 1. A pronta não entra em vivas.
  const hs = [h(1, "EP-1", "Ana", "planejada"), h(2, "EP-5", "Eva", "concluida")];
  const s = separaFaixas(faixasDoQuadro(hs, EPICOS, "epico"));
  expect(s.vivas.map((v) => v.faixa.chave)).toEqual(["EP-1"]);
  expect(s.prontas.map((f) => f.chave)).toEqual(["EP-5"]);
});

// ---------- endereço ----------

test("QE-1: sem parâmetros, é a árvore: sem visão, por épico, sem épico, sem pessoa e sem faixa mexida", () => {
  expect(leEndereco("", CONHECIDOS)).toEqual({
    visao: null,
    por: "epico",
    epico: null,
    bots: [],
    faixas: { abre: [], fecha: [] },
  });
});

test("QE-2: visao=quadro vale; visao=backlog (folha 4) e outro valor são ignorados e caem na árvore", () => {
  expect(leEndereco("?visao=quadro", CONHECIDOS).visao).toBe("quadro");
  expect(leEndereco("visao=backlog", CONHECIDOS).visao).toBeNull();
  expect(leEndereco("visao=sem-essa", CONHECIDOS).visao).toBeNull();
});

test("QE-3: por=bot e por=nada valem; ausente ou outro valor é por épico", () => {
  expect(leEndereco("por=bot", CONHECIDOS).por).toBe("bot");
  expect(leEndereco("por=nada", CONHECIDOS).por).toBe("nada");
  expect(leEndereco("por=xyz", CONHECIDOS).por).toBe("epico");
});

test("QE-4: bot se repete e cada um vale; pessoa que não existe some", () => {
  // Entram Caixa e Bruno (conhecidas). Zeca não está em `pessoas`: fora.
  expect(leEndereco("bot=Caixa&bot=Zeca&bot=Bruno", CONHECIDOS).bots).toEqual(["Caixa", "Bruno"]);
});

test("QE-5: epico=EP-3 vale, epico=sem vale (sem épico), e epico que não existe vira null", () => {
  expect(leEndereco("epico=EP-3", CONHECIDOS).epico).toBe("EP-3");
  expect(leEndereco("epico=sem", CONHECIDOS).epico).toBe("sem");
  expect(leEndereco("epico=EP-99", CONHECIDOS).epico).toBeNull();
});

test("QE-6: faixas=EP-1,-EP-7,EP-99: sem o menos é abre; com o menos é fecha; chave que não existe some", () => {
  // EP-1 abre; -EP-7 fecha (o menos é fechada); EP-99 não está em `epicos`: fora.
  expect(leEndereco("faixas=EP-1,-EP-7,EP-99", CONHECIDOS).faixas).toEqual({ abre: ["EP-1"], fecha: ["EP-7"] });
});

test("QE-7: faixaAberta: o que a pessoa mexeu ganha do padrão; o resto segue o padrão", () => {
  const faixas = { abre: ["EP-1"], fecha: ["EP-7"] };
  expect(faixaAberta(true, faixas, "EP-7")).toBe(false); // padrão aberta, fechada pela pessoa
  expect(faixaAberta(false, faixas, "EP-1")).toBe(true); // padrão fechada, aberta pela pessoa
  expect(faixaAberta(true, faixas, "EP-2")).toBe(true); // não mexida: segue o padrão
  expect(faixaAberta(false, faixas, "EP-3")).toBe(false);
});

test("QE-8: trocaPor apaga as faixas mexidas e mantém visão, pessoas e épico", () => {
  const antes = leEndereco("visao=quadro&faixas=EP-1,-EP-7&bot=Caixa&epico=EP-2", CONHECIDOS);
  expect(antes.faixas).toEqual({ abre: ["EP-1"], fecha: ["EP-7"] });
  const depois = trocaPor(antes, "bot");
  expect(depois).toEqual({ ...antes, por: "bot", faixas: { abre: [], fecha: [] } });
  expect(depois.visao).toBe("quadro");
  expect(depois.bots).toEqual(["Caixa"]);
  expect(depois.epico).toBe("EP-2");
});
