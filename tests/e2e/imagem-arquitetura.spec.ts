// F37 folha imagem-arquitetura: "Baixar imagem" na barra da arquitetura, em Execuções e em Tarefas. O PNG traz a arquitetura inteira,
// no tema e nas cores da tela, com os metadados no topo e dentro do arquivo.
import AxeBuilder from "@axe-core/playwright";
import type { Locator, Page } from "@playwright/test";
import { node, recolher, test } from "./app";
import { abreExecucao, abreFolha, abreTarefa, arvore, baixa, caixas, caminho, cores, dados, espia, ESTADOS, expect, grupo, lePng, linhas, longe, tamanho, verTodos } from "./imagem";

// cada teste sobe o seu servidor: juntos, o arquivo leva um terço do tempo
test.describe.configure({ mode: "parallel" });

const botaoDe = (page: Page | Locator) => page.getByTestId("baixar-imagem");
const grafo = (page: Page) => page.getByTestId("graph");
/** Quantos arquivos a página baixou até agora. */
const conta = (page: Page) => {
  const c = { n: 0 };
  page.on("download", () => c.n++);
  return c;
};
const canto = (page: Page, seletor: string) => page.locator(seletor).first().evaluate((e) => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, fim: r.right }; });

for (const [w, h, tema] of [[1248, 790, "dark"], [984, 662, "light"]] as const)
  test(`IA-1: a ${w} px o botão é o último da barra, na mesma linha e altura dos vizinhos, e o único preenchido`, async ({ browser, start }) => {
    const app = await start();
    const page = await (await browser.newContext({ viewport: { width: w, height: h }, colorScheme: tema })).newPage();
    await arvore(page, 8);
    await abreExecucao(page, app, "tree-main");
    await expect(botaoDe(page)).toHaveText("Baixar imagem");
    await expect(botaoDe(page)).toHaveAttribute("title", "Baixa toda a arquitetura em PNG, com o tema desta tela");
    const [barra, botao, vizinho] = [await canto(page, ".graph-bar"), await canto(page, '[data-testid="baixar-imagem"]'), await canto(page, '[data-testid="workers-toggle"]')];
    expect(Math.abs(botao.y - vizinho.y), "mesma linha").toBeLessThanOrEqual(1);
    expect(Math.abs(botao.h - vizinho.h), "mesma altura").toBeLessThanOrEqual(1);
    expect(Math.abs(botao.w - 152), "largura fixa").toBeLessThanOrEqual(1);
    expect(Math.abs(barra.fim - botao.fim - 8), "8 px da borda").toBeLessThanOrEqual(2);
    expect(barra.h, "nenhuma linha nova na barra").toBeLessThanOrEqual(botao.h + 16);
    const cor = (l: Locator) => l.evaluate((e) => { const s = getComputedStyle(e); return { fundo: s.backgroundColor, borda: s.borderTopColor, peso: s.fontWeight }; });
    const [meu, outro] = [await cor(botaoDe(page)), await cor(page.getByTestId("workers-toggle"))];
    expect(meu.fundo, "preenchido").not.toBe(outro.fundo);
    expect(meu.borda, "borda no azul do tema").toBe(tema === "dark" ? "rgb(57, 135, 229)" : "rgb(31, 111, 209)");
    expect(meu.peso).toBe("600");
    expect(await botaoDe(page).locator("svg").getAttribute("aria-hidden"), "ícone é enfeite").toBe("true");
    const { violations } = await new AxeBuilder({ page }).include(".graph-bar").analyze();
    expect(violations.flatMap((v) => v.nodes.map((x) => `${v.id} ${x.html.slice(0, 120)}`))).toEqual([]);
  });

