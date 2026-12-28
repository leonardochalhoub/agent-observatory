// Os testes não tocam a pasta do registro real da Factory. Prova em duas partes: a variável que o vitest define aponta para uma pasta temporária,
// e gravar a ordem e a Revisão por ela não muda o registro real (o `factory.jsonl` tem o mesmo hash, e não nasceu um `painel.jsonl`).
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { expect, test } from "vitest";

const REAL = join(homedir(), ".local", "share", "factory", "agile");
const hash = (p: string): string | null => (existsSync(p) ? createHash("sha256").update(readFileSync(p)).digest("hex") : null);

test("T-1 (B-13) a pasta de OBS_AGILE nos testes é temporária, e não é a do registro real", () => {
  const dir = process.env.OBS_AGILE;
  expect(dir, "vitest.config.ts define OBS_AGILE para todo teste").toBeTruthy();
  expect(resolve(dir!).startsWith(resolve(tmpdir())), "a pasta fica dentro da temporária do sistema").toBe(true);
  expect(resolve(dir!) === resolve(REAL) || resolve(dir!).startsWith(resolve(REAL) + "/"), "não é a pasta real").toBe(false);
});

test("T-2 (B-13) gravar a ordem e a Revisão pela pasta de teste não muda o registro real", async () => {
  // antes de gravar, confere a pasta: se ela não for a temporária, o teste para aqui e não escreve nada no repositório
  expect(resolve(process.env.OBS_AGILE!).startsWith(resolve(tmpdir())), "OBS_AGILE é temporária").toBe(true);
  const antes = { registro: hash(join(REAL, "factory.jsonl")), painel: existsSync(join(REAL, "painel.jsonl")) };
  const mod: any = await import("../../src/server/painel-arquivo").catch(() => ({}));
  expect(typeof mod.gravaOrdem, "src/server/painel-arquivo.ts exporta gravaOrdem").toBe("function");
  mod.gravaOrdem({ topo: [101] }); // tarefas inventadas
  mod.gravaRevisao(101, true);
  expect(hash(join(REAL, "factory.jsonl"))).toBe(antes.registro);
  expect(existsSync(join(REAL, "painel.jsonl"))).toBe(antes.painel);
});
