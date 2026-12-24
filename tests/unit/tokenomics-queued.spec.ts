// Folha tokenomics-conta, B-9 e B-12: a mensagem mandada com o agente trabalhando (anexo queued_command) ganha a hora dela;
// a releitura de uma vez completa o banco antigo sem apagar nada; mensagem automática fica marcada e a conta a ignora.
// Dados inventados (Loja Aurora). Nenhuma fala real neste arquivo.
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { claudeCode } from "../../src/server/adapters/claude-code";
import { loadConfig } from "../../src/server/config";
import { openDb } from "../../src/server/db";
import { ingestAll } from "../../src/server/ingest";
import { mensagensDoDono } from "../../src/server/tokenomics";
import { config, tmp, userRow, writeLines } from "./helpers";

const SESSAO = "sessao-aurora";
const HORA = "2026-12-15T13:05:00.000Z";
const TEXTO = "Ajusta a tela de pedidos da Loja Aurora";

/** Uma sessão fictícia: uma fala normal e uma mandada com o agente trabalhando (anexo queued_command). */
function sessao(dir: string): string {
  const pasta = join(dir, "claude", "-loja-aurora");
  mkdirSync(pasta, { recursive: true });
  const arquivo = join(pasta, `${SESSAO}.jsonl`);
  writeLines(arquivo, [
    userRow(SESSAO, "2026-12-15T13:00:00.000Z", "Pedido inicial da Loja Aurora"),
    { type: "attachment", sessionId: SESSAO, uuid: "fila-aurora-1", timestamp: HORA, attachment: { type: "queued_command", prompt: TEXTO, timestamp: HORA } },
  ]);
  return arquivo;
}

