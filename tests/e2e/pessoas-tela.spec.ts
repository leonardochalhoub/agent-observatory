// Folha pessoas-e-subtarefas-tela (contrato T-20261222-pessoas-e-subtarefas-tela): a visão "Pessoas" da aba Agile e o bloco
// Subtarefas na gaveta da história. Gente e trabalho inventados. A pasta da aba é sempre temporária (OBS_AGILE).
// As rotas de pessoas são as de verdade. A de subtarefas também no GET; o POST é do teste (o servidor só aceita história
// que o quadro dele mostra), confere as chaves do contrato dos dados e grava no subtarefas.jsonl que o GET lê.
import { appendFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Locator, Page } from "@playwright/test";
import { type App, expect, REPO, test } from "./app";
import { resposta } from "./agile-epicos-cena";

test.use({ timezoneId: "America/Sao_Paulo" });
test.describe.configure({ timeout: 120_000 });
expect.configure({ timeout: 10_000 });

const AGORA = new Date("2026-12-24T12:00:00-03:00");
const LONGO = "Conferir o estoque de farinha, fermento e sal antes de prometer a fornada de sábado às oito em ponto";

const PESSOAS = [
  { id: 1, nome: "Ana Prado", papel: "Produto", contato: "ana@exemplo.invalid" },
  { id: 2, nome: "Bruno Lima", papel: "Atendimento", contato: null },
  { id: 3, nome: "Carla Nunes", papel: "Design", contato: "carla@exemplo.invalid" },
];
const sub = (id: number, nome: string, prazo: string | null, pontos: number | null, situacao: string, pessoa: number | null) => ({ id, historia: 12, nome, prazo, pontos, escala: pontos === null ? null : "fib", situacao, pessoa });
// 3 + 2 = 5 pontos somados e uma sem pontos; hoje é 24/12: a 22/12 venceu, a 18/12 está concluída e não vence
const SUBS = [
  sub(1, "Desenhar o aviso da fornada", "2026-12-30", 3, "andamento", 3),
  sub(2, LONGO, "2026-12-22", 2, "planejada", 1),
  sub(3, "Combinar o texto do aviso", null, null, "planejada", null),
  sub(4, "Listar as padarias com aviso", "2026-12-18", null, "concluida", 1),
];

const pastas: string[] = [];
test.afterEach(() => pastas.splice(0).forEach((p) => rmSync(p, { recursive: true, force: true })));

/** A pasta da aba desta rodada, já com pessoas e subtarefas (listas vazias deixam os arquivos ausentes). */
function pasta(pessoas: typeof PESSOAS = PESSOAS, subs: ReturnType<typeof sub>[] = SUBS): string {
  const dir = mkdtempSync(join(tmpdir(), "obs-pessoas-"));
  pastas.push(dir);
  mkdirSync(dir, { recursive: true });
  if (pessoas.length) writeFileSync(join(dir, "pessoas.json"), JSON.stringify({ proximo: pessoas.length + 1, pessoas }) + "\n", { mode: 0o600 });
  if (subs.length) writeFileSync(join(dir, "subtarefas.jsonl"), subs.map((s) => JSON.stringify(s) + "\n").join(""));
  return dir;
}
const arquivo = (dir: string) => (existsSync(join(dir, "pessoas.json")) ? readFileSync(join(dir, "pessoas.json"), "utf8") : "");
const linhas = (dir: string) => readFileSync(join(dir, "subtarefas.jsonl"), "utf8").trim().split("\n").map((l) => JSON.parse(l));

function arvore() {
  const base = resposta();
  return { ...base, historias: base.historias.map((h) => (h.numero === 12 ? { ...h, pontos: { valor: 5, origem: "medido" as const, porque: "trabalho medido", etapas: null } } : h)), ordem: { versao: 1, lista: [] } };
}

