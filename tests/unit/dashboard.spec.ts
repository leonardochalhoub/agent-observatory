// F13a dashboard-numeros: os números do alto da página principal. Cada um bate com o FinOps ou com o registro da fábrica,
// a comparação usa o mesmo trecho do período anterior, e o que não dá para comparar diz por quê. Dados sintéticos.
import { join } from "node:path";
import { expect, test, vi } from "vitest";
import { finops } from "../../src/server/metrics";
import { asstRow, config, ingest, tmp, userRow, writeLines } from "./helpers";

// o vigia do runtime apagaria dados sintéticos: a rota roda com o banco aberto direto e o relógio fixo
vi.mock("../../src/server/runtime", async (importOriginal) => {
  const real: any = await importOriginal();
  const { openDb: abre } = await import("../../src/server/db");
  let db: any;
  return { ...real, now: () => new Date("2026-12-22T22:00:00.000Z"), reply: (make: any) => Response.json(make((db ??= abre(process.env.OBS_DB!)))) };
});

const MODELO = "claude-sonnet-5-5";
const AGORA = new Date("2026-12-22T19:00:00-03:00"); // terça-feira
const sp = (dia: number, hora: string) => new Date(`2026-12-${String(dia).padStart(2, "0")}T${hora}:00-03:00`).toISOString();

const modulo = async () => {
  const mod: any = await import("../../src/server/dashboard").catch(() => ({}));
  expect(typeof mod.dashboard, "src/server/dashboard.ts exporta dashboard").toBe("function");
  return mod.dashboard as (db: any, periodo: string, agora: Date) => any;
};

/** Uma sessão por chamada: [nome, início, tokens de saída, modelo]. Cada uma dura 10 minutos. */
async function cena(sessoes: [string, string, number, string?][], linhas: unknown[][] = []) {
  const dir = tmp();
  for (const [nome, inicio, saida, modelo] of sessoes) {
    const fim = new Date(Date.parse(inicio) + 600_000).toISOString();
    writeLines(join(dir, "claude", "p", `${nome}.jsonl`), [userRow(nome, inicio, "vai"), asstRow(nome, fim, `${nome}-a`, modelo ?? MODELO, 0, saida)]);
  }
  const factory_repos = linhas.map((l, i) => {
    writeLines(join(dir, `repo${i}`, "factory", "runs.jsonl"), l);
    return join(dir, `repo${i}`);
  });
  return ingest(config(dir, { factory_repos }));
}

// 16/11 é o primeiro dado; ontem uma sessão antes e outra depois das 19h; hoje duas
const SESSOES: [string, string, number][] = [
  ["antiga", "2026-11-16T10:00:00-03:00", 1000],
  ["passada", sp(15, "10:00"), 3000],
  ["passada-tarde", sp(16, "10:00"), 9000],
  ["ontem", sp(21, "10:00"), 1000],
  ["ontem-tarde", sp(21, "20:00"), 7000],
  ["hoje-1", sp(22, "09:00"), 1500],
  ["hoje-2", sp(22, "11:00"), 500],
];

test("DB-1 custo, execuções, tempo e chamadas sem preço são os mesmos do FinOps, nos quatro períodos", async () => {
  const dashboard = await modulo();
  const { db } = await cena([...SESSOES, ["sem-preco", sp(22, "12:00"), 100, "modelo-sem-preco"] as any]);
  for (const periodo of ["dia", "semana", "mes", "6meses"] as const) {
    const total = finops(db, { period: periodo, now: AGORA }).total;
    const d = dashboard(db, periodo, AGORA);
    expect([d.custo.nanoUsd, d.custo.semPreco, d.execucoes.total, d.tempo.ms], periodo).toEqual([total.nanoUsd, total.missing, total.agents, total.durationMs]);
    expect(d.periodo, periodo).toMatchObject({ chave: periodo, rotulo: finops(db, { period: periodo, now: AGORA }).range.label });
  }
  expect(dashboard(db, "dia", AGORA).custo).toMatchObject({ semPreco: 1, modelosSemPreco: ["modelo-sem-preco"] });
  db.close();
});

test("DB-2 a comparação usa o mesmo trecho: ontem só até as 19h, a semana passada só até terça às 19h", async () => {
  const dashboard = await modulo();
  const { db } = await cena(SESSOES);
  const dia = dashboard(db, "dia", AGORA);
  // hoje 2.000 tokens de saída em 2 sessões; ontem até as 19h, 1.000 em 1 (a das 20h fica fora)
  expect(dia.custo.nanoUsd).toBe(dia.custo.antes * 2);
  expect([dia.execucoes, dia.tempo]).toEqual([{ total: 2, antes: 1 }, { ms: 1_200_000, antes: 600_000 }]);
  expect(dia.anterior).toEqual({ de: sp(21, "00:00"), ate: sp(21, "19:00"), rotulo: "ontem" });
  expect(dia.semComparacao).toBeNull();
  // semana: 10.000 tokens desde segunda; na anterior, só a sessão de terça às 10h (3.000), sem a de quarta
  const semana = dashboard(db, "semana", AGORA);
  expect(semana.custo.nanoUsd * 3).toBe(semana.custo.antes * 10);
  expect([semana.execucoes, semana.anterior.rotulo]).toEqual([{ total: 4, antes: 1 }, "a semana anterior"]);
  db.close();
});

