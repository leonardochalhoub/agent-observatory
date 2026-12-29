// A2: contrato de tempos e equipes. Os valores servidos pelo endpoint são fixtures sintéticas.
// Página real: src/app/tokenomics/page.tsx; APIs reais: /api/tokenomics e /api/factories;
// configuração de equipes/salários: config/tokenomics.json. Vizinho local e em origin/painel-v1:
// tests/e2e/tokenomics-padrao.spec.ts (o spec mesma-conta não existe neste commit).
// Valores de evidência inventados: atividade 37,7 h = 135.720.000 ms, execução 25,9 h,
// conversa aberta 38,6 h. Equipe A: 3 pessoas, 02/12 a 17/02, 85 dias úteis, R$ 30.000/mês.
// Equipe B: 8 pessoas, 22/10 a 18/02, 86 dias úteis, R$ 56.000/mês. Segunda a sexta,
// feriados não excluídos e início útil contado como dia 1; bordas sintéticas: 1 dia útil e <0,1 mês.
// Nada deste teste acessa banco: as rotas são servidas por fixture inventada DADOS_TRES/fabricasDe.
import type { Page } from "@playwright/test";
import { expect, test, type App } from "./app";
import { DADOS_TRES, fabricasDe } from "./tokenomics-dados";

// GET /api/tokenomics sempre inclui a leitura independente usada pela página.
// O corpo continua inteiramente sintético; nulls representam camadas não necessárias a este cenário.
const DADOS_A2A = {
  ...DADOS_TRES,
  leitura: {
    de: "2026-10-22",
    ate: "2027-02-18",
    em: "2027-02-19T12:00:00.000Z",
    topo: null,
    camadasRaiz: null,
    camadas: null,
  },
};

// A janela está disponível, mas as leituras cumulativas não avançam: código novo = 0.
// `codigo` é a chave que contaDoCodigo realmente recebe; uma resposta sem a chave é outra cena.
const DADOS_SEM_CODIGO = {
  ...DADOS_A2A,
  codigo: Object.fromEntries(DADOS_TRES.factories.map((f) => [f.id, {
    "2026-10-21": [120, 30],
    "2027-02-18": [120, 30],
  }])),
};

function dadosComCarga(horas: number) {
  const tarefa = DADOS_TRES.tarefas[0];
  return {
    ...DADOS_A2A,
    tarefas: [{
      ...tarefa,
      inicio: "2026-10-22",
      fim: "2026-10-22",
      pessoa: { baixo: horas, provavel: horas, alto: horas, a: [horas, horas, horas], b: [horas, horas, horas], porque: "Fixture sintética A2a." },
    }],
  };
}

type RespostaA2a =
  | typeof DADOS_A2A
  | typeof DADOS_SEM_CODIGO
  | ReturnType<typeof dadosComCarga>
  | (typeof DADOS_A2A & { codigo: null });

test.use({ timezoneId: "America/Sao_Paulo" });
test.describe.configure({ timeout: 240_000 });
expect.configure({ timeout: 15_000 });

async function abre(page: Page, app: App, idioma: "pt" | "es" | "en", tema: "claro" | "escuro", largura: number, resposta: RespostaA2a = DADOS_A2A) {
  await page.context().addCookies([{ name: "obs-idioma-escolhido", value: idioma, url: app.origin }]);
  await page.context().addCookies([{ name: "obs-tema", value: tema === "escuro" ? "dark" : "light", url: app.origin }]);
  await page.emulateMedia({ colorScheme: tema === "escuro" ? "dark" : "light" });
  await page.setViewportSize({ width: largura, height: 700 });
  await page.route(/\/api\/tokenomics(\?.*)?$/, (r) => r.fulfill({ json: resposta }));
  await page.route(/\/api\/factories(\?.*)?$/, (r) => r.fulfill({ json: fabricasDe(new URL(r.request().url()).searchParams.get("periodo") ?? "semana") }));
  await page.goto(app.url("/tokenomics?periodo=6meses"));
  await expect(page.locator('[data-bloco="equipe"]')).toBeVisible();
}

