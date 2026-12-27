// F72 agile-epicos (parte 2): a aba Agile com a resposta inventada de `/api/agile` (formato B), no navegador de teste.
// A-1 a A-14 do spec F72; A-15 é a prova com o servidor de verdade (AG-15, só com AGILE_REAL=1, depois da parte 1).
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, test } from "./app";
import { type Agile, LINHA_RUIM, resposta, SEM_REGISTRO } from "./agile-epicos-cena";

test.use({ timezoneId: "America/Sao_Paulo" });
test.describe.configure({ timeout: 240_000 });
expect.configure({ timeout: 15_000 });

/** Agora da cena: 2026-12-24 12:00 em São Paulo. Com ele, "há 38 min" é 11:22 até 12:00. */
const AGORA = new Date("2026-12-24T12:00:00-03:00");
/** Medida do desenho: 1272 × 649, com o rodapé (F2). */
const ALTURA = 649;
const LARGURAS = [360, 375, 390, 414, 480, 600, 720, 721, 764, 800, 820, 899, 900, 984, 1024, 1099, 1100, 1140, 1180, 1220, 1248, 1272, 1280, 1366, 1440, 1600, 1920];
const IDIOMAS = ["pt", "es", "en"] as const;
const ABAS: Record<(typeof IDIOMAS)[number], string[]> = {
  pt: ["FactoryOps Dashboard", "Agile", "Factories", "Tarefas", "Execuções", "Traces", "FinOps", "Tokenomics"],
  es: ["FactoryOps Dashboard", "Agile", "Factories", "Tareas", "Ejecuciones", "Traces", "FinOps", "Tokenomics"],
  en: ["FactoryOps Dashboard", "Agile", "Factories", "Tasks", "Runs", "Traces", "FinOps", "Tokenomics"],
};
const FATORES_PT = ["Padaria", "Correio", "Horta", "Oficina", "Ateliê", "Biblioteca", "Sem factory"];

type Resposta = Agile | ((n: number) => Agile);

/** Serve `/api/agile` (sem parâmetro; outro valor na consulta é ignorado) e fixa o relógio. Devolve os pedidos recebidos. */
async function serve(page: Page, resp: Resposta): Promise<string[]> {
  const pedidos: string[] = [];
  await page.route(/\/api\/agile(\?.*)?$/, (rota) => {
    pedidos.push(rota.request().url());
    return rota.fulfill({ json: typeof resp === "function" ? resp(pedidos.length) : resp });
  });
  return pedidos;
}
/** A aba abre em Semana, e as histórias da cena (de 1 a 24 de dezembro) saem dela: a cena pede 6 meses (`periodo`). */
const comPeriodo = (caminho: string) => `${caminho}${caminho.includes("?") ? "&" : "?"}periodo=6meses`;
async function abre(page: Page, app: { url: (p: string) => string }, caminho: string, resp: Resposta = resposta(), largura = 1272, altura = ALTURA) {
  await page.clock.setFixedTime(AGORA);
  const pedidos = await serve(page, resp);
  await page.setViewportSize({ width: largura, height: altura });
  await page.goto(app.url(comPeriodo(caminho)));
  await expect(page.locator("section.agile-resumo")).toBeVisible();
  return pedidos;
}
const fatores = (page: Page) => page.locator("section.agile-factory");
const cabFactory = (page: Page, nome: string) => page.locator(".agile-factory-cab").filter({ has: page.locator(`b:text-is("${nome}")`) });
const historia = (page: Page, chave: string) => page.locator(".agile-historia").filter({ has: page.locator(`.agile-chave:text-is("${chave}")`) });
const abrirTudo = (page: Page) => page.locator(".agile-todos").click();
/** Altura da página: `scrollHeight` do documento, que é a altura do conteúdo quando nada rola. */
const alturaPagina = (page: Page) => page.evaluate(() => document.documentElement.scrollHeight);

