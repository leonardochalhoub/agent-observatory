// traces-na-hora: a lista de Traces sai de uma tabela pronta. A tabela é a parte cara; filtrar, somar, ordenar e cortar é na hora.
// Dados inventados (tests/unit/traces-na-hora-banco.ts). O esperado foi gravado com o `listTraces` anterior à mudança.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { GET } from "../../src/app/api/traces/route";
import { criaProntas, type Corpo } from "../../src/server/prontas";
import { sessoesDe } from "../../src/server/recorte";
import * as modulo from "../../src/server/traces";
import { config, tmp } from "./helpers";
import { AGORA, chamada, COMBINACOES, execucao, RECORTES, semeia } from "./traces-na-hora-banco";

const traces: any = modulo;
const gravado = JSON.parse(readFileSync(new URL("../fixtures/traces-na-hora.json", import.meta.url), "utf8"));
const INTERNO = "http://painel/interno/traces";
const loja = globalThis as any;
/** O corpo como a tela o recebe: a tabela e a página passam por JSON. */
// `tarefaNumero` (sigla nas listas) é campo novo de cada linha, fora do gabarito gravado
const json = <T>(v: T): T => JSON.parse(JSON.stringify(v), (k, x) => (k === "tarefaNumero" ? undefined : x));
const tabela = (db: any) => {
  expect(typeof traces.tabelaDeTraces, "tabelaDeTraces exportada").toBe("function");
  expect(typeof traces.paginaDeTraces, "paginaDeTraces exportada").toBe("function");
  return json(traces.tabelaDeTraces(db));
};

let db: ReturnType<typeof semeia>["db"];
let rodada = 0;
/** Relógio das respostas prontas: cada caso começa numa hora própria, para a tabela de um não valer no outro. */
let relogio = 0;

