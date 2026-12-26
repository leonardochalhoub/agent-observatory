// Datas dos passos (folha datas-dos-passos): os marcos de cada tarefa, a data de Brasília e o espaço antes da unidade de horas.
// Dados inventados ("Loja Aurora"). Brasília é UTC−3 o ano todo (sem horário de verão desde 2019).
// Cada data esperada traz a conta em comentário. Os testes rodam com TZ=Asia/Tokyo e com TZ=UTC (eval_1): o texto não muda.
import { describe, expect, test } from "vitest";
import { dataDoMarco, horasDePessoa } from "../../src/components/format";
import { marcosDaTarefa, tarefasDoOrca } from "../../src/server/tarefas";
import { config, ingest, tmp } from "./helpers";

// relógio de teste: 2 de janeiro de 2027, meio-dia de Brasília (15:00Z). Dezembro de 2026 tem que trazer o ano.
const AGORA_2027 = Date.parse("2027-01-02T15:00:00Z");
// relógio de teste no mesmo ano dos dados: 24 de dezembro de 2026, 12:00 de Brasília.
const AGORA_2026 = Date.parse("2026-12-24T15:00:00Z");

/** Os fatos que a função pura recebe: tudo nulo ou falso, e cada teste põe o que precisa. */
const fatos = (over: Partial<Parameters<typeof marcosDaTarefa>[0]> = {}): Parameters<typeof marcosDaTarefa>[0] => ({
  criadaEm: null,
  concluidaEm: null,
  cancelada: false,
  esperaVoce: false,
  esperando: false,
  ultimaEspera: null,
  primeiroAndamento: null,
  primeiroDespacho: null,
  ultimoAgente: null,
  ...over,
});

describe("marcosDaTarefa (função pura: os cinco passos)", () => {
  test("DP-U1 tarefa planejada sem outro fato mostra só Pedida; sem ninguém trabalhar não há Começou", () => {
    // criada 23/12/2026 17:07Z: 17:07 − 3 h = 14:07 de Brasília, 23/12/2026
    const m = marcosDaTarefa(fatos({ criadaEm: "2026-12-23T17:07:00Z" }));
    expect(m.pedida).toBe("2026-12-23T17:07:00Z");
    expect([m.comecou, m.esperandoVoce, m.esperando, m.ultimoSinal, m.concluida, m.cancelada]).toEqual([null, null, null, null, null, null]);
  });

  test("DP-U2 Começou é o menor entre a 1ª passagem para Em andamento e o 1º despacho (o que vier antes)", () => {
    // andamento 12:05Z, despacho 11:50Z: vale 11:50Z = 08:50 de Brasília
    expect(marcosDaTarefa(fatos({ primeiroAndamento: "2026-12-22T12:05:00Z", primeiroDespacho: "2026-12-22T11:50:00Z" })).comecou).toBe("2026-12-22T11:50:00Z");
    // só andamento: 12:05Z = 09:05 de Brasília
    expect(marcosDaTarefa(fatos({ primeiroAndamento: "2026-12-22T12:05:00Z" })).comecou).toBe("2026-12-22T12:05:00Z");
    // só despacho: o próprio despacho
    expect(marcosDaTarefa(fatos({ primeiroDespacho: "2026-12-22T11:50:00Z" })).comecou).toBe("2026-12-22T11:50:00Z");
  });

  test("DP-U3 Esperando você desde é a última passagem para a espera do dono, só enquanto ela dura; Esperando desde é a de outro", () => {
    // última passagem 29/12 23:50Z = 20:50 de Brasília, 29/12/2026
    const dono = marcosDaTarefa(fatos({ esperaVoce: true, ultimaEspera: "2026-12-29T23:50:00Z" }));
    expect(dono.esperandoVoce).toBe("2026-12-29T23:50:00Z");
    expect(dono.esperando).toBeNull();
    const outro = marcosDaTarefa(fatos({ esperando: true, ultimaEspera: "2026-12-29T23:50:00Z" }));
    expect(outro.esperando).toBe("2026-12-29T23:50:00Z");
    expect(outro.esperandoVoce).toBeNull();
    // a espera já acabou: a passagem antiga não vira marco
    const acabou = marcosDaTarefa(fatos({ ultimaEspera: "2026-12-29T23:50:00Z" }));
    expect([acabou.esperandoVoce, acabou.esperando]).toEqual([null, null]);
  });

  test("DP-U4 Último sinal é a última resposta de um agente; sem ela, nulo", () => {
    // 30/12 18:30Z = 15:30 de Brasília
    expect(marcosDaTarefa(fatos({ ultimoAgente: "2026-12-30T18:30:00Z" })).ultimoSinal).toBe("2026-12-30T18:30:00Z");
    expect(marcosDaTarefa(fatos()).ultimoSinal).toBeNull();
  });

  test("DP-U5 Concluída é o fechamento; tarefa cancelada não vira Concluída e guarda o fim em `cancelada`", () => {
    // fechada 31/12 02:15Z = 30/12 23:15 de Brasília: o dia é o de Brasília, não o de UTC
    const feita = marcosDaTarefa(fatos({ concluidaEm: "2026-12-31T02:15:00Z" }));
    expect(feita.concluida).toBe("2026-12-31T02:15:00Z");
    expect(feita.cancelada).toBeNull();
    const cancelada = marcosDaTarefa(fatos({ concluidaEm: "2026-12-31T02:15:00Z", cancelada: true }));
    expect(cancelada.concluida).toBeNull();
    expect(cancelada.cancelada).toBe("2026-12-31T02:15:00Z");
  });
});

