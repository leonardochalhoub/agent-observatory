// F28 idioma-principal: a página principal inteira em espanhol e em inglês. Números e datas seguem o idioma; o que alguém escreveu, nunca muda. Dados fictícios.
import type { Browser, Page } from "@playwright/test";
import { expect, test, type App } from "./app";
import { AGORA, avisosFalsos, cartao, cena, COM_ERRO, colunas, dashboardFalso, PERGUNTA, prontas, quadroFalso, RELATO } from "./dashboard-cena";
import { abreTelaEm, confereTela } from "./idioma-tela";
import type { Idioma } from "./idiomas";

const numero = (page: Page, id: string) => page.getByTestId(`indicador-${id}`).locator(".indicador-numero");
const linha = (page: Page, id: string) => page.getByTestId(`indicador-${id}`).locator(".indicador-linha");
const pronta = async (page: Page) => {
  await expect(numero(page, "execucoes")).toHaveText(/\d/);
  await expect(page.getByTestId("quadro-cartao").first()).toBeVisible();
};
/** A cena mais cheia: avisos de leitura e de preço, uma tarefa com erro, e uma tarefa e uma pergunta com palavras que também são textos do painel. */
const TITULO = "Esperando";
const MOTIVO = "Em andamento";
const ETAPA = "Uma etapa terminou. A próxima está na fila.";
const cheia = (page: Page, motivosDoPainel = true) => {
  // o motivo do painel é traduzido, e pode vir colado ao relato de alguém: quem confere é o IP-3
  const so = <T extends { motivo: unknown; relato: unknown }>(cs: T[]) => (motivosDoPainel ? cs : cs.map((c) => ({ ...c, motivo: c.relato === null && c.motivo !== ETAPA ? c.motivo : null })));
  return cena(page, {
    dashboard: (p) =>
      dashboardFalso(p, {
        custo: { nanoUsd: 12_873_880_000_000, antes: 11_500_000_000_000, semPreco: 1640, modelosSemPreco: ["claude-sonnet-5-6"] },
        leitura: { em: AGORA, orcaForaDesde: "2026-12-22T21:35:00.000Z", arquivosComErro: 2, arquivos: ["aa11bb22cc33", "dd44ee55ff66"] },
      }),
    // IP-1 fixa três cartões concluídos para comparar a mesma amostra de operação nos três idiomas
    quadro: (p) => quadroFalso(p, colunas({ ...(motivosDoPainel ? {} : { concluida: prontas(3) }), erro: so(COM_ERRO), planejada: [cartao(601, TITULO, "criado", "Planejada", 12, { motivo: MOTIVO }), ...so(colunas().planejada.slice(1))] })),
  });
};
const abre = (browser: Browser, app: App, i: Idioma, prepara: (page: Page) => Promise<unknown> = cheia) => abreTelaEm(browser, app.url("/"), i, { prepara, pronta });

test("IP-1: a página inteira muda de idioma, cabe nas três janelas e não toca no que alguém escreveu", async ({ browser, start }) => {
  const app = await start();
  await confereTela(browser, app.url("/"), {
    // janela alta ao abrir: a coluna fechada mostra só os cartões que cabem, e em espanhol o cartão é mais alto; depois as três janelas são medidas
    prepara: async (p) => { await p.setViewportSize({ width: 1248, height: 2400 }); await cheia(p, false); },
    pronta,
    escopo: ".dashboard",
    operacao: '[data-testid="quadro-titulo"], [data-testid="quadro-motivo"], [data-testid="quadro-meta"] > span:first-child',
    inteiros: ".indicador :is(h2, p), .quadro-coluna-cab :is(h3, p), .periodo button,.quadro-cab :is(h2, button), .quadro-abas button, .quadro-mais, .quadro-grupo",
  });
});

