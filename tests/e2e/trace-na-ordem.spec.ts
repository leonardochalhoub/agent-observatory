// F65 trace-na-ordem: a página /traces/<id> com a lista de passos, o painel, a busca, os erros, o teclado e o endereço.
// Dados inventados ("Loja Aurora") pelas rotas mockadas de trace-na-ordem-cena.ts. A ordem e as frases vêm do servidor (folha 1).
import type { Page } from "@playwright/test";
import { cena, ENTREGOU, io, msg, passosDe58, RECEBEU, TRACE_ID, trace } from "./trace-na-ordem-cena";
import { expect, test } from "./app";

const pagina = (app: { url: (p: string) => string }) => app.url(`/traces/${TRACE_ID}`);
const passo = (page: Page, texto: string) => page.getByTestId("passo").filter({ hasText: texto }).first();
const painel = (page: Page) => page.getByTestId("painel");

const passoDe = (page: Page, texto: string) => passo(page, texto);
/** Abre as partes pedidas de um passo pelos botões dele. */
async function abrir(page: Page, texto: string, ...partes: ("Entrada" | "Saída" | "Metadados")[]) {
  for (const parte of partes) await passoDe(page, texto).getByRole("button", { name: parte, exact: true }).click();
}
const escolhido = (page: Page) => page.locator('[data-testid="passo"][data-escolhido="true"]');

test("TNO-1: mostra 'O trabalho inteiro' com os dois textos, faz um pedido ao trace e um à lista de passos, e /io só do passo que falhou", async ({ page, start }) => {
  const app = await start();
  await page.setViewportSize({ width: 1272, height: 649 });
  const c = await cena(page);
  await page.goto(pagina(app));
  await expect(page.getByTestId("inteiro")).toBeVisible();
  await expect(page.locator('[data-bloco="recebeu-tarefa"]')).toContainText("Monte a vitrine da Loja Aurora.");
  await expect(page.locator('[data-bloco="entregou"]')).toContainText("Linha 1 da entrega da Loja Aurora.");
  const traces = c.apis().filter((p) => p.startsWith("/api/traces/"));
  expect(traces.sort()).toEqual([`/api/traces/${TRACE_ID}`, `/api/traces/${TRACE_ID}/passos`]);
  await expect.poll(() => c.apis().filter((p) => p.endsWith("/io"))).toEqual([`/api/runs/${TRACE_ID}/spans/f3-2/io`]);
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
  await expect(passo(page, "Falhou: npm test")).toHaveAttribute("data-escolhido", "true");
  await page.getByRole("button", { name: "Ir ao próximo erro" }).click();
  await expect(passo(page, "Falhou: npm run build")).toHaveAttribute("data-escolhido", "true");
  await page.getByRole("button", { name: "Ir ao próximo erro" }).click();
  await expect(passo(page, "Falhou: npm test")).toHaveAttribute("data-escolhido", "true");
});

test("TNO-9: a busca acha pela frase, pelo arquivo e pela pasta", async ({ page, start }) => {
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
  await expect(page.getByTestId("passo").first()).toBeVisible();
});

test("TNO-10: 'Entrada' e 'Saída' mostram os dois blocos do passo; o texto sai literal, com quebra de linha de verdade, sem <img>, sem escapes e com negrito, título e código", async ({ page, start }) => {
  const app = await start();
  // o segredo não entra aqui: a prova dele é o TP-3 de trace-painel-io, com o marcador real do servidor
  await cena(page, {
    io: (passo) => (passo === "m1"
      ? { kind: "modelo", input: [msg("user", 'Veja <img src=x onerror=window.__xss=1> e </script>.\\nLinha dois com \\"aspas\\".')], output: [msg("assistant", "**Negrito** e `codigo`\n\n## Título\nlinha final")] }
      : { kind: "modelo", input: [], output: [] }),
  });
  await page.goto(pagina(app));
  await abrir(page, "Vou montar a vitrine 1", "Entrada", "Saída");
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
  const alto = async () => (await entregou.getByTestId("bloco-texto").boundingBox())!.height;
  // 20 linhas de 20 px
  expect(await alto()).toBeLessThanOrEqual(400);
  await ver.click();
  expect(await alto()).toBeGreaterThan(400);
  await entregou.getByRole("button", { name: "Mostrar menos" }).click();
  await expect(ver).toBeVisible();
});