beforeEach(() => {
  const cena = semeia(tmp());
  db = cena.db;
  vi.stubEnv("OBS_FACTORIES", cena.declaracao);
  vi.stubEnv("OBS_NOW", AGORA.toISOString());
  // AGORA mais 1 h (3.600.000 ms) por caso
  relogio = AGORA.getTime() + ++rodada * 3_600_000;
});
afterEach(() => {
  delete loja.observatory;
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

/** O site com a fila da hora, como em runtime.ts, mas com a linha à parte de mentira: ela só faz a tabela. */
function site(conta?: () => Promise<Corpo>) {
  const chamadas: string[] = [];
  const corpos: string[] = [];
  const porta = { espera: Promise.resolve() as Promise<void> };
  const calcula = async (url: string): Promise<Corpo> => {
    chamadas.push(url);
    if (conta) return conta();
    await porta.espera;
    const corpo = JSON.stringify(traces.tabelaDeTraces(db));
    corpos.push(corpo);
    return { status: 200, corpo };
  };
  const naHora = criaProntas(calcula, () => {}, () => relogio, true);
  loja.observatory = { db, config: {}, listeners: new Set(), naHora };
  const pede = async (query: string) => {
    const r = await GET(new Request(`http://painel/api/traces?${query}`));
    return { status: r.status, hora: r.headers.get("x-dados-de"), corpo: (await r.json()) as any };
  };
  return { chamadas, corpos, porta, naHora, pede };
}

// `porFactory` é o número por factory (factory-nas-contas), que o gabarito gravado não tem: o resto do corpo não muda
const semPorFactory = ({ porFactory: _, ...resto }: Record<string, unknown>) => resto;

describe("TNH-1 as mesmas linhas, somas e opções de antes", () => {
  test("TNH-1a `listTraces` continua respondendo o gravado, nas doze combinações e nos três recortes", () => {
    for (const c of COMBINACOES) expect(json(modulo.listTraces(db, c.filtro as any, AGORA)), c.nome).toEqual(gravado[c.nome]);
    for (const r of RECORTES) expect(json(modulo.listTraces(db, { dentro: sessoesDe(db, r.alvo) }, AGORA)), r.nome).toEqual(gravado[r.nome]);
  });

  test("TNH-1b a página da tabela, sem banco, é igual nas doze combinações", () => {
    const t = tabela(db);
    const antes = json(t);
    for (const c of COMBINACOES) expect(json(traces.paginaDeTraces(t, c.filtro, AGORA)), c.nome).toEqual(gravado[c.nome]);
    expect(t, "a página não muda a tabela (nem a ordem das linhas)").toEqual(antes);
  });

  test("TNH-1c os três recortes saem da tabela; tarefa sem sessão e factory desconhecida dão lista vazia", () => {
    const t = tabela(db);
    const [porRun, porTarefa, porFactory] = RECORTES.map((r) => r.nome);
    const filtros: [string, object][] = [
      [porRun!, { dentro: sessoesDe(db, RECORTES[0]!.alvo) }],
      [porTarefa!, { tarefaNumero: 41 }],
      [porFactory!, { factory: "sol" }],
    ];
    for (const [nome, f] of filtros) expect(json(traces.paginaDeTraces(t, f, AGORA)), nome).toEqual(gravado[nome]);
    for (const f of [{ tarefaNumero: 43 }, { tarefaNumero: 999 }, { factory: "nenhuma" }]) {
      const p = traces.paginaDeTraces(t, f, AGORA);
      expect([p.count, p.rows, p.total], JSON.stringify(f)).toEqual([0, [], 13]);
    }
  });

  test("TNH-1d a rota responde o gravado nos quinze pedidos, com uma conta só", async () => {
    const s = site();
    for (const c of [...COMBINACOES, ...RECORTES]) expect(json(semPorFactory((await s.pede(c.url)).corpo)), c.nome).toEqual(gravado[c.nome]);
    expect(s.chamadas).toEqual([INTERNO]);
  });
});

describe("TNH-2 com a tabela pronta, filtro novo não refaz a conta", () => {
  test("TNH-2a seis pedidos diferentes: nenhuma conta a mais, o JSON lido uma vez e a hora da tabela", async () => {
    const ler = vi.spyOn(JSON, "parse");
    const s = site();
    await s.pede("");
    expect(s.chamadas, "a primeira busca faz a tabela").toEqual([INTERNO]);
    const hora = new Date(relogio).toISOString();
    // 9 s depois, dentro dos 10 s de validade (VALE_MS)
    relogio += 9_000;
    for (const nome of ["03 página seguinte", "04 tokens crescente", "07 dois papéis", "11 tarefa pelo título e modelo", "14 recorte por tarefa", "15 recorte por factory"]) {
      const { url } = [...COMBINACOES, ...RECORTES].find((c) => c.nome === nome)!;
      const r = await s.pede(url);
      expect([r.status, r.hora], nome).toEqual([200, hora]);
    }
    expect(s.chamadas).toHaveLength(1);
    expect(ler.mock.calls.filter(([texto]) => texto === s.corpos[0]), "leituras do JSON da tabela").toHaveLength(1);
  });

  test("TNH-2b o período é o da hora do pedido, não o da tabela", async () => {
    const s = site();
    expect((await s.pede("periodo=dia")).corpo.count).toBe(6);
    // no dia seguinte (17/12, 12:00 em São Paulo) nada começou "hoje"; a semana (14 a 20/12) segue com 9
    vi.stubEnv("OBS_NOW", "2026-12-17T15:00:00.000Z");
    expect((await s.pede("periodo=dia")).corpo.count).toBe(0);
    expect((await s.pede("periodo=semana")).corpo.count).toBe(9);
    expect(s.chamadas).toHaveLength(1);
  });

  test("TNH-2c valor fora da lista continua 400, sem conta", async () => {
    const s = site();
    for (const q of ["periodo=x", "sort=x", "dir=x", "limit=0", "limit=201", "offset=x", "run=x", "factory=Nao%20Vale"]) expect((await s.pede(q)).status, q).toBe(400);
    expect(s.chamadas).toEqual([]);
  });

  test("TNH-2d ao ligar, a tabela entra no aquecimento logo depois do Dashboard, na fila da hora", async () => {
    const dir = tmp();
    vi.stubEnv("OBS_CONFIG", config(dir));
    vi.stubEnv("OBS_DB", join(dir, "obs.db"));
    // sem declaração de factories: o aquecimento das camadas é só o nível tudo dos três períodos (T-20261222-camadas-seis-rapido)
    vi.stubEnv("OBS_FACTORIES", join(dir, "sem-factories.yaml"));
    const aquecidas: { url: string; fila: unknown }[] = [];
    vi.resetModules();
    vi.doMock("node:worker_threads", () => ({ Worker: class { on() {} unref() {} postMessage() {} } }));
    vi.doMock("../../src/server/prontas", async (original) => ({ ...(await original<object>()), aquece: (itens: typeof aquecidas) => aquecidas.push(...itens) }));
    try {
      const { runtime } = await import("../../src/server/runtime");
      const r = runtime();
      // a ordem de hoje, inteira: as da Tokenomics, as factories e a Faixa vêm antes do Dashboard, de propósito
      expect(aquecidas.map((a) => a.url)).toEqual([
        "http://painel/api/tokenomics?periodo=semana&recorte=1",
        "http://painel/api/factories?periodo=semana",
        "http://painel/api/tokenomics?periodo=dia&recorte=1",
        "http://painel/api/factories?periodo=dia",
        "http://painel/api/tokenomics?periodo=mes&recorte=1",
        "http://painel/api/factories?periodo=mes",
        "http://painel/api/faixa",
        "http://painel/api/dashboard?periodo=semana",
        INTERNO,
        "http://painel/api/quadro?periodo=semana",
        "http://painel/api/finops?period=mes",
        "http://painel/api/runs?limit=50",
        "http://painel/api/desempenho?periodo=mes",
        "http://painel/api/agile",
        "http://painel/api/agile/trabalho",
        "http://painel/api/tokenomics",
        "http://painel/api/agile?tarefa=0",
        "http://painel/api/tokenomics/camadas?periodo=dia&camada=tudo",
        "http://painel/api/tokenomics/camadas?periodo=semana&camada=tudo",
        "http://painel/api/tokenomics/camadas?periodo=mes&camada=tudo",
      ]);
      // 20 abas; a tabela de Traces (a nona) e as três camadas (as três últimas) estão na fila da hora, a mesma que a rota usa
      expect(aquecidas).toHaveLength(20);
      expect(aquecidas[8]!.fila, "a mesma fila que a rota usa").toBe(r.naHora);
      expect(aquecidas.slice(17).every((a) => a.fila === r.naHora), "fila da hora").toBe(true);
    } finally {
      vi.doUnmock("node:worker_threads");
      vi.doUnmock("../../src/server/prontas");
      vi.resetModules();
    }
  });
});

describe("TNH-3 trace novo", () => {
  test("TNH-3 o primeiro pedido traz a tabela anterior com a hora dela; depois da conta, o seguinte traz o trace novo", async () => {
    const s = site();
    const antiga = new Date(relogio).toISOString();
    expect((await s.pede("")).corpo.total).toBe(13);

    execucao(db, 15, "loja-aurora", "2026-12-16T13:00:00.000Z", { name: "Worker novo" });
    chamada(db, 15, "m15", "2026-12-16T13:01:00.000Z", "claude-haiku-5-5", 10);
    s.naHora.mudou();
    relogio += 30_000;
    const nova = new Date(relogio).toISOString();
    let solta!: () => void;
    s.porta.espera = new Promise<void>((ok) => (solta = ok));

    // dois filtros ao mesmo tempo, com a conta presa: os dois saem da mesma tabela, a anterior
    const [a, b] = await Promise.all([s.pede(""), s.pede("sort=tokens")]);
    expect([a.hora, a.corpo.total, b.hora, b.corpo.total]).toEqual([antiga, 13, antiga, 13]);
    expect(s.chamadas, "uma conta nova, para os dois").toHaveLength(2);

    solta();
    await new Promise((ok) => setTimeout(ok, 0));
    const c = await s.pede("");
    expect([c.hora, c.corpo.total, c.corpo.rows[0].id]).toEqual([nova, 14, 15]);
    expect(s.chamadas).toHaveLength(2);
  });
});

describe("TNH-4 a conta da tabela falha", () => {
  const quedas: [string, () => Promise<Corpo>][] = [
    ["a linha cai", () => Promise.reject(new Error("caiu"))],
    ["a linha responde 500", () => Promise.resolve({ status: 500, corpo: '{"erro":"falha interna"}' })],
  ];
  test.each(quedas)("TNH-4 %s: a rota responde 200 pelo caminho de hoje", async (_nome, conta) => {
    const s = site(conta);
    for (const nome of ["03 página seguinte", "14 recorte por tarefa"]) {
      const { url } = [...COMBINACOES, ...RECORTES].find((c) => c.nome === nome)!;
      const r = await s.pede(url);
      expect([r.status, json(semPorFactory(r.corpo))], nome).toEqual([200, gravado[nome]]);
    }
    expect(s.chamadas[0]).toBe(INTERNO);
  });
});
