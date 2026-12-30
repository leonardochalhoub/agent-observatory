// F62 agora-sempre-fala: sem passo gravado, a frase diz quem está com a tarefa e desde quando. Pura: sem banco, relógio fixo, dados inventados ("Loja Aurora").
import { afterEach, describe, expect, it } from "vitest";
import { fraseDoQuem } from "../../src/lib/agora-texto";
import { define, t } from "../../src/lib/idioma";
import { escolhe, type Conta, type Horas, type QuemEsta } from "../../src/server/quem-esta";

// 2026-12-22 22:00 UTC é 19:00 em São Paulo (UTC−3, sem horário de verão)
const AGORA = Date.parse("2026-12-22T22:00:00.000Z");
/** Instante ISO de `min` minutos antes do relógio fixo. */
const ha = (min: number): string => new Date(AGORA - min * 60_000).toISOString(); // conta: AGORA − min × 60 000 ms

const SEM_CONTA: Conta = { abertos: 1, workers: 0, github: null, supervisorVivo: false, semNinguem: false };
const SEM_HORAS: Horas = { trabalham: null, dosWorkers: null, inicioAbertos: null, fimDespachos: null, fimAbertos: null };

afterEach(() => define("pt"));

describe("SF: quem está com a tarefa, sem passo gravado", () => {
  it("SF-1 (B-1): dois WORKERS trabalhando: desde o início do mais antigo que conta", () => {
    // 65 min: 22:00 − 65 min = 20:55 UTC = 17:55 em São Paulo
    expect(escolhe({ ...SEM_CONTA, workers: 2 }, { ...SEM_HORAS, trabalham: ha(65) })).toEqual({ situacao: "trabalhando", desde: ha(65), workers: 2 });
  });

  it("SF-2 (B-2): só o SUPERVISOR, desde o fim do último WORKER; sem WORKER nenhum, desde o início do despacho", () => {
    // 12 min: 22:00 − 12 min = 21:48 UTC = 18:48 em São Paulo; 20 min: 21:40 UTC = 18:40
    expect(escolhe({ ...SEM_CONTA, supervisorVivo: true }, { ...SEM_HORAS, dosWorkers: ha(12), inicioAbertos: ha(20) })).toEqual({ situacao: "sozinho", desde: ha(12), workers: 0 });
    expect(escolhe({ ...SEM_CONTA, supervisorVivo: true }, { ...SEM_HORAS, inicioAbertos: ha(20) })).toEqual({ situacao: "sozinho", desde: ha(20), workers: 0 });
  });

  it("SF-3 (B-3): o comando do GitHub em espera, desde o começo da espera", () => {
    // 30 min: 22:00 − 30 min = 21:30 UTC = 18:30 em São Paulo; a conta do quadro dá o instante em ms
    expect(escolhe({ ...SEM_CONTA, github: AGORA - 30 * 60_000 }, SEM_HORAS)).toEqual({ situacao: "github", desde: ha(30), workers: 0 });
  });

  it("SF-4 (B-4): nenhum despacho aberto, a etapa anterior terminou: entre uma etapa e outra, desde o fim do último despacho", () => {
    // 3 min: 22:00 − 3 min = 21:57 UTC = 18:57 em São Paulo
    expect(escolhe({ ...SEM_CONTA, abertos: 0 }, { ...SEM_HORAS, fimDespachos: ha(3) })).toEqual({ situacao: "entre-etapas", desde: ha(3), workers: 0 });
  });

  it("SF-5 (B-5): despacho aberto, nenhuma execução viva: ninguém, desde o último sinal delas", () => {
    // 40 min: 22:00 − 40 min = 21:20 UTC = 18:20 em São Paulo
    expect(escolhe({ ...SEM_CONTA, semNinguem: true }, { ...SEM_HORAS, fimAbertos: ha(40) })).toEqual({ situacao: "ninguem", desde: ha(40), workers: 0 });
  });

  it("SF-6 (B-6): sem hora para a situação, não há quem: `null`, nunca um nome nem a hora de outra coisa", () => {
    expect(escolhe({ ...SEM_CONTA, workers: 2 }, SEM_HORAS)).toBeNull();
    expect(escolhe({ ...SEM_CONTA, supervisorVivo: true }, SEM_HORAS)).toBeNull();
    expect(escolhe({ ...SEM_CONTA, semNinguem: true }, SEM_HORAS)).toBeNull();
    // despacho aberto sem execução conhecida: a conta não diz nem SUPERVISOR nem ninguém
    expect(escolhe(SEM_CONTA, { ...SEM_HORAS, inicioAbertos: ha(20) })).toBeNull();
  });

  it("SF-7 (B-1): quem trabalha vence o GitHub, como no quadro; a espera só conta sem WORKER", () => {
    expect(escolhe({ ...SEM_CONTA, workers: 1, github: AGORA - 5 * 60_000 }, { ...SEM_HORAS, trabalham: ha(10) })).toEqual({ situacao: "trabalhando", desde: ha(10), workers: 1 });
  });
});

