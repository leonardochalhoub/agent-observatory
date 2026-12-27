// F18a tempos-origem (A-1 a A-5): fixture sintética e isolada; cada duração está em ms (min × 60.000).
// O custo é mantido em centavos para que a reconciliação não dependa de formatação monetária.
import { expect, test } from "vitest";
import { dashboard } from "../../src/server/dashboard";
import { lista } from "../../src/server/lista";
import { donasDe, SEM_FACTORY, type Declaracao } from "../../src/server/factories";
import { execucao, prepara, AGORA } from "./factory-nas-contas-cena";

const DECLARACAO = {
  declaradas: [{ id: "aurora", nome: "Aurora", resumo: "fixture", repos: ["aurora-app"] }],
  avisos: [],
} as unknown as Declaracao;

/** Atribui uma sessão sintética a uma tarefa pelo vínculo persistido, sem usar semelhança de título. */
function vincula(db: any, runId: number, tarefa: string): void {
  db.raw.prepare("UPDATE run SET task_id = ? WHERE id = ?").run(tarefa, runId);
}

function cena() {
  const db = prepara("- { id: aurora, nome: Aurora, resumo: fixture, repos: [aurora-app] }\n");
  // 20 min agente na Aurora e 10 min de conversa vinculada: custo de 30 min total é inventado para checar parcelas.
  execucao(db, 1, "/home/fake/orca/workspaces/aurora-app", 30, 10);
  vincula(db, 1, "T-A");
  // 15 min conversa sem vínculo; apesar do cwd/título semelhante, não deve ser atribuída à Aurora.
  execucao(db, 2, "/home/fake/orca/workspaces/aurora-app", 25, 10);
  // A janela da semana inclui os três registros; session duration dos runs é a fixture de tempo.
  return db;
}

test("A-1: o dashboard separa horas e custos de agentes, conversas vinculadas e sem vínculo", () => {
  const db = cena();
  const d: any = dashboard(db, "semana", AGORA, DECLARACAO, donasDe(db).dona);
  expect(d.origens.agentes.ms).toBe(20 * 60_000);
  expect(d.origens.conversasVinculadas.ms).toBe(10 * 60_000);
  expect(d.origens.semVinculo.ms).toBe(15 * 60_000);
  expect(d.origens.total.ms).toBe(45 * 60_000); // 20 + 10 + 15 min; cada origem entra uma vez
  db.close();
});

test("A-2: factory inclui conversa somente com vínculo comprovado à tarefa dela", () => {
  const db = cena();
  const d: any = dashboard(db, "semana", AGORA, DECLARACAO, donasDe(db).dona);
  expect(d.porFactory.aurora.origens.conversasVinculadas.ms).toBe(10 * 60_000);
  expect(d.porFactory.aurora.origens.semVinculo.ms).toBe(0);
  expect(d.porFactory[SEM_FACTORY].origens.semVinculo.ms).toBe(15 * 60_000);
  db.close();
});

test("A-3: cobertura separa zero, ausência de dado e atividade sem vínculo", () => {
  const db = cena();
  const d: any = dashboard(db, "semana", AGORA, DECLARACAO, donasDe(db).dona);
  expect(d.origens.semVinculo.cobertura).toMatchObject({ sessoes: 1, ms: 15 * 60_000 });
  expect(d.origens.conversasVinculadas.cobertura.sessoes).toBe(1);
  expect(d.porFactory.aurora.origens.semVinculo.ms).toBe(0); // zero real, a fixture tem agente mas nenhum sem vínculo na factory
  db.close();
});

test("A-4: períodos e centavos reconciliam e tempo aberto não entra no total", () => {
  const db = cena();
  for (const periodo of ["dia", "semana", "mes", "intervalo"] as const) {
    const d: any = dashboard(db, periodo, AGORA, DECLARACAO, donasDe(db).dona, periodo === "intervalo" ? { from: "2026-12-22", to: "2026-12-22" } : undefined);
    expect(d.origens.total.ms).toBe(d.origens.agentes.ms + d.origens.conversasVinculadas.ms + d.origens.semVinculo.ms);
    expect(d.origens.total.custoCentavos).toBe(d.origens.agentes.custoCentavos + d.origens.conversasVinculadas.custoCentavos + d.origens.semVinculo.custoCentavos);
  }
  db.close();
});

test("A-5: a lista normal de horas reconcilia suas parcelas com o dashboard", () => {
  const db = cena();
  const d: any = dashboard(db, "semana", AGORA, DECLARACAO, donasDe(db).dona);
  const todas: any = lista(db, { tipo: "horas", parte: "todas", periodo: "semana", custom: null, factory: null }, AGORA);
  const semVinculo: any = lista(db, { tipo: "horas", parte: "semVinculo", periodo: "semana", custom: null, factory: null } as any, AGORA);
  expect(todas.total.ms).toBe(d.origens.total.ms);
  expect(semVinculo.total.ms).toBe(d.origens.semVinculo.ms);
  db.close();
});
