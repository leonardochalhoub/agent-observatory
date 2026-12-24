// supervisor-na-hora: a linha do registro de nascimento vale na leitura seguinte, sem esperar o `derive`; e a sessão
// aberta por despacho que ainda não se declarou é supervisor "abrindo", com aviso depois de 2 min. Dados inventados.
import { appendFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, test, vi } from "vitest";
import { EspecialistaLinha } from "../../src/components/AgentCard";
import { loadConfig } from "../../src/server/config";
import { openDb } from "../../src/server/db";
import { ingestAll } from "../../src/server/ingest";
import { listRuns, runTree } from "../../src/server/metrics";
import { listTraces } from "../../src/server/traces";
import { asstRow, config, tmp, userRow, writeLines } from "./helpers";

const chamadas = vi.hoisted(() => ({ n: 0, naHora: 0 }));
vi.mock("../../src/server/derive", async (importOriginal) => {
  const real: any = await importOriginal();
  // o `derive` caro, como no banco real: só com ele a leitura seguinte espera (quatro vezes a duração)
  const lento = (...a: any[]) => {
    chamadas.n++;
    for (const fim = Date.now() + 600; Date.now() < fim; );
    return real.derive(...a);
  };
  return { ...real, derive: lento, declaraNaHora: (...a: any[]) => (chamadas.naHora++, real.declaraNaHora?.(...a)) };
});
afterEach(() => vi.unstubAllEnvs());

const BASE = Date.UTC(2026, 11, 22, 12, 0, 0);
const at = (s: number) => new Date(BASE + s * 1000).toISOString();
const agora = (s: number) => vi.stubEnv("OBS_NOW", at(s));
const ESP = "agentspec:python:python-developer";
const PARADO = { deriveEvery: 3_600_000 };
const despacho = (tarefa = "faça") => `You are working inside Orca. You are a dispatched worker.\n--task-id task_1 --dispatch-id ctx_a1\n=== TASK ===\n${tarefa}`;
const linha = (sessao: string, over: object = {}) => JSON.stringify({ papel: "supervisor", sessao, especialista: ESP, pasta: "/r/s", pai: "bot", ...over }) + "\n";

function cena() {
  const dir = tmp();
  const nascimentos = join(dir, "nascimentos.jsonl");
  writeLines(nascimentos, []);
  const cfg = loadConfig(config(dir, { nascimentos }));
  const db = openDb(join(dir, "obs.db"));
  const sessao = (nome: string, texto: string) => writeLines(join(dir, "claude", "p", `${nome}.jsonl`), [userRow(nome, at(0), texto), asstRow(nome, at(1), `${nome}-1`, "claude-x", 1, 1)]);
  const ler = () => ingestAll(db, cfg, undefined, PARADO);
  const no = (nome: string) => {
    const id = listRuns(db).find((r) => r.externalId === nome)!.id;
    return runTree(db, id).nodes.find((n) => n.id === id)! as any;
  };
  const visto = (nome: string) => {
    const n = no(nome);
    return [n.papel, n.especialista, n.semEspecialista];
  };
  const trace = (nome: string) => listTraces(db).rows.find((t: any) => t.id === no(nome).id) as any;
  return { dir, nascimentos, db, sessao, ler, no, visto, trace };
}

