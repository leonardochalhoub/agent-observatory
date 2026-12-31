import { readFileSync, writeFileSync } from "node:fs";
// CV: a conversa inteira de cada tarefa do Orca entra no painel, e depois só o que é novo. Fixture sintética: nenhum texto de verdade.
import { DatabaseSync } from "node:sqlite";
import { join } from "node:path";
import { afterEach, describe, expect, test, vi } from "vitest";
import { openDb, type Db } from "../../src/server/db";
import { ingestAll } from "../../src/server/ingest";
import { watch } from "../../src/server/watch";
import { gravaEpicoDaTarefa } from "../../src/server/painel-arquivo";
import { nomeDoAutor } from "../../src/lib/conversa";
import { define } from "../../src/lib/idioma";
import { BASE, bot, comenta, DONO, muda, mundo, ORCA, quando, tarefa, type Evento, type Tarefa } from "./conversas-fixture";
import { tmp } from "./helpers";

const mod = async () => {
  const m = await import("../../src/server/agile/conversas").catch(() => null);
  expect(m, "src/server/agile/conversas.ts existe").not.toBeNull();
  return m!;
};
const guardados = (db: Db, uid: string) => (db.raw.prepare("SELECT evento FROM item_evento WHERE item = ? ORDER BY ordem").all(uid) as { evento: string }[]).map((l) => l.evento);
const ids = (t: Tarefa) => t.events.map((e) => e.id);
/** O mundo com as tarefas já lidas (`meta.orca`), sem conversa nenhuma. */
async function cena(tarefas: Tarefa[], bots?: Record<string, string>) {
  const m = mundo(tarefas, bots);
  const db = m.banco();
  await ingestAll(db, m.cfg());
  return { m, db, ...(await mod()), rele: () => ingestAll(db, m.cfg()) };
}
const erros = () => vi.spyOn(console, "error").mockImplementation(() => {});
afterEach(() => vi.restoreAllMocks());

