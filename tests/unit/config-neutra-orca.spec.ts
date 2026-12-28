// Folha config-neutra-orca (tarefa 278, parte 1): o Orca é opcional. Sem Orca instalado e sem nada lido antes, a ingestão grava
// `orca_ausente` (aviso neutro) e não `orca_error_since`. Só ENOENT (o programa não existe) é ausência: falha, permissão negada
// (EACCES) e demora mais de 10 s continuam como aviso de hoje. Quem já leu o Orca e o perdeu também continua com o aviso de hoje.
// Fixtures sintéticas: pastas temporárias e programas falsos. Contagem: ORCA-1..9 (9 testes); eval por prefixo: -t "ORCA-".
import { chmodSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { dashboard } from "../../src/server/dashboard";
import { openDb, type Db } from "../../src/server/db";
import { leitura } from "../../src/server/fontes";
import { loadConfig } from "../../src/server/config";
import { ingestAll } from "../../src/server/ingest";
import { config, tmp } from "./helpers";
import { orcaStub } from "./tarefas-fixture";

const AGORA = new Date("2026-12-25T12:00:00.000Z");
const T0 = "2026-12-25T11:00:00.000Z";

const meta = (db: Db, key: string): string | null => (db.raw.prepare("SELECT value FROM meta WHERE key = ?").get(key) as { value: string } | undefined)?.value ?? null;

/** Uma ingestão no mesmo banco, com o `orca_bin` dado (null desliga). */
async function ingere(db: Db, dir: string, orcaBin: string | null) {
  const cfg = loadConfig(config(dir, { orca_bin: orcaBin }));
  await ingestAll(db, cfg);
  return cfg;
}

/** Programa falso que sai com erro logo no primeiro comando. */
function programaComFalha(dir: string): string {
  const falha = join(dir, "orca-falha");
  writeFileSync(falha, "#!/usr/bin/env node\nprocess.stderr.write('boom'); process.exit(1);\n");
  chmodSync(falha, 0o755);
  return falha;
}

describe("config-neutra-orca: Orca opcional", () => {
  // Bordas (seis categorias): entrada = ORCA-7, ORCA-8; legado = ORCA-6; colisao = ORCA-2; tempo = ORCA-5; falha = ORCA-4, ORCA-9; real = n/a (dados inventados).

  test("ORCA-1 Orca não instalado e nunca lido: grava orca_ausente, sem orca_error_since, e sem aviso no alto", async () => {
    const dir = tmp();
    const db = openDb(join(dir, "obs.db"));
    const cfg = await ingere(db, dir, join(dir, "orca-que-nao-existe"));
    expect(meta(db, "orca_ausente")).not.toBeNull();
    expect(meta(db, "orca_error_since")).toBeNull();
    expect(dashboard(db, "semana", AGORA).leitura.orcaForaDesde).toBeNull();
    const l = leitura(db, cfg, AGORA);
    expect((l as unknown as { orcaAusente?: boolean }).orcaAusente).toBe(true);
    expect(l.situacao.tipo).not.toBe("orca");
  });

  test("ORCA-2 (colisao, guarda) Orca que já foi lido e some: aviso de hoje (orca_error_since), sem orca_ausente", async () => {
    const dir = tmp();
    const db = openDb(join(dir, "obs.db"));
    await ingere(db, dir, orcaStub(dir, "orca", null));
    expect(meta(db, "orca")).not.toBeNull();
    await ingere(db, dir, join(dir, "orca-sumiu"));
    expect(meta(db, "orca_error_since")).not.toBeNull();
    expect(meta(db, "orca_ausente")).toBeNull();
  });

  test("ORCA-3 quando o Orca volta, a leitura apaga as duas marcas e grava o estado", async () => {
    const dir = tmp();
    const db = openDb(join(dir, "obs.db"));
    await ingere(db, dir, join(dir, "orca"));
    expect(meta(db, "orca_ausente")).not.toBeNull();
    orcaStub(dir, "orca", null);
    await ingere(db, dir, join(dir, "orca"));
    expect(meta(db, "orca_ausente")).toBeNull();
    expect(meta(db, "orca_error_since")).toBeNull();
    expect(meta(db, "orca")).not.toBeNull();
  });

  test("ORCA-4 (falha, guarda) Orca que existe e sai com erro: aviso de hoje (orca_error_since), sem orca_ausente", async () => {
    const dir = tmp();
    const db = openDb(join(dir, "obs.db"));
    await ingere(db, dir, programaComFalha(dir));
    expect(meta(db, "orca_error_since")).not.toBeNull();
    expect(meta(db, "orca_ausente")).toBeNull();
  });

  test("ORCA-5 (tempo, guarda) Orca que existe e demora mais de 10 s: aviso de hoje, sem orca_ausente", async () => {
    const dir = tmp();
    const db = openDb(join(dir, "obs.db"));
    const lento = join(dir, "orca-lento");
    // 15 s de espera: o execFile de run() corta em 10 s (timeout: 10_000); o teste tem 30 s de limite (abaixo)
    writeFileSync(lento, "#!/usr/bin/env node\nsetTimeout(() => {}, 15000);\n");
    chmodSync(lento, 0o755);
    await ingere(db, dir, lento);
    expect(meta(db, "orca_error_since")).not.toBeNull();
    expect(meta(db, "orca_ausente")).toBeNull();
  }, 30_000);

  test("ORCA-6 banco antigo: orca_error_since gravado por ausência vira orca_ausente na primeira leitura", async () => {
    const dir = tmp();
    const db = openDb(join(dir, "obs.db"));
    db.raw.exec(`INSERT INTO meta VALUES ('orca_error_since', '${T0}')`);
    await ingere(db, dir, join(dir, "orca-que-nao-existe"));
    expect(meta(db, "orca_ausente")).not.toBeNull();
    expect(meta(db, "orca_error_since")).toBeNull();
  });

  test("ORCA-7 (entrada, guarda) orca_bin null: desligado, nenhuma marca", async () => {
    const dir = tmp();
    const db = openDb(join(dir, "obs.db"));
    await ingere(db, dir, null);
    expect(meta(db, "orca_ausente")).toBeNull();
    expect(meta(db, "orca_error_since")).toBeNull();
  });

  test("ORCA-8 caminho com ~ é expandido e, se não existe, vale como ausente", async () => {
    const dir = tmp();
    const db = openDb(join(dir, "obs.db"));
    const cfg = await ingere(db, dir, "~/orca-que-nao-existe-config-neutra");
    expect(cfg.orca_bin).toBe(join(homedir(), "orca-que-nao-existe-config-neutra"));
    expect(meta(db, "orca_ausente")).not.toBeNull();
    expect(meta(db, "orca_error_since")).toBeNull();
  });

  test("ORCA-9 (falha) programa que existe mas não tem permissão de execução (EACCES): aviso de hoje, sem orca_ausente", async () => {
    const dir = tmp();
    const db = openDb(join(dir, "obs.db"));
    const semPermissao = join(dir, "orca-sem-permissao");
    writeFileSync(semPermissao, "#!/usr/bin/env node\nconsole.log('{}');\n");
    chmodSync(semPermissao, 0o644);
    await ingere(db, dir, semPermissao);
    expect(meta(db, "orca_error_since")).not.toBeNull();
    expect(meta(db, "orca_ausente")).toBeNull();
  });
});
