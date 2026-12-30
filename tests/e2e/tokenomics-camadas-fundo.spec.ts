// T-20261222-camadas-fundo (tela): os níveis tarefa, agente e chamada, o gráfico no tempo e o período (CF-1 a CF-5).
// A resposta de /api/tokenomics/camadas é inventada e mockada aqui, por `camada`, `periodo` e `pagina`. Os números da cena pequena (factory, a3) batem com tests/unit/camadas-fundo.spec.ts (NV-1 a NV-9);
// a tarefa 102 (120 agentes) e a execução 7 (130 chamadas, seis páginas) são cenas de tamanho real só do mock, com a soma escrita como conta.
// Nomes inventados: "Padaria Aurora", "Horta Vizinha", "Fornada de domingo", "Vitrine de sábado". Nenhum dado real.
// Conta do gráfico (22 e 23/12, em São Paulo): 22/12 = 3 chamadas, entrou 33.000, saiu 300; 23/12 = 31 chamadas, entrou 341.500, saiu 3.100 (total 374.500 e 3.400, como o nível da padaria).
import type { Page } from "@playwright/test";
import { expect, test, type App } from "./app";
import { DADOS_TRES, fabricasDe } from "./tokenomics-dados";
import { rotaTokenomics } from "./tokenomics-leitura";

test.use({ timezoneId: "America/Sao_Paulo" });
test.describe.configure({ timeout: 120_000 });
expect.configure({ timeout: 15_000 });

const SOMA0 = { chamadas: 0, ferramentas: 0, nova: 0, gravada: 0, relida: 0, sai: 0, raciocinio: 0, nanoUsd: null as number | null, semPreco: 0 };
const DIAS = [
  { chave: "2026-12-22", entra: 33000, sai: 300, chamadas: 3 },
  { chave: "2026-12-23", entra: 341500, sai: 3100, chamadas: 31 },
];
const HORAS = Array.from({ length: 24 }, (_, h) => ({ chave: `2026-12-24T${h}`, entra: h === 0 ? 11000 : 0, sai: h === 0 ? 100 : 0, chamadas: h === 0 ? 1 : 0 }));