describe("CV leitura", () => {
  test("CV-1 a primeira volta traz tudo, inclusive além dos 50 que o Orca entrega por vez, da tarefa mexida há menos tempo para a mais antiga", async () => {
    const [curta, passa, longa] = [tarefa(3, 3), tarefa(51, 51), tarefa(333, 333, {}, 400_000, 7)];
    const { m, db, lerConversas } = await cena([curta, passa, longa]);
    expect(await lerConversas(db, m.bin)).toBe(true);
    for (const t of [curta, passa, longa]) expect(guardados(db, t.uid), `tarefa ${t.number}`).toEqual(ids(t));
    const paginas = (t: Tarefa) => Array.from({ length: Math.ceil(t.events.length / 50) }, (_, k) => (k === 0 ? `${t.number}` : `${t.number} --after ${t.events[k * 50 - 1]!.id}`));
    expect(m.lidos()).toEqual([...paginas(longa), ...paginas(passa), ...paginas(curta)]);
    const linha = db.raw.prepare("SELECT * FROM item_evento WHERE evento = 'e3001'").get();
    expect(linha).toEqual({ item: "u3", numero: 3, evento: "e3001", ordem: 3001, em: quando(3001), tipo: "commented", quem: "id-horta", dados: JSON.stringify({ text: "comentário 1 da 3" }) });
  });

  test("CV-2 depois, só o que é novo: sem novidade nenhum pedido, e com uma só a tarefa que mudou, de onde a cópia parou", async () => {
    const [a, b] = [tarefa(1, 4), tarefa(2, 60)];
    const { m, db, lerConversas, rele } = await cena([a, b]);
    await lerConversas(db, m.bin);
    const antes = m.lidos().length;
    await rele();
    expect(await lerConversas(db, m.bin), "nada novo").toBe(false);
    expect(m.lidos().slice(antes)).toEqual([]);
    m.muda((w) => w.tarefas[1]!.events.push(comenta(9_000, "chegou agora", DONO)));
    await rele();
    expect(await lerConversas(db, m.bin)).toBe(true);
    expect(m.lidos().slice(antes)).toEqual(["2 --after e2059"]);
    expect(guardados(db, "u2").at(-1)).toBe("e9000");
    expect(guardados(db, "u2")).toHaveLength(61);
  });

  test("CV-3 se o Orca falha no meio, o que já chegou fica, as outras tarefas entram, e a volta seguinte continua dali sem repetir", async () => {
    const [a, b] = [tarefa(1, 120), tarefa(2, 5)];
    const { m, db, lerConversas } = await cena([a, b]);
    m.muda((w) => (w.quebra = { contem: "bot item show 1 --json --after", vezes: 1 }));
    const falou = erros();
    expect(await lerConversas(db, m.bin)).toBe(true);
    expect(guardados(db, "u1")).toEqual(ids(a).slice(0, 50));
    expect(guardados(db, "u2")).toEqual(ids(b));
    expect(falou.mock.calls.flat().join(" ")).toMatch(/conversas: 1 não lidas/);
    expect(falou.mock.calls.flat().join(" "), "o log não leva caminho nem conteúdo").not.toMatch(/orca-dados|obs-eval|comentário|mentira/);
    const antes = m.lidos().length;
    expect(await lerConversas(db, m.bin)).toBe(true);
    expect(m.lidos().slice(antes)).toEqual(["1 --after e1049", "1 --after e1099"]);
    expect(guardados(db, "u1")).toEqual(ids(a));
  });

  test("CV-4 com o Orca fora do ar, a volta desiste na terceira falha em vez de tentar todas", async () => {
    const { m, db, lerConversas } = await cena(Array.from({ length: 9 }, (_, k) => tarefa(k + 1, 2)));
    m.muda((w) => (w.quebra = { contem: "item show", vezes: 99 }));
    erros();
    expect(await lerConversas(db, m.bin)).toBe(false);
    expect(m.lidos()).toHaveLength(3);
  });

  test("CV-5 o que o Orca anuncia e não entrega não vira pedido sem fim; tarefa sem último acontecimento não é lida; resposta de outra tarefa não entra", async () => {
    const [promete, antiga, trocada] = [tarefa(1, 2, { extra: { lastEventId: "e1999" } }), tarefa(2, 2, { extra: { lastEventId: null } }), tarefa(3, 2)];
    const { m, db, lerConversas, rele } = await cena([promete, antiga, trocada]);
    m.muda((w) => (w.trocaUid = "u3"));
    erros();
    await lerConversas(db, m.bin);
    await rele();
    await lerConversas(db, m.bin);
    expect(m.lidos().filter((l) => l.startsWith("1"))).toEqual(["1"]);
    expect(m.lidos().filter((l) => l.startsWith("2"))).toEqual([]);
    expect(guardados(db, "u3")).toEqual([]);
    expect(db.raw.prepare("SELECT count(*) AS n FROM item_evento WHERE item NOT IN ('u1')").get()).toEqual({ n: 0 });
  });

  test("CV-6 segredo num comentário não entra no banco", async () => {
    const segredo = "sk-ant-" + "a1B2c3D4e5F6g7H8";
    const { m, db, lerConversas, historia } = await cena([tarefa(1, 1, { events: [comenta(1000, `a chave é ${segredo}, guarde`)] })]);
    await lerConversas(db, m.bin);
    const { dados } = db.raw.prepare("SELECT dados FROM item_evento").get() as { dados: string };
    expect(dados).not.toContain(segredo);
    expect(JSON.stringify(historia(db, 1))).toMatch(/a chave é \[REDIGIDO:/);
  });
});

describe("CV a história que a tela recebe", () => {
  const pergunta = comenta(1003, "Quer regar hoje?\n1. Sim\n2. Não", bot("id-pomar"), {
    ask: { context: "A terra está seca.", questions: [{ prompt: "Quer regar hoje?", options: [{ label: "Sim" }, { label: "Sim, amanhã" }], recommended: 0 }, { prompt: "Com qual mangueira?", options: [{ label: "Azul" }, { label: "Verde" }] }] },
  });
  const eventos: Evento[] = [
    { id: "e1000", kind: "made", actor: bot("id-horta"), data: { title: "Regar as mudas", status: "planned" }, at: BASE },
    { id: "e1001", kind: "linked", actor: bot("id-horta"), data: { links: ["dispatch:ctx_um", "pr:horta/canteiro#7"], automations: ["a1"] }, at: BASE + 1000 },
    muda(1002, "planned", "in_progress"),
    pergunta,
    muda(1004, "in_progress", "needs_you", "esperando a resposta", ORCA),
    comenta(1005, "Quer regar hoje? → Sim, amanhã\nCom qual mangueira? → Azul", DONO, { answers: "e1003" }),
    { id: "e1006", kind: "wait_ended", actor: ORCA, data: { id: "w1", name: "espera", ending: {} }, at: BASE + 6000 },
    { id: "e1007", kind: "linked", actor: bot("id-horta"), data: { automations: ["a2"] }, at: BASE + 7000 },
    { id: "e1008", kind: "edited", actor: bot("id-horta"), data: { fields: { title: { from: "Regar", to: "Regar as mudas" }, description: { from: "texto longo de antes", to: "texto longo de depois" } } }, at: BASE + 8000 },
    comenta(1009, "", bot("id-sumiu"), { images: [{ name: "a.png", path: "/x", bytes: 1 }, { name: "b.png", path: "/y", bytes: 2 }] }),
    { id: "e1010", kind: "novidade_do_orca", actor: ORCA, data: { qualquer: 1 }, at: BASE + 10_000 },
  ];
  const pr = { ref: "horta/canteiro#7", number: 7, title: "Torneira nova", state: "merged", url: "https://exemplo.test/pull/7", checks: "x" };
  const alvo = () =>
    tarefa(12, 0, {
      title: "Regar as mudas", status: "done", events: eventos, updatedAt: BASE + 10_000,
      extra: {
        description: "As mudas novas.", doneMeans: "mudas em pé", closeNote: "regadas", closedAt: BASE + 9000, createdAt: BASE,
        links: [
          { kind: "dispatch", ref: "ctx_um", latest: "ctx_dois", title: "Primeira rega", state: "completed", startedAt: BASE, settledAt: BASE + 5000, pr },
          { kind: "pr", ref: "horta/canteiro#7", pr },
          { kind: "pr", ref: "horta/canteiro#8", pr: { ref: "horta/canteiro#8", number: 8, title: null, state: "open", url: "javascript:alert(1)" } },
          { kind: "pr", ref: "horta/canteiro#9", pr: null },
        ],
      },
    });

  test("CV-7 cada acontecimento chega pronto, com autor, hora, pergunta e opção escolhida; espera e automação ficam de fora", async () => {
    const { m, db, lerConversas, historia } = await cena([alvo()]);
    await lerConversas(db, m.bin);
    const h = historia(db, 12)!;
    const [horta, pomar, dono, orca, sumiu] = [{ tipo: "bot", nome: "horta" }, { tipo: "bot", nome: "pomar" }, { tipo: "dono", nome: null }, { tipo: "orca", nome: null }, { tipo: "bot", nome: null }];
    const e = (id: number, autor: unknown, resto: object) => ({ id: `e${id}`, em: new Date(eventos.find((x) => x.id === `e${id}`)!.at).toISOString(), autor, ...resto });
    expect(h.conversa.acontecimentos).toEqual([
      e(1000, horta, { tipo: "criada", estado: "planned" }),
      e(1001, horta, { tipo: "ligacao", alvo: "execucao", ref: "ctx_um", titulo: "Primeira rega" }),
      e(1001, horta, { tipo: "ligacao", alvo: "pr", ref: "horta/canteiro#7", titulo: "Torneira nova" }),
      e(1002, horta, { tipo: "situacao", de: "planned", para: "in_progress", nota: null }),
      e(1003, pomar, {
        tipo: "comentario", texto: "A terra está seca.", responde: null, imagens: 0,
        perguntas: [{ texto: "Quer regar hoje?", opcoes: ["Sim", "Sim, amanhã"], escolhida: 1 }, { texto: "Com qual mangueira?", opcoes: ["Azul", "Verde"], escolhida: 0 }],
      }),
      e(1004, orca, { tipo: "situacao", de: "in_progress", para: "needs_you", nota: "esperando a resposta" }),
      e(1005, dono, { tipo: "comentario", texto: "Quer regar hoje? → Sim, amanhã\nCom qual mangueira? → Azul", perguntas: [], responde: { id: "e1003", perguntas: ["Quer regar hoje?", "Com qual mangueira?"] }, imagens: 0 }),
      e(1008, horta, { tipo: "edicao", campo: "titulo", de: "Regar", para: "Regar as mudas" }),
      e(1008, horta, { tipo: "edicao", campo: "descricao", de: null, para: null }),
      e(1009, sumiu, { tipo: "comentario", texto: "", perguntas: [], responde: null, imagens: 2 }),
    ]);
    expect({ ...h, conversa: { ...h.conversa, acontecimentos: 0 } }).toEqual({
      numero: 12, titulo: "Regar as mudas", descricao: "As mudas novas.", prontoQuando: "mudas em pé", estado: "done", bot: "horta",
      criadaEm: quando(0), comecouEm: quando(1002), atualizadaEm: quando(10), terminadaEm: quando(9), notaFinal: "regadas", pergunta: null, espera: null,
      marcos: { pedida: quando(0), comecou: quando(0), esperandoVoce: null, esperando: null, ultimoSinal: quando(1009), concluida: quando(9), cancelada: null },
      prs: [{ ref: "horta/canteiro#7", numero: 7, titulo: "Torneira nova", estado: "merged", url: "https://exemplo.test/pull/7" }, { ref: "horta/canteiro#8", numero: 8, titulo: null, estado: "open", url: null }],
      conversa: { completa: true, comentarios: 3, doDono: 1, acontecimentos: 0 },
    });
  });

  test("CV-8 com uma pergunta só, a resposta pode ser só a opção; resposta livre não marca nenhuma", async () => {
    const faz = (n: number, resposta: string) => {
      const q = comenta(n * 100, "?", bot("id-horta"), { ask: { context: "", questions: [{ prompt: "Vai chover?", options: [{ label: "Sim" }, { label: "Não" }] }] } });
      return tarefa(n, 0, { events: [q, comenta(n * 100 + 1, resposta, DONO, { answers: q.id })] });
    };
    const { m, db, lerConversas, historia } = await cena([faz(1, "Não"), faz(2, "Vai chover? → Sim"), faz(3, "Não sei, olhe o céu"), faz(4, "Sim\nmas pouco")]);
    await lerConversas(db, m.bin);
    const escolhida = (n: number) => (historia(db, n)!.conversa.acontecimentos[0] as any).perguntas[0].escolhida;
    expect([1, 2, 3, 4].map(escolhida)).toEqual([1, 0, null, null]);
  });

  test("CV-9 enquanto a cópia não chega ao fim, a história diz que falta; e o nome do bot removido continua", async () => {
    const { m, db, lerConversas, historia, resumoDasConversas, rele } = await cena([tarefa(1, 3), tarefa(2, 2)]);
    expect(historia(db, 1)!.conversa).toEqual({ completa: false, comentarios: 0, doDono: 0, acontecimentos: [] });
    expect(resumoDasConversas(db)).toEqual({ tarefas: 2, comentarios: 0, faltam: 2 });
    await lerConversas(db, m.bin);
    expect(historia(db, 1)!.conversa.completa).toBe(true);
    expect(resumoDasConversas(db)).toEqual({ tarefas: 2, comentarios: 3, faltam: 0 });
    m.muda((w) => {
      delete w.bots["id-horta"];
      w.bots["id-nova"] = "horta";
      w.tarefas[0]!.events.push(comenta(1500, "mais um", bot("id-nova")));
    });
    await rele();
    expect(historia(db, 1)!.conversa.completa).toBe(false);
    expect(resumoDasConversas(db).faltam).toBe(1);
    expect((historia(db, 1)!.conversa.acontecimentos[1] as any).autor).toEqual({ tipo: "bot", nome: "horta" });
    expect(historia(db, 99)).toBeNull();
  });
});

describe("CV rotas", () => {
  test("CV-12 a tarefa com a conversa, 404 para número que o Orca nunca mostrou, 400 para o que não é número, e a contagem em /api/ingest", async () => {
    const { m, db, lerConversas, historia } = await cena([tarefa(1, 3), tarefa(2, 2)]);
    await lerConversas(db, m.bin);
    const { aquiMesmo } = await import("../../src/server/runtime");
    aquiMesmo(db);
    try {
      const caminho = "../../src/app/api/agile/historias/[n]/route";
      const rota: any = await import(caminho).catch(() => ({}));
      expect(typeof rota.GET, "src/app/api/agile/historias/[n]/route.ts exporta GET").toBe("function");
      const pede = async (n: string) => {
        const r: Response = await rota.GET(new Request(`http://127.0.0.1/api/agile/historias/${n}`), { params: Promise.resolve({ n }) });
        return [r.status, await r.json()];
      };
      expect(await pede("1")).toEqual([200, JSON.parse(JSON.stringify(historia(db, 1)))]);
      expect((await pede("99"))[0]).toBe(404);
      for (const n of ["x", "1x", "-1", "%2e%2e", "1".repeat(16)]) expect((await pede(n))[0], n).toBe(400);
      const ingestao: any = await import("../../src/app/api/ingest/route");
      expect((await (await ingestao.GET(new Request("http://127.0.0.1/api/ingest"))).json()).conversas).toEqual({ tarefas: 2, comentarios: 3, faltam: 0 });
    } finally {
      delete (globalThis as { observatory?: unknown }).observatory;
    }
  });
});

describe("CV banco", () => {
  test("CV-10 o banco da versão 7 ganha a tabela sem mexer em nada do que tem, e cada coluna nova diz o que guarda", () => {
    const path = join(tmp(), "obs.db");
    const antes = openDb(path);
    antes.raw.exec("INSERT INTO run (external_id, source) VALUES ('sintetica', 'claude-code'); INSERT INTO cursor VALUES ('/x/factory/runs.jsonl', 1, 9, 1, 9, 1, '{}', 'x', 0, 'fim', ''); INSERT INTO meta VALUES ('orca', '{}')");
    antes.raw.exec("DROP TABLE IF EXISTS item_evento; PRAGMA user_version = 7");
    antes.close();
    const agora = openDb(path);
    expect(agora.raw.prepare("PRAGMA user_version").get()).toEqual({ user_version: 9 });
    expect(agora.raw.prepare("SELECT external_id FROM run").all()).toEqual([{ external_id: "sintetica" }]);
    expect(agora.raw.prepare("SELECT size, tail FROM cursor").all(), "nenhuma fonte é relida").toEqual([{ size: 9, tail: "fim" }]);
    const { sql } = agora.raw.prepare("SELECT sql FROM sqlite_schema WHERE name = 'item_evento'").get() as { sql: string };
    agora.close();
    const linhas = sql.split("\n").map((l) => l.trim());
    expect(linhas[1], "a tabela diz o que guarda").toMatch(/^-- .{30,}/);
    const colunas = new DatabaseSync(path, { readOnly: true }).prepare("PRAGMA table_info(item_evento)").all() as { name: string; notnull: number }[];
    expect(colunas.map((c) => c.name)).toEqual(["item", "numero", "evento", "ordem", "em", "tipo", "quem", "dados"]);
    for (const c of colunas) {
      expect(c.notnull, c.name).toBe(1);
      expect(linhas.find((l) => l.startsWith(`${c.name} `)), `comentário de ${c.name}`).toMatch(/-- .{15,}$/);
    }
  });
});

describe("CV ao vivo", () => {
  const parar: (() => void)[] = [];
  afterEach(() => parar.splice(0).forEach((p) => p()));
  const espera = (ms: number) => new Promise((r) => setTimeout(r, ms));
  async function ate(pronto: () => boolean, ms: number) {
    const fim = Date.now() + ms;
    while (!pronto() && Date.now() < fim) await espera(25);
    return pronto();
  }

  test("CV-11 o comentário novo chega em segundos e avisa a tela; a leitura das conversas não segura a das tarefas", async () => {
    const m = mundo([tarefa(1, 2), ...Array.from({ length: 8 }, (_, k) => tarefa(k + 2, 2))]);
    m.muda((w) => (w.lento = 1_500));
    m.toca();
    const db = m.banco();
    const avisos: number[][] = [];
    parar.push(watch(db, m.cfg(), (x) => avisos.push(x), { scan: 200, orca: 600_000, aviso: 100 }));
    const situacao = () => {
      const v = (db.raw.prepare("SELECT value FROM meta WHERE key = 'orca'").get() as { value: string } | undefined)?.value;
      return v ? (JSON.parse(v).items as { uid: string; status: string }[]).find((i) => i.uid === "u1")?.status : undefined;
    };
    expect(await ate(() => m.lidos().length > 0, 20_000), "as conversas começam depois das tarefas").toBe(true);
    // a primeira volta das conversas leva 9 × 1,5 s: a situação nova não espera por ela
    m.muda((w) => (w.tarefas[0]!.status = "done"));
    m.toca();
    expect(await ate(() => situacao() === "done", 5_000), "a situação chega com as conversas ainda sendo lidas").toBe(true);
    expect(m.lidos().length, "as conversas ainda não acabaram").toBeLessThan(9);
    m.muda((w) => (w.lento = 0));
    const total = () => Number((db.raw.prepare("SELECT count(*) AS n FROM item_evento").get() as { n: number }).n);
    expect(await ate(() => total() === 18, 20_000), "todas entram").toBe(true);
    await espera(600);
    const antes = avisos.length;
    m.muda((w) => w.tarefas[0]!.events.push(comenta(1500, "terminei", DONO)));
    m.toca();
    expect(await ate(() => total() === 19, 5_000), "o comentário novo chega em segundos").toBe(true);
    expect(await ate(() => avisos.length > antes, 2_000), "a tela é avisada").toBe(true);
    expect(avisos.slice(antes).every((a) => a.length === 0), "aviso sem execução").toBe(true);
  }, 90_000);
});

// TRECHO para o fim de tests/unit/conversas.spec.ts (folha 3, item E: o acontecimento `mudanca` do painel).
// Usa o que o arquivo já tem: `cena`, `mod`, `tarefa`, `quando`, `comenta`, `tmp`, `afterEach`, `vi`, `describe`, `expect`, `test`.
// Acrescente também, no topo do arquivo: `import { writeFileSync } from "node:fs";` e `import { join } from "node:path";`.
// Números inventados: tarefa 3 ("Tarefa 3"), com a conversa: criada em 3000 s, comentários em 3001 e 3002 s (BASE + s segundos).
// BASE = 20/12/2026 12:00:00Z. Um instante "s" é BASE + s segundos: quando(3001) = 20/12 12:50:01Z.
// Épicos inventados: EP-7 "Aurora" (loja-aurora) no registro, EP-40 "Boreal pronto" (loja-aurora) no painel.

describe("CV mudança do painel (item E)", () => {
  let seqM = 0;
  /** Uma linha do painel (`painel.jsonl`), com o cabeçalho de todo tipo. */
  const linha = (o: Record<string, unknown>) => JSON.stringify({ v: 1, id: `p${++seqM}`, quem: "dono", ...o }) + "\n";
  /** Pasta do painel e do registro desta rodada: as duas linhas (painel e registro) que o teste pedir. */
  const pasta = (painel: string[], registro: string[] = []) => {
    const dir = tmp();
    writeFileSync(join(dir, "painel.jsonl"), painel.join(""));
    writeFileSync(join(dir, "factory.jsonl"), registro.join(""));
    vi.stubEnv("OBS_AGILE", dir);
  };
  const REGISTRO_EP7 = JSON.stringify({ tipo: "epico", chave: "EP-7", factory: "loja-aurora", nome: "Aurora", objetivo: "Vitrines", pronto_quando: "No ar", cor: "ocre" }) + "\n";
  const tipos = (acontecimentos: { tipo: string }[]) => acontecimentos.map((a) => a.tipo);
  const mudancas = (h: { conversa: { acontecimentos: any[] } } | null) => (h?.conversa.acontecimentos ?? []).filter((a) => a.tipo === "mudanca");

  afterEach(() => vi.unstubAllEnvs());
  /** A cena com a conversa do Orca já copiada para o banco: sem isto não há acontecimento dele para ordenar. */
  const lida = async () => {
    const c = await cena([tarefa(3, 3)]);
    await c.lerConversas(c.db, c.m.bin);
    return c;
  };

  test("CV-M1 (E) a mudança de pontos entra com autor dono, o id e a hora da linha, e o campo, o antes e o depois", async () => {
    // 3500 s depois de BASE = 12:58:20Z, depois de todos os acontecimentos da tarefa 3
    pasta([linha({ tipo: "pontos", tarefa: 3, valor: 5, antes: 3, depois: 5, em: quando(3500) })]);
    const { db, historia } = await lida();
    expect(mudancas(historia(db, 3))).toEqual([{ id: expect.any(String), em: quando(3500), autor: { tipo: "dono", nome: null }, tipo: "mudanca", campo: "pontos", de: "3", para: "5", daFactory: false }]);
  });

  test("CV-M2 (E) lugar: a mudança vai depois do último acontecimento do Orca com hora menor ou igual; a de 3001 s fica depois do comentário de 3001 s", async () => {
    // criada (3000), comentário (3001), comentário (3002): 3001 s é igual ao do comentário 3001, que conta (menor ou igual)
    pasta([linha({ tipo: "pontos", tarefa: 3, valor: 5, antes: 3, depois: 5, em: quando(3001) })]);
    const { db, historia } = await lida();
    expect(tipos(historia(db, 3)!.conversa.acontecimentos)).toEqual(["criada", "comentario", "mudanca", "comentario"]);
  });

  test("CV-M3 (E) lugar: antes de qualquer acontecimento do Orca, a mudança vai para o começo (suposição: sem anterior, começo)", async () => {
    // 2999 s é antes de tudo (criada em 3000 s)
    pasta([linha({ tipo: "pontos", tarefa: 3, valor: 5, antes: 3, depois: 5, em: quando(2999) })]);
    const { db, historia } = await lida();
    expect(tipos(historia(db, 3)!.conversa.acontecimentos)).toEqual(["mudanca", "criada", "comentario", "comentario"]);
  });

  test("CV-M4 (E) voltar ao da Factory (valor nulo): de é o que a tela mostrava (5), para é o da Factory (3), e daFactory vale", async () => {
    pasta([
      linha({ tipo: "pontos", tarefa: 3, valor: 5, antes: 3, depois: 5, em: quando(3500) }),
      linha({ tipo: "pontos", tarefa: 3, valor: null, antes: 5, depois: 3, em: quando(3600) }),
    ]);
    const { db, historia } = await lida();
    expect(mudancas(historia(db, 3)).map((a) => [a.de, a.para, a.daFactory])).toEqual([
      ["3", "5", false],
      ["5", "3", true],
    ]);
  });

  test("CV-M5 (E) pôs os pontos sem valor antes: de é nulo (a frase 'pôs os pontos em' sai do campo de nulo)", async () => {
    pasta([linha({ tipo: "pontos", tarefa: 3, valor: 5, antes: null, depois: 5, em: quando(3500) })]);
    const { db, historia } = await lida();
    expect(mudancas(historia(db, 3))).toEqual([expect.objectContaining({ campo: "pontos", de: null, para: "5", daFactory: false })]);
  });

  test("CV-M6 (E) épico: de e para são os nomes dos dois registros (o do registro e o do painel), e épico antes ausente é nulo", async () => {
    pasta(
      [
        linha({ tipo: "epico", chave: "EP-40", factory: "loja-aurora", nome: "Boreal pronto", objetivo: "", cor: "ardosia" }),
        linha({ tipo: "epico-da-tarefa", tarefa: 3, valor: "EP-40", antes: "EP-7", depois: "EP-40", em: quando(3500) }),
        linha({ tipo: "epico-da-tarefa", tarefa: 3, valor: "EP-40", antes: null, depois: "EP-40", em: quando(3600) }),
      ],
      [REGISTRO_EP7],
    );
    const { db, historia } = await lida();
    expect(mudancas(historia(db, 3)).map((a) => [a.campo, a.de, a.para])).toEqual([
      ["epico", "Aurora", "Boreal pronto"],
      ["epico", null, "Boreal pronto"],
    ]);
  });

  test("CV-M7 (E) épico que não existe mais: no lugar do nome sai a chave (de e para), e nada quebra", async () => {
    pasta([linha({ tipo: "epico-da-tarefa", tarefa: 3, valor: "EP-99", antes: "EP-98", depois: "EP-99", em: quando(3500) })]);
    const { db, historia } = await lida();
    expect(mudancas(historia(db, 3))).toEqual([expect.objectContaining({ campo: "epico", de: "EP-98", para: "EP-99" })]);
  });

  test("CV-M8 (E) a mudança não conta como comentário nem como fala do dono, a conversa segue completa, e a ordem dos do Orca não muda", async () => {
    const semPainel = await lida();
    const { historia } = semPainel;
    const antes = historia(semPainel.db, 3)!;
    pasta([linha({ tipo: "pontos", tarefa: 3, valor: 5, antes: 3, depois: 5, em: quando(3001) }), linha({ tipo: "epico-da-tarefa", tarefa: 3, valor: "EP-40", antes: null, depois: "EP-40", em: quando(3002) })]);
    const com = historia(semPainel.db, 3)!;
    expect(com.conversa.comentarios, "comentários: os 2 do Orca, sem contar a mudança").toBe(antes.conversa.comentarios);
    expect(com.conversa.doDono).toBe(antes.conversa.doDono);
    expect(com.conversa.completa).toBe(antes.conversa.completa);
    expect(com.conversa.acontecimentos.filter((a) => a.tipo !== "mudanca")).toEqual(antes.conversa.acontecimentos);
  });

  test("CV-M9 (B-1) a troca de épico que o agente grava sai com o autor bot, de nome Agente, na hora da linha", async () => {
    // o mesmo gravador do comando (quem "agente"); a hora é a da linha gravada, que o teste lê de volta
    pasta([], [REGISTRO_EP7]);
    gravaEpicoDaTarefa(3, "EP-40", "EP-7", "EP-40", "agente");
    const em = JSON.parse(readFileSync(join(process.env.OBS_AGILE!, "painel.jsonl"), "utf8").trim()).em;
    const { db, historia } = await lida();
    expect(mudancas(historia(db, 3))).toEqual([expect.objectContaining({ campo: "epico", em, autor: { tipo: "bot", nome: "Agente" } })]);
  });

  test("CV-M10 (B-2) a troca sem quem (linha antiga) e a com quem dono seguem com o autor dono, na ordem da linha", async () => {
    pasta(
      [
        linha({ quem: undefined, tipo: "epico-da-tarefa", tarefa: 3, valor: "EP-40", antes: "EP-7", depois: "EP-40", em: quando(3500) }),
        linha({ quem: "dono", tipo: "epico-da-tarefa", tarefa: 3, valor: "EP-7", antes: "EP-40", depois: "EP-7", em: quando(3600) }),
      ],
      [REGISTRO_EP7],
    );
    const { db, historia } = await lida();
    expect(mudancas(historia(db, 3)).map((a) => a.autor)).toEqual([{ tipo: "dono", nome: null }, { tipo: "dono", nome: null }]);
  });
});

describe("CV nome do autor do agente (item 566)", () => {
  afterEach(() => define("pt"));

  test("CV-M11 (B-2, colisao) o autor Agente sai como Agent em inglês e Agente em português; o bot de nome nulo segue Bot que saiu e não vira Agente", () => {
    define("en");
    expect(nomeDoAutor({ tipo: "bot", nome: "Agente" })).toBe("Agent");
    expect(nomeDoAutor({ tipo: "bot", nome: null })).toBe("Former bot");
    define("pt");
    expect(nomeDoAutor({ tipo: "bot", nome: "Agente" })).toBe("Agente");
    expect(nomeDoAutor({ tipo: "bot", nome: null })).toBe("Bot que saiu");
  });
});
