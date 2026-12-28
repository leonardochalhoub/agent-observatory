// F6c fit-390: a 390 px, com o grafo aberto, todo nó fica dentro da caixa depois do enquadramento, com texto de 12 px ou mais.
// Mensagens esperadas na base: FIT-1 "nós fora da caixa" (recebeu os ids dos nós fora); FIT-2 passa na base (guarda).
import type { Page } from "@playwright/test";
import { expect, openRun, test } from "./app";

const grande = (page: Page) =>
  page.route("**/api/runs/*/tree", async (route) => {
    const tree = await (await route.fetch()).json();
    const boss = tree.nodes.find((n: any) => n.id === tree.root);
    const extra = (id: number, over: object) => ({ ...boss, id, externalId: `x${id}`, hasChildren: false, judgment: null, ...over });
    const workers = Array.from({ length: 53 }, (_, i) => extra(5000 + i, { name: `tarefa ${i} com um texto bem longo que precisa quebrar dentro da linha`, role: null }));
    await route.fulfill({ json: { ...tree, nodes: [boss, ...workers], edges: workers.map((w) => ({ from: tree.root, to: w.id, kind: "spawn" })) } });
  });

// execução do porte da 77: 3 juízes, 4 workers (um com 3 sub-workers) e os custos próprios e com filhos
const porte77 = (page: Page) =>
  page.route("**/api/runs/*/tree", async (route) => {
    const tree = await (await route.fetch()).json();
    const boss = tree.nodes.find((n: any) => n.id === tree.root);
    const extra = (id: number, over: object) => ({ ...boss, id, externalId: `x${id}`, hasChildren: false, judgment: null, ...over });
    const workers = Array.from({ length: 4 }, (_, i) => extra(5000 + i, { name: `worker ${i} com um nome longo para quebrar a linha`, role: null, hasChildren: i === 0 }));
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

/** nós fora da caixa do grafo e o menor tamanho de fonte na tela (fonte x escala) */
const medida = (page: Page) =>
  page.evaluate(() => {
    const caixa = document.querySelector<HTMLElement>('[data-testid="graph"]')!.getBoundingClientRect();
    const nos = [...document.querySelectorAll<HTMLElement>(".react-flow__node")];
    const fora = nos.filter((n) => {
      const r = n.getBoundingClientRect();
      return r.left < caixa.left - 0.5 || r.top < caixa.top - 0.5 || r.right > caixa.right + 0.5 || r.bottom > caixa.bottom + 0.5;
    }).map((n) => n.dataset.id);
    const menor = Math.min(...nos.map((n) => parseFloat(getComputedStyle(n.querySelector(".grafo-no")!).fontSize) * (n.getBoundingClientRect().width / n.offsetWidth)));
    return { total: nos.length, fora, menor: Math.round(menor * 10) / 10 };
  });

for (const [nome, simula] of [["porte da 77", false], ["fixture grande", true]] as const)
  test(`FIT-${simula ? 2 : 1}: a 390 com o grafo aberto (${nome}) todo nó fica dentro da caixa, com fonte x escala de 12 px ou mais`, async ({ page, start }) => {
    const app = await start();
    await page.setViewportSize({ width: 390, height: 844 });
    await (simula ? grande : porte77)(page);
    await openRun(page, app, "tree-main");
    await expect.poll(async () => (await medida(page)).total).toBeGreaterThan(1);
    await expect.poll(async () => JSON.stringify((await medida(page)).fora), { message: "nós fora da caixa" }).toBe("[]");
    const m = await medida(page);
    expect(m.menor, `fonte x escala: ${m.menor}`).toBeGreaterThanOrEqual(12);
  });
