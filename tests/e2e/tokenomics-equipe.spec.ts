// F76 tokenomics-equipe: os blocos 4 a 8 da aba (autonomia, equipe, onde você entra, como contamos) e as janelas.
// B-1 a B-11 da folha (cvg/tasks/T-20261224-tokenomics-equipe.md). Dados INVENTADOS (tokenomics-dados.ts, DADOS_TRES, com três equipes).
// Cada número esperado tem a conta ao lado, feita à mão a partir de tokenomics-dados.ts.
// Prova no navegador de teste: com TOKENOMICS_AMOSTRA=<amostra preenchida com DADOS_TRES>, a página vem da amostra.
// O eval NÃO define essa variável. Os testes marcados "(só na página)" dependem de ao vivo, de foco devolvido ou de idioma, que a amostra não tem.
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, test, type App } from "./app";
import { DADOS_DEPOIS_TRES, DADOS_TRES, fabricasDe } from "./tokenomics-dados";
import { comFabricas, escolheNoTopo } from "./tokenomics-topo";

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
  await page.route(/\/api\/tokenomics(\?.*)?$/, (r) => {
    pedidos.push(r.request().url());
    return r.fulfill({ json: pedidos.length > 1 && o.depois ? o.depois : (o.dados ?? DADOS_TRES) });
  });
  await page.route(/\/api\/factories(\?.*)?$/, (r) => r.fulfill({ json: fabricasDe(new URL(r.request().url()).searchParams.get("periodo") ?? "semana") }));
  if (AMOSTRA) await page.route(/\/tokenomics(\?.*)?$/, (r) => (r.request().resourceType() === "document" ? r.fulfill({ path: AMOSTRA, contentType: "text/html" }) : r.continue()));
  await page.goto(app.url(caminho));
  await expect(page.locator("#b1 h1")).toBeVisible();
  return pedidos;
}

const feitas = (page: Page) => page.locator('#b3 [data-num="feitas"] b');
const regua = (page: Page) => page.locator("#b4 ol.regua li");

// B-9 da folha 24h: o bloco das 24 horas (b2) entra entre a cena e o quadro. O índice "Ir para" saiu (B-7), e o teste dele também.
test("TE-1 (B-1, B-9): os blocos vêm na ordem: cena, as 24 horas, quadro, o que saiu, equipe, N vezes, autonomia, onde você entra, como contamos", async ({ page, start }) => {
  const app = await start();
  await abre(page, app);
  // o quadro (b2q) fica fora de .tk: o seletor junta as seções pela ordem do documento (b2 é a seção de 24 horas, dentro de .tk, depois de b1)
  const ids = await page.locator("section#b2q, .tk > section").evaluateAll((s) => s.map((e) => e.id));
  // T-20261225-centavo-primeiro-nivel: "Cada centavo tem dono" entra logo depois de "O que saiu" (id `centavo`)
  // T-20261222-camadas-primeiro: "O que entra e o que sai" (id `camadas`) entra entre "O que saiu" (b3) e o centavo
  expect(ids).toEqual(["b1", "b2", "b2q", "b3", "camadas", "centavo", "b5", "b6", "b4", "b7", "b8"]);
});

test("TE-2 (B-2, R-12): a régua tem cinco níveis, o da factory marcado, a contagem bate com o total do recorte e a regra fica ao lado", async ({ page, start }) => {
  const app = await start();
  await abre(page, app);
  // Tudo: 6 tarefas contam (T1, T2, T3, T4, T5 e T9). Níveis: T1, T4 e T9 sem parada (5); T2 e T5 com 1 e 2 paradas (4); T3 com 3 (3).
  await expect(regua(page)).toHaveCount(5);
  expect(await page.locator("#b4 ol.regua li .n").allTextContents()).toEqual(["5", "4", "3", "2", "1"]);
  await expect(regua(page).nth(0)).toContainText("3 tarefas");
  await expect(regua(page).nth(1)).toContainText("2 tarefas");
  await expect(regua(page).nth(2)).toContainText("1 tarefa");
  await expect(regua(page).nth(3)).toContainText("nenhuma");
  await expect(regua(page).nth(4)).toContainText("nenhuma");
  // a soma da régua é o número de "tarefas concluídas" do quadro (3 + 2 + 1 = 6), e a factory fica no nível 4 (5 de 6 = 83%, de 80% para cima)
  await expect(feitas(page)).toHaveText("6");
  await expect(page.locator("#b4 li[aria-current='true']")).toContainText("Você aprova");
  await expect(page.locator("#b4")).toContainText("A factory está no nível 4: Você aprova.");
  await expect(page.locator("#b4")).toContainText("Tarefa sem parada é nível 5.");
  await expect(page.locator("#b4")).toContainText("Feng, McDonald e Zhang");
});

