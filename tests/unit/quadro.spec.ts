// F13a quadro-dados: a coluna de cada tarefa do Orca no quadro da página principal. Cada tarefa aparece uma vez só,
// com o motivo de estar ali, e os números batem com a aba Tarefas. Dados sintéticos; relógio fixo.
import { utimesSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test, vi } from "vitest";
import { tarefasComTotais } from "../../src/server/tarefas";
import { orcaStub } from "./tarefas-fixture";
import { gravaSpec, specTexto } from "./spec-fixture";
import { asstRow, config, ingest, tmp, userRow, writeLines } from "./helpers";

// o vigia do runtime apagaria dados sintéticos: a rota roda com o banco aberto direto e o relógio fixo
vi.mock("../../src/server/runtime", async (importOriginal) => {
  const real: any = await importOriginal();
  const { openDb: abre } = await import("../../src/server/db");
  let db: any;
  return { ...real, now: () => new Date("2026-12-22T22:00:00.000Z"), reply: (make: any) => Response.json(make((db ??= abre(process.env.OBS_DB!)))) };
});

const AGORA = new Date("2026-12-22T19:00:00-03:00"); // terça-feira
const em = (dia: number, hora: string, mes = 12) => Date.parse(`2026-${mes}-${String(dia).padStart(2, "0")}T${hora}:00-03:00`);
const iso = (ms: number) => new Date(ms).toISOString();

const despacho = (ref: string, state: string, startedAt: number, settledAt: number | null, reason: string | null = null) => ({
  kind: "dispatch", ref, latest: null, title: `Despacho ${ref}`, state, agent: "claude", host: null, startedAt, settledAt, report: null, reason, pr: null,
});
const item = (number: number, status: string | null, over: Record<string, unknown> = {}) => ({
  uid: `u${number}`, number, title: `Tarefa ${number}`, description: null, status, links: [], createdAt: em(12, "11:00"), updatedAt: em(22, "10:00"), closedAt: null, question: null, wait: null, ...over,
});

const modulo = async () => {
  const mod: any = await import("../../src/server/quadro").catch(() => ({}));
  expect(typeof mod.quadro, "src/server/quadro.ts exporta quadro").toBe("function");
  return mod.quadro as (db: any, periodo: string, agora: Date) => any;
};
async function cena(items: unknown[], prepara: (dir: string) => void = () => {}) {
  const dir = tmp();
  prepara(dir);
  const metade = Math.ceil(items.length / 2);
  const pages = { "bot-a": { "": { items: items.slice(0, metade) } }, "bot-b": { "": { items: items.slice(metade) } } };
  return ingest(config(dir, { orca_bin: orcaStub(dir, "orca", pages) }));
}
/** número da tarefa → coluna e cartão */
const lugares = (q: any) => new Map<number, any>(q.colunas.flatMap((c: any) => c.cartoes.map((k: any) => [k.numero, { coluna: c.id, ...k }])));
const coluna = (q: any, id: string) => q.colunas.find((c: any) => c.id === id);