describe("tokenomics-queued: hora da mensagem mandada com o agente trabalhando (B-9)", () => {
  test("TK-Q1 queued_command vira mensagem do dono com a hora do anexo", async () => {
    const dir = tmp();
    const cfg = loadConfig(config(dir));
    sessao(dir);
    const db = openDb(join(dir, "obs.db"));
    await ingestAll(db, cfg, [claudeCode]);
    const linhas = db.raw.prepare("SELECT ts, type, name FROM event WHERE body = ?").all(TEXTO) as { ts: string | null; type: string; name: string }[];
    // uma linha só, com a hora do anexo, tipo message e nome user
    expect(linhas).toEqual([{ ts: HORA, type: "message", name: "user" }]);
    db.close();
  });

  test("TK-Q2 releitura de uma vez: banco antigo (cursor no fim, sem a linha) ganha a linha, nada é apagado, a segunda rodada não relê", async () => {
    const dir = tmp();
    const cfg = loadConfig(config(dir));
    sessao(dir);
    const db = openDb(join(dir, "obs.db"));
    await ingestAll(db, cfg, [claudeCode]);
    // banco antigo: o adaptador antigo não gravava a linha; o cursor já está no fim do arquivo e a marca ainda não existe
    db.raw.prepare("DELETE FROM event WHERE body = ?").run(TEXTO);
    db.raw.prepare("DELETE FROM meta WHERE key = 'tokenomics_queued_v1'").run();
    const totalAntes = (db.raw.prepare("SELECT count(*) AS n FROM event").get() as { n: number }).n;
    // primeiro ingest com a marca ausente: relê os arquivos do claude-code uma vez
    await ingestAll(db, cfg, [claudeCode]);
    expect(db.raw.prepare("SELECT ts, type, name FROM event WHERE body = ?").all(TEXTO)).toEqual([{ ts: HORA, type: "message", name: "user" }]);
    // nada foi apagado: as outras linhas continuam, e só a que faltava entrou
    expect((db.raw.prepare("SELECT count(*) AS n FROM event").get() as { n: number }).n).toBe(totalAntes + 1);
    expect(db.raw.prepare("SELECT value FROM meta WHERE key = 'tokenomics_queued_v1'").get()).toBeDefined();
    // segunda rodada: a marca já existe, então não relê; se alguém apagar a linha, ela não volta
    db.raw.prepare("DELETE FROM event WHERE body = ?").run(TEXTO);
    await ingestAll(db, cfg, [claudeCode]);
    expect(db.raw.prepare("SELECT count(*) AS n FROM event WHERE body = ?").get(TEXTO)).toEqual({ n: 0 });
    db.close();
  });

  test("TK-Q3 hora já gravada não é trocada pela releitura", async () => {
    const dir = tmp();
    const cfg = loadConfig(config(dir));
    sessao(dir);
    const db = openDb(join(dir, "obs.db"));
    await ingestAll(db, cfg, [claudeCode]);
    // a hora gravada é outra; o arquivo diz HORA. Quem já tem hora fica como está.
    db.raw.prepare("UPDATE event SET ts = ? WHERE body = ?").run("2026-12-15T12:00:00.000Z", TEXTO);
    db.raw.prepare("DELETE FROM meta WHERE key = 'tokenomics_queued_v1'").run();
    await ingestAll(db, cfg, [claudeCode]);
    const ts = (db.raw.prepare("SELECT ts FROM event WHERE body = ?").get(TEXTO) as { ts: string }).ts;
    expect(ts).toBe("2026-12-15T12:00:00.000Z");
    db.close();
  });

  test("TK-Q4 mensagem automática (pasta de teste ou laço sdk-cli) é message/user com ref automatico, e a conta a ignora", async () => {
    const dir = tmp();
    const cfg = loadConfig(config(dir));
    const pasta = join(dir, "claude", "-tmp-prova");
    mkdirSync(pasta, { recursive: true });
    const TEXTO_AUTO = "Mensagem automática da Loja Aurora";
    writeLines(join(pasta, "auto.jsonl"), [userRow("auto-aurora", "2026-12-15T14:00:00.000Z", TEXTO_AUTO)]);
    const pasta2 = join(dir, "claude", "-loja-aurora");
    mkdirSync(pasta2, { recursive: true });
    const TEXTO_SDK = "Laço da Loja Aurora";
    writeLines(join(pasta2, "sdk.jsonl"), [{ ...userRow("sdk-aurora", "2026-12-15T14:10:00.000Z", TEXTO_SDK), entrypoint: "sdk-cli" }]);
    const db = openDb(join(dir, "obs.db"));
    await ingestAll(db, cfg, [claudeCode]);
    const linhas = db.raw.prepare("SELECT type, name, ref FROM event WHERE body IN (?, ?) ORDER BY body").all(TEXTO_AUTO, TEXTO_SDK) as { type: string; name: string; ref: string }[];
    // nunca vira context: outras telas leem type='message'
    expect(linhas).toHaveLength(2);
    for (const l of linhas) expect(l).toEqual({ type: "message", name: "user", ref: "automatico" });
    // a conta ignora as automáticas: nenhuma das duas entra nos instantes do dono
    const instantes = mensagensDoDono(db);
    expect(instantes).not.toContain(Date.parse("2026-12-15T14:00:00.000Z"));
    expect(instantes).not.toContain(Date.parse("2026-12-15T14:10:00.000Z"));
    db.close();
  });

  test("TK-M1 linha isMeta, isCompactSummary, isVisibleInTranscriptOnly ou isSidechain é message com ref automatico e a conta a ignora", async () => {
    const dir = tmp();
    const cfg = loadConfig(config(dir));
    const pasta = join(dir, "claude", "-loja-aurora");
    mkdirSync(pasta, { recursive: true });
    const marcas = ["isMeta", "isCompactSummary", "isVisibleInTranscriptOnly", "isSidechain"];
    const textos = marcas.map((m) => `Texto marcado por ${m} da Loja Aurora`);
    writeLines(
      join(pasta, "meta.jsonl"),
      marcas.map((m, i) => ({ ...userRow("meta-aurora", `2026-12-15T16:${10 + i}:00.000Z`, textos[i]), [m]: true })),
    );
    const db = openDb(join(dir, "obs.db"));
    await ingestAll(db, cfg, [claudeCode]);
    const linhas = db.raw.prepare("SELECT type, name, ref, body FROM event WHERE body IN (?, ?, ?, ?)").all(...textos) as { type: string; name: string; ref: string; body: string }[];
    // nunca vira context: outras telas leem type='message'
    expect(linhas).toHaveLength(4);
    for (const l of linhas) expect(l).toMatchObject({ type: "message", name: "user", ref: "automatico" });
    // a conta do dono ignora todas
    const instantes = mensagensDoDono(db);
    for (const hora of ["16:10", "16:11", "16:12", "16:13"]) expect(instantes).not.toContain(Date.parse(`2026-12-15T${hora}:00.000Z`));
    db.close();
  });

  test("TK-Q5 releitura com a marca tokenomics_ref_v1 ausente: linha antiga ganha ref, nada some, type e ts ficam, a segunda rodada não relê", async () => {
    const dir = tmp();
    const cfg = loadConfig(config(dir));
    const pasta = join(dir, "claude", "-loja-aurora");
    mkdirSync(pasta, { recursive: true });
    const TEXTO_ANTIGO = "Mensagem antiga da Loja Aurora sem ref";
    writeLines(join(pasta, "antigo.jsonl"), [
      userRow("antigo-aurora", "2026-12-15T17:00:00.000Z", TEXTO_ANTIGO),
      { ...userRow("antigo-aurora", "2026-12-15T17:05:00.000Z", "Outra fala da Loja Aurora"), isMeta: true },
    ]);
    const db = openDb(join(dir, "obs.db"));
    await ingestAll(db, cfg, [claudeCode]);
    // banco antigo: as duas linhas existem, sem ref (o adaptador antigo não marcava)
    db.raw.prepare("UPDATE event SET ref = NULL").run();
    db.raw.prepare("DELETE FROM meta WHERE key = 'tokenomics_ref_v1'").run();
    const totalAntes = (db.raw.prepare("SELECT count(*) AS n FROM event").get() as { n: number }).n;
    const antes = db.raw.prepare("SELECT body, type, name, ts FROM event WHERE body IN (?, ?) ORDER BY body").all(TEXTO_ANTIGO, "Outra fala da Loja Aurora");
    // primeira rodada com a marca ausente: completa o ref das linhas que o adaptador marca como automáticas
    await ingestAll(db, cfg, [claudeCode]);
    expect(db.raw.prepare("SELECT body, ref FROM event WHERE body = ?").get("Outra fala da Loja Aurora")).toEqual({ body: "Outra fala da Loja Aurora", ref: "automatico" });
    expect(db.raw.prepare("SELECT ref FROM event WHERE body = ?").get(TEXTO_ANTIGO)).toEqual({ ref: null });
    // nada some, e type e ts não mudam
    expect((db.raw.prepare("SELECT count(*) AS n FROM event").get() as { n: number }).n).toBe(totalAntes);
    expect(db.raw.prepare("SELECT body, type, name, ts FROM event WHERE body IN (?, ?) ORDER BY body").all(TEXTO_ANTIGO, "Outra fala da Loja Aurora")).toEqual(antes);
    expect(db.raw.prepare("SELECT value FROM meta WHERE key = 'tokenomics_ref_v1'").get()).toBeDefined();
    // segunda rodada: a marca existe, então não relê; uma linha sem ref nova não ganha ref
    db.raw.prepare("UPDATE event SET ref = NULL WHERE body = ?").run("Outra fala da Loja Aurora");
    await ingestAll(db, cfg, [claudeCode]);
    expect(db.raw.prepare("SELECT ref FROM event WHERE body = ?").get("Outra fala da Loja Aurora")).toEqual({ ref: null });
    db.close();
  });
});
