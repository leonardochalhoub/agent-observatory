// detalhe-idioma (parte 6 do SPEC_F79): painel do agente, página da execução e lista de passos em espanhol e inglês, com o português como base.
// Dados da prévia do repositório (execução "sup-main"); nomes inventados: "Aurora", "Filtros", "Arrumar A e B".
import { expect, node, test } from "./app";
import { abreTelaEm, confereTela } from "./idioma-tela";
import type { Idioma } from "./idiomas";

const RUN = "sup-main";
const PAPEL_DO_JUIZ: Record<Idioma, string> = { pt: "JUIZ", es: "JUEZ", en: "JUDGE" };

// nomes de execução, modelos e a biblioteca do desenho: dado ou nome próprio, iguais nos três
const NOMES = /^(bot-a|sup-main|sup-[ab]|worker sup-[ab]|Agent|claude-[a-z]+-[\d-]+|(Opus|Sonnet|Haiku) [\d.]+)$/;

// As abas "Linha do tempo" e "Tabela" da página da execução; a lista de passos mora na aba Arquitetura e tem caso próprio.
for (const [aba, linha] of [["linha", "lane"], ["tabela", "linha-agente"]] as const)
  test(`DI-1 (${aba}): a página da execução sai inteira em espanhol e inglês, a 1248, 984 e 390 px`, async ({ browser, start }) => {
    const app = await start();
    await confereTela(browser, app.url(`/?run=${app.runId(RUN)}`), {
      pronta: async (p) => {
        await p.getByTestId(`tab-${aba}`).click();
        await expect(p.getByTestId(linha).first()).toBeVisible();
      },
      escopo: ".zona-centro",
      operacao: "[data-operacao]",
      // as três abas da execução não cortam nem quebram em mais linhas
      inteiros: '.run-cabecalho [role="tab"]',
      iguais: NOMES,
    });
  });

test("DI-1 (passos): a lista de passos sai inteira em espanhol e inglês, com o filtro e o contador", async ({ browser, start }) => {
  const app = await start();
  await confereTela(browser, app.url(`/?run=${app.runId(RUN)}`), {
    pronta: (p) => expect(p.getByTestId("span").first()).toBeVisible(),
    escopo: 'section:has([data-testid="passos-contador"])',
    operacao: "[data-operacao]",
    inteiros: '[data-testid="passos-contador"]',
    iguais: NOMES,
    // já era assim em português: a linha que abre o passo diz aberta ou fechada num <tr>, e o axe só aceita isso em treegrid
    semRegras: ["aria-conditional-attr"],
  });
});

for (const aba of ["resumo", "contexto", "io", "decisoes", "tokens"] as const)
  test(`DI-2 (${aba}): o painel do agente sai inteiro em espanhol e inglês`, async ({ browser, start }) => {
    const app = await start();
    await confereTela(browser, app.url(`/?run=${app.runId(RUN)}`), {
      pronta: async (p) => {
        await node(p, RUN).click();
        await expect(p.locator('[data-testid^="detail-tab-"]')).toHaveCount(5);
        await p.getByTestId(`detail-tab-${aba}`).click();
        await expect(p.locator(`#detail-painel-${aba}`)).toBeVisible();
      },
      escopo: '[data-testid="detail"]',
      // o nome do agente, o que ele leu e escreveu e a decisão registrada são dado: iguais nos três
      operacao: '[data-operacao], .detalhe-cab h2, pre',
      inteiros: '[data-testid^="detail-tab-"]',
      iguais: NOMES,
    });
  });

test("DI-3: o painel de um JUIZ mostra o papel em maiúsculas no idioma da bandeira", async ({ browser, start }) => {
  const app = await start();
  const { runs } = await app.json("/api/runs");
  let found: { run: any; juiz: any } | undefined;
  for (const r of runs.filter((x: any) => x.source === "fabrica" && x.role === "supervisor")) {
    const tree = await app.json(`/api/runs/${r.id}/tree`);
    const juiz = tree.nodes.find((n: any) => n.role === "judge" && n.judgment?.passes === 1);
    if (juiz) {
      found = { run: r, juiz };
      break;
    }
  }
  expect(found, "a prévia tem um juiz com um passe").toBeDefined();
  for (const i of ["pt", "es", "en"] as const) {
    const page = await abreTelaEm(browser, app.url(`/?run=${found!.run.id}`), i, {
      pronta: (p) => expect(node(p, found!.juiz.externalId)).toBeVisible(),
    });
    await node(page, found!.juiz.externalId).click();
    await expect(page.getByTestId("agent-card"), `${i}: papel do juiz`).toContainText(PAPEL_DO_JUIZ[i]);
    await page.context().close();
  }
});

test("DI-4: uma decisão registrada pela fonte, 'deu veredito Filtros', sai igual nos três idiomas", async ({ browser, start }) => {
  const app = await start();
  const id = app.runId(RUN);
  // decisão de fonte (tipo "registrada") vem da leitura do agente: o texto é dado e não passa pela tabela
  const comDecisao = async (page: import("@playwright/test").Page) => {
    await page.route(`**/api/runs/${id}/agentes/*`, async (route) => {
      const dados = await (await route.fetch()).json();
      dados.decisoes = [{ tipo: "registrada", texto: "deu veredito Filtros", fonte: "fonte sintetica" }, ...(dados.decisoes ?? [])];
      await route.fulfill({ json: dados });
    });
  };
  for (const i of ["pt", "es", "en"] as const) {
    const page = await abreTelaEm(browser, app.url(`/?run=${id}`), i, {
      prepara: comDecisao,
      pronta: async (p) => {
        await p.getByTestId("tab-arquitetura").click();
        await node(p, RUN).click();
        await p.getByTestId("detail-tab-decisoes").click();
      },
    });
    await expect(page.getByTestId("detail-decisao").filter({ hasText: "deu veredito Filtros" }), `${i}: decisão registrada`).toHaveCount(1);
    await page.context().close();
  }
});
