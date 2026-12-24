// F65 trace-na-ordem: a página /traces/<id> com a lista de passos, o painel, a busca, os erros, o teclado e o endereço.
// Dados inventados ("Loja Aurora") pelas rotas mockadas de trace-na-ordem-cena.ts. A ordem e as frases vêm do servidor (folha 1).
import type { Locator, Page } from "@playwright/test";
import { cena, ENTREGOU, io, msg, passosDe58, passosDeNove, RECEBEU, TRACE_ID, trace } from "./trace-na-ordem-cena";
import { expect, test } from "./app";

const pagina = (app: { url: (p: string) => string }) => app.url(`/traces/${TRACE_ID}`);
const passo = (page: Page, texto: string) => page.getByTestId("passo").filter({ hasText: texto }).first();
const selecionado = (page: Page) => page.locator('[data-testid="passo"][aria-selected="true"], [data-testid="passo-todo"][aria-selected="true"]');
const painel = (page: Page) => page.getByTestId("painel");

/**
 * Linhas à vista de um bloco de texto (altura da caixa ÷ altura da linha), se a altura é um número inteiro de linhas e se o painel
 * cortou a caixa por fora. O texto que não coube fica escondido dentro da própria caixa (line-clamp ou max-height), e isso é o esperado.
 */
async function linhas(loc: Locator, linha = 22) {
  return loc.evaluate((el, l) => {
    const h = el.getBoundingClientRect().height;
    const painel = el.closest('[data-testid="painel"]')!.getBoundingClientRect();
    return { linhas: Math.round(h / l), inteira: Math.abs(h - Math.round(h / l) * l) < 0.5, cortado: el.getBoundingClientRect().bottom > Math.min(painel.bottom, innerHeight) + 0.5 };
  }, linha);
}

/** Linhas de passo (a de "O trabalho inteiro" e as demais, de qualquer nível) com a caixa inteira dentro da lista, que rola por dentro. */
const inteirosNaLista = (page: Page) =>
  page.getByTestId("lista-passos").evaluate((lista) => { const l = lista.getBoundingClientRect(); return [...lista.querySelectorAll('[data-testid="passo"], [data-testid="passo-todo"]')].filter((e) => { const r = e.getBoundingClientRect(); return r.top >= l.top && r.bottom <= Math.min(l.bottom, innerHeight); }).length; });

/** Os 58 passos com contexto: o botão dele ocupa uma fileira no painel de "O trabalho inteiro". */
const comContexto = () => ({ ...passosDe58(), contexto: [{ id: "e1", nome: "context", caracteres: 5_000 }] });

test("TNO-1: abre em 'O trabalho inteiro', mostra os dois textos, faz um pedido ao trace e um à lista de passos, e nenhum a /io", async ({ page, start }) => {
  const app = await start();
  await page.setViewportSize({ width: 1272, height: 649 });
  const c = await cena(page);
  await page.goto(pagina(app));
  await expect(page.getByTestId("passo-todo")).toHaveAttribute("aria-selected", "true");
  await expect(page.locator('[data-bloco="recebeu-tarefa"]')).toContainText("Monte a vitrine da Loja Aurora.");
  await expect(page.locator('[data-bloco="entregou"]')).toContainText("Linha 1 da entrega da Loja Aurora.");
  const traces = c.apis().filter((p) => p.startsWith("/api/traces/"));
  expect(traces.sort()).toEqual([`/api/traces/${TRACE_ID}`, `/api/traces/${TRACE_ID}/passos`]);
  expect(c.apis().some((p) => p.endsWith("/io"))).toBe(false);
});

