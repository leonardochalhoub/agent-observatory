// F76 tokenomics-historia: a aba Tokenomics com a resposta inventada de `/api/tokenomics` (tokenomics-dados.ts).
// B-1 a B-13 da folha (cvg/tasks/T-20261224-tokenomics-historia.md). Nenhum número aqui é real: cada um tem a conta ao lado, feita à mão a partir de tokenomics-dados.ts.
// Prova no navegador de teste: com TOKENOMICS_AMOSTRA=<html da amostra já com a resposta inventada>, o documento /tokenomics vem
// da amostra. O eval NÃO define essa variável. Os testes marcados "(só na página)" dependem de URL ou de ao vivo, que a amostra não tem.
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, test, type App } from "./app";
import { DADOS, DADOS_DEPOIS } from "./tokenomics-dados";

test.use({ timezoneId: "America/Sao_Paulo" });
test.describe.configure({ timeout: 240_000 });
expect.configure({ timeout: 15_000 });

const AMOSTRA = process.env.TOKENOMICS_AMOSTRA;

type Opcoes = { idioma?: "pt" | "es" | "en"; tema?: "claro" | "escuro"; largura?: number; altura?: number; dados?: unknown; depois?: unknown };

/** Abre a aba com a resposta inventada (a segunda em diante vem de `depois`, se houver). Devolve os pedidos recebidos. */
async function abre(page: Page, app: App, caminho = "/tokenomics", o: Opcoes = {}): Promise<string[]> {
  await page.context().addCookies([{ name: "obs-idioma-escolhido", value: o.idioma ?? "pt", url: app.origin }]);
  if (o.tema) await page.context().addCookies([{ name: "obs-tema", value: o.tema === "escuro" ? "dark" : "light", url: app.origin }]);
  await page.emulateMedia({ colorScheme: o.tema === "escuro" ? "dark" : "light" });
  await page.setViewportSize({ width: o.largura ?? 1272, height: o.altura ?? 649 });
  const pedidos: string[] = [];
  await page.route(/\/api\/tokenomics(\?.*)?$/, (r) => {
    pedidos.push(r.request().url());
    return r.fulfill({ json: pedidos.length > 1 && o.depois ? o.depois : (o.dados ?? DADOS) });
  });
  if (AMOSTRA) await page.route(/\/tokenomics(\?.*)?$/, (r) => (r.request().resourceType() === "document" ? r.fulfill({ path: AMOSTRA, contentType: "text/html" }) : r.continue()));
  await page.goto(app.url(caminho));
  await expect(page.locator("#b1 h1")).toBeVisible();
  return pedidos;
}

const feitas = (page: Page) => page.locator('#b3 [data-num="feitas"] b');
const horas = (page: Page) => page.locator('#b3 [data-num="horas"]');

test("TH-1 (B-1, R-9): os blocos vêm na ordem cena, N vezes, dia, o que saiu, e os links do índice apontam para seções que existem", async ({ page, start }) => {
  const app = await start();
  await abre(page, app);
  const ids = await page.locator("main > section").evaluateAll((s) => s.map((e) => e.id));
  // ordem dos quatro primeiros blocos: b1 cena, b6 Engenheiro N vezes, b2 dia de 24 horas, b3 o que saiu
  expect(ids.slice(0, 4)).toEqual(["b1", "b6", "b2", "b3"]);
  const alvos = await page.locator("#indice a").evaluateAll((a) => a.map((x) => (x as HTMLAnchorElement).hash.slice(1)));
  expect(alvos.length).toBeGreaterThan(0);
  for (const id of alvos) await expect(page.locator(`#${id}`), id).toHaveCount(1);
});

test("TH-2 (B-2, R-9, R-17): a cena cabe inteira em 1272 × 649 e mostra a equipe de 8 pessoas e o dia típico", async ({ page, start }) => {
  const app = await start();
  await abre(page, app, "/tokenomics", { largura: 1272, altura: 649 });
  const caixa = await page.locator(".cena").boundingBox();
  // A-8: a cena termina antes da borda de baixo da tela
  expect(caixa!.y + caixa!.height).toBeLessThanOrEqual(649);
  const textos = await page.locator(".cena svg text").allTextContents();
  // equipe: 8 pessoas; 5 constroem (dado do time: constroem 5); horas úteis do dia = horasUteisDia[1] = 5
  expect(textos).toEqual(expect.arrayContaining(["Uma equipe de 8 pessoas", "5 constroem (preenchidas)", "5 horas úteis em um dia de 24", "Estimativa (tracejado)"]));
  // dia típico: relógio 4, 6, 8, 10 → mediana (6+8)/2 = 7,0 h; agente 6, 9, 12, 15 → mediana (9+12)/2 = 10,5 h; pico máximo 6 (23/12)
  expect(textos).toEqual(expect.arrayContaining(["1 pessoa e a factory", "até 6 agentes ao mesmo tempo", "Dia típico: 7,0 h de relógio, 10,5 h de agente", "Medido nos registros (cheio)"]));
});

