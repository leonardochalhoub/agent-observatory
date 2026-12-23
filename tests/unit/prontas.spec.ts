// F38 respostas-prontas: a conta pesada roda à parte, uma por vez, e a tela recebe a última pronta em vez de esperar.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { criaProntas, ESPERA_MS, GUARDA, VALE_MS, VELHA_MS } from "../../src/server/prontas";

/** Uma linha de mentira: cada conta fica em aberto até o teste a terminar. */
function linha() {
  const abertas: { url: string; certo: (corpo: string, status?: number) => void; falhou: () => void }[] = [];
  const pedidas: string[] = [];
  const avisa = vi.fn();
  const prontas = criaProntas(
    (url) =>
      new Promise((a, b) => {
        pedidas.push(url);
        abertas.push({ url, certo: (corpo, status = 200) => a({ corpo, status }), falhou: () => b(new Error("caiu")) });
      }),
    avisa,
  );
  /** Termina a conta em curso e deixa a próxima começar. */
  const termina = async (corpo: string, status?: number) => {
    abertas.shift()!.certo(corpo, status);
    await vi.advanceTimersByTimeAsync(0);
  };
  return { prontas, pedidas, abertas, avisa, termina };
}

beforeEach(() => void vi.useFakeTimers({ now: 1_800_000_000_000 }));
afterEach(() => void vi.useRealTimers());

