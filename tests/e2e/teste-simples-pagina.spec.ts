import { expect, test } from "./app";

// Dados inventados ("Loja Aurora"). Quatro perguntas: concluída, falhou, cancelada sem dispatch e sem retorno.
const ESPECIALISTA_SUPERVISOR = "agentspec:architect:genai-architect";
const ESPECIALISTA_WORKER = "agentspec:python:python-developer";
const EM = "2026-12-26T15:00:00-03:00";
const MOTIVO_FALHA = "Orca indisponível no caminho configurado";
const MOTIVO_SEM_RETORNO = "o painel parou antes de gravar o fim, ou o prazo passou";
const FRASE_SEM_RETORNO = "O fim desta pergunta não foi gravado: o painel parou ou o prazo passou. Envie de novo para ter a resposta.";
const PERGUNTAS = {
  concluido: "Como a Loja Aurora organiza o estoque?",
  falhou: "Pergunta da Loja Aurora que falhou",
  cancelado: "Pergunta da Loja Aurora cancelada",
  semRetorno: "Pergunta da Loja Aurora sem retorno",
};

/** Histórico cheio, do mais novo para o mais antigo, como o GET devolve. */
const HISTORICO = [
  {
    id: "pagina-concluido", em: EM, pergunta: PERGUNTAS.concluido,
    resposta: "Resposta inventada da Loja Aurora", estado: "concluido", motivo: null,
    supervisor: { dispatch: "dispatch-supervisor-aurora-1", especialista: ESPECIALISTA_SUPERVISOR },
    worker: { dispatch: "dispatch-worker-aurora-1", especialista: ESPECIALISTA_WORKER },
    tempos: { supervisorMs: 12_000, primeiroWorkerMs: 49_000, respostaMs: 83_000 },
  },
  {
    id: "pagina-falhou", em: "2026-12-26T14:00:00-03:00", pergunta: PERGUNTAS.falhou,
    resposta: "", estado: "falhou", motivo: MOTIVO_FALHA,
    supervisor: { dispatch: "dispatch-supervisor-aurora-2", especialista: ESPECIALISTA_SUPERVISOR },
    worker: { dispatch: null, especialista: null },
    tempos: { supervisorMs: null, primeiroWorkerMs: null, respostaMs: null },
  },
  {
    id: "pagina-cancelado", em: "2026-12-26T13:00:00-03:00", pergunta: PERGUNTAS.cancelado,
    resposta: "", estado: "cancelado", motivo: "espera cancelada pelo painel",
    supervisor: { dispatch: null, especialista: ESPECIALISTA_SUPERVISOR },
    worker: { dispatch: null, especialista: null },
    tempos: { supervisorMs: null, primeiroWorkerMs: null, respostaMs: null },
  },
  {
    id: "pagina-sem-retorno", em: "2026-12-26T12:00:00-03:00", pergunta: PERGUNTAS.semRetorno,
    resposta: "", estado: "sem retorno", motivo: MOTIVO_SEM_RETORNO,
    supervisor: { dispatch: "dispatch-supervisor-aurora-3", especialista: ESPECIALISTA_SUPERVISOR },
    worker: { dispatch: null, especialista: null },
    tempos: { supervisorMs: null, primeiroWorkerMs: null, respostaMs: null },
  },
];

/** Quantas vezes `trecho` aparece em `texto`. */
function vezes(texto: string, trecho: string): number {
  return texto.split(trecho).length - 1;
}