test("TNO-2: a 1272 × 649 nos dois temas (1,5 de escala): cada texto tem 5 linhas inteiras, a página não rola, o rodapé aparece e 10 passos inteiros ficam à vista", async ({ browser, start }) => {
  const app = await start();
  for (const tema of ["light", "dark"] as const) {
    const contexto = await browser.newContext({ colorScheme: tema, viewport: { width: 1272, height: 649 }, deviceScaleFactor: 1.5 });
    const page = await contexto.newPage();
    await cena(page, { passos: comContexto() });
    await page.goto(pagina(app));
    await expect(page.getByTestId("passo-todo")).toHaveAttribute("aria-selected", "true");
    for (const bloco of ["recebeu-tarefa", "entregou"]) {
      const texto = await linhas(page.locator(`[data-bloco="${bloco}"] [data-testid="bloco-texto"]`));
      expect(texto, `${tema} ${bloco}`).toEqual({ linhas: 5, inteira: true, cortado: false });
    }
    expect(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight), tema).toBe(true);
    const rodape = await page.getByRole("contentinfo").boundingBox();
    expect(rodape && rodape.y + rodape.height <= 649, tema).toBe(true);
    expect(await inteirosNaLista(page), tema).toBeGreaterThanOrEqual(10);
    await contexto.close();
  }
});

