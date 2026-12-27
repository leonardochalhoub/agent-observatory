import { expect, test } from "./app";

test("TSD-E1: menu, pergunta, resposta sintética, especialistas e histórico visível no reload", async ({ page, start }) => {
  const entry = {
    id: "sintetico-e2e-1", em: "2026-12-26T15:00:00-03:00", pergunta: "Pergunta inventada para a prévia",
    resposta: "Resposta sintética do worker", estado: "concluido", motivo: null,
    supervisor: { dispatch: "dispatch-supervisor-sintetico", especialista: "agentspec:architect:genai-architect" },
    worker: { dispatch: "dispatch-worker-sintetico", especialista: "agentspec:python:python-developer" },
    tempos: { supervisorMs: 120, primeiroWorkerMs: 430, respostaMs: 980 },
  };
  let submitted = false;
  await page.route("**/api/teste-simples", async (route) => {
    if (route.request().method() === "POST") {
      submitted = true;
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ registro: entry }) });
    } else {
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ registros: submitted ? [entry] : [] }) });
    }
  });
  const app = await start();
  await page.goto(app.url("/"));
  await page.getByRole("button", { name: /Mais páginas/ }).click();
  const historyResponse = page.waitForResponse((response) => {
    const url = new URL(response.url());
    return url.pathname === "/api/teste-simples" && response.request().method() === "GET" && response.ok();
  });
  await page.getByRole("link", { name: "Teste Simples" }).click();
  await historyResponse;
  await page.getByRole("textbox", { name: /pergunta/i }).fill(entry.pergunta);
  await page.getByRole("button", { name: /enviar/i }).click();
  await expect(page.getByText(entry.resposta, { exact: true })).toBeVisible();
  await expect(page.getByText(/genai-architect/)).toBeVisible();
  await expect(page.getByText(/python-developer/)).toBeVisible();
  await page.reload();
  await expect(page.getByText(entry.pergunta, { exact: true })).toBeVisible();
  await expect(page.getByText(entry.resposta, { exact: true })).toBeVisible();
});
