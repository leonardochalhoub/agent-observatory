// T-20261229-tokenomics-sem-contagem (tela): a contagem que não veio aparece como sem dado, e zero continua zero (passo 4a da tarefa 384).
// A resposta de /api/tokenomics/camadas é inventada e mockada aqui. Nomes inventados: "Horta Vizinha", "Padaria Aurora". Nenhum dado real.
import type { Page } from "@playwright/test";
import { expect, test, type App } from "./app";
import { DADOS_TRES, fabricasDe } from "./tokenomics-dados";
import { rotaTokenomics } from "./tokenomics-leitura";

test.use({ timezoneId: "America/Sao_Paulo" });
test.describe.configure({ timeout: 120_000 });
expect.configure({ timeout: 15_000 });

const SOMA0 = { chamadas: 0, ferramentas: 0, nova: 0, gravada: 0, relida: 0, sai: 0, raciocinio: 0, nanoUsd: null as number | null, semPreco: 0 };
const DIAS = [{ chave: "2026-12-23", entra: 20000, sai: 200, chamadas: 2 }];

/** Duas factories na raiz: a da Horta sem a contagem de entrada (nova null), a da Padaria com todas as contagens zero. */
function resposta() {
  const linha = (id: string, nome: string, s: Record<string, number | null>) => ({ id, nome, chamadas: 1, ferramentas: 0, raciocinio: 0, nanoUsd: 1, semPreco: 0, ...s });
  return {
    nivel: "tudo",
    caminho: [{ nivel: "tudo", id: "tudo", nome: "Tudo" }],
    total: SOMA0,
    linhas: [
      linha("sem-contagem", "Horta Vizinha", { nova: null, gravada: 0, relida: 20000, sai: 200 }),
      linha("zero", "Padaria Aurora", { nova: 0, gravada: 0, relida: 0, sai: 0 }),
    ],
    quantas: 2,
    pagina: null,
    paginas: null,
    noTempo: DIAS,
  };
}

/** Abre a aba com os dados inventados, como abre() em tokenomics-camadas-fundo.spec.ts. */
async function abre(page: Page, app: App) {
  await page.context().addCookies([{ name: "obs-idioma-escolhido", value: "pt", url: app.origin }]);
  await page.setViewportSize({ width: 1272, height: 649 });
  await rotaTokenomics(page, (r) => r.fulfill({ json: DADOS_TRES }));
  await page.route(/\/api\/factories(\?.*)?$/, (r) => r.fulfill({ json: fabricasDe(new URL(r.request().url()).searchParams.get("periodo") ?? "semana") }));
  await page.route(/\/api\/tokenomics\/camadas(\?.*)?$/, (r) => r.fulfill({ json: resposta() }));
  await page.goto(app.url("/tokenomics?periodo=semana"));
  await expect(page.locator("#b1 h1")).toBeVisible();
  await expect(page.locator("#camadas")).toBeVisible();
}

test("E-SC-1 (B-1): sem a contagem de entrada, o total e Entrou mostram sem dado; Saiu segue com o número", async ({ page, start }) => {
  const app = await start();
  await abre(page, app);
  const linha = page.locator('#camadas [data-linha="sem-contagem"]');
  await expect(linha.locator(".camadas-total")).toHaveText("sem dado");
  await expect(linha.locator(".camadas-meta")).toContainText("Entrou sem dado");
  await expect(linha.locator(".camadas-meta")).toContainText("Saiu 200");
});

test("E-SC-2 (B-2): com todas as contagens zero, o total e Entrou mostram 0, não sem dado", async ({ page, start }) => {
  const app = await start();
  await abre(page, app);
  const linha = page.locator('#camadas [data-linha="zero"]');
  await expect(linha.locator(".camadas-total")).toHaveText("0");
  await expect(linha.locator(".camadas-meta")).toContainText("Entrou 0");
});
