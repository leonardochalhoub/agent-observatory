// Tarefa 243, folha numero-na-lista: a aba Tarefas filtra pela factory da faixa no navegador, na hora, e cada linha da lista
// diz quantas tarefas tem. Factories com uma escolhida abrem a página dela. Como trabalhamos não tem setinha.
// Só nomes inventados (Padaria, Horta, Biblioteca). O servidor de prova sobe com OBS_FACTORIES gerado aqui; /api/tarefas é
// resposta inventada (page.route), e os pedidos são contados na rede.
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./app";
import { FACTORIES } from "./agile-epicos-cena";

test.use({ viewport: { width: 1440, height: 900 } });

const nomeDe = (id: string) => FACTORIES.find((f) => f.id === id)!.nome;
// o texto de E não leva o prefixo "Factory " (aqui os nomes inventados já vêm sem ele)
const semPrefixo = (nome: string) => nome.replace(/^Factory /, "");
/** `factories.yaml` de prova: as seis factories inventadas, sem "Sem factory" (ela é da faixa, não da declaração). */
function fabricas(): string {
  const dir = mkdtempSync(join(tmpdir(), "obs-numero-"));
  const arquivo = join(dir, "factories.yaml");
  writeFileSync(arquivo, FACTORIES.filter((f) => f.id !== "sem-factory").map((f) => `- id: ${f.id}\n  nome: ${f.nome}\n  resumo: Inventada.\n  repos: [repo-${f.id}]\n`).join(""));
  return arquivo;
}

/**
 * Quinze tarefas inventadas: doze da Padaria (duas em andamento), duas da Horta e uma sem factory. Biblioteca não tem nenhuma.
 * Contas: Padaria 12; Horta 2; Sem factory 1; total 12 + 2 + 1 = 15. Concluídas (done): Padaria 10 (as duas em andamento não contam),
 * Horta 2, Sem factory 1, total 13. À vista, dez: `PAGINA` em src/lib/tarefas-lista.ts.
 */
function tarefasInventadas() {
  const agora = Date.parse("2026-12-22T18:00:00.000Z");
  const iso = new Date(agora).toISOString();
  const linha = (numero: number, factory: string, estado = "done") => ({
    marcos: { pedida: null, comecou: null, esperandoVoce: null, esperando: null, ultimoSinal: null, concluida: null, cancelada: null }, numero, titulo: `Tarefa sintética ${numero}`, resumo: null, estado, bot: "bot-a", criadaEm: iso, atualizadaEm: iso,
    despachos: [], execucoes: [], revisao: null, factory,
    total: { tokens: { input: 0, output: 0, cacheWriteShort: 0, cacheWriteLong: 0, cacheRead: 0, total: 0 }, nanoUsd: 0, missing: 0, calls: 0, startedAt: null, endedAt: null, durationMs: null, agents: 0 },
  });
  return [
    ...Array.from({ length: 12 }, (_, i) => linha(101 + i, "padaria", i >= 10 ? "in_progress" : "done")),
    linha(201, "horta"),
    linha(202, "horta"),
    linha(301, "sem-factory"),
  ];
}

/** Serve `/api/tarefas` com a lista dada e guarda cada pedido (a URL inteira). O cliente filtra: a resposta é a mesma para qualquer factory. */
async function tarefasNaRota(page: Page, lista = tarefasInventadas()): Promise<string[]> {
  const pedidos: string[] = [];
  await page.route(/\/api\/tarefas(\?.*)?$/, (rota) => {
    pedidos.push(rota.request().url());
    return rota.fulfill({ json: { tarefas: lista } });
  });
  return pedidos;
}

const seta = (page: Page) => page.getByTestId("faixa-seta");
const opcao = (page: Page, id: string) => page.locator(`[data-testid="faixa-lista"] [role="option"][data-id="${id}"]`);
const cartoes = (page: Page) => page.getByTestId("tarefa-titulo");
const contador = (page: Page) => page.getByTestId("tarefa-count");

/** Clica onde o alvo está, mesmo coberto pela lista aberta: a faixa tem um fundo que intercepta o clique do elemento. */
async function clicaNoPonto(page: Page, alvo: Locator) {
  const c = (await alvo.boundingBox())!;
  await page.mouse.click(c.x + c.width / 2, c.y + c.height / 2);
}

/** Abre a lista e escolhe a factory (id) como a pessoa faz. */
async function escolhe(page: Page, id: string) {
  await seta(page).click();
  await expect(opcao(page, id)).toBeVisible();
  await clicaNoPonto(page, opcao(page, id));
}

