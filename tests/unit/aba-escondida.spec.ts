// F34 painel-vivo: o navegador só dá seis conexões por site, somando todas as abas. A aba escondida solta a dela; de volta, religa e busca tudo.
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { assina, estadoAoVivo } from "../../src/components/data";

/** EventSource falso: o teste manda os eventos e vê quais ficaram abertas. */
class Fonte extends EventTarget {
  static todas: Fonte[] = [];
  fechada = false;
  constructor(public url: string) {
    super();
    Fonte.todas.push(this);
  }
  close() {
    this.fechada = true;
  }
  manda(tipo: string, data?: string) {
    this.dispatchEvent(Object.assign(new Event(tipo), { data }));
  }
}

const abertas = () => Fonte.todas.filter((f) => !f.fechada);
const passa = (s: number) => vi.advanceTimersByTime(s * 1000);

describe("aba escondida", () => {
  let aba: EventTarget & { visibilityState: string };
  let solta = () => {};
  let subiu = 0;
  const olha = (visibilityState: "visible" | "hidden") => {
    aba.visibilityState = visibilityState;
    aba.dispatchEvent(new Event("visibilitychange"));
  };
  const comeca = () => (solta = assina({ run: null, sobe: () => subiu++ }));

  beforeEach(() => {
    vi.useFakeTimers();
    aba = Object.assign(new EventTarget(), { visibilityState: "visible" });
    vi.stubGlobal("EventSource", Fonte);
    vi.stubGlobal("document", aba);
    Fonte.todas = [];
    subiu = 0;
  });
  afterEach(() => {
    solta();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  test("AE-1: ao ser escondida, solta a conexão e não abre outra, por mais que passe o tempo", () => {
    comeca();
    abertas()[0].manda("open");
    olha("hidden");
    expect(abertas()).toHaveLength(0);
    passa(600);
    expect(Fonte.todas).toHaveLength(1);
    expect(estadoAoVivo().conectado, "sem piscar 'reconectando…' ao voltar").toBe(true);
  });

  test("AE-2: de volta à vista, religa uma vez só e pede os dados de novo", () => {
    comeca();
    abertas()[0].manda("open");
    olha("hidden");
    olha("visible");
    expect(abertas()).toHaveLength(1);
    expect(subiu).toBe(1);
    abertas()[0].manda("open");
    abertas()[0].manda("change", JSON.stringify({ ts: "a", runIds: [1] }));
    expect(subiu, "e continua ouvindo").toBe(2);
    olha("visible");
    expect(abertas(), "evento repetido não abre a segunda").toHaveLength(1);
  });

  test("AE-3: aba aberta em segundo plano só liga quando alguém olha para ela", () => {
    aba.visibilityState = "hidden";
    comeca();
    passa(60);
    expect(Fonte.todas).toHaveLength(0);
    olha("visible");
    expect(abertas()).toHaveLength(1);
  });

  test("AE-4: escondida no meio de uma queda, não tenta religar; de volta, religa na hora", () => {
    comeca();
    abertas()[0].manda("open");
    abertas()[0].manda("error");
    olha("hidden");
    passa(120);
    expect(Fonte.todas).toHaveLength(1);
    olha("visible");
    expect(abertas()).toHaveLength(1);
  });

  test("AE-5: fechada a última tela que ouvia, a volta da aba não abre mais nada", () => {
    comeca();
    solta();
    olha("hidden");
    olha("visible");
    expect(abertas()).toHaveLength(0);
  });
});
