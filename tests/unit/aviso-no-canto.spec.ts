// F63 aviso-no-canto: o alarme falso dos arquivos some, e o aviso diz o que houve. Dados inventados.
import { createHash } from "node:crypto";
import { chmodSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { chavesDosAvisos, podaFechadas, visiveis } from "../../src/components/avisos";
import { dashboard } from "../../src/server/dashboard";
import { ingestAll } from "../../src/server/ingest";
import { config, ingest, tmp } from "./helpers";

const AGORA = "2026-12-24T12:00:00.000Z";
const sha12 = (path: string) => createHash("sha256").update(path).digest("hex").slice(0, 12);
const LEITURA = { orcaForaDesde: "2026-12-22T21:00:00.000Z", arquivosComErro: 2, arquivos: ["aa11bb22cc33", "dd44ee55ff66"] };

describe("chaves dos avisos (pura)", () => {
  // um aviso por tipo: Orca, arquivos (uma chave com as marcas) e preço (uma chave com os modelos)
  test("AN-1 um aviso por tipo, na ordem Orca, arquivos e preço; as marcas e os modelos vão juntos na chave", () => {
    expect(chavesDosAvisos(LEITURA, ["claude-sonnet-5-6"], 640)).toEqual([
      "orca:2026-12-22T21:00:00.000Z",
      "arquivo:aa11bb22cc33,dd44ee55ff66",
      "preco:claude-sonnet-5-6",
    ]);
  });

  test("AN-2 fechado sai da lista; trocar um arquivo muda a chave e volta como problema novo; o que saiu da resposta sai do conjunto", () => {
    const chaves = chavesDosAvisos(LEITURA, [], 0);
    expect(visiveis(chaves, ["arquivo:aa11bb22cc33,dd44ee55ff66"])).toEqual(["orca:2026-12-22T21:00:00.000Z"]);
    const trocou = chavesDosAvisos({ ...LEITURA, arquivos: ["aa11bb22cc33", "ee77ff88aa99"] }, [], 0);
    expect(visiveis(trocou, ["arquivo:aa11bb22cc33,dd44ee55ff66"])).toEqual(["orca:2026-12-22T21:00:00.000Z", "arquivo:aa11bb22cc33,ee77ff88aa99"]);
    // a chave de arquivos sai da resposta (o problema acabou): sai do conjunto de fechados
    expect(podaFechadas(["arquivo:aa11bb22cc33,dd44ee55ff66", "preco:sumiu"], ["orca:2026-12-22T21:00:00.000Z"])).toEqual([]);
    expect(podaFechadas(["orca:2026-12-22T21:00:00.000Z"], chaves)).toEqual(["orca:2026-12-22T21:00:00.000Z"]);
  });

  test("AN-3 legado: sem `arquivos`, uma falha vira `arquivo:sem-marca`; sem nada, não há chave", () => {
    expect(chavesDosAvisos({ orcaForaDesde: null, arquivosComErro: 1 }, [], 0)).toEqual(["arquivo:sem-marca"]);
    expect(chavesDosAvisos({ orcaForaDesde: null, arquivosComErro: 0, arquivos: [] }, [], 0)).toEqual([]);
  });

  test("AN-4 custo sem preço e sem lista de modelos ainda tem um aviso", () => {
    expect(chavesDosAvisos({ orcaForaDesde: null, arquivosComErro: 0, arquivos: [] }, [], 3)).toEqual(["preco:sem-modelo"]);
  });
});

describe("falha de leitura e a API", () => {
  /** Uma pasta do Codex com um `rollout-…jsonl` sem permissão: a listagem acha, a leitura não abre (EACCES). */
  function casa() {
    const dir = tmp();
    const pasta = join(dir, "codex");
    mkdirSync(pasta, { recursive: true });
    const caminho = join(pasta, "rollout-pasta-inventada.jsonl");
    writeFileSync(caminho, "{}\n");
    chmodSync(caminho, 0o000);
    return { caminho, cfgPath: config(dir, { codex_roots: [pasta] }) };
  }

  test("AN-5 arquivo que existe e não abre: fica na lista como falha de leitura, com a marca e sem caminho", async () => {
    const { caminho, cfgPath } = casa();
    const { db, cfg } = await ingest(cfgPath);
    await ingestAll(db, cfg);
    const linhas = db.raw.prepare("SELECT line, reason FROM ingest_issue WHERE path = ?").all(caminho) as any[];
    expect(linhas).toEqual([expect.objectContaining({ line: 1, reason: expect.stringContaining("falha ao ler o arquivo") })]);
    const leitura = dashboard(db, "semana", AGORA).leitura;
    expect(leitura).toMatchObject({ arquivosComErro: 1, arquivos: [sha12(caminho)] });
    expect(JSON.stringify(leitura)).not.toContain(caminho);
    db.close();
  });

  test("AN-6 a linha de dado de número 7 do mesmo caminho não some junto com a falha de leitura", async () => {
    const { caminho, cfgPath } = casa();
    const { db, cfg } = await ingest(cfgPath);
    db.raw.prepare("INSERT INTO ingest_issue VALUES (?, 7, 'tipo desconhecido', 1)").run(caminho);
    await ingestAll(db, cfg);
    const restam = db.raw.prepare("SELECT line FROM ingest_issue WHERE path = ? ORDER BY line").all(caminho) as any[];
    expect(restam.map((r) => Number(r.line))).toContain(7);
    db.close();
  });

  test("AN-7 arquivo que deixa de existir sai da lista na passada seguinte; a resposta volta a zero", async () => {
    const { caminho, cfgPath } = casa();
    const { db, cfg } = await ingest(cfgPath);
    await ingestAll(db, cfg);
    expect((db.raw.prepare("SELECT count(*) AS n FROM ingest_issue WHERE path = ?").get(caminho) as any).n).toBe(1);
    rmSync(caminho, { recursive: true, force: true });
    await ingestAll(db, cfg);
    expect((db.raw.prepare("SELECT count(*) AS n FROM ingest_issue WHERE path = ?").get(caminho) as any).n).toBe(0);
    expect(dashboard(db, "semana", AGORA).leitura).toMatchObject({ arquivosComErro: 0, arquivos: [] });
    db.close();
  });

  test("AN-8 arquivo que some entre a lista e a leitura não deixa registro (ENOENT)", async () => {
    const dir = tmp();
    const sumido = join(dir, "nao-existe.jsonl");
    const { db, cfg } = await ingest(config(dir));
    await ingestAll(db, cfg, [{ id: "fake", files: () => [sumido], parseLine: () => [] }]);
    expect((db.raw.prepare("SELECT count(*) AS n FROM ingest_issue").get() as any).n).toBe(0);
    db.close();
  });
});
