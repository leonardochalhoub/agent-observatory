import { expect, test } from "./app";
import { cena, TRACE_ID } from "./trace-na-ordem-cena";
import type { PassoDoTrace } from "@/server/trace-passos";

// Dados inventados: o filho é uma ferramenta de 635 ms, chamada pelo passo pai.
const filho = { id: "filho", kind: "ferramenta", frase: { tipo: "rodou", texto: "npm test" }, inicioMs: 1_000, duracaoMs: 635, erro: false, tem: { entrada: true, saida: true }, resumo: "Testes sintéticos passaram" } satisfies PassoDoTrace;
const pai = { id: "pai", kind: "modelo", frase: { tipo: "texto", texto: "Passo pai sintético" }, inicioMs: 0, duracaoMs: 2_000, erro: false, tem: { entrada: true, saida: true }, resumo: "Passo pai sintético", filhos: [filho] } satisfies PassoDoTrace;

test("DR-1: a caixa Duração mostra o tempo da linha, e o link do chamador diz só o nome do passo (B-1, B-2, B-3)", async ({ page, start }) => {
  const app = await start();
  await page.context().addCookies([{ name: "obs-idioma-escolhido", value: "pt", url: app.origin }]);
  await page.setViewportSize({ width: 1272, height: 649 });
  await cena(page, { passos: { recebeu: null, entregou: null, contexto: [], passos: [pai], total: 2, ferramentas: 1, erros: 0 } });
  // ?span= já abre as partes do passo (TraceNaOrdem, useLayoutEffect): a Entrada vem aberta e o botão diz "Ocultar entrada".
  // Um clique nela a fecharia, então o teste confere o estado aberto em vez de clicar.
  await page.goto(app.url(`/traces/${TRACE_ID}?span=filho`));
  const linha = page.locator('[data-testid="passo"][data-id="filho"]');
  await expect(linha.getByRole("button", { name: "Ocultar entrada", exact: true }), "A Entrada do passo filho deve vir aberta pelo endereço").toHaveAttribute("aria-expanded", "true");
  const secao = page.locator('section[aria-label="Relações do passo"]');
  await expect(secao, "A seção Relações do passo deve estar aberta").toBeVisible();

  // B-1: a caixa Duração usa a mesma função de duração da linha
  await expect(linha.getByTestId("passo-duracao"), "a linha do passo").toHaveText("0,635 s");
  await expect(secao.locator("dt", { hasText: "Duração" }).locator("xpath=following-sibling::dd"), "B-1: a caixa Duração").toHaveText("0,635 s");

  // B-2: o link do chamador diz só o nome do passo, e "Chamado por" aparece uma vez só na seção, na linha de rótulo
  const paiLink = secao.getByTestId("span-pai");
  await expect(paiLink, "B-2: o link do chamador").toHaveText("Passo pai sintético");
  await expect(secao.getByText("Chamado por", { exact: true }), "B-2: \"Chamado por\" uma vez só na seção").toHaveCount(1);

  // B-3: o aria-label do link não muda
  await expect(paiLink, "B-3: o aria-label do link").toHaveAttribute("aria-label", "Chamado por Passo pai sintético · span pai");
});
