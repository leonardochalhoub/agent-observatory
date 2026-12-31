// F58 desempenho-na-hora: a aba Desempenho sai na hora e já vem calculada; as outras telas seguem como antes. Linhas de mentira.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { criaProntas, ESPERA_MS, VELHA_MS } from "../../src/server/prontas";
import { config, tmp } from "./helpers";

/** cada Worker criado fica aqui: o arquivo dele e os endereços que recebeu */
const linhas = vi.hoisted(() => [] as any[]);
vi.mock("node:worker_threads", async (importOriginal) => {
  const { EventEmitter } = await import("node:events");
  class Worker extends EventEmitter {
    pedidas: { id: number; url: string }[] = [];
    constructor(public arquivo: URL) {
      super();
      linhas.push(this);
    }
    unref() {}
    postMessage(m: { id: number; url: string }) {
      this.pedidas.push(m);
    }
  }
  return { ...(await importOriginal<object>()), Worker };
});

const passa = (ms = 0) => vi.advanceTimersByTimeAsync(ms);
beforeEach(() => void vi.useFakeTimers({ now: 1_800_000_000_000 }));
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  linhas.length = 0;
  delete (globalThis as any).observatory;
});

function uma(naHora: boolean) {
  const abertas: ((corpo: string) => void)[] = [];
  const avisa = vi.fn();
  const prontas = criaProntas(() => new Promise((ok) => abertas.push((corpo) => ok({ corpo, status: 200 }))), avisa, Date.now, naHora);
  const termina = async (corpo: string) => {
    abertas.shift()!(corpo);
    await passa();
  };
  const pede = () => {
    const visto = { corpo: "" };
    void prontas.pede("/a").then((p) => (visto.corpo = p.corpo));
    return visto;
  };
  return { prontas, abertas, avisa, termina, pede };
}

describe("na hora", () => {
  it("NH-1: a guardada sai na hora, de qualquer idade, e a nova avisa; as outras telas esperam como antes", async () => {
    for (const naHora of [true, false]) {
      const { prontas, avisa, termina, pede } = uma(naHora);
      pede();
      await termina("um");
      prontas.mudou();
      const recente = pede();
      await passa();
      expect(recente.corpo).toBe(naHora ? "um" : "");
      await passa(ESPERA_MS);
      expect(recente.corpo).toBe("um");
      await termina("dois");
      expect(avisa).toHaveBeenCalledTimes(1);
      await passa(VELHA_MS + 1);
      const velha = pede();
      await passa(ESPERA_MS);
      expect(velha.corpo).toBe(naHora ? "dois" : "");
      await termina("tres");
    }
  });

  it("NH-2: o banco mudou durante a conta: na hora avisa assim mesmo, porque quem pediu levou a anterior", async () => {
    const { prontas, avisa, termina, pede } = uma(true);
    pede();
    await termina("um");
    prontas.mudou();
    pede();
    prontas.mudou();
    await termina("dois");
    expect(avisa).toHaveBeenCalledTimes(1);
  });
});

/** O runtime de verdade, com banco vazio e linhas de mentira. */
async function liga() {
  vi.resetModules();
  const dir = tmp();
  vi.stubEnv("OBS_DB", `${dir}/obs.db`);
  vi.stubEnv("OBS_CONFIG", config(dir));
  // sem declaração de factories: o aquecimento das camadas fica só nos três níveis "tudo", na máquina que for
  vi.stubEnv("OBS_FACTORIES", `${dir}/sem-factories.yaml`);
  const rt = await import("../../src/server/runtime");
  rt.runtime();
  const respostas = () => linhas.filter((l) => l.arquivo.href.includes("respostas-worker"));
  /** as linhas das abas; a das tarefas, que também é aquecida ao ligar, fica em `daTarefa` */
  const ehDaTarefa = (l: any) => urls(l)[0]?.startsWith("/api/tarefas/");
  const contas = () => respostas().filter((l) => !ehDaTarefa(l));
  const daTarefa = () => respostas().find(ehDaTarefa);
  const ingestao = () => linhas.find((l) => l.arquivo.href.includes("ingest-worker"));
  const responde = (l: any, corpo: string) => l.emit("message", { id: l.pedidas.at(-1).id, status: 200, corpo });
  const pede = (caminho: string) => {
    const visto = { corpo: "" };
    void Promise.resolve(rt.reply(() => ({}), new Request(`http://127.0.0.1:4317${caminho}`))).then(async (r) => (visto.corpo = await r.text()));
    return visto;
  };
  return { contas, daTarefa, ingestao, responde, pede };
}
const urls = (l: any) => l.pedidas.map((p: any) => new URL(p.url).pathname + new URL(p.url).search);
const ABA = "/api/desempenho?periodo=mes";

const DASH = "/api/dashboard?periodo=semana";