const FALHA = "O teste não passou porque faltou uma coluna na tabela.";
const CASOS: [string, any, Record<string, unknown> | null][] = [
  ["concluída, na hora em que terminou", item(1, "done", { closedAt: em(22, "09:30") }), { coluna: "concluida", estado: { codigo: "concluido", texto: "Concluída" }, desde: iso(em(22, "09:30")), motivo: null }],
  ["concluída vale mesmo com um despacho que ficou aberto", item(2, "done", { closedAt: em(22, "09:00"), links: [despacho("d2", "working", em(22, "08:00"), null)] }), { coluna: "concluida" }],
  ["alguém trabalhando: em andamento, desde o início do despacho", item(3, "in_progress", { links: [despacho("d3a", "failed", em(22, "07:00"), em(22, "08:00"), FALHA), despacho("d3b", "working", em(22, "09:00"), null)] }), { coluna: "andamento", estado: { codigo: "andamento", texto: "Em andamento" }, desde: iso(em(22, "09:00")), motivo: null, relato: null }],
  ["a última tentativa falhou e ninguém trabalha: com erro", item(4, "in_progress", { links: [despacho("d4", "failed", em(22, "11:00"), em(22, "12:00"), FALHA)] }), { coluna: "erro", estado: { codigo: "falhou", texto: "Com erro" }, desde: iso(em(22, "12:00")), motivo: "A última tentativa falhou", relato: FALHA }],
  ["a última tentativa foi parada: com erro", item(5, "in_progress", { links: [despacho("d5", "stopped", em(22, "11:00"), em(22, "11:30"))] }), { coluna: "erro", motivo: "A última tentativa foi parada antes de terminar", relato: null }],
  ["a falha antiga não conta: vale a última tentativa, e sem ninguém volta para a fila", item(6, "in_progress", { links: [despacho("d6b", "completed", em(22, "09:00"), em(22, "09:40")), despacho("d6a", "failed", em(22, "07:00"), em(22, "08:00"), FALHA)] }), { coluna: "planejada", estado: { codigo: "criado", texto: "Planejada" }, motivo: "Uma etapa terminou. A próxima está na fila.", relato: null }],
  ["marcada em andamento e sem ninguém, nunca começada: planejada, sem inventar etapa", item(7, "in_progress"), { coluna: "planejada", estado: { codigo: "criado", texto: "Planejada" }, motivo: null, workers: 0, desde: iso(em(22, "10:00")) }],
  ["espera o dono, com a versão curta da pergunta", item(8, "needs_you", { question: { eventId: "e1", text: "Pergunta comprida, com todos os detalhes.", gist: "Posso publicar?", decisions: [] } }), { coluna: "esperando", estado: { codigo: "esperando", texto: "Esperando você" }, esperaVoce: true, motivo: "Posso publicar?" }],
  ["sem versão curta, vale a pergunta inteira", item(9, "needs_you", { question: { eventId: "e2", text: "Qual das duas cores?", decisions: [] } }), { coluna: "esperando", esperaVoce: true, motivo: "Qual das duas cores?" }],
  ["a pergunta ao dono vence quem trabalha: nunca se esconde", item(10, "needs_you", { links: [despacho("d10", "working", em(22, "09:00"), null)], question: { eventId: "e3", text: "Apago?", gist: "Apago?", decisions: [] } }), { coluna: "esperando", esperaVoce: true }],
  ["espera outra coisa, com o que espera", item(11, "waiting", { wait: { text: "A resposta do outro bot", at: em(22, "09:00") } }), { coluna: "esperando", estado: { codigo: "esperando", texto: "Esperando" }, esperaVoce: false, motivo: "A resposta do outro bot" }],
  ["espera outra coisa com alguém trabalhando: em andamento", item(12, "waiting", { links: [despacho("d12", "working", em(22, "09:00"), null)], wait: { text: "O fim da etapa", at: em(22, "08:30") } }), { coluna: "andamento", estado: { codigo: "andamento", texto: "Em andamento" }, motivo: "O fim da etapa" }],
  ["planejada", item(13, "planned"), { coluna: "planejada", estado: { codigo: "criado", texto: "Planejada" }, motivo: null, relato: null, desde: iso(em(22, "10:00")) }],
  ["voltou à fila depois de uma falha: planejada, e diz", item(14, "planned", { links: [despacho("d14", "stopped", em(22, "07:00"), em(22, "08:00"))] }), { coluna: "planejada", motivo: "A última tentativa foi parada antes de terminar" }],
  ["situação que o painel não conhece não some do quadro", item(15, "bloqueada"), { coluna: "planejada", motivo: "O Orca não informou a situação" }],
  ["situação ausente não some do quadro", item(16, null), { coluna: "planejada", motivo: "O Orca não informou a situação" }],
  ["cancelada fica fora", item(17, "canceled", { closedAt: em(22, "09:00") }), null],
];