test("IA-2: a imagem traz todas as caixas e ligações, também as que estão fora da janela, iguais às da tela", async ({ page, start }, info) => {
  await page.setViewportSize({ width: 984, height: 662 });
  await espia(page);
  await arvore(page, 14);
  const app = await start();
  await abreExecucao(page, app, "tree-main");
  await expect(grafo(page).locator(".react-flow__node")).toHaveCount(15);
  // aproxima até parte da arquitetura sair da janela, e deixa o mouse em cima de uma caixa
  for (let i = 0; i < 4; i++) await grafo(page).getByRole("button", { name: "Aproximar" }).or(grafo(page).getByRole("button", { name: "+", exact: true })).first().click();
  const area = (await page.locator(".grafo-area").boundingBox())!;
  const fora = await grafo(page).locator(".react-flow__node").evaluateAll((n, a) => n.filter((e) => { const r = e.getBoundingClientRect(); return r.bottom > a.y + a.height || r.right > a.x + a.width || r.left < a.x || r.top < a.y; }).length, area);
  expect(fora, "há caixas fora da janela").toBeGreaterThan(0);
  const vista = () => grafo(page).locator(".react-flow__viewport").evaluate((e) => (e as HTMLElement).style.transform);
  const [antes, naTela, ligacoes] = [await vista(), await caixas(grafo(page)), await linhas(grafo(page))];
  await grafo(page).locator(".react-flow__node").filter({ visible: true }).first().hover();
  const imagem = await baixa(page, botaoDe(page), async () => { await botaoDe(page).focus(); await page.keyboard.press("Enter"); });
  expect(await vista(), "a tela fica onde estava").toBe(antes);
  await expect(page.locator(".foto"), "a folha não sobra na página").toHaveCount(0);

  const folha = await abreFolha(page, imagem, info);
  expect(await caixas(folha.locator("svg").first()), "mesmas caixas, textos, medidas e cores").toEqual(naTela);
  expect(await linhas(folha.locator("svg").first()), "mesmas ligações").toEqual(ligacoes);
  expect(ligacoes).toHaveLength(28);
  await expect(folha.locator("[data-destacado], [data-destacada], [data-gira]"), "sem o destaque do mouse nem o giro").toHaveCount(0);
  await expect(folha.locator(".graph-bar, .react-flow__attribution, nav, header, h1"), "nada da página em volta").toHaveCount(0);
  const [l, a] = tamanho(imagem.svg);
  const dentro = await folha.locator(".react-flow__node").evaluateAll((n) => n.map((e) => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; }));
  const topo = await folha.locator(".foto-topo").evaluate((e) => e.getBoundingClientRect().bottom);
  const pe = await folha.locator(".foto-pe").evaluate((e) => e.getBoundingClientRect().top);
  for (const [x0, y0, x1, y1] of dentro) {
    expect(x0, "margem esquerda").toBeGreaterThanOrEqual(48);
    expect(x1, "margem direita").toBeLessThanOrEqual(l - 48);
    expect(y0, "abaixo do topo").toBeGreaterThan(topo);
    expect(y1, "acima do pé").toBeLessThan(pe);
  }
  expect(pe, "o pé cabe").toBeLessThan(a - 48);
  await expect(folha.locator(".foto-legenda")).toHaveText(/^\s*delegou\s*retorno\s*$/);
});

