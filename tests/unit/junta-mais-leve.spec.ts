// junta-mais-leve: juntar as execuções não relê os resultados nem percorre todas as sessões para cada juiz e cada executor.
// Na base real (24/12: 129 mil resultados, 357 MB) uma volta segurava a leitura das tarefas por 22 a 36 s, a cada 2 minutos.
// O tempo medido é o de CPU do processo, não o de relógio: a máquina cheia não muda o resultado.
import { join } from "node:path";
import { expect, test } from "vitest";
import { loadConfig } from "../../src/server/config";
import { openDb, type Db } from "../../src/server/db";
import { derive } from "../../src/server/derive";
import { config, tmp } from "./helpers";

const T0 = Date.UTC(2026, 11, 10, 0, 0, 0);
const at = (s: number) => new Date(T0 + s * 1000).toISOString();
const PARECER = "reasoning    ";
/** O que cabe em CPU numa cena: na versão antiga cada uma leva de 3 a 5 vezes isto. */
const TETO_MS = 2_000;

/** Banco vazio com os três jeitos de gravar que a cena usa: execução, evento e registro da folha. */
function cena() {
  const dir = tmp();
  const cfg = loadConfig(config(dir));
  const db = openDb(join(dir, "obs.db"));
  const insere = db.raw.prepare("INSERT INTO run (external_id, source, kind, role, cwd, project, task_id, started_at, ended_at, name) VALUES (?, ?, 'main', ?, ?, 'p', ?, ?, ?, ?)");
  const evento = db.raw.prepare("INSERT INTO event (run_id, type, name, ts, ref, body, src_path, src_line, read_at, key) VALUES (?, ?, ?, ?, ?, ?, 'fake.jsonl', ?, '2026-12-10', ?)");
  let linha = 0;
  const grava = (run: number, tipo: string, nome: string | null, s: number, ref: string | null, corpo: string) => evento.run(run, tipo, nome, at(s), ref, corpo, ++linha, `k${linha}`);
  const execucao = (id: string, source: string, cwd: string, de: number, ate: number, folha: string | null = null, role: string | null = null) =>
    Number(insere.run(id, source, role, cwd, folha, at(de), at(ate), id).lastInsertRowid);
  /** Uma chamada de `de` a `ate`, com o resultado. */
  const comando = (run: number, de: number, ate: number, resultado: string) => {
    const ref = `r${linha}`;
    grava(run, "tool_call", "Bash", de, ref, '{"command":"ls"}');
    grava(run, "tool_result", null, ate, ref, resultado);
  };
  /** Um juiz de `de` a `ate`, com o parecer que ele deu. */
  const juiz = (id: string, de: number, ate: number, motivo: string, veredito = "UPHELD") => {
    const run = execucao(id, "codex", `/x/cvg-judge-${id}`, de, ate);
    grava(run, "message", "assistant", ate, null, JSON.stringify({ verdict: veredito, reasoning: motivo }));
    return run;
  };
  db.raw.exec("BEGIN");
  return { cfg, db, grava, execucao, comando, juiz, pronto: () => db.raw.exec("COMMIT") };
}
const parecer = (motivo: string, veredito = "UPHELD") => `${PARECER}${motivo}\nCHECK_VERIFY=${veredito}\n`;
/** Quem ligou em quem, pelo nome, com a origem da prova. */
const ligacoes = (db: Db) =>
  (db.raw.prepare("SELECT a.external_id AS de, b.external_id AS para, e.origin AS via, e.inferred AS i FROM edge e JOIN run a ON a.id = e.from_id JOIN run b ON b.id = e.to_id WHERE e.kind = 'spawn' ORDER BY b.id").all() as { de: string; para: string; via: string; i: number }[])
    .map((l) => `${l.de} → ${l.para} ${l.via}${l.i ? " inferida" : ""}`);
function cpuMs(f: () => void) {
  const antes = process.cpuUsage();
  f();
  const { user, system } = process.cpuUsage(antes);
  return (user + system) / 1000;
}

test("JL-1: uma volta lê os resultados de ferramenta uma vez só para juízes e executores, e a primeira mensagem de cada execução uma vez só", () => {
  const { cfg, db, execucao, comando, juiz, pronto } = cena();
  const sup = execucao("sup", "claude-code", "/w/proj", 0, 9000);
  juiz("j", 110, 140, "o parecer deste juiz");
  comando(sup, 100, 150, parecer("o parecer deste juiz"));
  execucao("ex", "claude-code", "/tmp/x/cvg-wt-ex", 210, 240);
  comando(sup, 200, 250, "isolation: worktree /tmp/x/cvg-wt-ex\n");
  pronto();
  const lidas: string[] = [];
  const prepara = db.raw.prepare.bind(db.raw);
  db.raw.prepare = ((sql: string) => (lidas.push(sql), prepara(sql))) as typeof db.raw.prepare;
  derive(db, cfg, null);
  db.raw.prepare = prepara;
  expect(ligacoes(db)).toEqual(["sup → j juiz", "sup → ex loop"]);
  expect(lidas.filter((sql) => sql.includes("tr.type = 'tool_result'") && sql.includes("%cvg-wt-%")).length, "leituras de todos os resultados").toBe(1);
  expect(lidas.filter((sql) => /GROUP BY e\.run_id/.test(sql)).length, "leituras da primeira mensagem").toBe(1);
  db.close();
});