test("TH-3 (B-3, R-6, R-14): o Engenheiro N vezes é horas de pessoa ÷ suas horas, com faixa, a palavra estimativa e a conta aberta", async ({ page, start }) => {
  const app = await start();
  await abre(page, app);
  const cartao = page.locator("#b6 .card.est");
  // horas de pessoa (cinco tarefas com estimativa): baixo 10+20+30+8+16 = 84; provável 12+24+36+10+20 = 102; alto 14+28+42+12+24 = 120
  // suas horas (20 a 23/12, dono.porDia): baixo 20; provável 34 (4+7+9+14); alto 28 (4+6+8+10)
  // N vezes: 84 ÷ 28 = 3,0 (baixo usa suas horas altas); 102 ÷ 34 = 3,0; 120 ÷ 20 = 6,0 (alto usa suas horas baixas)
  // faixa e número grande saem inteiros (nf sem casa); a tabela e o aria mostram uma casa (nx)
  await expect(cartao.locator("h2")).toContainText("Engenheiro ≈ 3×");
  await expect(cartao.locator(".etq")).toHaveText("estimativa");
  await expect(cartao.locator(".faixaN")).toHaveText("entre 3× e 6×");
  await expect(cartao.locator("table tr", { hasText: "Baixo" })).toContainText("84 h");
  await expect(cartao.locator("table tr", { hasText: "Baixo" })).toContainText("28,0 h");
  await expect(cartao.locator("table tr", { hasText: "Provável" })).toContainText("102 h");
  await expect(cartao.locator("table tr", { hasText: "Provável" })).toContainText("34,0 h");
  await expect(cartao.locator("table tr", { hasText: "Alto" })).toContainText("120 h");
  await expect(cartao.locator("table tr", { hasText: "Alto" })).toContainText("20,0 h");
  // parcial: 5 de 6 concluídas de produto têm estimativa (T9 não tem)
  await expect(cartao).toContainText("Parcial: só 5 de 6 tarefas têm estimativa.");
  // horas de agente: 6+9+12+15 = 42 ÷ 34 = 1,2 → "cerca de 1" (sem casa decimal); hora de agente não entra na divisão
  await expect(cartao).toContainText("São 42,0 h de agente para 34,0 h suas.");
  await expect(cartao).toContainText("horas de agente por hora sua, cerca de 1.");
  await expect(cartao.locator("svg")).toHaveAttribute("aria-label", "Estimativa: provável 3,0×, entre 3,0× e 6,0×");
});

test("TH-4 (B-4, R-9): o dia de 24 horas soma a mediana da factory e a tabela tem os dias do recorte", async ({ page, start }) => {
  const app = await start();
  await abre(page, app);
  // mediana do agente: 6, 9, 12, 15 → 10,5 h; mediana do relógio: 4, 6, 8, 10 → 7,0 h
  await expect(page.locator("#b2 h2")).toHaveText("O dia tem 24 horas; a factory somou 10,5 horas de trabalho.");
  await expect(page.locator("#b2 p.abre")).toContainText("Num dia típico houve alguém trabalhando por 7,0 h no relógio. Como vários agentes trabalham juntos, a soma deles é 10,5 h.");
  // pico: 6 agentes em 23/12 (o maior dos quatro dias)
  await expect(page.locator("#b2 figcaption", { hasText: "No pico" })).toContainText("No pico, 6 agentes ao mesmo tempo (23/12).");
  await expect(page.locator('#b2 svg[aria-label^="Horas por dia"]')).toBeVisible();
  await page.locator('#b2 details[data-d="dias"] summary').click();
  // 23/12: relógio 10 → "10,0 h"; agente 15 → "15,0 h"; média 3 → "3,0"; pico 6
  await expect(page.locator('#b2 details[data-d="dias"] table tr', { hasText: "23/12" })).toContainText("10,0 h");
  await expect(page.locator('#b2 details[data-d="dias"] table tr', { hasText: "23/12" })).toContainText("15,0 h");
  // 20/12: relógio 4 → "4,0 h"; agente 6 → "6,0 h"
  await expect(page.locator('#b2 details[data-d="dias"] table tr', { hasText: "20/12" })).toContainText("6,0 h");
});

