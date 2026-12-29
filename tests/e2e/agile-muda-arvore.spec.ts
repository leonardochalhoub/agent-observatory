// F85 folha 2 (agile-novo-epico): o botão "Novo épico" da árvore da aba Agile e o diálogo, com AM-5, AM-6 (nome vazio e repetido)
// e a largura e o idioma do diálogo (A-12 e A-13 no diálogo). Dados inventados: factories "Padaria" (padaria) e "Horta" (horta),
// épicos EP-1 e EP-2 da padaria, do agileResposta() de agile-epicos-cena.ts. Nada vai para o registro: a gravação é um mock do navegador,
// e OBS_AGILE é a pasta temporária que o start() cria (o servidor nunca grava aqui).
// Marcação e textos: ~/.local/share/agent-observatory-specs/F85/ensaio.mjs (função monta) e agile-muda.json.
import { type Page } from "@playwright/test";
import { expect, test } from "./app";
import { EPICOS, resposta } from "./agile-epicos-cena";

// 14:30 de São Paulo (UTC-3) = 17:30Z do dia 24/12/2026
const AGORA = new Date("2026-12-24T17:30:00Z");
// Medidas do ensaio: 1272 × 649 (desenho), 984 × 662, 390 × 844, 360 × 740 (F3)
const LARGURAS: [number, number][] = [
  [1272, 649],
  [984, 662],
  [390, 844],
  [360, 740],
];
const IDIOMAS = ["pt", "es", "en"] as const;
type Idioma = (typeof IDIOMAS)[number];

// Textos do diálogo por idioma, da tabela agile-muda.json (chave em português à esquerda)
const TEXTO: Record<Idioma, { tit: string; nome: string; dica: string; obj: string; objDica: string; cor: string; cancela: string; cria: string; vazio: string; repete: string; cores: string[] }> = {
  pt: { tit: "Novo épico", nome: "Nome do épico", dica: "O que muda para quem usa", obj: "Objetivo", objDica: "Por que isso existe", cor: "Cor", cancela: "Cancelar", cria: "Criar épico", vazio: "Dê um nome ao épico.", repete: "Padaria já tem um épico com este nome.", cores: ["Terracota", "Petróleo", "Ocre", "Ameixa", "Oliva", "Ardósia", "Rosa", "Pedra"] },
  es: { tit: "Nueva épica", nome: "Nombre de la épica", dica: "Qué cambia para quien lo usa", obj: "Objetivo", objDica: "Por qué existe", cor: "Color", cancela: "Cancelar", cria: "Crear épica", vazio: "Ponle un nombre a la épica.", repete: "Padaria ya tiene una épica con este nombre.", cores: ["Terracota", "Petróleo", "Ocre", "Ciruela", "Oliva", "Pizarra", "Rosa", "Piedra"] },
  en: { tit: "New epic", nome: "Epic name", dica: "What changes for whoever uses it", obj: "Goal", objDica: "Why it exists", cor: "Color", cancela: "Cancel", cria: "Create epic", vazio: "Give the epic a name.", repete: "Padaria already has an epic with this name.", cores: ["Terracotta", "Teal", "Ochre", "Plum", "Olive", "Slate", "Rose", "Stone"] },
};
// Palavras do diálogo em português: em es e en não podem aparecer (o nome e o objetivo do épico ficam como foram escritos)
const PT_SO = ["Novo épico", "Nome do épico", "O que muda para quem usa", "Por que isso existe", "Criar épico", "Dê um nome ao épico.", "Ardósia"];

