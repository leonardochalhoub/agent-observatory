// Factory nas execuções (tarefa 243): o número de cada factory é o que a lista mostra com `factory=`. Tudo inventado.
import { afterEach, expect, test, vi } from "vitest";
import { GET } from "../../src/app/api/runs/route";
import { execucao, prepara, SEM } from "./factory-nas-contas-cena";

vi.mock("../../src/server/runtime", async (importOriginal) => {
  const real: any = await importOriginal();
  const { openDb: abre } = await import("../../src/server/db");
  return { ...real, now: () => new Date("2026-12-22T22:00:00.000Z"), reply: (make: any) => Response.json(make(abre(process.env.OBS_DB!))) };
});
afterEach(() => vi.unstubAllEnvs());

/** 1 (aurora) chama 2 (horta): duas factories na mesma linha. 3 (horta) é de ontem, na mesma semana. 4 não tem factory. */
function cena() {
  const db = prepara();
  execucao(db, 1, "/home/fake/orca/workspaces/aurora-app/canteiro", 120, 60);
  execucao(db, 2, "/home/fake/orca/workspaces/horta-app/canteiro", 110, 70);
  execucao(db, 3, "/home/fake/orca/workspaces/horta-app/canteiro", 1800, 1790);
  execucao(db, 4, "/home/fake/avulsa", 30, 20);
  db.raw.prepare("INSERT INTO edge (from_id, to_id, kind, evidence, inferred, origin) VALUES (1, 2, 'spawn', 'teste', 0, 'teste')").run();
}
const pede = async (q: string) => (await (await GET(new Request(`http://localhost/api/runs${q}`))).json()) as any;

// hoje: linhas sem escolha = 1 e 4 (a 2 é chamada pela 1); com horta, a 2 vira linha. Na semana entra a 3.
const CASOS = [
  { periodo: "dia", total: 2, porFactory: { aurora: 1, horta: 1, padaria: 0, [SEM]: 1 } }, // 1 + 1 + 0 + 1 = 3 > 2
  { periodo: "semana", total: 3, porFactory: { aurora: 1, horta: 2, padaria: 0, [SEM]: 1 } }, // 1 + 2 + 0 + 1 = 4 > 3
];

test.each(CASOS)("NE-1 $periodo: o número de cada factory é o count da lista com factory=", async ({ periodo, total, porFactory }) => {
  cena();
  const todas = await pede(`?limit=50&periodo=${periodo}`);
  expect(todas.count).toBe(total);
  expect(todas.porFactory).toEqual(porFactory);
  const vistas = new Set<number>();
  for (const [id, n] of Object.entries(porFactory)) {
    const uma = await pede(`?limit=50&periodo=${periodo}&factory=${id}`);
    expect(uma.count, id).toBe(n);
    for (const r of uma.runs) vistas.add(r.id);
  }
  // toda linha sem escolha aparece em pelo menos uma factory
  expect(todas.runs.filter((r: any) => !vistas.has(r.id))).toEqual([]);
});

test("NE-2 a busca vale para o número como vale para a lista", async () => {
  cena();
  const todas = await pede("?limit=50&q=nada-casa-com-isto");
  expect(todas.porFactory).toEqual({ aurora: 0, horta: 0, padaria: 0, [SEM]: 0 });
});
