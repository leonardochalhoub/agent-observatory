// Trocar de factory: o número do recorte anterior não fica sob o nome novo enquanto a resposta nova não chega. Dados inventados.
import { expect, test } from "./app";
import { DADOS_TRES, fabricasDe } from "./tokenomics-dados";
import { comFabricas, escolheNoTopo } from "./tokenomics-topo";
import { rotaTokenomics } from "./tokenomics-leitura";

test.use({ timezoneId: "America/Sao_Paulo" });
test.describe.configure({ timeout: 120_000 });

const soma = { chamadas: 2, ferramentas: 0, nova: 40, gravada: 30, relida: 20, sai: 10, raciocinio: 0, nanoUsd: 0, semPreco: 0 };

test("B-1: enquanto a factory nova não chega, os tokens da anterior dão lugar a Carregando", async ({ page, start }) => {
  const app = await comFabricas(start);
  await page.context().addCookies([{ name: "obs-idioma-escolhido", value: "pt", url: app.origin }]);
  await page.setViewportSize({ width: 1272, height: 649 });
  await rotaTokenomics(page, (r) => {
    // a resposta da factory escolhida nunca chega
    if (new URL(r.request().url()).searchParams.has("factory")) return;
    return r.fulfill({ json: DADOS_TRES });
  });
  await page.route(/\/api\/tokenomics\/camadas(\?.*)?$/, (r) => r.fulfill({ json: {
    nivel: "tudo", caminho: [{ nivel: "tudo", id: "tudo", nome: "Tudo" }], total: soma,
    linhas: [], quantas: 0, pagina: null, paginas: null, noTempo: [],
  } }));
  await page.route(/\/api\/factories(\?.*)?$/, (r) => r.fulfill({ json: fabricasDe(new URL(r.request().url()).searchParams.get("periodo") ?? "semana") }));
  await page.goto(app.url("/tokenomics?periodo=semana"));
  const tokens = page.getByTestId("tokenomics-topo-tokens").locator("dd").first();
  await expect(tokens).toHaveText("100", { timeout: 30_000 });
  await escolheNoTopo(page, "padaria");
  await expect(page.getByTestId("recorte")).toContainText("Padaria Aurora");
  await expect(tokens).toHaveText("Carregando");
});
