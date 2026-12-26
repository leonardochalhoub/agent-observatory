// Apoio dos testes do comentário: um `orca` falso que só anota `orchestration send` (argv e entrada padrão) e sai com 1 se existir o arquivo `falha`.
// Nenhum bot é acordado: o Orca de verdade não é chamado nos testes. A cena reaproveita o mundo sintético de conversas-fixture (tarefa 77, bot "horta").
import { chmodSync, existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { vi } from "vitest";
import { loadConfig, type Config } from "../../src/server/config";
import { ingestAll } from "../../src/server/ingest";
import { mundo, tarefa } from "./conversas-fixture";
import { tmp } from "./helpers";

export interface Pedido {
  argv: string[];
  corpo: string;
}
export interface OrcaFalso {
  bin: string;
  pedidos(): Pedido[];
  falha(sim: boolean): void;
}

/** Um `orca` de mentira numa pasta, com o nome `orca` (o teste põe a pasta no PATH). */
export function orcaFalso(dir: string): OrcaFalso {
  const bin = join(dir, "orca");
  writeFileSync(
    bin,
    `#!/usr/bin/env node
const fs = require("node:fs");
const path = require("node:path");
const DIR = ${JSON.stringify(dir)};
let corpo = "";
try { corpo = fs.readFileSync(0, "utf8"); } catch { /* sem entrada padrão */ }
const n = fs.readdirSync(DIR).filter((f) => f.startsWith("pedido-")).length + 1;
fs.writeFileSync(path.join(DIR, "pedido-" + String(n).padStart(3, "0") + ".json"), JSON.stringify({ argv: process.argv.slice(2), corpo }));
process.exit(fs.existsSync(path.join(DIR, "falha")) ? 1 : 0);
`,
  );
  chmodSync(bin, 0o755);
  return {
    bin,
    pedidos: () =>
      readdirSync(dir)
        .filter((f) => f.startsWith("pedido-"))
        .sort()
        .map((f) => JSON.parse(readFileSync(join(dir, f), "utf8")) as Pedido),
    falha: (sim) => {
      const f = join(dir, "falha");
      if (sim) writeFileSync(f, "");
      else if (existsSync(f)) rmSync(f);
    },
  };
}

/**
 * A cena do comentário: o banco com a tarefa 77 lida do Orca falso de conversas-fixture, a pasta do painel (`OBS_AGILE`) e o PATH com o `orca` falso à frente.
 * A configuração da cena aponta `orca_bin` para `orca` (pelo PATH) e liga `avisar_bot`.
 */
export async function cenaDoComentario(bots: Record<string, string> = { "bot-inv-a": "horta" }) {
  // a tarefa 77 tem a criação (quando(77000)) e um comentário do Orca (quando(77001))
  const m = mundo([tarefa(77, 2)], bots);
  const db = m.banco();
  await ingestAll(db, m.cfg());
  // a conversa do Orca vai para o banco pela leitura das conversas (como em conversas.spec.ts)
  const { lerConversas } = await import("../../src/server/agile/conversas");
  await lerConversas(db, m.bin);
  const agile = tmp();
  const falso = orcaFalso(tmp());
  vi.stubEnv("OBS_AGILE", agile);
  vi.stubEnv("PORT", "4317");
  vi.stubEnv("PATH", `${falso.bin.replace(/\/orca$/, "")}:${process.env.PATH}`);
  const config: Config = { ...m.cfg(), orca_bin: "orca", avisar_bot: true };
  return { db, agile, falso, config, painel: join(agile, "painel.jsonl") };
}

/** Configuração de teste a partir do arquivo padrão, com as chaves dadas. */
export function configDe(over: Record<string, unknown>): Config {
  const dir = tmp();
  const path = join(dir, "observatory.json");
  writeFileSync(path, JSON.stringify({ port: 4317, claude_projects: join(dir, "claude"), codex_roots: [], factory_repos: [], orca_bin: "orca", orca_dados: null, timezone: "America/Sao_Paulo", max_body_bytes: 32768, billing_override: {}, nascimentos: null, ...over }));
  return loadConfig(path);
}
