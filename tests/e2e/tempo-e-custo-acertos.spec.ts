// Nina, especialista-telas: três acertos do bloco "Quanto leva e quanto custa" (body.md, B-1 a B-3). Dados inventados (cena em tempo-e-custo-cena.ts).
// Contas em comentário ao lado de cada número esperado. Os hooks são os já existentes no contrato pai; esta folha não cria nenhum.
import type { Page } from "@playwright/test";
import { expect, openFinops, test } from "./app";
import { type BlocoTarefas, comBloco } from "./tempo-e-custo-cena";

const bloco = (page: Page) => page.getByTestId("finops-tempo");
const medida = (page: Page, nome: string) => bloco(page).locator(`li[data-medida="${nome}"]`);
const fabricas = (page: Page) => bloco(page).locator('details[data-testid="tempo-fabricas"]');
const linhasDaFabrica = (page: Page) => fabricas(page).locator(".fab:not(.cab)");

const NOMES = ["Agent Observatorio", "Escola Sem Diploma", "Vagas Autopilot"];

/** Nomes inventados: Aurora e Delta trocam de nome; a terceira factory é uma cópia da Delta com outro nome. Só neste arquivo. */
function comNomes(b: BlocoTarefas): BlocoTarefas {
  const [aurora, delta, semFactory] = b.porFactory;
  return {
    ...b,
    porFactory: [
      { ...aurora!, nome: "Agent Observatorio" },
      { ...delta!, nome: "Escola Sem Diploma" },
      { ...delta!, factory: "vagas-autopilot", nome: "Vagas Autopilot" },
      semFactory!,
    ],
  };
}

test("AC-1 (B-1): a 390 px, cada palavra do nome de factory cabe numa linha na célula do nome; 'poucas tarefas' não encosta em outro texto; sem rolagem lateral", async ({ page, start }) => {
  const app = await start();
  await comBloco(page, { muda: comNomes });
  await openFinops(page, app);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(fabricas(page), "390 px: Por factory começa fechado").not.toHaveAttribute("open", "");
  await fabricas(page).locator("> summary").click();
  // três factories com nome e Sem factory por último: 4 linhas
  await expect(linhasDaFabrica(page)).toHaveCount(4);
  await expect(linhasDaFabrica(page).locator(".nome b")).toHaveText([...NOMES, "Sem factory"]);
  for (const nome of NOMES) {
    const linha = linhasDaFabrica(page).filter({ hasText: nome });
    const palavras = await linha.evaluate((fab) => {
      const celula = fab.querySelector<HTMLElement>(":scope > .nome")!;
      const texto = celula.querySelector("b")!.firstChild as Text;
      return [...texto.data.matchAll(/\S+/g)].map((m) => {
        const r = document.createRange();
        r.setStart(texto, m.index!);
        r.setEnd(texto, m.index! + m[0].length);
        return { palavra: m[0], linhas: r.getClientRects().length, largura: r.getBoundingClientRect().width, celula: celula.clientWidth };
      });
    });
    // cada palavra em uma linha só (sem quebra no meio) e mais estreita que a célula do nome
    for (const p of palavras) {
      expect(p.linhas, `${nome}: "${p.palavra}" quebra no meio`).toBe(1);
      expect(p.largura, `${nome}: "${p.palavra}" passa da célula de ${p.celula} px`).toBeLessThanOrEqual(p.celula);
    }
  }
  // "poucas tarefas" da Escola Sem Diploma (4 tarefas, custo pouco): 99 px em pt, a coluna de custo tem 84 px,
  // então o texto avança sobre o vazio à esquerda. Uma linha só: altura de linha de 18 px.
  const escola = linhasDaFabrica(page).filter({ hasText: "Escola Sem Diploma" });
  const pouco = escola.locator(".pouco");
  await expect(pouco).toHaveText("poucas tarefas");
  expect((await pouco.boundingBox())!.height, "uma linha só (18 px de linha)").toBeLessThanOrEqual(18);
  // nenhum outro texto da linha cruza a caixa de "poucas tarefas"
  const encostam = await escola.evaluate((fab) => {
    const alvo = fab.querySelector(".pouco")!.getBoundingClientRect();
    const andou = document.createTreeWalker(fab, NodeFilter.SHOW_TEXT);
    const achados: string[] = [];
    for (let n = andou.nextNode(); n; n = andou.nextNode()) {
      if (!(n.textContent ?? "").trim() || n.parentElement!.closest(".pouco")) continue;
      const r = document.createRange();
      r.selectNodeContents(n);
      for (const q of Array.from(r.getClientRects()))
        if (q.left < alvo.right && q.right > alvo.left && q.top < alvo.bottom && q.bottom > alvo.top) achados.push((n.textContent ?? "").trim());
    }
    return achados;
  });
  expect(encostam, "poucas tarefas não encosta em outro texto da linha").toEqual([]);
  // sem rolagem lateral da página nem do bloco a 390 px
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "390 px: rolagem lateral da página").toBe(true);
  expect(await bloco(page).evaluate((e) => e.scrollWidth <= e.clientWidth + 1), "390 px: rolagem lateral do bloco").toBe(true);
});

test("AC-2 (B-2): 'Por factory' e 'Como contamos' mostram a setinha (display list-item); alturas de 24 px a 1272 e 44 px a 390", async ({ page, start }) => {
  const app = await start();
  await comBloco(page);
  await openFinops(page, app);
  const resumos = [bloco(page).locator('details[data-testid="tempo-fabricas"] > summary'), bloco(page).locator('details[data-testid="tempo-como"] > summary')];
  await page.setViewportSize({ width: 1272, height: 649 });
  for (const r of resumos) {
    await expect(r, "1272 px: display calculado").toHaveCSS("display", "list-item");
    // 24 px = min-height e line-height do cartão (a regra global de globals.css daria 32 px e flex)
    expect((await r.boundingBox())!.height, "1272 px: altura do resumo (24 px)").toBeCloseTo(24, 0);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  for (const r of resumos) {
    await expect(r, "390 px: display calculado").toHaveCSS("display", "list-item");
    // 44 px a até 900 px de largura
    expect((await r.boundingBox())!.height, "390 px: altura do resumo (44 px)").toBeCloseTo(44, 0);
  }
});

test("AC-3 (B-3): no detalhe, a média vem antes de '9 em cada 10 até' e a quantidade por último; a mesma ordem a 1272 e a 390", async ({ page, start }) => {
  const app = await start();
  await comBloco(page);
  await openFinops(page, app, "/finops?periodo=mes");
  const det = (nome: string) => medida(page, nome).locator(".det");
  const esperado = {
    // Tempo: média 118,5 min = 2,0 h (1.185 / 10); 9 em cada 10 = 240 min = 4,0 h; 10 tarefas
    tempo: "média 2,0 h · 9 em cada 10 até 4,0 h · 10 tarefas",
    // Custo: média 101,20 / 10 = US$ 10,12; 9 em cada 10 = US$ 17,63; 10 tarefas
    custo: "média US$ 10,12 · 9 em cada 10 até US$ 17,63 · 10 tarefas",
  } as const;
  for (const largura of [1272, 390]) {
    await page.setViewportSize({ width: largura, height: largura === 390 ? 844 : 649 });
    await expect(det("tempo"), `${largura} px: detalhe do tempo`).toHaveText(esperado.tempo);
    await expect(det("custo"), `${largura} px: detalhe do custo`).toHaveText(esperado.custo);
  }
});
