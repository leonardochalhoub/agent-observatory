// F297 vigia-olho (folha 2): o olho do Vigia em cima do quadro, o custo ao lado e a dica. Dados inventados ("Loja Aurora").
// A pasta do Vigia é sempre uma temporária por teste (`FABRICA_VIGIA_DIR`), nunca a do dono. O Vigia usa o relógio real
// (OBS_NOW não vale para ele), então a batida dos arquivos é escrita a partir de agora.
import { existsSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Page } from "@playwright/test";
import { expect, test } from "./app";
import { cena, quadroFalso } from "./dashboard-cena";

/** `estado.json` como o agente escreve; `atras` é quantos ms antes de agora a batida foi escrita. */
const estado = (valor: string, atras = 0) => ({
  estado: valor,
  desde: "2026-12-24T19:00:00.000Z",
  batida: new Date(Date.now() - atras).toISOString(),
  ultima_acao: "Loja Aurora: tarefa 12 lida",
  custo_hoje: 0.031,
  custo_hora: 0.047,
});
const pasta = () => mkdtempSync(join(tmpdir(), "vigia-tela-"));
const escreve = (dir: string, nome: string, corpo: unknown) => writeFileSync(join(dir, nome), JSON.stringify(corpo));
// a tela muda antes de o arquivo existir: sem ele, devolve vazio para o expect.poll tentar de novo
const lido = (dir: string) => (existsSync(join(dir, "ligado.json")) ? JSON.parse(readFileSync(join(dir, "ligado.json"), "utf8")) : {});
// vagas, CPU e RAM inventadas: sem isto a linha mede a máquina de quem roda e o registro de fila que ela não tem
const comMedidas = (periodo: string) => ({ ...quadroFalso(periodo), vagas: { limite: 7, ocupadas: 4, vazias: [] }, maquina: { cpuPct: 100, ramPct: 99.9, ramTotalGb: 31.3 } });
const olho = (page: Page) => page.getByRole("switch", { name: "Vigia" });
const vigia = (page: Page) => page.getByTestId("vigia");
const titulo = (page: Page) => page.locator(".quadro-cab h2");
/** A linha só se mede assentada: sem conexão, a pílula do quadro ocupa a direita e quebra a linha, com ou sem o Vigia (folha ao-vivo-em-todas: a pílula é o aviso). */
const assentada = async (page: Page) => {
  // tarefa 327: a pílula mora na faixa, não mais no quadro
  await expect(page.locator("[data-testid=faixa] .ao-pilula")).not.toHaveAttribute("data-estado", "sem-conexao");
  await expect(page.getByTestId("quadro")).toHaveAttribute("aria-busy", "false");
};

test("VE-1 (B-1, B-2, B-3, B-7, B-8, B-11): sem arquivo é desligado e nada é criado; os quatro estados; lugar do olho; custo; atualiza sozinho", async ({ page, start }) => {
  await page.setViewportSize({ width: 1272, height: 649 });
  const dir = pasta();
  const app = await start({ env: { FABRICA_VIGIA_DIR: dir } });

  // B-1: pasta vazia é desligado e a leitura não cria nada (0 arquivos antes e depois)
  await page.goto(app.url("/"));
  await expect(vigia(page)).toHaveAttribute("data-estado", "desligado");
  expect(readdirSync(dir), "nada criado").toEqual([]);

  // B-1, B-2: olhando e agindo com batida de agora (0 ms: dentro dos 60 000 ms)
  escreve(dir, "ligado.json", { ligado: true, desde: new Date().toISOString() });
  escreve(dir, "estado.json", estado("olhando"));
  await page.reload();
  await expect(vigia(page)).toHaveAttribute("data-estado", "olhando");
  await expect(olho(page)).toHaveAttribute("aria-checked", "true");
  escreve(dir, "estado.json", estado("agindo"));
  await page.reload();
  await expect(vigia(page)).toHaveAttribute("data-estado", "agindo");
  await assentada(page);

  // B-2: o olho fica logo depois do título, na mesma faixa vertical (centros a até 8 px um do outro)
  const h2 = (await titulo(page).boundingBox())!;
  const o = (await olho(page).boundingBox())!;
  expect(Math.abs(o.y + o.height / 2 - (h2.y + h2.height / 2)), "mesma faixa").toBeLessThanOrEqual(8);
  expect(o.x, "depois do título").toBeGreaterThanOrEqual(h2.x + h2.width);

  // B-11: a linha do título segue com 32 px; o alvo do olho é de 32 × 32 no computador (o desenho de 24 px cabe dentro)
  const linha = (await page.locator(".quadro-cab").boundingBox())!;
  expect(linha.height, "linha do título 32 px, a altura da pílula").toBeCloseTo(32, 0);
  expect(o.width, "alvo 32 px no computador").toBeCloseTo(32, 0);
  expect(o.height, "alvo 32 px no computador").toBeCloseTo(32, 0);

  // B-7: custo com sinal, em pt. 0,031 → "0,03"; 0,047 → "0,05". O estado gravado acima é "agindo"
  await expect(page.getByTestId("vigia-custo")).toHaveText("≈ US$ 0,03 hoje · ≈ US$ 0,05/h");
  await expect(page.getByTestId("vigia-modelo")).toHaveText("modelo sem dado");

  // B-8 e B-1: batida de 61 000 ms atrás passa dos 60 000 ms: sem sinal, e sem "por hora"
  escreve(dir, "ligado.json", { ligado: true, desde: new Date(Date.now() - 120_000).toISOString() });
  escreve(dir, "estado.json", estado("agindo", 61_000));
  await page.reload();
  await expect(vigia(page)).toHaveAttribute("data-estado", "sem-sinal");
  await expect(page.getByTestId("vigia-custo")).not.toContainText("/h");

  // B-3: com a tela aberta, a troca de estado aparece sozinha em até 60 s (a consulta é a cada 15 s)
  escreve(dir, "estado.json", estado("agindo"));
  await expect(vigia(page)).toHaveAttribute("data-estado", "agindo", { timeout: 60_000 });
});

