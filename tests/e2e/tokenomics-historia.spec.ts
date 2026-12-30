// F76 tokenomics-historia: a aba Tokenomics com a resposta inventada de `/api/tokenomics` (tokenomics-dados.ts).
// B-1 a B-13 da folha (cvg/tasks/T-20261224-tokenomics-historia.md). Nenhum número aqui é real: cada um tem a conta ao lado, feita à mão a partir de tokenomics-dados.ts.
// Prova no navegador de teste: com TOKENOMICS_AMOSTRA=<html da amostra já com a resposta inventada>, o documento /tokenomics vem
// da amostra. O eval NÃO define essa variável. Os testes marcados "(só na página)" dependem de URL ou de ao vivo, que a amostra não tem.
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, test, type App } from "./app";
import { DADOS, DADOS_DEPOIS, fabricasDe } from "./tokenomics-dados";
import { comFabricas, escolheNoTopo } from "./tokenomics-topo";
import { rotaTokenomics } from "./tokenomics-leitura";

test.use({ timezoneId: "America/Sao_Paulo" });
test.describe.configure({ timeout: 240_000 });
expect.configure({ timeout: 15_000 });

const AMOSTRA = process.env.TOKENOMICS_AMOSTRA;

type Opcoes = { idioma?: "pt" | "es" | "en"; tema?: "claro" | "escuro"; largura?: number; altura?: number; dados?: unknown; depois?: unknown };

/** Abre a aba com a resposta inventada (a segunda em diante vem de `depois`, se houver). Devolve os pedidos recebidos. */
async function abre(page: Page, app: App, caminho = "/tokenomics?periodo=6meses", o: Opcoes = {}): Promise<string[]> {
  await page.context().addCookies([{ name: "obs-idioma-escolhido", value: o.idioma ?? "pt", url: app.origin }]);
  if (o.tema) await page.context().addCookies([{ name: "obs-tema", value: o.tema === "escuro" ? "dark" : "light", url: app.origin }]);
  await page.emulateMedia({ colorScheme: o.tema === "escuro" ? "dark" : "light" });
  await page.setViewportSize({ width: o.largura ?? 1272, height: o.altura ?? 649 });
  const pedidos: string[] = [];
  await rotaTokenomics(page, (r) => {
    pedidos.push(r.request().url());
    return r.fulfill({ json: pedidos.length > 1 && o.depois ? o.depois : (o.dados ?? DADOS) });
  });
  await page.route(/\/api\/factories(\?.*)?$/, (r) => r.fulfill({ json: fabricasDe(new URL(r.request().url()).searchParams.get("periodo") ?? "semana") }));
  if (AMOSTRA) await page.route(/\/tokenomics(\?.*)?$/, (r) => (r.request().resourceType() === "document" ? r.fulfill({ path: AMOSTRA, contentType: "text/html" }) : r.continue()));
  await page.goto(app.url(caminho));
  await expect(page.locator("#b1 h1")).toBeVisible();
  return pedidos;
}

const feitas = (page: Page) => page.locator('#b3 [data-num="feitas"] b');
const horas = (page: Page) => page.locator('#b3 [data-num="horas"]');

// B-9 da folha 24h: o bloco das 24 horas (b2) entra entre a cena e o quadro; o índice "Ir para" saiu (B-7), e o teste dele também.
test("TH-1 (B-1, B-9): os blocos vêm na ordem: cena, as 24 horas, quadro, o que saiu, equipe, N vezes, autonomia, onde você entra, como contamos", async ({ page, start }) => {
  const app = await start();
  await abre(page, app);
  // o quadro (b2q) fica fora de .tk: o seletor junta as seções pela ordem do documento (b2 é a seção de 24 horas, dentro de .tk, depois de b1)
  const ids = await page.locator("section#b2q, .tk > section").evaluateAll((s) => s.map((e) => e.id));
  // T-20261225-centavo-primeiro-nivel: "Cada centavo tem dono" entra logo depois de "O que saiu" (id `centavo`)
  // tarefa 325: o beabá dos tokens (id `beaba`) entra logo depois de "Cada centavo tem dono"
  // T-20261222-camadas-primeiro: "O que entra e o que sai" (id `camadas`) entra entre "O que saiu" (b3) e o centavo
  expect(ids).toEqual(["b1", "b2", "b2q", "b3", "camadas", "centavo", "beaba", "b5", "b6", "b6a", "b6b", "b4", "b7", "b8"]);
});