test("JL-2: achar quem chamou cada juiz não multiplica juízes por pareceres", () => {
  const { cfg, db, execucao, comando, juiz, pronto } = cena();
  const sup = execucao("sup", "claude-code", "/w/proj", 0, 9e6);
  const enchimento = "linha de saída de um comando qualquer, sem parecer\n".repeat(160);
  for (let i = 0; i < 700; i++) juiz(`j${i}`, i * 100 + 10, i * 100 + 40, `motivo ${i}: o que este juiz viu no trabalho que leu`);
  for (let i = 0; i < 2_800; i++) comando(sup, i < 700 ? i * 100 : 8e6 + i, i < 700 ? i * 100 + 60 : 8e6 + i + 1, enchimento + parecer(i < 700 ? `motivo ${i}: o que este juiz viu no trabalho que leu` : `outro ${i}: parecer de um juiz de fora`) + enchimento);
  pronto();
  const ms = cpuMs(() => derive(db, cfg, null));
  expect(ligacoes(db).filter((l) => l.startsWith("sup → j") && l.endsWith(" juiz")).length, "juízes ligados").toBe(700);
  expect(ms, "ms de CPU de uma volta com 700 juízes e 2.800 pareceres").toBeLessThan(TETO_MS);
  db.close();
}, 120_000);

test("JL-3: achar os executores que o registro da folha cita não percorre todas as sessões para cada um", () => {
  const { cfg, db, grava, execucao, pronto } = cena();
  const sup = execucao("sup", "claude-code", "/w/proj", 0, 9e6);
  for (let i = 0; i < 4_500; i++) execucao(`o${i}`, "claude-code", `/w/outro${i}`, i * 100, i * 100 + 50);
  for (let i = 0; i < 1_500; i++) {
    execucao(`ex${i}`, "claude-code", `/tmp/x/cvg-wt-ex${i}`, i * 100, i * 100 + 50);
    grava(sup, "registro", null, i, null, JSON.stringify({ supervisor_sessao: { claude: "sup" }, executores: [{ pasta: `/tmp/x/cvg-wt-ex${i}` }] }));
  }
  pronto();
  const ms = cpuMs(() => derive(db, cfg, null));
  expect(ligacoes(db).length, "executores ligados").toBe(1_500);
  expect(ms, "ms de CPU de uma volta com 6.000 sessões e 1.500 executores no registro").toBeLessThan(TETO_MS);
  db.close();
}, 120_000);

test("JL-4: achar o supervisor pela folha não percorre todas as sessões para cada executor", () => {
  const { cfg, db, execucao, pronto } = cena();
  // metade dos executores no repositório da folha, metade no workspace do Orca com o nome do projeto
  for (let i = 0; i < 1_000; i++) {
    execucao(`f${i}`, "fabrica", "/w/proj", i * 100, i * 100 + 90, `T-20261210-folha${i}`, "supervisor");
    execucao(`ex${i}`, "claude-code", `/tmp/x/cvg-wt-ex${i}`, i * 100 + 10, i * 100 + 40, `T-20261210-folha${i}-${1000 + i}`);
    if (i % 2) execucao(`s${i}`, "claude-code", i % 4 === 1 ? "/w/proj" : "/home/a/orca/workspaces/p/x", i * 100 - 100, i * 100 + 90);
  }
  for (let i = 0; i < 6_000; i++) execucao(`o${i}`, "claude-code", `/w/outro${i}`, i * 10, i * 10 + 900);
  pronto();
  const ms = cpuMs(() => derive(db, cfg, null));
  expect(ligacoes(db).filter((l) => l.endsWith(" loop inferida")).length, "executores ligados").toBe(1_000);
  expect(ms, "ms de CPU de uma volta com 1.000 executores e 6.500 sessões").toBeLessThan(TETO_MS);
  db.close();
}, 120_000);

test("JL-5: as ligações são as mesmas: pareceres que começam iguais, curtos, repetidos, cortados ou mostrados por duas sessões", () => {
  const { cfg, db, execucao, comando, juiz, pronto } = cena();
  const a = execucao("a", "claude-code", "/w/a", 0, 9000);
  const b = execucao("b", "claude-code", "/w/b", 0, 9000);
  const igual = "o trabalho cumpre o contrato e os testes ";
  juiz("ig1", 110, 140, `${igual}passam`);
  juiz("ig2", 210, 240, `${igual}não passam`, "REFUTED");
  juiz("curto", 310, 340, "x");
  juiz("rep1", 410, 440, "dito duas vezes");
  juiz("rep2", 510, 540, "dito duas vezes");
  juiz("dois", 610, 640, "mostrado por duas sessões");
  juiz("depois", 710, 740, "lido só depois que o juiz acabou");
  juiz("veredito", 810, 840, "o veredito do resultado é outro");
  const longo = "um parecer comprido que a saída da ferramenta cortou antes do fim, com mais de oitenta letras no começo que sobrou";
  juiz("cortado", 910, 940, `${longo} e um resto que ninguém viu`);
  comando(a, 100, 150, parecer(`${igual}passam`));
  comando(b, 200, 250, `${parecer("um parecer de outra folha", "REFUTED")}texto\n${parecer(`${igual}não passam`, "REFUTED")}`);
  comando(a, 300, 350, parecer("x"));
  comando(a, 400, 550, parecer("dito duas vezes"));
  comando(a, 600, 650, parecer("mostrado por duas sessões"));
  comando(b, 600, 650, parecer("mostrado por duas sessões"));
  comando(b, 800, 801, parecer("lido só depois que o juiz acabou"));
  comando(a, 800, 850, parecer("o veredito do resultado é outro", "REFUTED"));
  comando(b, 900, 950, `${PARECER}${longo}\nCHECK_VERIFY=UPHELD\n`);
  pronto();
  derive(db, cfg, null);
  expect(ligacoes(db)).toEqual(["a → ig1 juiz", "b → ig2 juiz", "a → curto juiz", "b → depois juiz inferida", "b → cortado juiz inferida"]);
  db.close();
});
