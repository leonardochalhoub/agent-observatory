// Teca, especialista-telas: o bloco "Quanto leva e quanto custa" em espanhol e inglês (body.md, B-12).
// Abre o que vem fechado (Como contamos e a lista do tempo), porque o teste de idioma antigo (FI-1) só lê o texto visível.
// Dados inventados (cena). Os números do idioma: vírgula em pt e es, ponto em en.
import { expect, openFinops, test } from "./app";
import { comBloco } from "./tempo-e-custo-cena";

/** o que tem de aparecer em cada idioma (uma frase por item; "1,0 h" é o número do idioma) */
const ESPERADO: Record<"es" | "en", string[]> = {
  es: ["Cuánto tarda y cuánto cuesta", "la mitad queda abajo", "1,0 h", "media 2,0 h", "9 de cada 10 hasta 4,0 h", "US$ 6,00", "10 tareas", "pocas ejecuciones", "SUPERVISOR", "WORKER", "SUB-WORKER", "¿Cuánto tarda?", "Tiempo de una tarea", "Cómo contamos", "Sin registro de tiempo: 2 tareas (ver)", "Gasto en las diez más caras"],
  en: ["How long it takes and what it costs", "half falls below", "1.0 h", "average 2.0 h", "9 in 10 up to 4.0 h", "US$ 6.00", "10 tasks", "few runs", "SUPERVISOR", "WORKER", "SUB-WORKER", "How long does it take?", "Time for one task", "How we count", "No time record: 2 tasks (see)", "Spend in the top ten"],
};
/** palavras do português que não podem sobrar no bloco em espanhol nem em inglês */
const SOBRA_PT = ["Quanto leva", "Quanto custa", "metade fica abaixo", "poucas tarefas", "Sem registro de tempo", "Como contamos", "média ", "tarefas", "execução", "Tempo de uma", "Gasto nas dez"];

test("ID-1 (B-12): em espanhol e em inglês o bloco muda por inteiro: números do idioma, papéis em maiúsculas e nenhuma palavra do português", async ({ browser, start }) => {
  const app = await start();
  for (const lang of ["es", "en"] as const) {
    const context = await browser.newContext({ viewport: { width: 1272, height: 649 } });
    await context.addCookies([{ name: "obs-idioma-escolhido", value: lang, url: app.origin }]);
    const page = await context.newPage();
    await comBloco(page);
    await openFinops(page, app, "/finops?periodo=mes");
    await page.getByTestId("finops-tempo").locator('details[data-testid="tempo-como"] > summary').click();
    await page.getByTestId("finops-tempo").locator('li[data-medida="tempo"] .grande').first().click();
    await expect(page.getByTestId("tempo-lista")).toBeVisible();
    await page.keyboard.press("Escape");
    const texto = (await page.getByTestId("finops-tempo").innerText()).replace(/\s+/g, " ");
    for (const frase of ESPERADO[lang]) expect(texto, `${lang}: falta "${frase}"`).toContain(frase);
    for (const pt of SOBRA_PT) expect(texto, `${lang}: sobrou português "${pt}"`).not.toContain(pt);
    await context.close();
  }
});