test("TNO-12: 'Baixar JSON' existe na página e em cada passo; o arquivo da página tem o nome do trace", async ({ page, start }) => {
  const app = await start();
  await cena(page, { json: { trace, passos: [{ id: "m1", recebeu: RECEBEU, respondeu: ENTREGOU }] } });
  await page.goto(pagina(app));
  const baixar = page.getByRole("link", { name: "Baixar JSON" }).first();
  await expect(baixar).toHaveAttribute("href", `/api/traces/${TRACE_ID}/json`);
  await abrir(page, "Vou montar a vitrine 1", "Entrada", "Metadados");
  await expect(painel(page).getByRole("link", { name: "Baixar JSON" })).toHaveAttribute("href", /\/api\/traces\/9800\/json\?passo=m1$/);
  const [arquivo] = await Promise.all([page.waitForEvent("download"), baixar.click()]);
  expect(arquivo.suggestedFilename()).toBe(`trace-${TRACE_ID}.json`);
});

test("TNO-13: o endereço guarda o passo (?span=); recarregar volta ao mesmo passo; um passo que não existe não escolhe nenhum", async ({ page, start }) => {
  const app = await start();
  await cena(page);
  await page.goto(pagina(app));
  await abrir(page, "Vou montar a vitrine 2", "Entrada");
  await expect(page).toHaveURL(new RegExp(`/traces/${TRACE_ID}\\?span=m2$`));
  await page.reload();
  await expect(escolhido(page)).toContainText("Vou montar a vitrine 2");
  await expect(escolhido(page).getByTestId("painel")).toContainText("Entrada do passo m2");
  await page.goto(app.url(`/traces/${TRACE_ID}?span=nao-existe`));
  await expect(page.getByTestId("passo").first()).toBeVisible();
  await expect(escolhido(page)).toHaveCount(0);
});

test("TNO-14: falha do /io mostra a frase no painel e a lista continua; o passo lento não escreve no painel de outro", async ({ page, start }) => {
  const app = await start();
  await cena(page, { io: (passo) => (passo === "m2" ? "falha" : { kind: "modelo", input: [msg("user", "Entrada do passo rápido")], output: [] }) });
  await page.route(`**/api/runs/${TRACE_ID}/spans/m1/io`, async (route) => {
    await new Promise((r) => setTimeout(r, 1_500));
    await route.fulfill({ json: { kind: "modelo", input: [msg("user", "Entrada do passo LENTO")], output: [] } });
  });
  await page.goto(pagina(app));
  const painelDe = (n: number) => passo(page, `Vou montar a vitrine ${n}`).getByTestId("painel");
  await abrir(page, "Vou montar a vitrine 2", "Entrada");
  await expect(painelDe(2).getByRole("alert")).toContainText("Não foi possível ler a entrada e a saída deste passo.");
  await abrir(page, "Vou montar a vitrine 1", "Entrada");
  await abrir(page, "Vou montar a vitrine 3", "Entrada");
  await expect(painelDe(3)).toContainText("Entrada do passo rápido");
  await page.waitForTimeout(2_000);
  await expect(painelDe(3)).not.toContainText("LENTO");
  await expect(painelDe(1)).toContainText("LENTO");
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

test("TNO-17: 'Argumentos · JSON' e 'Dados brutos · JSON' ficam fechados em botões com o tamanho; abrir mostra o conteúdo", async ({ page, start }) => {
  const app = await start();
  await cena(page, {
    io: (passo) => (passo === "f1-1" ? { kind: "ferramenta", input: [msg("tool_call", '{"command":"ls"}', { name: "Read" })], output: [msg("tool", "item-1-1 lido")] } : io(passo)),
  });
  await page.goto(pagina(app));
  const primeira = page.locator('[data-testid="passo"][data-nivel="1"]').first();
  await primeira.getByRole("button", { name: "Entrada", exact: true }).click();
  await primeira.getByRole("button", { name: "Metadados", exact: true }).click();
  const argumentos = page.getByRole("button", { name: /^Argumentos · JSON · \d+ caracteres$/ });
  await expect(argumentos).toBeVisible();
  await expect(page.getByRole("button", { name: /^Dados brutos · JSON · \d+ caracteres$/ })).toBeVisible();
  await expect(page.locator('pre[data-formato="json"]')).toHaveCount(0);
  await argumentos.click();
  await expect(page.locator('pre[data-formato="json"]')).toContainText('"command"');
});