/**
 * Abre a lista e espera que o número de cada linha seja o `esperado` (a conta roda depois do filtro, então lê-se com espera),
 * e fecha com Esc (devolve o foco à seta). Sem `esperado`, lê uma vez.
 */
async function numerosDaLista(page: Page, ids: string[], esperado?: Record<string, string>): Promise<Record<string, string>> {
  await seta(page).click();
  const lerTodos = async () => {
    const achados: Record<string, string> = {};
    for (const id of ids) achados[id] = await opcao(page, id).getByTestId("faixa-numero").innerText();
    return achados;
  };
  if (esperado !== undefined) await expect.poll(lerTodos).toEqual(esperado);
  const lidos = await lerTodos();
  await page.keyboard.press("Escape");
  return lidos;
}

const TODAS_AS_FACTORIES = "Todas as factories";

// NL-1 (B-1, R-9, A-8): escolher a Padaria filtra a lista na hora, com o servidor segurado, e não pede /api/tarefas de novo.
test("NL-1 (B-1, R-9, A-8): escolher a Padaria mostra só as dela enquanto o servidor não responde, sem pedido novo", async ({ page, start }) => {
  const app = await start({ env: { OBS_FACTORIES: fabricas() } });
  const pedidos = await tarefasNaRota(page);
  // o caminho do topo nunca responde: a troca da lista não pode esperar por ele
  await page.route(/\/api\/caminho/, () => {});
  await page.goto(app.url("/tarefas"));
  await expect(cartoes(page)).toHaveCount(10);
  const antes = pedidos.length;
  await escolhe(page, "padaria");
  // conta: 12 da Padaria, dez à vista; todas com número entre 101 e 199 (as da Horta são 201 e 202, a sem factory é 301)
  await expect(cartoes(page)).toHaveCount(10);
  await expect(cartoes(page).first()).toHaveText(/^Tarefa sintética 1\d\d$/);
  await expect(contador(page)).toHaveText("12 tarefas");
  expect(pedidos.length, "trocar de factory não pede /api/tarefas de novo").toBe(antes);
  await page.unrouteAll({ behavior: "ignoreErrors" });
});

// NL-2 (B-2, R-7, B): cada linha diz quantas tarefas tem; "Todas as factories" é o total; a soma bate; e o número é o que a aba mostra.
test("NL-2 (B-2, R-7, B): cada linha da lista diz o número dela, a soma das factories bate com o total, e a aba mostra o mesmo", async ({ page, start }) => {
  const app = await start({ env: { OBS_FACTORIES: fabricas() } });
  await tarefasNaRota(page);
  await page.goto(app.url("/tarefas"));
  await expect(contador(page)).toHaveText("15 tarefas");
  const ids = ["todas", "padaria", "horta", "biblioteca", "sem-factory"];
  // conta: Padaria 12, Horta 2, Biblioteca 0 (nenhuma tarefa), Sem factory 1; 12 + 2 + 0 + 1 = 15
  const n = await numerosDaLista(page, ids, { todas: "15 tarefas", padaria: "12 tarefas", horta: "2 tarefas", biblioteca: "0 tarefas", "sem-factory": "1 tarefa" });
  await escolhe(page, "padaria");
  await expect(contador(page), "o número da linha é o que a aba mostra depois da escolha").toHaveText(n.padaria!);
});

// NL-3 (B-2, B-5): com o filtro de estado ligado, cada linha conta só o que passa nele.
test("NL-3 (B-2, B-5): com o estado 'Concluída', cada linha conta só as concluídas dela e a soma fecha", async ({ page, start }) => {
  const app = await start({ env: { OBS_FACTORIES: fabricas() } });
  await tarefasNaRota(page);
  await page.goto(app.url("/tarefas"));
  await expect(contador(page)).toHaveText("15 tarefas");
  await page.locator("#filtro-estado").selectOption("done");
  // conta: concluídas da Padaria 10 (as duas em andamento saem), Horta 2, Biblioteca 0, Sem factory 1; 10 + 2 + 0 + 1 = 13
  await numerosDaLista(page, ["todas", "padaria", "horta", "biblioteca", "sem-factory"], { todas: "13 tarefas", padaria: "10 tarefas", horta: "2 tarefas", biblioteca: "0 tarefas", "sem-factory": "1 tarefa" });
});