for (const [sistema, escolha] of [["light", "dark"], ["dark", "light"]] as const)
  test(`IA-3: tema ${escolha} escolhido num computador em ${sistema}: a imagem sai no tema da tela, com as cores de cada situação, em três pontos por px`, async ({ browser, start }, info) => {
    const app = await start();
    const contexto = await browser.newContext({ viewport: { width: 1248, height: 790 }, colorScheme: sistema });
    await contexto.addCookies([{ name: "obs-tema", value: escolha, url: app.url("/") }]);
    const page = await contexto.newPage();
    await espia(page);
    await arvore(page, 8);
    await abreExecucao(page, app, "tree-main");
    const fundo = await grafo(page).evaluate((e) => { for (let p: Element | null = e.querySelector(".react-flow__viewport"); p; p = p.parentElement) { const c = getComputedStyle(p).backgroundColor; if (c !== "rgba(0, 0, 0, 0)") return c; } return ""; });
    const imagem = await baixa(page, botaoDe(page));
    const png = lePng(imagem.png);
    const [l, a] = tamanho(imagem.svg);
    expect([png.largura, png.altura], "três pontos por px").toEqual([l * 3, a * 3]);
    const folha = await abreFolha(page, imagem, info);
    const pontas: [number, number][] = [[2, 2], [png.largura - 3, 2], [2, png.altura - 3], [png.largura - 3, png.altura - 3]];
    for (const c of await cores(folha, imagem.png, pontas)) expect(longe(c, fundo), `canto ${c}, fundo da tela ${fundo}`).toBeLessThanOrEqual(3);
    // um trecho de 12 px da borda de baixo de cada caixa, no arquivo: a cor da situação dela na tela (a borda pode ser pontilhada)
    const bordas = await grafo(page).evaluate((g) => {
      const cor = (nome: string) => { const e = g.appendChild(document.createElement("i")); e.style.color = `var(--${nome})`; const c = getComputedStyle(e).color; e.remove(); return c; };
      return Object.fromEntries([["concluido", "ok"], ["falhou", "erro"], ["sem-resultado", "semres"], ["esperando", "espera"], ["ocioso", "ocioso"], ["criado", "criado"], ["sem-sinal", "semsin"]].map(([classe, nome]) => [classe, cor(nome!)]));
    });
    const nos = await folha.locator(".react-flow__node").evaluateAll((n) => n.map((e) => { const r = e.getBoundingClientRect(); return { x: r.left + r.width / 4, y: r.bottom - parseFloat(getComputedStyle(e).borderBottomWidth) / 2, classe: e.className.match(/caixa-([\w-]+)/)![1]! }; }));
    expect(new Set(nos.map((n) => n.classe)).size, "as oito situações estão na imagem").toBe(8);
    for (const no of nos) {
      const trecho = await cores(folha, imagem.png, Array.from({ length: 36 }, (_, i) => [no.x * 3 + i, no.y * 3]));
      // quem está em andamento tem a borda em degradê: só precisa se destacar do fundo
      if (no.classe === "andamento") expect(Math.max(...trecho.map((c) => longe(c, fundo))), "borda de quem está em andamento").toBeGreaterThan(40);
      else expect(Math.min(...trecho.map((c) => longe(c, bordas[no.classe]!))), `${no.classe}: ${trecho[0]} no arquivo, ${bordas[no.classe]} na tela`).toBeLessThanOrEqual(24);
    }
  });

