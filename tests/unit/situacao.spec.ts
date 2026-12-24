// F48: "em andamento" quer dizer que alguém trabalha na tarefa, ou que ela está entre uma etapa e outra há no máximo 10
// minutos. Passou disso, ela volta para Planejada sozinha. A regra é uma só para o painel inteiro. Dados sintéticos.
import { expect, test, vi } from "vitest";
import { factories } from "../../src/server/factories";
import { quadro } from "../../src/server/quadro";
import { tarefaArquitetura, tarefasComTotais, tarefasDoOrca } from "../../src/server/tarefas";
import { orcaStub } from "./tarefas-fixture";
import { config, ingest, tmp } from "./helpers";

const AGORA = new Date("2026-12-22T19:00:00-03:00");
const ha = (min: number, s = 0) => AGORA.getTime() - (min * 60 + s) * 1000;
const despacho = (ref: string, state: string, startedAt: number, settledAt: number | null, reason: string | null = null) => ({
  kind: "dispatch", ref, latest: null, title: `Despacho ${ref}`, state, agent: "claude", host: null, startedAt, settledAt, report: null, reason, pr: null,
});
const item = (number: number, status: string | null, over: Record<string, unknown> = {}) => ({
  uid: `u${number}`, number, title: `Tarefa ${number}`, description: null, status, links: [], createdAt: ha(5000), updatedAt: ha(3000), closedAt: null, question: null, wait: null, ...over,
});
async function banco(items: unknown[]) {
  const dir = tmp();
  return (await ingest(config(dir, { orca_bin: orcaStub(dir, "orca", { "bot-a": { "": { items } } }) }))).db;
}
const cartoes = (db: any) => new Map(quadro(db, "6meses", AGORA).colunas.flatMap((c) => c.cartoes.map((k) => [k.numero, { coluna: c.id, estado: k.estado, motivo: k.motivo, desde: k.desde }] as const)));

const ENTRE = { coluna: "andamento", estado: { codigo: "ocioso", texto: "Entre uma etapa e outra" }, motivo: null };
const FILA = { coluna: "planejada", estado: { codigo: "criado", texto: "Planejada" } };
const ETAPA = "Uma etapa terminou. A próxima está na fila.";

test("SI-1: sem ninguém, a tarefa fica em andamento por 10 minutos contados do último sinal, e depois volta para a fila", async () => {
  const fim = (ref: string, ms: number) => despacho(ref, "completed", ha(120), ms);
  const CASOS: [string, any, Record<string, unknown>][] = [
    ["a etapa terminou há 10 min cravados", item(1, "in_progress", { links: [fim("a", ha(10))] }), ENTRE],
    ["um segundo depois disso", item(2, "in_progress", { links: [fim("b", ha(10, 1))] }), { ...FILA, motivo: ETAPA }],
    ["o sinal é a mudança mais recente: a do item", item(3, "in_progress", { updatedAt: ha(9), links: [fim("c", ha(60))] }), ENTRE],
    ["o sinal é a mudança mais recente: a de qualquer etapa", item(4, "in_progress", { links: [fim("d", ha(3)), { ...fim("e", ha(50)), startedAt: ha(55) }] }), ENTRE],
    ["marcada agora mesmo, ainda sem ninguém", item(5, "in_progress", { updatedAt: ha(1) }), ENTRE],
    ["marcada há 17 horas, e ninguém começou: não inventa etapa", item(6, "in_progress", { updatedAt: ha(17 * 60) }), { ...FILA, motivo: null }],
  ];
  const onde = cartoes(await banco(CASOS.map(([, i]) => i)));
  for (const [nome, i, quer] of CASOS) expect(onde.get(i.number), nome).toMatchObject(quer);
  expect(onde.get(2)!.desde, "a hora do cartão continua sendo a última mudança do item").toBe(new Date(ha(3000)).toISOString());
});

