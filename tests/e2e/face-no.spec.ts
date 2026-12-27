// F6c face-no: a face do nó fica enxuta: estado numa linha ("✓ concluído*"), sem "sem workers", fileiras de mesma altura.
// Mensagens esperadas na base: FN-1 "texto 'sem workers'"; FN-2 "estado sem node-estado"; FN-3 "alturas da fileira"; FN-4 title inferido e legenda-inferido ausentes.
import type { Page } from "@playwright/test";
import { expect, openRun, test } from "./app";

// execução do porte da 77: 3 juízes, 4 workers (um com 3 sub-workers); um nó com estado inferido
const porte77 = (page: Page) =>
  page.route("**/api/runs/*/tree", async (route) => {
    const tree = await (await route.fetch()).json();
    const boss = tree.nodes.find((n: any) => n.id === tree.root);
    const extra = (id: number, over: object) => ({ ...boss, id, externalId: `x${id}`, hasChildren: false, judgment: null, ...over });
    const workers = Array.from({ length: 4 }, (_, i) => {
      const inferido = i === 2;
      return extra(5000 + i, {
        name: i === 1 ? "worker com um nome bem mais longo para quebrar a linha duas vezes" : `worker ${i}`,
        role: null,
        hasChildren: i === 0,
        statusInferred: inferido,
        status: "done",
        // O estado resolvido é próprio de cada nó. O do supervisor não descreve estes workers.
        estado: inferido
          ? { codigo: "sem-resultado", texto: "Sem resultado", motivo: "terminou, resultado não registrado: sucesso não confirmado", prova: "dedução do registro" }
          : { codigo: "concluido", texto: "Concluído", motivo: null, prova: "registro da execução" },
      });
    });
    const subs = Array.from({ length: 3 }, (_, i) => extra(7000 + i, { name: `sub ${i}`, role: null }));
    const juizes = Array.from({ length: 3 }, (_, i) => extra(9000 + i, { name: `juiz ${i}`, role: "judge", judgment: { judgeType: "revisor", verdict: "aprovado" } }));
    await route.fulfill({
      json: {
        ...tree,
        nodes: [boss, ...workers, ...subs, ...juizes],
        edges: [
          ...workers.map((w) => ({ from: tree.root, to: w.id, kind: "spawn" })),
          ...subs.map((w) => ({ from: 5000, to: w.id, kind: "spawn" })),
          ...juizes.map((j) => ({ from: j.id, to: tree.root, kind: "participated" })),
        ],
      },
    });
  });
const grande = (page: Page) =>
  page.route("**/api/runs/*/tree", async (route) => {
    const tree = await (await route.fetch()).json();
    const boss = tree.nodes.find((n: any) => n.id === tree.root);
    const extra = (id: number, over: object) => ({ ...boss, id, externalId: `x${id}`, hasChildren: false, judgment: null, ...over });
    const workers = Array.from({ length: 53 }, (_, i) => extra(5000 + i, { name: `tarefa ${i} com um texto bem longo que precisa quebrar dentro da linha`, role: null }));
    await route.fulfill({ json: { ...tree, nodes: [boss, ...workers], edges: workers.map((w) => ({ from: tree.root, to: w.id, kind: "spawn" })) } });
  });

const CASOS = [["porte da 77", porte77], ["fixture grande", grande], ["fixture comum", async () => {}]] as const;

for (const [nome, simula] of CASOS) {
  test(`FN-1/FN-2: (${nome}) nenhum nó diz "sem workers" e o estado ocupa uma linha em todo nó de agente`, async ({ page, start }) => {
    const app = await start();
    await page.setViewportSize({ width: 1440, height: 900 });
    await simula(page);
    await openRun(page, app, "tree-main");
    await expect(page.getByTestId("node").first()).toBeVisible();
    for (const n of await page.getByTestId("node").all()) expect(await n.innerText(), "texto 'sem workers'").not.toContain("sem workers");
    const estados = await page.getByTestId("node-estado").evaluateAll((els) =>
      els.map((e) => Math.round((e as HTMLElement).offsetHeight / parseFloat(getComputedStyle(e).lineHeight))));
    expect(estados.length, "estado sem node-estado").toBe(await page.getByTestId("node").count());
    expect(estados.every((l) => l === 1), `linhas do estado: ${estados}`).toBe(true);
  });

  test(`FN-3: (${nome}) os nós da mesma fileira têm a mesma altura (1 px de folga)`, async ({ page, start }) => {
    const app = await start();
    await page.setViewportSize({ width: 1440, height: 900 });
    await simula(page);
    await openRun(page, app, "tree-main");
    const fileiras = () =>
      page.locator(".react-flow__node").evaluateAll((els) => {
        const por = new Map<number, number[]>();
        for (const e of els) {
          const t = parseFloat((e as HTMLElement).style.transform.match(/translate\(([-\d.]+)px, ([-\d.]+)px\)/)?.[2] ?? "0");
          const k = Math.round(t);
          por.set(k, [...(por.get(k) ?? []), (e as HTMLElement).offsetHeight]);
        }
        return [...por].map(([y, hs]) => ({ y, min: Math.min(...hs), max: Math.max(...hs), n: hs.length }));
      });
    await expect.poll(async () => (await fileiras()).every((f) => f.max - f.min <= 1), { message: "alturas da fileira" }).toBe(true);
    expect((await fileiras()).length).toBeGreaterThan(1);
  });
}

test("FN-4: nó com estado deduzido não afirma sucesso: sem asterisco, com o motivo no title; a legenda não tem mais 'inferido'", async ({ page, start }) => {
  const app = await start();
  await page.setViewportSize({ width: 1440, height: 900 });
  await porte77(page);
  await openRun(page, app, "tree-main");
  const inferido = page.locator('[data-external-id="x5002"]').getByTestId("node-estado");
  await expect(inferido).toHaveAttribute("title", "terminou, resultado não registrado: sucesso não confirmado");
  await expect(inferido).toHaveText("– Sem resultado");
  await expect(page.locator('[data-external-id="x5000"]').getByTestId("node-estado")).toHaveText("✓ Concluído");
  await expect(page.getByTestId("legenda-inferido")).toHaveCount(0);
});