test("TE-3 (B-3, R-13): onde você entra mostra cartões com o que pede e o que está em jogo, cada um com as tarefas de origem", async ({ page, start }) => {
  const app = await start();
  await abre(page, app);
  const cartoes = page.locator("#b7 .sugs .card.sug");
  expect(await cartoes.count()).toBeGreaterThanOrEqual(1);
  const primeiro = cartoes.first();
  await expect(primeiro).toContainText("Pede de você:");
  await expect(primeiro).toContainText("O que está em jogo:");
  // a origem abre com o número de tarefas, e cada uma dessas tarefas é um botão que abre a janela da tarefa
  await expect(primeiro.locator("summary")).toHaveText(/Ver \d+ tarefas? de origem/);
  await primeiro.locator("summary").click();
  await expect(primeiro.locator("[data-tarefa]").first()).toBeVisible();
});

test("TE-4 (B-4, R-14): o estimado é tracejado e tem a palavra 'estimativa'; as barras começam em zero", async ({ page, start }) => {
  const app = await start();
  await abre(page, app);
  const estimados = page.locator("#b5 .est");
  expect(await estimados.count()).toBeGreaterThanOrEqual(2);
  const estilos = await estimados.evaluateAll((els) => els.map((e) => getComputedStyle(e).borderTopStyle));
  for (const s of estilos) expect(["dashed", "dotted"]).toContain(s);
  await expect(page.locator("#b5")).toContainText("estimativa");
  // a primeira barra de cada trilho encosta na borda esquerda do trilho: a escala começa em zero
  const folgas = await page.locator("#b5 .tr").evaluateAll((trilhos) =>
    trilhos.map((t) => {
      const primeira = t.querySelector("i");
      return primeira ? Math.abs(primeira.getBoundingClientRect().left - t.getBoundingClientRect().left) : 0;
    }),
  );
  expect(folgas.length).toBeGreaterThanOrEqual(2);
  for (const f of folgas) expect(f).toBeLessThanOrEqual(1);
});

test("TE-5 (B-5, R-9): a equipe troca entre 3, 8 e 20 pessoas sem fechar a conta aberta, e o prazo muda com a conta", async ({ page, start }) => {
  const app = await start();
  await abre(page, app);
  const botoes = page.locator("#b5 [data-time]");
  await expect(botoes).toHaveText(["Equipe de 3", "Equipe de 8", "Equipe de 20"]);
  await expect(page.locator('#b5 [data-time][aria-pressed="true"]')).toHaveText("Equipe de 8");
  // Tudo, equipe de 8: horas de pessoa provável = 12 + 24 + 36 + 10 + 20 = 102 (T1 a T5, as com estimativa). Dias úteis = 102 ÷ (5 constroem × 5 h) = 4,08, que sai "4,1"
  await expect(page.locator("#b5")).toContainText("provável 4,1 dias úteis");
  await page.locator("#b5 details[data-d='conta'] summary").click();
  await botoes.nth(0).click();
  // equipe de 3: 2 constroem, 5 horas úteis no provável: 102 ÷ (2 × 5) = 10,2, que sai "10" (a partir de 10 não há casa decimal).
  // Faixa: 84 ÷ (2 × 6) = 7,0 a 120 ÷ (2 × 4) = 15
  await expect(page.locator('#b5 [data-time][aria-pressed="true"]')).toHaveText("Equipe de 3");
  await expect(page.locator("#b5")).toContainText("provável 10 dias úteis");
  await expect(page.locator("#b5")).toContainText("de 7,0 dias úteis a 15 dias úteis");
  // 5 de 6 tarefas têm custo: a linha diz "(parcial: 5 de 6)", e a tarefa sem estimativa não entra como zero
  await expect(page.locator("#b5")).toContainText("(parcial: 5 de 6)");
  // a tabela de salários é a da equipe escolhida: 1 linha de cabeçalho e 2 papéis
  await expect(page.locator("#b5 table.sal tr")).toHaveCount(3);
  await expect(page.locator("#b5 details[data-d='conta']")).toHaveAttribute("open", "");
});