test("SI-2: com alguém trabalhando ela está em andamento, mesmo há horas; e o que espera o dono, falhou ou acabou não muda", async () => {
  const vivo = (ref: string) => [despacho(ref, "working", ha(600), null)];
  const CASOS: [string, any, string | null, Record<string, unknown> | null][] = [
    ["trabalha há 10 horas, sem sinal novo", item(1, "in_progress", { links: vivo("a") }), "in_progress", { coluna: "andamento", estado: { codigo: "andamento", texto: "Em andamento" } }],
    ["na fila, mas alguém já trabalha", item(2, "planned", { links: vivo("b") }), "in_progress", { coluna: "andamento", estado: { codigo: "andamento", texto: "Em andamento" }, motivo: null }],
    ["espera outra coisa, e alguém trabalha: o cartão guarda o que ela espera", item(3, "waiting", { links: vivo("c"), wait: { text: "A tabela nova", at: 1 } }), "in_progress", { coluna: "andamento", motivo: "A tabela nova" }],
    ["espera outra coisa, sem ninguém", item(4, "waiting", { wait: { text: "A tabela nova", at: 1 } }), "waiting", { coluna: "esperando", motivo: "A tabela nova" }],
    ["espera o dono, e alguém trabalha: a pergunta nunca se esconde", item(5, "needs_you", { links: vivo("d"), question: { eventId: "e1", text: "Apago?", decisions: [] } }), "needs_you", { coluna: "esperando", motivo: "Apago?" }],
    ["a última tentativa falhou há 2 dias: continua em Com erro", item(6, "in_progress", { links: [despacho("e", "failed", ha(3000), ha(2880), "Faltou uma coluna.")] }), "in_progress", { coluna: "erro", motivo: "A última tentativa falhou" }],
    ["a última foi parada, e a anterior terminou bem", item(7, "in_progress", { links: [despacho("g", "stopped", ha(200), ha(190)), despacho("f", "completed", ha(400), ha(300))] }), "in_progress", { coluna: "erro" }],
    ["concluída com uma etapa que ficou aberta", item(8, "done", { closedAt: ha(30), links: vivo("h") }), "done", { coluna: "concluida" }],
    ["cancelada", item(9, "canceled", { closedAt: ha(30) }), "canceled", null],
    ["situação que o painel não conhece", item(10, "bloqueada"), "bloqueada", { coluna: "planejada", motivo: "O Orca não informou a situação" }],
    ["sem situação", item(11, null), null, { coluna: "planejada", motivo: "O Orca não informou a situação" }],
  ];
  const db = await banco(CASOS.map(([, i]) => i));
  const [onde, situacao] = [cartoes(db), new Map(tarefasDoOrca(db, AGORA.getTime()).map((t) => [t.numero, t.estado]))];
  for (const [nome, i, estado, quer] of CASOS) {
    expect(situacao.get(i.number), nome).toBe(estado);
    if (quer) expect(onde.get(i.number), nome).toMatchObject(quer);
    else expect(onde.has(i.number), nome).toBe(false);
  }
});

test("SI-3: a aba Tarefas e o quadro dizem a mesma situação para a mesma tarefa, na mesma hora", async () => {
  vi.stubEnv("OBS_NOW", AGORA.toISOString());
  const fim = (ref: string, min: number) => [despacho(ref, "completed", ha(120), ha(min))];
  const db = await banco([
    item(1, "in_progress", { links: fim("a", 4) }), item(2, "in_progress", { links: fim("b", 51) }), item(3, "in_progress", { links: [despacho("c", "working", ha(90), null)] }),
    item(4, "waiting", { links: [despacho("d", "working", ha(5), null)], wait: { text: "x", at: 1 } }), item(5, "waiting", { wait: { text: "x", at: 1 } }), item(6, "planned"), item(7, "done", { closedAt: ha(1) }),
  ]);
  const COLUNA: Record<string, string> = { planned: "planejada", in_progress: "andamento", waiting: "esperando", needs_you: "esperando", done: "concluida" };
  const onde = cartoes(db);
  const aba = tarefasComTotais(db).map((t) => [t.numero, COLUNA[t.estado!]]).sort((a, b) => Number(a[0]) - Number(b[0]));
  expect(aba).toEqual([[1, "andamento"], [2, "planejada"], [3, "andamento"], [4, "andamento"], [5, "esperando"], [6, "planejada"], [7, "concluida"]]);
  expect(aba).toEqual([...onde].map(([n, k]) => [n, k.coluna]).sort((a, b) => Number(a[0]) - Number(b[0])));
  vi.unstubAllEnvs();
});