describe("dataDoMarco e horasDePessoa (texto de tela)", () => {
  test("DP-U6 data de Brasília, dd/mm hh:mm; sem ano quando o ano é o do relógio", () => {
    // 17:07Z − 3 h = 14:07 de 23/12/2026; relógio em 24/12/2026: sem ano
    expect(dataDoMarco("2026-12-23T17:07:00Z", AGORA_2026)).toBe("23/12 14:07");
    // 02:15Z de 31/12 − 3 h = 23:15 de 30/12/2026; relógio em 2027: o ano aparece
    expect(dataDoMarco("2026-12-31T02:15:00Z", AGORA_2027)).toBe("30/12/2026 23:15");
  });

  test("DP-U7 com o relógio em 2 de janeiro de 2027, as datas de dezembro trazem o ano e as de janeiro não", () => {
    // 23/12/2026 17:07Z = 14:07 de Brasília: ano 2026 ≠ 2027, então traz o ano
    expect(dataDoMarco("2026-12-23T17:07:00Z", AGORA_2027)).toBe("23/12/2026 14:07");
    // 05/01/2027 12:00Z = 09:00 de Brasília, 05/01/2027: ano do relógio, sem ano
    expect(dataDoMarco("2027-01-05T12:00:00Z", AGORA_2027)).toBe("05/01 09:00");
    // sem data, nada: quem chama mostra o traço
    expect(dataDoMarco(null, AGORA_2027)).toBeNull();
  });

  test("DP-U8 horas: o espaço antes do h é o que não quebra (U+00A0), também em 4 dígitos", () => {
    expect(horasDePessoa(5405)).toMatch(/\d\u00a0h$/);
    expect(horasDePessoa(5405)).not.toMatch(/ h$/);
    expect(horasDePessoa(12)).toMatch(/\d\u00a0h$/);
  });
});

describe("tarefasDoOrca traz os marcos lidos do banco (uma conta só)", () => {
  test("DP-U9 começo pelo menor de passagem e despacho; último sinal é o do agente, não o do dono; sem trabalho não há Começou", async () => {
    const dir = tmp();
    const { db } = await ingest(config(dir));
    const item = (uid: string, number: number, over: Record<string, unknown>) => ({
      uid, number, title: `Loja Aurora ${number}`, description: null, status: "planned", bot: "bot-a", createdAt: null, updatedAt: null, closedAt: null, espera: null,
      pergunta: null, prs: [], historico: null, historicoDe: null, dispatches: [], ...over,
    });
    db.raw.prepare("INSERT OR REPLACE INTO meta VALUES ('orca', ?)").run(JSON.stringify({
      items: [
        // u1: criada 12:00Z; andamento 12:05Z; despacho começou 11:50Z; comentário de agente 13:00Z; comentário do dono 14:00Z
        item("u1", 201, {
          status: "in_progress", createdAt: "2026-12-22T12:00:00Z", updatedAt: "2026-12-22T14:00:00Z",
          dispatches: [{ ref: "d1", latest: null, title: "Loja Aurora 201", state: "working", startedAt: "2026-12-22T11:50:00Z", settledAt: null, motivo: null, pr: null }],
        }),
        // u2: planejada e concluída sem ninguém trabalhar: sem Começou
        item("u2", 202, { status: "done", createdAt: "2026-12-20T10:00:00Z", closedAt: "2026-12-20T12:00:00Z", updatedAt: "2026-12-20T12:00:00Z" }),
      ],
      chats: {}, worktrees: [],
    }));
    db.raw.exec(`INSERT INTO item_evento (item, numero, evento, ordem, em, tipo, quem, dados) VALUES
      ('u1', 201, 'e1', 1, '2026-12-22T12:00:00Z', 'made', 'owner', '{"status":"planned"}'),
      ('u1', 201, 'e2', 2, '2026-12-22T12:05:00Z', 'status', 'owner', '{"to":"in_progress"}'),
      ('u1', 201, 'e3', 3, '2026-12-22T13:00:00Z', 'commented', 'bot-a', '{"text":"Pronto o primeiro passo."}'),
      ('u1', 201, 'e4', 4, '2026-12-22T14:00:00Z', 'commented', 'owner', '{"text":"Obrigado."}')`);
    const por = new Map(tarefasDoOrca(db, AGORA_2027).map((t) => [t.numero, t]));
    // u1: Começou = min(12:05Z, 11:50Z) = 11:50Z (08:50 de Brasília); último sinal = 13:00Z (10:00 de Brasília), não os 14:00Z do dono
    expect(por.get(201)!.marcos).toMatchObject({ pedida: "2026-12-22T12:00:00Z", comecou: "2026-12-22T11:50:00Z", ultimoSinal: "2026-12-22T13:00:00Z", concluida: null });
    // u2: feita em 20/12 12:00Z (09:00 de Brasília), sem Começou
    expect(por.get(202)!.marcos).toMatchObject({ pedida: "2026-12-20T10:00:00Z", comecou: null, concluida: "2026-12-20T12:00:00Z" });
  });
});
