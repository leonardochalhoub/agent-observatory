// F18a caixa-brilho: cada caixa do grafo mostra o estado em ícone, texto e contorno com brilho de cor própria.
// A árvore é simulada (o servidor ainda não manda `estado` em toda execução); nada se move: sem animação nem transição.
import type { Page } from "@playwright/test";
import { expect, node, openRun, test } from "./app";

const CODIGOS = ["criado", "andamento", "esperando", "ocioso", "concluido", "falhou", "sem-resultado", "sem-sinal"] as const;
const TEXTO: Record<string, string> = { criado: "Criado", andamento: "Em andamento", esperando: "Esperando WORKER", ocioso: "Ocioso", concluido: "Concluído", falhou: "Com erro", "sem-resultado": "Sem resultado", "sem-sinal": "Sem sinal" };
const ICONE: Record<string, string> = { criado: "◌", andamento: "●", esperando: "◐", ocioso: "○", concluido: "✓", falhou: "✕", "sem-resultado": "–", "sem-sinal": "?" };
const estado = (codigo: string, motivo: string | null = null) => ({ codigo, texto: TEXTO[codigo], motivo, prova: "registro de teste" });

/** Um supervisor, um worker por estado, três tentativas da mesma etapa em sequência e dois juízes (aceito e refutado). `concluidos` acrescenta workers concluídos. */
const simula = (page: Page, concluidos = 0, juizes = 2) =>
  page.route("**/api/runs/*/tree", async (route) => {
    const tree = await (await route.fetch()).json();
    const boss = tree.nodes.find((n: any) => n.id === tree.root);
    const nulo = { ...boss.own, startedAt: null, endedAt: null };
    const extra = (id: number, over: object) => ({ ...boss, id, externalId: `x${id}`, hasChildren: false, judgment: null, papel: "worker", role: null, own: nulo, ...over });
    const porEstado = CODIGOS.map((c, i) => extra(5000 + i, { name: `etapa ${c}`, estado: estado(c, ["falhou", "sem-resultado", "sem-sinal"].includes(c) ? `motivo de ${c}` : null) }));
    const tentativas = [["17:55:41", "17:56:32"], ["17:57:27", "17:57:31"], ["18:00:50", "18:01:22"]].map(([de, ate], i) =>
      extra(6000 + i, { name: "etapa refeita", estado: estado(i < 2 ? "falhou" : "concluido", i < 2 ? "a tentativa foi substituída por outra" : null), own: { ...nulo, startedAt: `2026-12-22T${de}Z`, endedAt: `2026-12-22T${ate}Z` } }));
    const feitos = Array.from({ length: concluidos }, (_, i) => extra(7000 + i, { name: `feito ${i}`, estado: estado("concluido") }));
    const juizesN = Array.from({ length: juizes }, (_, i) =>
      extra(9000 + i, { name: `juiz ${i}`, papel: "juiz", role: "judge", estado: estado("ocioso"), judgment: { verdict: i === 1 || i === juizes - 1 ? "REFUTED" : "UPHELD", passes: 1, judgeType: "codigo", judgeTemperature: null } }));
    const filhos = [...porEstado, ...tentativas, ...feitos];
    await route.fulfill({ json: { ...tree, nodes: [{ ...boss, estado: estado("andamento") }, ...filhos, ...juizesN], edges: [...filhos.map((w) => ({ from: tree.root, to: w.id, kind: "spawn" })), ...juizesN.map((j) => ({ from: j.id, to: tree.root, kind: "participated" }))] } });
  });

const css = (page: Page, id: string) =>
  node(page, id).evaluate((e) => {
    const s = getComputedStyle(e.closest(".react-flow__node")!);
    return { largura: parseFloat(s.borderTopWidth), estilo: s.borderTopStyle, sombra: s.boxShadow, fundo: s.backgroundImage, animacao: s.animationName, transicao: s.transitionDuration, cor: s.borderTopColor };
  });