test("DB-3 sem dado no trecho anterior inteiro não há comparação, e o motivo vem escrito", async () => {
  const dashboard = await modulo();
  const { db } = await cena(SESSOES);
  for (const periodo of ["mes", "6meses"]) {
    const d = dashboard(db, periodo, AGORA);
    expect([d.anterior, d.custo.antes, d.execucoes.antes, d.tempo.antes, d.aceite.antes, d.semComparacao], periodo)
      .toEqual([null, null, null, null, null, "os dados começam em 16/11/2026"]);
  }
  db.close();
  const vazio = await cena([]);
  const d = dashboard(vazio.db, "semana", AGORA);
  expect([d.custo.nanoUsd, d.execucoes.total, d.tempo.ms, d.aceite.total, d.anterior, d.semComparacao]).toEqual([null, 0, null, 0, null, "ainda não há dados"]);
  vazio.db.close();
});

test("DB-4 aceite na 1ª tentativa: uma folha conta uma vez, na data da primeira tentativa dela", async () => {
  const dashboard = await modulo();
  const linha = (task_id: string, ts: string, accepted: boolean) => ({ task_id, started_at: new Date(Date.parse(ts) - 600_000).toISOString(), ts, executor: "claude", accepted, state: accepted ? "SETTLED" : "BLOCKED" });
  const { db } = await cena(SESSOES, [
    [
      linha("T-20261221-certa", sp(21, "10:00"), true),
      linha("T-20261221-refeita", sp(21, "11:00"), false),
      linha("T-20261221-refeita-c2", sp(21, "12:00"), true), // o segundo ciclo não apaga a primeira tentativa
      linha("T-20261221-refeita-c2-d", sp(21, "13:00"), true),
      linha("T-20261215-velha", sp(15, "10:00"), false), // primeira tentativa na semana passada
      linha("T-20261215-velha-v2", sp(22, "10:00"), true),
      linha("T-20261221-parte-b", sp(22, "11:00"), true), // `-b` é outra folha, não uma repetição
      linha("T-20261216-tarde", sp(16, "10:00"), true), // semana passada, depois do trecho comparado
    ],
    [linha("T-20261221-certa", sp(22, "12:00"), false)], // o mesmo nome noutro projeto é outra folha
  ]);
  expect(dashboard(db, "semana", AGORA).aceite).toEqual({ aceitas: 2, total: 4, antes: { aceitas: 0, total: 1 } });
  expect(dashboard(db, "dia", AGORA).aceite).toEqual({ aceitas: 1, total: 2, antes: { aceitas: 1, total: 2 } });
  db.close();
});

test("DB-5 a última leitura, o Orca fora do ar e os arquivos que não abriram", async () => {
  const dashboard = await modulo();
  const { db } = await cena(SESSOES);
  const antes = dashboard(db, "semana", AGORA).leitura;
  expect(antes).toEqual({ em: JSON.parse((db.raw.prepare("SELECT value FROM meta WHERE key = 'last_ingest'").get() as any).value).at, orcaForaDesde: null, arquivosComErro: 0, arquivos: [] });
  db.raw.exec("INSERT INTO ingest_issue VALUES ('a.jsonl', 1, 'falha ao ler o arquivo (EACCES)', 0), ('a.jsonl', 2, 'falha', 0), ('b.jsonl', 9, 'tipo desconhecido', 1)");
  db.raw.exec("INSERT INTO meta VALUES ('orca_error_since', '2026-12-22T21:00:00.000Z')");
  expect(dashboard(db, "semana", AGORA).leitura).toMatchObject({ orcaForaDesde: "2026-12-22T21:00:00.000Z", arquivosComErro: 1, arquivos: [expect.stringMatching(/^[0-9a-f]{12}$/)] });
  db.close();
});

// F69 leitura-em-resumo, R-21 / A-9: uma falha do Orca só vira aviso no Dashboard depois de 120 s; a hora é a da primeira falha
test("DB-6 o Orca fora do ar aparece no Dashboard só depois de 120 s, com a hora da 1ª falha", async () => {
  const dashboard = await modulo();
  const { db } = await cena(SESSOES);
  const primeira = new Date(AGORA.getTime() - 119_000).toISOString();
  db.raw.exec(`INSERT INTO meta VALUES ('orca_error_since', '${primeira}')`);
  expect(dashboard(db, "semana", AGORA).leitura.orcaForaDesde, "119 s: nada").toBeNull();
  db.raw.exec("DELETE FROM meta WHERE key = 'orca_error_since'");
  const de121 = new Date(AGORA.getTime() - 121_000).toISOString();
  db.raw.exec(`INSERT INTO meta VALUES ('orca_error_since', '${de121}')`);
  expect(dashboard(db, "semana", AGORA).leitura.orcaForaDesde, "121 s: aviso com a hora da 1ª falha").toBe(de121);
  db.close();
});

test("DB-6 GET /api/dashboard: semana por padrão, os períodos, e 400 no que não existe", async () => {
  const { db, dbPath } = await cena(SESSOES);
  db.close();
  process.env.OBS_DB = dbPath;
  const rota: any = await import("../../src/app/api/dashboard/route").catch(() => ({}));
  expect(typeof rota.GET, "src/app/api/dashboard/route.ts exporta GET").toBe("function");
  expect(((await import("../../src/server/dashboard")) as any).PERIODOS, "a lista que o quadro também usa").toEqual(["24h", "dia", "ontem", "semana", "mes", "6meses", "12meses", "geral"]);
  const get = async (qs: string) => {
    const r: Response = await rota.GET(new Request(`http://127.0.0.1/api/dashboard${qs}`));
    return [r.status, (await r.json())?.periodo?.chave ?? null];
  };
  expect(await get("")).toEqual([200, "semana"]);
  expect(await Promise.all(["dia", "semana", "mes", "6meses"].map((p) => get(`?periodo=${p}`)))).toEqual([[200, "dia"], [200, "semana"], [200, "mes"], [200, "6meses"]]);
  expect(await Promise.all(["?periodo=intervalo", "?periodo=ano", "?periodo=__proto__"].map(get))).toEqual([[400, null], [400, null], [400, null]]);
});