test("VE-2 (B-4, B-5, B-6): clique desliga na hora e grava; clique religa; dois cliques seguidos deixam o último", async ({ page, start }) => {
  const dir = pasta();
  const app = await start({ env: { FABRICA_VIGIA_DIR: dir } });
  await page.goto(app.url("/"));
  await expect(vigia(page)).toHaveAttribute("data-estado", "desligado");

  // B-5: religa; sem estado.json e recém-ligado o Vigia está ligando, não desligado
  await olho(page).click();
  await expect(vigia(page)).toHaveAttribute("data-estado", "ligando");
  await expect.poll(() => lido(dir).ligado).toBe(true);

  // B-4: desliga; o olho fecha em até 1 000 ms do clique (limite de A-2), e o arquivo grava ligado false
  escreve(dir, "estado.json", estado("olhando"));
  await olho(page).click();
  await expect(vigia(page), "olho fechado em até 1 s").toHaveAttribute("data-estado", "desligado", { timeout: 1_000 });
  await expect.poll(() => lido(dir).ligado).toBe(false);

  // B-6: dois cliques seguidos, sem esperar: liga (1) e desliga (2); o último vale e o arquivo é JSON inteiro
  await olho(page).click();
  await olho(page).click();
  await expect(vigia(page)).toHaveAttribute("data-estado", "desligado", { timeout: 1_000 });
  await expect.poll(() => lido(dir).ligado).toBe(false);
});

test("VE-3 (B-9): se o clique não grava, o olho volta ao que era e diz o erro, sem caminho da pasta", async ({ page, start }) => {
  // a "pasta" é um arquivo comum: criar a pasta do Vigia dentro dele falha de propósito
  const arquivo = join(pasta(), "nao-e-pasta");
  writeFileSync(arquivo, "x");
  const app = await start({ env: { FABRICA_VIGIA_DIR: arquivo } });
  await page.goto(app.url("/"));
  await expect(olho(page)).toHaveAttribute("aria-checked", "false");

  const resposta = page.waitForResponse((r) => r.url().endsWith("/api/vigia") && r.request().method() === "POST");
  await olho(page).click();
  expect((await resposta).status()).toBe(500);

  await expect(olho(page), "voltou ao que era").toHaveAttribute("aria-checked", "false");
  await expect(vigia(page)).toHaveAttribute("data-estado", "desligado");
  await expect(page.getByText("Não foi possível ligar ou desligar o Vigia. Tente de novo.")).toBeVisible();
  const texto = await page.locator("body").innerText();
  expect(texto, "sem caminho da pasta").not.toContain(arquivo);
});

