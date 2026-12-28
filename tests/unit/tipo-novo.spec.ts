// F69 leitura-em-resumo (folha A), D5: a linha de tipo desconhecido guarda o nome do tipo, quando ele tem cara de nome, e diz se traz consumo.
// As linhas antigas, sem nome, continuam do jeito que estavam. Dados inventados.
import { join } from "node:path";
import { expect, test } from "vitest";
import { motivoDoTipo } from "../../src/server/adapters/tipo-novo";
import { asstRow, config, ingest, tmp, userRow, writeLines } from "./helpers";

test("D5: o motivo leva o nome do tipo; com consumo, diz; sem cara de nome, fica sem nome", () => {
  expect(motivoDoTipo({ type: "marcador_x" })).toBe("tipo desconhecido: marcador_x");
  expect(motivoDoTipo({ type: "marcador_x", message: { usage: { input_tokens: 5 } } })).toBe("tipo desconhecido com consumo: marcador_x");
  expect(motivoDoTipo({ type: "x", detalhe: { costUSD: 0 } })).toBe("tipo desconhecido: x"); // zero não é consumo
  expect(motivoDoTipo({ type: "<b>x</b>" })).toBe("tipo desconhecido"); // não parece nome: não passa
  expect(motivoDoTipo({ type: "a".repeat(42) })).toBe("tipo desconhecido"); // 42 letras: longo demais
  expect(motivoDoTipo({})).toBe("tipo desconhecido");
});

test("D5: a ingestão grava o motivo com o nome do tipo, na linha que o painel não entendeu", async () => {
  const dir = tmp();
  const ts = "2026-12-22T21:00:00.000Z";
  writeLines(join(dir, "claude", "p", "s-novo.jsonl"), [
    userRow("s-novo", ts, "pedido inventado"),
    { ...asstRow("s-novo", ts, "m-novo", "claude-sonnet-5-5", 0, 0), type: "marcador_x" },
  ]);
  const { db } = await ingest(config(dir));
  const motivos = db.raw.prepare("SELECT reason, ignored FROM ingest_issue").all() as { reason: string; ignored: number }[];
  expect(motivos).toEqual([{ reason: "tipo desconhecido: marcador_x", ignored: 1 }]);
});
