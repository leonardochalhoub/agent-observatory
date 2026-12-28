// F71 cartao-das-tentativas (folha 2): o cartão de um trabalho com várias tentativas, a faixa, a lista, o painel, o celular e a imagem.
// Dados inventados (Loja Aurora). A árvore de `tree-main` é trocada por trabalhos com tentativas; cada conta está em comentário.
import type { Page, Locator, Route } from "@playwright/test";
import type { App } from "./app";
import { expect, node, openRun, test, usd } from "./app";
import { aVista } from "./desenho-cena";
import { abreFolha, abreTarefa, baixa, caixas, dados, espia, grupo, verTodos } from "./imagem";

type Codigo = "andamento" | "falhou" | "concluido";
/** Uma tentativa. Horas em UTC: São Paulo é UTC-3 (12:10Z é 09:10). `nano` null é tentativa sem preço. */
type Tent = { de: string; ate: string | null; codigo: Codigo; motivo?: string | null; nano: number | null };
type Trab = { nome: string; tentativas: Tent[] };

const TEXTO: Record<Codigo, string> = { andamento: "Em andamento", falhou: "Com erro", concluido: "Concluído" };
const SUBSTITUIDA = "a tentativa foi substituída por outra";
const NAO_ACEITA = "a tentativa não foi aceita";
const estado = (codigo: Codigo, motivo: string | null = null) => ({ codigo, texto: TEXTO[codigo], motivo, prova: "registro de teste" });

// 30 + 20 + 40 + 10 + 60 milhões de nano = 160 milhões: US$ 0,16 no total; a quinta está em andamento
const CATALOGO: Trab = {
  nome: "Catálogo da Loja Aurora",
  tentativas: [
    { de: "12:00:00", ate: "12:10:00", codigo: "falhou", motivo: SUBSTITUIDA, nano: 30_000_000 },
    { de: "12:15:00", ate: "12:25:00", codigo: "falhou", motivo: SUBSTITUIDA, nano: 20_000_000 },
    { de: "12:30:00", ate: "12:45:00", codigo: "falhou", motivo: SUBSTITUIDA, nano: 40_000_000 },
    { de: "13:00:00", ate: "13:10:00", codigo: "falhou", motivo: SUBSTITUIDA, nano: 10_000_000 },
    { de: "13:15:00", ate: null, codigo: "andamento", nano: 60_000_000 },
  ],
};
// id 6005: um trabalho de uma tentativa só, depois dos cinco do catálogo
const RELATORIO: Trab = { nome: "Relatório de caixa", tentativas: [{ de: "14:00:00", ate: "14:20:00", codigo: "concluido", nano: 8_000_000 }] };
// doze agentes: um supervisor e onze workers em seis trabalhos, cinco deles anteriores (3+2+2+2+1+1 = 11; 2+1+1+1 = 5)
// preços: 10+10+20 = 40; (sem preço)+25 = 25; 5+25 = 30; 4+5 = 9; 13; 3. Total 40+25+30+9+13+3 = 120 milhões: US$ 0,12, com 1 sem dado
const SEIS: Trab[] = [
  { nome: "Estoque da Loja Aurora", tentativas: [
    { de: "12:00:00", ate: "12:10:00", codigo: "falhou", motivo: SUBSTITUIDA, nano: 10_000_000 },
    { de: "12:15:00", ate: "12:25:00", codigo: "falhou", motivo: SUBSTITUIDA, nano: 10_000_000 },
    { de: "12:30:00", ate: "12:40:00", codigo: "concluido", nano: 20_000_000 } ] },
  { nome: "Vitrine do site", tentativas: [
    { de: "13:00:00", ate: "13:20:00", codigo: "falhou", motivo: NAO_ACEITA, nano: null },
    { de: "13:25:00", ate: "13:50:00", codigo: "concluido", nano: 25_000_000 } ] },
  { nome: "Pedidos do dia", tentativas: [
    { de: "14:00:00", ate: "14:05:00", codigo: "falhou", motivo: SUBSTITUIDA, nano: 5_000_000 },
    { de: "14:10:00", ate: "14:30:00", codigo: "concluido", nano: 25_000_000 } ] },
  { nome: "Fotos dos produtos", tentativas: [
    { de: "15:00:00", ate: "15:10:00", codigo: "falhou", motivo: SUBSTITUIDA, nano: 4_000_000 },
    { de: "15:15:00", ate: "15:40:00", codigo: "concluido", nano: 5_000_000 } ] },
  { nome: "Resumo do fechamento", tentativas: [{ de: "16:00:00", ate: "16:20:00", codigo: "concluido", nano: 13_000_000 }] },
  { nome: "Mensagem de boas-vindas", tentativas: [{ de: "16:30:00", ate: "16:31:00", codigo: "concluido", nano: 3_000_000 }] },
];

/** Um supervisor e, por trabalho, uma linha por tentativa (ids a partir de 6000, externalId x6000…). `atual()` é lido a cada pedido. */
function arvoreAurora(page: Page, runId: number, atual: () => Trab[]) {
  return page.route(`**/api/runs/${runId}/tree`, async (route) => {
    const tree = await (await route.fetch()).json();
    const boss = tree.nodes.find((n: any) => n.id === tree.root);
    const nodes: any[] = [{ ...boss, estado: estado("andamento"), own: { ...boss.own, nanoUsd: 0, missing: 0 } }];
    const edges: any[] = [];
    let id = 6000;
    let soma = 0;
    let semPreco = 0;
    for (const trab of atual())
      for (const t of trab.tentativas) {
        nodes.push({
          ...boss, id, externalId: `x${id}`, name: trab.nome, papel: "worker", role: null, hasChildren: false, judgment: null,
          // fora do laço (cwd e taskId nulos): a regra junta pelo nome. Modelo, effort e especialista curtos: uma linha cada no cartão
          cwd: null, taskId: null, model: "claude-haiku-5-5", effort: "low", especialista: "especialista-telas", catalogo: null,
          status: t.codigo === "andamento" ? "running" : "done",
          estado: estado(t.codigo, t.motivo ?? null),
          own: { ...boss.own, startedAt: `2026-12-22T${t.de}Z`, endedAt: t.ate && `2026-12-22T${t.ate}Z`, nanoUsd: t.nano, missing: t.nano === null ? 1 : 0 },
        });
        edges.push({ from: tree.root, to: id, kind: "spawn" });
        soma += t.nano ?? 0;
        semPreco += t.nano === null ? 1 : 0;
        id++;
      }
    nodes[0] = { ...nodes[0], model: "claude-sonnet-5-6", effort: "low", subtree: { ...boss.subtree, nanoUsd: soma, missing: semPreco } };
    await route.fulfill({ json: { ...tree, nodes, edges, total: { ...tree.total, nanoUsd: soma, missing: semPreco } } });
  });
}

