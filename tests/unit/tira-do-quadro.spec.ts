// F61 tira-do-quadro (folha C): regras puras da Revisão. Sem DOM. Cada número tem a conta ao lado.
import { describe, expect, it } from "vitest";
import { corpoDoTirar, estaNoQuadro, mostraVazia, textoDoPe, TAG } from "../../src/components/revisao";

describe("tag e pé da coluna (R-17, R-19)", () => {
  it("a tag é 'revisao' (a rota e o filtro de Tarefas usam o mesmo nome)", () => {
    expect(TAG).toBe("revisao");
  });

  it("sem nenhuma em Revisão, o pé não aparece", () => {
    expect(textoDoPe(0)).toBeNull();
  });

  it("com uma ou mais em Revisão, o pé mostra a contagem inteira (1 e 12)", () => {
    expect(textoDoPe(1)).toEqual({ chave: "Revisão · {n} em Revisão", n: 1 });
    // conta: 12 é dois algarismos; o número inteiro vai ao texto, sem cortar
    expect(textoDoPe(12)).toEqual({ chave: "Revisão · {n} em Revisão", n: 12 });
  });

  it("coluna sem cartão à vista só diz 'não há tarefa' quando não há nenhuma em Revisão", () => {
    expect(mostraVazia(0, 0)).toBe(true);
    // R-17: há uma em Revisão, então o texto de vazia some
    expect(mostraVazia(0, 1)).toBe(false);
    // coluna com cartão à vista nunca mostra o texto de vazia
    expect(mostraVazia(2, 0)).toBe(false);
  });
});

describe("corpo dos pedidos (R-13, R-15, R-16)", () => {
  it("tirar grava posta true com o número da tarefa", () => {
    expect(corpoDoTirar(503, true)).toEqual({ tarefa: 503, posta: true });
  });

  it("voltar para o quadro grava posta false", () => {
    expect(corpoDoTirar(503, false)).toEqual({ tarefa: 503, posta: false });
  });

  it("número que não é inteiro positivo não gera pedido", () => {
    // conta: 0 não é tarefa (inteiros de 1 a 2.000, como a rota), 1.5 não é inteiro, -1 é negativo
    expect(corpoDoTirar(0, true)).toBeNull();
    expect(corpoDoTirar(1.5, true)).toBeNull();
    expect(corpoDoTirar(-1, true)).toBeNull();
  });
});

describe("estar no quadro (R-16, R-18)", () => {
  it("sem hora de saída, a tarefa está no quadro", () => {
    expect(estaNoQuadro(null)).toBe(true);
  });

  it("com hora de saída, a tarefa está fora do quadro", () => {
    // conta: a hora é a do campo revisao da resposta de tarefas (ISO de 24 caracteres)
    expect(estaNoQuadro("2026-12-23T23:10:00.000Z")).toBe(false);
  });
});