test("TH-5 (B-5, R-11, R-2): o que saiu conta as tarefas, mostra o quadro e abre cada cartão com as horas de pessoa", async ({ page, start }) => {
  const app = await start();
  await abre(page, app);
  // concluídas de produto: T1, T2, T3, T4, T5, T9 = 6; T6 (manutenção) e T7 (sem factory) ficam fora
  await expect(feitas(page)).toHaveText("6");
  // tempo típico: relógio 120, 300, 480, 60, 240 (T9 sem registro) → mediana 240 min = 4 h
  await expect(page.locator('#b3 [data-num="tempo"] b')).toHaveText("4 h");
  await expect(horas(page)).toContainText("cerca de 102 h");
  await expect(horas(page)).toContainText("de uma pessoa, estimativa de 84 h a 120 h (parcial: 5 de 6)");
  // fora da conta: 1 de manutenção (T6) e 1 sem factory (T7), cada um com o seu motivo
  await expect(page.locator("#b3")).toContainText("Fora da conta: 1 de manutenção da Factory e 1 sem factory registrada. Contar essa aumentaria o nosso número.");
  // quadro: planejada 1 (T10), em andamento 1 (T8), em espera nenhuma, concluída 8 (T1 a T7 e T9)
  await expect(page.locator("#b3 .situ b")).toHaveText(["1", "1", "nenhuma", "8"]);
  await page.locator("[data-quadro]").first().click();
  await expect(page.locator("#b3 .colq")).toHaveCount(4);
  await expect(page.locator("#b3 .colq", { hasText: "Concluída (8)" })).toBeVisible();
  // cartão de T1: "cerca de 12 h" (provável 12), e a faixa de 10 a 14
  await expect(page.locator('[data-tarefa="1|padaria"]')).toContainText("cerca de 12 h de pessoa (estimativa: 10 h a 14 h)");
  // a coluna mostra seis cartões; "ver todas (8)" abre as outras duas (T7 e T9)
  await expect(page.locator('#b3 [data-col="concluida"]')).toHaveText("ver todas (8)");
  await page.locator('#b3 [data-col="concluida"]').click();
  await expect(page.locator('[data-tarefa="9|padaria"]')).toContainText("sem estimativa");
  await expect(page.locator('[data-tarefa="6|oficina"]')).toContainText("fora da conta: manutenção da Factory");
  await expect(page.locator('[data-tarefa="7|sem-factory"]')).toContainText("fora da conta: sem factory registrada");
  // a janela da tarefa: aberta pelo cartão, fechada com Esc, com o foco de volta no cartão
  await page.locator('[data-tarefa="1|padaria"]').click();
  await expect(page.locator("dialog[open]")).toContainText("Loja Aurora: tela de pedidos");
  await expect(page.locator("dialog[open]")).toContainText("cerca de 12 h, de 10 h a 14 h");
  await page.keyboard.press("Escape");
  await expect(page.locator("dialog[open]")).toHaveCount(0);
  await expect(page.locator('[data-tarefa="1|padaria"]')).toBeFocused();
});