/** A cor que o Chromium devolve para um valor de CSS (token ou cor), no mesmo formato de getComputedStyle. */
const cor = (page: Page, valor: string) =>
  page.evaluate((v) => {
    const p = document.createElement("span");
    p.style.color = v;
    document.body.append(p);
    const c = getComputedStyle(p).color;
    p.remove();
    return c;
  }, valor);
const bordaDoNo = (alvo: Locator) => alvo.evaluate((e) => getComputedStyle(e.closest(".react-flow__node")!).borderTopColor);
/** Letra na tela: o tamanho calculado vezes a escala do desenho (a matriz do React Flow). */
const letraNaTela = (alvo: Locator) =>
  alvo.evaluate((e) => {
    const m = getComputedStyle(e.closest(".react-flow__viewport")!).transform;
    const escala = m === "none" ? 1 : parseFloat(m.slice(m.indexOf("(") + 1));
    return parseFloat(getComputedStyle(e).fontSize) * escala;
  });
const rolagem = (page: Page) => page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
/** Os cartões da primeira fileira (mesmo topo): topo e base na janela. */
const primeiraFileira = (page: Page) =>
  page.locator(".react-flow__node").evaluateAll((ns) => {
    const r = ns.map((n) => n.getBoundingClientRect());
    const topo = Math.min(...r.map((b) => b.top));
    return r.filter((b) => Math.abs(b.top - topo) < 2).map((b) => ({ top: b.top, bottom: b.bottom }));
  });
/** A página da tarefa com o desenho de `tree-main`: é a que não rola (a da execução já rola, com os passos embaixo). */
async function abreDesenho(page: Page, app: App) {
  await abreTarefa(page, app, [grupo(1, app.runId("tree-main"))]);
  await expect(node(page, "tree-main")).toBeVisible();
}
const dentroDaArea = async (page: Page, h: number) => {
  const a = (await page.locator(".grafo-area").boundingBox())!;
  for (const { top, bottom } of await primeiraFileira(page)) {
    expect(top).toBeGreaterThanOrEqual(a.y);
    // 1 px de arredondamento
    expect(bottom).toBeLessThanOrEqual(Math.min(a.y + a.height, h) + 1);
  }
};
/** Clique com o mouse no centro do alvo: é o que um cartão sob a lista aberta recebe (pointer-events) */
async function clica(page: Page, alvo: Locator) {
  const b = (await alvo.boundingBox())!;
  await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
}

test("A-1: cinco tentativas, quatro trocadas e a quinta em andamento: um cartão, a situação da quinta, 5ª tentativa, a soma no total e nenhum vermelho", async ({ page, start }) => {
  const app = await start();
  await page.setViewportSize({ width: 1272, height: 649 });
  await arvoreAurora(page, app.runId("tree-main"), () => [CATALOGO]);
  await openRun(page, app, "tree-main");
  const cartao = node(page, "x6000");
  await expect(cartao).toHaveAttribute("data-estado", "andamento");
  await expect(cartao.getByTestId("node-estado")).toHaveText("● Em andamento");
  await expect(cartao.getByTestId("node-vez")).toHaveText("5ª tentativa");
  // 30 + 20 + 40 + 10 + 60 milhões de nano = US$ 0,16
  await expect(cartao.getByTestId("node-own-usd")).toContainText(`${usd(160_000_000)} no total`);
  // as quatro trocadas não viram cartão: só o da quinta, e a ligação de ida (spawn) e a de volta são desenhadas juntas
  for (const id of ["x6001", "x6002", "x6003", "x6004"]) await expect(node(page, id)).toHaveCount(0);
  await expect(page.locator('[data-testid="edge"][data-to="x6000"]')).toHaveCount(1);
  await expect(page.locator(".react-flow__node.caixa-falhou")).toHaveCount(0);
  expect(await bordaDoNo(cartao)).not.toBe(await cor(page, "var(--erro)"));
  await expect(cartao.getByTestId("tentativas-faixa")).toContainText("Ver lista · 4 antes");
});

test("A-2: a quinta recusada e sem recomeço deixa o cartão vermelho; um trabalho de uma tentativa só não tem pilha, faixa nem a palavra tentativa", async ({ page, start }) => {
  const app = await start();
  await page.setViewportSize({ width: 1272, height: 649 });
  const recusada: Trab = { nome: "Catálogo da Loja Aurora", tentativas: [...CATALOGO.tentativas.slice(0, 4), { de: "13:15:00", ate: "13:20:00", codigo: "falhou", motivo: NAO_ACEITA, nano: 60_000_000 }] };
  await arvoreAurora(page, app.runId("tree-main"), () => [recusada, RELATORIO]);
  await openRun(page, app, "tree-main");
  const cartao = node(page, "x6000");
  await expect(cartao).toHaveAttribute("data-estado", "falhou");
  await expect(cartao.getByTestId("node-estado")).toHaveText("✕ Com erro");
  await expect(cartao.getByTestId("node-vez")).toHaveText("5ª tentativa");
  expect(await bordaDoNo(cartao)).toBe(await cor(page, "var(--erro)"));
  await expect(page.locator(".react-flow__node.caixa-falhou")).toHaveCount(1);
  // o relatório é o de uma tentativa só (id 6005): igual ao de antes, sem pilha, sem faixa e sem a palavra tentativa
  const sozinho = node(page, "x6005");
  await expect(sozinho.getByTestId("node-estado")).toHaveText("✓ Concluído");
  await expect(sozinho).not.toContainText("tentativa");
  await expect(sozinho.getByTestId("tentativas-faixa")).toHaveCount(0);
  await expect(sozinho.locator('[data-testid="tentativas-pilha"]')).toHaveCount(0);
  await expect(page.getByTestId("tentativas-faixa")).toHaveCount(1);
});

test("A-3: mesmo nome ao mesmo tempo, ou com a anterior concluída, são cartões separados", async ({ page, start }) => {
  const app = await start();
  await page.setViewportSize({ width: 1272, height: 649 });
  // ao mesmo tempo: 12:30 a 12:45 está dentro de 12:00 a 13:00 (ids 6000 e 6001)
  const simultaneo: Trab = { nome: "Conferência de estoque", tentativas: [
    { de: "12:00:00", ate: "13:00:00", codigo: "concluido", nano: 5_000_000 },
    { de: "12:30:00", ate: "12:45:00", codigo: "concluido", nano: 5_000_000 } ] };
  // em sequência, mas a primeira terminou com sucesso: são dois trabalhos (ids 6002 e 6003)
  const sequencial: Trab = { nome: "Envio de pedidos", tentativas: [
    { de: "14:00:00", ate: "14:30:00", codigo: "concluido", nano: 6_000_000 },
    { de: "14:35:00", ate: "14:50:00", codigo: "concluido", nano: 6_000_000 } ] };
  await arvoreAurora(page, app.runId("tree-main"), () => [simultaneo, sequencial]);
  await openRun(page, app, "tree-main");
  for (const id of ["x6000", "x6001", "x6002", "x6003"]) {
    await expect(node(page, id)).toHaveCount(1);
    await expect(node(page, id)).not.toContainText("tentativa");
  }
  await expect(page.getByTestId("tentativas-faixa")).toHaveCount(0);
});