test("IA-4: os dados da execução estão escritos no topo, com os números da tela, e gravados dentro do arquivo", async ({ page, start }, info) => {
  await espia(page);
  await caminho(page);
  // com dois juízes: entram na equipe e na legenda
  const juiz = (i: number) => ({ id: 9100 + i, externalId: `j${i}`, name: "avaliador", role: "judge", papel: "juiz", model: "gpt-teste", judgment: { verdict: "UPHELD", passes: 1, judgeType: "codigo", judgeTemperature: null } });
  await arvore(page, 6, { chefe: ESTADOS[0]!, muda: (t) => { for (const i of [0, 1]) { t.nodes.push({ ...t.nodes[1], ...juiz(i) }); t.edges.push({ from: 9100 + i, to: t.root, kind: "evaluation" }); } } });
  const app = await start();
  await abreExecucao(page, app, "tree-main");
  const cab = (id: string) => page.getByTestId(id).evaluate((e) => (e as HTMLElement).innerText.trim());
  const [titulo, projeto, tempo, total] = [await cab("cab-titulo"), await cab("cab-projeto"), await cab("cab-tempo"), await cab("cab-total")];
  const antes = Date.now();
  const imagem = await baixa(page, botaoDe(page));
  const folha = await abreFolha(page, imagem, info);
  await expect(folha.locator(".foto-acima")).toHaveText("Agent Observatory · Factory Horta do Bairro · Tarefa Canteiro novo · Execução");
  await expect(folha.locator(".foto-titulo .foto-nome")).toHaveText(titulo);
  await expect(folha.locator(".foto-titulo .foto-etiqueta")).toHaveText(/^\s*✓ Concluído\s*$/);
  const [inicioComRotulo, fimComRotulo, duracaoComRotulo] = tempo.split(" · ");
  const inicio = inicioComRotulo!.replace(/^Início real: /, "");
  const fim = fimComRotulo!.replace(/^Fim: /, "");
  const duracao = duracaoComRotulo!.replace(/^Decorrido: /, "");
  const [tokens, custo] = [/^([\d.]+) tokens/.exec(total)![1], /Equivalente em API: (.+)$/s.exec(total)![1]!.trim()];
  const base = [["Projeto", projeto], ["Início", inicio], ["Fim", fim], ["Decorrido", duracao], ["Equivalente em API", custo], ["Total de tokens", tokens]];
  const tela = (id: string) => page.getByTestId(id).innerText();
  const pausaRows = await page.locator('[data-testid="cab-cartao-tempo"] ul').first().locator("li").allTextContents();
  const pausaTexto = pausaRows.map((row) => {
    const partes = row.split(" · ");
    return `${partes.at(-1)} (${partes.at(-2)})`;
  }).join("; ");
  const nPausas = pausaRows.length;
  const reinicio = (await tela("cab-reinicio")).replace(/\s*i\s*$/, "").replace(/^Último reinício: /, "");
  const tempos = [
    ["Trabalho", (await tela("cab-trabalho")).replace(/^Trabalho: /, "")],
    ["Espera", (await tela("cab-espera")).replace(/^Espera: /, "")],
    ["Agente-horas", (await tela("cab-agente-horas")).replace(/^Agente-horas: /, "")],
    ["Pausas", `${nPausas} ${nPausas === 1 ? "pausa" : "pausas"}${pausaTexto ? `: ${pausaTexto}` : ""}`],
    ["Último reinício", reinicio],
  ];
  const valoresDaFoto = await dados(folha);
  expect(valoresDaFoto.slice(0, 6)).toEqual(base);
  expect(valoresDaFoto.slice(6, 11)).toEqual(tempos);
  const equipeEsperada = ["Equipe", "1 SUPERVISOR · 6 WORKERS · 2 JUÍZES"];
  expect(valoresDaFoto.at(-1)).toEqual(equipeEsperada);
  await expect(folha.locator(".foto-ligacao"), "cada tipo de ligação uma vez").toHaveText(["delegou", "retorno", "avaliação"]);
  // o pé: quando a imagem foi tirada, no horário de São Paulo; situação final não leva o aviso
  const pe = (await folha.locator(".foto-pe").innerText()).trim();
  const [, d, m, y, hm] = /^Retrato de (\d\d)\/(\d\d)\/(\d{4}) (\d\d:\d\d) \(UTC−3\)$/.exec(pe)!;
  expect(Math.abs(Date.parse(`${y}-${m}-${d}T${hm}:00-03:00`) - antes), "hora de agora").toBeLessThanOrEqual(90_000);

  const png = lePng(imagem.png);
  expect(png.tipos.slice(0, 2), "os dados vêm logo depois do primeiro bloco").toEqual(["IHDR", "iTXt"]);
  expect(png.campo("dc:title")).toBe(titulo);
  const comentario = png.campo("exif:UserComment")!;
  expect(png.campo("dc:description")).toBe(comentario);
  for (const [nome, valor] of [...base, ...tempos, equipeEsperada]) expect(comentario).toContain(`${nome}: ${valor}`);
  for (const texto of ["Factory Horta do Bairro", "Situação: Concluído", pe, page.url()]) expect(comentario).toContain(texto);
  expect(png.campo("xmp:CreatorTool")).toBe("Agent Observatory");
  expect(png.campo("xmp:CreateDate"), "a mesma hora do pé, com o fuso escrito").toMatch(new RegExp(`^${y}-${m}-${d}T${hm}:\\d\\d-03:00$`));
  expect(imagem.nome).toMatch(new RegExp(`^agent-observatory_[a-z0-9-]{1,60}_${y}-${m}-${d}_${hm!.replace(":", "")}\\.png$`));
});