/** Sobe o app na pasta `dir` e serve a árvore, a conversa da PAD-12 e o POST de subtarefas. */
async function monta(page: Page, start: (o: { env: Record<string, string> }) => Promise<App>, dir: string) {
  const app = await start({ env: { OBS_AGILE: dir } });
  const corpos: Record<string, unknown>[] = [];
  await page.clock.setFixedTime(AGORA);
  await page.route(/\/api\/agile(\?.*)?$/, (r) => r.fulfill({ json: arvore() }));
  await page.route(/\/api\/agile\/trabalho(\?.*)?$/, (r) => r.fulfill({ json: { passagens: {}, custos: {}, epicos: {} } }));
  await page.route(/\/api\/agile\/sprints(\?.*)?$/, (r) => r.fulfill({ json: { factory: "padaria", aberta: null, proxima: null, revisoes: [], membros: [] } }));
  await page.route(/\/api\/agile\/historias\/\d+(\?.*)?$/, (r) =>
    r.fulfill({
      json: {
        numero: 12, titulo: "Avisar quando a fornada sair", descricao: "Um aviso quando a fornada sai.", prontoQuando: "O aviso aparece na hora.", estado: "in_progress", bot: "Mestre Padeiro",
        criadaEm: "2026-12-23T12:00:00Z", comecouEm: "2026-12-23T12:05:00Z", atualizadaEm: "2026-12-24T14:22:00Z", terminadaEm: null, notaFinal: null, pergunta: null, espera: null, prs: [],
        conversa: { completa: true, comentarios: 0, doDono: 0, acontecimentos: [] },
      },
    }),
  );
  await page.route(/\/api\/agile\/subtarefas(\?.*)?$/, (r) => {
    if (r.request().method() !== "POST") return r.fallback();
    const corpo = r.request().postDataJSON() as Record<string, any>;
    corpos.push(corpo);
    const { acao, ...dados } = corpo;
    const chaves = Object.keys(dados).sort().join();
    const atual = dados.id ? [...linhas(dir)].reverse().find((s) => s.id === dados.id) : null;
    const criar = acao === "criar" && ["historia", "nome"].every((c) => c in dados) && Object.keys(dados).every((c) => ["historia", "nome", "prazo", "pontos", "escala", "situacao", "pessoa"].includes(c));
    const mudar = acao === "mudar" && chaves === "escala,id,nome,pessoa,pontos,prazo,situacao";
    if (!criar && !mudar) return r.fulfill({ status: 400, json: { erro: "parâmetro inválido" } });
    const subtarefa = criar
      ? { id: Math.max(0, ...linhas(dir).map((s) => s.id)) + 1, prazo: null, pontos: null, escala: null, situacao: "planejada", pessoa: null, ...dados }
      : { ...dados, historia: atual.historia };
    appendFileSync(join(dir, "subtarefas.jsonl"), JSON.stringify(subtarefa) + "\n");
    return r.fulfill({ json: { subtarefa } });
  });
  return { app, corpos };
}

async function vai(page: Page, app: App, caminho: string, largura = 1272) {
  await page.setViewportSize({ width: largura, height: 649 });
  await page.goto(app.url(caminho));
}

const lista = (page: Page) => page.getByRole("list", { name: "Pessoas", exact: true });
const bloco = (page: Page) => page.locator("dialog.gaveta").getByRole("region", { name: "Subtarefas", exact: true });
const linha = (page: Page, nome: string) => bloco(page).getByRole("listitem").filter({ hasText: nome });
const botao = (l: Page | Locator, name: string) => l.getByRole("button", { name, exact: true });
const semSobra = (page: Page) => page.evaluate(() => [document.documentElement, ...document.querySelectorAll("dialog[open]")].map((e) => Math.max(0, e.scrollWidth - e.clientWidth)).reduce((a, b) => a + b, 0));