test("TH-2 (B-1, B-2, R-17): a cena cabe inteira em 1272 × 649, com uma linha por factory com trabalho e a linha 'Sem factory' embaixo", async ({ page, start }) => {
  const app = await start();
  await abre(page, app, "/tokenomics", { largura: 1272, altura: 649 });
  await page.getByRole("button", { name: "Ver factories" }).click();
  const caixa = await page.locator(".cena").boundingBox();
  // A-8: a cena termina antes da borda de baixo da tela
  expect(caixa!.y + caixa!.height).toBeLessThanOrEqual(649);
  // a cena virou cartões em HTML (folha 293, B-1): a conta das factories com trabalho e a linha de baixo. A "equipe de 8 pessoas" e o dia típico saíram daqui.
  await expect(page.getByTestId("cena-titulo")).toHaveText("3 factories");
  await expect(page.getByTestId("cena-factory")).toHaveCount(3);
  await expect(page.getByTestId("cena-sem-factory")).toBeVisible();
});

test("TH-3 (B-3, R-6, R-14): o Engenheiro N vezes é a equipe inteira ÷ as suas horas, com a mão na massa menor, a faixa, a palavra estimativa e o seu tempo em reais", async ({ page, start }) => {
  const app = await start();
  await abre(page, app);
  const cartao = page.locator('#b6 [data-bloco="engenheiro"]');
  // equipe de 8 padrão (config equipe), com as horas de pessoa do recorte tudo (provável 102) e as suas (provável 34, dono.porDia): N = 5,1 e a mão na massa = 3,0 (a mesma conta de TT-7)
  // suas 34 horas valem R$ 7.498 pelo custo de um Lead (B-5)
  await expect(cartao.locator("h2")).toContainText("N vezes");
  await expect(cartao).toContainText("Contra a equipe inteira");
  await expect(cartao.locator('[data-n="contra-equipe"]')).toContainText("5,1");
  await expect(cartao.locator('[data-n="so-mao"]')).toContainText("3,0");
  await expect(cartao.locator('[data-n="codigo"]')).toContainText("sem dado");
  await expect(cartao).toContainText("As suas 34 horas valem R$ 7.498 no período, pelo custo de um Lead.");
  // B-6 e B-9: o número é estimado, com a palavra "estimativa" e a faixa ao lado (entre um N e outro N)
  await expect(cartao).toContainText("estimativa");
  await expect(cartao).toContainText(/entre [\d,]+× e [\d,]+×/);
});

// TH-4 (o dia de 24 horas e a tabela dos dias) saiu com o dia típico (folha 293, B-9 e D9): não há bloco para afirmar.

test("TH-5 (B-5, R-11, R-2): o que saiu conta as tarefas, mostra o quadro e abre cada tarefa pela janela das horas de pessoa", async ({ page, start }) => {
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
  // o "Quadro por situação" saiu (folha 293): fica o quadro do Dashboard na página, e a conta por tarefa abre pela janela das horas
  await expect(page.getByTestId("quadro")).toBeVisible();
  await horas(page).click();
  await page.locator("dialog[open] li", { hasText: "Loja Aurora: tela de pedidos" }).getByRole("button").click();
  // a tarefa T1: "cerca de 12 h" (provável 12), e a faixa de 10 a 14
  await expect(page.locator("dialog[open]")).toContainText("Loja Aurora: tela de pedidos");
  await expect(page.locator("dialog[open]")).toContainText("cerca de 12 h, de 10 h a 14 h");
  // Esc fecha, e o foco volta ao gatilho que abriu a janela (as horas)
  await page.keyboard.press("Escape");
  await expect(page.locator("dialog[open]")).toHaveCount(0);
  await expect(horas(page)).toBeFocused();
});

test("TH-6 (B-6, B-5, R-10): o período reescreve os números sem recarregar; 'Hoje' sem tarefa concluída mostra 'nenhuma' (os 3 dias, as datas e o 'Tudo' saíram da barra)", async ({ page, start }) => {
  const app = await start();
  await abre(page, app);
  await page.evaluate(() => {
    (window as unknown as { marca: number }).marca = 1;
  });
  const periodo = (nome: string) => page.getByRole("group", { name: "Período" }).getByRole("button", { name: nome });
  // Semana (o padrão): as seis tarefas concluídas
  await expect(feitas(page)).toHaveText("6");
  // Hoje (24/12): nenhuma tarefa de DADOS termina nesse dia
  await periodo("Hoje").click();
  await expect(periodo("Hoje")).toHaveAttribute("aria-pressed", "true");
  await expect(feitas(page)).toHaveText("nenhuma");
  // volta a Semana: as seis voltam, e a página não recarregou
  await periodo("Semana").click();
  await expect(feitas(page)).toHaveText("6");
  expect(await page.evaluate(() => (window as unknown as { marca: number }).marca)).toBe(1);
});

