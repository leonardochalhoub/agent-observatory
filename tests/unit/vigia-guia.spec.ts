import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, test } from "vitest";
import { leHistorico } from "../../src/server/vigia-historico";

const pastas: string[] = [];
const pasta = () => { const p = mkdtempSync(join(tmpdir(), "vigia-guia-sintetico-")); pastas.push(p); return p; };
afterEach(() => { for (const p of pastas.splice(0)) rmSync(p, { recursive: true, force: true }); });
const jsonl = (p: string, name: string, rows: unknown[]) => writeFileSync(join(p, name), rows.map((r) => JSON.stringify(r)).join("\n") + "\n");
const opts = (periodo: "dia" | "semana", agora: string) => ({ periodo, agora: new Date(agora) });
const OBS_NOW = "2026-01-10T18:00:00.000Z"; // 10/01/2026 15h em São Paulo
type HistoricoComResumo = ReturnType<typeof leHistorico> & {
  resumo: {
    acoes: { total: number };
    desfechos: { ajudou: number; naoMudou: number; atrapalhou: number; semResposta: number };
    custo: { estado: "calculado" | "sem-dado"; valor: number | null };
  };
};

test("VG-U1: resumo por período conta antes do limite de 100 e mantém histórico limitado", () => {
  const p = pasta();
  const rows = Array.from({ length: 137 }, (_, i) => ({ hora_ordem: `2026-01-10T${String(14 + Math.floor(i / 60)).padStart(2, "0")}:${String(i % 60).padStart(2, "0")}:00.000Z`, efeito: i % 2 ? "nada" : "ajudou" }));
  jsonl(p, "historico.jsonl", rows);
  const h = Reflect.apply(leHistorico, undefined, [p, opts("dia", OBS_NOW)]) as HistoricoComResumo;
  expect(h.acoes).toHaveLength(100);
  expect(h.resumo.acoes.total).toBe(137);
  expect(h.resumo.desfechos).toEqual({ ajudou: 69, naoMudou: 68, atrapalhou: 0, semResposta: 0 });
});

test("VG-U2: recorte diário usa dia civil de São Paulo e zero não é ausência", () => {
  const p = pasta();
  jsonl(p, "historico.jsonl", [
    { hora_ordem: "2026-01-10T02:59:59.000Z", efeito: "ajudou" }, // 09/01 23:59:59 em São Paulo
    { hora_ordem: "2026-01-10T03:00:00.000Z", efeito: "nada" }, // 10/01 00:00 em São Paulo
  ]);
  jsonl(p, "chamadas.jsonl", [{ hora: "2026-01-10T03:10:00.000Z", custo: 0 }]);
  const h = Reflect.apply(leHistorico, undefined, [p, opts("dia", "2026-01-10T12:00:00.000Z")]) as HistoricoComResumo;
  expect(h.resumo.acoes.total).toBe(1);
  expect(h.resumo.desfechos.naoMudou).toBe(1);
  expect(h.resumo.custo).toEqual({ estado: "calculado", valor: 0 });
});

test("VG-U3: semana inclui sete dias locais e ausência de arquivo fica sem dado", () => {
  const p = pasta();
  jsonl(p, "historico.jsonl", [{ hora_ordem: "2026-01-05T03:00:00.000Z", efeito: "ajudou" }, { hora_ordem: "2026-01-05T02:59:59.000Z", efeito: "ajudou" }]);
  const h = Reflect.apply(leHistorico, undefined, [p, opts("semana", "2026-01-10T12:00:00.000Z")]) as HistoricoComResumo;
  expect(h.resumo.acoes.total).toBe(1);
  expect(h.resumo.custo).toEqual({ estado: "sem-dado", valor: null });
});