test("PT-1 (B-1, B-2): a visão Pessoas cadastra e muda uma pessoa; nome e contato só vão no corpo do pedido", async ({ page, start }) => {
  const dir = pasta([], []);
  const { app } = await monta(page, start, dir);
  const vistos: string[] = [];
  page.on("request", (r) => vistos.push(decodeURIComponent(r.url())));
  page.on("console", (m) => vistos.push(m.text()));

  await vai(page, app, "/agile");
  await page.locator(".agile-visoes").getByRole("button", { name: "Pessoas", exact: true }).click();
  await expect(page).toHaveURL(/visao=pessoas/);
  await expect(page.getByRole("heading", { name: "Pessoas", exact: true })).toBeVisible();
  await expect(page.getByText("Fica só neste computador", { exact: true })).toBeVisible();
  await expect(page.getByText("Nenhuma pessoa ainda", { exact: true })).toBeVisible();
  await expect(page.getByText("Cadastre quem faz o trabalho para dar um nome a cada subtarefa. O contato é opcional.")).toBeVisible();

  await botao(page, "Adicionar pessoa").click();
  const nova = page.getByRole("dialog", { name: "Nova pessoa" });
  await expect(nova.getByLabel("Nome", { exact: true })).toBeFocused();
  await botao(nova, "Salvar").click();
  await expect(nova.getByRole("alert")).toHaveText("Não foi possível salvar. Confira os campos marcados.");
  await expect(nova.getByText("Escreva o nome.", { exact: true })).toBeVisible();
  await expect(nova.getByText("Escreva o papel.", { exact: true })).toBeVisible();
  await expect(nova.getByLabel("Nome", { exact: true })).toHaveAttribute("aria-invalid", "true");
  expect(arquivo(dir)).toBe("");

  await nova.getByLabel("Nome", { exact: true }).fill("  Marina Invent  ");
  await nova.getByLabel("Papel", { exact: true }).fill("Curadora");
  await nova.getByLabel("Contato (opcional)").fill("marina@loja-aurora.invalid");
  await botao(nova, "Salvar").click();
  await expect(nova).toBeHidden();
  await expect(lista(page).getByRole("listitem")).toHaveCount(1);
  for (const texto of ["Marina Invent", "Curadora", "marina@loja-aurora.invalid", "nenhuma subtarefa"]) await expect(lista(page)).toContainText(texto);

  await botao(page, "Adicionar pessoa").click();
  await nova.getByLabel("Nome", { exact: true }).fill("Otavio Invent");
  await nova.getByLabel("Papel", { exact: true }).fill("Fornecedor");
  await botao(nova, "Salvar").click();
  await expect(lista(page).getByRole("listitem")).toHaveCount(2);
  await expect(lista(page)).toContainText("sem contato");

  await botao(page, "Editar Marina Invent").click();
  const editar = page.getByRole("dialog", { name: "Editar pessoa" });
  await expect(editar.getByLabel("Contato (opcional)")).toHaveValue("marina@loja-aurora.invalid");
  await editar.getByLabel("Papel", { exact: true }).fill("Vitrines");
  await editar.getByLabel("Contato (opcional)").fill("");
  await botao(editar, "Salvar").click();
  await expect(editar).toBeHidden();
  await expect(lista(page)).toContainText("Vitrines");
  await expect(botao(page, "Editar Marina Invent")).toBeFocused();
  expect(JSON.parse(arquivo(dir)).pessoas).toEqual([
    { id: 1, nome: "Marina Invent", papel: "Vitrines", contato: null },
    { id: 2, nome: "Otavio Invent", papel: "Fornecedor", contato: null },
  ]);
  expect([...vistos, page.url()].filter((v) => /Marina|Otavio|loja-aurora\.invalid/.test(v))).toEqual([]);
});

