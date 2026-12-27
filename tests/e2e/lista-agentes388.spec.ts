// Tarefa 388: a identidade do agente ocupa a coluna Agente; o título da tarefa fica separado.
// A resposta é uma fixture sintética e sanitizada para provar apenas a troca mínima da tela.
import { expect, test } from "./app";
import { abreTelaEm } from "./idioma-tela";

test.setTimeout(90_000);
test("lista Agentes mantém identidade legível em 1272 e 390 nos três idiomas", async ({ browser, start }) => {
  const app = await start();
  const textos = {
    pt: { heading: "Agentes", agente: "Agente", tarefa: "Tarefa", especialidade: "Especialidade", esforco: "Esforço", ausente: "Sem nome registrado", sessao: "Executor do laço", sessaoSolta: "Conversa solta", papel: "WORKER" },
    es: { heading: "Agentes", agente: "Agente", tarefa: "Tarea", especialidade: "Especialidad", esforco: "Esfuerzo", ausente: "Sin nombre registrado", sessao: "Ejecutor del bucle", sessaoSolta: "Conversación independiente", papel: "WORKER" },
    en: { heading: "Agents", agente: "Agent", tarefa: "Task", especialidade: "Specialty", esforco: "Effort", ausente: "No name recorded", sessao: "Loop executor", sessaoSolta: "Standalone conversation", papel: "WORKER" },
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
              tipoSessao: "conversa-solta",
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
    const indice = async (nome: string) => cabecalhos.evaluateAll((ths, nome) => ths.findIndex((th) => th.textContent?.trim() === nome), nome);
    const celula = async (linha: typeof linhaRegistrada, coluna: string) => {
      const i = await indice(coluna);
      expect(i, `cabeçalho ${coluna} encontrado`).toBeGreaterThanOrEqual(0);
      return linha.locator("td").nth(i);
    };
    const celulaAgente = await celula(linhaRegistrada, textos[idioma].agente);
    const nomeLongo = "Clara Exemplo Uma Identidade Longa Para Testar a Coluna Agente";
    await expect(celulaAgente).toContainText(nomeLongo);
    await expect(celulaAgente).not.toContainText("Título inventado da tarefa Aurora");
    await expect(await celula(linhaRegistrada, textos[idioma].tarefa)).toContainText("Título inventado da tarefa Aurora");
    const celulaModelo = await celula(linhaRegistrada, idioma === "en" ? "Model" : "Modelo");
    const celulaEsforco = await celula(linhaRegistrada, textos[idioma].esforco);
    const celulaEspecialidade = await celula(linhaRegistrada, textos[idioma].especialidade);
    await expect(celulaModelo).toContainText("gpt-fixture");
    await expect(celulaModelo.locator("strong")).toHaveText("gpt-fixture");
    await expect(celulaEsforco).toContainText("high");
    await expect(celulaEspecialidade).toContainText("test-generator");
    await expect(celulaAgente).toContainText(`${textos[idioma].papel} · ${textos[idioma].sessao}`);
    const medir = async () => celulaAgente.evaluate((e) => {
      const textNodes = [...e.querySelectorAll("*")].flatMap((el) => [...el.childNodes]).filter((node) => node.nodeType === Node.TEXT_NODE && node.textContent?.trim());
      const wordRects = textNodes.flatMap((node) => {
        const text = node.textContent ?? "";
        return [...text.matchAll(/\S+/g)].flatMap((match) => {
          const range = document.createRange(); range.setStart(node, match.index); range.setEnd(node, match.index + match[0].length);
          return [...range.getClientRects()];
        });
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
    const agenteAusente = await celula(linhaAusente, textos[idioma].agente);
    await expect(agenteAusente).toContainText(textos[idioma].ausente);
    await expect(agenteAusente).not.toContainText("Outro título inventado");
    await expect(await celula(linhaAusente, textos[idioma].tarefa)).toContainText("Outro título inventado");
    const ausenteTexto = (await agenteAusente.innerText()).split("\n").map((s) => s.trim()).filter(Boolean);
    expect(ausenteTexto).toEqual([textos[idioma].ausente, textos[idioma].sessaoSolta]);
    for (const motivo of ["motivo-nome-fixture-388", "motivo-especialidade-fixture-388", "motivo-modelo-fixture-388", "motivo-esforco-fixture-388"])
      await expect(lista).not.toContainText(motivo);
    await expect(await celula(linhaAusente, idioma === "en" ? "Model" : "Modelo")).toContainText("—");
    await expect(await celula(linhaAusente, textos[idioma].esforco)).toContainText("—");
    await expect(await celula(linhaAusente, textos[idioma].especialidade)).toContainText("—");
    await page.setViewportSize({ width: 390, height: 844 });
    await expect.poll(() => lista.locator(".rolagem").evaluate((e) => e.scrollWidth > e.clientWidth)).toBe(true);
    await expect(celulaAgente).toBeVisible();
    await validarAltura("390x844");
    const ausenteNodes = await agenteAusente.evaluate((e) => {
      const nodes = [...e.querySelectorAll("*")].flatMap((el) => [...el.childNodes]).filter((n) => n.nodeType === Node.TEXT_NODE && n.textContent?.trim());
      return nodes.map((node) => { const r = document.createRange(); r.selectNodeContents(node); return { text: node.textContent?.trim(), rects: [...r.getClientRects()].length }; });
    });
    expect(ausenteNodes.map((n) => n.text)).toEqual([textos[idioma].ausente, textos[idioma].sessaoSolta]);
    expect(ausenteNodes.every((n) => n.rects > 0)).toBe(true);
    await page.context().close();
  }
});