test("AG-1 (A-1, R-1): a barra tem as abas na ordem, Agile depois de Factories, sem rolar para o lado em 27 larguras", async ({ page, start }) => {
  const app = await start();
  await abre(page, app, "/agile");
  // as abas na ordem, com Agile depois de Factories
  await expect(page.locator("header.top nav a")).toHaveText(ABAS.pt);
  await expect(page.locator("header.top nav a[aria-current='page']")).toHaveText("Agile");
  for (const largura of LARGURAS) {
    await page.setViewportSize({ width: largura, height: ALTURA });
    const vao = largura <= 720 ? 4 : 0; // A-1: 4 px até o vizinho só até 720; acima, basta não se sobrepor
    const m = await page.evaluate((vao) => {
      const itens = [...document.querySelectorAll<HTMLElement>("header.top nav a, header.top nav .mais")];
      const r = itens.map((e) => e.getBoundingClientRect());
      const sobra = r.some((b) => b.left < 0 || b.right > innerWidth);
      // dois itens não se tocam: entre eles há pelo menos 4 px, na horizontal ou na vertical (A-1)
      const separados = r.every((a, i) => r.slice(i + 1).every((b) => {
        const gx = Math.max(b.left - a.right, a.left - b.right), gy = Math.max(b.top - a.bottom, a.top - b.bottom);
        return gx >= vao || gy >= vao;
      }));
      return { n: itens.length, sobra, separados, linhas: new Set(r.map((b) => Math.round(b.top))).size, rola: document.documentElement.scrollWidth - innerWidth, alvo: Math.min(...r.map((b) => Math.min(b.width, b.height))) };
    }, vao);
    expect(m.n, `${largura}`).toBe(ABAS.pt.length + 1); // as abas e o botão de três pontos
    expect(m.sobra, `${largura}: a barra sai da tela`).toBe(false);
    expect(m.separados, `${largura}: dois itens se tocam`).toBe(true);
    expect(m.rola, `${largura}: rola para o lado`).toBeLessThanOrEqual(0);
    if (largura <= 720) {
      expect(m.linhas, `${largura}: mais de duas linhas`).toBeLessThanOrEqual(2);
      expect(m.alvo, `${largura}: alvo menor que 44 px`).toBeGreaterThanOrEqual(44);
    }
  }
});