test("PT-2 (B-3): apagar pede confirmação, lista quem fica sem ninguém e tira o nome do arquivo", async ({ page, start }) => {
  const dir = pasta();
  const { app } = await monta(page, start, dir);
  await vai(page, app, "/agile?visao=pessoas");
  await expect(lista(page).getByRole("listitem").filter({ hasText: "Ana Prado" })).toContainText("2 subtarefas");
  await expect(lista(page).getByRole("listitem").filter({ hasText: "Carla Nunes" })).toContainText("1 subtarefa");

  await botao(page, "Apagar Ana Prado").click();
  const confirma = page.getByRole("alertdialog", { name: "Apagar Ana Prado?" });
  await expect(confirma).toContainText("O nome e o contato saem do arquivo. Não dá para desfazer.");
  await expect(confirma).toContainText("Estas subtarefas ficam sem pessoa:");
  await expect(confirma.getByRole("listitem")).toHaveCount(2);
  await expect(confirma.getByRole("listitem").first()).toContainText(LONGO);
  await expect(confirma.getByRole("listitem").first()).toContainText("PAD-12 Avisar quando a fornada sair");
  await expect(botao(confirma, "Cancelar")).toBeFocused();
  await botao(confirma, "Cancelar").click();
  await expect(confirma).toBeHidden();
  expect(arquivo(dir)).toContain("Ana Prado");

  await botao(page, "Apagar Ana Prado").click();
  await botao(confirma, "Apagar e deixar 2 sem pessoa").click();
  await expect(confirma).toBeHidden();
  await expect(lista(page).getByRole("listitem")).toHaveCount(2);
  expect(arquivo(dir)).not.toMatch(/Ana Prado|ana@exemplo/);

  await botao(page, "Apagar Bruno Lima").click();
  const outra = page.getByRole("alertdialog", { name: "Apagar Bruno Lima?" });
  await expect(outra).toContainText("Nenhuma subtarefa fica sem pessoa.");
  await botao(outra, "Apagar pessoa").click();
  await expect(lista(page).getByRole("listitem")).toHaveCount(1);
  expect(arquivo(dir)).not.toContain("Bruno Lima");
});

test("PT-3 (B-4, B-5, B-6): a gaveta mostra, cria e muda subtarefas sem somar nos pontos da história", async ({ page, start }) => {
  const dir = pasta();
  const { app, corpos } = await monta(page, start, dir);
  await vai(page, app, "/agile?aberto=tudo");
  const historia = page.locator(".agile-historia").filter({ has: page.locator('.agile-chave:text-is("PAD-12")') }).locator("a.agile-titulo");
  await historia.click();

  await expect(bloco(page).getByRole("heading", { name: "Subtarefas" })).toBeVisible();
  await expect(bloco(page)).toContainText("4 subtarefas · 1 concluída");
  await expect(bloco(page)).toContainText("Subtarefas: 5 pontos (2 sem pontos).");
  await expect(bloco(page)).toContainText("Quem conta é a história: 5 pontos.");
  await expect(bloco(page).getByRole("listitem")).toHaveCount(4);
  for (const texto of ["Em andamento", "30/12/2026", "3 pontos", "Carla"]) await expect(linha(page, "Desenhar o aviso")).toContainText(texto);
  for (const texto of ["Planejada", "sem prazo", "sem pontos", "sem pessoa"]) await expect(linha(page, "Combinar o texto")).toContainText(texto);
  await expect(linha(page, "Listar as padarias")).toContainText("18/12/2026");
  await expect(linha(page, "Listar as padarias")).not.toContainText("Venceu");

  // só a vencida tem o alerta, na cor de espera (laranja) dos dois temas
  const venceu = linha(page, "Conferir o estoque").getByText("Venceu 22/12");
  await expect(bloco(page).getByText(/Venceu/)).toHaveCount(1);
  for (const tema of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: tema });
    const cores = await venceu.evaluate((el) => {
      const prova = document.body.appendChild(document.createElement("i"));
      prova.style.color = "var(--espera-t)";
      const par = [getComputedStyle(el).color, getComputedStyle(prova).color];
      prova.remove();
      return par;
    });
    expect(cores[0], tema).toBe(cores[1]);
  }

  // mudar: o lápis, as oito chaves, e o foco de volta nele
  await botao(bloco(page), "Editar subtarefa Combinar o texto do aviso").click();
  const form = bloco(page).locator("form");
  await form.getByLabel("Prazo final").fill("2026-12-28");
  await form.getByLabel("Pontos").selectOption("8");
  await form.getByLabel("Situação").selectOption({ label: "Concluída" });
  await form.getByLabel("Pessoa").selectOption({ label: "Bruno Lima" });
  await botao(form, "Salvar").click();
  await expect(form).toHaveCount(0);
  expect(corpos.at(-1)).toEqual({ acao: "mudar", id: 3, nome: "Combinar o texto do aviso", prazo: "2026-12-28", pontos: 8, escala: "fib", situacao: "concluida", pessoa: 2 });
  for (const texto of ["Concluída", "28/12/2026", "8 pontos", "Bruno"]) await expect(linha(page, "Combinar o texto")).toContainText(texto);
  await expect(bloco(page)).toContainText("Subtarefas: 13 pontos (1 sem pontos).");
  await expect(bloco(page)).toContainText("Quem conta é a história: 5 pontos.");
  await expect(botao(bloco(page), "Editar subtarefa Combinar o texto do aviso")).toBeFocused();

  // criar: sem nome não grava; com nome vai à história 12 sem nome de gente no pedido
  await botao(bloco(page), "Adicionar subtarefa").click();
  const antes = corpos.length;
  await botao(form, "Adicionar").click();
  await expect(form.getByText("Escreva o nome da subtarefa.")).toBeVisible();
  expect(corpos.length).toBe(antes);
  await form.getByLabel("Nome", { exact: true }).fill("Avisar o balcão");
  await botao(form, "Adicionar").click();
  await expect(bloco(page).getByRole("listitem")).toHaveCount(5);
  expect(corpos.at(-1)).toMatchObject({ acao: "criar", historia: 12, nome: "Avisar o balcão" });
  expect(corpos.at(-1)!.pontos ?? null).toBeNull();
  expect(corpos.at(-1)!.escala ?? null).toBeNull();
  await expect(linha(page, "Avisar o balcão")).toContainText("sem pessoa");

  // a 390 px o nome quebra inteiro, sem reticências, e o lápis tem 44 px
  await page.setViewportSize({ width: 390, height: 649 });
  const nome = bloco(page).getByText(LONGO, { exact: true });
  expect(await nome.evaluate((el) => ({ sobra: el.scrollWidth - el.clientWidth > 1, corte: getComputedStyle(el).textOverflow === "ellipsis", linhas: el.getBoundingClientRect().height > 30 }))).toEqual({ sobra: false, corte: false, linhas: true });
  const lapis = (await botao(bloco(page), "Editar subtarefa Avisar o balcão").boundingBox())!;
  expect(Math.min(lapis.width, lapis.height)).toBeGreaterThanOrEqual(44);

  // fechar pelo fundo devolve o foco à história
  await page.setViewportSize({ width: 1272, height: 649 });
  await page.mouse.click(100, 300);
  await expect(page.locator("dialog.gaveta")).toBeHidden();
  await expect(historia).toBeFocused();
});

