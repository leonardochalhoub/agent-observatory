// F86 agile-epico (parte 2): a página do épico, casos PE-1 a PE-8 do anexo H do spec F86, no navegador de teste.
// A cena é a de agile-epicos-cena.ts mais tests/fixtures/agile-epico/cena.json (relógio 2026-12-24 12:00 em São Paulo).
// Nenhum nome, tarefa, bot ou valor é real. Nenhum caso mede tempo de parede.
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { type Locator, type Page } from "@playwright/test";
import { expect, REPO, test } from "./app";
import { type Agile, EPICOS, HISTORIAS, resposta } from "./agile-epicos-cena";

test.use({ timezoneId: "America/Sao_Paulo" });
test.describe.configure({ timeout: 240_000 });
expect.configure({ timeout: 15_000 });

/** Passagem como no item B do spec: de, até (nulo: ainda está nela) e a situação. Instantes em milissegundos. */
type Passagem = [de: number, ate: number | null, estado: string];
/** Resposta de `/api/agile/trabalho`: passagens e custos por número de tarefa, épicos por chave. */
interface Trabalho {
  passagens: Record<string, Passagem[]>;
  custos: Record<string, number>;
  epicos: Record<string, { nanoUsd: number | null; semPreco: number; agentes: number; prontoQuando: string }>;
}
interface Cena {
  agora: number;
  extra: { epicos: Agile["epicos"]; historias: Agile["historias"] };
  trabalho: Trabalho;
}

const CENA: Cena = JSON.parse(readFileSync(join(REPO, "tests/fixtures/agile-epico/cena.json"), "utf8"));
/** Agora da cena: 2026-12-24 12:00 em São Paulo ("agora" do cena.json). */
const AGORA = new Date(CENA.agora);
/** Medida do desenho, como nas outras telas da aba. */
const ALTURA = 649;
/** A cena do épico: a da aba Agile, mais EP-8 e as histórias 62 e 81 a 86 (o "extra" do cena.json). */
const DADOS: Agile = resposta({
  epicos: [...EPICOS, ...CENA.extra.epicos],
  historias: [...HISTORIAS, ...CENA.extra.historias],
});

/*
 * Conta do `trabalho` da cena, feita à mão. US$ = custo em nano / 1e9.
 * - Custo por história (custos): PAD-12 12,50; PAD-13 2,25; PAD-19 0,60 (cancelada); PAD-81 0,40; PAD-82 0,60;
 *   PAD-83 1,50; PAD-84 3,20; PAD-85 9,75. Soma 30,80.
 * - EP-1 nanoUsd 29,80 (A-4): 1,00 a menos que a soma. Só cabe uma execução contada em duas histórias (a regra
 *   do épico tira as repetidas, F4). A cena não traz as execuções, então isso não é conferido aqui.
 * - EP-1 semPreco 3 e agentes 17 vêm da cena (A-4). PAD-14, PAD-20 e PAD-86 não têm custo na tabela; as chamadas
 *   não estão na cena, então não dá para conferir a contagem.
 * - EP-2 4,75 = PAD-15 0,75 + PAD-16 4,00. EP-3 14,60 = HOR-21 5,50 + HOR-22 9,10. EP-4 1,20 = OFI-31 1,20 (OFI-32
 *   sem custo). EP-6 15,10 = COR-51 14,20 + COR-52 0,90. EP-8 2,75 = ATE-62 2,75. Todos batem com a soma por história.
 * - EP-5 nanoUsd null: BIB-41 não tem custo. semPreco 5 e agentes 1 vêm da cena, sem execução para conferir.
 * - EP-7 nanoUsd null e agentes 0: ATE-61 está planejada e não tem execução.
 * - Passagens: as 24 histórias da cena têm passagem, sem buraco, sem duração zero, e a última com até nulo
 *   (conferido com um script antes de escrever este arquivo).
 */

/** Serve `/api/agile` e `/api/agile/trabalho` (o mock de /api/agile não pega a rota nova) e fixa o relógio. */
async function serve(page: Page, trabalhoFalha: () => boolean = () => false): Promise<void> {
  await page.clock.setFixedTime(AGORA);
  await page.route(/\/api\/agile(\?.*)?$/, (rota) => rota.fulfill({ json: DADOS }));
  await page.route(/\/api\/agile\/trabalho(\?.*)?$/, (rota) =>
    trabalhoFalha() ? rota.fulfill({ status: 500, json: { erro: "falha inventada" } }) : rota.fulfill({ json: CENA.trabalho }),
  );
}