// NL-4 (B-3, B-6, R-14, E): factory sem tarefa diz isso com o nome e oferece "Todas as factories"; com filtro ligado, vale o texto de hoje.
test("NL-4 (B-3, B-6, R-14, E): a factory sem tarefa diz isso com o nome e oferece Todas; com filtro ligado, diz 'Nenhuma tarefa neste filtro'", async ({ page, start }) => {
  const app = await start({ env: { OBS_FACTORIES: fabricas() } });
  await tarefasNaRota(page);
  await page.goto(app.url("/tarefas"));
  await escolhe(page, "biblioteca");
  const lista = page.getByTestId("tarefa-lista");
  await expect(lista.getByText(`A factory «${semPrefixo(nomeDe("biblioteca"))}» ainda não tem tarefas.`)).toBeVisible();
  await expect(lista.getByText(TODAS_AS_FACTORIES, { exact: true })).toBeVisible();
  await expect(cartoes(page)).toHaveCount(0);
  // Padaria tem tarefas, mas nenhuma "Esperando": com o filtro ligado, vale o texto do filtro e "Limpar filtros"
  await escolhe(page, "padaria");
  await page.locator("#filtro-estado").selectOption("waiting");
  await expect(lista.getByText("Nenhuma tarefa neste filtro")).toBeVisible();
  await expect(lista.getByText("Limpar filtros", { exact: true })).toBeVisible();
});

// NL-5 (B-4, D): com a factory escolhida, "mais N" conta as dela; trocar de factory volta a lista para dez à vista.
test("NL-5 (B-4): 'Tudo (12)' vale para a Padaria, e trocar de factory volta para dez à vista", async ({ page, start }) => {
  const app = await start({ env: { OBS_FACTORIES: fabricas() } });
  await tarefasNaRota(page);
  await page.goto(app.url("/tarefas"));
  await escolhe(page, "padaria");
  const quantas = page.getByTestId("tarefa-quantas");
  // conta: 12 da Padaria, mais de dez: o botão de tudo traz 12, não 15
  await quantas.getByRole("button", { name: "Tudo (12)" }).click();
  await expect(cartoes(page)).toHaveCount(12);
  await escolhe(page, "todas");
  await expect(cartoes(page)).toHaveCount(10);
});

// NL-6 (B-6, R-3, B-5 "Esperando"): a página tem um h1 só, o da faixa; o estado diz "Esperando" e "Aguardando" não aparece.
test("NL-6 (B-6, R-3, R-17): a aba Tarefas tem um único título, na faixa, e o filtro diz Esperando", async ({ page, start }) => {
  const app = await start({ env: { OBS_FACTORIES: fabricas() } });
  await tarefasNaRota(page);
  await page.goto(app.url("/tarefas"));
  const titulos = page.getByRole("heading", { level: 1 });
  await expect(titulos).toHaveCount(1);
  await expect(titulos).toHaveText("Tarefas");
  await expect(titulos).toHaveAttribute("data-testid", "faixa-titulo");
  await expect(page.locator("#filtro-estado").getByRole("option", { name: "Esperando", exact: true })).toHaveCount(1);
  expect(await page.content()).not.toContain("Aguardando");
});

// NL-7 (B-7, Como trabalhamos): /agile?visao=como não tem setinha; a faixa diz que as provas valem para todas as factories.
test("NL-7 (B-7): Como trabalhamos tem a faixa sem setinha, com a frase das provas, e mantém factory= no endereço", async ({ page, start }) => {
  const app = await start({ env: { OBS_FACTORIES: fabricas() } });
  await page.goto(app.url("/agile?visao=como&factory=padaria"));
  await expect(page.getByTestId("faixa-seta")).toHaveCount(0);
  await expect(page.getByTestId("faixa-nome")).toHaveText(TODAS_AS_FACTORIES);
  await expect(page.getByText("As provas valem para todas as factories.", { exact: true })).toBeVisible();
  await expect(page).toHaveURL(/factory=padaria/);
});

// NL-8 (B-8): com uma factory escolhida, a aba Factories abre a página dela; /factories?factory= leva para lá; Todas volta à lista.
test("NL-8 (B-8): a aba Factories leva à página da factory escolhida, e /factories?factory= também", async ({ page, start }) => {
  const app = await start({ env: { OBS_FACTORIES: fabricas() } });
  await tarefasNaRota(page);
  await page.goto(app.url("/tarefas?factory=padaria"));
  await page.locator('a[href="/factories/padaria"]:not(.faixa-nome)').first().click();
  await expect(page).toHaveURL(/\/factories\/padaria$/);
  await page.goto(app.url("/factories?factory=horta"));
  await expect(page).toHaveURL(/\/factories\/horta$/);
});

