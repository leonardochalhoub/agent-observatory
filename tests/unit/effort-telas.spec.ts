// T5 effort-telas, dados que as telas leem. Tabela de casos:
// D1 nó: o effort do último registrado; D2 nó sem nenhum: null; D3 chamadas: cada uma com o seu (mudou no meio);
// D4 decisão "modelo e esforço": primeira chamada e cada mudança; D5 sem dado: "esforço não registrado" (nunca padrão);
// D6 Tabela: coluna Esforço depois de Temperatura, com "não registrado" sem dado; D7 texto único do esforço.
import { join } from "node:path";
import { expect, test } from "vitest";
import { celulas, COLUNAS } from "../../src/components/Tabela";
import { esforcoTexto } from "../../src/lib/esforco";
import { openDb } from "../../src/server/db";
import { decisoesDoAgente, tokensDoAgente } from "../../src/server/detail";
import { runTree } from "../../src/server/metrics";
import { tmp } from "./helpers";

function banco(efforts: (string | null)[], model = (_: number) => "claude-sonnet-5-5") {
  const db = openDb(join(tmp(), "obs.db"));
  db.raw.prepare("INSERT INTO run (id, external_id, source, kind, started_at, ended_at, src_path, src_line) VALUES (1,'a','claude-code','main','2026-12-14T12:00:00Z','2026-12-14T12:30:00Z','a.jsonl',1)").run();
  efforts.forEach((e, i) =>
    db.raw
      .prepare("INSERT INTO usage (source, message_id, run_id, ts, provider, model, input, output, effort, src_path, src_line, read_at, origins) VALUES ('claude-code',?,1,?,'anthropic',?,10,5,?,'u.jsonl',?,'x','{}')")
      .run(`m${i}`, `2026-12-14T12:${String(i + 1).padStart(2, "0")}:00Z`, model(i), e, i + 1));
  return db;
}
const no = (db: ReturnType<typeof banco>) => runTree(db, 1).nodes.find((n: any) => n.id === 1) as any;
const decisoes = (db: ReturnType<typeof banco>) => decisoesDoAgente(db, 1, 1)!.decisoes.filter((d) => d.tipo === "modelo").map((d) => d.texto);

test("D1 nó: o effort do nó é o da última chamada com effort registrado; o que mudou no meio mostra o último", () => {
  expect(no(banco(["low", "low", "high"])).effort).toBe("high");
  expect(no(banco(["max", null, null])).effort).toBe("max"); // chamada final sem o campo não apaga o último registrado
});

test("D2 nó sem nenhum effort registrado: null, nunca um padrão", () => {
  expect(no(banco([null, null])).effort).toBeNull();
  expect(no(banco([])).effort).toBeNull();
});

test("D3 cada chamada leva o seu esforço, na ordem da hora", () => {
  const { chamadas } = tokensDoAgente(banco(["low", "high", null]), 1, 1)!;
  expect(chamadas.map((c: any) => c.esforco)).toEqual(["low", "high", null]);
});

test("D4 decisão modelo e esforço: na primeira chamada e quando o esforço ou o modelo mudam", () => {
  expect(decisoes(banco(["low", "low", "high", "high"]))).toEqual([
    "modelo claude-sonnet-5-5 · esforço low",
    "modelo claude-sonnet-5-5 · esforço high",
  ]);
  expect(decisoes(banco(["low", "low"], (i) => (i === 0 ? "claude-sonnet-5-5" : "claude-haiku-5-5")))).toEqual([
    "modelo claude-sonnet-5-5 · esforço low",
    "modelo claude-haiku-5-5 · esforço low",
  ]);
});

test("D5 sem dado: 'esforço não registrado' na primeira chamada e quando o campo some depois de existir", () => {
  expect(decisoes(banco([null, null]))).toEqual(["modelo claude-sonnet-5-5 · esforço não registrado"]);
  expect(decisoes(banco(["xhigh", null]))).toEqual(["modelo claude-sonnet-5-5 · esforço xhigh", "modelo claude-sonnet-5-5 · esforço não registrado"]);
});

test("D6 Tabela: coluna Esforço logo depois de Temperatura; célula com o valor ou 'não registrado'", () => {
  const ids = COLUNAS.map((c) => c.id);
  expect(ids.indexOf("esforco")).toBe(ids.indexOf("temperatura") + 1);
  expect(COLUNAS.find((c) => c.id === "esforco")!.rotulo).toBe("Esforço");
  const tabela = (db: ReturnType<typeof banco>) => celulas(no(db), 0) as any;
  expect(tabela(banco(["low", "high"])).esforco).toEqual({ texto: "high", ordem: "high" });
  expect(tabela(banco([null])).esforco).toEqual({ texto: "não registrado", ordem: null });
});

test("D7 esforcoTexto: valor da fonte ou 'não registrado', sem normalizar nem presumir", () => {
  expect(esforcoTexto("xhigh")).toBe("xhigh");
  expect(esforcoTexto(null)).toBe("não registrado");
  expect(esforcoTexto(undefined)).toBe("não registrado");
  expect(esforcoTexto("")).toBe("não registrado");
});
