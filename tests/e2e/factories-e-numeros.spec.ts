// Tarefa 243, folha factories-e-numeros: a aba Factories e a Ingestão levam o nome para a faixa (um h1 só), e o número de cada cartão cabe numa linha.
// Servidor de prova com OBS_FACTORIES (como comFactories na folha 1): Padaria declara o repositório f-tree das fixtures.
// Factories e números: só nomes inventados. Cada número tem a conta ao lado.
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Page } from "@playwright/test";
import { expect, test } from "./app";
import { FACTORIES } from "./agile-epicos-cena";

// 1440 × 900: a 1280 o botão de idioma some da barra, e a faixa tem de estar à vista
test.use({ viewport: { width: 1440, height: 900 } });

/** 40 px: a altura da faixa (B-4). Um título nela tem `y` menor que isso. */
const FAIXA_PX = 40;
/** 64 letras: o tamanho da entrada malformada da Ingestão (AS-12). */
const LETRAS_DEMAIS = 64;
/** 24 px: uma linha de número de 16 px com entrelinha 1,5 (R-19, B-5). */
const LINHA_PX = 26;
/** O número de concluídas que o teste põe no cartão: 1.234 (B-5). */
const CONCLUIDAS = 1234;

const DECLARADAS = FACTORIES.filter((f) => f.id !== "sem-factory").map((f) => ({ ...f, repo: f.id === "padaria" ? "f-tree" : `repo-${f.id}` }));
const nomeDe = (id: string) => FACTORIES.find((f) => f.id === id)!.nome;

/** factories.yaml com as seis factories inventadas, por OBS_FACTORIES (o padrão de comFactories da folha 1). */
function fabricas(): string {
  const dir = mkdtempSync(join(tmpdir(), "obs-servidor-"));
  const arquivo = join(dir, "factories.yaml");
  writeFileSync(arquivo, DECLARADAS.map((f) => `- id: ${f.id}\n  nome: ${f.nome}\n  resumo: Inventada.\n  repos: [${f.repo}]\n`).join(""));
  return arquivo;
}

const seta = (page: Page) => page.getByTestId("faixa-seta");
const opcao = (page: Page, id: string) => page.locator(`[data-testid="faixa-lista"] [role="option"][data-id="${id}"]`);

/** O número escrito na linha (faixa-numero), com a lista aberta; fecha com Esc. */
async function numeroDe(page: Page, id: string): Promise<number> {
  await seta(page).click();
  const texto = await opcao(page, id).getByTestId("faixa-numero").innerText();
  await page.keyboard.press("Escape");
  return Number(texto.replace(/\D/g, ""));
}

/** Texto com os espaços juntos: a lista da Ingestão tem quebras que o innerText traz e o textContent não. */
const normal = (t: string | null) => (t ?? "").replace(/\s+/g, " ").trim();

/** Troca todo campo `concluidas` do JSON por `n`, em qualquer nível: a conta do cartão é a mesma que a tela lê. */
const comConcluidas = (v: unknown, n: number): unknown =>
  Array.isArray(v)
    ? v.map((x) => comConcluidas(x, n))
    : v && typeof v === "object"
      ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, k === "concluidas" ? n : comConcluidas(x, n)]))
      : v;

// AS-8 (B-4, R-3): a aba Factories e a Ingestão têm um h1 só, o nome da aba, dentro da faixa; a página de uma factory mantém o seu h1.
test("AS-8 (B-4, R-3): Factories e Ingestão têm um h1 só, o nome da aba, dentro da faixa; a página de uma factory mantém o nome dela", async ({ page, start }) => {
  const app = await start({ env: { OBS_FACTORIES: fabricas() } });
  for (const [caminho, titulo] of [
    ["/factories", "Factories"],
    ["/ingestao", "Ingestão"],
  ] as const) {
    await page.goto(app.url(caminho));
    const h1 = page.getByRole("heading", { level: 1 });
    await expect(page.getByTestId("faixa").getByRole("heading", { level: 1 }), `${caminho}: o h1 é o da faixa`).toHaveCount(1);
    await expect(h1, caminho).toHaveCount(1);
    await expect(h1, caminho).toHaveText(titulo);
    const faixa = (await page.getByTestId("faixa").boundingBox())!;
    const topo = (await h1.boundingBox())!.y - faixa.y;
    expect(topo, `${caminho}: o título está no alto da faixa`).toBeGreaterThanOrEqual(0);
    expect(topo, `${caminho}: o título está no alto da faixa`).toBeLessThan(FAIXA_PX);
  }
  await page.goto(app.url("/factories/padaria"));
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(nomeDe("padaria").replace(/^Factory /, ""));
});