/** Abre a página do épico e espera o nome dele aparecer. */
async function abreEpico(page: Page, app: { url: (p: string) => string }, chave: string, largura = 1272): Promise<void> {
  await page.setViewportSize({ width: largura, height: ALTURA });
  await page.goto(app.url(`/agile/epicos/${chave}`));
  await expect(page.locator(".ep-nome")).toBeVisible();
}

/** O grupo de histórias de uma situação ("andamento", "concluida", "cancelada", "planejada"). */
const grupo = (page: Page, situacao: string): Locator => page.locator(`section.ep-grupo[data-situacao="${situacao}"]`);
/** O valor de um campo do painel de detalhes, pelo nome do campo (o dd que vem logo depois do dt). */
const campo = (page: Page, nome: string): Locator =>
  page.locator(".ep-lado dt").filter({ hasText: nome }).locator("xpath=following-sibling::dd[1]");

test("PE-1 (A-1, R-1, D1): o nome do épico abre a página dele; o resto da linha abre e fecha as histórias; o botão do meio abre outra aba", async ({ page, start }) => {
  const app = await start();
  await serve(page);
  await page.setViewportSize({ width: 1272, height: ALTURA });
  await page.goto(app.url("/agile"));
  await expect(page.locator("section.agile-resumo")).toBeVisible();
  // a Padaria abre pelo teclado, como na árvore de hoje
  await page.locator(".agile-factory-cab").filter({ has: page.locator('b:text-is("Padaria")') }).locator(".agile-abre").focus();
  await page.keyboard.press("ArrowRight");
  const linha = page.locator(".agile-epico-linha").filter({ has: page.getByRole("link", { name: "Pão quente na hora certa" }) });
  const nome = linha.getByRole("link", { name: "Pão quente na hora certa" });
  await expect(nome).toHaveAttribute("href", "/agile/epicos/EP-1");
  // clique no espaço ao lado do nome: abre e fecha as histórias do épico
  const caixa = (await linha.boundingBox())!;
  const aoLado = { position: { x: caixa.width - 6, y: caixa.height / 2 } };
  const pad12 = page.locator(".agile-historia").filter({ has: page.locator('.agile-chave:text-is("PAD-12")') });
  await linha.click(aoLado);
  await expect(pad12).toBeVisible();
  await linha.click(aoLado);
  await expect(pad12).toBeHidden();
  // botão do meio: abre outra aba do navegador e a aba da árvore continua
  const nova = page.context().waitForEvent("page");
  await nome.click({ button: "middle" });
  const aba = await nova;
  await aba.waitForURL(/\/agile\/epicos\/EP-1$/);
  await aba.close();
  await expect(page).not.toHaveURL(/\/agile\/epicos\//);
  // clique comum no nome: abre a página do épico na mesma aba
  await nome.click();
  await expect(page).toHaveURL(/\/agile\/epicos\/EP-1$/);
  await expect(page.locator(".ep-nome")).toHaveText("Pão quente na hora certa");
  await page.unrouteAll({ behavior: "ignoreErrors" });
});

test("PE-2 (A-2, R-2, C): o EP-1 mostra 7 de 9 histórias e 23 de 33 pontos, com o Pronto quando; o EP-2 não tem Pronto quando", async ({ page, start }) => {
  const app = await start();
  await serve(page);
  await abreEpico(page, app, "EP-1");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Pão quente na hora certa");
  await expect(page).toHaveTitle("EP-1 · Pão quente na hora certa");
  // 9 histórias contam (sem as 2 canceladas); concluídas 13 e 81 a 86 = 7; pontos 33 no total, 23 nas concluídas
  await expect(page.getByRole("region", { name: "Andamento" }).locator(".agile-num")).toHaveText(["7 de 9", "23 de 33"]);
  await expect(page.getByRole("heading", { name: "Pronto quando" })).toBeVisible();
  await expect(page.locator(".ep-pronto")).toContainText(CENA.trabalho.epicos["EP-1"].prontoQuando);
  await abreEpico(page, app, "EP-2");
  await expect(page.getByRole("heading", { name: "Pronto quando" })).toHaveCount(0);
  await page.unrouteAll({ behavior: "ignoreErrors" });
});

test("PE-3 (A-3, R-3, D2): o EP-1 tem os grupos Em andamento, Planejada, Concluída e Cancelada; Concluída mostra 5, o Ver mais leva a 7 e o foco vai para a sexta", async ({ page, start }) => {
  const app = await start();
  await serve(page);
  await abreEpico(page, app, "EP-1");
  // grupos na ordem da árvore: 1 em andamento, 1 planejada, 7 concluídas, 2 canceladas
  await expect(page.locator("section.ep-grupo > h2")).toHaveText([/^Em andamento/, /^Planejada/, /^Concluída/, /^Cancelada/]);
  await expect(page.locator("section.ep-grupo > h2 span")).toHaveText([/^1 história/, /^1 história/, /^7 histórias/, /^2 histórias/]);
  // concluídas: 5 à vista e o botão; o clique mostra as 7, o botão some e o foco vai para a sexta
  const concluidas = grupo(page, "concluida");
  await expect(concluidas.locator(".agile-historia")).toHaveCount(5);
  const mais = concluidas.locator("button.ep-mais");
  await expect(mais).toHaveText("Ver mais 2");
  await mais.click();
  await expect(concluidas.locator(".agile-historia")).toHaveCount(7);
  await expect(mais).toHaveCount(0);
  await expect(concluidas.locator(".agile-historia").nth(5).locator("a.agile-titulo")).toBeFocused();
  // canceladas: 2 à vista, sem botão
  await expect(grupo(page, "cancelada").locator(".agile-historia")).toHaveCount(2);
  await expect(grupo(page, "cancelada").locator("button.ep-mais")).toHaveCount(0);
  await page.unrouteAll({ behavior: "ignoreErrors" });
});

test("PE-4 (A-4, R-4, D3): o EP-1 custa US$ 29,80 e falta o custo de 3 chamadas; o EP-5 diz custo não calculado; o EP-7 diz nenhum gasto", async ({ page, start }) => {
  const app = await start();
  await serve(page);
  await abreEpico(page, app, "EP-1");
  await expect(campo(page, "Custo")).toContainText(/US\$\s*29,80/);
  await expect(campo(page, "Custo")).toContainText("falta o custo de 3 chamadas");
  await expect(campo(page, "Agentes")).toHaveText("17");
  // sem preço nenhum: não vira zero
  await abreEpico(page, app, "EP-5");
  await expect(campo(page, "Custo")).toContainText("custo não calculado");
  await expect(campo(page, "Custo")).not.toContainText("US$");
  // sem execução: nenhum gasto
  await abreEpico(page, app, "EP-7");
  await expect(campo(page, "Custo")).toContainText("nenhum gasto");
  await expect(campo(page, "Agentes")).toHaveText("0");
  await page.unrouteAll({ behavior: "ignoreErrors" });
});

test("PE-5 (A-5, R-5): Próximo e Anterior andam pelos épicos da mesma factory; o EP-3, único da Horta, não tem nenhum dos dois", async ({ page, start }) => {
  const app = await start();
  await serve(page);
  await abreEpico(page, app, "EP-1");
  await expect(page.getByRole("link", { name: /Anterior/ })).toHaveCount(0);
  const proximo = page.getByRole("link", { name: /Próximo/ });
  await expect(proximo).toHaveAttribute("title", "Próximo épico: Estoque sem pressa");
  await proximo.click();
  await expect(page).toHaveURL(/\/agile\/epicos\/EP-2$/);
  await expect(page.locator(".ep-nome")).toHaveText("Estoque sem pressa");
  // EP-2 é o último da Padaria: só Anterior, e leva ao EP-1
  await expect(page.getByRole("link", { name: /Próximo/ })).toHaveCount(0);
  await expect(page.getByRole("link", { name: /Anterior/ })).toHaveAttribute("href", "/agile/epicos/EP-1");
  await abreEpico(page, app, "EP-3");
  await expect(page.locator(".ep-vizinhos")).toHaveCount(0);
  await page.unrouteAll({ behavior: "ignoreErrors" });
});

test("PE-6 (A-6, R-6, P9): endereço de épico que não existe diz isso e leva de volta à aba; chave torta também não quebra a página", async ({ page, start }) => {
  const app = await start();
  await serve(page);
  await page.setViewportSize({ width: 1272, height: ALTURA });
  await page.goto(app.url("/agile/epicos/EP-99"));
  await expect(page.getByText("Não achei o épico EP-99.")).toBeVisible();
  const volta = page.getByRole("link", { name: "Voltar à aba Agile" });
  await expect(volta).toBeVisible();
  await volta.click();
  await expect(page).toHaveURL(/\/agile$/);
  await expect(page.locator("section.agile-resumo")).toBeVisible();
  // chave que não é de épico: a mesma mensagem, sem erro na página
  await page.goto(app.url("/agile/epicos/abc"));
  await expect(page.getByText("Não achei o épico abc.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Voltar à aba Agile" })).toBeVisible();
  await page.unrouteAll({ behavior: "ignoreErrors" });
});

