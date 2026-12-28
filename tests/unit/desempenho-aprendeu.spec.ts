// F73 aprendeu-dados: as contas da aba Desempenho em função pura, com números feitos à mão; a cena da rota (lições, causas, ciclo e pedido à entrega) com relógios inventados; e os textos novos nos três idiomas. Tudo inventado (Loja Aurora).
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, test, vi } from "vitest";
import { cicloDe, erroPassada, fisherMenos, leituraDe, medianaMin, passaram, piorLeitura, type Lado } from "../../src/server/aprendeu";
import { desempenho, montaDesempenho, type Fato } from "../../src/server/desempenho";
import type { Relogio } from "../../src/server/relogio";
import { openDb } from "../../src/server/db";
import { REPO, tmp } from "./helpers";

afterEach(() => void vi.unstubAllEnvs());

const MIN = 60_000;
/** Início da cena: 23/12 às 19h de São Paulo, depois do corte da causa vaga. Minutos negativos são antes dele. */
const B = Date.UTC(2026, 11, 23, 22);
const at = (min: number) => B + min * MIN;
const iso = (min: number) => new Date(at(min)).toISOString();
const fato = (nome: string, tarefa: number, mais: Record<string, unknown> = {}, min = -600): Fato => ({ fato: nome, projeto: "aurora", tarefa, hora: iso(min), ...mais });
const lado = (com: number, de: number): Lado => ({ com, de, minutos: null });

describe("fisherMenos (B-4: Fisher unilateral, menos casos depois, quatro casas)", () => {
  test("os cinco casos feitos à mão; a ordem é depois (com, de), antes (com, de)", () => {
    expect(fisherMenos(1, 20, 8, 20)).toBe(0.0098);
    expect(fisherMenos(2, 40, 10, 40)).toBe(0.0126);
    expect(fisherMenos(0, 15, 5, 20)).toBe(0.0478);
    expect(fisherMenos(0, 15, 3, 15)).toBe(0.1121);
    expect(fisherMenos(9, 35, 13, 147)).toBe(0.9976);
  });
});

describe("leituraDe (B-4: ajudou só com base; a ordem voltou, cedo, nao-voltou, ajudou)", () => {
  test("ajudou: 15 ou mais de cada lado, 3 ou mais antes e Fisher abaixo de 0,10", () => {
    expect(leituraDe(lado(8, 20), lado(1, 20))).toBe("ajudou");
  });

  test("voltou: o erro apareceu depois, mesmo com menos de 3 casos antes", () => {
    expect(leituraDe(lado(2, 20), lado(1, 20))).toBe("voltou");
  });

  test("voltou vem antes de cedo: uma tarefa com erro depois, mesmo com menos de 15 depois", () => {
    expect(leituraDe(lado(0, 20), lado(1, 10))).toBe("voltou");
  });

  test("cedo: menos de 15 tarefas depois e nenhuma com o erro", () => {
    expect(leituraDe(lado(5, 20), lado(0, 14))).toBe("cedo");
  });

  test("nao-voltou: 15 de cada lado, nenhum erro depois, e o acaso explica (Fisher 0,1121)", () => {
    expect(leituraDe(lado(3, 15), lado(0, 15))).toBe("nao-voltou");
  });

  test("ajudou exige 15 tarefas antes também: com 14 antes e nenhum erro depois, é nao-voltou", () => {
    expect(leituraDe(lado(5, 14), lado(0, 20))).toBe("nao-voltou");
  });
});

describe("piorLeitura (D4: a causa mostra a pior leitura entre as lições)", () => {
  test("a primeira na ordem voltou, cedo, nao-voltou, ajudou; sem lição é null", () => {
    expect(piorLeitura(["ajudou", "nao-voltou"])).toBe("nao-voltou");
    expect(piorLeitura(["ajudou", "cedo", "voltou"])).toBe("voltou");
    expect(piorLeitura(["cedo", "nao-voltou"])).toBe("cedo");
    expect(piorLeitura(["ajudou"])).toBe("ajudou");
    expect(piorLeitura([])).toBeNull();
  });
});

describe("passaram (B-1 e A-5: conta passou e muito-acima, não comparadas menos dentro)", () => {
  test("passou e muito-acima entram; dentro, abaixo e não comparada ficam de fora", () => {
    expect(passaram(["passou", "dentro", null, "muito-acima", "abaixo", "passou"])).toBe(3);
  });

  test("três comparadas abaixo do previsto não são 'passaram' (comparadas menos dentro daria 3)", () => {
    expect(passaram(["abaixo", "abaixo", "dentro"])).toBe(0);
  });
});

