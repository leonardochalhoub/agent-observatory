// F69 leitura-em-resumo (folha A): a linha de cada fonte de arquivo soma as partes; no Orca a linha conta só tarefas (R-9, A-4); os avisos agrupados por motivo, com
// no máximo dez exemplos e o efeito nos números (R-14, R-15, R-16, R-18, D2, D5 no que muda aqui). Dados inventados.
import { expect, test } from "vitest";
import { leitura } from "../../src/server/fontes";
import { loadConfig } from "../../src/server/config";
import { config, ingest, tmp } from "./helpers";

const T0 = "2026-12-22T21:00:00.000Z";
const AGORA = new Date(Date.parse(T0) + 10_000);

async function cena() {
  const dir = tmp();
  const { db } = await ingest(config(dir));
  db.raw.prepare("INSERT OR REPLACE INTO meta VALUES ('last_ingest', ?)").run(JSON.stringify({ at: T0, linesRead: 0 }));
  return { db, cfg: loadConfig(config(dir)) };
}

test("R-9 / A-4: a linha de cada fonte de arquivo soma as partes; no Orca a linha conta só tarefas; o total de arquivos soma as fontes de arquivo", async () => {
  const { db, cfg } = await cena();
  // Claude: duas sessões, 3 e 5 linhas, 100 e 200 bytes
  db.raw.exec(`INSERT INTO cursor (path, inode, size, mtime, offset, line, state, updated_at) VALUES
    ('/nao/existe/p/a.jsonl', 1, 100, ${Date.parse(T0)}, 100, 3, 'ok', '${T0}'),
    ('/nao/existe/p/b.jsonl', 2, 200, ${Date.parse(T0)}, 200, 5, 'ok', '${T0}')`);
  // Orca: duas tarefas, nenhuma conversa, uma pasta, e três acontecimentos de comentário em duas tarefas
  db.raw.prepare("INSERT INTO meta VALUES ('orca', ?)").run(JSON.stringify({
    items: [{ uid: "u1", number: 1, updatedAt: T0 }, { uid: "u2", number: 2, updatedAt: T0 }], chats: {}, worktrees: [{ path: "/nao/existe/wt" }],
  }));
  db.raw.exec(`INSERT INTO item_evento (item, numero, evento, ordem, em, tipo, quem, dados) VALUES
    ('u1', 1, 'e1', 1, '${T0}', 'commented', 'owner', '{}'), ('u1', 1, 'e2', 2, '${T0}', 'commented', 'bot', '{}'), ('u2', 2, 'e3', 3, '${T0}', 'commented', 'owner', '{}')`);

  const l = leitura(db, cfg, AGORA);
  const claude = l.fontes.find((f) => f.id === "claude")!;
  const orca = l.fontes.find((f) => f.id === "orca")!;
  expect(claude.partes.reduce((s, p) => s + p.quantos, 0)).toBe(2); // 2 sessões
  expect(claude.quantos).toBe(2);
  expect(orca.partes.map((p) => [p.id, p.quantos])).toEqual([["tarefas", 2], ["chats", 0], ["pastas", 1], ["comentarios", 3]]);
  expect(orca.quantos).toBe(2); // a linha do Orca conta só tarefas: 2, e não 2 + 0 + 1 + 3
  expect(l.total.linhas).toBe(8); // 3 + 5: só o que tem linha no arquivo
  expect(l.total.bytes).toBe(300); // 100 + 200: o Orca não tem bytes
  expect(l.total.arquivos).toBe(2); // soma das linhas das fontes de arquivo: Claude 2; o Orca fica fora
});

test("R-14 / A-6: 10 mil linhas de um tipo só e 3 pela metade viram duas linhas, cada uma com a quantidade", async () => {
  const { db, cfg } = await cena();
  const linhas = [];
  for (let i = 1; i <= 10_000; i++) linhas.push(`('/home/ana/.claude/projects/p/s${i % 50}.jsonl', ${i}, 'tipo desconhecido: tipo_x', 1)`);
  // o SQL aceita (path, line) únicos: 10 mil linhas distintas
  db.raw.exec(`INSERT INTO ingest_issue VALUES ${linhas.join(",")}`);
  db.raw.exec(`INSERT INTO ingest_issue VALUES ('/home/ana/.claude/projects/p/q.jsonl', 1, 'json inválido', 1), ('/home/ana/.claude/projects/p/q.jsonl', 2, 'json inválido', 1), ('/home/ana/.claude/projects/p/q.jsonl', 3, 'json inválido', 1)`);

  const l = leitura(db, cfg, AGORA);
  // a ordem entre os dois não é pedida: o que importa é o número de linhas de cada motivo
  expect(l.avisos.map((a) => [a.tipo, a.nome, a.linhas])).toEqual(expect.arrayContaining([
    ["novo", "tipo_x", 10_000],
    ["quebrada", null, 3],
  ]));
  expect(l.avisos).toHaveLength(2);
});

test("R-16 / A-6: o exemplo traz arquivo e linha, no máximo dez por motivo, e sem a pasta pessoal", async () => {
  const { db, cfg } = await cena();
  for (let i = 1; i <= 25; i++) db.raw.exec(`INSERT INTO ingest_issue VALUES ('/home/ana/.claude/projects/p/s${i}.jsonl', ${i}, 'tipo desconhecido: tipo_y', 1)`);
  const aviso = leitura(db, cfg, AGORA).avisos.find((a) => a.nome === "tipo_y")!;
  expect(aviso.exemplos).toHaveLength(10);
  expect(aviso.exemplos[0]).toEqual({ arquivo: expect.any(String), linha: expect.any(Number) });
  expect(JSON.stringify(aviso.exemplos)).not.toContain("/home/ana");
});

test("R-15 / D2: cada motivo diz se mexe nos números: consumo e arquivo que não abriu mexem; linha sem consumo não mexe; linha pela metade fica sem dado", async () => {
  const { db, cfg } = await cena();
  db.raw.exec(`INSERT INTO ingest_issue VALUES
    ('/home/ana/p/a.jsonl', 1, 'tipo desconhecido com consumo: tipo_c', 1),
    ('/home/ana/p/b.jsonl', 1, 'tipo desconhecido: tipo_s', 1),
    ('/home/ana/p/c.jsonl', 1, 'falha ao ler o arquivo (EACCES)', 0),
    ('/home/ana/p/d.jsonl', 1, 'json inválido', 1)`);
  const efeito = Object.fromEntries(leitura(db, cfg, AGORA).avisos.map((a) => [a.id, a.efeito]));
  expect(efeito).toEqual({
    "novo:tipo_s": "nao-mexe",
    "consumo:tipo_c": "mexe",
    "nao-abriu": "mexe",
    quebrada: "sem-dado", // a linha pela metade pode trazer tokens: o painel não sabe
  });
});

test("R-18 / A-7: com 10 mil avisos, a leitura inteira tem até 50 KB", async () => {
  const { db, cfg } = await cena();
  for (let i = 1; i <= 10_000; i++) db.raw.exec(`INSERT INTO ingest_issue VALUES ('/home/ana/p/s${i % 40}.jsonl', ${i}, 'tipo desconhecido: tipo_x', 1)`);
  const tamanho = Buffer.byteLength(JSON.stringify(leitura(db, cfg, AGORA)), "utf8");
  expect(tamanho).toBeLessThanOrEqual(50 * 1024);
});