test("VE-4 (B-9, B-10, B-12, B-7, B-11): dica por mouse e teclado com Esc; teclado liga; custo nos três idiomas; 984 e 390 sem mudar a linha", async ({ page, start }) => {
  const dir = pasta();
  const app = await start({ env: { FABRICA_VIGIA_DIR: dir } });
  escreve(dir, "ligado.json", { ligado: true, desde: new Date().toISOString() });
  escreve(dir, "estado.json", estado("olhando"));

  await page.route("**/api/quadro?*", (route) => route.fulfill({ json: comMedidas("semana") }));

  // B-10: botão switch com nome fixo "Vigia", aria-checked, e o custo como descrição
  await page.goto(app.url("/"));
  await expect(olho(page)).toHaveAttribute("aria-checked", "true");
  await expect(olho(page)).toHaveAccessibleDescription(/≈ US\$ 0,03 hoje/);
  await expect(page.getByRole("button", { name: /0,03.*hoje.*sem dado/ })).toBeVisible();

  // B-9: o mouse abre a dica; o cartão continua aberto com o mouse sobre ela; Esc fecha
  await olho(page).hover();
  await expect(page.getByTestId("vigia-cartao")).toBeVisible();
  await expect(page.getByTestId("vigia-cartao")).toContainText("Clique no olho para desligar: o agente e a cobrança param na hora.");
  await page.getByTestId("vigia-cartao").hover();
  await expect(page.getByTestId("vigia-cartao")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("vigia-cartao")).toBeHidden();

  // B-10: pelo teclado, o foco abre a dica; Enter desliga
  await olho(page).focus();
  await expect(page.getByTestId("vigia-cartao")).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(vigia(page)).toHaveAttribute("data-estado", "desligado", { timeout: 1_000 });
  // a tela muda antes da resposta: espera o POST gravar, senão ele apaga o que o teste regrava abaixo
  await expect.poll(() => lido(dir).ligado).toBe(false);

  // B-7: o custo nos três idiomas, com o formato de cada um (0,031 → 0,03; 0,047 → 0,05)
  for (const [idioma, texto] of [
    ["es", "≈ 0,03 US$ hoy · ≈ 0,05 US$/h"],
    ["en", "≈ US$ 0.03 today · ≈ US$ 0.05/h"],
  ] as const) {
    await page.context().addCookies([{ name: "obs-idioma-escolhido", value: idioma, url: app.origin }]);
    // o Enter de antes desligou o Vigia: religa no arquivo, para o custo por hora aparecer
    escreve(dir, "ligado.json", { ligado: true, desde: new Date().toISOString() });
    escreve(dir, "estado.json", estado("olhando"));
    await page.goto(app.url("/"));
    await expect(page.getByTestId("vigia-custo"), idioma).toContainText(texto);
  }

  // B-12: com movimento reduzido, agindo fica parado (a íris não tem animação)
  await page.emulateMedia({ reducedMotion: "reduce" });
  escreve(dir, "estado.json", estado("agindo"));
  await page.reload();
  await expect(vigia(page)).toHaveAttribute("data-estado", "agindo");
  expect(await vigia(page).locator(".iris").evaluate((e) => getComputedStyle(e).animationName)).toBe("none");

  // B-11: a 984 px o Vigia não engorda a linha do título; a 390 px a faixa tem a linha toda e o agente mede 44 px
  for (const [w, h, altura] of [[984, 662, 32], [390, 844, 32]] as const) {
    await page.setViewportSize({ width: w, height: h });
    await assentada(page);
    const linha = (await page.locator(".quadro-cab").boundingBox())!;
    // "não fica mais alta" (R-5): a mesma linha com e sem o Vigia; a 390 px os controles já podem quebrar sem ele
    const sem = await page.locator(".quadro-cab").evaluate((e) => {
      const v = e.querySelector<HTMLElement>('[data-testid="vigia"]')!;
      v.style.display = "none";
      const h = e.getBoundingClientRect().height;
      v.style.display = "";
      return h;
    });
    console.log(`MEDIDA ${w}px com=${linha.height} sem=${sem}`);
    // desde a 0.7.31: até 900 px a faixa (agente em cima, medidas embaixo) ocupa a linha do título
    if (w > 640) expect(linha.height, `${w} px: linha do título`).toBeLessThanOrEqual(sem + 0.5);
    else {
      expect((await page.getByTestId("vigia-faixa").boundingBox())!.width, `${w} px: a faixa tem a linha toda`).toBeCloseTo(linha.width, 0);
      expect((await page.getByTestId("vigia-agente").boundingBox())!.height, `${w} px: linha do Vigia`).toBeCloseTo(44, 0);
    }
    if (w > 900) expect(linha.height).toBeCloseTo(altura, 0);
  }

  // B-11, a 390 px nos três idiomas: o texto do custo cabe na largura (390 px) e a linha do Vigia segue com 44 px
  for (const idioma of ["pt", "es", "en"] as const) {
    await page.context().addCookies([{ name: "obs-idioma-escolhido", value: idioma, url: app.origin }]);
    await page.goto(app.url("/"));
    await expect(vigia(page)).toBeVisible();
    await assentada(page);
    const linha = (await page.locator(".quadro-cab").boundingBox())!;
    expect((await page.getByTestId("vigia-faixa").boundingBox())!.width, `${idioma} 390 px: a faixa tem a linha toda`).toBeCloseTo(linha.width, 0);
    expect((await page.getByTestId("vigia-agente").boundingBox())!.height, `${idioma} 390 px: linha do Vigia`).toBeCloseTo(44, 0);
    const custo = (await page.getByTestId("vigia-custo").boundingBox())!;
    expect(custo.x + custo.width, `${idioma} 390 px: custo dentro da largura`).toBeLessThanOrEqual(390);
    // inteiro, sem reticências: o que o texto mede cabe na caixa que ele tem
    expect(await page.getByTestId("vigia-custo").evaluate((e) => e.scrollWidth - e.clientWidth), `${idioma} 390 px: custo sem corte`).toBeLessThanOrEqual(0);
  }
});