test("IP-2: cada indicador, aviso e período nos dois idiomas, com os números e as datas de cada um", async ({ browser, start }) => {
  const app = await start();
  const ESPERADO = {
    en: {
      nomes: [/^API equivalent.*week$/, /^Tasks completed.*week$/, /^Agents.*week$/, /^Accepted on 1st try.*week$/],
      faixa: /^Agent time · no data$/,
      valores: [["≈ US$ 12,873.88", "▲ 12% vs. the previous week"], ["31", "▲ 11% vs. the previous week"], ["1,491", "▲ 66% vs. the previous week"], ["81%", "151 of 187 steps · ▲ 32 points"]],
      periodos: ["24 h", "Today", "Yesterday", "Week", "Month", "6 months", "12 months", "All time", "Custom"],
      grupo: "Period",
      periodo: "12/21/2026 to 12/27/2026 · data from 12/22 07:00 PM",
      periodoCartao: "12/21/2026 to 12/27/2026",
      ver: "See details",
      avisos: ["⚠ No data from Orca since 12/22 06:35 PM","⚠ 2 files were not read", "⚠ 1,640 calls with cost not calculated"],
    },
    es: {
      nomes: [/^Equivalente en API.*semana$/, /^Tareas completadas.*semana$/, /^Agentes.*semana$/, /^Aceptadas a la primera.*semana$/],
      faixa: /^Tiempo de los agentes · sin datos$/,
      valores: [["≈ 12.873,88\u00a0US$", "▲ 12% vs. la semana anterior"], ["31", "▲ 11% vs. la semana anterior"], ["1491", "▲ 66% vs. la semana anterior"], ["81%", "151 de 187 etapas · ▲ 32 puntos"]],
      periodos: ["24 h", "Hoy", "Ayer", "Semana", "Mes", "6 meses", "12 meses", "Todo", "Personalizado"],
      grupo: "Período",
      periodo: "21/12/2026 a 27/12/2026 · datos del 22/12 19:00",
      periodoCartao: "21/12/2026 al 27/12/2026",
      ver: "Ver detalles",
      avisos: ["⚠ El panel no lee Orca desde el 22/12 18:35","⚠ 2 archivos no se han leído", "⚠ 1640 llamadas con costo sin calcular"],
    },
  } as const;
  for (const i of ["en", "es"] as const) {
    const [page, e] = [await abre(browser, app, i), ESPERADO[i]];
    await expect(page.getByTestId("indicadores").getByRole("heading", { level: 2 }), i).toHaveText([...e.nomes]);
    // a faixa "Tempo dos agentes" tem o título no idioma; sem o trabalho por factory (a cena padrão não traz), o título diz "sem dado"; os números ficam no teste da faixa
    await expect(page.getByTestId("tempos-faixa").getByRole("heading", { level: 2 }), i).toHaveText(e.faixa);
    const ids = ["custo", "tarefas", "execucoes", "aceite"];
    await expect(linha(page, "tarefas"), i).toHaveText(e.valores[1][1]);
    expect(await Promise.all(ids.map(async (id) => [await numero(page, id).textContent(), await linha(page, id).textContent()])), i).toEqual(e.valores);
    await expect(page.getByRole("group", { name: e.grupo, exact: true }).getByRole("button"), i).toHaveText([...e.periodos]);
    await expect(page.getByTestId("dashboard-periodo"), i).toHaveText(e.periodo);
    for (const id of ids) {
      const indicador = page.getByTestId(`indicador-${id}`);
      await indicador.locator(".indicador-info").click();
      await expect(indicador.getByRole("region").locator("dt").filter({ hasText: e.grupo }).locator("+ dd"), i).toHaveText(e.periodoCartao);
      await page.keyboard.press("Escape");
    }
    // três avisos: o cartão do canto diz quantos são; a lista abre com Ver detalhes
    await expect(page.getByTestId("aviso-canto"), i).toContainText(i === "en" ? "3 panel notices" : "3 avisos del panel");
    await page.getByTestId("aviso-canto").getByRole("button", { name: e.ver }).click();
    await expect(page.getByTestId("aviso-canto").getByTestId("aviso-frase"), i).toHaveText([...e.avisos]);
    expect(new Set(await page.locator('[data-testid^="indicador-"]').evaluateAll((es) => es.map((x) => x.getBoundingClientRect().height))), `${i}: os quatro cartões com a altura de sempre`).toEqual(new Set([84]));
    await page.context().close();
  }
});