test("CB-1: cada estado tem ícone, texto, atributo, classe e contorno próprios; sem asterisco, sem inferido", async ({ page, start }) => {
  const app = await start();
  await page.setViewportSize({ width: 1248, height: 790 });
  await simula(page);
  await openRun(page, app, "tree-main");
  for (const c of CODIGOS) {
    const no = node(page, `x${5000 + CODIGOS.indexOf(c)}`);
    await expect(no).toHaveAttribute("data-estado", c);
    await expect(no.getByTestId("node-estado")).toHaveText(`${ICONE[c]} ${TEXTO[c]}`);
    await expect(page.locator(`.react-flow__node.caixa-${c}`).first()).toBeVisible();
  }
  const [criado, andamento, esperando, ocioso, concluido, falhou, semres, semsinal] = await Promise.all(CODIGOS.map((_, i) => css(page, `x${5000 + i}`)));
  // 1,5 px na folha de estilo; o navegador a 1× desenha 1 px (a medida calculada arredonda para baixo)
  expect(criado!.estilo).toBe("dashed");
  expect(criado!.largura).toBeGreaterThanOrEqual(1);
  expect(criado!.largura).toBeLessThanOrEqual(1.5);
  expect([semsinal!.estilo, semsinal!.largura, semsinal!.sombra]).toEqual(["dotted", 1, "none"]);
  expect([ocioso!.estilo, ocioso!.largura, concluido!.largura, semres!.largura]).toEqual(["solid", 1, 1, 1]);
  // a faixa de 5 px no topo é 2 px de borda + 3 px de sombra interna: borda de 5 px cobria a ponta da seta que chega ao topo (A-5)
  expect([falhou!.estilo, falhou!.largura, falhou!.sombra], "2 px de borda e faixa interna no topo").toEqual(["solid", 2, expect.stringContaining("inset")]);
  for (const a of [andamento!, esperando!]) {
    expect(a.largura).toBe(2);
    expect(a.fundo).toContain("conic-gradient");
  }
  for (const c of [criado!, andamento!, esperando!, ocioso!, concluido!, falhou!, semres!]) expect(c.sombra).not.toBe("none");
  const sombras = new Set([criado, andamento, esperando, ocioso, concluido, falhou, semres].map((c) => c!.sombra));
  expect(sombras.size, "cada estado tem um brilho de cor própria").toBe(7);
  await expect(page.getByTestId("legenda-inferido")).toHaveCount(0);
  await expect(page.getByTestId("node-estado").filter({ hasText: /\*|inferido/ })).toHaveCount(0);
});

test("CB-2: falhou, sem resultado e sem sinal dizem o motivo embaixo; o title traz motivo ou prova", async ({ page, start }) => {
  const app = await start();
  await simula(page);
  await openRun(page, app, "tree-main");
  for (const c of ["falhou", "sem-resultado", "sem-sinal"]) {
    const no = node(page, `x${5000 + CODIGOS.indexOf(c as any)}`);
    await expect(no.getByTestId("node-motivo")).toHaveText(`motivo de ${c}`);
    await expect(no.getByTestId("node-estado")).toHaveAttribute("title", `motivo de ${c}`);
  }
  await expect(node(page, "x5004").getByTestId("node-motivo")).toHaveCount(0);
  await expect(node(page, "x5004").getByTestId("node-estado")).toHaveAttribute("title", "registro de teste");
});

test("CB-3: o veredito vence no juiz; o grupo de 8 juízes diz aceitos e refutados, nunca UPHELD nem REFUTED", async ({ page, start }) => {
  const app = await start();
  await simula(page);
  await openRun(page, app, "tree-main");
  await expect(node(page, "x9000").getByTestId("node-estado")).toHaveText("✓ Aceito");
  await expect(node(page, "x9001").getByTestId("node-estado")).toHaveText("✕ Refutado");
  await expect(node(page, "x9000")).toHaveAttribute("data-estado", "concluido");
  await expect(node(page, "x9001")).toHaveAttribute("data-estado", "falhou");
  await expect(page.getByTestId("graph")).not.toContainText(/UPHELD|REFUTED/);
  await page.unroute("**/api/runs/*/tree");
  await simula(page, 0, 8);
  await openRun(page, app, "tree-main");
  await expect(page.getByTestId("grupo-resumo").first()).toContainText("6 aceitos · 2 refutados");
});