// AS-9 (B-5, R-19, D8): o número de cada cartão de factory fica numa linha, em 1272, 984 e 390 px, com 1.234 concluídas.
test("AS-9 (B-5, R-19, D8): na aba Factories, com 1.234 concluídas, cada número de cartão cabe numa linha de até 26 px", async ({ page, start }) => {
  const app = await start({ env: { OBS_FACTORIES: fabricas() } });
  // a resposta do servidor de prova é lida antes da página abrir: o pedido da tela não depende do servidor no meio do teste
  const cartoes = comConcluidas(await app.json("/api/factories"), CONCLUIDAS);
  await page.route(/\/api\/factories(\?|$)/, (rota) => rota.fulfill({ json: cartoes }));
  for (const largura of [1272, 984, 390]) {
    await page.setViewportSize({ width: largura, height: 800 });
    await page.goto(app.url("/factories"));
    await expect(page.locator(".factory-numeros dd").first()).toBeVisible();
    // conta: número de 20 px com linha de 26 px (desenho da 324); o `dd` de `.factory-numeros` tem uma linha só
    const alturas = await page.locator(".factory-numeros dd").evaluateAll((els) => els.map((e) => e.getBoundingClientRect().height));
    expect(alturas.length, `${largura} px: há números`).toBeGreaterThan(0);
    for (const h of alturas) expect(h, `${largura} px`).toBeLessThanOrEqual(LINHA_PX);
    const cabe = await page.locator(".factory-numeros").evaluateAll((els) => els.every((e) => e.scrollWidth <= e.clientWidth));
    expect(cabe, `${largura} px: nada passa do cartão`).toBe(true);
  }
});

// AS-12 (B-6, R-9): na Ingestão, a leitura vale para todas as factories e a factory do endereço não muda nada; entrada com 64 letras é ignorada.
test("AS-12 (B-6, R-9): na Ingestão, a factory no endereço não muda a leitura, e a faixa diz que vale para todas", async ({ page, start }) => {
  const app = await start({ env: { OBS_FACTORIES: fabricas() } });
  await page.goto(app.url("/ingestao"));
  const semFactory = normal(await page.getByTestId("fontes-lista").textContent());
  await page.goto(app.url("/ingestao?factory=padaria"));
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Ingestão");
  await expect(page.getByText("A leitura vale para todas as factories.")).toBeVisible();
  await expect(page.getByTestId("fontes-lista")).toHaveText(semFactory);
  await page.goto(app.url(`/ingestao?factory=${"a".repeat(LETRAS_DEMAIS)}`));
  await expect(page.getByTestId("fontes-lista")).toHaveText(semFactory);
});

// AS-16 (B-7, anexo B): na aba Factories, a linha de cada factory é o número do cartão (concluidas); Todas é a soma.
test("AS-16 (B-7, anexo B): na aba Factories, o número de cada linha é o concluidas do cartão, e Todas é a soma", async ({ page, start }) => {
  const app = await start({ env: { OBS_FACTORIES: fabricas() } });
  const resposta = await app.json("/api/factories");
  const todas = [...resposta.factories, resposta.sem];
  await page.goto(app.url("/factories"));
  await expect(seta(page)).toBeVisible();
  for (const f of todas) expect(await numeroDe(page, f.id), f.id).toBe(f.concluidas);
  expect(await numeroDe(page, "todas")).toBe(todas.reduce((s: number, f: any) => s + f.concluidas, 0));
});

test("AS-18: o nome escolhido aparece uma vez na faixa em Factories e nas outras abas, a 390 e 1272 px", async ({ page, start }) => {
  const app = await start({ env: { OBS_FACTORIES: fabricas() } });
  await page.route("**/api/caminho?*", (r) => r.fulfill({ json: { passos: [{ tipo: "factory", nome: nomeDe("padaria"), href: "/factories/padaria" }], abas: null } }));

  for (const largura of [390, 1272]) {
    await page.setViewportSize({ width: largura, height: 649 });
    for (const rota of [
      "/factories/padaria",
      "/?factory=padaria",
      "/agile?factory=padaria",
      "/tarefas?factory=padaria",
      "/execucoes?factory=padaria",
      "/traces?factory=padaria",
      "/desempenho?factory=padaria",
      "/finops?factory=padaria",
      "/tokenomics?factory=padaria",
    ]) {
      await page.goto(app.url(rota));
      const faixa = page.getByTestId("faixa");
      await expect(faixa.getByTestId("faixa-nome"), `${largura}: ${rota}`).toHaveText(nomeDe("padaria"));
      await expect(faixa.getByText(nomeDe("padaria"), { exact: true }), `${largura}: ${rota} não repete o nome`).toHaveCount(1);
      const cabe = await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
      expect(cabe, `${largura}: ${rota} sem rolagem horizontal`).toBe(true);
      if (rota === "/factories/padaria") {
        await expect(page.getByRole("heading", { name: "Padaria", exact: true })).toBeVisible();
        await page.screenshot({ path: `/tmp/painel-v1-factories-${largura}.png` });
      }
    }
  }
});