/** A resposta do servidor para o nível pedido: o mesmo formato de montaCamadas (tarefa, agente, paginação e gráfico). */
function resposta(url: URL) {
  const q = url.searchParams;
  const camada = q.get("camada") ?? "tudo";
  const periodo = q.get("periodo") ?? "mes";
  const base = (nivel: string, caminho: { nivel: string; id: string | number; nome: string }[], linhas: unknown[], total = SOMA0, extra = {}) => ({
    nivel,
    caminho,
    total,
    linhas,
    quantas: linhas.length,
    pagina: null,
    paginas: null,
    noTempo: periodo === "dia" ? HORAS : DIAS,
    ...extra,
  });
  const tudo = [{ nivel: "tudo", id: "tudo", nome: "Tudo" }];
  const padaria = [...tudo, { nivel: "factory", id: "padaria", nome: "Padaria Aurora" }];
  const tarefa102 = [...padaria, { nivel: "tarefa", id: 102, nome: "Fornada de domingo" }];
  if (camada === "tudo")
    return base("tudo", tudo, [
      { id: "padaria", nome: "Padaria Aurora", chamadas: 34, ferramentas: 4, nova: 34000, gravada: 500, relida: 340000, sai: 3400, raciocinio: 1020, nanoUsd: 3, semPreco: 0 },
      { id: "horta", nome: "Horta Vizinha", chamadas: 2, ferramentas: 0, nova: 2000, gravada: 0, relida: 20000, sai: 200, raciocinio: 60, nanoUsd: null, semPreco: 1 },
      { id: "sem-factory", nome: "Sem factory", chamadas: 1, ferramentas: 0, nova: 1000, gravada: 0, relida: 10000, sai: 100, raciocinio: 30, nanoUsd: 1, semPreco: 0 },
    ]);
  if (camada === "fpadaria")
    return base("factory", padaria, [
      { id: 104, nome: "Vitrine de sábado", chamadas: 27, ferramentas: 0, nova: 27000, gravada: 0, relida: 270000, sai: 2700, raciocinio: 810, nanoUsd: 2, semPreco: 0 },
      { id: 102, nome: "Fornada de domingo", chamadas: 4, ferramentas: 1, nova: 4000, gravada: 500, relida: 40000, sai: 400, raciocinio: 120, nanoUsd: 1, semPreco: 0 },
      { id: 101, nome: "Cardápio da semana", chamadas: 2, ferramentas: 2, nova: 2000, gravada: 0, relida: 20000, sai: 200, raciocinio: 60, nanoUsd: 1, semPreco: 0 },
      { id: "fora", nome: "Fora de tarefa", chamadas: 1, ferramentas: 1, nova: 1000, gravada: 0, relida: 10000, sai: 100, raciocinio: 30, nanoUsd: 1, semPreco: 0 },
    ]);
  if (camada === "t102") {
    // 120 agentes (mais de 100, como na conta real): a execução 3 e a 2, e 118 inventadas, para passar de oito linhas
    const inventados = 118;
    const agentes = [
      { id: 3, nome: "genai-architect · Fornada de domingo", papel: "supervisor", especialista: "genai-architect", modelos: ["claude-sonnet-5-6"], trace: "/traces/3", chamadas: 2, ferramentas: 0, nova: 2000, gravada: 500, relida: 20000, sai: 200, raciocinio: 60, nanoUsd: 1, semPreco: 0 },
      { id: 2, nome: "especialista-telas · Fornada de domingo", papel: "worker", especialista: "especialista-telas", modelos: ["claude-sonnet-5-6"], trace: "/traces/2", chamadas: 2, ferramentas: 1, nova: 2000, gravada: 0, relida: 20000, sai: 200, raciocinio: 60, nanoUsd: 1, semPreco: 0 },
      ...Array.from({ length: inventados }, (_, i) => ({ id: 20 + i, nome: `Agente Inventado ${i}`, papel: "worker", especialista: "especialista-telas", modelos: ["claude-sonnet-5-6"], trace: `/traces/${20 + i}`, chamadas: 1, ferramentas: 0, nova: 1000, gravada: 0, relida: 10000, sai: 100, raciocinio: 30, nanoUsd: 1, semPreco: 0 })),
    ];
    // conta: a 3 (2 chamadas), a 2 (2) e 118 com uma cada = 122 chamadas; novos 2.000 + 2.000 + 118 × 1.000
    return base("tarefa", tarefa102, agentes, { chamadas: 2 + 2 + inventados, ferramentas: 1, nova: 2000 + 2000 + inventados * 1000, gravada: 500, relida: 20000 + 20000 + inventados * 10000, sai: 200 + 200 + inventados * 100, raciocinio: 60 + 60 + inventados * 30, nanoUsd: 2 + 2 + inventados, semPreco: 0 });
  }
  if (camada === "a3" && periodo === "dia")
    // hoje não há chamada desta execução: o nível existe, sem linha
    return base("agente", [...tarefa102, { nivel: "agente", id: 3, nome: "genai-architect · Fornada de domingo" }], [], SOMA0, { noTempo: HORAS });
  if (camada === "a3") {
    const chamada = (id: number, em: string, gravada: number) => ({ id, em, modelo: "claude-sonnet-5-6", trace: `/traces/3?span=m${id}`, nova: 1000, gravada, relida: 10000, sai: 100, raciocinio: 30, nanoUsd: 1, semPreco: 0 });
    return base("agente", [...tarefa102, { nivel: "agente", id: 3, nome: "genai-architect · Fornada de domingo" }], [chamada(6, "2026-12-23T10:30:00Z", 500), chamada(7, "2026-12-24T02:30:00Z", 0)], { chamadas: 2, ferramentas: 0, nova: 2000, gravada: 500, relida: 20000, sai: 200, raciocinio: 60, nanoUsd: 2, semPreco: 0 }, { pagina: 1, paginas: 1, quantas: 2 });
  }
  if (camada === "a7") {
    // 130 chamadas (mais de 100) de 25 em 25: seis páginas, a última com 5 (ids 13 a 142; o modelo e a hora são inventados)
    const pagina = Number(q.get("pagina") ?? "1");
    const todas = Array.from({ length: 130 }, (_, i) => ({ id: 13 + i, em: new Date(Date.parse("2026-12-23T16:00:00Z") + i * 60_000).toISOString().replace(".000", ""), modelo: "claude-sonnet-5-6", trace: `/traces/7?span=m${13 + i}`, nova: 1000, gravada: 0, relida: 10000, sai: 100, raciocinio: 30, nanoUsd: 1, semPreco: 0 }));
    const fatia = todas.slice((pagina - 1) * 25, pagina * 25);
    return base("agente", [...padaria, { nivel: "tarefa", id: 104, nome: "Vitrine de sábado" }, { nivel: "agente", id: 7, nome: "genai-architect · Vitrine de sábado" }], fatia, { chamadas: 130, ferramentas: 0, nova: 130000, gravada: 0, relida: 1300000, sai: 13000, raciocinio: 3900, nanoUsd: 130, semPreco: 0 }, { pagina, paginas: 6, quantas: 130 });
  }
  return base("tudo", tudo, []);
}

