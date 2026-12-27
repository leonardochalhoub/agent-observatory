// Tarefa 388: a identidade do agente ocupa a coluna Agente; o título da tarefa fica separado.
// A resposta é uma fixture sintética e sanitizada para provar apenas a troca mínima da tela.
import { expect, test } from "./app";
import { abreTelaEm } from "./idioma-tela";

test("lista Agentes mostra nome comprovado e tipo de sessão quando não há prova de nome", async ({ browser, start }) => {
  const app = await start();
  const textos = {
    pt: { heading: "Agentes", agente: "Agente", tarefa: "Tarefa", ausente: "Sem nome registrado", sessao: "Conversa solta" },
    es: { heading: "Agentes", agente: "Agente", tarefa: "Tarea", ausente: "Sin nombre registrado", sessao: "Conversación independiente" },
    en: { heading: "Agents", agente: "Agent", tarefa: "Task", ausente: "No name recorded", sessao: "Standalone conversation" },
  } as const;
  for (const idioma of ["pt", "es", "en"] as const) {
    const page = await abreTelaEm(browser, app.url("/lista/agentes?periodo=mes"), idioma, {
      prepara: (p) => p.route(/\/api\/lista\?/, (route) => route.fulfill({
        json: {
          linhas: [
            {
              id: 38801,
              titulo: "Título inventado da tarefa Aurora",
              projeto: "aurora-fixture",
              factoryId: "sem-factory",
              data: "2026-12-01T12:00:00.000Z",
              custo: 1250000000,
              sessaoId: "sessao-fixture-388-a",
              nome: "Clara Exemplo",
              origem: "mensagem",
              motivoNome: null,
              tituloTarefa: "Título inventado da tarefa Aurora",
              papel: "worker",
              especialidade: "test-generator",
              motivoEspecialidade: null,
              modelos: ["gpt-fixture"],
              motivoModelo: null,
              esforcos: ["high"],
              motivoEsforco: null,
            },
            {
              id: 38802,
              tipoSessao: "conversa-solta",
              titulo: "Outro título inventado",
              projeto: "brisa-fixture",
              factoryId: "sem-factory",
              data: "2026-12-02T12:00:00.000Z",
              custo: 0,
              sessaoId: "sessao-fixture-388-b",
              nome: null,
              origem: null,
              motivoNome: "linha inicial ausente",
              tituloTarefa: "Outro título inventado",
              papel: null,
              especialidade: null,
              motivoEspecialidade: "não registrado",
              modelos: [],
              motivoModelo: "não registrado",
              esforcos: [],
              motivoEsforco: "não registrado",
            },
          ],
          total: { n: 2, nanoUsd: 0 },
        },
      })),
      pronta: (p) => expect(p.getByTestId("lista")).toBeVisible(),
    });
    const lista = page.getByTestId("lista");
    await expect(lista.getByRole("heading", { name: textos[idioma].heading })).toBeVisible();
    const cabecalhos = lista.locator("thead th");
    await expect(cabecalhos).toContainText([textos[idioma].agente, textos[idioma].tarefa]);
    const linhaRegistrada = lista.locator("tbody tr").filter({ hasText: "Clara Exemplo" });
    await expect(linhaRegistrada.locator("td").nth(0)).toContainText("Clara Exemplo");
    await expect(linhaRegistrada.locator("td").nth(0)).not.toContainText("Título inventado da tarefa Aurora");
    await expect(linhaRegistrada.locator("td").nth(1)).toContainText("Título inventado da tarefa Aurora");
    await expect(linhaRegistrada).toContainText("gpt-fixture");
    await expect(linhaRegistrada.locator("strong")).toContainText("gpt-fixture");
    await expect(linhaRegistrada).toContainText("high");
    const linhaAusente = lista.locator("tbody tr").filter({ hasText: "Outro título inventado" });
    await expect(linhaAusente.locator("td").nth(0)).toContainText(textos[idioma].ausente);
    await expect(linhaAusente.locator("td").nth(0)).not.toContainText("Outro título inventado");
    await expect(linhaAusente.locator("td").nth(1)).toContainText("Outro título inventado");
    await expect(linhaAusente).toContainText(textos[idioma].sessao);
    await page.context().close();
  }
});