test("PT-4 (B-7): o que não se lê aparece como falta, e a gravação que falha não some com o texto", async ({ page, start }) => {
  const dir = pasta();
  const { app } = await monta(page, start, dir);
  let quebrada = true;
  await page.route(/\/api\/agile\/pessoas(\?.*)?$/, (r) => r.fulfill({ status: 500, json: { erro: "não foi possível ler ou gravar o registro das pessoas" } }));
  await page.route(/\/api\/agile\/subtarefas(\?.*)?$/, (r) => (r.request().method() === "GET" && quebrada ? r.fulfill({ status: 500, json: { erro: "x" } }) : r.fallback()));
  await vai(page, app, "/agile?aberto=tudo&ver=12");
  await expect(bloco(page)).toContainText("Não foi possível carregar os dados.");
  await expect(bloco(page)).not.toContainText("Esta história ainda não tem subtarefas.");
  await expect(botao(bloco(page), "Tentar de novo")).toBeVisible();
  // sem clicar: a nova tentativa sai sozinha em 2 s, e o clique disputaria com ela
  quebrada = false;
  await expect(linha(page, "Desenhar o aviso")).toContainText("sem dado");
  await expect(linha(page, "Desenhar o aviso")).not.toContainText("sem pessoa");

  await vai(page, app, "/agile?visao=pessoas");
  await expect(page.getByText("Não foi possível carregar os dados.")).toBeVisible();
  await expect(page.getByText("Nenhuma pessoa ainda")).toHaveCount(0);

  await page.unroute(/\/api\/agile\/pessoas(\?.*)?$/);
  await page.route(/\/api\/agile\/pessoas(\?.*)?$/, (r) => (r.request().method() === "POST" ? r.fulfill({ status: 500, json: { erro: "x" } }) : r.fallback()));
  await vai(page, app, "/agile?visao=pessoas");
  await botao(page, "Adicionar pessoa").click();
  const nova = page.getByRole("dialog", { name: "Nova pessoa" });
  await nova.getByLabel("Nome", { exact: true }).fill("Davi Invent");
  await nova.getByLabel("Papel", { exact: true }).fill("Forno");
  await botao(nova, "Salvar").click();
  await expect(nova.getByRole("alert")).toHaveText("Não foi possível gravar. A tela foi atualizada.");
  await expect(nova.getByLabel("Nome", { exact: true })).toHaveValue("Davi Invent");
});