/** as vinte contas que o servidor calcula ao ligar, na ordem de runtime.ts: as seis da Tokenomics e das factories, a Faixa, as abas e o nível tudo das camadas */
const VINTE = [
  "/api/tokenomics?periodo=semana&recorte=1",
  "/api/factories?periodo=semana",
  "/api/tokenomics?periodo=dia&recorte=1",
  "/api/factories?periodo=dia",
  "/api/tokenomics?periodo=mes&recorte=1",
  "/api/factories?periodo=mes",
  "/api/faixa",
  DASH,
  "/interno/traces",
  "/api/quadro?periodo=semana",
  "/api/finops?period=mes",
  "/api/runs?limit=50",
  ABA,
  "/api/agile",
  "/api/agile/trabalho",
  "/api/tokenomics",
  "/api/agile?tarefa=0",
  ...["dia", "semana", "mes"].map((p) => `/api/tokenomics/camadas?periodo=${p}&camada=tudo`),
];

describe("ao ligar", () => {
  it("NH-3: calcula as vinte, uma por vez e na ordem, e quem abre a aba já a encontra", async () => {
    const { contas, responde, pede } = await liga();
    await passa(4_000);
    expect(contas()).toHaveLength(0);
    await passa(1_000);
    for (let i = 0; i < VINTE.length; i++) {
      expect(contas().flatMap(urls).sort()).toEqual(VINTE.slice(0, i + 1).sort());
      responde(contas().find((l) => urls(l).at(-1) === VINTE[i]), `pronta ${i}`);
      await passa();
    }
    await passa(3 * 60_000);
    expect(contas().flatMap(urls)).toHaveLength(VINTE.length);
    // a aba Desempenho é a 13ª conta da lista (índice 12)
    const aba = pede(ABA);
    await vi.waitFor(() => expect(aba.corpo).toBe("pronta 12"));
  });

  it("NH-4: a conta longa de ligar não segura o Desempenho, e quem abre a aba no meio leva a mesma conta", async () => {
    const { contas, responde, pede } = await liga();
    await passa(5_000);
    const aba = pede(ABA);
    await passa();
    expect(contas().map(urls)).toEqual([[VINTE[0]], [ABA]]);
    responde(contas()[1], "desempenho");
    await vi.waitFor(() => expect(aba.corpo).toBe("desempenho"));
    const inicio = pede(VINTE[0]);
    await passa();
    responde(contas()[0], "primeira");
    await vi.waitFor(() => expect(inicio.corpo).toBe("primeira"));
    expect(urls(contas()[0]).filter((u: string) => u === VINTE[0])).toHaveLength(1);
  });

  it("NH-5: a conta de ligar falhou: nada cai, e o próximo pedido calcula de novo", async () => {
    const { contas, responde, pede } = await liga();
    await passa(5_000);
    contas()[0].emit("error", new Error("caiu"));
    await passa();
    const inicio = pede(DASH);
    await passa();
    const linha = contas().at(-1);
    // a volta está numa conta de tokenomics, que é outra linha: o pedido do Dashboard começa na hora
    expect(urls(linha)).toEqual([DASH]);
    responde(linha, "segunda");
    await vi.waitFor(() => expect(inicio.corpo).toBe("segunda"));
    // respondida a segunda conta da lista, a volta segue na mesma linha com a terceira
    responde(contas().find((l) => urls(l).at(-1) === VINTE[1]), "fabricas");
    await passa();
    expect(urls(contas().find((l) => urls(l).at(-1) === VINTE[2]))).toEqual([VINTE[1], VINTE[2]]);
  });
});

describe("a linha das tarefas", () => {
  it("LT-1: aquece ao ligar, não espera a conta lenta das abas e o dado novo pede conta nova", async () => {
    const { contas, daTarefa, ingestao, responde, pede } = await liga();
    // sem esperar os 5 s das outras; a tarefa 0 não existe
    expect(urls(daTarefa())).toEqual(["/api/tarefas/0"]);
    daTarefa().emit("message", { id: daTarefa().pedidas[0].id, status: 404, corpo: "" });
    await passa(5_000);
    expect(contas().flatMap(urls)).toEqual([VINTE[0]]);
    // a primeira conta do aquecimento não responde: a tarefa sai assim mesmo
    const tarefa = pede("/api/tarefas/7");
    await passa();
    expect(urls(daTarefa()).at(-1)).toBe("/api/tarefas/7");
    responde(daTarefa(), "sete");
    await vi.waitFor(() => expect(tarefa.corpo).toBe("sete"));
    ingestao().emit("message", []);
    pede("/api/tarefas/7");
    await passa();
    expect(urls(daTarefa()).filter((u: string) => u === "/api/tarefas/7")).toHaveLength(2);
  });
});
