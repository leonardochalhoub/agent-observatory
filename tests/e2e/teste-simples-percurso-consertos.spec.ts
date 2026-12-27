import { expect, test } from "./app";

// Dados inventados. 15:00 de São Paulo é 18:00 UTC; os tempos caem em segundos inteiros.
const SEM_TEMPOS = { supervisorMs: null, primeiroWorkerMs: null, respostaMs: null };
const CHEIO = { supervisorMs: 120_000, primeiroWorkerMs: 430_000, respostaMs: 980_000 };

/** Registro sintético do Teste Simples; sem `em`, é o de 15:00 de 26/12. */
function registro(p: { id: string; pergunta: string; em?: string; estado?: string; resposta?: string; tempos?: Record<string, number | null> }) {
  return {
    id: p.id, em: p.em ?? "2026-12-26T15:00:00-03:00", pergunta: p.pergunta,
    resposta: p.resposta ?? "", estado: p.estado ?? "concluido", motivo: null,
    supervisor: { dispatch: "dispatch-supervisor-sintetico", especialista: "agentspec:architect:genai-architect" },
    worker: { dispatch: "dispatch-worker-sintetico", especialista: "agentspec:python:python-developer" },
    tempos: p.tempos ?? SEM_TEMPOS,
  };
}

test("histórico com pergunta em andamento de uma hora atrás não faz o GET voltar a ser lido", async ({ page, start }) => {
  const app = await start();
  const velho = registro({ id: "percurso-velho-1", pergunta: "Pergunta inventada antiga", em: new Date(Date.now() - 3_600_000).toISOString(), estado: "em andamento" });
  let gets = 0;
  await page.route("**/api/teste-simples", (route) => {
    if (route.request().method() === "GET") gets++;
    return route.fulfill({ json: { registros: [velho] } });
  });
  await page.goto(app.url("/teste-simples"));
  await expect(page.getByTestId("percurso")).toContainText(velho.pergunta);
  const carga = gets;
  await page.waitForTimeout(5_000);
  expect(gets).toBe(carga);
});

test("o percurso segue a pergunta concluída, não a mais nova que ainda está ocupada", async ({ page, start }) => {
  const app = await start();
  const ocupado = registro({ id: "percurso-ocupado-1", pergunta: "Pergunta inventada ocupada", em: "2026-12-26T16:00:00-03:00", estado: "ocupado" });
  const concluido = registro({ id: "percurso-concluido-1", pergunta: "Pergunta inventada concluida", resposta: "Resposta sintética", tempos: CHEIO });
  await page.route("**/api/teste-simples", (route) => route.fulfill({ json: { registros: [ocupado, concluido] } }));
  await page.goto(app.url("/teste-simples"));
  const percurso = page.getByTestId("percurso");
  await expect(percurso).toContainText(concluido.pergunta);
  await expect(percurso).not.toContainText(ocupado.pergunta);
  // a resposta é o aqui (percurso-respondida), no fim do teste; Implementa fica passada e Release nunca é marcado
  await expect(percurso.getByTestId("percurso-resposta")).toBeVisible();
  await expect(percurso.getByTestId("percurso-respondida")).toHaveAttribute("data-percurso", "aqui");
  await expect(percurso.getByTestId("fluxo-etapa-implementa")).toHaveAttribute("data-percurso", "passou");
  await expect(percurso.getByTestId("fluxo-etapa-release")).not.toHaveAttribute("data-percurso");
});

test("pergunta nova com POST pendente: o percurso mostra Sem registro ainda e nenhuma etapa fica aqui", async ({ page, start }) => {
  const app = await start();
  const antigo = registro({ id: "percurso-antigo-1", pergunta: "Pergunta inventada antiga", resposta: "Resposta sintética", tempos: CHEIO });
  let gets = 0;
  await page.route("**/api/teste-simples", (route) => {
    // o POST não responde nesta prova; o GET devolve só o concluído antigo
    if (route.request().method() === "POST") return new Promise<void>(() => {});
    gets++;
    return route.fulfill({ json: { registros: [antigo] } });
  });
  await page.goto(app.url("/teste-simples"));
  const percurso = page.getByTestId("percurso");
  await expect(percurso).toContainText(antigo.pergunta);
  await page.getByRole("textbox", { name: /pergunta/i }).fill("Pergunta inventada nova");
  const antes = gets;
  await page.getByRole("button", { name: /enviar/i }).click();
  await expect.poll(() => gets).toBeGreaterThan(antes); // ao menos uma releitura com o POST pendente
  await expect(percurso).toContainText("Sem registro ainda");
  await expect(percurso.locator('[data-percurso="aqui"]')).toHaveCount(0);
});

test("Só este teste: etapa pulada mostra sem registro; etapa que a pergunta passou não mostra", async ({ page, start }) => {
  const app = await start();
  const sem = registro({ id: "percurso-pulo-1", pergunta: "Pergunta inventada sem worker", tempos: { supervisorMs: 120_000, primeiroWorkerMs: null, respostaMs: 980_000 } });
  await page.route("**/api/teste-simples", (route) => route.fulfill({ json: { registros: [sem] } }));
  await page.goto(app.url("/teste-simples"));
  const lista = page.getByTestId("fluxo-lista");
  await page.getByTestId("fluxo-etapa-spec").click();
  await expect(lista.locator("h3")).toContainText("Spec");
  await expect(lista).not.toContainText("sem registro");
  await page.getByTestId("fluxo-etapa-implementa").click();
  await expect(lista.locator("h3")).toContainText("Implementa");
  await expect(lista).toContainText("sem registro");
});

test("a 1272x649 o balão do pedido fica fora do título do mapa e é escondido da leitura", async ({ page, start }) => {
  const app = await start();
  await page.setViewportSize({ width: 1272, height: 649 });
  const pedido = registro({ id: "percurso-pedido-1", pergunta: "Pergunta inventada só com pedido", estado: "em andamento" });
  await page.route("**/api/teste-simples", (route) => route.fulfill({ json: { registros: [pedido] } }));
  await page.goto(app.url("/teste-simples"));
  const percurso = page.getByTestId("percurso");
  const balao = percurso.getByTestId("percurso-balao");
  await expect(balao).toHaveAttribute("data-etapa", "pedido");
  await expect(balao).toHaveAttribute("aria-hidden", "true");
  const titulo = percurso.getByTestId("fluxo").locator("h2");
  const a = await balao.boundingBox();
  const b = await titulo.boundingBox();
  if (!a || !b) throw new Error("sem caixa para medir o balão e o título");
  const sobrepoe = a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
  expect(sobrepoe).toBe(false);
});