test("A2 B-1..B-6: B-2/B-3 datas de referência e meses pagos com equipes selecionadas", async ({ page, start }) => {
  const app = await start();
  for (const c of [{ pessoas: 3, horas: 10.54625, dias: 85, fim: "17/02/2027", fracao: "64/21" }, { pessoas: 8, horas: 56.24666666666667, dias: 86, fim: "18/02/2027", fracao: "65/21" }] as const) {
    await abre(page, app, "pt", "claro", 1272, dadosComCarga(c.horas));
    const bloco = page.locator('[data-bloco="equipe"]');
    const opcaoEquipe = bloco.getByRole("button", { name: new RegExp(`^${c.pessoas} pessoas$`, "i") });
    await opcaoEquipe.click();
    await expect(opcaoEquipe).toHaveAttribute("aria-pressed", "true");
    const texto = (await bloco.innerText()).toLocaleLowerCase();
    expect(texto).toContain("22/10/2026");
    expect(texto).toContain(`${c.dias} dias úteis`);
    expect(texto).toContain(c.fim);
    const mesesPagos = texto.match(/([\d.,]+) meses pagos × r\$ ([\d.,]+) por mês/);
    expect(mesesPagos).not.toBeNull();
    const [numerador, denominador] = c.fracao.split("/").map(Number);
    const numero = (s: string) => Number(s.replaceAll(".", "").replace(",", "."));
    expect(numero(mesesPagos![1])).toBeCloseTo(numerador / denominador, 7);
    expect(texto).toContain("calendário de segunda a sexta");
    const total = numero(mesesPagos![1]) * numero(mesesPagos![2]);
    const exibido = texto.match(/r\$ ([\d.,]+) no período/);
    expect(exibido).not.toBeNull();
    expect(total).toBeCloseTo(numero(exibido![1]), 0);
    await expect(bloco.locator("[data-total=mes]")).toBeVisible();
    await expect(bloco.locator("[data-descontos]")).toBeVisible();
  }
});

test("A2 B-1..B-6: B-4 ausência e bordas arredondadas nos três idiomas", async ({ page, start }) => {
  const app = await start();
  const esperado = {
    pt: { codigo: "Sem código novo no período", menos: "menos de 0,1 mês", prazo: "85 dias úteis" },
    es: { codigo: "Sin código nuevo en el período", menos: "menos de 0,1 mes", prazo: "85 días hábiles" },
    en: { codigo: "No new code in this period", menos: "less than 0.1 month", prazo: "85 working days" },
  } as const;
  for (const idioma of ["pt", "es", "en"] as const) {
    // Sem código: série cumulativa válida, sem crescimento no período.
    await abre(page, app, idioma, "claro", 1272, DADOS_SEM_CODIGO);
    const codigoSemMudanca = page.locator('[data-bloco="engenheiro"] [data-n="codigo"]');
    await expect(codigoSemMudanca).toContainText(esperado[idioma].codigo);
    await expect(codigoSemMudanca).not.toContainText(/(?:0[,.]0×|0[,.]0\s*(?:a|–|-)\s*0[,.]0)/i);

    // Vazio: a API não tem a chave `codigo`; deve continuar renderizando a cena sem número.
    await abre(page, app, idioma, "claro", 1272, { ...DADOS_A2A, codigo: null });
    const codigoVazio = page.locator('[data-bloco="engenheiro"] [data-n="codigo"]');
    await expect(codigoVazio).toContainText(esperado[idioma].codigo);
    await expect(page.locator('[data-bloco="equipe"]')).toBeVisible();

    // Trabalho muito pequeno: o dado lido é a estimativa provável da pessoa na tarefa.
    await abre(page, app, idioma, "claro", 1272, dadosComCarga(1));
    const equipe = page.locator('[data-bloco="equipe"]');
    await expect(equipe).toContainText(esperado[idioma].menos);

    // O dado de 10,54625 h corresponde a 85 dias brutos; contratação e rampa somam quatro meses fixos.
    // Com estes parâmetros não existe cena de equipe de um dia só via resposta da API.
    await abre(page, app, idioma, "claro", 1272, dadosComCarga(10.54625));
    const prazo = page.locator('[data-bloco="equipe"]');
    await expect(prazo).toContainText(esperado[idioma].prazo);
  }
});