/** Serve `/api/agile` com a árvore inventada e os épicos que forem criados (o mock guarda o que o POST mandou). */
async function abreArvore(page: Page, app: { url: (p: string) => string }, idioma: Idioma, largura = 1272, altura = 649) {
  await page.clock.setFixedTime(AGORA);
  await page.context().addCookies([{ name: "obs-idioma-escolhido", value: idioma, url: app.url("/") }]);
  const criados: any[] = [];
  const gravacoes: { url: string; corpo: any }[] = [];
  await page.route(/\/api\/agile(\?.*)?$/, (r) => r.fulfill({ json: { ...resposta(), epicos: [...EPICOS, ...criados] } }));
  await page.route("**/api/agile/epicos", async (r) => {
    const corpo = r.request().postDataJSON();
    gravacoes.push({ url: r.request().url(), corpo });
    // EPICOS vai até EP-7 (7 épicos): o primeiro criado é EP-8 (7 + 1), o segundo EP-9
    criados.push({ chave: `EP-${EPICOS.length + 1 + criados.length}`, factory: corpo.factory, nome: corpo.nome, objetivo: corpo.objetivo, cor: corpo.cor });
    return r.fulfill({ json: { versao: gravacoes.length } });
  });
  await page.setViewportSize({ width: largura, height: altura });
  await page.goto(app.url("/agile"));
  await expect(page.locator("section.agile-resumo")).toBeVisible();
  return { gravacoes, criados };
}
/** A seção de uma factory, pelo nome dela no cabeçalho (`b`). */
const factoria = (page: Page, nome: string) => page.locator("section.agile-factory").filter({ has: page.locator(`b:text-is("${nome}")`) });
/** Abre a factory e devolve o botão "Novo épico" dela (o último filho, D4). */
async function novoEpico(page: Page, nome: string, idioma: Idioma = "pt") {
  await page.locator(".agile-factory-cab").filter({ has: page.locator(`b:text-is("${nome}")`) }).click();
  const botao = factoria(page, nome).locator("button.agile-novo");
  await expect(botao).toHaveText(TEXTO[idioma].tit);
  await botao.click();
  return page.getByRole("dialog");
}

test.use({ timezoneId: "America/Sao_Paulo" });
test.afterEach(async ({ page }) => page.unrouteAll({ behavior: "ignoreErrors" }));

test("AM-5 (A-4, R-4): 'Novo épico' da árvore abre o diálogo da factory, o nome ganha o foco, e criar põe a linha dele naquela factory", async ({ page, start }) => {
  const app = await start();
  const { gravacoes } = await abreArvore(page, app, "pt");
  const dialogo = await novoEpico(page, "Padaria");
  await expect(dialogo).toBeVisible();
  // o diálogo diz a factory em que o botão foi clicado (D4): "Padaria", sem pedir a factory
  await expect(dialogo.locator("p").first()).toHaveText("Padaria");
  await expect(dialogo.getByLabel(TEXTO.pt.nome)).toBeFocused();
  await dialogo.getByLabel(TEXTO.pt.nome).fill("Boreal pronto");
  await dialogo.getByRole("button", { name: TEXTO.pt.cria }).click();
  // criar fecha o diálogo e a gravação leva a factory do lugar clicado, sem a cor escolhida à mão
  await expect(dialogo).toBeHidden();
  expect(gravacoes).toHaveLength(1);
  expect(Object.keys(gravacoes[0]!.corpo).sort()).toEqual(["cor", "factory", "nome", "objetivo"]);
  expect(gravacoes[0]!.corpo).toMatchObject({ factory: "padaria", nome: "Boreal pronto", objetivo: "" });
  // a cor é uma das oito (D6: a menos usada na factory, que já vem marcada)
  expect(["terracota", "petroleo", "ocre", "ameixa", "oliva", "ardosia", "rosa", "pedra"]).toContain(gravacoes[0]!.corpo.cor);
  // a linha nasce na Padaria e não aparece na Horta (a Padaria tinha EP-1 e EP-2; agora tem três épicos)
  await expect(factoria(page, "Padaria").locator(".agile-epico").filter({ hasText: "Boreal pronto" })).toHaveCount(1);
  await expect(factoria(page, "Horta").getByText("Boreal pronto")).toHaveCount(0);
  // o foco vai para a linha nova (A-4: "com o foco nela")
  await expect(page.locator(":focus")).toContainText("Boreal pronto");
});

test("AM-5b (B-1, B-2): o épico sem história aparece dentro da Padaria em Semana, Mês, Geral e num intervalo sem história dela; EP-1 e EP-2 saem só nesse intervalo", async ({ page, start }) => {
  const app = await start();
  const { criados } = await abreArvore(page, app, "pt");
  // o servidor devolve todos os épicos: o recém-criado (EP-8) vem sem nenhuma história
  criados.push({ chave: "EP-8", factory: "padaria", nome: "Boreal pronto", objetivo: "", cor: "pedra" });
  // EP-1 e EP-2 têm história em Semana, Mês e Geral; de 12 a 17/12 só têm história fora do intervalo
  const periodos = [
    { caminho: "/agile", antigosAparecem: true },
    { caminho: "/agile?periodo=mes", antigosAparecem: true },
    { caminho: "/agile?periodo=geral", antigosAparecem: true },
    { caminho: "/agile?periodo=intervalo&de=2026-12-12&ate=2026-12-17", antigosAparecem: false },
  ];
  for (const { caminho, antigosAparecem } of periodos) {
    await page.goto(app.url(caminho));
    await expect(page.locator("section.agile-resumo")).toBeVisible();
    await page.locator(".agile-factory-cab").filter({ has: page.locator('b:text-is("Padaria")') }).click();
    // B-1: a Padaria aparece mesmo sem história no período, e o épico recém-criado fica dentro dela
    await expect(factoria(page, "Padaria")).toBeVisible();
    await expect(factoria(page, "Padaria").locator(".agile-epico").filter({ hasText: "Boreal pronto" })).toHaveCount(1);
    // B-2: EP-1 e EP-2 saem da árvore no intervalo em que não têm história
    const arvore = page.locator(".agile-arvore");
    await expect(arvore.getByText("Pão quente na hora certa")).toHaveCount(antigosAparecem ? 1 : 0);
    await expect(arvore.getByText("Estoque sem pressa")).toHaveCount(antigosAparecem ? 1 : 0);
  }
});