test("IA-5: na página da tarefa, a imagem diz a tarefa, o bot e os totais dela; em andamento, avisa que é daquele momento", async ({ page, start }, info) => {
  await espia(page);
  await arvore(page, 5);
  const app = await start();
  await abreTarefa(page, app, [grupo(1, app.runId("tree-main"), { titulo: "Canteiro novo", estado: "working", estadoAgente: ESTADOS[7] })]);
  await expect(node(page, "tree-main")).toBeVisible();
  await expect(botaoDe(page)).toHaveCount(1);
  await expect(page.getByTestId("baixar-tarefa"), "com um supervisor só, um botão só").toHaveCount(0);
  const imagem = await baixa(page, botaoDe(page));
  const folha = await abreFolha(page, imagem, info);
  await expect(folha.locator(".foto-acima")).toHaveText("Agent Observatory · Factory Horta do Bairro · Tarefa");
  await expect(folha.locator(".foto-titulo .foto-nome")).toHaveText("Canteiro novo");
  await expect(folha.locator(".foto-titulo .foto-etiqueta")).toHaveText((await page.getByTestId("tarefa-estado").innerText()).replace(/\s+/g, " ").trim());
  expect(await dados(folha)).toEqual([["Bot", "bot-a"], ["Criada em", "22/12/2026"], ["Duração", "15 min 00 s"], ["Equivalente em API", "≈ US$ 6,25"], ["Total de tokens", "1,5 mi"], ["Equipe", "1 SUPERVISOR · 5 WORKERS"]]);
  await expect(folha.locator(".foto-pe")).toHaveText(/^\s*Retrato de .+ \(UTC−3\)\. Situação e números daquele momento\s*$/);
  await expect(folha.locator(".foto-painel"), "um supervisor só não ganha moldura").toHaveCount(0);
  expect(imagem.nome).toMatch(/^agent-observatory_canteiro-novo_/);
});

test("IA-6: numa tarefa com vários supervisores, o botão do que está à vista baixa só o dele, e a imagem diz de qual tarefa e de qual grupo é", async ({ page, start }, info) => {
  await page.setViewportSize({ width: 1248, height: 790 });
  await espia(page);
  await arvore(page, 5, { chefe: ESTADOS[0]! });
  const app = await start();
  await abreTarefa(page, app, [grupo(1, app.runId("tree-main")), grupo(2, app.runId("sup-main")), grupo(3, app.runId("six-main"))]);
  const botoes = botaoDe(page);
  await expect(botoes).toHaveCount(1);
  await expect(botoes).toHaveAttribute("aria-label", "Baixar imagem deste grupo: Etapa sintética 3");
  await page.getByTestId("seletor-supervisor").click();
  await page.getByTestId("supervisor-item").filter({ hasText: "Etapa sintética 2" }).click();
  await expect(botoes).toHaveAttribute("aria-label", "Baixar imagem deste grupo: Etapa sintética 2");
  const imagem = await baixa(page, botoes);
  const folha = await abreFolha(page, imagem, info);
  await expect(folha.locator(".foto-acima")).toHaveText("Agent Observatory · Factory Horta do Bairro · Tarefa Canteiro novo · grupo 2 de 3");
  await expect(folha.locator(".foto-titulo .foto-nome")).toHaveText("Etapa sintética 2");
  await expect(folha.locator(".foto-titulo .foto-etiqueta")).toHaveText(/^\s*✓ Concluído\s*$/);
  expect(await dados(folha)).toEqual([["Bot", "bot-a"], ["Início", "22/12/2026 09:00:00"], ["Duração das execuções", "5 min 00 s"], ["Equivalente em API", "≈ US$ 2,50"], ["Total de tokens", "1 mi"], ["Equipe", "1 SUPERVISOR · 5 WORKERS"]]);
  await expect(folha.locator(".foto-painel")).toHaveCount(0);
  expect(await folha.locator(".react-flow__node").count()).toBe(6);
  expect((await caixas(folha.locator("svg").first())).length).toBe(6);
  expect(imagem.nome).toMatch(/^agent-observatory_etapa-sintetica-2_/);
  await verTodos(page);
  await expect(botoes).toHaveCount(3);
  expect(await botoes.evaluateAll((l) => l.map((b) => b.getAttribute("aria-label"))), "o nome falado diz de quem é").toEqual([3, 2, 1].map((n) => `Baixar imagem deste grupo: Etapa sintética ${n}`));
});

test("IA-7: quem estava recolhido sai na imagem, e a tela volta a ficar recolhida", async ({ page, start }, info) => {
  await espia(page);
  await arvore(page, 8);
  const app = await start();
  await abreExecucao(page, app, "tree-main");
  await expect(grafo(page).locator(".react-flow__node")).toHaveCount(9);
  const inteira = (await caixas(grafo(page))).map((c) => c.id);
  await recolher(page);
  await expect(page.getByTestId("node-group")).toHaveCount(1);
  const imagem = await baixa(page, botaoDe(page));
  const folha = await abreFolha(page, imagem, info);
  expect((await caixas(folha.locator("svg").first())).map((c) => c.id), "os oito workers, um a um").toEqual(inteira);
  await expect(page.getByTestId("workers-toggle")).toHaveAttribute("aria-expanded", "false");
  await expect(page.getByTestId("node-group")).toHaveCount(1);
});