describe("respostas prontas", () => {
  it("RP-1: a primeira vez espera a conta, por mais que demore; a hora é a do começo da conta", async () => {
    const { prontas, termina } = linha();
    const inicio = Date.now();
    const pedido = prontas.pede("/a");
    await vi.advanceTimersByTimeAsync(25_000);
    await termina("um");
    expect(await pedido).toMatchObject({ corpo: "um", status: 200, em: inicio });
  });

  it("RP-2: sem mudança no banco, a mesma resposta serve por 10 s sem refazer a conta; depois, refaz", async () => {
    const { prontas, pedidas, termina } = linha();
    const a = prontas.pede("/a");
    await termina("um");
    await a;
    await vi.advanceTimersByTimeAsync(VALE_MS - 1);
    expect((await prontas.pede("/a")).corpo).toBe("um");
    expect(pedidas).toEqual(["/a"]);
    await vi.advanceTimersByTimeAsync(1);
    const b = prontas.pede("/a");
    await termina("dois");
    expect((await b).corpo).toBe("dois");
    expect(pedidas).toEqual(["/a", "/a"]);
  });

  it("RP-3: mudou o banco, vale a conta nova quando ela sai em até 1 s", async () => {
    const { prontas, termina } = linha();
    const a = prontas.pede("/a");
    await termina("um");
    await a;
    prontas.mudou();
    const b = prontas.pede("/a");
    await vi.advanceTimersByTimeAsync(ESPERA_MS - 1);
    await termina("dois");
    expect((await b).corpo).toBe("dois");
  });

  it("RP-4: se a conta nova passa de 1 s, vai a anterior, com a hora dela; quando a nova sai, as telas são avisadas uma vez", async () => {
    const { prontas, avisa, termina } = linha();
    const inicio = Date.now();
    const a = prontas.pede("/a");
    await termina("um");
    await a;
    await vi.advanceTimersByTimeAsync(5_000);
    prontas.mudou();
    const b = prontas.pede("/a");
    await vi.advanceTimersByTimeAsync(ESPERA_MS);
    expect(await b).toMatchObject({ corpo: "um", em: inicio });
    expect(avisa).not.toHaveBeenCalled();
    await termina("dois");
    expect(avisa).toHaveBeenCalledTimes(1);
    expect((await prontas.pede("/a")).corpo, "a nova já está guardada").toBe("dois");
  });

  it("RP-5: não avisa quando a conta nova deu o mesmo, nem quando o banco mudou de novo no meio (o aviso dessa mudança já saiu)", async () => {
    const { prontas, avisa, termina } = linha();
    const a = prontas.pede("/a");
    await termina("um");
    await a;
    prontas.mudou();
    const b = prontas.pede("/a");
    await vi.advanceTimersByTimeAsync(ESPERA_MS);
    await b;
    await termina("um");
    expect(avisa).not.toHaveBeenCalled();
    prontas.mudou();
    const c = prontas.pede("/a");
    await vi.advanceTimersByTimeAsync(ESPERA_MS);
    await c;
    prontas.mudou();
    await termina("dois");
    expect(avisa).not.toHaveBeenCalled();
  });

  it("RP-6: pedidos iguais ao mesmo tempo fazem uma conta só; com o banco mudando sem parar, há no máximo uma em curso e uma à espera", async () => {
    const { prontas, pedidas, termina } = linha();
    const juntos = [prontas.pede("/a"), prontas.pede("/a"), prontas.pede("/a")];
    const depois = [];
    for (let i = 0; i < 5; i++) {
      prontas.mudou();
      depois.push(prontas.pede("/a"));
    }
    expect(pedidas).toEqual(["/a"]);
    await termina("um");
    expect((await Promise.all(juntos)).map((p) => p.corpo)).toEqual(["um", "um", "um"]);
    await termina("dois");
    expect((await Promise.all(depois)).map((p) => p.corpo)).toEqual(Array(5).fill("dois"));
    expect(pedidas).toEqual(["/a", "/a"]);
  });

  it("RP-7: uma conta por vez; quem ainda não tem nada na tela passa na frente de quem já tem a anterior", async () => {
    const { prontas, pedidas, termina } = linha();
    for (const u of ["/a", "/b"]) {
      const p = prontas.pede(u);
      await termina(u);
      await p;
    }
    prontas.mudou();
    void prontas.pede("/a");
    void prontas.pede("/b");
    const nova = prontas.pede("/nova");
    expect(pedidas.slice(2)).toEqual(["/a"]);
    await termina("a2");
    expect(pedidas.slice(2)).toEqual(["/a", "/nova"]);
    await termina("primeira");
    expect((await nova).corpo).toBe("primeira");
    expect(pedidas.slice(2)).toEqual(["/a", "/nova", "/b"]);
  });

  it("RP-8: a anterior com mais de 10 minutos não serve: quem pede espera a nova", async () => {
    const { prontas, termina } = linha();
    const a = prontas.pede("/a");
    await termina("um");
    await a;
    await vi.advanceTimersByTimeAsync(VELHA_MS + 1);
    let veio = "";
    void prontas.pede("/a").then((p) => (veio = p.corpo));
    await vi.advanceTimersByTimeAsync(5_000);
    expect(veio).toBe("");
    await termina("dois");
    expect(veio).toBe("dois");
  });

  it("RP-9: a linha caiu: sem anterior, o erro chega a quem pediu; com anterior, vai ela; a próxima conta segue", async () => {
    const { prontas, abertas, termina } = linha();
    const a = prontas.pede("/a").catch(() => "erro");
    abertas.shift()!.falhou();
    expect(await a).toBe("erro");
    const b = prontas.pede("/a");
    await vi.advanceTimersByTimeAsync(0);
    await termina("um");
    expect((await b).corpo).toBe("um");
    prontas.mudou();
    const c = prontas.pede("/a");
    await vi.advanceTimersByTimeAsync(0);
    abertas.shift()!.falhou();
    await vi.advanceTimersByTimeAsync(ESPERA_MS);
    expect((await c).corpo).toBe("um");
  });

  it("RP-10: resposta de erro (400, 500) não fica guardada, e a lista guarda no máximo 60 endereços", async () => {
    const { prontas, pedidas, termina } = linha();
    const a = prontas.pede("/ruim");
    await termina("{}", 400);
    expect((await a).status).toBe(400);
    const b = prontas.pede("/ruim");
    await termina("bom");
    expect((await b).corpo).toBe("bom");
    for (let i = 0; i < GUARDA; i++) {
      const p = prontas.pede(`/${i}`);
      await termina("x");
      await p;
    }
    const antes = pedidas.length;
    void prontas.pede("/0");
    expect(pedidas.length, "o mais novo dos 60 ainda está").toBe(antes);
    void prontas.pede("/ruim");
    await vi.advanceTimersByTimeAsync(0);
    expect(pedidas.length, "o 61º mais velho saiu").toBe(antes + 1);
  });
});