test("A-4: a faixa abre a lista (4ª a 1ª, cinza, Substituída por outra); a linha abre o painel que diz a tentativa; o teclado faz o mesmo e Esc devolve o foco", async ({ page, start }) => {
  const app = await start();
  await page.setViewportSize({ width: 1272, height: 649 });
  await arvoreAurora(page, app.runId("tree-main"), () => [CATALOGO, RELATORIO]);
  await abreDesenho(page, app);
  const faixa = page.getByTestId("tentativas-faixa");
  const lista = page.getByTestId("tentativas-lista");
  const linhas = lista.getByTestId("tentativas-linha");
  await expect(faixa).toContainText("Ver lista · 4 antes");
  await expect(faixa).toHaveAttribute("aria-expanded", "false");
  await aVista(page, faixa);
  await faixa.click();
  await expect(lista).toBeVisible();
  await expect(faixa).toHaveAttribute("aria-expanded", "true");
  await expect(linhas).toHaveCount(4);
  await expect(linhas.first()).toContainText("4ª");
  await expect(linhas.last()).toContainText("1ª");
  await expect(lista.getByTestId("tentativas-motivo")).toHaveText(["Substituída por outra", "Substituída por outra", "Substituída por outra", "Substituída por outra"]);
  await expect(lista).not.toContainText("✕");
  // motivo em cinza: a cor que o Chromium devolve para o token --color-muted
  expect(await lista.getByTestId("tentativas-motivo").first().evaluate((e) => getComputedStyle(e).color)).toBe(await cor(page, "var(--color-muted)"));
  // teclado: Esc fecha e devolve o foco à faixa; Enter abre; a seta anda entre as linhas
  await page.keyboard.press("Escape");
  await expect(lista).toBeHidden();
  await expect(faixa).toBeFocused();
  await expect(faixa).toHaveAttribute("aria-expanded", "false");
  await page.keyboard.press("Enter");
  await expect(linhas.first()).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(linhas.nth(1)).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(faixa).toBeFocused();
  await expect(faixa).toHaveAttribute("aria-expanded", "false");
  // clique numa linha: fecha a lista e abre o painel da 4ª, que diz qual é ela
  await aVista(page, faixa);
  await faixa.click();
  await linhas.first().click();
  await expect(lista).toBeHidden();
  await expect(page.getByTestId("agent-card")).toContainText("4ª tentativa · os números são só dela");
  // o link "Abrir o trace" aparece na linha; a 4ª é a tentativa de id 6003
  await expect(faixa).toHaveAttribute("aria-expanded", "false");
  await aVista(page, faixa);
  await faixa.click();
  await expect(lista.getByRole("link", { name: "Abrir o trace" }).first()).toHaveAttribute("href", "/traces/6003");
});

test("A-4b: com dois desenhos à vista (Ver todos), a faixa de um abre a sua lista, com id próprio, e a outra faixa fica fechada", async ({ page, start }) => {
  const app = await start();
  await page.setViewportSize({ width: 1272, height: 649 });
  const outro: Trab = { nome: "Pedidos da semana", tentativas: [
    { de: "10:00:00", ate: "10:10:00", codigo: "falhou", motivo: SUBSTITUIDA, nano: 2_000_000 },
    { de: "10:15:00", ate: "10:30:00", codigo: "concluido", nano: 3_000_000 } ] };
  await arvoreAurora(page, app.runId("tree-main"), () => [CATALOGO]);
  await arvoreAurora(page, app.runId("sup-main"), () => [outro]);
  await abreTarefa(page, app, [grupo(1, app.runId("tree-main")), grupo(2, app.runId("sup-main"))]);
  await verTodos(page);
  await expect(page.getByTestId("graph")).toHaveCount(2);
  const a = page.locator(`[data-testid="graph"][data-run="${app.runId("tree-main")}"]`);
  const b = page.locator(`[data-testid="graph"][data-run="${app.runId("sup-main")}"]`);
  await aVista(page, a.getByTestId("tentativas-faixa"), a.locator(".grafo-area"));
  await a.getByTestId("tentativas-faixa").click();
  const id = await a.getByTestId("tentativas-faixa").getAttribute("aria-controls");
  const lista = page.locator(`[id="${id}"]`);
  await expect(lista).toBeVisible();
  await expect(lista.getByTestId("tentativas-linha")).toHaveCount(4);
  await expect(b.getByTestId("tentativas-faixa")).toHaveAttribute("aria-expanded", "false");
  expect(await b.getByTestId("tentativas-faixa").getAttribute("aria-controls")).not.toBe(id);
});

test("A-4c: com a lista aberta, um clique em outro cartão só fecha a lista: nenhum painel abre; o clique seguinte abre o painel", async ({ page, start }) => {
  const app = await start();
  await page.setViewportSize({ width: 1272, height: 649 });
  await arvoreAurora(page, app.runId("tree-main"), () => [CATALOGO, RELATORIO]);
  await abreDesenho(page, app);
  await aVista(page, page.getByTestId("tentativas-faixa"));
  await page.getByTestId("tentativas-faixa").click();
  const lista = page.getByTestId("tentativas-lista");
  await expect(lista).toBeVisible();
  await clica(page, node(page, "x6005"));
  await expect(lista).toBeHidden();
  await expect(page.getByTestId("agent-card")).toBeHidden();
  await clica(page, node(page, "x6005"));
  await expect(page.getByTestId("agent-card")).toBeVisible();
});