describe("registro novo vale sem esperar o derive", () => {
  test("NH-1 a linha supervisor nova aparece na leitura seguinte, e o derive completo responde o mesmo", async () => {
    agora(10);
    const c = cena();
    c.sessao("sup", despacho());
    await c.ler();
    chamadas.n = 0;
    appendFileSync(c.nascimentos, linha("sup"));
    const rel = await c.ler();
    expect(chamadas.n, "a leitura não refez o derive").toBe(0);
    const n = c.no("sup");
    expect([n.papel, n.especialista, n.catalogo], "a declaração vale já").toEqual(["supervisor", ESP, "AgentSpec"]);
    expect(rel.runIds).toContain(n.id);
    await ingestAll(c.db, loadConfig(join(c.dir, "observatory.json")));
    expect(chamadas.n).toBe(1);
    const d = c.no("sup");
    expect([d.papel, d.especialista, d.catalogo]).toEqual(["supervisor", ESP, "AgentSpec"]);
  });

  test("NH-2 sessão que o painel ainda não leu recebe a declaração quando entra", async () => {
    agora(10);
    const c = cena();
    c.sessao("outra", "oi");
    await c.ler();
    chamadas.n = 0;
    appendFileSync(c.nascimentos, linha("sup"));
    await c.ler();
    c.sessao("sup", despacho());
    // uma execução nova: a leitura grava as linhas e, com o derive em espera ou não, a declaração já vale
    await c.ler();
    expect(c.visto("sup").slice(0, 2)).toEqual(["supervisor", ESP]);
  });

  test("NH-3 linha repetida vale uma vez; inválida, de /tmp ou de sessão desconhecida não muda nada", async () => {
    agora(10);
    const c = cena();
    c.sessao("sup", despacho());
    c.sessao("conversa", "oi");
    await c.ler();
    chamadas.n = 0;
    appendFileSync(c.nascimentos, "{quebrada\n" + linha("conversa", { pasta: "/tmp/x" }) + linha("ninguem") + linha("sup") + linha("sup"));
    await c.ler();
    expect(chamadas.n).toBe(0);
    expect(c.visto("sup").slice(0, 2)).toEqual(["supervisor", ESP]);
    expect(c.visto("conversa")).toEqual(["agente", null, "conversa direta, sem especialista"]);
  });
});

describe("custo com o derive em espera", () => {
  test("NH-9 a declaração na hora só roda quando há novidade no registro ou uma sessão nova", async () => {
    agora(10);
    const c = cena();
    c.sessao("sup", despacho());
    await c.ler();
    chamadas.naHora = 0;
    await c.ler();
    expect(chamadas.naHora, "nada novo").toBe(0);
    appendFileSync(c.nascimentos, linha("sup"));
    await c.ler();
    await c.ler();
    await c.ler();
    expect(chamadas.naHora, "uma vez por linha nova").toBe(1);
    c.sessao("nova", despacho());
    await c.ler();
    await c.ler();
    expect(chamadas.naHora, "uma vez por sessão nova").toBe(2);
  });
});

describe("despacho ainda sem declaração", () => {
  test("NH-4 conversa sem despacho continua conversa direta", async () => {
    agora(300);
    const c = cena();
    c.sessao("conversa", "oi");
    await c.ler();
    expect(c.visto("conversa")).toEqual(["agente", null, "conversa direta, sem especialista"]);
    expect(c.no("conversa").abertura).toBeNull();
  });

  test("NH-5 a 1min59 é supervisor abrindo; a 2min01, avisa que não disse a especialidade", async () => {
    agora(10);
    const c = cena();
    c.sessao("sup", despacho());
    await c.ler();
    agora(119);
    expect(c.visto("sup")).toEqual(["supervisor", null, "abrindo"]);
    expect(c.no("sup").abertura).toBe("abrindo");
    agora(121);
    expect(c.visto("sup")).toEqual(["supervisor", null, "abriu sem dizer a especialidade"]);
    expect(c.no("sup").abertura).toBe("sem-declaracao");
  });

  test("NH-6 sessão que acabou de entrar, com o derive em espera, já é supervisor abrindo", async () => {
    agora(10);
    const c = cena();
    c.sessao("conversa", "oi");
    await c.ler();
    // o derive custoso fica em espera
    c.sessao("sup", despacho());
    await c.ler();
    expect(c.visto("sup")).toEqual(["supervisor", null, "abrindo"]);
  });

  test("NH-7 com a linha Papel no pedido, o despacho já está declarado", async () => {
    agora(300);
    const c = cena();
    c.sessao("w", despacho(`Papel: worker Ana | ${ESP}; leia a definição`));
    await c.ler();
    expect(c.visto("w").slice(0, 2)).toEqual(["worker", ESP]);
    expect(c.no("w").abertura).toBeNull();
  });

  test("NH-8 o trace diz o mesmo, e o cartão pinta o aviso", async () => {
    agora(121);
    const c = cena();
    c.sessao("sup", despacho());
    await c.ler();
    const t = c.trace("sup");
    expect([t?.papel, t?.abertura]).toEqual(["supervisor", "sem-declaracao"]);
    const html = renderToStaticMarkup(createElement(EspecialistaLinha, { node: c.no("sup") }));
    expect(html).toContain('class="selo-warn"');
    expect(html).toContain("abriu sem dizer a especialidade");
  });
});
