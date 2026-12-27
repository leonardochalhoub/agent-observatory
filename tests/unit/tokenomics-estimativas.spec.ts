// Folha tokenomics-conta, R-3, R-4 e R-20: leitura tolerante do registro privado de estimativas, pessoa a partir das duas
// estimativas (como junta.py), `terceira` e média pelos pontos. Dados inventados (Loja Aurora). Nenhum título real,
// nenhum caminho pessoal: o caminho vem de variável de ambiente.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, describe, expect, test } from "vitest";
import { caminhoDasEstimativas, lerEstimativas, pelosPontos, pessoaDe } from "../../src/server/tokenomics";
import { tmp } from "./helpers";

const TERCEIRA = { prs: 3, prsLidos: 4, entregas: 10, min: 2, max: 5, porTamanho: [1, 2] };
const linhas = [
  // tarefa inventada, de produto: duas estimativas às cegas, cada uma [baixo, provável, alto]
  JSON.stringify({ n: 101, a: [2, 4, 8], b: [3, 5, 9], porque: "Tela de pedidos da Loja Aurora." }),
  // linha quebrada (JSON cortado): é pulada e contada, sem erro
  '{"n":102,"a":[1,',
  // tarefa de manutenção: a classe vem marcada no registro
  JSON.stringify({ n: 103, a: [1, 1.5, 2], b: [1, 2, 3], porque: "Correção curta.", classe: "manutencao" }),
  // linha da terceira estimativa: sem número de tarefa
  JSON.stringify({ terceira: { ...TERCEIRA, campoInterno: "MARCADOR-PUBLICO-FICTICIO" } }),
];

describe("tokenomics-estimativas: leitura (R-3, R-20)", () => {
  let dir: string;
  let arquivo: string;
  beforeEach(() => {
    dir = tmp();
    mkdirSync(join(dir, "tokenomics"), { recursive: true });
    arquivo = join(dir, "tokenomics", "estimativas.jsonl");
  });

  test("TK-E1 arquivo ausente: sem estimativa e terceira null, sem erro", () => {
    const r = lerEstimativas(join(dir, "nao-existe", "estimativas.jsonl"));
    expect(r.ausente).toBe(true);
    expect(r.porNumero.size).toBe(0);
    expect(r.quebradas).toBe(0);
    expect(r.terceira).toBeNull();
  });

  test("TK-E2 linha quebrada é pulada e contada; a classe manutencao é lida; terceira é lida", () => {
    writeFileSync(arquivo, linhas.join("\n") + "\n");
    const r = lerEstimativas(arquivo);
    expect(r.ausente).toBe(false);
    expect(r.quebradas).toBe(1);
    expect([...r.porNumero.keys()].sort((x, y) => x - y)).toEqual([101, 103]);
    expect(r.porNumero.get(101)).toMatchObject({ a: [2, 4, 8], b: [3, 5, 9] });
    expect(r.porNumero.get(103)?.classe).toBe("manutencao");
    expect(r.porNumero.get(101)?.classe).toBeUndefined();
    expect(r.terceira).toEqual(TERCEIRA);
  });

  test("TK-E3 o caminho sai de FABRICA_DESEMPENHO_DIR, com a pasta tokenomics", () => {
    const antes = process.env.FABRICA_DESEMPENHO_DIR;
    process.env.FABRICA_DESEMPENHO_DIR = dir;
    try {
      expect(caminhoDasEstimativas()).toBe(join(dir, "tokenomics", "estimativas.jsonl"));
    } finally {
      if (antes === undefined) delete process.env.FABRICA_DESEMPENHO_DIR;
      else process.env.FABRICA_DESEMPENHO_DIR = antes;
    }
  });

  test("TK-E6 pessoa: mínimo dos baixos, média dos prováveis (1 casa), máximo dos altos, como junta.py", () => {
    // a=[2,4,8], b=[3,5,9]: baixo = min(2,3) = 2; provável = round((4+5)/2, 1) = 4.5; alto = max(8,9) = 9
    expect(pessoaDe([2, 4, 8], [3, 5, 9], "Tela de pedidos da Loja Aurora.")).toEqual({
      baixo: 2,
      provavel: 4.5,
      alto: 9,
      a: [2, 4, 8],
      b: [3, 5, 9],
      porque: "Tela de pedidos da Loja Aurora.",
    });
  });
});

describe("tokenomics-estimativas: pelos pontos (R-4)", () => {
  const tarefas = [
    { pontos: 5, pessoa: { baixo: 2, provavel: 4, alto: 8 } },
    { pontos: 5, pessoa: { baixo: 4, provavel: 6, alto: 10 } },
    // 5 pontos sem estimativa: não entra na média
    { pontos: 5, pessoa: null },
    { pontos: 8, pessoa: { baixo: 20, provavel: 30, alto: 40 } },
  ];

  test("TK-E4 média das já estimadas com os mesmos pontos, por cenário, com n", () => {
    // 5 pontos: baixo (2+4)/2 = 3; provável (4+6)/2 = 5; alto (8+10)/2 = 9; n = 2 (a sem estimativa não conta).
    expect(pelosPontos(5, tarefas)).toEqual({ baixo: 3, provavel: 5, alto: 9, n: 2 });
  });

  test("TK-E5 sem par com os mesmos pontos, ou sem pontos: null, nunca zero", () => {
    expect(pelosPontos(13, tarefas)).toBeNull();
    expect(pelosPontos(null, tarefas)).toBeNull();
  });
});