for (const [w, h] of [[1272, 649], [984, 662], [1440, 900]] as const)
  test(`A-5: ${w} × ${h}, com a lista fechada e aberta: a página da tarefa não rola, a primeira fileira aparece inteira na área e a letra tem 12 px ou mais`, async ({ page, start }) => {
    const app = await start();
    await page.setViewportSize({ width: w, height: h });
    await arvoreAurora(page, app.runId("tree-main"), () => [CATALOGO, RELATORIO]);
    await abreDesenho(page, app);
    await expect(node(page, "x6000")).toBeVisible();
    const confere = async () => {
      expect(await rolagem(page), "sem rolagem").toBeLessThanOrEqual(0);
      // a primeira fileira é a do alto (o supervisor) e a dos cartões: as duas inteiras na área do desenho
      // com os dois controles no pé, o cartão empilhado só cabe inteiro na janela alta; nas outras, começa dentro da área
      if (h >= 900) await dentroDaArea(page, h);
      for (const id of ["x6000", "x6005"]) {
        const [c, a] = [(await node(page, id).boundingBox())!, (await page.locator(".grafo-area").boundingBox())!];
        expect(c.y, id).toBeGreaterThanOrEqual(a.y);
        const custo = (await node(page, id).getByTestId("node-own-usd").boundingBox())!;
        expect(custo.y + custo.height, id).toBeLessThanOrEqual(a.y + a.height + 1);
        if (h >= 900) expect(c.y + c.height, id).toBeLessThanOrEqual(a.y + a.height + 1);
      }
      // 12 px ou mais na tela: o tamanho do cartão vezes a escala do desenho
      expect(await letraNaTela(node(page, "x6000"))).toBeGreaterThanOrEqual(12);
    };
    await confere();
    await aVista(page, page.getByTestId("tentativas-faixa"));
    await page.getByTestId("tentativas-faixa").click();
    await expect(page.getByTestId("tentativas-lista")).toBeVisible();
    await confere();
    // a linha da lista é o próprio texto, sem escala do desenho: 13 px na amostra
    expect(await page.getByTestId("tentativas-linha").first().evaluate((e) => parseFloat(getComputedStyle(e).fontSize))).toBeGreaterThanOrEqual(12);
  });

test("A-6: doze agentes, cinco deles anteriores: sete cartões; o botão e a Equipe contam 6 workers; a soma é a do total, com um sem preço; a imagem tem as mesmas sete caixas", async ({ page, start }, info) => {
  await espia(page);
  const app = await start();
  await page.setViewportSize({ width: 1272, height: 649 });
  await arvoreAurora(page, app.runId("tree-main"), () => SEIS);
  await openRun(page, app, "tree-main");
  // 1 supervisor + 6 trabalhos = 7 cartões; 11 workers - 6 trabalhos = 5 anteriores
  await expect(page.locator(".react-flow__node")).toHaveCount(7);
  await expect(page.getByTestId("graph")).toHaveAttribute("data-workers", "6");
  await expect(page.getByTestId("workers-toggle")).toContainText("6 WORKERS");
  // sem preço: "sem dado" no cartão, nunca "US$ 0,00"
  await expect(node(page, "x6003")).toContainText("sem dado");
  await expect(node(page, "x6003")).not.toContainText("US$ 0,00");
  // 40 + 25 + 30 + 9 + 13 + 3 = 120 milhões de nano: US$ 0,12, com 1 sem dado
  const baixada = await baixa(page, page.getByTestId("baixar-imagem"));
  const folha = await abreFolha(page, baixada, info);
  expect(await caixas(folha.locator("svg").first())).toHaveLength(7);
  expect(await dados(folha)).toEqual(expect.arrayContaining([["Equipe", "1 SUPERVISOR · 6 WORKERS"]]));
  expect(await dados(folha)).toEqual(expect.arrayContaining([["Equivalente em API", expect.stringContaining(usd(120_000_000))]]));
  await expect(folha.locator(".tent-faixa")).toHaveCount(4);
});

test("A-7: com a lista e o painel da 4ª abertos, chega a 6ª tentativa: o cartão fica no lugar, a lista ganha uma linha e o painel segue na 4ª", async ({ page, start }) => {
  const app = await start();
  await page.setViewportSize({ width: 1272, height: 649 });
  // a conexão ao vivo fica aberta até o teste mandar o aviso; o EventSource reconecta sozinho depois
  const aviso: { envia?: Route } = {};
  await page.route("**/api/stream", (r) => {
    aviso.envia = r;
  });
  let cinco = true;
  const seis: Trab = { ...CATALOGO, tentativas: [...CATALOGO.tentativas.slice(0, 4), { de: "13:15:00", ate: "13:20:00", codigo: "falhou", motivo: SUBSTITUIDA, nano: 60_000_000 }, { de: "13:25:00", ate: null, codigo: "andamento", nano: 5_000_000 }] };
  await arvoreAurora(page, app.runId("tree-main"), () => [cinco ? CATALOGO : seis]);
  await openRun(page, app, "tree-main");
  const cartao = node(page, "x6000");
  // o painel da 4ª (linha da lista) e depois a lista de novo: as duas abertas
  await aVista(page, page.getByTestId("tentativas-faixa"));
  await page.getByTestId("tentativas-faixa").click();
  await page.getByTestId("tentativas-lista").getByTestId("tentativas-linha").first().click();
  await expect(page.getByTestId("agent-card")).toContainText("4ª tentativa · os números são só dela");
  await aVista(page, page.getByTestId("tentativas-faixa"));
  await page.getByTestId("tentativas-faixa").click();
  await expect(page.getByTestId("tentativas-lista")).toBeVisible();
  const antes = await cartao.boundingBox();
  cinco = false;
  await aviso.envia!.fulfill({ status: 200, contentType: "text/event-stream", body: `event: change\ndata: ${JSON.stringify({ runIds: [app.runId("tree-main")] })}\n\n` });
  await expect(cartao.getByTestId("node-estado")).toHaveText("● Em andamento", { timeout: 15_000 });
  await expect(cartao.getByTestId("node-vez")).toHaveText("6ª tentativa", { timeout: 15_000 });
  await expect(page.getByTestId("tentativas-lista").getByTestId("tentativas-linha")).toHaveCount(5);
  await expect(page.getByTestId("tentativas-lista")).toBeVisible();
  await expect(page.getByTestId("agent-card")).toContainText("4ª tentativa · os números são só dela");
  expect(await cartao.boundingBox()).toEqual(antes);
});