test("QD-1 cada tarefa cai na coluna certa, com o estado e o motivo; e nenhuma aparece duas vezes nem some", async () => {
  const quadro = await modulo();
  const { db } = await cena(CASOS.map(([, i]) => i));
  const q = quadro(db, "semana", AGORA);
  expect(q.colunas.map((c: any) => [c.id, c.nome])).toEqual([["planejada", "Planejada"], ["andamento", "Em andamento"], ["esperando", "Esperando"], ["erro", "Com erro"], ["concluida", "Concluída"]]);
  const onde = lugares(q);
  for (const [nome, i, quer] of CASOS) {
    if (quer) expect(onde.get(i.number), nome).toMatchObject({ titulo: i.title, bot: i.number <= 9 ? "bot-a" : "bot-b", ...quer });
    else expect(onde.has(i.number), nome).toBe(false);
  }
  const numeros = q.colunas.flatMap((c: any) => c.cartoes.map((k: any) => k.numero));
  expect(new Set(numeros).size).toBe(numeros.length);
  expect(q.total).toBe(CASOS.length);
  expect(q.canceladas).toBe(1);
  expect(q.colunas.reduce((s: number, c: any) => s + c.total, 0) + q.canceladas + q.concluidasFora).toBe(q.total);
});

test("QD-2 as concluídas seguem o período, vêm todas e se comparam com o mesmo trecho anterior", async () => {
  const quadro = await modulo();
  const fim = (n: number, closedAt: number) => item(n, "done", { closedAt, createdAt: em(20, "08:00", 10) });
  const { db } = await cena([
    ...Array.from({ length: 15 }, (_, i) => fim(100 + i, em(22, "08:00") + i * 60_000)),
    fim(1, em(22, "00:00")), // primeiro instante de hoje
    fim(2, em(21, "23:59")), // ontem, depois das 19h: fora da comparação do dia
    fim(3, em(21, "18:00")), // ontem, antes das 19h
    fim(4, em(15, "10:00")), // semana anterior, no mesmo trecho
    fim(5, em(18, "10:00")), // semana anterior, depois do trecho
    fim(6, em(5, "10:00", 11)), // mês anterior
    item(7, "planned"),
  ]);
  const de = (p: string) => {
    const q = quadro(db, p, AGORA);
    expect(q.colunas.reduce((s: number, c: any) => s + c.total, 0) + q.canceladas + q.concluidasFora, p).toBe(q.total);
    return [coluna(q, "concluida").total, q.concluidasFora, q.concluidasAntes];
  };
  expect(de("dia")).toEqual([16, 5, 1]);
  expect(de("semana")).toEqual([18, 3, 1]);
  expect(de("mes")).toEqual([20, 1, 1]);
  const { cartoes } = coluna(quadro(db, "dia", AGORA), "concluida");
  expect(cartoes.map((k: any) => k.numero), "as 16 do dia, da mais nova para a mais antiga").toEqual([114, 113, 112, 111, 110, 109, 108, 107, 106, 105, 104, 103, 102, 101, 100, 1]);
  for (const p of ["dia", "semana", "mes", "6meses"]) {
    const c = coluna(quadro(db, p, AGORA), "concluida");
    expect(c.cartoes.length, `${p}: um cartão para cada concluída que o total conta`).toBe(c.total);
  }
  expect(quadro(db, "semana", AGORA).periodo).toMatchObject({ chave: "semana" });
});

test("QD-3 sem tarefa antiga o bastante, não há comparação; sem tarefa nenhuma, o quadro vem vazio", async () => {
  const quadro = await modulo();
  const { db } = await cena([item(1, "done", { closedAt: em(22, "09:00"), createdAt: em(20, "08:00") })]);
  expect(quadro(db, "dia", AGORA).concluidasAntes, "a primeira tarefa é de anteontem").toBe(0);
  expect(quadro(db, "semana", AGORA).concluidasAntes, "a primeira tarefa é desta semana").toBeNull();
  const vazio = quadro((await cena([])).db, "semana", AGORA);
  expect(vazio).toMatchObject({ total: 0, canceladas: 0, concluidasFora: 0, concluidasAntes: null });
  expect(vazio.colunas.map((c: any) => [c.total, c.cartoes])).toEqual(Array(5).fill([0, []]));
});

