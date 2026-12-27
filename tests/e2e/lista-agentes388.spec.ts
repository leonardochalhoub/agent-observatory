// Tarefa 388: a identidade do agente ocupa a coluna Agente; o título da tarefa fica separado.
// A resposta é uma fixture sintética e sanitizada para provar apenas a troca mínima da tela.
import { expect, test } from "./app";
import { abreTelaEm } from "./idioma-tela";

test("lista Agentes mantém identidade legível em 1272 e 390 nos três idiomas", async ({ browser, start }) => {
  const app = await start();
  const textos = {
    pt: { heading: "Agentes", agente: "Agente", tarefa: "Tarefa", ausente: "Sem nome registrado", sessao: "Executor do laço", papel: "WORKER" },
    es: { heading: "Agentes", agente: "Agente", tarefa: "Tarea", ausente: "Sin nombre registrado", sessao: "Ejecutor del bucle", papel: "WORKER" },
    en: { heading: "Agents", agente: "Agent", tarefa: "Task", ausente: "No name recorded", sessao: "Loop executor", papel: "WORKER" },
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
              nome: "Clara Exemplo Uma Identidade Longa Para Testar a Coluna Agente",
              tipoSessao: "executor-laco",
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
              tipoSessao: "executor-laco",
              titulo: "Outro título inventado",
              projeto: "brisa-fixture",
              factoryId: "sem-factory",
              data: "2026-12-02T12:00:00.000Z",
              custo: 0,
              sessaoId: "sessao-fixture-388-b",
              nome: null,
              origem: null,
              motivoNome: "motivo-nome-fixture-388",
              tituloTarefa: "Outro título inventado",
              papel: null,
              especialidade: null,
              motivoEspecialidade: "motivo-especialidade-fixture-388",
              modelos: [],
              motivoModelo: "motivo-modelo-fixture-388",
              esforcos: [],
              motivoEsforco: "motivo-esforco-fixture-388",
            },
          ],
          total: { n: 2, nanoUsd: 0 },
        },
      })),
      pronta: (p) => expect(p.getByTestId("lista")).toBeVisible(),
    });
    const lista = page.getByTestId("lista");
    await page.setViewportSize({ width: 1272, height: 649 });
    await expect(lista.getByRole("heading", { name: textos[idioma].heading })).toBeVisible();
    const cabecalhos = lista.locator("thead th");
    await expect(cabecalhos).toContainText([textos[idioma].agente, textos[idioma].tarefa]);
    const linhaRegistrada = lista.locator("tbody tr").filter({ hasText: "Clara Exemplo" });
    const celulaAgente = linhaRegistrada.locator("td").nth(0);
    const nomeLongo = "Clara Exemplo Uma Identidade Longa Para Testar a Coluna Agente";
    await expect(celulaAgente).toContainText(nomeLongo);
    await expect(celulaAgente).not.toContainText("Título inventado da tarefa Aurora");
    await expect(linhaRegistrada.locator("td").nth(1)).toContainText("Título inventado da tarefa Aurora");
    const celulaModelo = linhaRegistrada.locator("td").nth(4);
    const celulaEsforco = linhaRegistrada.locator("td").nth(5);
    await expect(celulaModelo).toContainText("gpt-fixture");
    await expect(celulaEsforco).toContainText("high");
    await expect(celulaAgente).toContainText(`${textos[idioma].papel} · test-generator`);
    const medir = async () => celulaAgente.evaluate((e) => {
      const wordRects = [...e.childNodes].flatMap((node) => {
        if (node.nodeType !== Node.ELEMENT_NODE) return [];
        const range = document.createRange(); range.selectNodeContents(node);
        return [...range.getClientRects()];
      });
      const linhasPalavras = wordRects.map((r) => Math.round(r.bottom));
      const elementos = [...e.querySelectorAll("*")];
      const alturaTexto = elementos.filter((el) => ["P", "SMALL", "STRONG", "SPAN"].includes(el.tagName))
        .reduce((n, el) => n + el.getBoundingClientRect().height, 0);
      return { linhas: new Set(linhasPalavras).size, alturaTexto, alturaCelula: e.getBoundingClientRect().height };
    });
    const validarAltura = async (viewport: string) => {
      const m = await medir();
      expect(m.linhas, `${idioma} ${viewport}: até duas linhas de palavras`).toBeLessThanOrEqual(2);
      expect(m.alturaCelula, `${idioma} ${viewport}: altura compatível com duas linhas`).toBeLessThanOrEqual(m.alturaTexto + 26);
    };
    await validarAltura("1272x649");
    const linhaAusente = lista.locator("tbody tr").filter({ hasText: "Outro título inventado" });
    await expect(linhaAusente.locator("td").nth(0)).toContainText(textos[idioma].ausente);
    await expect(linhaAusente.locator("td").nth(0)).not.toContainText("Outro título inventado");
    await expect(linhaAusente.locator("td").nth(1)).toContainText("Outro título inventado");
    await expect(linhaAusente.locator("td").nth(0)).toContainText(`${textos[idioma].ausente} · ${textos[idioma].sessao}`);
    for (const motivo of ["motivo-nome-fixture-388", "motivo-especialidade-fixture-388", "motivo-modelo-fixture-388", "motivo-esforco-fixture-388"])
      await expect(lista).not.toContainText(motivo);
    await expect(linhaAusente.locator("td").nth(4)).toContainText("—");
    await expect(linhaAusente.locator("td").nth(5)).toContainText("—");
    await expect(linhaAusente.locator("td").nth(3)).toContainText("—");
    await page.setViewportSize({ width: 390, height: 844 });
    await expect.poll(() => lista.locator(".rolagem").evaluate((e) => e.scrollWidth > e.clientWidth)).toBe(true);
    await expect(celulaAgente).toBeVisible();
    await validarAltura("390x844");
    await page.context().close();
  }
});