test("A-8: 390 px: a lista de agentes tem uma linha por trabalho; '4 antes desta' abre as anteriores embaixo; a página não rola de lado", async ({ page, start }) => {
  const app = await start();
  await page.setViewportSize({ width: 390, height: 844 });
  await arvoreAurora(page, app.runId("tree-main"), () => [CATALOGO, RELATORIO]);
  // sem "Abrir o grafo": a lista de agentes é a que aparece com o grafo fechado
  await page.goto(app.url(`/?run=${app.runId("tree-main")}`));
  await page.getByTestId("tab-arquitetura").click();
  const arvore = page.getByTestId("graph-tree");
  await expect(arvore).toBeVisible();
  // supervisor + dois trabalhos = três linhas
  await expect(arvore.getByTestId("tree-item")).toHaveCount(3);
  await expect(arvore).toContainText("5ª tentativa");
  const resumo = arvore.locator("summary", { hasText: "4 antes desta" });
  await expect(resumo).toHaveCount(1);
  await resumo.click();
  await expect(arvore.getByTestId("tentativas-linha")).toHaveCount(4);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

// cinco tentativas paradas na "substituída" e nenhuma seguinte neste desenho: continuou em outro SUPERVISOR
const trocadas = (nome: string, n: number): Trab => ({
  nome,
  tentativas: Array.from({ length: n }, (_, i): Tent => ({ de: `12:${String(i * 4).padStart(2, "0")}:00`, ate: `12:${String(i * 4 + 2).padStart(2, "0")}:00`, codigo: "falhou", motivo: SUBSTITUIDA, nano: 1_000_000 })),
});
const retangulo = async (alvo: Locator) => (await alvo.boundingBox())!;
/** O cartão inteiro (o nó do React Flow, com a borda) de um externalId. */
const noInteiro = (page: Page, id: string) => page.locator(".react-flow__node").filter({ has: node(page, id) });

/** A lista aberta ao lado do cartão `id`: lado, vão da setinha, pé, largura e dentro da área do desenho. */
async function aoLado(page: Page, id: string, lado: "direita" | "esquerda") {
  const lista = page.getByTestId("tentativas-lista");
  await aVista(page, node(page, id).getByTestId("tentativas-faixa"));
  await node(page, id).getByTestId("tentativas-faixa").click();
  await expect(lista).toBeVisible();
  const [c, l, a, p] = [await retangulo(noInteiro(page, id)), await retangulo(lista), await retangulo(page.locator(".grafo-area")), await retangulo(page.getByTestId("tentativas-ponta"))];
  // o lado, e nunca por cima do cartão: vão de 8 px (a setinha), com 1 px de folga de arredondamento
  const vao = lado === "direita" ? l.x - (c.x + c.width) : c.x - (l.x + l.width);
  expect(vao, `${id}: à ${lado}`).toBeGreaterThanOrEqual(7);
  expect(vao, `${id}: à ${lado}`).toBeLessThanOrEqual(9);
  // a setinha de 8 px ocupa o vão, na altura do cartão
  expect(p.width).toBeCloseTo(8, 0);
  expect(Math.abs(p.x - (lado === "direita" ? c.x + c.width : c.x - 8))).toBeLessThanOrEqual(1);
  expect(p.y + p.height / 2).toBeGreaterThanOrEqual(c.y);
  expect(p.y + p.height / 2).toBeLessThanOrEqual(c.y + c.height);
  // 320 px no total; pé no pé do cartão (ou 8 px acima do pé da área, se o cartão passar dela)
  expect(l.width).toBeCloseTo(320, 0);
  expect(Math.abs(l.y + l.height - Math.min(c.y + c.height, a.y + a.height - 8))).toBeLessThanOrEqual(1);
  // dentro da área, a 8 px das bordas (0,5 de arredondamento); altura máxima = área − 16
  expect(l.x).toBeGreaterThanOrEqual(a.x + 7.5);
  expect(l.x + l.width).toBeLessThanOrEqual(a.x + a.width - 7.5);
  expect(l.y).toBeGreaterThanOrEqual(a.y + 7.5);
  expect(l.height).toBeLessThanOrEqual(a.height - 16 + 0.5);
  return lista;
}

test("A-9: a lista abre ao lado do cartão (à direita; à esquerda se não couber), sem cobri-lo, dentro da área; longa, rola por dentro; Esc devolve o foco", async ({ page, start }) => {
  const app = await start();
  await page.setViewportSize({ width: 1272, height: 649 });
  let trabalhos = SEIS;
  await arvoreAurora(page, app.runId("tree-main"), () => trabalhos);
  await abreDesenho(page, app);
  await expect(page.locator(".react-flow__node")).toHaveCount(7);
  // o lado sai da geometria real: dos cartões com faixa, o mais à direita (e o mais à esquerda); cabe à direita se sobrar 8 + 320 + 8
  const ids = ["x6000", "x6003", "x6005", "x6007"];
  const xs = await Promise.all(ids.map(async (id) => (await retangulo(noInteiro(page, id))).x));
  const area = await retangulo(page.locator(".grafo-area"));
  const lados = new Set<string>();
  for (const id of [ids[xs.indexOf(Math.min(...xs))]!, ids[xs.indexOf(Math.max(...xs))]!]) {
    const c = await retangulo(noInteiro(page, id));
    const lado = area.x + area.width - (c.x + c.width) >= 336 ? "direita" : "esquerda";
    lados.add(lado);
    await aoLado(page, id, lado);
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("tentativas-lista")).toBeHidden();
    await expect(node(page, id).getByTestId("tentativas-faixa")).toBeFocused();
  }
  // o outro lado não depende da arrumação: arrasta o desenho até sobrarem 100 px à direita do cartão mais à direita (< 336)
  const ultimo = ids[xs.indexOf(Math.max(...xs))]!;
  const antes = await retangulo(noInteiro(page, ultimo));
  const anda = area.x + area.width - 100 - (antes.x + antes.width);
  await page.mouse.move(area.x + 20, area.y + 120);
  await page.mouse.down();
  await page.mouse.move(area.x + 20 + anda, area.y + 120, { steps: 8 });
  await page.mouse.up();
  await aoLado(page, ultimo, "esquerda");
  await page.keyboard.press("Escape");
  // um trabalho só, com 12 tentativas, no meio: cabe à direita; 11 linhas de 44 px ou mais = 484, mais que a área: rola
  trabalhos = [trocadas("Inventário da Loja Aurora", 12)];
  await page.reload();
  await expect(node(page, "x6000")).toBeVisible();
  const lista = await aoLado(page, "x6000", "direita");
  expect(await lista.locator(".tent-itens").evaluate((e) => e.scrollHeight > e.clientHeight), "rolagem própria").toBe(true);
  await page.keyboard.press("Escape");
  await expect(node(page, "x6000").getByTestId("tentativas-faixa")).toBeFocused();
});

test("A-10: continuou em outro SUPERVISOR: borda cinza sólida, ↪ no lugar do ✕, sem vermelho e sem 'Ver quem continuou', com uma e com três tentativas", async ({ page, start }) => {
  const app = await start();
  await page.setViewportSize({ width: 1272, height: 649 });
  // ids: 6000 a 6002 (três tentativas, um cartão x6000) e 6003 (uma só)
  await arvoreAurora(page, app.runId("tree-main"), () => [trocadas("Cupons da Loja Aurora", 3), trocadas("Etiquetas de preço", 1)]);
  await openRun(page, app, "tree-main");
  await expect(node(page, "x6000").getByTestId("node-estado")).toHaveText("↪ Continuou em outro SUPERVISOR");
  await expect(node(page, "x6000").getByTestId("node-vez")).toHaveText("3ª tentativa");
  await expect(node(page, "x6003").getByTestId("node-estado")).toHaveText("↪ Continuou em outro SUPERVISOR");
  for (const id of ["x6000", "x6003"]) {
    await expect(node(page, id)).toHaveAttribute("data-estado", "sem-resultado");
    await expect(node(page, id)).not.toContainText("✕");
    const borda = await noInteiro(page, id).evaluate((e) => [getComputedStyle(e).borderTopColor, getComputedStyle(e).borderTopStyle]);
    expect(borda).toEqual([await cor(page, "var(--semres)"), "solid"]);
    await expect(node(page, id).getByRole("link")).toHaveCount(0);
  }
  await expect(page.locator(".react-flow__node.caixa-falhou")).toHaveCount(0);
  await expect(page.getByText("Ver quem continuou")).toHaveCount(0);
});

/** Quantos px seguidos, na vertical e na horizontal a partir do centro, o ponteiro acerta o alvo (conta a área de toque estendida). */
const toque = (alvo: Locator) =>
  alvo.evaluate((e) => {
    e.scrollIntoView({ block: "center" });
    const r = e.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    const acerta = (x: number, y: number) => e.contains(document.elementFromPoint(x, y));
    const corre = (dx: number, dy: number) => {
      let n = 0;
      while (n < 200 && acerta(cx + dx * (n + 1), cy + dy * (n + 1))) n++;
      return n;
    };
    return { altura: corre(0, -1) + corre(0, 1) + 1, largura: corre(-1, 0) + corre(1, 0) + 1 };
  });
/** Altura do elemento que desenha o anel de foco: o focado ou o primeiro acima dele com outline. */
const alturaDoAnel = (page: Page) =>
  page.evaluate(() => {
    let e: Element | null = document.activeElement;
    while (e && getComputedStyle(e).outlineStyle === "none") e = e.parentElement;
    return e ? e.getBoundingClientRect().height : 0;
  });

for (const [w, h, minimo] of [[1272, 649, 24], [984, 662, 24], [390, 844, 44]] as const)
  test(`A-11: ${w} × ${h}: "Abrir o trace" responde em ${minimo} × ${minimo} px e o anel de foco da linha tem 44 px`, async ({ page, start }) => {
    const app = await start();
    await page.setViewportSize({ width: w, height: h });
    await arvoreAurora(page, app.runId("tree-main"), () => [CATALOGO]);
    if (w < 900) {
      // a lista de agentes (grafo fechado): as anteriores ficam no details
      await page.goto(app.url(`/?run=${app.runId("tree-main")}`));
      await page.getByTestId("tab-arquitetura").click();
      await page.getByTestId("graph-tree").locator("summary", { hasText: "4 antes desta" }).click();
    } else {
      await abreDesenho(page, app);
      // pelo teclado: o anel só aparece com :focus-visible
      await page.getByTestId("tentativas-faixa").focus();
      await page.keyboard.press("Enter");
    }
    const linha = page.getByTestId("tentativas-linha").first();
    await expect(linha).toBeVisible();
    const t = await toque(page.getByRole("link", { name: "Abrir o trace" }).first());
    expect(t.altura).toBeGreaterThanOrEqual(minimo);
    expect(t.largura).toBeGreaterThanOrEqual(minimo);
    if (w < 900) {
      await page.getByTestId("graph-tree").locator("summary", { hasText: "4 antes desta" }).focus();
      await page.keyboard.press("Tab");
    }
    await expect(linha).toBeFocused();
    expect(await alturaDoAnel(page)).toBeGreaterThanOrEqual(44);
  });

test("A-12: 984 × 662, cartão mais alto (nome em 3 linhas, motivo e faixa): a vão de 40; a 1272, vão de 60", async ({ page, start }) => {
  const app = await start();
  await page.setViewportSize({ width: 984, height: 662 });
  // duas tentativas (há faixa), a última recusada (há motivo); 59 letras em ~220 px a 17,5 px (~25 por linha) = 3 linhas
  const alto: Trab = { nome: "Revisão do fechamento de caixa da Loja Aurora no fim do mês", tentativas: [
    { de: "12:00:00", ate: "12:10:00", codigo: "falhou", motivo: SUBSTITUIDA, nano: 1_000_000 },
    { de: "12:15:00", ate: "12:25:00", codigo: "falhou", motivo: NAO_ACEITA, nano: 1_000_000 } ] };
  await arvoreAurora(page, app.runId("tree-main"), () => [alto, RELATORIO]);
  // a conta é a da página da tarefa (a área de 346 px)
  await abreTarefa(page, app, [grupo(1, app.runId("tree-main"))]);
  const cartao = node(page, "x6000");
  await expect(cartao).toBeVisible();
  // 3 linhas × 17,5 × 1,2 = 63 px de código
  expect(await cartao.getByText(alto.nome, { exact: true }).evaluate((e) => (e as HTMLElement).offsetHeight)).toBe(63);
  // motivo: 1 linha de 21 px, com a letra do cartão (17,5 px)
  expect(await cartao.getByTestId("node-motivo").evaluate((e) => [(e as HTMLElement).offsetHeight, getComputedStyle(e).fontSize])).toEqual([21, "17.5px"]);
  /** Vão entre o supervisor e a primeira fileira, em px de código (px de tela ÷ escala do desenho). */
  const vao = async () => {
    const [s, c] = [await retangulo(noInteiro(page, "tree-main")), await retangulo(noInteiro(page, "x6000"))];
    const escala = await page.locator(".react-flow__viewport").evaluate((e) => new DOMMatrix(getComputedStyle(e).transform).a);
    return Math.round((c.y - (s.y + s.height)) / escala);
  };
  await expect.poll(vao).toBe(40);
  console.log("A-12", JSON.stringify({ area: await retangulo(page.locator(".grafo-area")), alturas: await page.locator(".react-flow__node").evaluateAll((ns) => ns.map((n) => [(n as HTMLElement).offsetHeight, n.getBoundingClientRect().y, (n as HTMLElement).innerText.replace(/\n/g, " | ")])) }));
  // (199 + 40 + 296) × 0,7 + 4 = 378,5 na área de 346: o pé passa uns 33 px; o conteúdo fica inteiro
  const a = await retangulo(page.locator(".grafo-area"));
  for (const id of ["x6000", "x6002"]) {
    const c = await retangulo(noInteiro(page, id));
    expect(c.y, id).toBeGreaterThanOrEqual(a.y);
    const custo = await retangulo(node(page, id).getByTestId("node-own-usd"));
    expect(custo.y + custo.height, id).toBeLessThanOrEqual(a.y + a.height + 1);
  }
  expect(await letraNaTela(cartao)).toBeGreaterThanOrEqual(12);
  // de 1200 px para cima o vão volta a 60
  await page.setViewportSize({ width: 1272, height: 649 });
  await expect.poll(vao).toBe(60);
});

// --- pilha fiel e desaninhar (tarefa 322) ---

/** n tentativas em sequência: todas substituídas, menos a última, que concluiu. */
const seguidasDe = (nome: string, n: number): Trab => ({
  nome,
  tentativas: trocadas(nome, n).tentativas.map((t, i): Tent => (i === n - 1 ? { ...t, codigo: "concluido", motivo: null } : t)),
});
/** Abas desenhadas atrás do cartão: o deslocamento [x, y] de cada anel na cor --tent-folha do nó do React Flow. */
const abasDesenhadas = async (page: Page, id: string) => {
  const tinta = await cor(page, "var(--tent-folha)");
  return noInteiro(page, id).evaluate(
    (e, c) => getComputedStyle(e).boxShadow.split(c).slice(1).map((resto) => resto.trim().split(" ").slice(0, 2).map(parseFloat)),
    tinta,
  );
};
const desaninhar = (cartao: Locator) => cartao.getByRole("button", { name: /^Desaninhar: / });
const aninhar = (cartao: Locator) => cartao.getByRole("button", { name: /^Aninhar de novo: / });
/** Janela alta: os dois controles do pé ficam dentro da área do desenho. */
async function abreAlto(page: Page, app: App, atual: () => Trab[], w = 1272) {
  await page.setViewportSize({ width: w, height: 900 });
  await arvoreAurora(page, app.runId("tree-main"), atual);
  await openRun(page, app, "tree-main");
}

test("PW-1: uma aba por anterior (0, 1, 2, 3, 5 e 8), 3 x 5 px até 5; de 6 em diante, retas a cada 4 px", async ({ page, start }) => {
  const app = await start();
  // cada cartão leva o id da primeira tentativa: 1 + 2 + 3 + 4 + 6 + 9 tentativas dão 6000, 6001, 6003, 6006, 6010 e 6016
  await abreAlto(page, app, () => [1, 2, 3, 4, 6, 9].map((n) => seguidasDe(`Vitrine ${n} da Loja Aurora`, n)));
  for (const [id, n] of [["x6000", 0], ["x6001", 1], ["x6003", 2], ["x6006", 3], ["x6010", 5], ["x6016", 8]] as const) {
    const faixa = node(page, id).getByTestId("tentativas-faixa");
    if (n === 0) {
      await expect(node(page, id)).not.toHaveAttribute("data-abas");
      await expect(faixa).toHaveCount(0);
      await expect(desaninhar(node(page, id))).toHaveCount(0);
    } else {
      await expect(node(page, id)).toHaveAttribute("data-abas", String(n));
      await expect(faixa).toContainText(`Ver lista · ${n} antes`);
      await expect(faixa).toHaveCSS("font-weight", "400");
      await expect(node(page, id).getByTestId("node-vez")).toHaveText(`${n + 1}ª tentativa`);
    }
    const abas = await abasDesenhadas(page, id);
    expect(abas, `${n} anteriores`).toHaveLength(n);
    // até 5 anteriores, 3 x 5 px; de 6 em diante, 0 x 4 px (8 anteriores: 32 px)
    abas.forEach(([x, y], i) => {
      expect(x).toBe((i + 1) * (n > 5 ? 0 : 3));
      expect(y).toBe((i + 1) * (n > 5 ? 4 : 5));
    });
  }
});

test("PW-2: Desaninhar abre só aquele trabalho, da 1ª à última, com foco e aviso; Aninhar de novo volta", async ({ page, start }) => {
  const app = await start();
  // ids: catálogo 6000 a 6004, etiquetas 6005 e 6006, relatório 6007
  await abreAlto(page, app, () => [CATALOGO, seguidasDe("Etiquetas de preço", 2), RELATORIO]);
  const nos = page.locator(".react-flow__node");
  await expect(nos).toHaveCount(4);
  const botao = page.getByRole("button", { name: "Desaninhar: Catálogo da Loja Aurora, 4 antes desta", exact: true });
  await expect(botao).toHaveText("Desaninhar");
  await botao.focus();
  await page.keyboard.press("Enter");
  const volta = page.getByRole("button", { name: "Aninhar de novo: Catálogo da Loja Aurora", exact: true });
  await expect(volta).toBeFocused();
  await expect(volta).toHaveText("Aninhar de novo");
  await expect(node(page, "x6004").locator("button").filter({ hasText: "Aninhar de novo" })).toHaveCount(1);
  await expect(page.getByRole("status").filter({ hasText: "5 tentativas lado a lado" })).toHaveCount(1);
  await expect(page.getByTestId("agent-card")).toBeHidden();
  await expect(nos).toHaveCount(8);
  const xs: number[] = [];
  for (let n = 1; n <= 5; n++) {
    const id = `x${5999 + n}`;
    await expect(node(page, id)).toHaveAttribute("data-tentativa", String(n));
    await expect(node(page, id)).not.toHaveAttribute("data-abas");
    await expect(node(page, id).getByTestId("node-vez")).toContainText(`${n}ª tentativa`);
    await expect(node(page, id).getByText("Atual", { exact: true })).toHaveCount(n === 5 ? 1 : 0);
    await expect(node(page, id).getByTestId("tentativas-faixa")).toHaveCount(0);
    await expect(node(page, id).locator("button").filter({ hasText: "Aninhar de novo" })).toHaveCount(n === 5 ? 1 : 0);
    await expect(node(page, id).getByTestId("node-own-usd")).not.toContainText("no total");
    await expect(page.locator(`[data-testid="edge"][data-from="tree-main"][data-to="${id}"]`)).toHaveCount(1);
    expect(await abasDesenhadas(page, id), id).toHaveLength(0);
    xs.push((await retangulo(noInteiro(page, id))).x);
  }
  expect(xs, "da 1ª à última").toEqual([...xs].sort((a, b) => a - b));
  // cada anterior com o próprio estado e custo
  await expect(node(page, "x6000")).toHaveAttribute("data-estado", "falhou");
  await expect(node(page, "x6000").getByTestId("node-motivo")).toHaveText("Substituída por outra");
  await expect(node(page, "x6000").getByTestId("node-own-usd")).toContainText(usd(30_000_000));
  await expect(node(page, "x6004")).toHaveAttribute("data-estado", "andamento");
  // só a atual tem brilho e linha mais grossa
  await expect(noInteiro(page, "x6003")).not.toHaveCSS("box-shadow", /0px 0px 1[24]px/);
  await expect(page.locator('[data-testid="edge"][data-to="x6004"] .react-flow__edge-path')).toHaveCSS("stroke-width", "3px");
  await expect(node(page, "x6004")).toHaveCSS("padding-bottom", "52px");
  // o outro trabalho continua empilhado
  await expect(node(page, "x6005")).toHaveAttribute("data-abas", "1");
  await volta.focus();
  await page.keyboard.press("Space");
  await expect(botao).toBeFocused();
  await expect(page.getByRole("status").filter({ hasText: "Tentativas empilhadas" })).toHaveCount(1);
  await expect(nos).toHaveCount(4);
  await expect(node(page, "x6000")).toHaveAttribute("data-abas", "4");
  await expect(node(page, "x6000").getByTestId("node-own-usd")).toContainText(`${usd(160_000_000)} no total`);
});

test("PW-3: as peças do pé: faixa e botão com 44 px, o botão embaixo, com borda, centrado e sem ícone", async ({ page, start }) => {
  const app = await start();
  await abreAlto(page, app, () => [CATALOGO, RELATORIO]);
  const cartao = node(page, "x6000");
  const [faixa, botao] = [cartao.getByTestId("tentativas-faixa"), desaninhar(cartao)];
  for (const peca of [faixa, botao]) expect(await peca.evaluate((e) => (e as HTMLElement).offsetHeight)).toBe(44);
  await expect(cartao).toHaveCSS("padding-bottom", "96px");
  const [f, b, c] = [await retangulo(faixa), await retangulo(botao), await retangulo(cartao)];
  expect(Math.abs(f.y + f.height - b.y), "o botão fica embaixo da faixa").toBeLessThanOrEqual(1);
  // 8 px de cada lado: 16 px de código a menos que a linha da lista
  expect((await faixa.evaluate((e) => (e as HTMLElement).offsetWidth)) - (await botao.evaluate((e) => (e as HTMLElement).offsetWidth))).toBe(16);
  await expect(botao).toHaveCSS("margin-bottom", "8px");
  expect(c.y + c.height - (b.y + b.height)).toBeGreaterThan(0);
  await expect(botao).toHaveCSS("border-top-width", "1px");
  await expect(botao).toHaveCSS("border-top-color", await cor(page, "var(--color-control-border)"));
  await expect(botao).toHaveCSS("color", await cor(page, "var(--color-ink)"));
  await expect(botao).toHaveCSS("font-weight", "600");
  await expect(botao).toHaveCSS("text-align", "center");
  await expect(botao.locator("svg")).toHaveCount(0);
  await botao.hover();
  await expect(botao).toHaveCSS("background-color", await cor(page, "var(--color-ink)"));
  await botao.focus();
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Tab");
  await expect(botao).toBeFocused();
  await expect(botao).toHaveCSS("outline-offset", "2px");
});

for (const [idioma, abre, volta, nome, aviso] of [
  ["es", "Desanidar", "Anidar de nuevo", "Desanidar: Catálogo da Loja Aurora, 4 antes de este", "5 intentos uno al lado del otro"],
  ["en", "Unstack", "Stack again", "Unstack: Catálogo da Loja Aurora, 4 before this one", "5 attempts side by side"],
] as const)
  test(`PW-4 (${idioma}): texto, nome acessível e aviso no idioma`, async ({ page, start }) => {
    const app = await start();
    await page.setViewportSize({ width: 1272, height: 900 });
    await page.context().addCookies([{ name: "obs-idioma-escolhido", value: idioma, url: new URL("/", app.url("/")).href }]);
    await arvoreAurora(page, app.runId("tree-main"), () => [CATALOGO]);
    await page.goto(app.url(`/?run=${app.runId("tree-main")}`));
    await page.getByTestId("tab-arquitetura").click();
    const botao = node(page, "x6000").getByRole("button", { name: nome, exact: true });
    await expect(botao).toHaveText(abre);
    await botao.click();
    await expect(node(page, "x6004").getByRole("button", { name: `${volta}: Catálogo da Loja Aurora`, exact: true })).toHaveText(volta);
    await expect(page.getByRole("status").filter({ hasText: aviso })).toHaveCount(1);
  });

test("PW-5: 390 px: o botão vale no desenho aberto; a lista em árvore não muda", async ({ page, start }) => {
  const app = await start();
  await page.setViewportSize({ width: 390, height: 844 });
  await arvoreAurora(page, app.runId("tree-main"), () => [CATALOGO]);
  await openRun(page, app, "tree-main");
  await desaninhar(node(page, "x6000")).click();
  await expect(page.locator(".react-flow__node")).toHaveCount(6);
  await expect(aninhar(node(page, "x6004"))).toBeFocused();
  await page.locator(".abrir-grafo").click();
  const arvore = page.getByTestId("graph-tree");
  await expect(arvore.getByTestId("tree-item")).toHaveCount(2);
  await expect(arvore.locator("summary", { hasText: "4 antes desta" })).toHaveCount(1);
});

test("PW-6: recolher os WORKERS não recolhe as tentativas abertas", async ({ page, start }) => {
  const app = await start();
  // catálogo 6000 a 6004 e cinco trabalhos de uma tentativa (6005 a 6009)
  await abreAlto(page, app, () => [CATALOGO, ...[1, 2, 3, 4, 5].map((i) => seguidasDe(`Etiqueta ${i} da Loja Aurora`, 1))]);
  await desaninhar(node(page, "x6000")).click();
  const recolher = page.getByTestId("workers-toggle");
  await expect(recolher).toContainText("5 WORKERS");
  await recolher.click();
  await expect(page.getByTestId("node-group")).toHaveCount(1);
  for (let i = 0; i < 5; i++) await expect(node(page, `x${6000 + i}`)).toHaveCount(1);
  await expect(node(page, "x6005")).toHaveCount(0);
});

test("PW-7: o vão abaixo da fileira com pilha é a pilha + 35; o de cima não muda", async ({ page, start }) => {
  const app = await start();
  // 7 trabalhos, 5 por fileira a 984: o 1º tem 8 anteriores (8 x 4 = 32 px de pilha; vão 67)
  await abreAlto(page, app, () => [9, 1, 1, 1, 1, 1, 1].map((n, i) => seguidasDe(`Vitrine ${i} da Loja Aurora`, n)), 984);
  const vao = async (de: string, para: string) => {
    const [s, c] = [await retangulo(noInteiro(page, de)), await retangulo(noInteiro(page, para))];
    const escala = await page.locator(".react-flow__viewport").evaluate((e) => new DOMMatrix(getComputedStyle(e).transform).a);
    return Math.round((c.y - (s.y + s.height)) / escala);
  };
  // ids: 6000 (9 tentativas), 6009 a 6014; a 2ª fileira começa em 6013
  await expect.poll(() => vao("tree-main", "x6000")).toBe(40);
  await expect.poll(() => vao("x6000", "x6013")).toBe(67);
});
