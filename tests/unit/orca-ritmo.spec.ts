// OR: o quadro acompanha o Orca em segundos sem perguntar à toa. O arquivo de tarefas do Orca avisa que algo mudou;
// só então o painel pergunta as últimas tarefas dos bots ativos. Fixture sintética: `orca` de mentira, pasta de dados temporária.
import { chmodSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, test, vi } from "vitest";
import { loadConfig } from "../../src/server/config";
import { openDb } from "../../src/server/db";
import { watch } from "../../src/server/watch";
import { config, tmp } from "./helpers";

const conta = vi.hoisted(() => ({ derives: 0 }));
vi.mock("../../src/server/derive", async (real) => {
  const m = await real<typeof import("../../src/server/derive")>();
  return { ...m, derive: (...a: Parameters<typeof m.derive>) => (conta.derives++, m.derive(...a)) };
});
const ouvintes = vi.hoisted(() => new Set<(ids: number[]) => void>());
// banco sem nenhuma volta gravada: a leitura não está parada, e a rota manda só os avisos
vi.mock("@/server/runtime", () => ({ runtime: () => ({ listeners: ouvintes, db: { raw: { prepare: () => ({ get: () => undefined }) } } }) }));

const HORA = 3_600_000;
const item = (uid: string, number: number, status: string, idadeMs = 0) => ({
  uid, number, title: `Tarefa ${number}`, description: null, status, links: [],
  createdAt: Date.now() - 90 * 24 * HORA, updatedAt: Date.now() - idadeMs, closedAt: null,
});
const VELHO = 40 * 24 * HORA;

const parar: (() => void)[] = [];
afterEach(() => parar.splice(0).forEach((p) => p()));

/** `orca` de mentira: lê o mundo de um JSON a cada chamada e anota o que foi pedido. `lento` segura a leitura das tarefas do bot parado. */
function cena(every: { scan: number; orca: number; aviso: number }) {
  const dir = tmp();
  const dados = join(dir, "orca-dados");
  mkdirSync(dados);
  const [mundo, registro, lento, bin] = ["mundo.json", "pedidos.log", "lento", "orca"].map((n) => join(dir, n)) as [string, string, string, string];
  const itens: Record<string, ReturnType<typeof item>[]> = {
    ativo: [item("u1", 1, "in_progress"), item("u2", 2, "done", VELHO)],
    recente: [item("u3", 3, "done", HORA)],
    parado: [item("u4", 4, "done", VELHO), item("u5", 5, "canceled", VELHO)],
  };
  let worktrees: unknown[] = [];
  const grava = () => writeFileSync(mundo, JSON.stringify({ itens, worktrees }));
  grava();
  writeFileSync(registro, "");
  writeFileSync(
    bin,
    `#!/usr/bin/env node
const fs = require("node:fs");
const a = process.argv.slice(2);
const m = JSON.parse(fs.readFileSync(${JSON.stringify(mundo)}, "utf8"));
const bot = a[a.indexOf("--bot") + 1];
const diz = (result) => console.log(JSON.stringify({ ok: true, result }));
fs.appendFileSync(${JSON.stringify(registro)}, a.join(" ") + "\\n");
if (a[0] === "worktree") diz({ worktrees: m.worktrees });
else if (a[0] === "repo") diz({ repos: [] });
else if (a[1] === "list") diz({ bots: Object.keys(m.itens).map((name) => ({ name })) });
else if (a[1] === "chats") diz({ chats: [] });
else if (fs.existsSync(${JSON.stringify(lento)}) && bot === "parado") setTimeout(() => (fs.appendFileSync(${JSON.stringify(registro)}, "fim do lento\\n"), diz({ items: m.itens[bot] })), 6000);
else diz({ items: m.itens[bot] });
`,
  );
  chmodSync(bin, 0o755);
  let toques = 0;
  /** O Orca grava: o conteúdo é qualquer um, só o tamanho e o horário contam. */
  const toca = () => writeFileSync(join(dados, "bot-items.sqlite"), "x".repeat(++toques));
  toca();
  const cfg = loadConfig(config(dir, { orca_bin: bin, orca_dados: dados }));
  const db = openDb(join(dir, "obs.db"));
  const avisos: number[][] = [];
  parar.push(watch(db, cfg, (ids) => avisos.push(ids), every));
  const estado = () => {
    const v = (db.raw.prepare("SELECT value FROM meta WHERE key = 'orca'").get() as { value: string } | undefined)?.value;
    return v ? (JSON.parse(v).items as { uid: string; status: string; gone?: boolean }[]) : [];
  };
  return {
    db, avisos, lento, toca,
    situacao: (uid: string) => estado().find((i) => i.uid === uid)?.status,
    quantas: () => estado().filter((i) => !i.gone).length,
    pedidos: () => readFileSync(registro, "utf8").split("\n").filter(Boolean),
    muda: (bot: string, uid: string, status: string) => {
      const i = itens[bot]!.find((x) => x.uid === uid)!;
      Object.assign(i, { status, updatedAt: Date.now() });
      grava();
    },
    pasta: (path: string) => {
      worktrees = [...worktrees, { worktreeId: path, workspaceKind: "git", path, parentWorktreeId: null }];
      grava();
    },
  };
}
const espera = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function ate(pronto: () => boolean, ms: number) {
  const fim = Date.now() + ms;
  while (!pronto() && Date.now() < fim) await espera(25);
  return pronto();
}
/** A primeira leitura completa terminou e o laço assentou. */
async function pronta(c: ReturnType<typeof cena>) {
  expect(await ate(() => c.quantas() === 5, 20_000), "a primeira leitura completa traz as 5 tarefas").toBe(true);
  await espera(400);
}