test("CB-4: a mesma etapa refeita em sequência vira um cartão só, com o id da primeira e a situação da última", async ({ page, start }) => {
  const app = await start();
  await simula(page);
  await openRun(page, app, "tree-main");
  // as três tentativas (17:55, 17:57 e 18:00 em UTC) viram o cartão x6000; x6001 e x6002 não aparecem como caixas
  await expect(node(page, "x6000")).toContainText("etapa refeita");
  await expect(node(page, "x6000").getByTestId("node-estado")).toHaveText("✓ Concluído");
  await expect(node(page, "x6000").getByTestId("node-vez")).toHaveText("3ª tentativa");
  await expect(node(page, "x6001")).toHaveCount(0);
  await expect(node(page, "x6002")).toHaveCount(0);
  await expect(node(page, "x5000").getByTestId("node-vez")).toHaveCount(0);
});

test("CB-5: nada se move: sem animação nem transição nas caixas", async ({ page, start }) => {
  const app = await start();
  await simula(page);
  await openRun(page, app, "tree-main");
  for (let i = 0; i < CODIGOS.length; i++) {
    const c = await css(page, `x${5000 + i}`);
    expect([c.animacao, c.transicao.split(",").every((d) => parseFloat(d) === 0)], CODIGOS[i]).toEqual(["none", true]);
  }
});

test("CB-6: com 20 ou mais concluídas o grafo fica denso e o brilho delas cai", async ({ page, start }) => {
  const app = await start();
  await simula(page, 25);
  await openRun(page, app, "tree-main");
  await expect(page.getByTestId("graph")).toHaveAttribute("data-denso", "true");
  await page.unroute("**/api/runs/*/tree");
  await simula(page, 3);
  await openRun(page, app, "tree-main");
  await expect(page.getByTestId("graph")).not.toHaveAttribute("data-denso", "true");
});

for (const [w, h] of [[1248, 790], [984, 662]] as const)
  for (const tema of ["dark", "light"] as const)
    test(`CB-7: ${w}×${h} no tema ${tema}: tokens do tema e linha do estado dentro da caixa`, async ({ page, start }) => {
      const app = await start();
      await page.setViewportSize({ width: w, height: h });
      await simula(page);
      await openRun(page, app, "tree-main");
      await page.evaluate((t) => document.documentElement.setAttribute("data-theme", t), tema);
      const tokens = await page.evaluate(() => Object.fromEntries(["--ok", "--erro", "--espera", "--criado", "--ocioso", "--semres", "--semsin", "--run-c", "--ok-t", "--run-t", "--espera-t", "--semsin-t"].map((k) => [k, getComputedStyle(document.documentElement).getPropertyValue(k).trim().toLowerCase()])));
      const certo = tema === "dark"
        ? { "--ok": "#3ddc97", "--erro": "#ff5d6c", "--espera": "#ff9f43", "--criado": "#b39dff", "--ocioso": "#5b8def", "--semres": "#c9d3d8", "--semsin": "#7f969e", "--run-c": "#7fd8ff" }
        : { "--ok": "#0e8a55", "--erro": "#d12d3f", "--espera": "#c25e00", "--criado": "#6b4fd8", "--ocioso": "#2f5fd0", "--semres": "#5a6b73", "--semsin": "#6b7b83", "--run-c": "#0891c8" };
      expect(tokens).toMatchObject(certo);
      if (tema === "light") expect([tokens["--ok-t"], tokens["--run-t"], tokens["--espera-t"], tokens["--semsin-t"]]).toEqual(["#0b7a4b", "#06719c", "#b05500", "#5f6f77"]);
      for (const c of CODIGOS) {
        const caixa = node(page, `x${5000 + CODIGOS.indexOf(c)}`);
        await expect(caixa.getByTestId("node-estado")).toBeVisible();
        expect(await caixa.evaluate((e) => e.scrollWidth <= e.clientWidth + 1 && e.querySelector('[data-testid="node-estado"]')!.getBoundingClientRect().right <= e.getBoundingClientRect().right + 1), c).toBe(true);
      }
    });