test("VE-5 (B-7, B-11): a 390 px, com o botão de pausa na linha, o custo e o nome do modelo ficam inteiros, lado a lado, num bloco de 44 px ao lado do olho, nos três idiomas", async ({ page, start }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const dir = pasta();
  escreve(dir, "estado.json", estado("olhando"));
  // o nome mais longo: com modelo e temperatura
  writeFileSync(join(dir, "chamadas.jsonl"), `${JSON.stringify({ hora: new Date().toISOString(), modelo: "claude-haiku-5-5", nivel: "medium" })}\n`);
  const app = await start({ env: { FABRICA_VIGIA_DIR: dir } });
  // a cena tem cartão em andamento: a pílula do quadro (a pausa única) está à vista, como com os dados reais
  await cena(page);
  for (const idioma of ["pt", "es", "en"] as const) {
    await page.context().addCookies([{ name: "obs-idioma-escolhido", value: idioma, url: app.origin }]);
    await page.goto(app.url("/"));
    await expect(page.locator("[data-testid=faixa] .ao-vivo > button")).toBeVisible();
    await expect(page.getByTestId("vigia-custo")).toContainText("US$");
    await assentada(page);
    const texto = page.getByTestId("vigia-custo");
    const custo = (await texto.boundingBox())!;
    const o = (await vigia(page).getByRole("switch").boundingBox())!;
    // bloco de 44 px, texto do modelo à direita do custo de hoje, na mesma linha, sem corte (0.7.31)
    const bloco = (await vigia(page).locator(".vg-dados").boundingBox())!;
    const etiqueta = (await page.getByTestId("vigia-modelo").boundingBox())!;
    expect(bloco.height, `${idioma}: bloco de 44 px`).toBeGreaterThanOrEqual(44);
    expect(etiqueta.x, `${idioma}: modelo à direita do custo`).toBeGreaterThanOrEqual(custo.x + custo.width);
    expect(Math.abs(etiqueta.y + etiqueta.height / 2 - (custo.y + custo.height / 2)), `${idioma}: mesma linha`).toBeLessThanOrEqual(1);
    expect(await texto.evaluate((e) => e.scrollWidth - e.clientWidth), `${idioma}: sem corte`).toBeLessThanOrEqual(0);
    expect(custo.x, `${idioma}: à direita do olho`).toBeGreaterThanOrEqual(o.x + 36);
    await expect(page.getByTestId("vigia-modelo")).toContainText("Claude Haiku 5.5");
    expect(etiqueta.x + etiqueta.width, `${idioma}: modelo dentro da largura`).toBeLessThanOrEqual(390);
    expect(await page.getByTestId("vigia-modelo").evaluate((e) => e.scrollWidth - e.clientWidth), `${idioma}: modelo sem corte`).toBeLessThanOrEqual(0);
  }
});
