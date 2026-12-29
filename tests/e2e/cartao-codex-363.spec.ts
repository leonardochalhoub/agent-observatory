import { chmodSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, node, test } from "./app";
import { baixa, espia } from "./imagem";

const ESP = "agentspec:python:python-developer";
const DISPATCH = "ctx_ab12";
const at = (s: number) => new Date(Date.UTC(2026, 11, 26, 12, 59, s)).toISOString();

function cena(dir: string) {
  const sessions = join(dir, "codex", "sessions");
  mkdirSync(sessions, { recursive: true });
  const codex = (file: string, id: string, cwd: string, second: number, rows: unknown[]) =>
    writeFileSync(join(sessions, file), [
      { type: "session_meta", timestamp: at(second), payload: { session_id: id, cwd } },
      ...rows,
    ].map((row) => JSON.stringify(row) + "\n").join(""));

  codex("supervisor.jsonl", "codex-root-363", "/repo/synthetic", 1, [
    { type: "turn_context", timestamp: at(2), payload: { model: "gpt-6-luna", effort: "high" } },
    { type: "response_item", timestamp: at(3), payload: { type: "function_call", name: "shell", call_id: "ready", arguments: "{}" } },
    { type: "response_item", timestamp: at(4), payload: { type: "function_call_output", call_id: "ready", output: `dispatchId=${DISPATCH} state=ready` } },
  ]);
  const prompt = `You are working inside Orca. You are a dispatched worker.\norca_session_id: orca-synthetic\n--task-id task_synthetic --dispatch-id ${DISPATCH}\n=== TASK ===\nPapel: worker Luna | ${ESP}\nImplemente a tarefa sintética.`;
  codex("worker.jsonl", "codex-worker-363", "/tmp/cvg-wt-cartao-363", 5, [
    { type: "response_item", timestamp: at(5), payload: { type: "message", role: "user", content: [{ text: prompt }] } },
    { type: "turn_context", timestamp: at(6), payload: { model: "gpt-6-luna", effort: "high" } },
    { type: "token_usage_record", timestamp: at(7), payload: { response_id: "worker-cost", model: "gpt-6-luna", usage: { input_tokens: 1000, cached_input_tokens: 0, cache_write_input_tokens: 0, output_tokens: 100, total_tokens: 1100 } } },
    { type: "event_msg", timestamp: at(8), payload: { type: "task_started" } },
  ]);

  const birth = join(dir, "nascimentos.jsonl");
  writeFileSync(birth, [
    { papel: "supervisor", motor: "codex", sessao: "codex-root-363", nome: "Sol", especialista: "agentspec:architect:genai-architect", orca: "orca-synthetic" },
    { pasta: "/tmp/cvg-wt-cartao-363", papel: "executor", pai: "codex-root-363", esforco: "high" },
  ].map((row) => JSON.stringify(row) + "\n").join(""));

  // O servidor lê este stub pelo caminho normal de ingestão do Orca; a fixture chega ao banco antes da tela.
  const bin = join(dir, "bin", "orca-363");
  mkdirSync(join(dir, "bin"), { recursive: true });
  writeFileSync(bin, `#!/usr/bin/env node\nconst args = process.argv.slice(2);\nconst out = (result) => process.stdout.write(JSON.stringify({ok:true,result}) + "\\n");\nconst cmd = args.join(" ");\nif (cmd === "bot list --json") out({bots:[{id:"bot-synthetic",name:"bot-synthetic"}]});\nelse if (cmd === "bot chats --bot bot-synthetic --json") out({chats:[]});\nelse if (cmd === "worktree ps --json") out({worktrees:[]});\nelse if (args[0] === "bot" && args[1] === "item" && args[2] === "list") out({items:[{uid:"item-synthetic",number:363,title:"Tarefa sintética",links:[{kind:"dispatch",ref:"${DISPATCH}",title:"Cartão Codex",state:"working"}]}]});\nelse out({});\n`);
  chmodSync(bin, 0o755);
  const cfgPath = join(dir, "observatory.json");
  const cfg = JSON.parse(readFileSync(cfgPath, "utf8"));
  cfg.nascimentos = birth;
  cfg.orca_bin = join(dir, "bin", "orca");
  writeFileSync(cfgPath, JSON.stringify(cfg));
  // Replace only the generated synthetic command's script while preserving its executable mode.
  writeFileSync(cfg.orca_bin, readFileSync(bin, "utf8"));
}

test("C363-1: ingestão Codex mostra nome, especialista e título curto com altura e imagem", async ({ page, start }) => {
  const app = await start({ prepare: cena, env: { OBS_NOW: "2026-12-26T13:00:00.000Z" } });
  await espia(page);
  await page.goto(app.url(`/?run=${app.runId("codex-root-363")}`));
  const worker = node(page, "codex-worker-363");
  await expect(worker).toBeVisible();
  await worker.click();
  const card = page.getByTestId("agent-card");
  await expect(card).toBeVisible();
  await expect(card).toContainText("WORKER");
  await expect(card.getByTestId("agente-nome")).toHaveText("Luna");
  await expect(card).toContainText("python-developer");
  await expect(card).toContainText("Cartão Codex");
  const codexHeight = await card.evaluate((el) => el.getBoundingClientRect().height);

  await page.route("**/api/runs/*/tree", async (route) => {
    const tree = await (await route.fetch()).json();
    // o cartão lê o nome e a especialidade em fatosAgente, não no nó: o teste fornece a forma de um worker
    const nodes = tree.nodes.map((n: any) => n.externalId === "agent-tree-w2"
      ? { ...n, name: "Luna", specialist: ESP, especialista: ESP, catalogo: "AgentSpec", titulo: "Cartão Codex", hasChildren: false, fatosAgente: { ...n.fatosAgente, nome: "Luna", especialidade: ESP } }
      : n);
    await route.fulfill({ json: { ...tree, nodes } });
  });
  await page.goto(app.url(`/?run=${app.runId("tree-main")}`));
  const claude = node(page, "agent-tree-w2");
  await expect(claude).toContainText("Luna");
  await expect(claude).toContainText("python-developer");
  await expect(claude).toContainText("Cartão Codex");
  await claude.click();
  const claudeCard = page.getByTestId("agent-card");
  await expect(claudeCard).toBeVisible();
  await expect(claudeCard.getByTestId("agente-nome")).toHaveText("Luna");
  await expect(claudeCard).toContainText("python-developer");
  await expect(claudeCard).toContainText("Cartão Codex");
  const claudeHeight = await claudeCard.evaluate((el) => el.getBoundingClientRect().height);
  expect.soft(codexHeight, "o cartão Codex e a folha Claude equivalente têm altura idêntica").toBe(claudeHeight);

  await page.goto(app.url(`/?run=${app.runId("codex-root-363")}`));
  await node(page, "codex-worker-363").click();
  const { svg, png, nome } = await baixa(page, page.getByTestId("baixar-imagem"));
  expect(nome).toMatch(/\.png$/);
  expect(png.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a");
  expect(svg).toContain("Luna");
  expect(svg).toContain("python-developer");
  expect(svg).toContain("Cartão Codex");
});
