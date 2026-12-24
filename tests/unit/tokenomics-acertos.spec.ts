// F76 tokenomics-acertos: as horas de pessoa pelos pontos (R-4). Dados inventados ("Loja Aurora").
import { describe, expect, test } from "vitest";
import { comPelosPontos } from "../../src/server/tokenomics";

type Entrada = Parameters<typeof comPelosPontos>[0][number];
const tarefa = (x: Partial<Entrada> = {}): Entrada => ({ situacao: "concluida", produto: true, pontos: 5, pessoa: null, ...x });
const estimada = (baixo: number, provavel: number, alto: number) => tarefa({ pessoa: { baixo, provavel, alto } });
// média: baixo (2+6+13)/3 = 7; provável (4+8+21)/3 = 11; alto (9+12+30)/3 = 17
const tres = () => [estimada(2, 4, 9), estimada(6, 8, 12), estimada(13, 21, 30)];

describe("comPelosPontos", () => {
  test("TKA-1: sem estimativa recebe a média das estimadas com os mesmos pontos, e a média não alimenta outra média", () => {
    const saida = comPelosPontos([...tres(), tarefa(), tarefa()]);
    const media = { baixo: 7, provavel: 11, alto: 17, porque: null, pelosPontos: 3 };
    // toStrictEqual: sem `a` nem `b`
    expect(saida[3]!.pessoa).toStrictEqual(media);
    expect(saida[4]!.pessoa).toStrictEqual(media);
    expect(saida.slice(0, 3)).toStrictEqual(tres());
  });

  test("TKA-2: sem pontos, sem par, em andamento e manutenção continuam sem estimativa", () => {
    const sem = [tarefa({ pontos: null }), tarefa({ pontos: 8 }), tarefa({ situacao: "andamento" }), tarefa({ produto: false })];
    expect(comPelosPontos([...tres(), ...sem]).slice(3).map((t) => t.pessoa)).toEqual([null, null, null, null]);
  });
});