// NL-9 (B-9, G): entrada malformada mostra tudo; factory desconhecida diz a frase com o id; o endereço antigo filtra sem pedir factory=;
// três trocas seguidas mostram só a última; /api/faixa fora do ar não tira a lista nem os números.
test("NL-9 (B-9, G): entrada, legado, colisão e falha da faixa", async ({ page, start }) => {
  const app = await start({ env: { OBS_FACTORIES: fabricas() } });
  const pedidos = await tarefasNaRota(page);

  // entrada: 64 letras, ignorado: tudo
  await page.goto(app.url(`/tarefas?factory=${"a".repeat(64)}`));
  await expect(contador(page)).toHaveText("15 tarefas");

  // entrada: id que não existe, a frase com o id
  await page.goto(app.url("/tarefas?factory=fabrica-que-nao-existe"));
  await expect(page.getByTestId("tarefa-lista").getByText("A factory «fabrica-que-nao-existe» ainda não tem tarefas.")).toBeVisible();

  // legado: /tarefas?factory=padaria abre filtrada, e nenhum pedido sai com factory=
  pedidos.length = 0;
  await page.goto(app.url("/tarefas?factory=padaria"));
  await expect(contador(page)).toHaveText("12 tarefas");
  for (const p of pedidos) expect(new URL(p).searchParams.get("factory"), p).toBeNull();

  // colisão: três trocas em sequência; a tela mostra só a última (Biblioteca, sem tarefa) e não pede nada de novo
  pedidos.length = 0;
  await escolhe(page, "horta");
  await escolhe(page, "padaria");
  await escolhe(page, "biblioteca");
  await expect(page.getByTestId("tarefa-lista").getByText(`A factory «${semPrefixo(nomeDe("biblioteca"))}» ainda não tem tarefas.`)).toBeVisible();
  expect(pedidos.length, "trocas não pedem /api/tarefas").toBe(0);

  // falha: /api/faixa sem resposta: a lista abre, escolhe e mostra o número; sem anel (data-viva)
  await page.route(/\/api\/faixa/, (rota) => rota.fulfill({ status: 500, body: "" }));
  await page.goto(app.url("/tarefas"));
  await numerosDaLista(page, ["padaria"], { padaria: "12 tarefas" });
  await escolhe(page, "padaria");
  await expect(contador(page)).toHaveText("12 tarefas");
  // a lista fecha ao escolher: abre de novo para ver a linha, sem anel (data-viva)
  await seta(page).click();
  await expect(opcao(page, "padaria")).not.toHaveAttribute("data-viva");
  await page.keyboard.press("Escape");
  await page.unrouteAll({ behavior: "ignoreErrors" });
});

// ---- caminho (correção do coordenador): só a factory no endereço não desenha caminho; até 600 px, o nome da aba fica à vista ----

/** Resposta inventada de `/api/caminho`: os passos dados, sem abas. */
async function caminhoNaRota(page: Page, passos: unknown[]) {
  await page.route(/\/api\/caminho/, (rota) => rota.fulfill({ json: { passos, abas: null } }));
}
const PADARIA = { tipo: "factory", nome: "Padaria", href: "/factories/padaria" };
const TAREFA_DEZ = { tipo: "tarefa", nome: "Canteiro novo com um título comprido o bastante para não caber num passo do caminho", href: "/tarefas/10" };
const EXECUCAO_DOIS = { tipo: "execucao", nome: "de 21/12 às 21:10", href: "/?run=2" };
const TRACE_TRES = { tipo: "trace", nome: "Regador da manhã, o worker do canteiro de trás", href: "/traces/3" };

// NL-10 (A1, Caminho): com só a factory no endereço, o caminho não desenha nada; o nome da factory aparece uma vez na faixa.
test("NL-10 (A1): com só a factory no endereço, não há caminho e o nome da factory aparece uma vez na faixa (1272 px)", async ({ page, start }) => {
  const app = await start({ env: { OBS_FACTORIES: fabricas() } });
  await page.setViewportSize({ width: 1272, height: 790 });
  await tarefasNaRota(page);
  await caminhoNaRota(page, [PADARIA]);
  await page.goto(app.url("/tarefas?factory=padaria"));
  await expect(page.getByTestId("faixa-nome")).toHaveText("Padaria");
  await expect(page.getByRole("navigation", { name: "Caminho" })).toHaveCount(0);
  await expect(page.getByTestId("faixa").getByText("Padaria", { exact: true })).toHaveCount(1);
});

