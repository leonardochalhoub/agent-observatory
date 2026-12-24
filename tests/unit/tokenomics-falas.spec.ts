// Folha tokenomics-falas, B-1 a B-4: limpeza da fala (contexto e avisos), cópia da mesma fala e Codex fora da conta.
// Dados inventados (Loja Aurora). Nenhuma fala real neste arquivo.
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { claudeCode } from "../../src/server/adapters/claude-code";
import { loadConfig } from "../../src/server/config";
import { openDb } from "../../src/server/db";
import { ingestAll } from "../../src/server/ingest";
import { falaDoDono, mensagensDoDono } from "../../src/server/tokenomics";
import { config, tmp, userRow, writeLines } from "./helpers";

const CONTEXTO = "<orca_context>\nDados internos da Loja Aurora.\n</orca_context>";

describe("tokenomics-falas: limpeza da fala do dono (B-2, B-3)", () => {
  test("TK-F1 fala depois de </orca_context> é a que conta: o que vem antes some", () => {
    const texto = `${CONTEXTO}\n\nAjusta a vitrine da Loja Aurora`;
    expect(falaDoDono(texto)).toBe("Ajusta a vitrine da Loja Aurora");
    // com dois blocos de contexto, vale o que vem depois do último
    const dois = `${CONTEXTO}\n${CONTEXTO}\nFecha o pedido da Loja Aurora`;
    expect(falaDoDono(dois)).toBe("Fecha o pedido da Loja Aurora");
    // só contexto, sem fala: não é fala
    expect(falaDoDono(CONTEXTO)).toBeNull();
  });

  test("TK-F2 aviso em bloco <<< >>> e parágrafo entre colchetes saem antes da fala", () => {
    // bloco de aviso antes da fala: vale o que vem depois do último bloco fechado
    const bloco = "[Orca: aviso da Loja Aurora\n<<<\nlinha de aviso\n>>>\nRevisa o estoque da Loja Aurora";
    expect(falaDoDono(bloco)).toBe("Revisa o estoque da Loja Aurora");
    // parágrafo entre colchetes que começa com [Orca: sai inteiro, com o parágrafo
    const paragrafo = "[Orca: aviso de rotina]\n\nMuda o banner da Loja Aurora";
    expect(falaDoDono(paragrafo)).toBe("Muda o banner da Loja Aurora");
    // aviso [Your SOUL sem marca de fim não tem fala
    expect(falaDoDono("[Your SOUL da Loja Aurora]")).toBeNull();
  });
});

describe("tokenomics-falas: cópia e origem (B-1, B-4)", () => {
  test("TK-F3 cópia da mesma fala em 1 h conta uma vez; em 2 h conta duas; fala curta nunca é cópia", async () => {
    const dir = tmp();
    const cfg = loadConfig(config(dir));
    const pasta = join(dir, "claude", "-loja-aurora");
    mkdirSync(pasta, { recursive: true });
    const LONGO = "Troca o cupom da Loja Aurora por um mais curto";
    const CURTO = "Sim, pode"; // 9 caracteres: nunca é cópia
    writeLines(join(pasta, "copias.jsonl"), [
      userRow("copia-1", "2026-12-15T13:00:00.000Z", LONGO),
      userRow("copia-2", "2026-12-15T13:30:00.000Z", LONGO), // cópia em 30 min: não conta
      userRow("copia-3", "2026-12-15T15:30:00.000Z", LONGO), // cópia depois de 2 h da contada: conta
      userRow("curto-1", "2026-12-15T13:40:00.000Z", CURTO),
      userRow("curto-2", "2026-12-15T13:41:00.000Z", CURTO), // curta: conta as duas
    ]);
    const db = openDb(join(dir, "obs.db"));
    await ingestAll(db, cfg, [claudeCode]);
    const instantes = mensagensDoDono(db);
    expect(instantes).toEqual(
      [
        Date.parse("2026-12-15T13:00:00.000Z"),
        Date.parse("2026-12-15T13:40:00.000Z"),
        Date.parse("2026-12-15T13:41:00.000Z"),
        Date.parse("2026-12-15T15:30:00.000Z"),
      ].sort((a, b) => a - b),
    );
    db.close();
  });

  test("TK-C1 mensagem de Codex não conta, mesmo com fala válida", async () => {
    const dir = tmp();
    const cfg = loadConfig(config(dir));
    const pasta = join(dir, "claude", "-loja-aurora");
    mkdirSync(pasta, { recursive: true });
    writeLines(join(pasta, "claude.jsonl"), [userRow("c-1", "2026-12-15T13:00:00.000Z", "Pedido da Loja Aurora no Claude")]);
    const db = openDb(join(dir, "obs.db"));
    await ingestAll(db, cfg, [claudeCode]);
    // a mesma linha, mas numa execução de Codex: a conta tem de deixá-la de fora
    db.raw.prepare("UPDATE run SET source = 'codex'").run();
    expect(mensagensDoDono(db)).toEqual([]);
    db.close();
  });
});

describe("tokenomics-falas: começos automáticos", () => {
  test("TK-F4 linha de cada começo da lista não conta; a mesma palavra no meio de uma fala conta", async () => {
    const dir = tmp();
    const cfg = loadConfig(config(dir));
    const pasta = join(dir, "claude", "-loja-aurora");
    mkdirSync(pasta, { recursive: true });
    const comecos = ["Base directory for this skill", "[Image: source:", "Another Claude session", "Card google-setup", "One line per fact", "# Update Config Skill", "# Define Command", "# Design Command", "[imagem omitida] [Orca", "Resumo semanal do "];
    const hora = (i: number) => `2026-12-15T${String(8 + i).padStart(2, "0")}:00:00.000Z`;
    writeLines(join(pasta, "comecos.jsonl"), [
      ...comecos.map((c, i) => ({ ...userRow("comeco", hora(i), `${c} da Loja Aurora, linha automática`), uuid: `comeco-${i}` })),
      { ...userRow("comeco", hora(comecos.length), "leia o Base directory for this skill da Loja Aurora"), uuid: "comeco-fala" },
    ]);
    const db = openDb(join(dir, "obs.db"));
    await ingestAll(db, cfg, [claudeCode]);
    expect(mensagensDoDono(db)).toEqual([Date.parse(hora(comecos.length))]);
    db.close();
  });
});