test("PT-5 (B-8): três idiomas, dois temas e 1272, 984 e 390 px sem sobra, com alvos de 44 px abaixo de 1200", async ({ page, start }) => {
  const dir = pasta();
  const { app } = await monta(page, start, dir);
  const tabela = JSON.parse(readFileSync(join(REPO, "tests/fixtures/idioma/pessoas.json"), "utf8")) as Record<string, [string, string]>;
  const tx = (i: "pt" | "es" | "en", k: string) => (i === "pt" ? k : tabela[k]![i === "es" ? 0 : 1]);
  // FOTOS=<pasta> guarda as fotos para o Designer (A-5); sem a variável, não grava nada
  const foto = async (nome: string) => {
    if (process.env.FOTOS) await page.screenshot({ path: join(process.env.FOTOS, `${nome}.png`) });
  };
  for (const idioma of ["pt", "es", "en"] as const) {
    await page.context().addCookies([{ name: "obs-idioma-escolhido", value: idioma, url: app.url("/") }]);
    for (const tela of ["pessoas", "gaveta"] as const) {
      await vai(page, app, tela === "pessoas" ? "/agile?visao=pessoas" : "/agile?aberto=tudo&ver=12");
      if (tela === "pessoas") await expect(page.getByRole("heading", { name: tx(idioma, "Pessoas"), exact: true })).toBeVisible();
      else await expect(page.getByRole("button", { name: tx(idioma, "Adicionar subtarefa"), exact: true })).toBeVisible();
      for (const tema of ["light", "dark"] as const) {
        await page.emulateMedia({ colorScheme: tema });
        for (const largura of [1272, 984, 390]) {
          await page.setViewportSize({ width: largura, height: 649 });
          const caso = `${idioma} ${tema} ${largura} ${tela}`;
          await expect.poll(() => semSobra(page), { message: caso }).toBe(0);
          if (largura < 1200) {
            const alvo = tela === "pessoas" ? page.getByRole("button", { name: tx(idioma, "Adicionar pessoa"), exact: true }) : page.getByRole("button", { name: tx(idioma, "Editar subtarefa {nome}").replace("{nome}", SUBS[0]!.nome), exact: true });
            expect((await alvo.boundingBox())!.height, caso).toBeGreaterThanOrEqual(44);
          }
          await foto(`${tela}-${idioma}-${tema}-${largura}`);
        }
      }
    }
  }
});

test("PT-6 (amostra): contato e número de subtarefas em colunas a 1272 e 984, cadeado, e Adicionar na largura toda a 390", async ({ page, start }) => {
  const contatos = ["ana@exemplo.invalid", null, `${"carla".repeat(14)}@exemplo.invalid`];
  const dir = pasta(PESSOAS.map((p, i) => ({ ...p, contato: contatos[i]! })) as typeof PESSOAS);
  const { app } = await monta(page, start, dir);
  await vai(page, app, "/agile?visao=pessoas");
  const itens = lista(page).getByRole("listitem");
  const colunas = [
    ["ana@exemplo.invalid", "sem contato", contatos[2]!],
    ["2 subtarefas", "nenhuma subtarefa", "1 subtarefa"],
  ];
  for (const largura of [1272, 984]) {
    await page.setViewportSize({ width: largura, height: 649 });
    await expect(itens).toHaveCount(3);
    const nome = (await itens.first().getByText("Ana Prado", { exact: true }).boundingBox())!;
    let antes = nome.x;
    for (const textos of colunas) {
      const xs: number[] = [];
      for (const [i, texto] of textos.entries()) xs.push(Math.round((await itens.nth(i).getByText(texto, { exact: true }).boundingBox())!.x));
      expect(new Set(xs).size, `${largura} ${textos[0]} ${xs.join()}`).toBe(1);
      expect(xs[0]!, `${largura} ${textos[0]}`).toBeGreaterThan(antes + 100);
      antes = xs[0]!;
    }
    expect(await semSobra(page), `${largura}`).toBe(0);
  }
  const aviso = page.getByText("Fica só neste computador", { exact: true });
  await expect(aviso.locator('svg[aria-hidden="true"]')).toHaveCount(1);
  await page.setViewportSize({ width: 390, height: 649 });
  const adiciona = (await botao(page, "Adicionar pessoa").boundingBox())!;
  const caixa = (await lista(page).boundingBox())!;
  expect(Math.abs(adiciona.x - caixa.x)).toBeLessThanOrEqual(1);
  expect(Math.abs(adiciona.width - caixa.width)).toBeLessThanOrEqual(1);
  expect(await semSobra(page)).toBe(0);
});