test("TE-6 (B-6, R-10): com uma tarefa ou um recorte que a conta não permite, a página diz o porquê e não inventa número", async ({ page, start }) => {
  const app = await comFabricas(start);
  await abre(page, app);
  // T1 (concluída, sem parada): nível 5, e a equipe refeita para essa tarefa
  await page.locator("#f-t").fill("Loja Aurora: tela de pedidos · Padaria Aurora #1");
  await page.locator("#f-t").press("Tab");
  await expect(page.locator("#b4")).toContainText("Esta tarefa ficou no nível 5: Você observa.");
  await expect(page.locator("#b5")).toContainText("A mesma tarefa, feita");
  // T8 (ainda em andamento): a janela do que saiu diz que ela não terminou; a régua mostra o nível do registro
  await page.locator("#f-t").fill("Horta Vizinha: busca · Horta Vizinha #8");
  await page.locator("#f-t").press("Tab");
  await expect(page.locator("#b3")).toContainText("Esta tarefa ainda não terminou.");
  await expect(page.locator("#b4")).toContainText("Esta tarefa ficou no nível 4: Você aprova.");
  // recorte que a conta não permite: "Sem factory" saiu do seletor (folha 293, B-2); a manutenção (Oficina do Vale) fica fora da conta, sem equipe nem número
  await escolheNoTopo(page, "oficina");
  await expect(page.locator("#b3")).toContainText("Este recorte está fora da conta.");
  await expect(page.locator("#b5 [data-time]")).toHaveCount(0);
  await expect(page.locator("#b5")).not.toContainText("provável");
});

test("TE-7 (B-7, R-16): o livro entra com duas citações, autor, obra, ano e página, e a citação em inglês sai igual à do livro", async ({ page, start }) => {
  const app = await start();
  await abre(page, app);
  // duas citações na página inteira (a do bloco 3 e a do bloco 5)
  await expect(page.locator("blockquote")).toHaveCount(2);
  await expect(page.locator("#b5 blockquote")).toContainText("Newbies often make the mistake of selecting tokens whose price does not match the price of the given capability.");
  await expect(page.locator("#b5 blockquote footer")).toContainText("EJEKE, Patrick. Tokenomics. 2022, p. 82");
});

test("TE-7b (B-7, D-B): em espanhol e inglês a citação sai só em inglês, sem tradução (só na página)", async ({ page, start }) => {
  test.skip(!!AMOSTRA, "a amostra mostra a tradução nos três idiomas: este teste só vale na página");
  const app = await start();
  for (const idioma of ["es", "en"] as const) {
    await abre(page, app, "/tokenomics", { idioma });
    await expect(page.locator("#b5 blockquote")).toContainText("Newbies often make the mistake");
    await expect(page.locator("#b5 blockquote p.o"), idioma).toHaveCount(0);
  }
  await abre(page, app, "/tokenomics", { idioma: "pt" });
  await expect(page.locator("#b5 blockquote p.o")).toHaveCount(1);
});

test("TE-8 (B-8, R-9): o número, a tarefa e a fonte abrem a janela; Esc fecha; o foco volta ao gatilho (o foco volta só na página)", async ({ page, start }) => {
  const app = await start();
  await abre(page, app);
  // número: a janela "De onde vem o número" lista as tarefas da conta
  const numero = page.locator('#b3 [data-num="feitas"]');
  await numero.click();
  await expect(page.locator("dialog[open]")).toContainText("De onde vem o número");
  await page.keyboard.press("Escape");
  await expect(page.locator("dialog[open]")).toHaveCount(0);
  if (!AMOSTRA) await expect(numero).toBeFocused();
  // tarefa: a origem do primeiro cartão abre a janela da tarefa, com a tabela de medidas
  await page.locator("#b7 .sugs .card.sug").first().locator("summary").click();
  await page.locator("#b7 .sugs .card.sug [data-tarefa]").first().click();
  await expect(page.locator("dialog[open]")).toContainText("Relógio (medido)");
  await page.keyboard.press("Escape");
  await expect(page.locator("dialog[open]")).toHaveCount(0);
  // fonte: o [9] do dólar abre a fonte inventada
  const fonte = page.locator('#b5 [data-fonte="9"]');
  await fonte.click();
  await expect(page.locator("dialog[open]")).toContainText("Cotação de teste");
  await page.keyboard.press("Escape");
  await expect(page.locator("dialog[open]")).toHaveCount(0);
  if (!AMOSTRA) await expect(fonte).toBeFocused();
});