test("AM-6 (A-5, R-5): nome vazio e nome repetido na mesma factory ficam no campo, o objetivo escrito continua lá, e a mesma palavra em outra factory vale", async ({ page, start }) => {
  const app = await start();
  const { gravacoes } = await abreArvore(page, app, "pt");
  const dialogo = await novoEpico(page, "Padaria");
  // 1) sem nome: o aviso fica embaixo do campo, ligado por aria-describedby, e o objetivo não some
  await dialogo.getByLabel(TEXTO.pt.obj).fill("Um objetivo digitado");
  await dialogo.getByRole("button", { name: TEXTO.pt.cria }).click();
  const nome = dialogo.getByLabel(TEXTO.pt.nome);
  await expect(dialogo.locator(".erro")).toHaveText(TEXTO.pt.vazio);
  await expect(nome).toHaveAttribute("aria-invalid", "true");
  await expect(nome).toHaveAttribute("aria-describedby", /.+/);
  await expect(dialogo.getByLabel(TEXTO.pt.obj)).toHaveValue("Um objetivo digitado");
  // 2) o EP-1 da Padaria se chama "Pão quente na hora certa": digitado em caixa alta, com o mesmo acento, tem que ser recusado
  await nome.fill("PÃO QUENTE NA HORA CERTA");
  await dialogo.getByRole("button", { name: TEXTO.pt.cria }).click();
  await expect(dialogo.locator(".erro")).toHaveText(TEXTO.pt.repete);
  await expect(dialogo.getByLabel(TEXTO.pt.obj)).toHaveValue("Um objetivo digitado");
  // nada foi gravado: 0 pedidos, porque o nome vazio e o repetido são recusados antes do POST
  expect(gravacoes).toHaveLength(0);
  // 3) a mesma palavra em outra factory é aceita: Horta não tem "Pão quente na hora certa"
  await dialogo.getByRole("button", { name: TEXTO.pt.cancela }).click();
  await expect(dialogo).toBeHidden();
  const outra = await novoEpico(page, "Horta");
  await outra.getByLabel(TEXTO.pt.nome).fill("Pão quente na hora certa");
  await outra.getByRole("button", { name: TEXTO.pt.cria }).click();
  await expect(outra).toBeHidden();
  expect(gravacoes).toHaveLength(1);
  expect(gravacoes[0]!.corpo).toMatchObject({ factory: "horta", nome: "Pão quente na hora certa" });
});

test("AM-6b (A-9, R-9): o servidor responde 500 ao criar; o diálogo fica aberto, com o escrito, e 'Tentar de novo' resolve", async ({ page, start }) => {
  const app = await start();
  await abreArvore(page, app, "pt");
  let falhas = 0;
  await page.route("**/api/agile/epicos", async (r) => (falhas++ === 0 ? r.fulfill({ status: 500, json: { erro: "não foi possível gravar" } }) : r.fallback()));
  const dialogo = await novoEpico(page, "Padaria");
  await dialogo.getByLabel(TEXTO.pt.nome).fill("Boreal pronto");
  await dialogo.getByRole("button", { name: TEXTO.pt.cria }).click();
  await expect(dialogo).toContainText("Não consegui criar o épico.");
  await expect(dialogo.getByLabel(TEXTO.pt.nome)).toHaveValue("Boreal pronto");
  await dialogo.getByRole("button", { name: "Tentar de novo" }).click();
  await expect(dialogo).toBeHidden();
});