test("PE-7 (A-13, R-13, P9): com a rota do trabalho respondendo erro, a página diz que não foi possível carregar e oferece Tentar de novo; quando a rota volta, Tentar de novo resolve", async ({ page, start }) => {
  const app = await start();
  let fora = true;
  await serve(page, () => fora);
  await page.setViewportSize({ width: 1272, height: ALTURA });
  await page.goto(app.url("/agile/epicos/EP-1"));
  await expect(page.getByText("Não foi possível carregar os dados.")).toBeVisible();
  const tentar = page.getByRole("button", { name: "Tentar de novo" });
  await expect(tentar).toBeVisible();
  // a rota volta: o botão carrega a página
  fora = false;
  await tentar.click();
  await expect(page.locator(".ep-nome")).toHaveText("Pão quente na hora certa");
  await page.unrouteAll({ behavior: "ignoreErrors" });
});

test("PE-8 (A-14, R-14, F5): em 1272, 984, 390 e 360 px, nos três idiomas, nada corta nem rola para o lado, e os alvos têm 44 px até 1200", async ({ page, start }) => {
  const app = await start();
  await serve(page);
  for (const idioma of ["pt", "es", "en"] as const) {
    await page.context().clearCookies();
    await page.context().addCookies([{ name: "obs-idioma-escolhido", value: idioma, url: app.url("/") }]);
    for (const largura of [1272, 984, 390, 360]) {
      await abreEpico(page, app, "EP-1", largura);
      const medida = await page.evaluate(() => {
        const dentro = (e: Element) => {
          const r = e.getBoundingClientRect();
          return r.width > 0 && r.right > innerWidth + 0.5;
        };
        // alvos de toque da página: "Ver mais" e os vizinhos; o caminho do alto é texto
        const alvos = [...document.querySelectorAll<HTMLElement>(".ep-mais, .ep-vizinhos a")].map((e) => {
          const r = e.getBoundingClientRect();
          return { nome: e.textContent?.trim() ?? "", alto: r.bottom - r.top };
        });
        return {
          rola: document.documentElement.scrollWidth - innerWidth,
          cortados: [...document.querySelectorAll(".ep *")].filter(dentro).map((e) => e.tagName),
          alvos,
        };
      });
      const rotulo = `${idioma} ${largura}`;
      expect(medida.rola, rotulo).toBeLessThanOrEqual(0);
      expect(medida.cortados, rotulo).toEqual([]);
      expect(medida.alvos.length, rotulo).toBeGreaterThan(0);
      if (largura <= 1200) {
        for (const alvo of medida.alvos) expect(alvo.alto, `${rotulo} ${alvo.nome}`).toBeGreaterThanOrEqual(44);
      }
    }
  }
  await page.unrouteAll({ behavior: "ignoreErrors" });
});