test("AG-1b (A-1, R-23): nos três idiomas, a barra com Agile cabe em 360 e em 1272, e o link leva ao /agile", async ({ page, start }) => {
  const app = await start();
  for (const i of IDIOMAS) {
    await page.context().clearCookies();
    await page.context().addCookies([{ name: "obs-idioma-escolhido", value: i, url: app.url("/") }]);
    await serve(page, resposta());
    for (const largura of [360, 1272]) {
      await page.setViewportSize({ width: largura, height: ALTURA });
      await page.goto(app.url("/"));
      await expect(page.locator("header.top nav a"), `${i} ${largura}`).toHaveText(ABAS[i]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${i} ${largura}`).toBeLessThanOrEqual(0);
    }
  }
  await page.context().clearCookies();
  await page.goto(app.url("/"));
  await page.locator("header.top nav a", { hasText: "Agile" }).click();
  await expect(page).toHaveURL(/\/agile(\?|$)/);
});

test("AG-2 (A-2, R-2): aberta, a aba cabe em 1272 × 649 com o rodapé, nos três idiomas e nos dois temas", async ({ page, start }) => {
  const app = await start();
  for (const tema of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: tema });
    for (const i of IDIOMAS) {
      await page.context().clearCookies();
      await page.context().addCookies([{ name: "obs-idioma-escolhido", value: i, url: app.url("/") }]);
      await abre(page, app, "/agile");
      const r = `${i} ${tema}`;
      await expect(fatores(page), r).toHaveCount(7); // seis factories e "Sem factory"
      await expect(page.locator(".agile-factory[data-aberta]"), r).toHaveCount(0); // D2: vêm fechadas
      expect(await alturaPagina(page), r).toBe(ALTURA); // A-2: exatamente a altura da janela
      await page.evaluate(() => window.scrollTo(0, 9999));
      expect(await page.evaluate(() => window.scrollY), r).toBe(0);
      const rodape = await page.locator("footer.rodape").boundingBox();
      expect(rodape!.y + rodape!.height, r).toBeLessThanOrEqual(ALTURA);
    }
  }
});

test("AG-3 (A-3, R-3): com tudo aberto só a página rola, o cabeçalho da factory fica preso, e Fechar todos devolve a altura de A-2", async ({ page, start }) => {
  const app = await start();
  await abre(page, app, "/agile");
  await abrirTudo(page);
  await expect(page.locator(".agile-factory[data-aberta]")).toHaveCount(7);
  expect(await alturaPagina(page)).toBeGreaterThan(ALTURA);
  // nenhuma parte da lista tem rolagem própria (R-3); o menu do ao vivo é um popover, que o navegador já cria com rolagem
  // a gaveta da história (`ver=`, historia-na-gaveta) é um `dialog` com rolagem própria, como o popover: não é a lista
  expect(await page.evaluate(() => [...document.querySelectorAll<HTMLElement>(".agile *:not([popover]):not(dialog)")].filter((e) => /auto|scroll/.test(getComputedStyle(e).overflowY)).length)).toBe(0);
  // rola 300 px: o cabeçalho da Padaria fica colado no alto (top 0) e a seção sai por cima
  await page.evaluate(() => window.scrollTo(0, 300));
  const preso = await cabFactory(page, "Padaria").evaluate((e) => ({ topo: e.getBoundingClientRect().top, secao: e.parentElement!.getBoundingClientRect().top }));
  expect(preso.topo).toBe(0);
  expect(preso.secao).toBeLessThan(0);
  await page.getByRole("button", { name: "Fechar todos" }).click();
  expect(await alturaPagina(page)).toBe(ALTURA);
});

test("AG-4 (A-4, R-5, R-6, R-16, R-18): cada tarefa aparece uma vez, as somas batem e a ordem é a de D8", async ({ page, start }) => {
  const app = await start();
  await abre(page, app, "/agile");
  await abrirTudo(page);
  // a ordem das factories: mais histórias primeiro (Padaria 6; Correio, Horta e Oficina 2; Ateliê e Biblioteca 1), e "Sem factory" no fim
  await expect(page.locator(".agile-factory-nome > b")).toHaveText(FATORES_PT);
  // 15 histórias que contam, cada chave uma vez (as 2 canceladas ficam fechadas no épico)
  const chaves = await page.locator(".agile-historia .agile-chave").allTextContents();
  expect(chaves).toHaveLength(15);
  expect(new Set(chaves).size).toBe(15);
  // resumo: 3 de 15 histórias prontas (20%), e 16 de 59 pontos prontos (27%) no modo Pontos
  await expect(page.locator(".agile-porcento")).toHaveText("20%");
  await expect(page.locator(".agile-conta")).toHaveText("3 de 15 histórias prontas");
  await page.getByRole("button", { name: "Pontos", exact: true }).click();
  await expect(page.locator(".agile-porcento")).toHaveText("27%");
  await expect(page.locator(".agile-conta")).toHaveText("16 de 59 pontos prontos");
  await expect(page.locator(".agile-medida button[aria-pressed='true']")).toHaveText("Pontos");
  // cada factory: histórias prontas de total (coluna Histórias) e pontos prontos de total (coluna Pontos)
  const linhas = [["Padaria", "1 de 6", "3 de 19"], ["Correio", "1 de 2", "8 de 11"], ["Horta", "1 de 2", "5 de 13"], ["Oficina", "0 de 2", "0 de 2"], ["Ateliê", "0 de 1", "0 de 13"], ["Biblioteca", "0 de 1", "0 de 1"], ["Sem factory", "0 de 1", "–"]] as const;
  for (const [nome, his, pts] of linhas) {
    const cab = cabFactory(page, nome);
    await expect(cab.locator(".agile-his"), nome).toContainText(his);
    await expect(cab.locator(".agile-num").first(), nome).toContainText(pts);
  }
  // o resumo é a soma das factories: 1+1+1+0+0+0+0 = 3 prontas; 3+8+5+0+0+0 = 16 pontos prontos
  // o épico EP-1 soma as suas três histórias: 1 de 3 histórias, 3 de 13 pontos
  const ep1 = page.locator(".agile-epico").filter({ has: page.locator(".agile-chave:text-is('EP-1')") });
  await expect(ep1.locator(".agile-epico-linha .agile-his")).toContainText("1 de 3");
  await expect(ep1.locator(".agile-epico-linha .agile-num").first()).toContainText("3 de 13");
  // R-6: a barra da factory tem um pedaço por situação que conta (Padaria: concluída, andamento, esperando, com erro, planejada = 5)
  await expect(cabFactory(page, "Padaria").locator(".agile-barra > span")).toHaveCount(5);
  // as datas: a Padaria começou em 18/12 (PAD-13), não acabou: "18/12 → hoje"; Correio, 15/12 (COR-51); Sem factory, nada começou
  await expect(cabFactory(page, "Padaria").locator(".agile-datas")).toHaveText("18/12 → hoje");
  await expect(cabFactory(page, "Correio").locator(".agile-datas")).toHaveText("15/12 → hoje");
  await expect(cabFactory(page, "Sem factory").locator(".agile-datas")).toHaveText("não começou");
  // Padaria: Pão quente, Estoque sem pressa e, no fim, Ainda sem épico
  await expect(cabFactory(page, "Padaria").locator("xpath=..").locator(".agile-epico-nome b")).toHaveText(["Pão quente na hora certa", "Estoque sem pressa", "Ainda sem épico"]);
});

test("AG-5 (A-5, R-7, R-8): cada situação tem a palavra da coluna do quadro, e a linha traz chave, bot, comentários e tempo", async ({ page, start }) => {
  const app = await start();
  await abre(page, app, "/agile");
  await abrirTudo(page);
  const casos: [string, string][] = [
    ["PAD-12", "Em andamento"], // andamento
    ["PAD-14", "Planejada"], // planejada
    ["PAD-13", "Concluída"], // concluída
    ["PAD-15", "Esperando"], // esperando
    ["PAD-16", "Esperando você"], // esperaVoce
    ["PAD-17", "Com erro"], // erro
  ];
  for (const [chave, palavra] of casos) {
    await expect(historia(page, chave).locator(".agile-situacao"), chave).toHaveText(palavra);
  }
  // PAD-12: bot Mestre Padeiro (MP), 4 comentários, há 38 min (movida às 11:22, agora são 12:00: 38 min, F3)
  const p12 = historia(page, "PAD-12");
  await expect(p12.locator(".agile-bot")).toHaveText("MP");
  await expect(p12.locator(".agile-bot")).toHaveAttribute("title", "Mestre Padeiro");
  await expect(p12.locator(".agile-fala")).toContainText("4");
  await expect(p12.locator(".agile-quando")).toHaveText("há 38 min");
  // a linha inteira é o link para a tarefa (R-9)
  await expect(p12.locator("a.agile-titulo")).toHaveAttribute("href", "/tarefas/12");
});

test("AG-6 (A-6, R-9, R-19, D3): o endereço guarda a árvore e a escolha; voltar e recarregar devolvem a mesma tela", async ({ page, start }) => {
  const app = await start();
  await abre(page, app, "/agile");
  await cabFactory(page, "Padaria").click();
  await cabFactory(page, "Horta").click();
  await page.locator(".agile-epico-linha").filter({ hasText: "Pão quente na hora certa" }).click();
  await page.getByRole("button", { name: "Pontos", exact: true }).click();
  const estado = () => new URL(page.url()).searchParams;
  await expect.poll(() => estado().get("medida")).toBe("pontos");
  // aberto= tem as duas factories e o épico, separados por vírgula (D3)
  expect(estado().get("aberto")!.split(",").sort()).toEqual(["EP-1", "horta", "padaria"].sort());
  // a história abre na gaveta (HG-1 de historia-na-gaveta.spec.ts): o endereço guarda `ver=12`, a página da tarefa não abre
  await historia(page, "PAD-12").locator("a.agile-titulo").click();
  await expect(page).toHaveURL(/ver=12/);
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.goBack();
  await expect(page.locator(".agile-medida button[aria-pressed='true']")).toHaveText("Pontos");
  await expect(page.locator(".agile-factory[data-aberta]")).toHaveCount(2);
  await expect(page.locator(".agile-epico:has(.agile-historia)")).toHaveCount(1); // só o EP-1 está aberto
  // recarregar e abrir o mesmo endereço em outra janela dá a mesma tela
  const url = page.url();
  await page.reload();
  await expect(page.locator(".agile-medida button[aria-pressed='true']")).toHaveText("Pontos");
  const outra = await page.context().newPage();
  await outra.route(/\/api\/agile(\?.*)?$/, (rota) => rota.fulfill({ json: resposta() }));
  await outra.setViewportSize({ width: 1272, height: ALTURA });
  await outra.goto(url);
  await expect(outra.locator(".agile-factory[data-aberta]")).toHaveCount(2);
  await outra.close();
  // vindo de Factories com uma escolhida, só ela aparece e já vem aberta (R-19)
  await abre(page, app, "/agile?factory=padaria");
  await expect(fatores(page)).toHaveCount(1);
  await expect(fatores(page).locator(".agile-factory-nome b")).toHaveText("Padaria");
  await expect(page.locator(".agile-factory[data-aberta]")).toHaveCount(1);
});

test("AG-7 (A-7, R-10, R-11, R-22): sem épico vai para o fim da factory; cancelada fica recolhida; registro estragado ou sem registro é dito", async ({ page, start }) => {
  const app = await start();
  await abre(page, app, "/agile");
  await abrirTudo(page);
  // PAD-17 está em "Ainda sem épico" dentro da Padaria, e entra na soma das 6 histórias (A-7)
  const semEpico = cabFactory(page, "Padaria").locator("xpath=..").locator(".agile-epico[data-sem]");
  await expect(semEpico.locator(".agile-historia .agile-chave")).toHaveText("PAD-17");
  // EP-1 tem 2 canceladas: fechadas, sem o título (não contam)
  const ep1 = page.locator(".agile-epico").filter({ has: page.locator(".agile-chave:text-is('EP-1')") });
  await expect(ep1.locator(".agile-canceladas button")).toHaveText("2 canceladas");
  await expect(page.getByText("Desligar o forno velho")).toHaveCount(0);
  await ep1.locator(".agile-canceladas button").click();
  await expect(page.getByText("Desligar o forno velho")).toBeVisible();
  // registro com uma linha estragada: as outras linhas aparecem e a página diz quantas não foram lidas
  await abre(page, app, "/agile", LINHA_RUIM);
  await abrirTudo(page);
  await expect(page.locator(".agile-avisos")).toContainText("2 linhas do registro de épicos não puderam ser lidas.");
  await expect(historia(page, "PAD-12")).toBeVisible();
  // sem o registro: todas as tarefas em "Ainda sem épico", com o aviso (uma por factory: 7)
  await abre(page, app, "/agile", SEM_REGISTRO);
  await abrirTudo(page);
  await expect(page.locator(".agile-avisos")).toContainText("O registro dos épicos não foi encontrado: todas as tarefas aparecem sem épico.");
  await expect(page.locator(".agile-epico:not([data-sem])")).toHaveCount(0);
  await expect(page.locator(".agile-epico[data-sem]")).toHaveCount(7);
});

test("AG-8 (A-8, R-12 a R-14): o número de pontos diz se é medido ou estimado, e sem estimativa é um traço", async ({ page, start }) => {
  const app = await start();
  await abre(page, app, "/agile");
  await abrirTudo(page);
  // concluída com trabalho medido: 3 medido
  const p13 = historia(page, "PAD-13").locator(".agile-pontos");
  await expect(p13).toHaveText(/^3/); // o número, com o texto oculto "pontos, medido" depois
  await expect(p13).toHaveAttribute("data-origem", "medido");
  // aberta, estimada em 5 e com 8 medidos: 8, "medido até agora" (no mouse e no leitor de tela)
  const p12 = historia(page, "PAD-12").locator(".agile-pontos");
  await expect(p12).toHaveText(/^8/);
  await expect(p12).toHaveAttribute("title", /medido até agora/);
  await expect(p12.locator(".sr-only")).toContainText("medido");
  // aberta, estimada em 8 e com 3 medidos: 8, "estimado" (tracejado)
  const h22 = historia(page, "HOR-22").locator(".agile-pontos");
  await expect(h22).toHaveText(/^8/);
  await expect(h22).toHaveAttribute("data-origem", "estimado");
  await expect(h22.locator(".sr-only")).toContainText("estimado");
  // sem nada: "–", a factory diz "1 sem pontos" e o épico EP-4 também
  await expect(historia(page, "OFI-32").locator(".agile-pontos")).toHaveText("–");
  await expect(cabFactory(page, "Oficina").locator(".agile-num").first()).toContainText("1 sem pontos");
  const ep4 = page.locator(".agile-epico").filter({ has: page.locator(".agile-chave:text-is('EP-4')") });
  await expect(ep4.locator(".agile-epico-linha .agile-num").first()).toContainText("1 sem pontos");
});

test("AG-9 (A-10, R-17): a busca acha por palavra do nome, por chave e por nome de épico; sem resultado diz o que procurou; Esc devolve a árvore", async ({ page, start }) => {
  const app = await start();
  await abre(page, app, "/agile");
  const busca = page.getByRole("searchbox", { name: "Buscar épico ou história" });
  const fechadas = await page.locator(".agile-factory[data-aberta]").count(); // 0
  // sem acento: "cartao" acha "Conferir o cartão da caixa", com o trecho marcado
  await busca.fill("cartao");
  await expect(historia(page, "COR-52")).toBeVisible();
  await expect(historia(page, "COR-52").locator("mark")).toHaveText("cartão");
  // pela chave, em minúscula: "pad-12" acha a história; "ep-1" acha o épico com as suas histórias
  await busca.fill("pad-12");
  await expect(historia(page, "PAD-12")).toBeVisible();
  await busca.fill("ep-1");
  await expect(page.locator(".agile-epico:not([data-sem])")).toHaveCount(1);
  await expect(page.locator(".agile-epico-nome b").filter({ hasText: "Pão quente na hora certa" })).toBeVisible();
  await expect(historia(page, "PAD-14")).toBeVisible(); // as histórias do épico, todas
  // sem resultado: a página diz o que foi procurado, com o exemplo de chave
  await busca.fill("zzzz");
  await expect(page.locator(".agile-vazio")).toContainText("zzzz");
  // Esc limpa e devolve a árvore de antes (sem nada aberto)
  await busca.press("Escape");
  await expect(busca).toHaveValue("");
  await expect(page.locator(".agile-factory[data-aberta]")).toHaveCount(fechadas);
});

test("AG-10 (A-11, R-20): uma tarefa que muda de situação aparece em até 60 s, sem fechar o aberto nem mexer na rolagem", async ({ page, start }) => {
  test.setTimeout(180_000);
  const app = await start();
  // a partir da segunda resposta, PAD-14 passa a andamento (o pedido da aba vem a cada 30 s)
  const antes = resposta();
  const depois = resposta({
    historias: antes.historias.map((x) => (x.chave === "PAD-14" ? { ...x, coluna: "andamento" as const, comecouEm: "2026-12-24T11:50:00-03:00" } : x)),
  });
  await abre(page, app, "/agile", (n) => (n === 1 ? antes : depois));
  await abrirTudo(page);
  await page.evaluate(() => window.scrollTo(0, 300));
  // o relógio da página está parado em AGORA, e a batida confere a hora antes de pedir de novo: 31 s depois
  await page.clock.setFixedTime(new Date(AGORA.getTime() + 31_000));
  await expect(historia(page, "PAD-14").locator(".agile-situacao")).toHaveText("Em andamento", { timeout: 60_000 });
  expect(await page.evaluate(() => window.scrollY)).toBe(300);
  await expect(page.locator(".agile-factory[data-aberta]")).toHaveCount(7);
});

test("AG-11 (A-13, R-23): as setas andam pela árvore, a direita abre e a esquerda fecha; em 390 nada rola e todo alvo tem 44 px; contraste por axe", async ({ page, start }) => {
  const app = await start();
  await abre(page, app, "/agile");
  await cabFactory(page, "Padaria").locator(".agile-abre").focus();
  await page.keyboard.press("ArrowRight");
  await expect(cabFactory(page, "Padaria").locator(".agile-abre")).toHaveAttribute("aria-expanded", "true");
  await expect(cabFactory(page, "Padaria").locator(".agile-abre")).toHaveAttribute("aria-label", /^Padaria/);
  await page.keyboard.press("ArrowDown"); // o botão do épico Pão quente
  await expect(page.locator(".agile-epico-linha .agile-abre").first()).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown"); // a primeira história à vista: PAD-12
  await expect(historia(page, "PAD-12").locator("a.agile-titulo")).toBeFocused();
  await page.keyboard.press("ArrowLeft"); // na história, a esquerda volta ao épico
  await expect(page.locator(".agile-epico-linha .agile-abre").first()).toBeFocused();
  await page.keyboard.press("ArrowLeft"); // e a esquerda no épico fecha o épico
  await expect(page.locator(".agile-epico-linha .agile-abre").first()).toHaveAttribute("aria-expanded", "false");
  // 390 px: nada rola para o lado e todo alvo tem 44 px (com tudo fechado, "Abrir todos")
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(app.url(comPeriodo("/agile")));
  await abrirTudo(page);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  const alvos = await page.evaluate(() => {
    const pega = (sel: string) => [...document.querySelectorAll<HTMLElement>(sel)].map((e) => {
      const r = e.getBoundingClientRect(), antes = parseFloat(getComputedStyle(e, "::before").width) || 0;
      return { sel, alto: Math.max(r.height, antes), largo: Math.max(r.width, antes) };
    });
    return [...pega(".agile-todos"), ...pega(".agile-medida button"), ...pega(".agile-abre"), ...pega(".agile-busca input")];
  });
  for (const a of alvos) {
    expect(a.alto, a.sel).toBeGreaterThanOrEqual(44);
  }
  // contraste: o axe acha nada abaixo de 4,5 para 1 nos textos da aba
  const axe = await new AxeBuilder({ page }).include(".agile").withRules(["color-contrast"]).analyze();
  expect(axe.violations).toEqual([]);
});

test("AG-12 (A-14, R-23): em espanhol e em inglês, os textos novos saem no idioma e os nomes ficam como foram escritos", async ({ page, start }) => {
  const app = await start();
  for (const [i, busca, abrir, semEpico] of [["en", "Search epics or stories", "Expand all", "No epic yet"], ["es", "Buscar épica o historia", "Abrir todo", "Aún sin épica"]] as const) {
    await page.context().clearCookies();
    await page.context().addCookies([{ name: "obs-idioma-escolhido", value: i, url: app.url("/") }]);
    await abre(page, app, "/agile");
    await expect(page.getByRole("searchbox", { name: busca })).toBeVisible();
    await expect(page.getByRole("button", { name: abrir, exact: true })).toBeVisible();
    await abrirTudo(page);
    await expect(page.locator(".agile-epico-nome b").filter({ hasText: semEpico })).toHaveCount(2); // cena normal: só a Padaria (PAD-17) e a Sem factory (SEM-70) têm história sem épico
    await expect(page.locator(".agile-epico-nome b").filter({ hasText: "Pão quente na hora certa" })).toBeVisible(); // nome de épico como foi escrito
  }
});

test("AG-15 (A-15, prova final com o servidor de verdade): a aba lê o `/api/agile` do registro e mostra as factories (só com AGILE_REAL=1)", async ({ page, start }) => {
  test.skip(!process.env.AGILE_REAL, "prova final: depende da parte 1 (agile-registro) e de AGILE_REAL=1");
  const app = await start();
  const corpo = await app.json("/api/agile");
  expect(Object.keys(corpo).sort()).toEqual(["autoria", "avisos", "epicos", "factories", "faixas", "historias", "ordem"]);
  await page.setViewportSize({ width: 1272, height: ALTURA });
  await page.goto(app.url("/agile"));
  await expect(page.locator("section.agile-resumo")).toBeVisible();
  await expect(page.locator("section.agile-factory")).toHaveCount(corpo.factories.length);
});
