// Apoio dos e2e do comentário, sem vitest (o Playwright não carrega vitest): um `orca` de mentira e o banco com a tarefa 77 semeada.
// O falso falha todas as leituras, então a ingestão mantém a semente do banco; só `orchestration send` é anotado (argv e entrada padrão),
// e sai com 1 se existir o arquivo `falha`. Nenhum bot é acordado. Textos inventados ("Loja Aurora", "Bot Inventado A").
import { chmodSync, readdirSync, readFileSync, rmSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { openDb } from "../../src/server/db";

export interface Pedido {
  argv: string[];
  corpo: string;
}

/** O item 77 como o Orca o entrega ao painel (`OrcaItem`), com o bot "Bot Inventado A". */
export const ITEM = {
  uid: "u77", number: 77, title: "Vitrine da Loja Aurora", description: null, status: "in_progress", bot: "Bot Inventado A",
  createdAt: "2026-12-23T12:00:00Z", updatedAt: "2026-12-23T13:00:00Z", closedAt: null, pergunta: null, espera: null,
  prontoQuando: null, notaFinal: null, ultimoEvento: "e1", prs: [], dispatches: [],
};

export function orcaDeTela(dir: string) {
  const bin = join(dir, "orca");
  writeFileSync(
    bin,
    `#!/usr/bin/env node
const fs = require("node:fs");
const path = require("node:path");
const DIR = ${JSON.stringify(dir)};
const argv = process.argv.slice(2);
// leituras falham: a ingestão mantém o último estado do banco
if (argv[0] !== "orchestration") process.exit(1);
let corpo = "";
try { corpo = fs.readFileSync(0, "utf8"); } catch { /* sem entrada padrão */ }
const n = fs.readdirSync(DIR).filter((f) => f.startsWith("pedido-")).length + 1;
fs.writeFileSync(path.join(DIR, "pedido-" + String(n).padStart(3, "0") + ".json"), JSON.stringify({ argv, corpo }));
process.exit(fs.existsSync(path.join(DIR, "falha")) ? 1 : 0);
`,
  );
  chmodSync(bin, 0o755);
  return {
    bin,
    pedidos: (): Pedido[] =>
      readdirSync(dir)
        .filter((f) => f.startsWith("pedido-"))
        .sort()
        .map((f) => JSON.parse(readFileSync(join(dir, f), "utf8")) as Pedido),
    falha(sim: boolean) {
      const f = join(dir, "falha");
      if (sim) writeFileSync(f, "");
      else if (existsSync(f)) rmSync(f);
    },
  };
}

/** O banco com o item 77 e um comentário do bot (a ordem 1), para conferir o lugar do comentário do dono. */
export function semeia(dbPath: string, comentarioDoBot: string): void {
  const db = openDb(dbPath);
  db.raw
    .prepare("INSERT INTO meta (key, value) VALUES ('orca', ?)")
    .run(JSON.stringify({ chats: {}, worktrees: [], items: [ITEM], bots: { "bot-inv-a": "Bot Inventado A" } }));
  db.raw
    .prepare("INSERT INTO item_evento (item, numero, evento, ordem, em, tipo, quem, dados) VALUES ('u77', 77, 'e1', 1, '2026-12-23T13:00:00Z', 'commented', 'bot-inv-a', ?)")
    .run(JSON.stringify({ text: comentarioDoBot }));
  db.raw.close();
}
