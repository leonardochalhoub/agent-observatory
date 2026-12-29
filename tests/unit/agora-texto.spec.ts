// F62 agora-na-tela: a frase, o tempo e a linha do cartão, com a `t` real (três idiomas). Relógio fixo; dados inventados ("Nina").
import { afterEach, describe, expect, it } from "vitest";
import { cartaoDoPasso, fraseDoPasso, generoDoNome, partesDoTexto, tempoDoPasso, type PassoDaTela } from "../../src/lib/agora-texto";
import { define, t } from "../../src/lib/idioma";

const AGORA = Date.parse("2026-12-22T22:00:00.000Z");
const ha = (min: number) => new Date(AGORA - min * 60_000).toISOString();
const passo = (etapa: PassoDaTela["etapa"], min: number, over: Partial<PassoDaTela> = {}): PassoDaTela => ({
  etapa, desde: ha(min), worker: "Nina", especialista: "especialista-telas", naFrente: null, ...over,
});
const frase = (p: PassoDaTela) => fraseDoPasso(p, AGORA, t);
const cartao = (p: PassoDaTela) => cartaoDoPasso(p, AGORA, t);

afterEach(() => define("pt"));

describe("AT: a frase, o tempo e o cartão", () => {
  it("AT-1 (B-2): os cinco passos com o nome da WORKER, em português", () => {
    expect(frase(passo("fila", 12, { naFrente: 2 }))).toBe("A WORKER **Nina** espera vaga da máquina há **12 min**, 2 na frente.");
    expect(frase(passo("fila", 12, { naFrente: 0 }))).toBe("A WORKER **Nina** espera vaga da máquina há **12 min**, é a próxima.");
    expect(frase(passo("escrevendo", 3))).toBe("A WORKER **Nina** está escrevendo o código há **3 min**.");
    expect(frase(passo("testando", 3))).toBe("O código da WORKER **Nina** está em teste há **3 min**.");
    expect(frase(passo("conferindo", 3))).toBe("O código da WORKER **Nina** está sendo conferido em cópia limpa há **3 min**.");
    expect(frase(passo("entregando", 1))).toBe("A WORKER **Nina** está entregando o código há **1 min**.");
  });

  it("AT-2 (B-3): tempo em menos de 1 min, em minutos e em horas; tempo negativo de relógio conta como menos de 1 min", () => {
    const em = (desde: number) => tempoDoPasso(new Date(desde).toISOString(), AGORA, t);
    expect(em(AGORA + 1500)).toBe("menos de 1 min"); // relógio 1,5 s à frente
    expect(em(AGORA - 30_000)).toBe("menos de 1 min");
    expect(em(AGORA - 60_000)).toBe("1 min");
    expect(em(AGORA - 59 * 60_000)).toBe("59 min");
    expect(em(AGORA - 60 * 60_000)).toBe("1 h 00 min");
    expect(em(AGORA - 65 * 60_000)).toBe("1 h 05 min");
  });

  it("AT-3 (B-2, B-9): sem nome, o sujeito é \"A folha\" ou \"O código\"; o artigo concorda com o gênero do nome (Nina feminino, Caio masculino)", () => {
    expect(frase(passo("escrevendo", 3, { worker: null }))).toBe("A folha está escrevendo o código há **3 min**.");
    expect(frase(passo("testando", 3, { worker: null }))).toBe("O código está em teste há **3 min**.");
    expect(frase(passo("escrevendo", 3, { worker: "Caio" }))).toBe("O WORKER **Caio** está escrevendo o código há **3 min**.");
    expect(frase(passo("testando", 3, { worker: "Caio" }))).toBe("O código do WORKER **Caio** está em teste há **3 min**.");
    expect(frase(passo("entregando", 1, { worker: "Alice" }))).toBe("A WORKER **Alice** está entregando o código há **1 min**.");
    define("es");
    expect(frase(passo("escrevendo", 3, { worker: "Caio" }))).toBe("El WORKER **Caio** está escribiendo el código desde hace **3 min**.");
    expect(frase(passo("testando", 3, { worker: "Caio" }))).toBe("El código del WORKER **Caio** está en prueba desde hace **3 min**.");
    define("pt");
    define("es");
    expect(frase(passo("escrevendo", 3))).toBe("La WORKER **Nina** está escribiendo el código desde hace **3 min**.");
    define("en");
    expect(frase(passo("escrevendo", 3))).toBe("WORKER **Nina** has been writing the code for **3 min**.");
    expect(frase(passo("fila", 12, { naFrente: 0 }))).toBe("WORKER **Nina** has been waiting for a machine slot for **12 min**, is next.");
  });

  it("AT-4 (B-1): o texto parte nos ** de negrito; ** sem par fica como está", () => {
    expect(partesDoTexto("A WORKER **Nina** está há **3 min**.")).toEqual([
      { texto: "A WORKER ", forte: false }, { texto: "Nina", forte: true }, { texto: " está há ", forte: false }, { texto: "3 min", forte: true }, { texto: ".", forte: false },
    ]);
    expect(partesDoTexto("sem **par")).toEqual([{ texto: "sem **par", forte: false }]);
  });

  it("AT-5 (B-5): a linha do cartão tem o passo e o tempo no lugar do \"há\" de sempre, nos cinco passos", () => {
    expect([passo("fila", 12), passo("escrevendo", 3), passo("testando", 3), passo("conferindo", 3), passo("entregando", 1)].map(cartao)).toEqual([
      "na fila · 12 min", "escrevendo · 3 min", "em teste · 3 min", "conferindo · 3 min", "entregando · 1 min",
    ]);
  });

  it("AT-6 (B-2): o gênero sai do nome: termina em \"a\" é feminino, menos Juca, Luca e Joca; a lista de nomes também; o resto é masculino", () => {
    expect(["Nina", "Alice", "Iris", "Inês", "Beatriz", "Ruth", "Lis", "Carmen", "Sara", "Malu", "Noemi", "Nair", "Pilar", "Fabi", "Irene", "Simone", "Zoe"].map(generoDoNome)).toEqual(["f", "f", "f", "f", "f", "f", "f", "f", "f", "f", "f", "f", "f", "f", "f", "f", "f"]);
    expect(["Caio", "Juca", "Luca", "Joca", "Ricardo", "Bruno", "Zeca"].map(generoDoNome)).toEqual(["m", "m", "m", "m", "m", "m", "m"]);
  });

  it("Aline, Clarice e Ondine são femininos, mesmo sem terminar em \"a\"", () => {
    expect(["Aline", "Clarice", "Ondine"].map(generoDoNome)).toEqual(["f", "f", "f"]);
  });
});