/** Abre a aba com os dados inventados; o nível vem do endereço (`camada`), como na tela. */
async function abre(page: Page, app: App, caminho = "/tokenomics?periodo=semana", o: { idioma?: "pt" | "es" | "en"; largura?: number; altura?: number } = {}) {
  await page.context().addCookies([{ name: "obs-idioma-escolhido", value: o.idioma ?? "pt", url: app.origin }]);
  await page.setViewportSize({ width: o.largura ?? 1272, height: o.altura ?? 649 });
  await rotaTokenomics(page, (r) => r.fulfill({ json: DADOS_TRES }));
  await page.route(/\/api\/factories(\?.*)?$/, (r) => r.fulfill({ json: fabricasDe(new URL(r.request().url()).searchParams.get("periodo") ?? "semana") }));
  await page.route(/\/api\/tokenomics\/camadas(\?.*)?$/, (r) => r.fulfill({ json: resposta(new URL(r.request().url())) }));
  await page.goto(app.url(caminho));
  await expect(page.locator("#b1 h1")).toBeVisible();
  await expect(page.locator("#camadas")).toBeVisible();
}

test("CF-1 (B-1, B-3): cinco cliques de tudo até o texto da chamada na aba Traces; o endereço guarda o nível, recarregar e o voltar mantêm, e Esc sobe", async ({ page, start }) => {
  const app = await start();
  await abre(page, app);
  // 1: a factory; 2: a tarefa; 3: a execução (o agente); 4: a chamada abre; 5: o link para o texto em Traces
  await page.locator('#camadas [data-linha="padaria"]').click();
  await expect(page).toHaveURL(/camada=fpadaria/);
  await page.locator('#camadas [data-linha="102"]').click();
  await expect(page).toHaveURL(/camada=t102/);
  await page.locator('#camadas [data-linha="3"]').click();
  await expect(page).toHaveURL(/camada=a3/);
  await expect(page.locator("#camadas nav")).toContainText("Fornada de domingo");
  await page.locator('#camadas [data-linha="6"]').click();
  await expect(page.locator('#camadas a[href="/traces/3?span=m6"]')).toBeVisible();
  // `factory` e `tarefa` do endereço não mudam com a descida
  await expect(page).not.toHaveURL(/[?&]factory=/);
  // recarregar abre no mesmo nível (a execução 3, com as chamadas)
  await page.reload();
  await expect(page.locator('#camadas [data-linha="6"]')).toBeVisible();
  // o voltar do navegador sobe um nível: de a3 para t102
  await page.goBack();
  await expect(page).toHaveURL(/camada=t102/);
  await expect(page.locator('#camadas [data-linha="3"]')).toBeVisible();
  // Esc sobe mais um nível (de t102 para fpadaria) e o foco volta à linha de origem
  await page.locator('#camadas [data-linha="3"]').focus();
  await page.keyboard.press("Escape");
  await expect(page).toHaveURL(/camada=fpadaria/);
  await expect(page.locator('#camadas [data-linha="102"]')).toBeFocused();
});