describe("erroPassada (B-1: a semana anterior só vale com 5 ou mais comparadas)", () => {
  test("com 4 comparadas é null; com 5, mostra quantas passaram de quantas", () => {
    expect(erroPassada(["passou", "dentro", "abaixo", "dentro"])).toBeNull();
    expect(erroPassada(["passou", null, "dentro", "muito-acima", "abaixo", "passou"])).toEqual({ passaram: 3, de: 5 });
  });
});

describe("medianaMin (B-6: pedido à entrega, em minutos)", () => {
  test("ímpar pega o do meio; par, a média dos dois do meio; sem nenhuma é null", () => {
    expect(medianaMin([30, 10, 20])).toBe(20);
    expect(medianaMin([10, 20, 30, 40])).toBe(25);
    expect(medianaMin([120])).toBe(120);
    expect(medianaMin([])).toBeNull();
  });
});

/** Banco de mentira: cada item do Orca tem despachos em 0→2 e 100→102 (como em desempenho-acertos); `orca` sobrescreve campos do item. */
function mundo(itens: { numero: number; fatos?: Fato[]; orca?: Record<string, unknown> }[], agora = at(500)) {
  const dir = tmp();
  const db = openDb(join(dir, "obs.db"));
  const despachos = (n: number) => [0, 100].map((de) => ({ ref: `ctx_${n}a${de}`, latest: null, title: "", state: "completed", startedAt: iso(de), settledAt: iso(de + 2), pr: null }));
  const orca = itens.map(({ numero, orca: mais }) => ({
    uid: `u${numero}`, number: numero, title: `Loja Aurora ${numero}`, description: null, status: "done", bot: "bot-a", createdAt: iso(0), updatedAt: iso(102),
    dispatches: despachos(numero), ...mais,
  }));
  db.raw.prepare("INSERT INTO meta VALUES ('orca', ?)").run(JSON.stringify({ chats: {}, worktrees: [], items: orca }));
  writeFileSync(join(dir, "desempenho.jsonl"), itens.flatMap((i) => i.fatos ?? []).map((f) => JSON.stringify(f)).join("\n"));
  writeFileSync(join(dir, "factories.yaml"), "[]\n");
  vi.stubEnv("OBS_FACTORIES", join(dir, "factories.yaml"));
  vi.stubEnv("FABRICA_DESEMPENHO_DIR", dir);
  return desempenho(db, { periodo: "mes", factory: null }, new Date(agora));
}

describe("rota: as lições têm uma linha por lição (B-2 e legado)", () => {
  const licao = (tarefa: number, min: number, frase = "Confira a pasta antes de rodar") => fato("licao", tarefa, { causa: "vaga", licao: frase, onde: "factory" }, min);

  test("a mesma causa com a mesma frase, gravada por duas tarefas, é uma linha com a data e a tarefa da primeira", () => {
    const r = mundo([{ numero: 1, fatos: [licao(1, 500), licao(2, 600)] }]);
    expect(r.licoes.map((l) => [l.tarefa, l.desde])).toEqual([[1, iso(500)]]);
  });

  test("a mesma causa com frase diferente é outra linha; empatadas em tudo, a de data mais antiga vem primeiro", () => {
    const r = mundo([{ numero: 1, fatos: [licao(1, 500), licao(2, 600, "Outra frase")] }]);
    expect(r.licoes.map((l) => l.licao)).toEqual(["Confira a pasta antes de rodar", "Outra frase"]);
  });
});

/**
 * Cena da rota com relógios inventados (a mesma conta que `desempenho()` faz depois de ler o banco).
 * [tarefa, começa em (min), trabalho (min), previsto (min), causa vaga anotada (min, se houver)]
 * Lição vaga (origem 5, desde 600): antes de 600 são 1, 2, 3, 4 (a 10 e a 11 são de antes do corte, fora do "antes" da vaga);
 * depois de 600 são 6, 7, 8, 9. Lição parada (origem 9, desde 950, trava): só 9 vem depois.
 */
