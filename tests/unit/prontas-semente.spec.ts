// Tarefa 354, folha respostas-atravessam-a-troca (SPEC_354 R-1, R-2 e R-3): respostas semeadas do arquivo entram como anteriores,
// com a hora delas, e a conta nova roda igual. Relógio falso e conta de mentira; nenhum servidor, nenhum arquivo, nenhum tempo medido.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { criaProntas, ESPERA_MS } from "../../src/server/prontas";

const AGORA = 1_800_000_000_000;
const MINUTO = 60_000;
/** O mesmo valor de `VALE_ARQUIVO_MS` (respostas-arquivo.ts): repetido aqui para este teste não depender do arquivo novo. */
const VALE_ARQUIVO_MS = 30 * MINUTO;

/** Uma linha de mentira: cada conta fica em aberto até o teste a terminar; `aoGuardar` e `avisa` são espiões. */
function linha(naHora = false) {
  const abertas: { url: string; certo: (corpo: string, status?: number) => void }[] = [];
  const pedidas: string[] = [];
  const avisa = vi.fn();
  const aoGuardar = vi.fn();
  const prontas = criaProntas(
    (url) =>
      new Promise((a) => {
        pedidas.push(url);
        abertas.push({ url, certo: (corpo, status = 200) => a({ corpo, status }) });
      }),
    avisa,
    Date.now,
    naHora,
    aoGuardar,
  );
  /** Termina a conta em curso e deixa a próxima começar. */
  const termina = async (corpo: string, status?: number) => {
    abertas.shift()!.certo(corpo, status);
    await vi.advanceTimersByTimeAsync(0);
  };
  return { prontas, pedidas, abertas, avisa, aoGuardar, termina };
}

beforeEach(() => void vi.useFakeTimers({ now: AGORA }));
afterEach(() => void vi.useRealTimers());

describe("respostas semeadas do arquivo (prontas.ts)", () => {
  it("PS-1: uma semeada de 5 min sai com a hora dela depois de ESPERA_MS, sem esperar a conta nova; a conta nova segue em curso", async () => {
    const { prontas, pedidas, abertas, avisa } = linha();
    prontas.semeia([{ url: "/a", status: 200, corpo: "semeada", em: AGORA - 5 * MINUTO }]);
    const pedido = prontas.pede("/a");
    await vi.advanceTimersByTimeAsync(ESPERA_MS);
    expect(await pedido).toMatchObject({ corpo: "semeada", status: 200, em: AGORA - 5 * MINUTO });
    expect(pedidas, "a conta nova roda igual").toEqual(["/a"]);
    expect(abertas.length).toBe(1);
    expect(avisa, "semear não avisa as telas").not.toHaveBeenCalled();
  });

  it("PS-2: a semeada de 20 min (até 30) também vale na espera; a de 31 min não entra: quem pede espera a conta", async () => {
    const dentro = linha();
    dentro.prontas.semeia([{ url: "/b", status: 200, corpo: "de vinte", em: AGORA - 20 * MINUTO }]);
    let veioB = "";
    void dentro.prontas.pede("/b").then((p) => (veioB = p.corpo));
    await vi.advanceTimersByTimeAsync(ESPERA_MS);
    expect(veioB, "a de 20 min vale na espera de 1 s").toBe("de vinte");

    const fora = linha();
    fora.prontas.semeia([{ url: "/c", status: 200, corpo: "de trinta e um", em: AGORA - VALE_ARQUIVO_MS - MINUTO }]);
    let veio = "";
    void fora.prontas.pede("/c").then((p) => (veio = p.corpo));
    await vi.advanceTimersByTimeAsync(ESPERA_MS * 5);
    expect(veio, "a velha não sai sozinha").toBe("");
    await fora.termina("nova");
    expect(veio).toBe("nova");
  });

  it("PS-3: na aba da hora, a semeada sai na hora (sem esperar ESPERA_MS) e a conta nova roda igual", async () => {
    const { prontas, pedidas } = linha(true);
    prontas.semeia([{ url: "/a", status: 200, corpo: "semeada", em: AGORA - 5 * MINUTO }]);
    expect(await prontas.pede("/a")).toMatchObject({ corpo: "semeada", em: AGORA - 5 * MINUTO });
    expect(pedidas).toEqual(["/a"]);
  });

  it("PS-4: cada resposta 200 guardada avisa a gravação uma vez; a de erro não; `guardadas()` devolve as 200 em ordem de uso", async () => {
    const { prontas, aoGuardar, termina } = linha();
    const a = prontas.pede("/a");
    await termina("um");
    await a;
    expect(aoGuardar).toHaveBeenCalledTimes(1);

    const b = prontas.pede("/b");
    await termina("erro", 500);
    await b;
    expect(aoGuardar, "erro não grava").toHaveBeenCalledTimes(1);

    const c = prontas.pede("/c");
    await termina("tres");
    await c;
    expect(aoGuardar).toHaveBeenCalledTimes(2);

    expect(prontas.guardadas()).toEqual([
      { url: "/a", status: 200, corpo: "um", em: AGORA },
      { url: "/c", status: 200, corpo: "tres", em: AGORA },
    ]);
    // pedir de novo a resposta fresca de /a a põe no fim da ordem de uso
    expect((await prontas.pede("/a")).corpo).toBe("um");
    expect(prontas.guardadas().map((g) => g.url)).toEqual(["/c", "/a"]);
  });

  it("PS-5: semear não chama a gravação e não avisa; depois da semeada, a conta que termina é a que aparece", async () => {
    const { prontas, aoGuardar, avisa, pedidas, termina } = linha();
    prontas.semeia([{ url: "/a", status: 200, corpo: "semeada", em: AGORA - MINUTO }]);
    expect(aoGuardar, "semear não regrava o arquivo").not.toHaveBeenCalled();
    expect(avisa).not.toHaveBeenCalled();
    expect(prontas.guardadas().map((g) => g.corpo)).toEqual(["semeada"]);
    const p = prontas.pede("/a");
    await vi.advanceTimersByTimeAsync(ESPERA_MS);
    expect((await p).corpo).toBe("semeada");
    await termina("nova");
    expect(pedidas).toEqual(["/a"]);
    expect((await prontas.pede("/a")).corpo).toBe("nova");
  });
});