test("CF-2 (B-1, B-2, R-10): o nível de agentes mostra oito e 'Ver todas (120)'; as chamadas vêm de 25 em 25 (130 em seis páginas), com hora, modelo e link", async ({ page, start }) => {
  const app = await start();
  await abre(page, app, "/tokenomics?periodo=semana&camada=t102");
  // 120 agentes: oito aparecem e o resto está em "Ver todas (120)"
  await expect(page.locator("#camadas [data-linha]")).toHaveCount(8);
  await expect(page.locator("#camadas")).toContainText("Ver todas (120)");
  await page.locator("#camadas").getByRole("button", { name: "Ver todas (120)" }).click();
  await expect(page.locator("#camadas [data-linha]")).toHaveCount(120);
  // a linha da execução diz o papel, o especialista e o modelo (o papel sai com maiúscula na tela: a busca não diferencia)
  await expect(page.locator('#camadas [data-linha="2"]')).toContainText(/worker/i);
  await expect(page.locator('#camadas [data-linha="2"]')).toContainText("especialista-telas");
  await expect(page.locator('#camadas [data-linha="2"]')).toContainText(/sonnet/i);
  // a execução 7 tem 130 chamadas: 25 na primeira página (ids 13 a 37), e 130 = 5 × 25 + 5, então a sexta tem 5 (138 a 142)
  await page.goto(app.url("/tokenomics?periodo=semana&camada=a7"));
  await expect(page.locator("#camadas [data-linha]")).toHaveCount(25);
  await expect(page.locator('#camadas [data-linha="13"]')).toBeVisible();
  for (let pagina = 2; pagina <= 6; pagina++) await page.locator('#camadas [data-pagina="proxima"]').click();
  await expect(page.locator("#camadas [data-linha]")).toHaveCount(5);
  await expect(page.locator('#camadas [data-linha="142"]')).toBeVisible();
  await expect(page.locator('#camadas [data-pagina="proxima"]')).toHaveCount(0);
  // cada chamada mostra a hora e o modelo na própria linha; o link ao texto fica na expansão (CF-1)
  await expect(page.locator('#camadas [data-linha="142"]')).toContainText(/sonnet/i);
});

test("CF-3 (B-6, B-7): o gráfico tem dois painéis no mesmo eixo, a partir de zero; clicar num dia leva a página para ele; em Hoje as barras são horas", async ({ page, start }) => {
  const app = await start();
  await abre(page, app, "/tokenomics?periodo=semana&camada=fpadaria");
  const entrou = page.locator('#camadas [data-grafico="entrou"]');
  const saiu = page.locator('#camadas [data-grafico="saiu"]');
  await expect(entrou.locator("button[data-dia]")).toHaveCount(2);
  await expect(saiu.locator("button[data-dia]")).toHaveCount(2);
  // mesmo eixo: a barra do dia 23 tem o mesmo x nos dois painéis e a base no zero (a mesma linha de base)
  // a medida é da barra (span.camadas-grafico-barra), não do botão, que ocupa a coluna inteira
  const barra = (painel: typeof entrou, dia: string) => painel.locator(`button[data-dia="${dia}"] .camadas-grafico-barra`);
  const a = await barra(entrou, "2026-12-23").boundingBox();
  const b = await barra(saiu, "2026-12-23").boundingBox();
  const base22 = await barra(entrou, "2026-12-22").boundingBox();
  expect(Math.abs(a!.x - b!.x)).toBeLessThan(0.5);
  expect(Math.abs(a!.y + a!.height - (base22!.y + base22!.height))).toBeLessThan(0.5);
  // 341.500 e 33.000: a barra do dia 23 é 10,35 vezes a do dia 22 (mesma escala, a partir de zero)
  expect(a!.height / base22!.height).toBeGreaterThan(10.1);
  expect(a!.height / base22!.height).toBeLessThan(10.6);
  // clicar no dia 23 leva a página para ele: o intervalo passa a ser 23/12 (de e até)
  const pedido = page.waitForRequest((r) => r.url().includes("periodo=intervalo") && r.url().includes("from=2026-12-23") && r.url().includes("to=2026-12-23"));
  await entrou.locator('button[data-dia="2026-12-23"]').click();
  await pedido;
  await expect(page.locator("#f-de")).toHaveValue("23/12/2026");
  await expect(page.locator("#f-ate")).toHaveValue("23/12/2026");
  // em Hoje o gráfico tem 24 horas, e nenhuma é botão (não leva a lugar nenhum)
  await page.goto(app.url("/tokenomics?periodo=dia&camada=fpadaria"));
  await expect(page.locator('#camadas [data-grafico="entrou"] span[data-hora]')).toHaveCount(24);
  await expect(page.locator('#camadas [data-grafico="entrou"] button[data-dia]')).toHaveCount(0);
});