const CENA: [number, number, number, number, number?][] = [
  [1, 100, 100, 30, 20], [2, 200, 60, 30, 26], [3, 300, 20, 30], [4, 400, 20, 30],
  [5, 550, 120, 30, 90], [6, 700, 50, 30, 6], [7, 800, 90, 30, 10], [8, 900, 20, 30],
  [9, 1000, 60, 30, 16], [10, -120, 100, 30, 40], [11, -60, 10, 60],
];
const relogioDe = (de: number, min: number): Relogio => ({
  inicio: at(de), fim: at(de + min), aberta: false, faixas: [{ parte: "escrevendo", de: at(de), ate: at(de + min) }],
  esperaRegistrada: true, vaga: [], juizes: [], repetidas: [],
});

function cena() {
  const fatos: Fato[] = [
    ...CENA.map(([n, , , previsto]) => fato("estimativa", n, { quando: "depois", pontos: 3, previsto_min: previsto, teto_min: previsto * 2, parecidas: [], razao: "Loja pequena" })),
    ...CENA.flatMap(([n, , , , vaga]) => (vaga === undefined ? [] : [fato("causa", n, { causa: "vaga", minutos: vaga })])),
    fato("licao", 5, { causa: "vaga", licao: "Confira a pasta antes de rodar", onde: "factory" }, 600),
    fato("licao", 9, { causa: "parada", licao: "Chame o próximo na hora", onde: "factory", forma: "trava" }, 950),
  ];
  const relogios = new Map(CENA.map(([n, de, min]) => [n, relogioDe(de, min)]));
  const tarefas = CENA.map(([n]) => ({ numero: n, titulo: `Loja Aurora ${n}`, factory: null }));
  return montaDesempenho({ tarefas, relogios, etapas: new Map(), fatos: { fatos, semArquivo: false, ilegiveis: 0 }, agora: at(1100) });
}

describe("cena da rota: lições, causas e antes e depois (B-2, B-3, B-5)", () => {
  test("a lição vaga: antes 2 de 4 com 11,5 min; depois 3 de 4 com 8,0 min; a origem 5 fica fora dos dois lados", () => {
    const vaga = cena().licoes.find((l) => l.causa === "vaga")!;
    expect(vaga).toMatchObject({
      leitura: "voltou", forma: "texto",
      antes: { com: 2, de: 4, minutos: 11.5 },
      depois: { com: 3, de: 4, minutos: 8 },
    });
  });

  test("voltouEm lista as tarefas com 5 min ou mais da causa, da que mais custou à que menos", () => {
    const vaga = cena().licoes.find((l) => l.causa === "vaga")!;
    expect(vaga.voltouEm).toEqual([
      { tarefa: 9, titulo: "Loja Aurora 9", minutos: 16, fim: iso(1060) },
      { tarefa: 7, titulo: "Loja Aurora 7", minutos: 10, fim: iso(890) },
      { tarefa: 6, titulo: "Loja Aurora 6", minutos: 6, fim: iso(750) },
    ]);
  });

  test("a lição parada, com forma trava e só a origem depois: cedo, e depois sem tarefa é de 0 com minutos null", () => {
    const parada = cena().licoes.find((l) => l.causa === "parada")!;
    expect(parada).toMatchObject({ leitura: "cedo", forma: "trava", depois: { com: 0, de: 0, minutos: null } });
  });

  test("a causa vaga mostra a sua lição: voltou em 3 de 4, antes 50% e depois 75%, e não entra o antes das tarefas de antes do corte", () => {
    const vaga = cena().causas.find((c) => c.causa === "vaga")!;
    expect(vaga.licao).toEqual({ leitura: "voltou", com: 3, de: 4, desde: iso(600), antesPct: 50, depoisPct: 75 });
  });
});

describe("ciclo (B-1 e B-2: Erro, Lição, Trava e Ganho sobre a cena)", () => {
  test("erro: 7 passaram de 11 comparadas, 370 min acima; passada null sem a semana anterior", () => {
    const r = cena();
    const c = cicloDe({ tarefas: r.tarefas, licoes: r.licoes, passada: null, agora: at(1100) });
    expect(c.erro).toEqual({ passaram: 7, de: 11, minutos: 370, passada: null });
  });

  test("lições: 2 escritas, 2 nesta semana, 3 tarefas que passaram sem lição; trava 1, só texto 1; ganho voltou 1, cedo 1", () => {
    const r = cena();
    const c = cicloDe({ tarefas: r.tarefas, licoes: r.licoes, passada: null, agora: at(1100) });
    expect(c.licoes).toEqual({ escritas: 2, naSemana: 2, faltam: 3 });
    expect(c.travas).toEqual({ n: 1, soTexto: 1 });
    expect(c.ganho).toEqual({ ajudaram: 0, voltaram: 1, cedo: 1 });
  });
});