test("IA-8: pelo teclado, o botão diz cada etapa; apertar de novo enquanto gera não baixa duas vezes", async ({ page, start }) => {
  await espia(page);
  await arvore(page, 5);
  const app = await start();
  await abreExecucao(page, app, "tree-main");
  const baixados = conta(page);
  const [botao, aviso] = [botaoDe(page), page.locator('[data-testid="baixar-imagem"] ~ [role="status"]')];
  // segura as fontes: a captura as busca, então a etapa "Gerando…" fica parada até soltar
  let solta = () => {};
  const presa = new Promise<void>((ok) => (solta = ok));
  await page.route(/\.woff2?(\?|$)/, async (r) => { await presa; await r.continue(); });
  await botao.focus();
  await page.keyboard.press("Enter");
  await expect(botao).toHaveText("Gerando…");
  await expect(botao).toHaveAttribute("aria-disabled", "true");
  await expect(botao).toHaveAttribute("aria-busy", "true");
  await expect(aviso).toHaveText("Gerando a imagem");
  const largura = (await botao.boundingBox())!.width;
  await page.emulateMedia({ reducedMotion: "reduce" });
  expect(await botao.locator(".baixar-anel").evaluate((e) => getComputedStyle(e).animationName), "anel parado com movimento reduzido").toBe("none");
  await page.keyboard.press("Enter");
  await page.keyboard.press("Space");
  solta();
  await expect(botao).toHaveText(/Baixada/);
  await expect(aviso).toHaveText(/^Imagem baixada: agent-observatory_.+\.png$/);
  expect((await botao.boundingBox())!.width, "a mesma largura nas etapas").toBe(largura);
  await expect(botao, "volta sozinho em 2 s").toHaveText("Baixar imagem", { timeout: 4000 });
  await expect(botao).toBeFocused();
  expect(baixados.n).toBe(1);
  await page.keyboard.press("Space");
  await expect.poll(() => baixados.n).toBe(2);
});

test("IA-9: se o navegador não gerar o arquivo, o botão diz e deixa tentar de novo; nada é baixado pela metade", async ({ page, start }) => {
  await espia(page);
  await arvore(page, 5);
  const app = await start();
  await abreExecucao(page, app, "tree-main");
  const baixados = conta(page);
  await page.evaluate(() => {
    const w = window as any;
    w.__toBlob = HTMLCanvasElement.prototype.toBlob;
    HTMLCanvasElement.prototype.toBlob = function (cb) { cb(null); };
  });
  const botao = botaoDe(page);
  await botao.click();
  await expect(botao).toHaveText(/Tentar de novo/);
  await expect(page.locator('[data-testid="baixar-imagem"] ~ [role="status"]')).toHaveText("Não foi possível gerar a imagem");
  await page.waitForTimeout(2500);
  await expect(botao, "o aviso fica até tentar de novo").toHaveText(/Tentar de novo/);
  expect(baixados.n).toBe(0);
  await page.evaluate(() => { HTMLCanvasElement.prototype.toBlob = (window as any).__toBlob; });
  await baixa(page, botao);
  await expect(botao).toHaveText(/Baixada/);
});

