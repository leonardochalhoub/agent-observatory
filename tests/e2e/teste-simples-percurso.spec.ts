import { expect, test } from "./app";

// Dados inventados. Os tempos caem em segundos inteiros: 15:00 + 2 min, + 7 min 10 s, + 16 min 20 s.
const EM = "2026-12-26T15:00:00-03:00";
type Tempos = { supervisorMs: number | null; primeiroWorkerMs: number | null; respostaMs: number | null };
const PASSOS: Tempos[] = [
  { supervisorMs: null, primeiroWorkerMs: null, respostaMs: null },
  { supervisorMs: 120_000, primeiroWorkerMs: null, respostaMs: null },
  { supervisorMs: 120_000, primeiroWorkerMs: 430_000, respostaMs: null },
];
const FIM: Tempos = { supervisorMs: 120_000, primeiroWorkerMs: 430_000, respostaMs: 980_000 };

/** Registro sintético do Teste Simples: em andamento, ou concluído com a resposta. */
function registro(tempos: Tempos, concluido = false) {
  return {
    id: "percurso-e2e-1", em: EM, pergunta: "Pergunta inventada do percurso",
    resposta: concluido ? "Resposta sintética do percurso" : "",
    estado: concluido ? "concluido" : "em andamento", motivo: null,
    supervisor: { dispatch: "dispatch-supervisor-sintetico", especialista: "agentspec:architect:genai-architect" },
    worker: { dispatch: "dispatch-worker-sintetico", especialista: "agentspec:python:python-developer" },
    tempos,
  };
}

test("sem registro mostra Sem registro ainda; com o POST pendente, a etapa aqui anda a cada leitura do GET", async ({ page, start }) => {
  const app = await start();
  let atual: ReturnType<typeof registro> | null = null;
  let liberar = () => {};
  const solto = new Promise<void>((r) => { liberar = () => r(); });
  const final = registro(FIM, true);
  await page.route("**/api/teste-simples", async (route) => {
    if (route.request().method() === "POST") {
      await solto;
      return route.fulfill({ json: { registro: final } });
    }
    return route.fulfill({ json: { registros: atual ? [atual] : [] } });
  });
  const etapa = (id: string) => page.getByTestId(`fluxo-etapa-${id}`);
  await page.goto(app.url("/teste-simples"));
  await expect(page.getByTestId("percurso")).toContainText("Sem registro ainda");
  await page.getByRole("textbox", { name: /pergunta/i }).fill("Pergunta inventada do percurso");
  atual = registro(PASSOS[0]!);
  await page.getByRole("button", { name: /enviar/i }).click();
  await expect(etapa("pedido")).toHaveAttribute("data-percurso", "aqui");
  atual = registro(PASSOS[1]!);
  await expect(etapa("plano")).toHaveAttribute("data-percurso", "aqui", { timeout: 10_000 });
  await expect(page.getByTestId("percurso-balao")).toHaveAttribute("data-etapa", "plano");
  await expect(etapa("pedido")).toHaveAttribute("data-percurso", "passou");
  await expect(etapa("pedido").locator('[data-passagem="1"]')).toHaveText("1");
  atual = registro(PASSOS[2]!);
  await expect(etapa("implementa")).toHaveAttribute("data-percurso", "aqui", { timeout: 10_000 });
  await expect(etapa("implementa")).toContainText("Pergunta aqui");
  await expect(etapa("implementa").locator('[data-passagem="3"]')).toHaveText("3");
  await expect(etapa("release")).not.toHaveAttribute("data-percurso");
  // a resposta chega: o "aqui" passa para a própria resposta, no fim do teste; a ficha Implementa fica como passada
  atual = final;
  liberar();
  await expect(page.getByTestId("percurso-resposta")).toContainText("Resposta registrada", { timeout: 10_000 });
  await expect(page.getByTestId("percurso-respondida")).toHaveAttribute("data-percurso", "aqui");
  await expect(page.getByTestId("percurso-respondida")).toContainText("Respondida");
  await expect(page.getByTestId("percurso-respondida")).toContainText("15:16:20");
  await expect(etapa("implementa")).toHaveAttribute("data-percurso", "passou");
  await expect(page.getByTestId("percurso-balao")).toHaveAttribute("data-etapa", "resposta");
  await expect(etapa("release")).not.toHaveAttribute("data-percurso");
});