describe("OR ritmo do Orca", () => {
  test("OR-1 a mudança chega em segundos, sem leitura completa: só as tarefas dos bots com algo aberto ou mudado há pouco", async () => {
    const c = cena({ scan: 200, orca: 600_000, aviso: 100 });
    await pronta(c);
    const [antes, avisos] = [c.pedidos().length, c.avisos.length];
    c.muda("ativo", "u1", "needs_you");
    c.toca();
    expect(await ate(() => c.situacao("u1") === "needs_you", 8_000), "a situação nova chegou ao banco").toBe(true);
    await espera(300);
    expect(c.pedidos().slice(antes).sort()).toEqual([
      "bot item list --bot ativo --all --json --limit 100",
      "bot item list --bot recente --all --json --limit 100",
    ]);
    // a tela é avisada: mudança só do Orca é um aviso sem execução
    expect(c.avisos.slice(avisos)).toEqual([[]]);
    expect(c.quantas(), "nenhuma tarefa some na leitura leve").toBe(5);
  }, 60_000);

  test("OR-2 sem mudança no arquivo, nenhuma pergunta ao Orca; e gravação sem novidade não avisa a tela", async () => {
    const c = cena({ scan: 200, orca: 600_000, aviso: 100 });
    await pronta(c);
    const [antes, avisos] = [c.pedidos().length, c.avisos.length];
    await espera(1_500);
    expect(c.pedidos().length).toBe(antes);
    c.toca();
    expect(await ate(() => c.pedidos().length === antes + 2, 8_000), "gravou: pergunta de novo").toBe(true);
    await espera(800);
    expect(c.avisos.length, "nada mudou: a tela não busca de novo").toBe(avisos);
  }, 60_000);

  test("OR-3 a leitura completa que começou antes não desfaz o que a leve trouxe", async () => {
    const c = cena({ scan: 200, orca: 300, aviso: 50 });
    await pronta(c);
    writeFileSync(c.lento, "");
    const antes = c.pedidos().length;
    // a completa já leu o bot ativo (situação velha) e está presa no bot parado
    expect(await ate(() => c.pedidos().slice(antes).some((p) => p.includes("item list --bot parado")), 20_000)).toBe(true);
    const daVolta = c.pedidos().length;
    c.muda("ativo", "u1", "done");
    c.toca();
    expect(await ate(() => c.situacao("u1") === "done", 5_500), "a leve não espera a completa").toBe(true);
    expect(c.pedidos().slice(daVolta), "a completa ainda não terminou").not.toContain("fim do lento");
    const vistas = new Set<string | undefined>();
    const olha = async () => {
      vistas.add(c.situacao("u1"));
      await espera(15);
    };
    for (const limite = Date.now() + 15_000; Date.now() < limite && !c.pedidos().slice(daVolta).includes("fim do lento"); ) await olha();
    expect(c.pedidos().slice(daVolta), "a completa terminou enquanto se olhava").toContain("fim do lento");
    for (const limite = Date.now() + 1_000; Date.now() < limite; ) await olha();
    expect([...vistas], "o cartão não volta para a coluna antiga").toEqual(["done"]);
  }, 60_000);

  test("OR-4 mudar uma tarefa não refaz as ligações das execuções; mudar uma pasta refaz", async () => {
    const c = cena({ scan: 200, orca: 300, aviso: 100 });
    await pronta(c);
    const antes = conta.derives;
    c.muda("ativo", "u1", "waiting");
    c.toca();
    expect(await ate(() => c.situacao("u1") === "waiting", 8_000)).toBe(true);
    await espera(1_500); // leituras completas depois da leve: também não refazem
    expect(conta.derives, "tarefa não pede derive").toBe(antes);
    c.pasta("/home/fake/nova");
    expect(await ate(() => conta.derives > antes, 10_000), "pasta nova pede derive").toBe(true);
  }, 60_000);

  test("OR-5 se o Orca falha na leitura leve, tudo o que já se sabia fica", async () => {
    const c = cena({ scan: 200, orca: 600_000, aviso: 100 });
    await pronta(c);
    const bin = join(c.lento, "..", "orca");
    const bom = readFileSync(bin, "utf8");
    writeFileSync(bin, "#!/bin/sh\nexit 1\n");
    c.toca();
    await espera(1_500);
    expect([c.quantas(), c.situacao("u1")]).toEqual([5, "in_progress"]);
    writeFileSync(bin, bom);
    c.muda("ativo", "u1", "done");
    c.toca();
    expect(await ate(() => c.situacao("u1") === "done", 8_000), "volta sozinho").toBe(true);
  }, 60_000);

  test("OR-6 o aviso sem execução sai sem `runIds`, e o cliente avisa todas as telas; com execução, segue como era", async () => {
    const { GET } = await import("../../src/app/api/stream/route");
    const corta = new AbortController();
    const leitor = GET(new Request("http://x/api/stream", { signal: corta.signal })).body!.getReader();
    const le = async () => new TextDecoder().decode((await leitor.read()).value);
    expect(await le()).toBe(": ok\n\n");
    const dados = async (ids: number[]) => {
      ouvintes.forEach((o) => o(ids));
      return JSON.parse((await le()).split("data: ")[1]!);
    };
    expect(await dados([])).toEqual({ ts: expect.any(String) });
    expect(await dados([7, 8])).toEqual({ ts: expect.any(String), runIds: [7, 8] });
    corta.abort();
  });

  test("OR-7 leitura completa a cada minuto só quando os arquivos avisam; sem eles, ou com o Orca fora do ar, a cada dez segundos", async () => {
    const { avisoDoOrca } = (await import("../../src/server/adapters/orca")) as any;
    const { esperaDoOrca } = (await import("../../src/server/watch")) as any;
    expect([typeof avisoDoOrca, typeof esperaDoOrca], "orca.ts exporta avisoDoOrca e watch.ts exporta esperaDoOrca").toEqual(["function", "function"]);
    expect([esperaDoOrca("x", false), esperaDoOrca("x", true), esperaDoOrca("", false)]).toEqual([60_000, 10_000, 10_000]);
    const dir = tmp();
    expect([avisoDoOrca(null), avisoDoOrca(dir), avisoDoOrca(join(dir, "nao-existe"))], "sem arquivo, sem aviso").toEqual(["", "", ""]);
    // as tarefas, os workers e o diário de cada um: qualquer um deles avisa
    let anterior = "";
    for (const nome of ["bot-items.sqlite", "bot-items.sqlite-wal", "bot-work.sqlite", "bot-work.sqlite-wal"]) {
      writeFileSync(join(dir, nome), "a");
      expect(avisoDoOrca(dir), nome).not.toBe(anterior);
      anterior = avisoDoOrca(dir);
      expect(avisoDoOrca(dir), "parado, igual").toBe(anterior);
    }
    rmSync(join(dir, "bot-items.sqlite-wal"));
    expect(avisoDoOrca(dir)).not.toBe(anterior);
    writeFileSync(join(dir, "outro.sqlite"), "a");
    expect(existsSync(join(dir, "outro.sqlite"))).toBe(true);
    const depois = avisoDoOrca(dir);
    writeFileSync(join(dir, "outro.sqlite"), "ab");
    expect(avisoDoOrca(dir), "outro arquivo do Orca não avisa").toBe(depois);
  });

  test("OR-8 a pasta de dados do Orca vem da configuração: `~/.orca` por padrão, null desliga", () => {
    const de = (over: Record<string, unknown>) => {
      const path = config(tmp(), over);
      const cru = JSON.parse(readFileSync(path, "utf8"));
      if (!("orca_dados" in over)) delete cru.orca_dados;
      writeFileSync(path, JSON.stringify(cru));
      return (loadConfig(path) as any).orca_dados;
    };
    expect([de({}), de({ orca_dados: null }), de({ orca_dados: "~/outra" })]).toEqual([join(homedir(), ".orca"), null, join(homedir(), "outra")]);
  });
});