test("QD-4 quem espera o dono e quem tem alguém trabalhando vem antes; depois, o mais recente", async () => {
  const quadro = await modulo();
  const { db } = await cena([
    item(1, "waiting", { updatedAt: em(22, "18:00"), wait: { text: "x", at: 1 } }),
    item(2, "needs_you", { updatedAt: em(20, "10:00") }),
    item(3, "needs_you", { updatedAt: em(21, "10:00") }),
    item(4, "in_progress", { updatedAt: em(22, "18:55") }),
    item(5, "in_progress", { links: [despacho("a5", "working", em(22, "08:00"), null)] }),
    item(6, "in_progress", { links: [despacho("a6", "working", em(22, "09:00"), null)] }),
    item(7, "planned", { updatedAt: em(21, "10:00") }),
    item(8, "planned", { updatedAt: em(22, "10:00") }),
    item(9, "planned", { updatedAt: em(22, "10:00") }),
  ]);
  const q = quadro(db, "semana", AGORA);
  const ordem = (id: string) => coluna(q, id).cartoes.map((k: any) => k.numero);
  expect(ordem("esperando")).toEqual([3, 2, 1]);
  expect(ordem("andamento")).toEqual([6, 5, 4]);
  expect(ordem("planejada")).toEqual([9, 8, 7]);
});

test("QD-5 conta os workers que trabalham agora, e o custo é o da aba Tarefas", async () => {
  const quadro = await modulo();
  const M = "claude-sonnet-5-5";
  const { db } = await cena([item(1, "in_progress", { links: [despacho("ctx_a10", "working", em(22, "18:00"), null)] }), item(2, "planned")], (dir) => {
    const brief = (id: string) => `You are working inside Orca. You are a dispatched worker.\n... --task-id task_1 --dispatch-id ${id}`;
    // uma sessão despachada pela Orca, que chama outras; `escrita` é a última gravação do arquivo
    const sessao = (nome: string, id: string, inicio: string, escrita: string, chama: string[] = []) => {
      const t = (s: number) => iso(em(22, inicio) + s * 1000);
      const arq = join(dir, "claude", "p", `${nome}.jsonl`);
      writeLines(arq, [
        userRow(nome, t(0), brief(id)),
        ...chama.flatMap((alvo, i) => [
          { ...asstRow(nome, t(10 + i * 10), `${nome}-${i}`, M, 1, 1), message: { id: `${nome}-${i}`, model: M, content: [{ type: "tool_use", id: `${nome}-${i}`, name: "Bash", input: { command: "x" } }] } },
          { ...userRow(nome, t(12 + i * 10), "", i + 1), message: { role: "user", content: [{ type: "tool_result", tool_use_id: `${nome}-${i}`, content: `dispatchId=${alvo} taskId=task_1 runId=run_1 state=ready agent=claude` }] } },
        ]),
        asstRow(nome, t(60), `${nome}-x`, M, 5, 5),
      ]);
      utimesSync(arq, new Date(em(22, escrita)), new Date(em(22, escrita)));
    };
    // o supervisor chama três: w1 escreveu agora, w2 está calado há 2 h, w3 escreveu agora mas é juiz
    sessao("sup1", "ctx_a10", "16:00", "18:59", ["ctx_c10", "ctx_c20", "ctx_c30"]);
    sessao("w1", "ctx_c10", "16:01", "18:59");
    sessao("w2", "ctx_c20", "16:01", "17:00");
    sessao("w3", "ctx_c30", "16:01", "18:59");
  });
  db.raw.exec("UPDATE run SET role = 'judge' WHERE external_id = 'w3'");
  const q = quadro(db, "semana", AGORA);
  const [cartao] = coluna(q, "andamento").cartoes;
  const { execucoes, total } = tarefasComTotais(db).find((t) => t.numero === 1)!;
  expect(execucoes.length, "o despacho alcança o supervisor, os workers e o juiz").toBe(4);
  expect(cartao.workers, "só w1: o supervisor e o juiz não contam, e w2 está calado há 2 h").toBe(1);
  expect(cartao.total).toEqual(total);
  expect(coluna(q, "planejada").cartoes[0]).toMatchObject({ workers: 0, total: { calls: 0 } });
});

