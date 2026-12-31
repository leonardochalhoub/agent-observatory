import { DatabaseSync } from "node:sqlite";
import { chmodSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { expected, expectMetric, fixtures, ingest, treeOf } from "../unit/helpers";
import { sleep, startServer } from "./server";

const links = (tree: any) => {
  const ext = new Map<number, string>(tree.nodes.map((n: any) => [n.id, n.externalId]));
  return tree.edges.map((e: any) => `${ext.get(e.from)}>${ext.get(e.to)}:${e.kind}`).sort();
};
const WANT = ["tree-bot-a>tree-bot-b:handoff", "tree-bot-a>tree-worker-wt:spawn"];

describe("Orca", () => {
  test("E-ORCA bot, chat e worker ligados; só os subcomandos de leitura; na falha, aviso e dados anteriores", async () => {
    const fx = fixtures();
    const bin = join(fx.dir, "bin", "orca");
    // sem orcaSessionId no worktree ps, o remetente do handoff só se acha pelos `bot chats`
    const stub = readFileSync(bin, "utf8");
    const noSession = stub.replace(/"agents":\[\{[^\]]*\}\]/g, '"agents":[]');
    expect(noSession).not.toBe(stub);
    writeFileSync(bin, noSession);
    const first = await ingest(fx.configPath);
    const tree = treeOf(first.db, "tree-bot-a");
    expect(links(tree)).toEqual(WANT);
    const kinds = Object.fromEntries(tree.nodes.map((n: any) => [n.externalId, n.kind]));
    expect([kinds["tree-bot-a"], kinds["tree-bot-b"]]).toEqual(["bot", "bot"]);
    expect(kinds["tree-worker-wt"]).not.toBe("bot");
    expectMetric(tree.total, expected.subtrees.executionTotals["tree-bot-a"], "tree-bot-a.total");
    first.db.close();

    const calls = readFileSync(`${bin}.log`, "utf8").trim().split("\n").map((l) => JSON.parse(l).join(" "));
    expect(calls).toContain("bot list --json");
    expect(calls).toContain("worktree ps --json");
    for (const bot of ["bot-a", "bot-b"]) expect(calls).toContain(`bot chats --bot ${bot} --json`);
    // F11: os itens (tarefas) também são leitura; worker-list (fim dos workers) também, com --cursor opcional
    for (const c of calls) expect(c).toMatch(/^(bot list --json|bot chats --bot bot-[ab] --json|bot item list --bot bot-[ab] --all --json --limit 100( --cursor \S+)?|worktree ps --json|repo list --json|orchestration worker-list --json --limit 100( --cursor \S+)?)$/);

    writeFileSync(bin, "#!/bin/sh\necho 'orca indisponivel (stub)' >&2\nexit 1\n");
    chmodSync(bin, 0o755);
    // R-21: o aviso só sai depois de 120 s sem resposta, e o relógio do teste é fixo: a 1ª falha entra 121 s antes dele
    const banco = new DatabaseSync(first.dbPath);
    banco.prepare("INSERT OR REPLACE INTO meta VALUES ('orca_error_since', ?)").run(new Date(Date.parse(expected.periods.now) - 121_000).toISOString());
    banco.close();
    const server = await startServer(fx.configPath, { dbPath: first.dbPath });
    try {
      await server.ready();
      const bot = (await server.runs()).get("tree-bot-a");
      expect(links(await server.json(`/api/runs/${bot.id}/tree`))).toEqual(WANT);
      // a ingestão de partida roda em segundo plano: o aviso pode demorar um ciclo
      const situacao = async () => (await server.json("/api/ingest")).leitura.situacao.tipo as string;
      for (let i = 0; i < 40 && (await situacao()) !== "orca"; i++) await sleep(500);
      expect(await situacao()).toBe("orca");
      expect(links(await server.json(`/api/runs/${bot.id}/tree`))).toEqual(WANT);
    } finally {
      await server.stop();
    }
  }, 120_000);
});