test("IP-3: o quadro traduz colunas, resumos e os motivos do painel; o título, a pergunta e o relato ficam como foram escritos", async ({ browser, start }) => {
  const app = await start();
  const ESPERADO = {
    en: {
      nomes: ["Planned", "In progress", "Waiting", "Failed", "Done"],
      resumos: ["in the queue", "2 with someone · 1 between steps", "11 wait for you · 6 something else", "failed, no one is retrying", "this week"],
      falha: "The last attempt failed",
      etapa: "One step is done. The next one is in the queue.",
      entre: "Between one step and the next",
      parado: "Done 12/22/2026 06:55:00 PM, UTC−3",
      ha: "12/22 6:55 PM",
      mais: "See all (31)",
      regiao: "Done",
    },
    es: {
      nomes: ["Planificada", "En curso", "En espera", "Con error", "Completada"],
      resumos: ["en la cola", "2 con alguien · 1 entre etapas", "11 te esperan · 6 otra cosa", "falló y nadie lo rehace", "esta semana"],
      falha: "El último intento falló",
      etapa: "Terminó una etapa. La siguiente está en la cola.",
      entre: "Entre una etapa y otra",
      parado: "Completada 22/12/2026 18:55:00, UTC−3",
      ha: "22/12 18:55",
      mais: "Ver todas (31)",
      regiao: "Completada",
    },
  } as const;
  for (const i of ["en", "es"] as const) {
    // janela alta: os cartões conferidos abaixo precisam caber na coluna fechada
    const [page, e] = [await abre(browser, app, i, async (p) => { await p.setViewportSize({ width: 1440, height: 2400 }); await p.clock.setFixedTime(new Date(AGORA)); await cheia(p); }), ESPERADO[i]];
    await expect(page.getByTestId("quadro").getByRole("heading", { level: 3 }), i).toHaveText([...e.nomes]);
    await expect(page.getByTestId("coluna-resumo"), i).toHaveText([...e.resumos]);
    const cartoes = page.getByTestId("quadro-cartao");
    // palavras iguais às do painel, escritas por alguém: nenhuma muda
    const igual = cartoes.and(page.locator('[data-numero="601"]'));
    await expect(igual.getByTestId("quadro-titulo"), i).toHaveText(TITULO);
    await expect(igual.getByTestId("quadro-motivo"), i).toHaveText(MOTIVO);
    await expect(cartoes.and(page.locator('[data-numero="521"]')).getByTestId("quadro-motivo"), i).toHaveText(PERGUNTA);
    await expect(cartoes.and(page.locator('[data-numero="551"]')).getByTestId("quadro-motivo"), i).toHaveText(`${e.falha}: ${RELATO}`);
    await expect(cartoes.and(page.locator('[data-numero="503"]')).getByTestId("quadro-motivo"), i).toHaveText(e.etapa);
    await expect(cartoes.and(page.locator('[data-numero="513"]')).locator(".quadro-agora"), i).toHaveText(e.entre);
    const quando = cartoes.and(page.locator('[data-numero="561"]')).getByTestId("quadro-meta").locator("[title]");
    await expect(quando, i).toHaveText(e.ha);
    await expect(quando, i).toHaveAttribute("title", e.parado);
    await expect(page.getByRole("region", { name: e.regiao, exact: true }).getByTestId("coluna-mais"), i).toHaveAccessibleName(e.mais);
    await page.context().close();
  }
});

test("IP-4: o aviso falado de uma tarefa que mudou de coluna sai no idioma, com o título como foi escrito", async ({ browser, start }) => {
  const app = await start();
  let avisos: Awaited<ReturnType<typeof avisosFalsos>>;
  let c: Awaited<ReturnType<typeof cena>>;
  const page = await abre(browser, app, "en", async (p) => { avisos = await avisosFalsos(p); c = await cena(p); });
  const [vai, ...ficam] = colunas().andamento;
  c!.quadro = (p) => quadroFalso(p, colunas({ andamento: ficam, erro: [{ ...vai!, estado: { codigo: "falhou", texto: "Com erro" } }] }));
  await avisos!.pronto();
  await avisos!.manda();
  await expect(page.getByTestId("quadro-fala").or(page.getByRole("alert")).filter({ hasText: vai!.titulo })).toHaveText(`The task “${vai!.titulo}” moved to Failed.`);
});