test("TH-7 (B-7, B-12, R-10): factory e tarefa reescrevem a conta; 'Ver com tudo junto' volta (o 'sem factory' saiu do seletor, e a frase do dia típico saiu com ele)", async ({ page, start }) => {
  const app = await comFabricas(start);
  await abre(page, app);
  // uma factory (padaria, Semana = os 7 dias), pelo seletor do alto: concluídas T1, T2, T3, T9 = 4; estimativas T1, T2, T3: baixo 60, provável 72, alto 84
  await escolheNoTopo(page, "padaria");
  await expect(feitas(page)).toHaveText("4");
  await expect(horas(page)).toContainText("cerca de 72 h");
  await expect(horas(page)).toContainText("de uma pessoa, estimativa de 60 h a 84 h (parcial: 3 de 4)");
  await expect(page.locator('#b3 [data-num="tempo"] b')).toHaveText("5 h");
  await expect(page.locator('#b6 [data-n="contra-equipe"]')).toContainText("sem dado");
  await expect(page.locator("#b6")).toContainText("Este número é de todas as factories");
  await page.locator('#b6 button[data-acao="tudo"]').click();
  await expect(page).not.toHaveURL(/factory=/);
  await expect(feitas(page)).toHaveText("6");
  // tarefa concluída (T1): a conta cai para a tarefa, com as suas horas e a faixa
  await page.locator("#f-t").fill("Loja Aurora: tela de pedidos · Padaria Aurora #1");
  await page.locator("#f-t").press("Tab");
  await expect(feitas(page)).toHaveText("1");
  await expect(horas(page)).toContainText("cerca de 12 h");
  await expect(horas(page)).toContainText("estimativa de 10 h a 14 h");
  // tarefa que não terminou (T8): a frase diz que não terminou
  await page.locator("#f-t").fill("Horta Vizinha: busca · Horta Vizinha #8");
  await page.locator("#f-t").press("Tab");
  await expect(page.locator("#b3")).toContainText("Esta tarefa ainda não terminou.");
  // concluída sem registro de tempo (T9): o cartão de tempo mostra "sem dado" como valor, e a conta segue
  await page.locator("#f-t").fill("Loja Aurora: exportação · Padaria Aurora #9");
  await page.locator("#f-t").press("Tab");
  await expect(page.locator('#b3 [data-num="tempo"] b')).toHaveText("sem dado");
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
  // o botão mora no painel que a pílula ao vivo abre (como em agora-tela.spec.ts)
  await page.locator(".ao-vivo button").first().click();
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
  // duas fotos (folha 24h, B-9): céu (observatório) e via láctea, no bloco das 24 horas. A esteira saiu (D9): não é mais contada.
  await expect(figuras).toHaveCount(2);
  for (let i = 0; i < 2; i++) {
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

test("TH-8 (B-5, R-10): a URL guarda o período e a factory, e uma entrada ruim não quebra a página (só na página)", async ({ page, start }) => {
  test.skip(!!AMOSTRA, "a amostra não lê o endereço: este teste só vale na página");
  const app = await start();
  await abre(page, app, "/tokenomics?periodo=mes&factory=padaria");
  // Mês de padaria: T1, T2, T3, T9 = 4; o endereço leva o período e a factory
  await expect(feitas(page)).toHaveText("4");
  await expect(page.getByRole("group", { name: "Período" }).getByRole("button", { name: "Mês" })).toHaveAttribute("aria-pressed", "true");
  await expect(page).toHaveURL(/factory=padaria/);
  await page.reload();
  await expect(feitas(page)).toHaveText("4");
  // entrada ruim: período que não existe, factory e tarefa que não existem → a página abre em Semana, com tudo (6) e sem erro
  // (o "Limpar" saiu com a barra antiga, folha 293 B-7: não há o que testar nele)
  const erros: string[] = [];
  page.on("pageerror", (e) => erros.push(e.message));
  await page.goto(app.url("/tokenomics?periodo=anteontem&factory=nao-existe&tarefa=99|x"));
  await expect(feitas(page)).toHaveText("6");
  expect(erros).toEqual([]);
});