test("PT-7 (amostra): o nome da subtarefa em negrito e a situação na cor dela, nos dois temas", async ({ page, start }) => {
  const { app } = await monta(page, start, pasta());
  await vai(page, app, "/agile?aberto=tudo&ver=12");
  const casos = [
    ["Desenhar o aviso", "Em andamento", "--run-t"],
    ["Combinar o texto", "Planejada", "--criado-t"],
    ["Listar as padarias", "Concluída", "--ok-t"],
  ] as const;
  expect(await bloco(page).getByText(LONGO, { exact: true }).evaluate((el) => Number(getComputedStyle(el).fontWeight))).toBeGreaterThanOrEqual(600);
  for (const tema of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: tema });
    for (const [sub, situacao, token] of casos) {
      const cores = await linha(page, sub)
        .getByText(situacao, { exact: true })
        .evaluate((el, v) => {
          const prova = document.body.appendChild(document.createElement("i"));
          prova.style.color = `var(${v})`;
          const trio = [getComputedStyle(el).color, getComputedStyle(prova).color, getComputedStyle(el.parentElement!).color];
          prova.remove();
          return trio;
        }, token);
      expect(cores[0], `${tema} ${situacao}`).toBe(cores[1]);
      // o resto da linha de dados continua na cor apagada
      expect(cores[2], `${tema} ${situacao}`).not.toBe(cores[1]);
    }
  }
});

test("PT-CONFLITO (409 fictício): edição recusada mantém diálogo e campos digitados", async ({ page, start }) => {
  const dir = pasta();
  const { app } = await monta(page, start, dir);
  await vai(page, app, "/agile?visao=pessoas");
  await botao(page, "Editar Ana Prado").click();
  const editar = page.getByRole("dialog", { name: "Editar pessoa" });
  await editar.getByLabel("Nome", { exact: true }).fill("Ana Revisada Inventada");
  await editar.getByLabel("Papel", { exact: true }).fill("Oficina");
  await editar.getByLabel("Contato (opcional)").fill("ana-revisada@exemplo.invalid");
  const envios: unknown[] = [];
  await page.route("**/api/agile/pessoas", (r) => {
    if (r.request().method() !== "POST") return r.fallback();
    envios.push(r.request().postDataJSON());
    return r.fulfill({ status: 409, json: { erro: "edição desatualizada", motivo: "conflito-edicao" } });
  });
  await botao(editar, "Salvar").click();
  await expect(editar.getByRole("alert")).toHaveText("Não foi possível gravar. A tela foi atualizada.");
  const { id, ...esperado } = PESSOAS[0];
  expect(envios).toEqual([{
    acao: "mudar", id, esperado,
    nome: "Ana Revisada Inventada", papel: "Oficina", contato: "ana-revisada@exemplo.invalid",
  }]);
  await expect(editar).toBeVisible();
  await expect(editar.getByLabel("Nome", { exact: true })).toHaveValue("Ana Revisada Inventada");
  await expect(editar.getByLabel("Papel", { exact: true })).toHaveValue("Oficina");
  await expect(editar.getByLabel("Contato (opcional)")).toHaveValue("ana-revisada@exemplo.invalid");
});