test("AM-10 (A-4, gravação pendente): editar durante o POST preserva o texto novo sem perder a criação", async ({ page, start }) => {
  const app = await start();
  const { gravacoes } = await abreArvore(page, app, "pt");
  let iniciou!: () => void;
  const postIniciado = new Promise<void>((resolve) => { iniciou = resolve; });
  let libera!: () => void;
  const respostaPost = new Promise<void>((resolve) => { libera = resolve; });
  await page.route("**/api/agile/epicos", async (r) => {
    if (r.request().method() !== "POST") return r.fallback();
    iniciou();
    await respostaPost;
    return r.fallback();
  });
  const dialogo = await novoEpico(page, "Padaria");
  const nome = dialogo.getByLabel(TEXTO.pt.nome);
  const objetivo = dialogo.getByLabel(TEXTO.pt.obj);
  await nome.fill("Épico inicial");
  await objetivo.fill("Objetivo inicial");
  const botaoCriar = dialogo.getByRole("button", { name: TEXTO.pt.cria });
  await botaoCriar.click();
  await postIniciado;
  if (!(await nome.isEditable())) {
    await expect(objetivo).not.toBeEditable();
    // Bloquear edição é aceitável quando a ação iniciada termina; os campos continuam identificados.
    await expect(nome).toHaveAccessibleName(TEXTO.pt.nome);
    await expect(objetivo).toHaveAccessibleName(TEXTO.pt.obj);
    libera();
    await expect(dialogo).toBeHidden();
  } else {
    // Com edição disponível, o texto digitado durante o POST não pode sumir quando ele responde.
    await nome.fill("Nome editado durante a gravação");
    await objetivo.fill("Objetivo editado durante a gravação");
    libera();
    await expect.poll(async () => !(await dialogo.isVisible()) || await botaoCriar.isEnabled()).toBe(true);
    await expect(dialogo).toBeVisible();
    await expect(nome).toHaveValue("Nome editado durante a gravação");
    await expect(objetivo).toHaveValue("Objetivo editado durante a gravação");
  }
  expect(gravacoes).toHaveLength(1);
  expect(gravacoes[0]!.corpo).toMatchObject({ factory: "padaria", nome: "Épico inicial", objetivo: "Objetivo inicial" });
});

for (const [largura, altura] of LARGURAS) {
  test(`AM-8d (A-12, A-13 no diálogo) a ${largura} × ${altura}: o diálogo cabe inteiro na janela, nada rola para o lado, as oito cores têm 44 px, e nos três idiomas nada do português fica`, async ({ page, start }) => {
    const app = await start();
    for (const idioma of IDIOMAS) {
      await abreArvore(page, app, idioma, largura, altura);
      const t = TEXTO[idioma];
      const dialogo = await novoEpico(page, "Padaria", idioma);
      await expect(dialogo).toBeVisible();
      const m = await dialogo.boundingBox();
      // a caixa do diálogo inteira dentro da janela
      expect(m!.x, `${idioma} ${largura}: a esquerda do diálogo`).toBeGreaterThanOrEqual(0);
      expect(m!.x + m!.width, `${idioma} ${largura}: a direita do diálogo`).toBeLessThanOrEqual(largura);
      expect(m!.y, `${idioma} ${largura}: o topo do diálogo`).toBeGreaterThanOrEqual(0);
      expect(m!.y + m!.height, `${idioma} ${largura}: o pé do diálogo`).toBeLessThanOrEqual(altura);
      // nada rola para o lado na página
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${idioma} ${largura}: rola para o lado`).toBeLessThanOrEqual(0);
      // as oito cores: 44 × 44 cada, com o nome da cor em aria-label e em title (ensaio: mesma ordem da tabela)
      const cores = dialogo.locator(".agile-cores label");
      await expect(cores).toHaveCount(8);
      for (const b of await cores.all()) {
        const c = await b.boundingBox();
        expect(c!.width, `${idioma} ${largura}: cor mais estreita que 44 px`).toBe(44);
        expect(c!.height, `${idioma} ${largura}: cor mais baixa que 44 px`).toBe(44);
      }
      const nomes = await dialogo.getByRole("radio").evaluateAll((els) => els.map((e) => e.getAttribute("aria-label")));
      expect(nomes, `${idioma}: nomes das cores`).toEqual(t.cores);
      // idioma: em es e en, nenhum texto do diálogo fica em português (o nome e o objetivo do épico não são traduzidos e não entram aqui)
      if (idioma !== "pt") {
        const texto = await dialogo.innerText();
        for (const palavra of PT_SO) expect(texto, `${idioma}: "${palavra}" em português`).not.toContain(palavra);
      }
      await dialogo.getByRole("button", { name: t.cancela }).click();
      await expect(dialogo).toBeHidden();
    }
  });
}