describe("QT: a frase sem passo, nos três idiomas", () => {
  const q = (quem: QuemEsta) => fraseDoQuem(quem, AGORA, t);
  // 65 min → 17:55 e "1 h 05 min"; 12 min → 18:48; 30 min → 18:30; 3 min → 18:57; 40 min → 18:20 (São Paulo)
  const DOIS: QuemEsta = { situacao: "trabalhando", desde: ha(65), workers: 2 };
  const SOZINHO: QuemEsta = { situacao: "sozinho", desde: ha(12), workers: 0 };

  it("QT-1 (B-9): português, com a hora de início em HH:MM e o tempo que a pausa para", () => {
    expect(q(DOIS)).toBe("2 WORKERS trabalham desde **17:55**, há **1 h 05 min**.");
    expect(q({ situacao: "trabalhando", desde: ha(65), workers: 1 })).toBe("O WORKER trabalha desde **17:55**, há **1 h 05 min**.");
    expect(q(SOZINHO)).toBe("O SUPERVISOR está sozinho com a tarefa desde **18:48**, há **12 min**.");
    expect(q({ situacao: "github", desde: ha(30), workers: 0 })).toBe("Esperando o teste do GitHub desde **18:30**, há **30 min**.");
    expect(q({ situacao: "entre-etapas", desde: ha(3), workers: 0 })).toBe("Entre uma etapa e outra desde **18:57**, há **3 min**.");
    expect(q({ situacao: "ninguem", desde: ha(40), workers: 0 })).toBe("Sem ninguém agora desde **18:20**, há **40 min**.");
  });

  it("QT-2 (B-9): espanhol e inglês, com os mesmos lugares", () => {
    define("es");
    expect(q(DOIS)).toBe("2 WORKERS trabajan desde **17:55**, hace **1 h 05 min**.");
    expect(q(SOZINHO)).toBe("El SUPERVISOR está solo con la tarea desde **18:48**, hace **12 min**.");
    expect(q({ situacao: "github", desde: ha(30), workers: 0 })).toBe("Esperando la prueba de GitHub desde **18:30**, hace **30 min**.");
    expect(q({ situacao: "entre-etapas", desde: ha(3), workers: 0 })).toBe("Entre una etapa y otra desde **18:57**, hace **3 min**.");
    expect(q({ situacao: "ninguem", desde: ha(40), workers: 0 })).toBe("Nadie ahora desde **18:20**, hace **40 min**.");
    define("en");
    expect(q(DOIS)).toBe("2 WORKERS have been working since **05:55 PM**, for **1 h 05 min**.");
    expect(q(SOZINHO)).toBe("The SUPERVISOR has been alone with the task since **06:48 PM**, for **12 min**.");
    expect(q({ situacao: "github", desde: ha(30), workers: 0 })).toBe("Waiting for the GitHub test since **06:30 PM**, for **30 min**.");
    expect(q({ situacao: "entre-etapas", desde: ha(3), workers: 0 })).toBe("Between one stage and the next since **06:57 PM**, for **3 min**.");
    expect(q({ situacao: "ninguem", desde: ha(40), workers: 0 })).toBe("Nobody now since **06:20 PM**, for **40 min**.");
  });
});
