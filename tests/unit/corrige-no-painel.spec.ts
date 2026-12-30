// Correção de folha no painel: uma linha do registro com `corrige` troca o resultado da linha que ela corrige, e não
// conta como folha, tentativa, etapa nem execução nova. Dados sintéticos: o projeto e as folhas são inventados.
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { contaDe, primeiraTentativa } from "../../src/server/dashboard";
import { estadosDe } from "../../src/server/estados";
import { ciclosDoMedidor } from "../../src/server/etapas";
import { config, ingest, tmp, writeLines } from "./helpers";

/** Um banco da ingestão com os registros dados (projeto → linhas do `factory/runs.jsonl`), lido como o painel lê. */
async function cena(projetos: Record<string, unknown[]>) {
  const dir = tmp();
  const factory_repos = Object.entries(projetos).map(([nome, linhas]) => {
    const repo = join(dir, nome);
    writeLines(join(repo, "factory", "runs.jsonl"), linhas);
    return repo;
  });
  const { db } = await ingest(config(dir, { factory_repos }));
  return db;
}
type Banco = Awaited<ReturnType<typeof cena>>;

const BASE = Date.parse("2026-12-30T10:00:00.000Z");
/** Hora sintética: minutos depois de 10:00 UTC do dia de teste. */
const hora = (minutos: number): string => new Date(BASE + minutos * 60_000).toISOString();
const PERIODO = { from: new Date(BASE - 86_400_000), to: new Date(BASE + 86_400_000) };

/** Uma tentativa no registro, sem correção: começa e termina em minutos e passa ou não no gate. */
const linha = (folha: string, comeco: number, fim: number, aceita: boolean, extra: Record<string, unknown> = {}) => ({
  task_id: folha,
  started_at: hora(comeco),
  ended_at: hora(fim),
  executor: "agente-teste",
  size: "XS",
  accepted: aceita,
  verify: aceita ? "PASS" : "REFUTED",
  state: aceita ? "SETTLED" : "BLOCKED",
  ...extra,
});

/** Uma correção: `corrige` é o início do alvo, e a hora de fim é a do alvo. */
const correcao = (folha: string, comecoDoAlvo: number, fim: number, aceita: boolean, extra: Record<string, unknown> = {}) => ({
  task_id: folha,
  corrige: hora(comecoDoAlvo),
  ended_at: hora(fim),
  accepted: aceita,
  notes: `correção de ${folha}`,
  ...extra,
});

/** Nome da folha → aceita na 1ª tentativa, como o cartão «Aceitas na 1ª tentativa». */
const aceitaNoCartao = (db: Banco) => Object.fromEntries(primeiraTentativa(db).map((f): [string, boolean] => [f.nome, f.aceita]));
/** Nome da folha → aceita, como a etapa do medidor. */
const etapasAceitas = (db: Banco) => Object.fromEntries(ciclosDoMedidor(db).map((c): [string, boolean] => [c.etapa.folha, c.etapa.aceita]));
/** As execuções da folha no registro da Fábrica (o executor de cada tentativa) e o estado de cada uma. */
function estadosDaFolha(db: Banco, folha: string) {
  const ids = (db.raw.prepare("SELECT id FROM run WHERE source = 'fabrica' AND task_id = ? AND role = 'executor' ORDER BY id").all(folha) as { id: number }[]).map((r) => r.id);
  return [...estadosDe(db, ids, { agora: BASE + 3_600_000, papel: new Map(), descendentes: new Map() }).values()];
}
/** Quantas execuções o banco tem. */
const execucoes = (db: Banco): number => Number((db.raw.prepare("SELECT count(*) AS n FROM run").get() as { n: number }).n);