// NL-11 (A2, Caminho): com uma execução no endereço, o caminho volta a aparecer como hoje, no computador.
test("NL-11 (A2): com a execução no endereço, o caminho aparece com os passos e o nome da aba (1272 px)", async ({ page, start }) => {
  const app = await start({ env: { OBS_FACTORIES: fabricas() } });
  await page.setViewportSize({ width: 1272, height: 790 });
  await caminhoNaRota(page, [PADARIA, TAREFA_DEZ]);
  await page.goto(app.url("/execucoes?tarefa=10"));
  // conta: factory, tarefa e o nome da aba (Execuções) são três itens da lista do caminho
  await expect(page.getByRole("navigation", { name: "Caminho" }).getByRole("listitem")).toHaveCount(3);
});

// NL-12 (A3): a 390 e 360, o nome de uma factory comprida cabe em até duas linhas (36 px) e não estoura, nos três idiomas,
// em /tarefas e numa página de tarefa.
test("NL-12 (A3): a 390 e 360, o nome comprido da factory cabe na faixa em até 36 px, nos três idiomas, em /tarefas e numa tarefa", async ({ browser, start }) => {
  const dir = mkdtempSync(join(tmpdir(), "obs-nome-"));
  const arquivo = join(dir, "factories.yaml");
  writeFileSync(arquivo, "- id: padaria\n  nome: Padaria Artesanal do Bairro Velho e da Esquina Comprida\n  resumo: Inventada.\n  repos: [repo-padaria]\n");
  const app = await start({ env: { OBS_FACTORIES: arquivo } });
  for (const largura of [390, 360]) {
    for (const idioma of ["pt", "es", "en"]) {
      for (const rota of ["/tarefas?factory=padaria", "/tarefas/10?factory=padaria"]) {
        const onde = `${rota} ${largura} ${idioma}`;
        const contexto = await browser.newContext({ viewport: { width: largura, height: 800 } });
        await contexto.addCookies([{ name: "obs-idioma-escolhido", value: idioma, url: app.url("/") }]);
        const page = await contexto.newPage();
        await tarefasNaRota(page);
        await page.goto(app.url(rota));
        const nome = page.locator(".faixa-nome span");
        await expect(nome, onde).toBeVisible();
        const medida = await nome.evaluate((e) => ({ alto: e.getBoundingClientRect().height, estoura: e.scrollHeight > e.clientHeight }));
        expect(medida.estoura, onde).toBe(false);
        expect(medida.alto, onde).toBeLessThanOrEqual(36);
        await contexto.close();
      }
    }
  }
});

// NL-13 (A4): a 390, o nome da aba fica à vista na linha do "Ao vivo", à esquerda, escondido do leitor de tela (o h1 é o da faixa).
test("NL-13 (A4): a 390, a lista mostra o nome da aba ao lado do Ao vivo, sem ser um título para o leitor de tela", async ({ page, start }) => {
  const app = await start({ env: { OBS_FACTORIES: fabricas() } });
  await page.setViewportSize({ width: 390, height: 800 });
  await tarefasNaRota(page);
  await page.goto(app.url("/tarefas?factory=horta"));
  const nomeDaAba = page.locator(".cab-lista-nome");
  await expect(nomeDaAba).toBeVisible();
  await expect(nomeDaAba).toHaveText("Tarefas");
  await expect(nomeDaAba).toHaveAttribute("aria-hidden", "true");
  await expect(nomeDaAba).toHaveCSS("font-size", "20px");
  // conta: um h1 só na página, o da faixa; o nome ao lado do Ao vivo não é título
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
});

// NL-14 (CM-5, o passo de cima a 390 e 360): o "Voltar" da faixa leva ao passo de cima, a execução (/?run=2).
test("NL-14 (CM-5): a 390 e 360, o Voltar da faixa leva ao passo de cima, que é a execução", async ({ page, start }) => {
  const app = await start({ env: { OBS_FACTORIES: fabricas() } });
  for (const largura of [390, 360]) {
    await page.setViewportSize({ width: largura, height: 800 });
    await caminhoNaRota(page, [PADARIA, TAREFA_DEZ, EXECUCAO_DOIS, TRACE_TRES]);
    await page.goto(app.url("/tarefas/10"));
    const voltar = page.getByRole("button", { name: "Voltar", exact: true });
    await expect(voltar, `${largura}`).toBeVisible();
    await voltar.click();
    await expect(page, `${largura}`).toHaveURL(/\/\?run=2$/);
  }
});
