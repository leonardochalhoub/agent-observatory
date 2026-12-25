// Tokenomics, folha 2 (filtros): a cena (quem entra e em que ordem), a linha "Sem factory" e o endereço. Dados INVENTADOS.
// Cada resultado esperado tem a conta ao lado, feita à mão.
import { describe, expect, it } from "vitest";
import { cenaDe, doEndereco, factoryDoAlto, INICIO, linhaSemFactory, paraEndereco, type CenaFactory } from "@/components/tokenomics/filtro";

const LOJA: CenaFactory = { id: "loja-aurora", nome: "Loja Aurora", estado: "trabalhando", agentesAgora: 2, execucoes: 12, concluidas: 4, ultimaAtividade: "2026-12-24T20:55:00Z" };
const CAIXA: CenaFactory = { id: "caixa-norte", nome: "Caixa Norte", estado: "esperando-voce", agentesAgora: 0, execucoes: 2, concluidas: 0, ultimaAtividade: "2026-12-24T19:00:00Z" };
const ESCOLA: CenaFactory = { id: "escola-sem-diploma", nome: "Escola Sem Diploma", estado: "parada", agentesAgora: 0, execucoes: 5, concluidas: 1, ultimaAtividade: "2026-12-24T07:00:00Z" };
// sem execução e sem concluída no período: não entra na cena
const OFICINA: CenaFactory = { id: "oficina-do-vale", nome: "Oficina do Vale", estado: "sem-registro", agentesAgora: 0, execucoes: 0, concluidas: 0, ultimaAtividade: null };
const SEM: CenaFactory = { id: "sem-factory", nome: "Sem factory", estado: "trabalhando", agentesAgora: 1, execucoes: 6, concluidas: 2, ultimaAtividade: "2026-12-24T20:50:00Z" };

describe("cenaDe (B-1, B-3)", () => {
  it("TF-U1: tira a factory sem trabalho e põe trabalhando primeiro, depois esperando você, depois parada", () => {
    // entram: Loja (12 execuções + 4 concluídas), Caixa (2 + 0), Escola (5 + 1); Oficina sai (0 + 0)
    // ordem: Loja é trabalhando (1º); Caixa é esperando-voce (2º); Escola é parada (3º)
    const ids = cenaDe([ESCOLA, OFICINA, CAIXA, LOJA]).map((f) => f.id);
    expect(ids).toEqual(["loja-aurora", "caixa-norte", "escola-sem-diploma"]);
  });

  it("TF-U1b: empate na mesma situação sai pelo nome, em ordem alfabética", () => {
    // dois parados: "Escola Sem Diploma" e "Mirante Sul"; "Escola" vem antes de "Mirante" (E < M)
    const mirante: CenaFactory = { id: "mirante-sul", nome: "Mirante Sul", estado: "parada", agentesAgora: 0, execucoes: 1, concluidas: 0, ultimaAtividade: "2026-12-24T03:00:00Z" };
    expect(cenaDe([mirante, ESCOLA]).map((f) => f.id)).toEqual(["escola-sem-diploma", "mirante-sul"]);
  });
});

describe("linhaSemFactory (B-2)", () => {
  it("TF-U1c: 'Sem factory' vem em `sem`, fora de `factories`: com trabalho, é a linha; sem nada, não aparece", () => {
    // sem: 6 execuções e 2 concluídas, então a linha aparece
    expect(linhaSemFactory(SEM)?.id).toBe("sem-factory");
    // sem: 0 execuções e 0 concluídas: a linha some, em vez de mostrar zero
    expect(linhaSemFactory({ ...SEM, execucoes: 0, concluidas: 0 })).toBeNull();
    // a cena não recebe o `sem`: cenaDe fica igual com ou sem ele separado
    expect(cenaDe([LOJA]).map((f) => f.id)).toEqual(["loja-aurora"]);
  });
});

describe("endereço da página (B-5)", () => {
  const ids = ["loja-aurora", "escola-sem-diploma"];

  it("TF-U2: periodo e factory do endereço viram a escolha; Semana não aparece no endereço", () => {
    const e = doEndereco("?periodo=mes&factory=loja-aurora", ids);
    expect(e).toEqual({ p: "mes", f: "loja-aurora", t: null });
    // Semana é o padrão: sai do endereço
    expect(paraEndereco(INICIO)).toBe("");
    expect(paraEndereco({ p: "6meses", f: "loja-aurora", t: null })).toBe("?periodo=6meses&factory=loja-aurora");
  });

  it("TF-U3: entrada ruim cai no padrão: periodo que não existe (ano, tudo) vira Semana, factory fora da lista some", () => {
    // "tudo" é o período de antes desta folha: não existe mais, vira Semana
    expect(doEndereco("?periodo=ano&factory=fantasma", ids)).toEqual({ p: "semana", f: "", t: null });
    expect(doEndereco("?periodo=tudo", ids).p).toBe("semana");
    // a factory do endereço precisa estar na lista da resposta
    expect(doEndereco("?factory=escola-sem-diploma", ids).f).toBe("escola-sem-diploma");
    expect(doEndereco("?factory=oficina-do-vale", ids).f).toBe("");
  });
});

describe("factory do seletor do alto (B-4)", () => {
  it("TF-U4: vale a factory que a resposta ou a cena conhece, mesmo sem trabalho no período; id desconhecido e ausência viram tudo", () => {
    const conhecidas = ["padaria", "oficina", "sem-factory"];
    expect(factoryDoAlto("padaria", conhecidas)).toBe("padaria");
    // Oficina do Vale é declarada e não teve trabalho no período: vale, e a conta diz "fora da conta"
    expect(factoryDoAlto("oficina", conhecidas)).toBe("oficina");
    // Sem factory vem na resposta (o servidor a manda), então também vale
    expect(factoryDoAlto("sem-factory", conhecidas)).toBe("sem-factory");
    expect(factoryDoAlto("fantasma", conhecidas)).toBe("");
    expect(factoryDoAlto(null, conhecidas)).toBe("");
  });
});