test("TH-6 (B-6, R-10): o filtro de período reescreve os números e o gráfico sem recarregar; 'um dia só' tem os seus números", async ({ page, start }) => {
  const app = await start();
  await abre(page, app);
  await page.evaluate(() => {
    (window as unknown as { marca: number }).marca = 1;
  });
  // últimos 3 dias (22 a 24/12): concluídas T1, T2, T3, T5, T9 = 5 (T4 é de 21/12)
  // estimativas: T1, T2, T3, T5 (4 de 5): baixo 10+20+30+16 = 76; provável 12+24+36+20 = 92; alto 14+28+42+24 = 108
  // suas horas (22 e 23/12): baixo 6+8 = 14; provável 9+14 = 23; alto 8+10 = 18. N vezes: 76 ÷ 18 = 4,2; 92 ÷ 23 = 4,0; 108 ÷ 14 = 7,7
  // (a faixa e o número grande arredondam para inteiro: 4× e 8×, e ≈ 4×)
  // relógio: 120, 240, 300, 480 → mediana (240+300)/2 = 270 min = 4 h 30
  await page.locator("#f-p").selectOption("3");
  await expect(feitas(page)).toHaveText("5");
  await expect(page.locator('#b3 [data-num="tempo"] b')).toHaveText("4 h 30");
  await expect(horas(page)).toContainText("cerca de 92 h");
  await expect(horas(page)).toContainText("de uma pessoa, estimativa de 76 h a 108 h (parcial: 4 de 5)");
  await expect(page.locator("#b6 .faixaN")).toHaveText("entre 4× e 8×");
  await expect(page.locator("#b6 h2")).toContainText("≈ 4×");
  await expect(page.locator("#b6 .card.est")).toContainText("Em poucos dias este número oscila");
  expect(await page.evaluate(() => (window as unknown as { marca: number }).marca)).toBe(1);
  // um dia só (23/12): concluídas T2, T3, T5, T9 = 4; estimativas T2, T3, T5 (3 de 4): baixo 66, provável 80, alto 94
  // suas horas de 23/12: baixo 8, provável 14, alto 10. N vezes: 66 ÷ 10 = 6,6; 80 ÷ 14 = 5,7; 94 ÷ 8 = 11,75 → faixa 7× e 12×; provável ≈ 6×
  // relógio: 300, 480, 240 → mediana 300 min = 5 h
  await page.locator("#f-p").selectOption("outro");
  await page.locator("#f-de").fill("2026-12-23");
  await page.locator("#f-ate").fill("2026-12-23");
  await page.locator("#f-ate").press("Tab");
  await expect(feitas(page)).toHaveText("4");
  await expect(page.locator('#b3 [data-num="tempo"] b')).toHaveText("5 h");
  await expect(horas(page)).toContainText("cerca de 80 h");
  await expect(horas(page)).toContainText("de uma pessoa, estimativa de 66 h a 94 h (parcial: 3 de 4)");
  await expect(page.locator("#b6 .faixaN")).toHaveText("entre 7× e 12×");
  await expect(page.locator("#b6 h2")).toContainText("≈ 6×");
  // "Tudo" de novo: os 7 dias (18 a 24/12) dão os números do começo
  await page.locator("#f-p").selectOption("tudo");
  await expect(feitas(page)).toHaveText("6");
  await expect(horas(page)).toContainText("cerca de 102 h");
});

test("TH-7 (B-7, R-10): factory e tarefa reescrevem a conta; 'uma factory' e 'sem factory' têm a sua frase; 'Ver com tudo junto' volta", async ({ page, start }) => {
  const app = await start();
  await abre(page, app);
  // uma factory (padaria, 7 dias): concluídas T1, T2, T3, T9 = 4; estimativas T1, T2, T3: baixo 60, provável 72, alto 84
  await page.locator("#f-f").selectOption("padaria");
  await expect(feitas(page)).toHaveText("4");
  await expect(horas(page)).toContainText("cerca de 72 h");
  await expect(horas(page)).toContainText("de uma pessoa, estimativa de 60 h a 84 h (parcial: 3 de 4)");
  await expect(page.locator('#b3 [data-num="tempo"] b')).toHaveText("5 h");
  await expect(page.locator("#b6")).toContainText("Este número só vale para tudo junto.");
  await page.locator('#b6 button[data-acao="tudo"]').click();
  await expect(page.locator("#f-f")).toHaveValue("");
  await expect(feitas(page)).toHaveText("6");
  // sem factory: a conta diz que o recorte está fora da conta, e não conta como ganho
  await page.locator("#f-f").selectOption("sem-factory");
  await expect(page.locator("#b3")).toContainText("Este recorte está fora da conta.");
  await page.locator("#f-f").selectOption("");
  // tarefa concluída (T1): "2 h" de relógio e "3 h" de agente, sem faixa de dias
  await page.locator("#f-t").fill("Loja Aurora: tela de pedidos · Padaria Aurora #1");
  await page.locator("#f-t").press("Tab");
  await expect(page.locator("#b2 p.abre")).toContainText("“Loja Aurora: tela de pedidos” levou 2 h no relógio e 3 h de agente.");
  await expect(feitas(page)).toHaveText("1");
  await expect(horas(page)).toContainText("cerca de 12 h");
  await expect(horas(page)).toContainText("estimativa de 10 h a 14 h");
  // tarefa que não terminou (T8): a frase diz que não terminou
  await page.locator("#f-t").fill("Horta Vizinha: busca · Horta Vizinha #8");
  await page.locator("#f-t").press("Tab");
  await expect(page.locator("#b3")).toContainText("Esta tarefa ainda não terminou.");
  // tarefa sem estimativa e sem registro de tempo (T9): aparece no quadro com "sem estimativa"
  await page.locator("#f-t").fill("Loja Aurora: exportação · Padaria Aurora #9");
  await page.locator("#f-t").press("Tab");
  // concluída sem registro de tempo: o cartão de tempo mostra "sem dado" como valor, e a conta segue
  await expect(page.locator('#b3 [data-num="tempo"] b')).toHaveText("sem dado");
  await page.locator("[data-quadro]").first().click();
  await expect(page.locator('[data-tarefa="9|padaria"]')).toContainText("sem estimativa");
});