test("TNO-3: a 984 × 662, a 1440 × 900 e a 1920 × 1080 a página não rola nem passa da largura, nenhum texto termina no meio da linha, e 1440 mostra mais linhas que 1272", async ({ page, start }) => {
  const app = await start();
  await cena(page, { passos: comContexto() });
  await page.goto(pagina(app));
  const medir = async () => {
    const r = await linhas(page.locator('[data-bloco="entregou"] [data-testid="bloco-texto"]'));
    expect(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight && document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    return r;
  };
  await page.setViewportSize({ width: 1272, height: 649 });
  const r1272 = await medir();
  expect(r1272).toEqual({ linhas: 5, inteira: true, cortado: false });
  await page.setViewportSize({ width: 984, height: 662 });
  expect(await medir()).toEqual({ linhas: 4, inteira: true, cortado: false });
  await page.setViewportSize({ width: 1440, height: 900 });
  const r1440 = await medir();
  expect(r1440.inteira && !r1440.cortado).toBe(true);
  expect(r1440.linhas).toBeGreaterThan(r1272.linhas);
  await page.setViewportSize({ width: 1920, height: 1080 });
  expect((await medir()).inteira).toBe(true);
  // a fileira de botões do painel de um passo aparece inteira
  await passo(page, "Vou montar a vitrine 1").click();
  const botoes = page.getByTestId("botoes-painel").getByRole("button");
  await expect(botoes.first()).toBeVisible();
  for (const b of await botoes.all()) expect(await b.evaluate((el) => { const r = el.getBoundingClientRect(); return r.right <= innerWidth && r.bottom <= innerHeight; })).toBe(true);
});

test("TNO-4: o cabeçalho cabe em 82 px e diz cada dado uma vez; 'Mais detalhes' traz o resto, com os agentes chamados em link", async ({ page, start }) => {
  const app = await start();
  await page.setViewportSize({ width: 1272, height: 649 });
  await cena(page);
  await page.goto(pagina(app));
  const cabecalho = page.getByTestId("cabecalho");
  expect(((await cabecalho.boundingBox())!.height)).toBeLessThanOrEqual(82);
  const texto = (await cabecalho.innerText()).replace(/\s+/g, " ");
  for (const dado of ["Agente da Loja Aurora", "Sonnet 5.5", "python-developer", "Supervisor da Loja Aurora", "temperatura 1,0"])
    expect(texto.split(dado).length - 1, dado).toBe(1);
  expect(texto).not.toContain("loja-aurora");
  await page.getByRole("button", { name: "Mais detalhes" }).click();
  const detalhes = page.getByRole("region", { name: "Mais detalhes" });
  await expect(detalhes).toContainText("loja-aurora");
  await expect(detalhes).toContainText("Vitrine nova");
  await expect(detalhes.getByRole("link", { name: "Subagente de preços" })).toHaveAttribute("href", "/traces/9801");
  await expect(detalhes.getByRole("link", { name: "Juiz da vitrine" })).toHaveAttribute("href", "/traces/9802");
  await expect(detalhes).toContainText("Agentes chamados");
});

test("TNO-5: os passos saem na ordem recebida; cada ferramenta fica recuada sob a resposta, com 'Leu' e o arquivo antes da pasta", async ({ page, start }) => {
  const app = await start();
  await cena(page);
  await page.goto(pagina(app));
  const linhasDaLista = page.getByTestId("passo");
  await expect(linhasDaLista.first()).toBeVisible();
  const nomes = await linhasDaLista.evaluateAll((es) => es.slice(0, 4).map((e) => [e.getAttribute("data-nivel"), e.textContent]));
  expect(nomes[0]![0]).toBe("0");
  expect(nomes[0]![1]).toContain("Vou montar a vitrine 1");
  expect(nomes[1]).toEqual(["1", expect.stringContaining("Leu item-1-1.ts")]);
  expect(nomes[1]![1]).toContain("src/vitrine");
  expect(nomes[2]![1]).toContain("Leu item-1-2.ts");
  expect(nomes[3]![1]).toContain("Vou montar a vitrine 2");
  await expect(passo(page, "Vou montar a vitrine 1")).toHaveAttribute("data-kind", "modelo");
});

test("TNO-6: uma resposta com 9 ferramentas, a oitava com erro, mostra 3, a que falhou e '+ 5 ferramentas'; o erro nunca fica escondido", async ({ page, start }) => {
  const app = await start();
  await cena(page, { passos: passosDeNove() });
  await page.goto(pagina(app));
  const filhas = page.locator('[data-testid="passo"][data-nivel="1"]');
  await expect(filhas).toHaveCount(4);
  await expect(filhas.nth(0)).toContainText("Leu arquivo-1.ts");
  await expect(filhas.nth(2)).toContainText("Leu arquivo-3.ts");
  await expect(filhas.nth(3)).toHaveAttribute("data-erro", "true");
  await expect(filhas.nth(3)).toContainText("Falhou: npm test");
  await expect(page.getByText("+ 5 ferramentas")).toBeVisible();
});

test("TNO-7: as frases da tabela (anexo B) saem escritas nos três idiomas, e o texto do agente, o comando e o arquivo não mudam", async ({ page, start }) => {
  const app = await start();
  const CASOS: [object, string, string, string][] = [
    [{ tipo: "texto", texto: "Vou montar a vitrine" }, "Vou montar a vitrine", "Vou montar a vitrine", "Vou montar a vitrine"],
    [{ tipo: "pediu", conta: [{ o: "leitura", n: 3 }, { o: "comando", n: 1 }] }, "Pediu 3 leituras e 1 comando", "Pidió 3 lecturas y 1 comando", "Asked for 3 reads and 1 command"],
    [{ tipo: "leu", arquivo: "a.ts", pasta: "src" }, "Leu a.ts", "Leyó a.ts", "Read a.ts"],
    [{ tipo: "editou", arquivo: "a.ts", pasta: "src" }, "Editou a.ts", "Editó a.ts", "Edited a.ts"],
    [{ tipo: "criou", arquivo: "a.ts", pasta: "src" }, "Criou a.ts", "Creó a.ts", "Created a.ts"],
    [{ tipo: "rodou", texto: "List files" }, "Rodou: List files", "Ejecutó: List files", "Ran: List files"],
    [{ tipo: "rodouComando", texto: "npm test" }, "Rodou o comando: npm test", "Ejecutó el comando: npm test", "Ran the command: npm test"],
    [{ tipo: "buscou", texto: "x", pasta: "src" }, 'Buscou "x" em src', 'Buscó "x" en src', 'Searched "x" in src'],
    [{ tipo: "procurou", texto: "*.ts" }, "Procurou os arquivos *.ts", "Buscó los archivos *.ts", "Looked for files *.ts"],
    [{ tipo: "chamou", texto: "contrato e testes" }, "Chamou contrato e testes", "Llamó a contrato e testes", "Called contrato e testes"],
    [{ tipo: "skill", texto: "factory" }, "Usou a skill factory", "Usó la skill factory", "Used the factory skill"],
    [{ tipo: "pesquisou", texto: "x" }, "Pesquisou na internet: x", "Buscó en internet: x", "Searched the web: x"],
    [{ tipo: "pagina", texto: "example.org" }, "Abriu a página example.org", "Abrió la página example.org", "Opened example.org"],
    [{ tipo: "usou", texto: "acao (servidor)" }, "Usou acao (servidor)", "Usó acao (servidor)", "Used acao (servidor)"],
    [{ tipo: "avaliou", veredito: "aceito" }, "Avaliou: aceito", "Evaluó: aceptado", "Judged: accepted"],
    [{ tipo: "avaliou", veredito: null }, "Avaliou", "Evaluó", "Judged"],
    [{ tipo: "semTexto" }, "Respondeu (texto não registrado)", "Respondió (texto no registrado)", "Replied (text not recorded)"],
  ];
  const passos = CASOS.map(([frase], i) => ({ id: `t${i}`, kind: "ferramenta", ferramenta: "Bash", inicioMs: 1_000 + i * 500, duracaoMs: 80, erro: false, frase }));
  passos.push({ id: "tErro", kind: "ferramenta", ferramenta: "Bash", inicioMs: 60_000, duracaoMs: 80, erro: true, frase: { tipo: "rodou", texto: "npm test" } });
  await cena(page, { passos: { recebeu: RECEBEU, entregou: ENTREGOU, contexto: [], passos, total: passos.length, ferramentas: passos.length, erros: 1 } });
  // um idioma por vez: cada volta recarrega a página com o cookie do idioma
  for (const idioma of ["pt", "es", "en"] as const) {
    if (idioma !== "pt") await page.context().addCookies([{ name: "obs-idioma-escolhido", value: idioma, url: app.url("/") }]);
    await page.goto(pagina(app));
    for (const [, pt, es, en] of CASOS) {
      const esperado = idioma === "pt" ? pt : idioma === "es" ? es : en;
      await expect(page.getByTestId("passo").filter({ hasText: esperado }).first(), `${idioma}: ${esperado}`).toBeVisible();
    }
    const falhou = idioma === "pt" ? "Falhou: npm test" : idioma === "es" ? "Falló: npm test" : "Failed: npm test";
    await expect(page.getByTestId("passo").filter({ hasText: falhou }).first(), idioma).toBeVisible();
  }
});

test("TNO-8: 'Com erro' deixa só os que falharam (o número é o do cabeçalho); 'Ir ao próximo erro' anda e recomeça do primeiro", async ({ page, start }) => {
  const app = await start();
  const p = passosDe58();
  p.erros = 2;
  (p.passos[11]!.filhos as unknown[])[0] = { id: "f12-1", kind: "ferramenta", ferramenta: "Bash", inicioMs: 60_000, duracaoMs: 80, erro: true, frase: { tipo: "rodou", texto: "npm run build" } };
  await cena(page, { passos: p });
  await page.goto(pagina(app));
  await expect(page.getByTestId("passo").first()).toBeVisible();
  await page.getByRole("button", { name: "Com erro" }).click();
  const visiveis = page.locator('[data-testid="passo"]:visible');
  await expect(visiveis).toHaveCount(2);
  await expect(page.getByTestId("pilula-erros")).toContainText("2");
  await page.getByRole("button", { name: "Todos" }).click();
  await page.getByRole("button", { name: "Ir ao próximo erro" }).click();
  await expect(passo(page, "Falhou: npm test")).toHaveAttribute("aria-selected", "true");
  await page.getByRole("button", { name: "Ir ao próximo erro" }).click();
  await expect(passo(page, "Falhou: npm run build")).toHaveAttribute("aria-selected", "true");
  await page.getByRole("button", { name: "Ir ao próximo erro" }).click();
  await expect(passo(page, "Falhou: npm test")).toHaveAttribute("aria-selected", "true");
  await expect(painel(page)).toContainText("Falhou: npm test");
});

test("TNO-9: a busca acha pela frase, pelo arquivo e pela pasta; setas, Home e End movem a escolha e o painel acompanha", async ({ page, start }) => {
  const app = await start();
  await cena(page);
  await page.goto(pagina(app));
  await page.getByRole("button", { name: "Buscar nos passos" }).click();
  const busca = page.getByRole("searchbox", { name: "Buscar nos passos" });
  await busca.fill("item-5-1");
  await expect(page.getByTestId("passo")).toHaveCount(1);
  await busca.fill("npm");
  await expect(page.getByTestId("passo")).toHaveCount(1);
  await busca.fill("nada disso");
  await expect(page.getByText("Nenhum passo com esse filtro.")).toBeVisible();
  await busca.fill("");
  await passo(page, "Vou montar a vitrine 1").click();
  await page.keyboard.press("ArrowDown");
  await expect(selecionado(page)).toContainText("Leu item-1-1.ts");
  await expect(painel(page)).toContainText("Leu item-1-1.ts");
  await page.keyboard.press("End");
  await expect(selecionado(page)).toContainText("Leu item-20-1.ts");
  await page.keyboard.press("Home");
  await expect(selecionado(page)).toHaveAttribute("data-testid", "passo-todo");
});

test("TNO-10: um clique mostra os dois blocos do passo; o texto sai literal, com quebra de linha de verdade, sem <img>, sem escapes e com negrito, título e código", async ({ page, start }) => {
  const app = await start();
  // o segredo não entra aqui: a prova dele é o TP-3 de trace-painel-io, com o marcador real do servidor
  await cena(page, {
    io: (passo) => (passo === "m1"
      ? { kind: "modelo", input: [msg("user", 'Veja <img src=x onerror=window.__xss=1> e </script>.\\nLinha dois com \\"aspas\\".')], output: [msg("assistant", "**Negrito** e `codigo`\n\n## Título\nlinha final")] }
      : { kind: "modelo", input: [], output: [] }),
  });
  await page.goto(pagina(app));
  await passo(page, "Vou montar a vitrine 1").click();
  await expect(painel(page).locator('[data-bloco="recebeu"]')).toContainText("Linha dois");
  const texto = painel(page).locator('[data-bloco="recebeu"]');
  await expect(texto).toContainText('<img src=x onerror=window.__xss=1>');
  await expect(texto).toContainText("</script>");
  await expect(texto).toContainText('"aspas"');
  expect(await texto.innerText()).not.toMatch(/\\n|\\"/);
  expect(await painel(page).locator("img").count()).toBe(0);
  expect(await page.evaluate(() => (window as unknown as { __xss?: unknown }).__xss)).toBeUndefined();
  const resposta = painel(page).locator('[data-bloco="respondeu"]');
  await expect(resposta.locator("strong")).toHaveText("Negrito");
  await expect(resposta.locator("code")).toHaveText("codigo");
  await expect(resposta.locator("h3, h4")).toHaveText("Título");
});

test("TNO-11: texto maior que o bloco tem 'Ver tudo (N caracteres)' que abre no lugar; 'Mostrar menos' volta; e 'Entregou' do trabalho inteiro também", async ({ page, start }) => {
  const app = await start();
  await cena(page);
  await page.goto(pagina(app));
  const entregou = page.locator('[data-bloco="entregou"]');
  const ver = entregou.getByRole("button", { name: /^Ver tudo \(\d[\d.]* caracteres\)$/ });
  await expect(ver).toBeVisible();
  const antes = await linhas(page.locator('[data-bloco="entregou"] [data-testid="bloco-texto"]'));
  await ver.click();
  const depois = await linhas(page.locator('[data-bloco="entregou"] [data-testid="bloco-texto"]'));
  expect(depois.linhas).toBeGreaterThan(antes.linhas);
  await entregou.getByRole("button", { name: "Mostrar menos" }).click();
  await expect(ver).toBeVisible();
});

test("TNO-12: 'Baixar JSON' existe na página e em cada passo; o arquivo da página tem o nome do trace", async ({ page, start }) => {
  const app = await start();
  await cena(page, { json: { trace, passos: [{ id: "m1", recebeu: RECEBEU, respondeu: ENTREGOU }] } });
  await page.goto(pagina(app));
  const baixar = page.getByRole("link", { name: "Baixar JSON" }).first();
  await expect(baixar).toHaveAttribute("href", `/api/traces/${TRACE_ID}/json`);
  await passo(page, "Vou montar a vitrine 1").click();
  await expect(painel(page).getByRole("link", { name: "Baixar JSON" })).toHaveAttribute("href", /\/api\/traces\/9800\/json\?passo=m1$/);
  const [arquivo] = await Promise.all([page.waitForEvent("download"), baixar.click()]);
  expect(arquivo.suggestedFilename()).toBe(`trace-${TRACE_ID}.json`);
});

test("TNO-13: o endereço guarda o passo (?span=); recarregar volta ao mesmo passo; um passo que não existe volta a 'O trabalho inteiro'", async ({ page, start }) => {
  const app = await start();
  await cena(page);
  await page.goto(pagina(app));
  await passo(page, "Vou montar a vitrine 2").click();
  await expect(page).toHaveURL(new RegExp(`/traces/${TRACE_ID}\\?span=m2$`));
  await page.reload();
  await expect(selecionado(page)).toContainText("Vou montar a vitrine 2");
  await page.goto(app.url(`/traces/${TRACE_ID}?span=nao-existe`));
  await expect(page.getByTestId("passo-todo")).toHaveAttribute("aria-selected", "true");
});

test("TNO-14: falha do /io mostra a frase no painel e a lista continua; um passo lento não sobrescreve o que foi escolhido depois", async ({ page, start }) => {
  const app = await start();
  await cena(page, { io: (passo) => (passo === "m2" ? "falha" : { kind: "modelo", input: [msg("user", "Entrada do passo rápido")], output: [] }) });
  await page.route(`**/api/runs/${TRACE_ID}/spans/m1/io`, async (route) => {
    await new Promise((r) => setTimeout(r, 1_500));
    await route.fulfill({ json: { kind: "modelo", input: [msg("user", "Entrada do passo LENTO")], output: [] } });
  });
  await page.goto(pagina(app));
  await passo(page, "Vou montar a vitrine 2").click();
  await expect(painel(page).getByRole("alert")).toContainText("Não foi possível ler a entrada e a saída deste passo.");
  await expect(page.getByTestId("passo")).not.toHaveCount(0);
  await passo(page, "Vou montar a vitrine 1").click();
  await passo(page, "Vou montar a vitrine 3").click();
  await expect(painel(page)).toContainText("Entrada do passo rápido");
  await page.waitForTimeout(2_000);
  await expect(painel(page)).not.toContainText("LENTO");
});

test("TNO-15: passo sem hora vai para o fim da lista e a duração diz '–'", async ({ page, start }) => {
  const app = await start();
  // o servidor (folha 1) põe o passo sem hora no fim: o mock já chega nessa ordem
  const p = passosDe58();
  const semHora = { ...p.passos[0]!, inicioMs: null };
  p.passos = [...p.passos.slice(1), semHora];
  await cena(page, { passos: p });
  await page.goto(pagina(app));
  const ultimo = page.locator('[data-testid="passo"][data-nivel="0"]').last();
  await expect(ultimo).toContainText(/vitrine 1(?!\d)/);
  await expect(ultimo).toContainText("–");
});

test("TNO-16: 'Chamou' leva com um clique à página do trace do agente chamado", async ({ page, start }) => {
  const app = await start();
  const passos = [{ id: "c1", kind: "ferramenta", ferramenta: "Agent", inicioMs: 1_000, duracaoMs: 60_000, erro: false, frase: { tipo: "chamou", texto: "contrato e testes" }, trace: 9801 }];
  await cena(page, { passos: { recebeu: RECEBEU, entregou: ENTREGOU, contexto: [], passos, total: 1, ferramentas: 1, erros: 0 } });
  await page.goto(pagina(app));
  await passo(page, "Chamou contrato e testes").getByRole("link").click();
  await expect(page).toHaveURL(/\/traces\/9801$/);
});

test("TNO-17: 'Argumentos (JSON)' e 'Dados brutos (JSON)' ficam fechados em botões com o tamanho; abrir mostra o conteúdo", async ({ page, start }) => {
  const app = await start();
  await cena(page, {
    io: (passo) => (passo === "f1-1" ? { kind: "ferramenta", input: [msg("tool_call", '{"command":"ls"}', { name: "Read" })], output: [msg("tool", "item-1-1 lido")] } : io(passo)),
  });
  await page.goto(pagina(app));
  await page.locator('[data-testid="passo"][data-nivel="1"]').first().click();
  const argumentos = page.getByRole("button", { name: /^Argumentos \(JSON\) \(\d+ caracteres\)$/ });
  await expect(argumentos).toBeVisible();
  await expect(page.getByRole("button", { name: /^Dados brutos \(JSON\) \(\d+ caracteres\)$/ })).toBeVisible();
  await expect(page.locator('pre[data-formato="json"]')).toHaveCount(0);
  await argumentos.click();
  await expect(page.locator('pre[data-formato="json"]')).toContainText('"command"');
});