test("QD-8 a soma de uma tarefa parada não é refeita a cada leitura; quando um agente dela grava algo novo, ela acompanha", async () => {
  const quadro = await modulo();
  const M = "claude-sonnet-5-5";
  const { db } = await cena([item(1, "done", { closedAt: em(22, "18:00"), links: [despacho("ctx_a10", "completed", em(22, "16:00"), em(22, "17:00"))] }), item(2, "planned")], (dir) => {
    const t = (s: number) => iso(em(22, "16:00") + s * 1000);
    writeLines(join(dir, "claude", "p", "sup1.jsonl"), [
      userRow("sup1", t(0), "You are working inside Orca. You are a dispatched worker.\n... --task-id task_1 --dispatch-id ctx_a10"),
      asstRow("sup1", t(30), "m1", M, 5, 5),
      asstRow("sup1", t(60), "m2", M, 5, 5),
    ]);
  });
  let leituras = 0;
  const prepara = db.raw.prepare.bind(db.raw);
  db.raw.prepare = ((sql: string) => (/FROM usage/.test(sql) && leituras++, prepara(sql))) as typeof db.raw.prepare;
  const daTarefa = () => coluna(quadro(db, "dia", AGORA), "concluida").cartoes[0].total;
  const certo = () => tarefasComTotais(db).find((t) => t.numero === 1)!.total;
  const primeira = daTarefa();
  expect(primeira).toEqual(certo());
  expect(primeira.calls).toBe(2);
  leituras = 0;
  expect(daTarefa()).toEqual(primeira);
  expect(leituras, "nada mudou: a segunda leitura não soma de novo").toBe(0);

  // chega mais uma chamada do mesmo agente, mais tarde
  const colunas = (db.raw.prepare("SELECT name FROM pragma_table_info('usage') WHERE name NOT IN ('id', 'message_id')").all() as { name: string }[]).map((c) => c.name).join(", ");
  db.raw.exec(`INSERT INTO usage (message_id, ${colunas}) SELECT 'm3', ${colunas} FROM usage WHERE message_id = 'm2'`);
  db.raw.exec(`UPDATE run SET ended_at = '${iso(em(22, "16:05"))}' WHERE external_id = 'sup1'`);
  expect(daTarefa()).toEqual(certo());
  expect(daTarefa().calls).toBe(3);
});

test("QD-9 o Orca diz que alguém trabalha e não sobrou ninguém: o cartão conta a falha; com um agente vivo, ou com a sessão ainda não lida, não", async () => {
  const quadro = await modulo();
  const M = "claude-sonnet-5-5";
  const comDespacho = (n: number, ref: string) => item(n, "in_progress", { links: [despacho(ref, "working", em(22, "16:00"), null)] });
  const { db } = await cena([comDespacho(1, "ctx_a10"), comDespacho(2, "ctx_b20"), comDespacho(3, "ctx_c30")], (dir) => {
    // a última gravação diz se a sessão ainda dá sinal: uma calou há 2 h, a outra escreveu há 1 min; a terceira o painel não leu
    for (const [nome, ref, escrita] of [["calou", "ctx_a10", "17:00"], ["viva", "ctx_b20", "18:59"]] as const) {
      const arq = join(dir, "claude", "p", `${nome}.jsonl`);
      const t = (s: number) => iso(em(22, "16:00") + s * 1000);
      writeLines(arq, [
        userRow(nome, t(0), `You are working inside Orca. You are a dispatched worker.\n... --task-id task_1 --dispatch-id ${ref}`),
        { ...asstRow(nome, t(60), `${nome}-1`, M, 5, 5), message: { id: `${nome}-1`, model: M, content: [{ type: "tool_use", id: `${nome}-t`, name: "Bash", input: { command: "x" } }] } },
      ]);
      utimesSync(arq, new Date(em(22, escrita)), new Date(em(22, escrita)));
    }
  });
  const onde = lugares(quadro(db, "semana", AGORA));
  expect(onde.get(1)).toMatchObject({ coluna: "andamento", estado: { codigo: "sem-sinal", texto: "Sem ninguém agora" }, motivo: "O agente parou sem avisar.", workers: 0 });
  expect(onde.get(2)).toMatchObject({ coluna: "andamento", estado: { codigo: "andamento", texto: "Em andamento" }, motivo: null });
  expect(onde.get(3), "sessão ainda não lida: não dá para dizer que está vazia").toMatchObject({ coluna: "andamento", estado: { codigo: "andamento" }, motivo: null });
});