test("TH-9 (B-9, R-18): o número muda sozinho, sem a página pular, e com a pausa nada muda (só na página)", async ({ page, start }) => {
  test.skip(!!AMOSTRA, "a amostra não tem ao vivo: este teste só vale na página");
  const app = await start();
  const pedidos = await abre(page, app, "/tokenomics", { dados: DADOS, depois: DADOS_DEPOIS });
  await expect(feitas(page)).toHaveText("6");
  const antes = await page.locator("#b3").boundingBox();
  // a tarefa termina na resposta seguinte (T8 vira concluída): o número vai a 7 em até 15 s (A-9)
  await expect(feitas(page)).toHaveText("7", { timeout: 20_000 });
  const depois = await page.locator("#b3").boundingBox();
  expect(Math.abs(depois!.y - antes!.y)).toBeLessThanOrEqual(1);
  // pausa: "Pausado" aparece e nenhum pedido novo sai durante 16 s
  await page.getByRole("button", { name: /Pausar atualização/ }).click();
  await expect(page.getByText("Pausado").first()).toBeVisible();
  const n = pedidos.length;
  await page.waitForTimeout(16_000);
  expect(pedidos.length).toBe(n);
});

test("TH-10 (B-10, R-14): o estimado é tracejado e tem faixa; o medido é cheio; nos dois temas", async ({ page, start }) => {
  const app = await start();
  for (const tema of ["claro", "escuro"] as const) {
    await abre(page, app, "/tokenomics", { tema });
    await expect(page.locator("#b6 .card.est"), tema).toHaveCSS("border-top-style", "dashed");
    await expect(page.locator('#b3 .num.est'), tema).toHaveCSS("border-top-style", "dashed");
    await expect(page.locator('#b3 .num.med').first(), tema).toHaveCSS("border-top-style", "solid");
    await expect(page.locator('#b3 .num.est'), tema).toContainText("estimativa");
  }
});