describe("correção de folha no painel", () => {
  test("B-1 a linha com corrige troca o resultado do alvo no cartão, na lista, no estado e nas etapas", async () => {
    const f = "T-20261230-loja-aurora-1";
    const db = await cena({ "loja-aurora": [linha(f, 0, 10, false), correcao(f, 0, 10, true)] });
    expect(aceitaNoCartao(db)).toEqual({ [f]: true });
    expect(contaDe(primeiraTentativa(db), PERIODO)).toEqual({ aceitas: 1, total: 1 });
    expect(estadosDaFolha(db, f)).toMatchObject([{ codigo: "concluido" }]);
    expect(etapasAceitas(db)).toEqual({ [f]: true });
  });

  test("B-1 a correção não muda o total de folhas, de execuções nem de etapas", async () => {
    const f = "T-20261230-loja-aurora-2";
    const sem = await cena({ "loja-aurora": [linha(f, 0, 10, false)] });
    const com = await cena({ "loja-aurora": [linha(f, 0, 10, false), correcao(f, 0, 10, true)] });
    const totais = (db: Banco) => [primeiraTentativa(db).length, execucoes(db), ciclosDoMedidor(db).length];
    expect(totais(com)).toEqual(totais(sem));
  });

  test("B-2 vale a última correção do alvo; o desfazer volta a folha a não aceita, também no estado", async () => {
    const x = "T-20261230-loja-aurora-3";
    const y = "T-20261230-loja-aurora-4";
    const db = await cena({
      "loja-aurora": [
        linha(x, 0, 10, false),
        correcao(x, 0, 10, true, { notes: "x: aceita" }),
        correcao(x, 0, 10, false, { desfaz: true, notes: "x: desfeita" }),
        linha(y, 20, 30, false),
        correcao(y, 20, 30, true, { notes: "y: aceita" }),
        correcao(y, 20, 30, false, { desfaz: true, notes: "y: desfeita" }),
        correcao(y, 20, 30, true, { notes: "y: aceita de novo" }),
      ],
    });
    expect(aceitaNoCartao(db)).toEqual({ [x]: false, [y]: true });
    expect(estadosDaFolha(db, x)).toMatchObject([{ codigo: "falhou", motivo: "a tentativa não foi aceita" }]);
    expect(estadosDaFolha(db, y)).toMatchObject([{ codigo: "concluido" }]);
    expect(etapasAceitas(db)).toEqual({ [x]: false, [y]: true });
  });

  test("B-3 corrige sem alvo, ou que não é texto, é ignorada: não cria folha, tentativa nem etapa e não muda resultado", async () => {
    const ok = "T-20261230-loja-aurora-5";
    const orfa = "T-20261230-loja-aurora-6";
    const falha = "T-20261230-loja-aurora-7";
    const db = await cena({
      "loja-aurora": [
        linha(ok, 0, 10, true),
        correcao(orfa, 0, 10, true, { notes: "x: sem alvo" }),
        linha(falha, 20, 30, false),
        correcao(falha, 20, 30, true, { corrige: 42, notes: "corrige que não é texto" }),
      ],
    });
    expect(aceitaNoCartao(db)).toEqual({ [ok]: true, [falha]: false });
    expect(contaDe(primeiraTentativa(db), PERIODO)).toEqual({ aceitas: 1, total: 2 });
    expect(estadosDaFolha(db, orfa)).toEqual([]);
    expect(estadosDaFolha(db, falha)).toMatchObject([{ codigo: "falhou", motivo: "a tentativa não foi aceita" }]);
    expect(etapasAceitas(db)).toEqual({ [ok]: true, [falha]: false });
  });

  test("B-4 repetição -c2 corrigida para aceita: a folha segue não aceita na 1ª tentativa, que falhou de verdade", async () => {
    const f = "T-20261230-loja-aurora-8";
    const repeticao = `${f}-c2`;
    const db = await cena({
      "loja-aurora": [linha(f, 0, 10, false), linha(repeticao, 20, 30, false), correcao(repeticao, 20, 30, true, { notes: "repetição aceita" })],
    });
    expect(aceitaNoCartao(db)).toEqual({ [f]: false });
    expect(contaDe(primeiraTentativa(db), PERIODO)).toEqual({ aceitas: 0, total: 1 });
    expect(estadosDaFolha(db, f)).toMatchObject([{ codigo: "falhou" }]);
    expect(estadosDaFolha(db, repeticao)).toMatchObject([{ codigo: "concluido" }]);
    expect(etapasAceitas(db)).toEqual({ [f]: false, [repeticao]: true });
  });

  test("evento antigo, sem started_at no corpo, é corrigido pela execução e pela hora", async () => {
    const f = "T-20261230-loja-aurora-9";
    const antigo = { task_id: f, ended_at: hora(10), wall_s: 600, executor: "agente-teste", size: "XS", accepted: false, verify: "REFUTED", state: "BLOCKED" };
    const db = await cena({ "loja-aurora": [antigo, correcao(f, 0, 10, true, { notes: "antigo: aceita" })] });
    expect(aceitaNoCartao(db)).toEqual({ [f]: true });
    expect(estadosDaFolha(db, f)).toMatchObject([{ codigo: "concluido" }]);
    expect(etapasAceitas(db)).toEqual({ [f]: true });
  });
});