test("CF-4 (B-8): trocar de período mantém o nível quando há dado; sem dado, a frase diz isso e 'Voltar' sobe um nível", async ({ page, start }) => {
  const app = await start();
  await abre(page, app, "/tokenomics?periodo=semana&camada=a3");
  await expect(page.locator("#camadas [data-linha]")).toHaveCount(2);
  // "Mês" tem dado para a execução 3: o nível fica
  await page.getByRole("group", { name: "Período" }).getByRole("button", { name: "Mês" }).click();
  await expect(page).toHaveURL(/camada=a3/);
  await expect(page.locator("#camadas [data-linha]")).toHaveCount(2);
  // "Hoje" não tem chamada desta execução: a frase diz que não há dado, e 'Voltar' leva à tarefa
  await page.getByRole("group", { name: "Período" }).getByRole("button", { name: "Hoje" }).click();
  await expect(page.locator("#camadas [data-sem-dado]")).toContainText("Não há dado neste período para este nível");
  await page.locator("#camadas [data-sem-dado]").getByRole("button", { name: "Voltar" }).click();
  await expect(page).toHaveURL(/camada=t102/);
  await expect(page.locator('#camadas [data-linha="3"]')).toBeVisible();
});

test("CF-5 (B-9, R-12): teclado desce e sobe com o foco na linha certa; em 390 px nada rola para o lado, e o bloco sai em espanhol e inglês", async ({ page, start }) => {
  const app = await start();
  await abre(page, app, "/tokenomics?periodo=semana&camada=t102");
  // Enter na execução 3 desce e põe o foco na primeira chamada; Esc sobe e devolve o foco à execução
  await page.locator('#camadas [data-linha="3"]').focus();
  await page.keyboard.press("Enter");
  await expect(page.locator('#camadas [data-linha="6"]')).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page).toHaveURL(/camada=t102/);
  await expect(page.locator('#camadas [data-linha="3"]')).toBeFocused();
  // o parágrafo do bloco não passa de 66 letras: a sonda é um span com 66 "n" na fonte do próprio parágrafo, medida no navegador (sem ch)
  await abre(page, app, "/tokenomics?periodo=semana&camada=a3", { largura: 1272, altura: 649 });
  const medida = await page.evaluate(() => {
    const p = document.querySelector<HTMLElement>("#camadas > p")!;
    const sonda = document.createElement("span");
    sonda.textContent = "n".repeat(66);
    sonda.style.cssText = `position:absolute;visibility:hidden;white-space:nowrap;font:${getComputedStyle(p).font}`;
    document.body.appendChild(sonda);
    const sessentaESeis = sonda.getBoundingClientRect().width;
    sonda.remove();
    return { paragrafo: p.getBoundingClientRect().width, sessentaESeis };
  });
  expect(medida.paragrafo).toBeLessThanOrEqual(medida.sessentaESeis + 1);
  // em 390 px, sem rolar para o lado, nos três idiomas do bloco
  await abre(page, app, "/tokenomics?periodo=semana&camada=a3", { largura: 390, altura: 844 });
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  for (const idioma of ["es", "en"] as const) {
    await abre(page, app, "/tokenomics?periodo=semana&camada=a3", { idioma, largura: 390, altura: 844 });
    await expect(page.locator("#camadas h2")).not.toContainText("O que entra e o que sai");
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), idioma).toBe(true);
  }
});

test("CF-6 (B-14): em 1272 × 649 o nível de agentes mostra seis linhas inteiras, sem rolagem própria da lista, em duas colunas; em 390 px, uma coluna", async ({ page, start }) => {
  const app = await start();
  await abre(page, app, "/tokenomics?periodo=semana&camada=t102", { largura: 1272, altura: 649 });
  // o bloco no alto da janela: as seis primeiras linhas inteiras cabem na janela (topo ≥ 0, base ≤ 649)
  await page.locator("#camadas").evaluate((el) => el.scrollIntoView());
  const cabem = await page.locator("#camadas [data-linha]").evaluateAll((els) => els.slice(0, 6).filter((el) => {
    const r = el.getBoundingClientRect();
    return r.top >= 0 && r.bottom <= window.innerHeight;
  }).length);
  expect(cabem).toBe(6);
  // a lista não tem rolagem própria
  const lista = page.locator("#camadas .camadas-lista");
  await expect.poll(() => lista.evaluate((el) => el.scrollHeight <= el.clientHeight + 1)).toBe(true);
  // duas colunas em tela larga: a grade da lista tem duas faixas
  await expect.poll(() => lista.evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(" ").length)).toBe(2);
  // em 390 px, uma coluna só
  await abre(page, app, "/tokenomics?periodo=semana&camada=t102", { largura: 390, altura: 844 });
  await expect.poll(() => page.locator("#camadas .camadas-lista").evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(" ").length)).toBe(1);
});