test("modo Tudo mostra os números; trocar o modo não muda a etapa aqui; etapa passada mostra a hora", async ({ page, start }) => {
  const app = await start();
  await page.route("**/api/teste-simples", (route) => route.fulfill({ json: { registros: [registro(FIM, true)] } }));
  await page.goto(app.url("/teste-simples"));
  const percurso = page.getByTestId("percurso");
  await expect(page.getByTestId("percurso-modo-teste")).toHaveAttribute("aria-pressed", "true");
  await expect(percurso.getByTestId("percurso-respondida")).toHaveAttribute("data-percurso", "aqui");
  await expect(percurso.getByTestId("fluxo-etapa-implementa")).toHaveAttribute("data-percurso", "passou");
  await expect(percurso.getByTestId("fluxo-etapa-release")).not.toHaveAttribute("data-percurso");
  await expect(page.getByTestId("percurso-resposta")).toHaveText("Resposta registrada · 15:16:20");
  await expect(page.getByTestId("percurso-ultimo")).toHaveCount(0);
  // B-2: as passagens na ordem real; só os trechos que o registro prova ficam em destaque: o desvio Pedido → Plano (3 linhas), Plano → Implementa (1) e a resposta (1)
  await expect(percurso.locator('[data-passagem="1"]')).toHaveText("1");
  await expect(percurso.locator('[data-passagem="2"]')).toHaveText("2");
  await expect(percurso.locator('[data-passagem="3"]')).toHaveText("3");
  await expect(percurso.locator('line[data-provado="sim"]')).toHaveCount(5);
  await expect(percurso.locator('line[data-provado="nao"]').first()).toHaveCSS("opacity", "0.25");
  await expect(percurso.getByTestId("fluxo-numero")).toHaveCount(0);
  await percurso.getByTestId("fluxo-etapa-plano").click();
  await expect(page.getByTestId("fluxo-lista")).toContainText("15:02:00");
  await page.getByTestId("percurso-modo-tudo").click();
  await expect(page.getByTestId("percurso-modo-tudo")).toHaveAttribute("aria-pressed", "true");
  await expect(percurso.getByTestId("fluxo-numero").first()).toBeAttached();
  await expect(percurso.getByTestId("percurso-respondida")).toHaveAttribute("data-percurso", "aqui");
  await expect(percurso.getByTestId("fluxo-etapa-implementa")).toHaveAttribute("data-percurso", "passou");
  await expect(percurso.locator('line[data-provado="nao"]').first()).not.toHaveCSS("opacity", "0.25");
});

test("a 390 px nos dois modos: não há rolagem lateral, a etapa aqui e o balão estão na tela, e o traço liga as etapas", async ({ page, start }) => {
  const app = await start();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route("**/api/teste-simples", (route) => route.fulfill({ json: { registros: [registro(FIM, true)] } }));
  await page.goto(app.url("/teste-simples"));
  await expect(page.getByTestId("percurso")).toBeVisible();
  for (const modo of ["percurso-modo-teste", "percurso-modo-tudo"]) {
    await page.getByTestId(modo).click();
    await expect(page.locator('[data-percurso="aqui"]')).toBeVisible();
    // B-3: o balão fica na resposta, e as ligações entre as caixas vizinhas aparecem
    await expect(page.getByTestId("percurso-balao")).toHaveAttribute("data-etapa", "resposta");
    await expect(page.getByTestId("percurso-balao")).toBeVisible();
    await expect(page.getByTestId("percurso-ligacao").first()).toBeVisible();
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  }
});
