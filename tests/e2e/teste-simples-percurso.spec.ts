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
  atual = registro(PASSOS[2]!);
  await expect(etapa("implementa")).toHaveAttribute("data-percurso", "aqui", { timeout: 10_000 });
  await expect(etapa("implementa")).toContainText("Pergunta aqui");
  await expect(etapa("release")).not.toHaveAttribute("data-percurso");
  atual = final;
  liberar();
  await expect(etapa("release")).toHaveAttribute("data-percurso", "aqui", { timeout: 10_000 });
  await expect(etapa("implementa")).toHaveAttribute("data-percurso", "passou");
});

test("modo Tudo mostra os números; trocar o modo não muda a etapa aqui; etapa passada mostra a hora", async ({ page, start }) => {
  const app = await start();
  await page.route("**/api/teste-simples", (route) => route.fulfill({ json: { registros: [registro(FIM, true)] } }));
  await page.goto(app.url("/teste-simples"));
  const percurso = page.getByTestId("percurso");
  await expect(page.getByTestId("percurso-modo-teste")).toHaveAttribute("aria-pressed", "true");
  await expect(percurso.getByTestId("fluxo-etapa-release")).toHaveAttribute("data-percurso", "aqui");
  await expect(page.getByTestId("percurso-ultimo")).toHaveText("Último registro · Release · 15:16:20");
  await expect(percurso.getByTestId("fluxo-numero")).toHaveCount(0);
  await percurso.getByTestId("fluxo-etapa-plano").click();
  await expect(page.getByTestId("fluxo-lista")).toContainText("15:02:00");
  await page.getByTestId("percurso-modo-tudo").click();
  await expect(page.getByTestId("percurso-modo-tudo")).toHaveAttribute("aria-pressed", "true");
  await expect(percurso.getByTestId("fluxo-numero").first()).toBeAttached();
  await expect(percurso.getByTestId("fluxo-etapa-release")).toHaveAttribute("data-percurso", "aqui");
});

test("a 390 px não há rolagem lateral e a etapa aqui está na tela", async ({ page, start }) => {
  const app = await start();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route("**/api/teste-simples", (route) => route.fulfill({ json: { registros: [registro(FIM, true)] } }));
  await page.goto(app.url("/teste-simples"));
  await expect(page.getByTestId("percurso")).toBeVisible();
  await expect(page.locator('[data-percurso="aqui"]')).toBeVisible();
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});