test("TE-9 (B-9, R-18): ao vivo, o número troca no lugar, o bloco aberto continua aberto e a pausa para tudo (só na página)", async ({ page, start }) => {
  test.skip(!!AMOSTRA, "a amostra não tem ao vivo: este teste só vale na página");
  const app = await start();
  const pedidos = await abre(page, app, "/tokenomics", { dados: DADOS_TRES, depois: DADOS_DEPOIS_TRES });
  await expect(regua(page).nth(0)).toContainText("3 tarefas");
  await page.locator("#b5 details[data-d='conta'] summary").click();
  await page.locator("#como summary").click();
  const antes = await page.locator("#b5").boundingBox();
  // T8 termina na resposta seguinte: a régua do nível 5 vai a 4 tarefas em até 15 s, sem a página pular
  await expect(regua(page).nth(0)).toContainText("4 tarefas", { timeout: 20_000 });
  await expect(feitas(page)).toHaveText("7");
  const depois = await page.locator("#b5").boundingBox();
  expect(Math.abs(depois!.y - antes!.y)).toBeLessThanOrEqual(1);
  await expect(page.locator("#b5 details[data-d='conta']")).toHaveAttribute("open", "");
  await expect(page.locator("#como")).toHaveAttribute("open", "");
  // pausa: "Pausado" aparece e nenhum pedido novo sai durante 16 s
  await page.getByRole("button", { name: /Pausar atualização/ }).click();
  await expect(page.getByText("Pausado").first()).toBeVisible();
  const n = pedidos.length;
  await page.waitForTimeout(16_000);
  expect(pedidos.length).toBe(n);
});

test("TE-10 (B-10, R-17): em 1272, 984 e 390, nos dois temas, nada rola de lado, o contraste passa e nenhuma linha passa de 66 letras", async ({ page, start }) => {
  const app = await start();
  for (const [largura, altura] of [[1272, 649], [984, 662], [390, 844]] as const) {
    for (const tema of ["claro", "escuro"] as const) {
      const rotulo = `${largura} ${tema}`;
      await abre(page, app, "/tokenomics", { largura, altura, tema });
      const rolagem = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(rolagem, rotulo).toBeLessThanOrEqual(0);
      const axe = await new AxeBuilder({ page }).withRules(["color-contrast"]).analyze();
      expect(axe.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => v.id), rotulo).toEqual([]);
      // 66 letras: cada LINHA de texto dos blocos 4 a 8 mede no máximo 66 vezes a largura do "0" da letra dela
      const longos = await page.evaluate(() => {
        const pesos: string[] = [];
        for (const el of Array.from(document.querySelectorAll("#b4 p, #b4 li, #b5 p, #b5 li, #b5 blockquote, #b7 p, #b7 li, #b8 p, #b8 li"))) {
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

test("TE-11 (B-11, R-17): em espanhol e inglês os quatro blocos saem traduzidos, sem título em português (só na página)", async ({ page, start }) => {
  test.skip(!!AMOSTRA, "a amostra só tem o português: este teste só vale na página");
  const app = await start();
  for (const idioma of ["es", "en"] as const) {
    await abre(page, app, "/tokenomics", { idioma });
    await expect(page.locator("#b4 h2, #b5 h2, #b7 h2, #b8 h2")).toHaveCount(4);
    for (const pt of ["Quanta autonomia", "E se fosse uma equipe?", "Onde você entra", "Como contamos"]) {
      // há dois blocos .tk dentro do mesmo <main>: confere-se o documento inteiro
      await expect(page.locator("body"), `${idioma}: ${pt}`).not.toContainText(pt);
    }
  }
});