test("PE-9 (A-11, R-11, P6): no alto da página do EP-1, escolher a Horta leva à aba Agile com a Horta aberta", async ({ page, start }) => {
  // o seletor lê as factories do servidor, não a cena: declara as da cena (como em faixa-da-factory)
  const env: Record<string, string> = {};
  const app = await start({ env, prepare: (dir: string) => {
    env.OBS_FACTORIES = join(dir, "factories.yaml");
    writeFileSync(env.OBS_FACTORIES, "- id: padaria\n  nome: Padaria\n  resumo: Inventada.\n  repos: [f-padaria]\n- id: horta\n  nome: Horta\n  resumo: Inventada.\n  repos: [f-horta]\n");
  } });
  await serve(page);
  await abreEpico(page, app, "EP-1");
  // o seletor de factory do alto (o mesmo de todas as telas): escolhe a Horta
  await page.getByRole("button", { name: /trocar de factory/ }).click();
  await page.locator('[role="option"][data-id="horta"]').click();
  await expect(page).toHaveURL(/\/agile\?factory=horta(&|$)/); // a aba acrescenta &aberto=
  await expect(page.locator(".agile-factory[data-aberta]").filter({ has: page.locator('b:text-is("Horta")') })).toBeVisible();
  await page.unrouteAll({ behavior: "ignoreErrors" });
});