test("IA-10: título com sinais, controle e meio emoji, e um estilo de outra origem na página, não derrubam a imagem", async ({ page, start }, info) => {
  await espia(page);
  await arvore(page, 5, { muda: (t) => { t.nodes[1].name = "corta <b>&\u0007 aqui \ud83d"; } });
  await page.route("**/api/runs?*", async (r) => {
    const corpo = await (await r.fetch()).json();
    for (const x of corpo.runs) x.label = `Plano "A&B" <i>\u001b[31m com emoji \ud83d\ude80 e outro pela metade \ud83d`;
    await r.fulfill({ json: corpo });
  });
  const app = await start();
  await abreExecucao(page, app, "tree-main");
  // uma extensão do navegador põe estilo de outra origem, que a página não pode ler
  await page.evaluate(() => {
    const s = document.head.appendChild(document.createElement("style"));
    Object.defineProperty(s.sheet, "cssRules", { get: () => { throw new DOMException("sem acesso", "SecurityError"); } });
  });
  const imagem = await baixa(page, botaoDe(page));
  const folha = await abreFolha(page, imagem, info);
  await expect(folha.locator(".foto-titulo .foto-nome")).toHaveText('Plano "A&B" <i>[31m com emoji 🚀 e outro pela metade');
  await expect(folha.locator(".react-flow__node", { hasText: "corta <b>& aqui" })).toHaveCount(1);
  expect(lePng(imagem.png).campo("dc:title")!.trim()).toBe('Plano "A&B" <i>[31m com emoji 🚀 e outro pela metade');
  expect(imagem.nome).toMatch(/^agent-observatory_plano-a-b-i-31m-com-emoji-e-outro-pela-metade_/);
});

const LINGUA = {
  es: {
    botao: "Descargar imagen", largura: 168, falhou: "Reintentar", acima: "Agent Observatory · Factory Horta do Bairro · Tarea",
    dados: [["Bot", "bot-a"], ["Creada el", "22/12/2026"], ["Duración", "15 min 00 s"], ["Equivalente en API", "≈ US$ 6,25"], ["Total de tokens", "1,5 M"], ["Equipo", "1 SUPERVISOR · 5 WORKERS"]],
    pe: /^Captura del \d\d\/\d\d\/\d{4} \d\d:\d\d \(UTC−3\)\. Estado y cifras de ese momento$/,
  },
  en: {
    botao: "Download image", largura: 152, falhou: "Try again", acima: "Agent Observatory · Factory Horta do Bairro · Task",
    dados: [["Bot", "bot-a"], ["Created on", "12/22/2026"], ["Duration", "15 min 00 s"], ["API equivalent", "≈ US$ 6.25"], ["Total tokens", "1.5M"], ["Team", "1 SUPERVISOR · 5 WORKERS"]],
    pe: /^Snapshot taken \d\d\/\d\d\/\d{4} \d\d:\d\d \(UTC−3\)\. Status and numbers at that moment$/,
  },
};
for (const idioma of ["es", "en"] as const)
  test(`IA-11: em ${idioma}, o botão e o que a imagem cria saem na língua da tela, com data e número na ordem dela`, async ({ browser, start }, info) => {
    const app = await start();
    const contexto = await browser.newContext({ viewport: { width: 984, height: 662 } });
    await contexto.addCookies([{ name: "obs-idioma-escolhido", value: idioma, url: app.url("/") }]);
    const page = await contexto.newPage();
    await espia(page);
    await arvore(page, 5);
    await abreTarefa(page, app, [grupo(1, app.runId("tree-main"), { titulo: "Canteiro novo", estado: "working", estadoAgente: ESTADOS[7] })]);
    const [botao, certo] = [botaoDe(page), LINGUA[idioma]];
    await expect(botao).toHaveText(certo.botao);
    const cabe = async (quando: string) => {
      expect(Math.abs((await botao.boundingBox())!.width - certo.largura), `largura, ${quando}`).toBeLessThanOrEqual(1);
      expect(await botao.evaluate((e) => e.scrollWidth <= e.clientWidth), `rótulo inteiro, ${quando}`).toBe(true);
    };
    await cabe("parado");
    await page.evaluate(() => { const w = window as any; w.__toBlob = HTMLCanvasElement.prototype.toBlob; HTMLCanvasElement.prototype.toBlob = function (cb) { cb(null); }; });
    await botao.click();
    await expect(botao).toContainText(certo.falhou);
    await cabe("falhou");
    await page.evaluate(() => { HTMLCanvasElement.prototype.toBlob = (window as any).__toBlob; });
    const folha = await abreFolha(page, await baixa(page, botao), info);
    await expect(folha.locator(".foto-acima")).toHaveText(certo.acima);
    expect(await dados(folha)).toEqual(certo.dados);
    expect((await folha.locator(".foto-pe").innerText()).trim()).toMatch(certo.pe);
  });