describe("rota: pedido à entrega, semana de segunda 0h de São Paulo (B-6)", () => {
  test("atual 300 (120, 300 e 720 desta semana); passada 1440 (60, 1440 e a de domingo 23h59); fora: sem conclusão e sem criação", () => {
    const pedido = (numero: number, criada: string | null, feita: string | null, status = "done") => ({
      numero,
      orca: { createdAt: criada, status, historico: feita === null ? [] : [{ em: feita, para: "done" }] },
    });
    const r = mundo([
      pedido(1, "2026-12-21T13:00:00Z", "2026-12-21T15:00:00Z"),
      pedido(2, "2026-12-21T13:00:00Z", "2026-12-22T01:00:00Z"),
      pedido(3, "2026-12-20T22:00:00Z", "2026-12-21T03:00:00Z"),
      pedido(4, "2026-12-15T13:00:00Z", "2026-12-15T14:00:00Z"),
      pedido(5, "2026-12-16T13:00:00Z", "2026-12-17T13:00:00Z"),
      pedido(6, "2026-12-14T12:00:00Z", "2026-12-21T02:59:00Z"),
      pedido(7, "2026-12-21T13:00:00Z", null, "in_progress"),
      pedido(8, null, "2026-12-22T05:00:00Z"),
    ], Date.UTC(2026, 11, 24, 12));
    expect(r.pedidoEntrega).toEqual({ atual: 300, passada: 1440 });
  });
});

describe("textos novos da aba Desempenho (E: 103 textos com espanhol e inglês)", () => {
  test("cada texto da fixture está em src/i18n/desempenho.json com os mesmos dois idiomas", () => {
    const fixture = JSON.parse(readFileSync(join(REPO, "tests/fixtures/aprendeu-textos.json"), "utf8")) as Record<string, string[]>;
    const tabela = JSON.parse(readFileSync(join(REPO, "src/i18n/desempenho.json"), "utf8")) as Record<string, string[]>;
    expect(Object.keys(fixture)).toHaveLength(103);
    expect(Object.keys(fixture).filter((k) => JSON.stringify(tabela[k]) !== JSON.stringify(fixture[k]))).toEqual([]);
  });
});

describe("ordem das lições: pior leitura, depois mais com, depois mais de, desde mais antigo (B-10, anexo B)", () => {
  // A (desde 600, origem 1) e B (desde 700, origem 2). Com as origens fora dos dois lados:
  // E (3, às 650, vaga 40 min) só cai na janela de A; P (1, às 750, vaga 50 min) só cai na de B; Q (2, às 900) só na de A.
  // Resultado: A tem 1 de 2 depois, B tem 1 de 1. A tem menos minutos somados (40 contra 50), e B ainda assim não pode vir antes.
  function ordemDaCena() {
    const fatos: Fato[] = [
      ...[[1, 750, 60, 30], [2, 900, 30, 30], [3, 650, 50, 30]].map(([n, , , previsto]) => fato("estimativa", n!, { quando: "depois", pontos: 3, previsto_min: previsto, teto_min: previsto! * 2, parecidas: [], razao: "Loja pequena" })),
      fato("causa", 1, { causa: "vaga", minutos: 50 }),
      fato("causa", 3, { causa: "vaga", minutos: 40 }),
      fato("licao", 1, { causa: "vaga", licao: "Lição A", onde: "factory" }, 600),
      fato("licao", 2, { causa: "vaga", licao: "Lição B", onde: "factory" }, 700),
    ];
    const relogios = new Map<number, Relogio>([[1, relogioDe(750, 60)], [2, relogioDe(900, 30)], [3, relogioDe(650, 50)]]);
    const tarefas = [1, 2, 3].map((numero) => ({ numero, titulo: `Loja Aurora ${numero}`, factory: null }));
    return montaDesempenho({ tarefas, relogios, etapas: new Map(), fatos: { fatos, semArquivo: false, ilegiveis: 0 }, agora: at(1100) });
  }

  test("a de maior depois.de vem primeiro quando o com empata, ainda que a outra tenha mais minutos somados", () => {
    const r = ordemDaCena();
    expect(r.licoes.map((l) => [l.licao, l.leitura, l.depois.com, l.depois.de])).toEqual([
      ["Lição A", "voltou", 1, 2],
      ["Lição B", "voltou", 1, 1],
    ]);
  });
});