/** História concluída que chega depois (PE-10), e a que chega com a pausa ligada. */
const NOVA: Agile["historias"][number] = {
  numero: 87, chave: "PAD-87", titulo: "Revisar a receita nova", epico: "EP-1", factory: "padaria", coluna: "concluida", esperaVoce: false,
  bot: "Mestre Padeiro", pontos: { valor: 2, origem: "medido", porque: "trabalho medido", etapas: null }, comentarios: 0,
  comecouEm: "2026-12-24T11:30:00-03:00", mexidaEm: "2026-12-24T11:55:00-03:00", terminadaEm: "2026-12-24T11:55:00-03:00",
};
const OUTRA: Agile["historias"][number] = { ...NOVA, numero: 88, chave: "PAD-88", titulo: "Trocar o termômetro", terminadaEm: "2026-12-24T11:58:00-03:00", mexidaEm: "2026-12-24T11:58:00-03:00" };
const historia = (page: Page, chave: string): Locator => page.locator(".agile-historia").filter({ has: page.locator(`.agile-chave:text-is("${chave}")`) });

/** Serve as duas rotas com a resposta de `agora()`, e o relógio do teste (install), para avançar com runFor. Devolve quantos pedidos de /api/agile chegaram. */
async function serveVivo(page: Page, agora: () => Agile): Promise<() => number> {
  let pedidos = 0;
  await page.clock.install({ time: AGORA });
  await page.route(/\/api\/agile(\?.*)?$/, (rota) => {
    pedidos++;
    return rota.fulfill({ json: agora() });
  });
  await page.route(/\/api\/agile\/trabalho(\?.*)?$/, (rota) => rota.fulfill({ json: CENA.trabalho }));
  return () => pedidos;
}

test("PE-10 (A-12, R-12, P4): uma história nova concluída aparece na árvore e na página do EP-1 em até 30 s do relógio do teste; com a pausa ligada, nada muda", async ({ page, start }) => {
  const app = await start();
  const aba = await page.context().newPage();
  // versão 0: a cena; 1: com PAD-87; 2: com PAD-87 e PAD-88
  let versao = 0;
  const agora = (): Agile => ({ ...DADOS, historias: [...DADOS.historias, ...(versao >= 1 ? [NOVA] : []), ...(versao >= 2 ? [OUTRA] : [])] });
  const pedidos = await serveVivo(page, agora);
  await serveVivo(aba, agora);
  // tela 1: a árvore, com a Padaria e o EP-1 abertos
  await page.setViewportSize({ width: 1272, height: ALTURA });
  await page.goto(app.url("/agile"));
  await expect(page.locator("section.agile-resumo")).toBeVisible();
  await page.locator(".agile-factory-cab").filter({ has: page.locator('b:text-is("Padaria")') }).locator(".agile-abre").focus();
  await page.keyboard.press("ArrowRight");
  await page.locator(".agile-epico-linha").filter({ has: page.getByRole("link", { name: "Pão quente na hora certa" }) }).locator(".agile-abre").focus();
  await page.keyboard.press("ArrowRight");
  await expect(historia(page, "PAD-12")).toBeVisible();
  await expect(historia(page, "PAD-87")).toHaveCount(0);
  // tela 2: a página do EP-1, na outra aba do teste
  await aba.setViewportSize({ width: 1272, height: ALTURA });
  await aba.goto(app.url("/agile/epicos/EP-1"));
  await expect(aba.locator(".ep-nome")).toBeVisible();
  await expect(historia(aba, "PAD-87")).toHaveCount(0);
  // Concluída mostra só cinco: abre o grupo, e ele tem de continuar aberto quando a tela se atualiza
  await aba.locator(".ep-mais").first().click();
  // chega a história: 30 s do relógio do teste bastam para as duas telas
  versao = 1;
  await page.clock.runFor(30_000);
  await aba.clock.runFor(30_000);
  await expect(historia(page, "PAD-87")).toBeVisible();
  await expect(historia(aba, "PAD-87")).toBeVisible();
  // pausa na árvore: os pedidos param e a história seguinte não entra
  // o botão de pausa mora no painel que a pílula "ao vivo" abre
  await page.locator(".ao-vivo button").first().click();
  await page.getByRole("button", { name: "Pausar atualização" }).click();
  const antes = pedidos();
  versao = 2;
  await page.clock.runFor(60_000);
  // o relógio roda, mas os pedidos da árvore não saem e a história não entra
  expect(pedidos()).toBe(antes);
  await expect(historia(page, "PAD-88")).toHaveCount(0);
  // a outra aba, sem pausa, recebe a história seguinte
  await aba.clock.runFor(30_000);
  await expect(historia(aba, "PAD-88")).toBeVisible();
  // retoma: a árvore volta a receber
  await page.getByRole("button", { name: "Retomar atualização" }).click();
  await page.clock.runFor(30_000);
  await expect(historia(page, "PAD-88")).toBeVisible();
  await aba.close();
  await page.unrouteAll({ behavior: "ignoreErrors" });
});
