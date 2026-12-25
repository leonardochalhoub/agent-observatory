// Sprints (tarefa 302), no navegador de teste contra o servidor de produção. Dados inventados ("Loja Aurora").
// Cada caso põe OBS_AGILE numa pasta nova, com a factory inventada: nada vai para a pasta real da Factory.
import { createHash } from "node:crypto";
import { existsSync, mkdtempSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "./app";

test.use({ timezoneId: "America/Sao_Paulo" });
test.describe.configure({ timeout: 240_000 });
expect.configure({ timeout: 15_000 });

const FABRICA = "loja-aurora";
/** 22/12/2026 15:00 em São Paulo: Sprint 26, de 14/12 a 25/12 (CAL-2). */
const AGORA = "2026-12-22T15:00:00-03:00";
const FECHAR = "Fechar a sprint";
const INICIAR = "Iniciar a Sprint 26";

/** Pasta nova do registro, com a factory inventada. */
function registro(): string {
  const dir = mkdtempSync(join(tmpdir(), "sprints-e2e-"));
  writeFileSync(join(dir, "factory.jsonl"), JSON.stringify({ tipo: "factory", id: FABRICA, sigla: "LAU" }) + "\n");
  return dir;
}
/** Registro e estimativas na pasta do caso: sem a segunda, o servidor lê as estimativas da Factory da máquina. */
const ambiente = (dir: string) => ({ OBS_AGILE: dir, FABRICA_DESEMPENHO_DIR: dir, OBS_NOW: AGORA });
const linhas = (dir: string): string[] => (existsSync(join(dir, "sprints.jsonl")) ? readFileSync(join(dir, "sprints.jsonl"), "utf8").split("\n").filter(Boolean) : []);

/** Caminho e hash de cada arquivo da pasta: fontes e banco do painel não podem mudar com iniciar ou fechar. */
function assinatura(dir: string): string {
  return readdirSync(dir, { recursive: true })
    .map(String)
    // o stub anota em bin/orca.log cada chamada, inclusive as leituras periódicas: conferido à parte, só com leituras
    .filter((p) => statSync(join(dir, p)).isFile() && !p.endsWith("orca.log"))
    .sort()
    .map((p) => `${p}:${createHash("sha256").update(readFileSync(join(dir, p))).digest("hex")}`)
    .join("\n");
}

const pedido = (app: { origin: string; url: (p: string) => string }, page: { request: any }, rota: string, corpo: object) =>
  page.request.post(app.url(rota), { headers: { origin: app.origin, "content-type": "application/json" }, data: corpo });

// S-1 (B-2, B-9): a barra mostra a Sprint 26, de 14/12 a 25/12, com o botão Iniciar, na ordem da amostra.
test("S-1 B-2 a barra mostra a Sprint 26, de 14/12 a 25/12, e o botão Iniciar na ordem da amostra", async ({ page, start }) => {
  const dir = registro();
  const app = await start({ env: ambiente(dir) });
  await page.setViewportSize({ width: 1272, height: 649 });
  await page.goto(app.url(`/agile?factory=${FABRICA}`));
  const barra = page.getByTestId("sprint-barra");
  await expect(barra).toContainText("Sprint 26");
  await expect(barra).toContainText("14/12 – 25/12");
  await expect(barra.getByRole("button", { name: INICIAR })).toBeVisible();
  // título, datas, estado e botão em ordem de leitura: cada um à direita do anterior na mesma linha, ou abaixo dele
  const caixas: { x: number; y: number }[] = [];
  for (const texto of ["Sprint 26", "14/12 – 25/12", "Planejada", INICIAR]) { const b = (await barra.getByText(texto, { exact: false }).first().boundingBox())!; caixas.push({ x: b.x, y: b.y + b.height / 2 }); }
  for (let i = 1; i < caixas.length; i++) {
    const [a, b] = [caixas[i - 1]!, caixas[i]!];
    expect(Math.abs(b.y - a.y) < 12 ? b.x > a.x : b.y > a.y, `item ${i} fora da ordem`).toBe(true);
  }
  // antes de iniciar, nada foi gravado
  expect(linhas(dir)).toHaveLength(0);
});

// S-2 (B-3, A-2): Iniciar grava uma vez; o botão vira Fechar a sprint; um segundo início é recusado pelo servidor.
test("S-2 B-3 A-2 Iniciar grava uma vez, o botão vira Fechar a sprint, e outro início é recusado", async ({ page, start }) => {
  const dir = registro();
  const app = await start({ env: ambiente(dir) });
  await page.setViewportSize({ width: 1272, height: 649 });
  await page.goto(app.url(`/agile?factory=${FABRICA}`));
  await page.getByRole("button", { name: INICIAR }).click();
  await expect(page.getByRole("button", { name: FECHAR })).toBeVisible();
  await expect(page.getByTestId("sprint-barra").getByRole("status")).toContainText("Sprint 26 iniciada");
  // sem a tela: o servidor recusa com 409 e não grava de novo; origem de outro site leva 403
  expect((await pedido(app, page, "/api/agile/sprints", { acao: "iniciar", factory: FABRICA })).status()).toBe(409);
  const deOutroSite = await page.request.post(app.url("/api/agile/sprints"), { headers: { origin: "http://evil.example", "content-type": "application/json" }, data: { acao: "iniciar", factory: FABRICA } });
  expect(deOutroSite.status()).toBe(403);
  expect(linhas(dir)).toHaveLength(1);
  // dia e hora da gravação: o instante do relógio de teste (15:00 de São Paulo é 18:00 UTC)
  expect(JSON.parse(linhas(dir)[0]!)).toMatchObject({ tipo: "sprint-iniciou", factory: FABRICA, ano: 2026, numero: 26, em: "2026-12-22T18:00:00.000Z" });
});

// Histórias do caso: a fixture do harness não tem nenhuma (o stub de Orca não responde `bot item list`). O `prepare` troca `bin/orca`
// por um stub que responde a lista do bot-a com três itens: 101 concluída, 102 e 103 planejadas. O bot-b responde lista vazia: sem ela, a leitura
// falha para o conjunto (`itensDosBots` devolve `undefined`) e nenhuma história chega. Os pontos vêm do registro: 3, 5 e 2.
const PONTOS: Record<number, number> = { 101: 3, 102: 5, 103: 2 };
function estoqueDeTarefas(dir: string): void {
  const orca = join(dir, "bin", "orca");
  const cria = (numero: number, titulo: string, status: string, fechada: string | null) => ({
    uid: `item-${numero}`, number: numero, title: titulo, status, createdAt: "2026-12-15T12:00:00Z", updatedAt: "2026-12-20T12:00:00Z", closedAt: fechada, links: [],
  });
  const itens = [cria(101, "Vitrine no ar", "done", "2026-12-20T12:00:00Z"), cria(102, "Carrinho", "ready", null), cria(103, "Frete", "ready", null)];
  const corpo = readFileSync(orca, "utf8").replace(
    'else if (cmd === "worktree ps --json")',
    `else if (cmd === "bot item list --bot bot-a --all --json --limit 100") out({ items: ${JSON.stringify(itens)}, nextCursor: null });\nelse if (cmd === "bot item list --bot bot-b --all --json --limit 100") out({ items: [], nextCursor: null });\nelse if (cmd === "worktree ps --json")`,
  );
  writeFileSync(orca, corpo);
}

// S-3 (B-3, B-4, B-5, B-6, A-3, A-4): Fechar abre a revisão com a frase de pontos; a 102 vai ao backlog e a frase muda; depois de recarregar, a revisão continua lá, só para ler.
test("S-3 B-3 B-4 B-5 B-6 Fechar abre a revisão com a conta de pontos, a 102 vai ao backlog, e a revisão fica consultável", async ({ page, start }) => {
  const dir = registro();
  const app = await start({ env: ambiente(dir), prepare: estoqueDeTarefas });
  // B-7: a fonte (Orca e banco do painel) fica igual do começo ao fim do caso
  const fontesAntes = assinatura(app.dir);
  const historias = (await app.json("/api/agile")).historias as { numero: number; factory: string; coluna: string | null }[];
  const ativas = historias.filter((h) => h.coluna !== null);
  const feitas = ativas.filter((h) => h.coluna === "concluida");
  const naoFeitas = ativas.filter((h) => h.coluna !== "concluida");
  // o caso precisa de uma feita e de duas não terminadas, todas na mesma factory (a que o servidor põe nas tarefas sem épico)
  expect(feitas.map((h) => h.numero)).toEqual([101]);
  expect(naoFeitas.map((h) => h.numero).sort()).toEqual([102, 103]);
  const F = ativas[0]!.factory;
  // o registro passa a declarar essa factory e os pontos das três histórias (só leitura da tela; o teste grava na pasta temporária)
  writeFileSync(join(dir, "factory.jsonl"), [{ tipo: "factory", id: F, sigla: "SEM" }, ...Object.entries(PONTOS).map(([n, p]) => ({ tipo: "historia", numero: Number(n), epico: null, pontos: p, origem: "estimado" }))].map((o) => JSON.stringify(o)).join("\n") + "\n");
  // R-4 (escala-do-dono): sem valor do dono, o nosso não sai na árvore nem no fechamento. A conta continua a mesma (3, 5 e 2)
  // porque o dono dá esses mesmos valores, na escala atual ("fib"): 3 + 5 + 2 = 10 pontos, como antes.
  writeFileSync(join(dir, "painel.jsonl"), Object.entries(PONTOS).map(([n, p], i) => JSON.stringify({ v: 1, id: `00000000-0000-4000-8000-${String(i + 1).padStart(12, "0")}`, em: "2026-12-24T17:30:00.000Z", quem: "dono", tipo: "pontos", tarefa: Number(n), valor: p, escala: "fib", antes: null, depois: p }) + "\n").join(""));
  // a = pontos das feitas (3), b = de todas (10), c = das não terminadas que seguem para a Sprint 27 (5 + 2 = 7)
  await page.setViewportSize({ width: 1272, height: 649 });
  await page.goto(app.url(`/agile?factory=${F}`));
  await page.getByRole("button", { name: INICIAR }).click();
  await page.getByRole("button", { name: FECHAR }).click();
  const gaveta = page.getByRole("dialog");
  await expect(gaveta.getByRole("heading", { name: "Revisão do fechamento" })).toBeVisible();
  await expect(gaveta).toContainText("3 pts prontos de 10. 7 pts seguem adiante.");
  await expect(gaveta).toContainText("Feitas (1)");
  await expect(gaveta).toContainText("Não terminadas (2): para onde vão?");
  // A-3: as duas vêm marcadas para a Sprint 27; a 102 (5 pts) vai para o backlog, e a frase passa a dizer 2 pts
  for (const n of [102, 103]) await expect(gaveta.getByRole("combobox", { name: `OBS-${n}` })).toHaveValue("27");
  await gaveta.getByRole("combobox", { name: "OBS-102" }).selectOption({ label: "Voltar ao backlog" });
  await expect(gaveta).toContainText("3 pts prontos de 10. 2 pts seguem adiante.");
  await gaveta.getByRole("button", { name: "Fechar a Sprint 26" }).click();
  await expect(page.getByTestId("sprint-barra").getByRole("status")).toContainText("Sprint 26 fechada. Passaram adiante: 1");
  await expect(page.getByRole("button", { name: "Iniciar a Sprint 27" })).toBeVisible();
  // B-6: depois de recarregar, a revisão guardada abre como ficou, com a mesma frase e sem caixas de escolha
  await page.reload();
  await page.getByRole("button", { name: "Revisão da Sprint 26" }).click();
  await expect(page.getByRole("dialog")).toContainText("3 pts prontos de 10. 2 pts seguem adiante.");
  await expect(page.getByRole("dialog").getByRole("combobox")).toHaveCount(0);
  expect(linhas(dir)).toHaveLength(2);
  expect(assinatura(app.dir)).toBe(fontesAntes);
  const chamadas = readFileSync(join(app.dir, "bin", "orca.log"), "utf8").split("\n").filter(Boolean).map((l) => (JSON.parse(l) as string[]).join(" "));
  expect(chamadas.filter((c) => !/^(bot list|bot chats|bot item list|worktree ps|repo list) /.test(c))).toEqual([]);
});

// S-4 (B-8): tudo pelo teclado. Enter inicia, Enter abre a revisão, Esc fecha e devolve o foco ao botão.
test("S-4 B-8 tudo se faz pelo teclado: Enter inicia e abre a revisão, Esc fecha e devolve o foco", async ({ page, start }) => {
  const app = await start({ env: ambiente(registro()) });
  await page.setViewportSize({ width: 1272, height: 649 });
  await page.goto(app.url(`/agile?factory=${FABRICA}`));
  await page.getByRole("button", { name: INICIAR }).focus();
  await page.keyboard.press("Enter");
  // o foco fica no botão principal, que agora é Fechar a sprint
  await expect(page.getByRole("button", { name: FECHAR })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(page.getByRole("button", { name: FECHAR })).toBeFocused();
});

// S-5 (B-8, A-6): nos três idiomas, nos dois temas e nas duas medidas, nada rola para o lado; no desktop o rodapé fica dentro dos 649 px.
test("S-5 B-8 A-6 três idiomas, dois temas, 1272 × 649 e 390 × 844: nada rola para o lado e o rodapé cabe", async ({ page, start }) => {
  const app = await start({ env: ambiente(registro()) });
  for (const [largura, altura] of [
    [1272, 649],
    [390, 844],
  ] as const) {
    await page.setViewportSize({ width: largura, height: altura });
    for (const idioma of ["pt", "es", "en"]) {
      for (const tema of ["light", "dark"]) {
        // idioma e tema pelo mesmo caminho que tests/e2e/idioma-seletor.spec.ts usa
        await page.goto(app.url(`/agile?factory=${FABRICA}&lang=${idioma}&theme=${tema}`));
        await expect(page.getByTestId("sprint-barra")).toBeVisible();
        const sobra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        expect(sobra, `${largura}x${altura} ${idioma} ${tema}`).toBeLessThanOrEqual(0);
        if (largura === 1272) {
          // o esqueleto da carga é mais alto que a página pronta: espera assentar
          await expect.poll(async () => { const r = (await page.getByRole("contentinfo").boundingBox())!; return r.y + r.height; }).toBeLessThanOrEqual(altura);
        }
      }
    }
  }
});

// S-6 (B-8, A-6): com as histórias e os controles da tela real, o botão Iniciar cabe inteiro na janela e na barra, e nada rola para o lado.
// Dados do `estoqueDeTarefas` (três histórias): a busca, a medida e "Abrir todos" só aparecem com histórias.
test("S-6 B-8 A-6 com histórias e controles da tela real, Iniciar cabe inteiro na janela e na barra", async ({ page, start }) => {
  const app = await start({ env: { OBS_AGILE: registro(), OBS_NOW: AGORA }, prepare: estoqueDeTarefas });
  for (const [largura, altura] of [
    [984, 662],
    [1248, 790],
    [1272, 649],
    [390, 844],
  ] as const) {
    const rotulo = `${largura}x${altura}`;
    await page.setViewportSize({ width: largura, height: altura });
    await page.goto(app.url(`/agile?factory=${FABRICA}`));
    const barra = page.getByTestId("sprint-barra");
    const botao = barra.getByRole("button", { name: INICIAR });
    await expect(botao, rotulo).toBeVisible();
    await expect(page.getByPlaceholder("Buscar épico ou história"), rotulo).toBeVisible();
    await expect(page.getByRole("group", { name: "O que as barras medem" }), rotulo).toBeVisible();
    await expect(page.getByRole("button", { name: "Abrir todos" }), rotulo).toBeVisible();
    const caixa = (await botao.boundingBox())!;
    const caixaBarra = (await barra.boundingBox())!;
    expect(caixa.x, rotulo).toBeGreaterThanOrEqual(0);
    expect(caixa.x + caixa.width, rotulo).toBeLessThanOrEqual(largura);
    expect(caixa.y + caixa.height, rotulo).toBeLessThanOrEqual(altura);
    expect(caixa.x + caixa.width, `${rotulo} botão fora da barra`).toBeLessThanOrEqual(caixaBarra.x + caixaBarra.width);
    expect(caixa.y + caixa.height, `${rotulo} botão abaixo da barra`).toBeLessThanOrEqual(caixaBarra.y + caixaBarra.height);
    expect(await barra.evaluate((e) => e.scrollWidth - e.clientWidth), `${rotulo} barra corta`).toBeLessThanOrEqual(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `${rotulo} rola para o lado`).toBeLessThanOrEqual(0);
    if (largura === 1272) {
      // o esqueleto da carga é mais alto que a página pronta: espera assentar
      await expect.poll(async () => { const r = (await page.getByRole("contentinfo").boundingBox())!; return r.y + r.height; }).toBeLessThanOrEqual(altura);
    }
  }
});

// S-7 (B-8, R-2): /agile sem `?factory=`, com o registro padrão do harness e histórias, 1272 × 649: a página cabe, o botão inteiro aparece e a barra diz a factory.
test("S-7 B-8 R-2 /agile sem factory, 1272 × 649, com as seis factories: a página cabe e a barra diz a factory", async ({ page, start }) => {
  const dir = registro();
  // a primeira factory do registro é a das três histórias (tarefa sem épico cai em "sem-factory"), como na tela real
  writeFileSync(join(dir, "factory.jsonl"), JSON.stringify({ tipo: "factory", id: "sem-factory", sigla: "SEM" }) + "\n");
  const app = await start({ env: ambiente(dir), prepare: estoqueDeTarefas });
  await page.setViewportSize({ width: 1272, height: 649 });
  await page.goto(app.url("/agile"));
  const barra = page.getByTestId("sprint-barra");
  await expect(barra).toBeVisible();
  await expect(barra.getByTestId("sprint-factory")).toHaveText("Sem factory");
  await expect(page.locator(".agile-factory-cab").first()).toBeVisible();
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollHeight), { timeout: 15_000 }).toBeLessThanOrEqual(649);
  const botao = barra.getByRole("button", { name: /Iniciar a Sprint|Fechar a sprint/ });
  await expect(botao).toBeVisible();
  const caixa = (await botao.boundingBox())!;
  expect(caixa.x + caixa.width, "botão fora da janela").toBeLessThanOrEqual(1272);
  expect(caixa.y + caixa.height, "botão abaixo da janela").toBeLessThanOrEqual(649);
});