/** A situação e o motivo nas quatro telas, cada uma pela função que ela chama: quadro, aba Tarefas, página da tarefa e aba Factories. */
function quatroTelas(db: any, numero: number) {
  const lista = tarefasComTotais(db).find((t) => t.numero === numero)!;
  const pagina = tarefaArquitetura(db, numero)!.tarefa;
  const fabricas = factories(db, "6meses", AGORA, { declaradas: [], avisos: [] });
  const k = cartoes(db).get(numero)!;
  return {
    quadro: [k.coluna, k.motivo],
    lista: [lista.estado, lista.espera?.text],
    pagina: [pagina.estado, pagina.espera?.text],
    // a aba Factories não mostra o motivo: só a situação
    factories: fabricas.sem.tarefas.find((t) => t.numero === numero)?.estado,
  };
}
const MOTIVO = "Parada a pedido";
const PARADA = { quadro: ["esperando", MOTIVO], lista: ["waiting", MOTIVO], pagina: ["waiting", MOTIVO], factories: "waiting" };
const RETOMADA = { quadro: ["andamento", MOTIVO], lista: ["in_progress", MOTIVO], pagina: ["in_progress", MOTIVO], factories: "in_progress" };
const aberto = (ref: string, inicio: number) => despacho(ref, "working", inicio, null);
const emEspera = (number: number, inicios: number[], at: number | null, updatedAt = ha(3000)) =>
  item(number, "waiting", { updatedAt, links: inicios.map((i, n) => aberto(`e${number}-${n}`, i)), wait: at === null ? { text: MOTIVO } : { text: MOTIVO, at } });

test("SI-4: posta em espera depois que o worker começou, a tarefa fica em Esperando nas quatro telas, mesmo com o despacho aberto", async () => {
  vi.stubEnv("OBS_NOW", AGORA.toISOString());
  const CASOS: [string, any][] = [
    ["espera escrita depois do início do despacho", emEspera(1, [ha(60)], ha(30))],
    ["sem a hora da espera, vale a mudança do item", emEspera(2, [ha(60)], null, ha(30))],
    ["a espera e o despacho no mesmo instante", emEspera(3, [ha(30)], ha(30))],
  ];
  const db = await banco(CASOS.map(([, i]) => i));
  for (const [nome, i] of CASOS) expect(quatroTelas(db, i.number), nome).toEqual(PARADA);
  vi.unstubAllEnvs();
});

test("SI-5: despacho começado depois da espera volta a tarefa para Em andamento nas quatro telas", async () => {
  vi.stubEnv("OBS_NOW", AGORA.toISOString());
  const CASOS: [string, any][] = [
    ["começou depois da espera, mesmo com o item mudado mais tarde", emEspera(1, [ha(30)], ha(60), ha(1))],
    ["sem a hora da espera, começou depois da mudança do item", emEspera(2, [ha(30)], null, ha(60))],
    ["um segundo depois da espera", emEspera(3, [ha(30)], ha(30, 1))],
    ["basta um dos despachos abertos ter começado depois", emEspera(4, [ha(90), ha(10)], ha(30))],
  ];
  const db = await banco(CASOS.map(([, i]) => i));
  for (const [nome, i] of CASOS) expect(quatroTelas(db, i.number), nome).toEqual(RETOMADA);
  vi.unstubAllEnvs();
});
