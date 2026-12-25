// Periodo tarefas-agile (Tarefas e Agile): o select "Período" antigo sai da aba Tarefas, o padrão é a semana (segunda a domingo),
// e o intervalo De e Até inclui os dois dias. Os textos são os da base (src/i18n/periodo.json). Dados inventados.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";
import { lePeriodo, periodRange } from "../../src/lib/period";

const ROOT = join(__dirname, "..", "..");
const AGORA = new Date("2026-12-23T18:00:00.000Z"); // quarta-feira

test("TP-1 (B-1): Tarefas não tem mais o select id=filtro-periodo; o período vem só do grupo da faixa (B-1)", () => {
  const fonte = readFileSync(join(ROOT, "src/components/Tarefas.tsx"), "utf8");
  expect(fonte).not.toContain('id="filtro-periodo"');
  expect(fonte).not.toContain('htmlFor="filtro-periodo"');
});

test("TP-2 (B-2): sem período, a semana é o padrão; a semana começa na segunda 21/12/2026 e termina antes de 28/12/2026 (B-2)", () => {
  expect(lePeriodo(null)).toBeNull();
  const semana = periodRange("semana", AGORA);
  expect(semana.from.toISOString().slice(0, 10)).toBe("2026-12-21");
  expect(semana.to.toISOString().slice(0, 10)).toBe("2026-12-28"); // fim exclusivo: a meia-noite de segunda seguinte
  expect(semana.label).toContain("21/12/2026");
});

test("TP-3 (B-4): um intervalo De e Até de um dia inclui esse dia inteiro, com fim exclusivo (B-4)", () => {
  const dia = periodRange("intervalo", AGORA, { from: "2026-12-02", to: "2026-12-02" });
  expect(dia.from.toISOString().slice(0, 10)).toBe("2026-12-02");
  expect(dia.to.toISOString().slice(0, 10)).toBe("2026-12-03"); // fim exclusivo: o dia inteiro cabe antes de 03/12
});

test("TP-4 (B-2): o período 'ano' não existe na lista e cai no aviso da base (B-2, entrada)", () => {
  expect(lePeriodo("ano")).toBeNull();
});
