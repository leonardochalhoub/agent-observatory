// F62 agora-na-resposta (R-3, R-4 e R-7): o passo de cada folha, lido da pasta FABRICA_AGORA_DIR e ligado à tarefa pela sessão
// do SUPERVISOR, nas três respostas (lista de tarefas, quadro e arquitetura). Tudo inventado: Vitrine da Loja Aurora, Nina,
// especialista-telas. Relógio fixo; a pasta do registro é de cada teste; nenhum teste lê ou grava ~/.local/state/fabrica.
import { spawn, spawnSync, type ChildProcess } from "node:child_process";
import { mkdirSync, readFileSync, utimesSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { openDb } from "../../src/server/db";
import { asstRow, config, ingest, tmp, userRow, writeLines } from "./helpers";
import { orcaStub } from "./tarefas-fixture";

// 2026-12-24 12:00 de São Paulo = 15:00 UTC
const AGORA = new Date("2026-12-24T12:00:00-03:00");
const HORA_MS = 3_600_000;
const M = "claude-sonnet-5-5";
const VITRINE = "Vitrine da Loja Aurora";
// a folha como a Factory grava: T-AAAAMMDD-slug, sem o sufixo de ciclo que o executor acrescenta
const FOLHA = "T-20261222-vitrine";

/** Instante ISO de `s` segundos antes do relógio fixo (`s = 720` é 12 min antes). */
const antes = (s: number): string => new Date(AGORA.getTime() - s * 1000).toISOString();

const vivos: ChildProcess[] = [];

beforeAll(() => {
  process.env.OBS_NOW = AGORA.toISOString();
});
afterAll(() => {
  for (const filho of vivos) filho.kill();
  delete process.env.OBS_NOW;
  delete process.env.FABRICA_AGORA_DIR;
});

/** Um processo de verdade que segue vivo até o fim da suíte: o pid dele é o de um passo vivo. */
function processoVivo(): number {
  const filho = spawn(process.execPath, ["-e", "setTimeout(() => {}, 60000)"], { stdio: "ignore" });
  vivos.push(filho);
  return filho.pid!;
}

/** Um pid que já morreu: o processo sai antes de a conta começar. */
const pidMorto = (): number => spawnSync(process.execPath, ["-e", "0"]).pid!;

/** O campo 22 de /proc/<pid>/stat (hora de início, em ticks), como o registro grava. Os campos contam depois do último ")". */
function nasceu(pid: number): number {
  const stat = readFileSync(`/proc/${pid}/stat`, "utf8");
  const campos = stat.slice(stat.lastIndexOf(")") + 2).split(" ");
  return Number(campos[22 - 3]);
}

/** Um passo como a Factory grava: `<pid>.json`. O padrão é um WORKER Nina em teste; `over` troca campos (undefined some). */
function grava(pasta: string, pid: number, over: Record<string, unknown> = {}): void {
  const campos: Record<string, unknown> = {
    pid, etapa: "testando", desde: antes(180), folha: FOLHA, titulo: VITRINE, projeto: "loja-aurora", pasta: "/caminho/inventado/loja-aurora",
    supervisor: "sup", worker: "Nina", especialista: "especialista-telas", ...over,
  };
  if (!("nasceu" in campos)) campos.nasceu = nasceu(pid);
  writeFileSync(join(pasta, `${pid}.json`), JSON.stringify(campos));
}

/** Módulos de resposta. Quem ainda não existe volta vazio e o teste falha com a mensagem certa. */
async function modulos(): Promise<any> {
  const tarefas: any = await import("../../src/server/tarefas");
  const quadro: any = await import("../../src/server/quadro");
  const metricas: any = await import("../../src/server/metrics");
  expect(typeof tarefas.tarefasComTotais, "tarefas.ts exporta tarefasComTotais").toBe("function");
  expect(typeof tarefas.tarefaArquitetura, "tarefas.ts exporta tarefaArquitetura").toBe("function");
  expect(typeof quadro.quadro, "quadro.ts exporta quadro").toBe("function");
  expect(typeof metricas.runTree, "metrics.ts exporta runTree").toBe("function");
  return { tarefasComTotais: tarefas.tarefasComTotais, tarefaArquitetura: tarefas.tarefaArquitetura, quadro: quadro.quadro, runTree: metricas.runTree };
}

async function lerAgora(): Promise<any> {
  const mod: any = await import("../../src/server/agora").catch(() => ({}));
  expect(typeof mod.lerPassos, "src/server/agora.ts exporta lerPassos").toBe("function");
  return mod;
}

/**
 * Uma tarefa (número 7, em andamento, com o despacho `ctx_a10`) cujo SUPERVISOR (sessão `sup`) calou há 2 h: sem passo,
 * o cartão diz "Sem ninguém agora". Pasta do registro própria do teste, em FABRICA_AGORA_DIR.
 */
async function cena(): Promise<{ db: any; pasta: string }> {
  const dir = tmp();
  const pasta = join(dir, "agora");
  mkdirSync(pasta, { recursive: true });
  process.env.FABRICA_AGORA_DIR = pasta;
  const sessao = join(dir, "claude", "p", "sup.jsonl");
  writeLines(sessao, [
    userRow("sup", antes(3 * 3600), "You are working inside Orca. You are a dispatched worker.\n... --task-id task_1 --dispatch-id ctx_a10"),
    { ...asstRow("sup", antes(3 * 3600 - 60), "sup-1", M, 5, 5), message: { id: "sup-1", model: M, content: [{ type: "tool_use", id: "sup-t", name: "Bash", input: { command: "x" } }] } },
  ]);
  // a última gravação da sessão: 2 h atrás, então não dá sinal (o mesmo critério do quadro-dados)
  utimesSync(sessao, new Date(AGORA.getTime() - 2 * HORA_MS), new Date(AGORA.getTime() - 2 * HORA_MS));
  const ms = (s: number) => AGORA.getTime() - s * 1000;
  const tarefa7 = {
    uid: "u7", number: 7, title: "Tarefa da Loja Aurora", description: null, status: "in_progress",
    links: [{ kind: "dispatch", ref: "ctx_a10", latest: null, title: "Vitrine", state: "working", agent: "claude", host: null, startedAt: ms(4 * 3600), settledAt: null, report: null, reason: null, pr: null }],
    createdAt: ms(5 * 3600), updatedAt: ms(2 * 3600), closedAt: null, question: null, wait: null,
  };
  const pages = { "bot-a": { "": { items: [tarefa7] } }, "bot-b": { "": { items: [] } } };
  const { db } = await ingest(config(dir, { orca_bin: orcaStub(dir, "orca", pages) }));
  return { db, pasta };
}

/**
 * Árvore inventada, sem ingestão: a raiz é o SUPERVISOR (sessão `sup`) da tarefa 7, com o despacho `ctx_a10` já concluído
 * (assim `supervisorTrabalha` é falso e só o passo pode pôr o executor em teste). O executor do laço (pasta `cvg-wt-`,
 * ciclo `-3`) é filho da raiz e terminou sem registro de resultado.
 */
function arvore(): { db: any; raiz: number; executor: number } {
  const db = openDb(join(tmp(), "obs.db"));
  const inserir = (sql: string, ...args: unknown[]) => Number(db.raw.prepare(sql).run(...(args as any[])).lastInsertRowid);
  const raiz = inserir("INSERT INTO run (external_id, source, kind, cwd, task_id, outcome, mtime, started_at, ended_at) VALUES ('sup', 'claude-code', 'main', '/caminho/inventado/loja', NULL, 'done', ?, ?, ?)", AGORA.getTime() - 2 * HORA_MS, antes(3 * 3600), antes(3600));
  const executor = inserir("INSERT INTO run (external_id, source, kind, cwd, task_id, outcome, mtime, started_at, ended_at) VALUES ('exec', 'claude-code', 'main', '/tmp/cvg-wt-vitrine', 'T-20261222-vitrine-3', 'done', ?, ?, ?)", AGORA.getTime() - 2 * HORA_MS, antes(2 * 3600), antes(3600));
  inserir("INSERT INTO edge (from_id, to_id, kind, evidence, inferred, origin) VALUES (?, ?, 'spawn', 'teste', 0, 'fabrica')", raiz, executor);
  inserir("INSERT INTO event (run_id, ts, type, name, body, src_path, src_line, read_at, key) VALUES (?, ?, 'message', 'user', ?, 'x', 1, ?, 'k-sup')", raiz, antes(3 * 3600), "You are working inside Orca. You are a dispatched worker.\n... --task-id task_1 --dispatch-id ctx_a10", antes(3 * 3600));
  const itens = [{ uid: "u7", number: 7, title: "Tarefa da Loja Aurora", description: null, status: "in_progress", bot: "bot-a", createdAt: antes(5 * 3600), updatedAt: antes(2 * 3600), dispatches: [{ ref: "ctx_a10", latest: null, title: "Vitrine", state: "completed", startedAt: antes(3 * 3600), settledAt: antes(3600), pr: null }] }];
  db.raw.prepare("INSERT INTO meta VALUES ('orca', ?)").run(JSON.stringify({ chats: {}, worktrees: [], items: itens }));
  return { db, raiz, executor };
}

const daTarefa = (lista: any[]): any => lista.find((t: any) => t.numero === 7);
const cartao = (q: any): any => q.colunas.flatMap((c: any) => c.cartoes).find((k: any) => k.numero === 7);

describe("F62 agora-na-resposta", () => {
  test("B-1 (R-3) WORKER na fila aparece com nome, especialista, hora e quantos na frente, nas três respostas; sem passo nenhum, a tarefa segue como hoje", async () => {
    const { db, pasta } = await cena();
    const { tarefasComTotais, tarefaArquitetura, quadro } = await modulos();
    // 720 s = 12 min de espera; 2 chegaram antes (vaga.py grava na_frente só em fila)
    grava(pasta, processoVivo(), { etapa: "fila", desde: antes(720), na_frente: 2 });
    const esperado = [{ etapa: "fila", desde: antes(720), worker: "Nina", especialista: "especialista-telas", naFrente: 2, folha: FOLHA, titulo: VITRINE }];
    expect(daTarefa(tarefasComTotais(db)).agora, "a lista de tarefas").toEqual(esperado);
    expect(tarefaArquitetura(db, 7).agora, "a arquitetura").toEqual(esperado);
    expect(cartao(quadro(db, "semana", AGORA)).agora, "o cartão do quadro").toEqual(esperado);
  });

  test("B-2 (R-3) dois passos do mesmo SUPERVISOR: o mais antigo primeiro; na_frente só vale em fila", async () => {
    const { db, pasta } = await cena();
    const { tarefasComTotais, tarefaArquitetura } = await modulos();
    // o escrevendo chega primeiro na pasta; a fila começou antes (720 s contra 300 s): a fila vem na frente
    grava(pasta, processoVivo(), { etapa: "escrevendo", desde: antes(300), folha: "T-20261222-cartaz", titulo: "Cartaz da Loja Aurora", na_frente: 9 });
    grava(pasta, processoVivo(), { etapa: "fila", desde: antes(720), na_frente: 2 });
    const ordem = (lista: any[]) => lista.map((p: any) => [p.etapa, p.naFrente]);
    expect(ordem(daTarefa(tarefasComTotais(db)).agora), "a lista de tarefas").toEqual([["fila", 2], ["escrevendo", null]]);
    expect(ordem(tarefaArquitetura(db, 7).agora), "a arquitetura").toEqual([["fila", 2], ["escrevendo", null]]);
  });

  test("B-3 (R-4) WORKER com o código em teste, em conferência ou em entrega não aparece como Sem ninguém agora no cartão", async () => {
    const { db, pasta } = await cena();
    const { quadro } = await modulos();
    // base: sem passo, a sessão calada faz o cartão dizer "Sem ninguém agora" (o que o dono viu)
    expect(cartao(quadro(db, "semana", AGORA)).estado, "base: sem passo").toEqual({ codigo: "sem-sinal", texto: "Sem ninguém agora" });
    const vivo = processoVivo();
    for (const etapa of ["testando", "conferindo", "entregando"]) {
      grava(pasta, vivo, { etapa, desde: antes(180) });
      const estado = cartao(quadro(db, "semana", AGORA)).estado;
      expect(estado.texto, `${etapa}: o cartão não diz Sem ninguém agora`).not.toBe("Sem ninguém agora");
      expect(estado.codigo, etapa).not.toBe("sem-sinal");
    }
  });

  test("B-4 (R-7) passo de processo morto, ou de pid reaproveitado (início diferente), não aparece e não conta como aviso", async () => {
    const { db, pasta } = await cena();
    const { tarefasComTotais } = await modulos();
    const lerp = await lerAgora();
    grava(pasta, pidMorto(), { etapa: "testando", nasceu: 123 });
    // o pid é o deste processo, mas o início gravado não bate com o dele: pid reaproveitado
    grava(pasta, process.pid, { etapa: "conferindo", nasceu: nasceu(process.pid) + 1 });
    grava(pasta, processoVivo(), { etapa: "entregando", desde: antes(60) });
    expect(daTarefa(tarefasComTotais(db)).agora.map((p: any) => p.etapa), "só o processo que de fato vive").toEqual(["entregando"]);
    expect(lerp.lerPassos().avisos, "morto e reaproveitado são ignorados sem aviso").toBe(0);
  });

  test("B-5 (R-7) arquivo com campo faltando, de outro tipo, fora da lista ou com JSON quebrado é ignorado e contado num aviso", async () => {
    const { pasta } = await cena();
    const lerp = await lerAgora();
    grava(pasta, processoVivo(), { desde: undefined }); // campo faltando
    grava(pasta, processoVivo(), { pid: "123" }); // pid de outro tipo (texto)
    writeFileSync(join(pasta, `${processoVivo()}.json`), '{ "pid": ');
    grava(pasta, processoVivo(), { etapa: "dormindo" }); // etapa fora da lista
    grava(pasta, processoVivo(), { folha: "vitrine-sem-id" }); // folha sem o T-AAAAMMDD-
    grava(pasta, processoVivo(), { etapa: "testando" }); // este é bom
    const { passos, avisos } = lerp.lerPassos();
    expect(avisos, "cinco arquivos ruins: faltando, tipo, JSON quebrado, etapa e folha sem id").toBe(5);
    expect(passos.map((p: any) => p.folha)).toEqual([FOLHA]);
  });

  test("B-6 (R-7) pasta que não existe é como antes, sem aviso; pasta que não se lê é um aviso, e a resposta segue sem passo", async () => {
    const { db } = await cena();
    const { tarefasComTotais, quadro } = await modulos();
    const lerp = await lerAgora();
    process.env.FABRICA_AGORA_DIR = join(tmp(), "ainda-nao-existe");
    expect(lerp.lerPassos(), "sem pasta: nada e nenhum aviso").toEqual({ passos: [], avisos: 0 });
    expect(daTarefa(tarefasComTotais(db)).agora, "sem pasta, a lista segue como hoje").toBeNull();
    // um arquivo no lugar da pasta: não se lê, então é aviso e nada de passo velho
    const arquivo = join(tmp(), "nao-e-pasta");
    writeFileSync(arquivo, "x");
    process.env.FABRICA_AGORA_DIR = arquivo;
    expect(lerp.lerPassos(), "pasta ilegível: um aviso e nenhum passo").toEqual({ passos: [], avisos: 1 });
    expect(daTarefa(tarefasComTotais(db)).agora).toBeNull();
    expect(cartao(quadro(db, "semana", AGORA)).agora).toBeNull();
  });

  test("B-7 (R-3) título e folha chegam cortados em 120 letras", async () => {
    const { db, pasta } = await cena();
    const { tarefasComTotais } = await modulos();
    // folha válida (T-AAAAMMDD-) e longa: 11 + 139 = 150 letras; passam 120
    const folhaLonga = "T-20261224-" + "f".repeat(139);
    grava(pasta, processoVivo(), { etapa: "escrevendo", titulo: "A".repeat(200), folha: folhaLonga });
    const [passo] = daTarefa(tarefasComTotais(db)).agora;
    // 200 letras de título: passam 120
    expect(passo.titulo).toBe("A".repeat(120));
    expect(passo.folha).toBe(folhaLonga.slice(0, 120));
  });

  test("B-8 (R-3) passo de sessão que não é de nenhuma tarefa fica de fora, sem aviso", async () => {
    const { db, pasta } = await cena();
    const { tarefasComTotais } = await modulos();
    const lerp = await lerAgora();
    grava(pasta, processoVivo(), { supervisor: "sessao-sem-tarefa", etapa: "fila", na_frente: 0 });
    expect(daTarefa(tarefasComTotais(db)).agora, "a tarefa 7 não ganha o passo de outra sessão").toBeNull();
    expect(lerp.lerPassos().avisos, "passo sem tarefa não é aviso").toBe(0);
  });

  test("B-10 (R-4) executor do laço com passo vivo em testando, conferindo ou entregando não vem sem-resultado; sem passo, vem", async () => {
    const { db, raiz, executor } = arvore();
    const { runTree } = await modulos();
    const pasta = join(tmp(), "agora");
    mkdirSync(pasta, { recursive: true });
    process.env.FABRICA_AGORA_DIR = pasta;
    const estadoDo = () => runTree(db, raiz).nodes.find((n: any) => n.id === executor).estado;
    // base: sem passo, o executor terminou e nenhum registro diz o resultado
    expect(estadoDo(), "base: sem passo").toMatchObject({ codigo: "sem-resultado", texto: "Sem resultado" });
    const vivo = processoVivo();
    for (const etapa of ["testando", "conferindo", "entregando"]) {
      grava(pasta, vivo, { etapa, folha: FOLHA });
      // o texto "Em teste" já existe em estados.ts (emTeste): reutilizado, sem texto novo
      expect(estadoDo(), etapa).toMatchObject({ codigo: "esperando", texto: "Em teste" });
    }
  });

  test("B-11 (R-4) a árvore traz agora no topo: os passos da tarefa dona da raiz, ou null", async () => {
    const { db, raiz } = arvore();
    const { runTree } = await modulos();
    const pasta = join(tmp(), "agora");
    mkdirSync(pasta, { recursive: true });
    process.env.FABRICA_AGORA_DIR = pasta;
    expect(runTree(db, raiz).agora, "sem passo").toBeNull();
    grava(pasta, processoVivo(), { etapa: "conferindo", desde: antes(90) });
    expect(runTree(db, raiz).agora.map((p: any) => [p.etapa, p.folha])).toEqual([["conferindo", FOLHA]]);
  });

  test("B-9 (R-3) passo com hora 1,5 s à frente (relógio da máquina) volta como está; quem diz há menos de 1 min é a tela", async () => {
    const { db, pasta } = await cena();
    const { tarefasComTotais } = await modulos();
    const futuro = new Date(AGORA.getTime() + 1500).toISOString();
    grava(pasta, processoVivo(), { etapa: "escrevendo", desde: futuro });
    expect(daTarefa(tarefasComTotais(db)).agora.map((p: any) => p.desde)).toEqual([futuro]);
  });
});