test("QD-6 segredo na pergunta, na espera ou no relato não chega ao quadro; estado antigo, sem os campos novos, também abre", async () => {
  const quadro = await modulo();
  const segredo = "sk-ant-api03-" + "a1B2c3D4".repeat(6);
  const { db } = await cena([
    item(1, "needs_you", { question: { eventId: "e", text: `uso ${segredo}?`, decisions: [] } }),
    item(2, "waiting", { wait: { text: `espera ${segredo}`, at: 1 } }),
    item(3, "in_progress", { links: [despacho("d3", "failed", em(22, "08:00"), em(22, "09:00"), `falhou com ${segredo}`)] }),
    item(4, "done", { closedAt: em(22, "09:00") }),
  ]);
  const texto = JSON.stringify(quadro(db, "semana", AGORA));
  expect(texto).toContain("falhou com");
  expect(texto).not.toContain(segredo);
  // estado gravado antes desta versão: sem closedAt, pergunta, espera nem motivo
  const { value } = db.raw.prepare("SELECT value FROM meta WHERE key = 'orca'").get() as { value: string };
  const antigo = JSON.parse(value, (k, v) => (["closedAt", "pergunta", "espera", "motivo"].includes(k) ? undefined : v));
  db.raw.prepare("UPDATE meta SET value = ? WHERE key = 'orca'").run(JSON.stringify(antigo));
  const onde = lugares(quadro(db, "semana", AGORA));
  expect(onde.get(1)).toMatchObject({ coluna: "esperando", esperaVoce: true, motivo: null });
  expect(onde.get(3)).toMatchObject({ coluna: "erro", motivo: "A última tentativa falhou", relato: null });
  expect(onde.get(4), "sem a hora do fim, vale a última mudança").toMatchObject({ coluna: "concluida", desde: iso(em(22, "10:00")) });
});

test("QD-7 a rota responde semana por padrão e recusa período que não existe", async () => {
  const caminho = "../../src/app/api/quadro/route";
  const rota: any = await import(caminho).catch(() => ({}));
  expect(typeof rota.GET, "src/app/api/quadro/route.ts exporta GET").toBe("function");
  const { db, dbPath } = (await cena([item(1, "planned"), item(2, "done", { closedAt: em(22, "09:00") })])) as any;
  vi.stubEnv("OBS_DB", dbPath ?? (db.raw.prepare("PRAGMA database_list").get() as { file: string }).file);
  const pede = async (q: string) => {
    const r: Response = await rota.GET(new Request(`http://127.0.0.1/api/quadro${q}`));
    return [r.status, r.status === 200 ? (await r.json()).periodo.chave : null];
  };
  expect(await pede("")).toEqual([200, "semana"]);
  for (const p of ["dia", "semana", "mes", "6meses"]) expect(await pede(`?periodo=${p}`)).toEqual([200, p]);
  for (const p of ["intervalo", "ano", "__proto__"]) expect(await pede(`?periodo=${p}`), p).toEqual([400, null]);
  vi.unstubAllEnvs();
});

test("QD-8 pontos e factory da spec só aparecem na planejada sem estimativa nem execução; nos outros casos, null", async () => {
  const quadro = await modulo();
  const registro = tmp();
  const desempenho = tmp();
  gravaSpec(registro, 9201, 1, specTexto({ tarefa: 9201, pontos: 8, factory: "Loja Aurora" }));
  gravaSpec(registro, 9202, 1, specTexto({ tarefa: 9202, pontos: 5, factory: "Loja Aurora" }));
  writeFileSync(join(desempenho, "desempenho.jsonl"), JSON.stringify({ fato: "estimativa", projeto: "loja-aurora", tarefa: 9202, hora: "2026-12-22T10:00:00-03:00", previsto_min: 30 }) + "\n");
  vi.stubEnv("FACTORY_SPECS_DIR", registro);
  vi.stubEnv("FABRICA_DESEMPENHO_DIR", desempenho);
  const { db } = await cena([item(9201, "planned"), item(9202, "planned"), item(9204, "planned")]);
  const onde = lugares(quadro(db, "semana", AGORA));
  expect(onde.get(9201), "sem estimativa nem execução: a ficha").toMatchObject({ coluna: "planejada", pontos: 8, factory: "Loja Aurora" });
  expect(onde.get(9202), "com estimativa que vale: null").toMatchObject({ coluna: "planejada", pontos: null, factory: null });
  expect(onde.get(9204), "sem spec registrada: null").toMatchObject({ coluna: "planejada", pontos: null, factory: null });
  vi.unstubAllEnvs();
});