test("TH-11 (B-11, R-15, R-16): cada foto tem crédito e link, e as citações do livro saem literais", async ({ page, start }) => {
  const app = await start();
  await abre(page, app);
  const figuras = page.locator("figure:has(img)");
  // três fotos: céu (início do dia), via láctea (fim do dia), esteira (fim de o que saiu)
  await expect(figuras).toHaveCount(3);
  for (let i = 0; i < 3; i++) {
    const legenda = figuras.nth(i).locator("figcaption");
    await expect(legenda).toContainText("Foto:");
    await expect(legenda).toContainText("CC0");
    await expect(legenda.locator('a[href^="https://commons.wikimedia.org/"]')).toHaveCount(1);
    expect(await figuras.nth(i).locator("img").evaluate((img) => (img as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
  }
  // citação literal (Ejeke, 2022, p. 77): "For the token to make sense, there must be genuine usefulness for a corporation or people."
  await expect(page.locator("blockquote .en").first()).toHaveText("“For the token to make sense, there must be genuine usefulness for a corporation or people.”");
  await expect(page.locator("blockquote footer").first()).toHaveText("EJEKE, Patrick. Tokenomics. 2022, p. 77");
});

test("TH-12 (B-12, R-17): em 1272, 984 e 390, nos dois temas, nada rola de lado, o contraste passa e nenhuma linha passa de 66 letras", async ({ page, start }) => {
  const app = await start();
  for (const [largura, altura] of [[1272, 649], [984, 662], [390, 844]] as const) {
    for (const tema of ["claro", "escuro"] as const) {
      const rotulo = `${largura} ${tema}`;
      await abre(page, app, "/tokenomics", { largura, altura, tema });
      const rolagem = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(rolagem, rotulo).toBeLessThanOrEqual(0);
      const axe = await new AxeBuilder({ page }).withRules(["color-contrast"]).analyze();
      expect(axe.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => v.id), rotulo).toEqual([]);
      // 66 letras: cada LINHA de texto (retângulos do texto, não a caixa do bloco) mede no máximo 66 vezes a largura do "0" da letra dela
      const longos = await page.evaluate(() => {
        const pesos: string[] = [];
        for (const el of Array.from(document.querySelectorAll("main p, main li, main figcaption, main blockquote, main dd"))) {
          const cs = getComputedStyle(el);
          const m = document.createElement("span");
          m.style.cssText = `position:absolute;visibility:hidden;white-space:nowrap;font:${cs.font}`;
          m.textContent = "0";
          document.body.append(m);
          const zero = m.getBoundingClientRect().width;
          m.remove();
          const linhas = document.createRange();
          linhas.selectNodeContents(el);
          const mais = Math.max(0, ...Array.from(linhas.getClientRects()).map((r) => r.width));
          if (zero > 0 && mais > 66 * zero + 1) pesos.push(`${el.tagName} ${(el.textContent ?? "").trim().slice(0, 40)}`);
        }
        return pesos;
      });
      expect(longos, rotulo).toEqual([]);
    }
  }
});

test("TH-13 (B-13, D): 'sem dado' aparece como valor sozinho (célula ou cartão); a frase com 'sem dado' fica como proposta, sem gate", async ({ page, start }) => {
  const app = await start();
  await abre(page, app);
  // T9: concluída, sem estimativa e sem registro de tempo: o valor "sem dado" sai sozinho no cartão de tempo
  await page.locator("#f-t").fill("Loja Aurora: exportação · Padaria Aurora #9");
  await page.locator("#f-t").press("Tab");
  // Só o que a amostra cumpre: pelo menos um elemento cujo texto inteiro é "sem dado".
  // Proposta (não é gate, a amostra escreve frases com "sem dado" em outros pontos): ver D-A no contrato.
  const sozinhos = await page.locator("main *").filter({ hasText: /^sem dado$/ }).count();
  expect(sozinhos).toBeGreaterThan(0);
});

test("TH-8 (B-8, R-10): a URL guarda o recorte, uma entrada ruim não quebra a página e 'Limpar' tira o recorte do endereço (só na página)", async ({ page, start }) => {
  test.skip(!!AMOSTRA, "a amostra não lê o endereço: este teste só vale na página");
  const app = await start();
  await abre(page, app, "/tokenomics?de=2026-12-22&factory=padaria");
  // 22 a 24/12 e padaria: T1 (22), T2, T3, T9 (23) = 4
  await expect(feitas(page)).toHaveText("4");
  await expect(page.locator("#f-f")).toHaveValue("padaria");
  await page.reload();
  await expect(feitas(page)).toHaveText("4");
  // entrada ruim: data que não existe, factory e tarefa que não existem → a página abre com "tudo" (6) e sem erro
  const erros: string[] = [];
  page.on("pageerror", (e) => erros.push(e.message));
  await page.goto(app.url("/tokenomics?de=ontem&factory=nao-existe&tarefa=99|x"));
  await expect(feitas(page)).toHaveText("6");
  expect(erros).toEqual([]);
  await page.goto(app.url("/tokenomics?factory=horta"));
  await page.locator("#limpa").click();
  expect(page.url()).not.toContain("factory=");
});

test("TH-14 (B-1): a página não mostra os quatro blocos da folha da equipe (sem 'Autonomia' nem 'Quanta autonomia')", async ({ page, start }) => {
  test.skip(!!AMOSTRA, "a amostra tem os oito blocos: este teste só vale na página deste recorte");
  const app = await start();
  await abre(page, app);
  await expect(page.locator("#b4, #b5, #b7, #b8")).toHaveCount(0);
  await expect(page.locator("main")).not.toContainText("Quanta autonomia");
});
