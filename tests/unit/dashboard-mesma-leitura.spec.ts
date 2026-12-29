// Tarefa 380: o "Equivalente em API" (custo.nanoUsd) e o total do cartão "Tempo dos agentes" (origens.total.custoCentavos)
// saem da mesma leitura. Uma chamada de modelo que entra entre a primeira consulta de custo e a segunda não pode separar os dois.
// Dados inventados (Loja Aurora, Horta Verde e uma conversa sem factory): nenhum valor real.
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { afterEach, expect, test, vi } from "vitest";
import type { Db } from "../../src/server/db";
import { dashboard, PERIODOS, type Periodo } from "../../src/server/dashboard";
import { lerDeclaracao, SEM_FACTORY } from "../../src/server/factories";
import { asstRow, config, ingest, tmp, userRow, writeLines } from "./helpers";

const MIN = 60_000;
const MODEL = "claude-sonnet-5-5";
const AGORA = new Date("2026-12-22T22:00:00.000Z");
const NANO_POR_CENTAVO = 10_000_000;
const T = (min: number) => new Date(AGORA.getTime() - min * MIN).toISOString();

// todos os períodos do painel, e o intervalo de um dia (o de hoje, em São Paulo)
const CASOS: { periodo: Periodo | "intervalo"; custom?: { from: string; to: string } }[] = [
  ...PERIODOS.map((periodo) => ({ periodo })),
  { periodo: "intervalo", custom: { from: "2026-12-22", to: "2026-12-22" } },
];

afterEach(() => vi.unstubAllEnvs());

/** Duas lojas e uma conversa solta: a Aurora tem duas chamadas, a Horta duas, a conversa uma. */
async function cena() {
  const dir = tmp();
  writeFileSync(join(dir, "factories.yaml"), "- { id: aurora, nome: Loja Aurora, resumo: fixture, repos: [aurora-app] }\n- { id: horta, nome: Horta Verde, resumo: fixture, repos: [horta-app] }\n");
  vi.stubEnv("OBS_FACTORIES", join(dir, "factories.yaml"));
  vi.stubEnv("OBS_AGILE", dir);
  vi.stubEnv("FACTORY_SPECS_DIR", join(dir, "specs"));
  const sessao = (sid: string, cwd: string, chamadas: [number, number, number][]) =>
    [userRow(sid, T(chamadas[0]![0] + 1), "pedido sintético"), ...chamadas.map(([min, input, output], i) => asstRow(sid, T(min), `${sid}-${i}`, MODEL, input, output))].map((r) => ({ ...r, cwd }));
  writeLines(join(dir, "claude", "p", "aurora.jsonl"), sessao("aurora", "/tmp/loja-aurora/orca/workspaces/aurora-app/canteiro", [[40, 12_345, 678], [25, 9_876, 543]]));
  writeLines(join(dir, "claude", "p", "horta.jsonl"), sessao("horta", "/tmp/loja-aurora/orca/workspaces/horta-app/canteiro", [[50, 7_777, 333], [5, 2_468, 101]]));
  writeLines(join(dir, "claude", "p", "avulsa.jsonl"), sessao("avulsa", "/tmp/loja-aurora/avulsa", [[15, 3_000, 400]]));
  const { db, dbPath } = await ingest(config(dir));
  const execucao = (cwd: string) => (db.raw.prepare("SELECT id FROM run WHERE cwd = ?").get(cwd) as { id: number }).id;
  return { db, dbPath, aurora: execucao("/tmp/loja-aurora/orca/workspaces/aurora-app/canteiro") };
}

/** A chamada que entra no meio, gravada por outra conexão como o ingest faz: a leitura em curso não a vê. */
function gravaChamada(dbPath: string, execucao: number) {
  const outra = new DatabaseSync(dbPath);
  try {
    outra.exec("PRAGMA busy_timeout = 5000");
    outra.prepare(`INSERT INTO usage (source, message_id, run_id, provider, src_path, src_line, read_at, origins, ts, model, input, output, cache_write_short, cache_write_long, cache_read)
      VALUES ('claude-code', 'chamada-no-meio', ?, 'anthropic', 'entre-leituras.jsonl', 1, ?, '{}', ?, ?, 50001, 4097, 0, 0, 0)`)
      .run(execucao, T(1), T(1), MODEL);
  } finally {
    outra.close();
  }
}

/**
 * Põe a gravação logo depois da primeira consulta de custo do painel (`FROM usage WHERE ts >= ?`, a de `execucoesDoPeriodo`):
 * essa leitura já foi feita e a seguinte ainda não. `gravou()` diz se ela aconteceu; `retira()` devolve o banco ao normal.
 */
function gravaNoMeio(db: Db, aoLer: () => void) {
  const prepara = db.raw.prepare.bind(db.raw);
  let lida = false;
  db.raw.prepare = ((sql: string) => {
    const st = prepara(sql);
    if (lida || !sql.includes("FROM usage WHERE ts >= ?")) return st;
    const todas = st.all.bind(st);
    st.all = ((...args: any[]) => {
      const linhas = todas(...args);
      if (!lida) {
        lida = true;
        aoLer();
      }
      return linhas;
    }) as typeof st.all;
    return st;
  }) as typeof db.raw.prepare;
  return { gravou: () => lida, retira: () => delete (db.raw as { prepare?: unknown }).prepare };
}

/** Um recorte como a tela o mostra, em centavos: o Equivalente em API e o total do cartão. Sem chamada, o Equivalente é zero. */
const recorte = (r: any) => ({
  equivalente: r.custo.nanoUsd === null ? (r.execucoes.total === 0 ? 0 : null) : Math.round(r.custo.nanoUsd / NANO_POR_CENTAVO),
  cartao: r.origens.total.custoCentavos as number | null,
});

test.each(CASOS)("$periodo: o Equivalente em API e o total do Tempo dos agentes dão o mesmo valor, mesmo com chamada no meio", async ({ periodo, custom }) => {
  const { db, dbPath, aurora } = await cena();
  try {
    // como a rota chama: sem `dona`, que a própria conta lê
    const declaracao = lerDeclaracao();
    const rodar = (): any => dashboard(db, periodo, AGORA, declaracao, undefined, custom);
    const repouso = rodar();
    const ligada = gravaNoMeio(db, () => gravaChamada(dbPath, aurora));
    let meio: any;
    try {
      meio = rodar();
    } finally {
      ligada.retira();
    }
    const depois = rodar();
    expect(ligada.gravou(), "a chamada nova entrou entre as duas consultas de custo").toBe(true);
    // sem filtro: o Equivalente da página e o total do cartão
    const total = recorte(meio);
    expect(total.equivalente, "sem filtro: Equivalente em API x Tempo dos agentes").toBe(total.cartao);
    // com filtro de factory: cada factory com os números dela. "Sem factory" fica fora: o custo dela é o sem vínculo, que o cartão
    // só mostra na página toda, e essa diferença aparece mesmo sem chamada no meio (pendência à parte, não é a corrida)
    const factories = Object.keys(meio.porFactory).filter((id) => id !== SEM_FACTORY);
    for (const id of factories) {
      const f = recorte(meio.porFactory[id]);
      expect(f.equivalente, `factory ${id}: Equivalente em API x Tempo dos agentes`).toBe(f.cartao);
    }
    // e os números são os de uma das duas fotos do banco, não uma mistura das duas leituras
    const foto = (d: any) => JSON.stringify([recorte(d), ...factories.map((id) => recorte(d.porFactory[id]))]);
    expect([foto(repouso), foto(depois)], "os números misturam duas leituras").toContain(foto(meio));
  } finally {
    db.close();
  }
});