test.describe("Pergunte à Factory: histórico", () => {
  test("histórico cheio: quatro cartões, o mais novo primeiro, sem Não informado, Não medido nem ISO", async ({ page, start }) => {
    const app = await start();
    await page.route("**/api/teste-simples", (route) => route.fulfill({ json: { registros: HISTORICO } }));
    await page.goto(app.url("/teste-simples"));

    const historico = page.getByRole("region", { name: "Histórico" });
    const cartoes = historico.locator("article.pergunte-item");
    await expect(cartoes).toHaveCount(4);
    await expect(cartoes.nth(0).locator("h3")).toHaveText(PERGUNTAS.concluido);
    await expect(cartoes.nth(1).locator("h3")).toHaveText(PERGUNTAS.falhou);
    await expect(cartoes.nth(2).locator("h3")).toHaveText(PERGUNTAS.cancelado);
    await expect(cartoes.nth(3).locator("h3")).toHaveText(PERGUNTAS.semRetorno);

    const texto = (await page.locator("main").textContent()) ?? "";
    expect(texto).not.toContain("Não informado");
    expect(texto).not.toContain("Não medido");
    expect(texto).not.toMatch(/\d{4}-\d{2}-\d{2}T/);
  });

  test("a hora aparece em São Paulo, no texto do cartão, e o dateTime é o em do registro", async ({ page, start }) => {
    const app = await start();
    await page.route("**/api/teste-simples", (route) => route.fulfill({ json: { registros: HISTORICO } }));
    await page.goto(app.url("/teste-simples"));

    const concluido = page.getByRole("region", { name: "Histórico" }).locator("article.pergunte-item").nth(0);
    const hora = concluido.locator("time");
    await expect(hora).toHaveAttribute("datetime", EM);
    await expect(hora).toContainText("26/12/2026 15:00:00");
  });

  test("cartão concluído mostra os tempos legíveis e o estado concluido", async ({ page, start }) => {
    const app = await start();
    await page.route("**/api/teste-simples", (route) => route.fulfill({ json: { registros: HISTORICO } }));
    await page.goto(app.url("/teste-simples"));

    const concluido = page.getByRole("region", { name: "Histórico" }).locator("article.pergunte-item").nth(0);
    await expect(concluido.locator(".pergunte-estado")).toHaveAttribute("data-cor", "concluido");
    await expect(concluido).toContainText("12 s");
    await expect(concluido).toContainText("1 min 23 s");
  });

  test("cartão sem dispatch tem uma única frase de falta, que começa por Sem registro de:", async ({ page, start }) => {
    const app = await start();
    await page.route("**/api/teste-simples", (route) => route.fulfill({ json: { registros: HISTORICO } }));
    await page.goto(app.url("/teste-simples"));

    const cancelado = page.getByRole("region", { name: "Histórico" }).locator("article.pergunte-item").nth(2);
    const faltas = cancelado.locator(".pergunte-falta");
    await expect(faltas).toHaveCount(1);
    await expect(faltas).toHaveText(/^Sem registro de:/);
    await expect(cancelado.locator(".pergunte-estado")).toHaveAttribute("data-cor", "sem-resultado");
  });

  test("o motivo da falha aparece uma vez só no cartão", async ({ page, start }) => {
    const app = await start();
    await page.route("**/api/teste-simples", (route) => route.fulfill({ json: { registros: HISTORICO } }));
    await page.goto(app.url("/teste-simples"));

    const falhou = page.getByRole("region", { name: "Histórico" }).locator("article.pergunte-item").nth(1);
    await expect(falhou.locator(".pergunte-estado")).toHaveAttribute("data-cor", "falhou");
    const texto = (await falhou.textContent()) ?? "";
    expect(vezes(texto, MOTIVO_FALHA)).toBe(1);
  });

  test("cartão sem retorno mostra Sem retorno, cor sem-sinal e a frase de B-4", async ({ page, start }) => {
    const app = await start();
    await page.route("**/api/teste-simples", (route) => route.fulfill({ json: { registros: HISTORICO } }));
    await page.goto(app.url("/teste-simples"));

    const semRetorno = page.getByRole("region", { name: "Histórico" }).locator("article.pergunte-item").nth(3);
    const estado = semRetorno.locator(".pergunte-estado");
    await expect(estado).toHaveText("Sem retorno");
    await expect(estado).toHaveAttribute("data-cor", "sem-sinal");
    const texto = (await semRetorno.textContent()) ?? "";
    expect(vezes(texto, FRASE_SEM_RETORNO)).toBe(1);
  });

  test("com resposta registrada, o percurso mostra a resposta e não repete o último registro", async ({ page, start }) => {
    const app = await start();
    await page.route("**/api/teste-simples", (route) => route.fulfill({ json: { registros: HISTORICO } }));
    await page.goto(app.url("/teste-simples"));

    await expect(page.getByTestId("percurso-resposta")).toBeVisible();
    await expect(page.getByTestId("percurso-ultimo")).toHaveCount(0);
  });
});

test("histórico vazio mostra a frase de vazio na seção Histórico", async ({ page, start }) => {
  const app = await start();
  await page.route("**/api/teste-simples", (route) => route.fulfill({ json: { registros: [] } }));
  await page.goto(app.url("/teste-simples"));

  const historico = page.getByRole("region", { name: "Histórico" });
  await expect(historico.getByText("Ainda não há perguntas registradas.")).toBeVisible();
  await expect(historico.locator("article.pergunte-item")).toHaveCount(0);
});

for (const largura of [390, 1272]) {
  for (const tema of ["light", "dark"] as const) {
    test(`a ${largura} px no tema ${tema}: sem rolagem lateral e o textarea ocupa a largura do formulário`, async ({ page, start }) => {
      const app = await start();
      await page.setViewportSize({ width: largura, height: 900 });
      await page.emulateMedia({ colorScheme: tema });
      await page.route("**/api/teste-simples", (route) => route.fulfill({ json: { registros: HISTORICO } }));
      await page.goto(app.url("/teste-simples"));

      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(largura);

      const area = page.getByRole("textbox", { name: /pergunta/i });
      const formulario = area.locator("xpath=ancestor::form[1]");
      const caixaArea = await area.boundingBox();
      const caixaForm = await formulario.boundingBox();
      expect(caixaArea).not.toBeNull();
      expect(caixaForm).not.toBeNull();
      expect(caixaArea!.width).toBeGreaterThan(caixaForm!.width * 0.8);
    });
  }
}