test("IP-5: sem resposta do servidor, a mensagem e o botão saem no idioma, e o botão funciona", async ({ browser, start }) => {
  const app = await start();
  let c: Awaited<ReturnType<typeof cena>>;
  const page = await abreTelaEm(browser, app.url("/"), "es", {
    prepara: async (p) => { c = await cena(p, { dashboard: () => null, quadro: () => null }); },
    pronta: async (p) => {
      await expect(p.getByText("No se han podido cargar los datos.")).toBeVisible();
      await expect(p.getByTestId("quadro").getByRole("status").filter({ hasText: "Actualización del tablero: reintentando" })).toBeVisible();
    },
  });
  c!.dashboard = (p) => dashboardFalso(p);
  c!.quadro = (p) => quadroFalso(p, colunas({ planejada: [], andamento: [], esperando: [], concluida: [] }));
  await page.getByRole("button", { name: "Reintentar", exact: true }).click();
  await expect(numero(page, "execucoes")).toHaveText("1491");
  await expect(page.getByText("Actualización del tablero: reintentando")).toHaveCount(0);
  await expect(page.locator(".quadro-vazia").first()).toBeVisible();
  expect(await page.locator(".quadro-vazia").allTextContents()).toEqual(["Nada en la cola.", "Nadie trabajando ahora.", "Nada en espera.", "Ningún error ahora.", "Ninguna tarea completada en el período."]);
});

test("IP-6: a janela da fonte de um número sai inteira no idioma, com a data na ordem dele", async ({ browser, start }) => {
  const app = await start();
  for (const [i, regra, lido] of [
    ["en", "API equivalent (estimate): tokens × the price in effect on the date of the call", /\d{2}\/\d{2}\/\d{4} \d{2}:\d{2}:\d{2}/],
    ["es", "Equivalente en API (estimación): tokens × precio vigente en la fecha de la llamada", /\d{2}\/\d{2}\/\d{4} \d{2}:\d{2}:\d{2}/],
  ] as const) {
    // os dados fictícios do servidor de verdade, para a fonte existir
    // o número do custo mantém a lista; os metadados expõem a fonte do cartão (A-1, A-4)
    const page = await abreTelaEm(browser, app.url("/?periodo=mes"), i, { pronta: (p) => expect(numero(p, "custo")).toHaveText(/\d/) });
    const custo = page.getByTestId("indicador-custo");
    await custo.locator(".indicador-info").click();
    const janela = custo.getByRole("region");
    await expect(janela.locator("dd")).toContainText([regra]);
    await expect(janela.locator("dd").last()).toHaveText(lido);
    await page.keyboard.press("Escape");
    await expect(janela).toHaveCount(0);
    await page.context().close();
  }
});

test("IP-7: trocar o idioma na barra muda a página na hora e mantém o período escolhido", async ({ browser, start }) => {
  const app = await start();
  const page = await abre(browser, app, "pt");
  await page.getByTestId("periodo-dia").click();
  await expect(page).toHaveURL(/periodo=dia$/);
  await page.getByRole("radio", { name: "English (United States)", exact: true }).click();
  await expect(page.getByRole("heading", { level: 2, name: "Kanban board" })).toBeVisible();
  await expect(page.getByTestId("periodo-dia")).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByTestId("periodo-dia")).toHaveText("Today");
  await expect(numero(page, "execucoes")).toHaveText("1,491");
  await page.getByRole("radio", { name: "Português (Brasil)", exact: true }).click();
  await expect(page.getByRole("heading", { level: 2, name: "Quadro Kanban" })).toBeVisible();
  await expect(numero(page, "execucoes")).toHaveText("1.491");
});
