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
  const rt = await import("../../src/server/runtime");
  rt.runtime();
  const contas = () => linhas.filter((l) => l.arquivo.href.includes("respostas-worker"));
  const ingestao = () => linhas.find((l) => l.arquivo.href.includes("ingest-worker"));
  const responde = (l: any, corpo: string) => l.emit("message", { id: l.pedidas.at(-1).id, status: 200, corpo });
  const pede = (caminho: string) => {
    const visto = { corpo: "" };
    void Promise.resolve(rt.reply(() => ({}), new Request(`http://127.0.0.1:4317${caminho}`))).then(async (r) => (visto.corpo = await r.text()));
    return visto;
  };
  return { contas, ingestao, responde, pede };
}
const urls = (l: any) => l.pedidas.map((p: any) => new URL(p.url).pathname + new URL(p.url).search);
const ABA = "/api/desempenho?periodo=mes";

describe("ao ligar", () => {
  it("NH-3: pede a resposta da aba uma vez só, depois de um tempo, e quem abre a aba já a encontra", async () => {
    const { contas, responde, pede } = await liga();
    await passa(4_000);
    expect(contas()).toHaveLength(0);
    await passa(1_000);
    expect(contas().flatMap(urls)).toEqual([ABA]);
    responde(contas()[0], "pronta");
    await passa(3 * 60_000);
    expect(contas().flatMap(urls)).toEqual([ABA]);
    const aba = pede(ABA);
    await vi.waitFor(() => expect(aba.corpo).toBe("pronta"));
  });

  it("NH-4: a conta longa de ligar não segura outra tela, e quem abre a aba no meio leva a mesma conta", async () => {
    const { contas, ingestao, responde, pede } = await liga();
    await passa(5_000);
    const quadro = pede("/api/quadro");
    await passa();
    expect(contas().map(urls)).toEqual([[ABA], ["/api/quadro"]]);
    responde(contas()[1], "quadro");
    await vi.waitFor(() => expect(quadro.corpo).toBe("quadro"));
    ingestao().emit("message", []);
    const aba = pede(ABA);
    await passa();
    responde(contas()[0], "primeira");
    await vi.waitFor(() => expect(aba.corpo).toBe("primeira"));
    expect(urls(contas()[0])).toEqual([ABA]);
  });

  it("NH-5: a conta de ligar falhou: nada cai, e o próximo pedido calcula de novo", async () => {
    const { contas, responde, pede } = await liga();
    await passa(5_000);
    contas()[0].emit("error", new Error("caiu"));
    await passa();
    const aba = pede(ABA);
    await passa();
    expect(contas().map(urls)).toEqual([[ABA], [ABA]]);
    responde(contas()[1], "segunda");
    await vi.waitFor(() => expect(aba.corpo).toBe("segunda"));
  });
});
