// F81 como-trabalhamos (parte 2): a visão "Como trabalhamos" da aba Agile, CT-1 a CT-8 do item F.
// A medida é inventada e escrita por cada teste na própria pasta OBS_AGILE (projetos "Aurora" e "Boreal", história de um catálogo de sementes).
// Os textos esperados saem de `src/i18n/como.json` (a tabela pronta da spec). Cada número esperado tem a conta ao lado.
import { mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import type { Page } from "@playwright/test";
import { expect, test } from "./app";

test.use({ timezoneId: "America/Sao_Paulo" });
test.describe.configure({ timeout: 240_000 });
expect.configure({ timeout: 15_000 });

type Lingua = "pt" | "es" | "en";
const COMO: Record<string, string[]> = JSON.parse(readFileSync(fileURLToPath(new URL("../../src/i18n/como.json", import.meta.url)), "utf8"));

/** Texto de `como.json` na língua: a chave é o português; `{nome}` troca pelo valor. */
function tx(lingua: Lingua, chave: string, v: Record<string, string | number> = {}): string {
  const par = COMO[chave];
  if (!par) throw new Error(`sem texto em como.json: ${chave}`);
  const s = lingua === "pt" ? chave : par[lingua === "es" ? 0 : 1]!;
  return s.replace(/\{(\w+)\}/g, (_, nome: string) => String(v[nome]));
}

/**
 * A medida inventada, na forma do arquivo `como-trabalhamos.json`.
 * Contas dos 16 selos (regra do anexo C, dias = 7): ritmo = 14/7 = 2; presença = 6/7 = 0,86; mudancas = 2 + 1 = 3;
 * semParar/historias = 12/20 = 0,6; comTime/historias = 12/20 = 0,6; checksVerdes/checks = 36/40 = 0,9.
 * Resultado: 12 sim e 4 parte (valor 1, princípios 6, 8 e 10), nenhum nao.
 */
const MEDIDA = {
  versao: 1,
  medidoEm: "2026-12-24T11:35:00-03:00",
  githubEm: "2026-12-24T11:20:00-03:00",
  periodo: { de: "2026-12-18", ate: "2026-12-24", dias: 7 },
  numeros: {
    historias: 20, pararam: 6, semParar: 12, mudouNoMeio: 2, reabertas: 1, prontas: 18, comentarios: 4, perguntas: 30,
    respostas: 25, respostaMin: 2.7, medianaMin: 1200, diasComODono: 6, etapas: 40, etapasAceitas: 35, etapasRecusadas: 5,
    entregas: 14, projetos: 2, diasComEntrega: 5, madrugadaPct: 25, ate400Pct: 31, linhasMediana: 620, checks: 40,
    checksVerdes: 36, comTime: 12, licoes: 95, agentes: 7, tarefasPorVez: 3,
  },
  // mudança: 900 e 1300 min, todos <= 1440 (sim); frequência: 2 e 1 por dia, todos >= 1 (sim); recuperação: 5 casos e 6 h (sim)
  dora: {
    mudanca: [{ projeto: "Aurora", min: 900 }, { projeto: "Boreal", min: 1300 }],
    frequencia: [{ projeto: "Aurora", porDia: 2 }, { projeto: "Boreal", porDia: 1 }],
    recuperacao: { casos: 5, horas: 6 },
  },
  historia: {
    tarefa: 4101,
    abre: {
      pt: "Uma loja pediu um catálogo de sementes. A Aurora pegou o pedido e a Boreal conferiu o que saiu.",
      es: "Una tienda pidió un catálogo de semillas. Aurora tomó el pedido y Boreal revisó lo que salió.",
      en: "A shop asked for a seed catalogue. Aurora took the request and Boreal checked what went out.",
    },
    // quatro cenas em dois dias: 22/12 (09h05 e 21h30) e 23/12 (08h10 e 16h45)
    cenas: [
      { em: "2026-12-22T09:05", titulo: { pt: "Pedido", es: "Pedido", en: "Request" }, texto: { pt: "A loja pediu o catálogo.", es: "La tienda pidió el catálogo.", en: "The shop asked for the catalogue." } },
      { em: "2026-12-22T21:30", titulo: { pt: "Primeiro corte", es: "Primer corte", en: "First cut" }, texto: { pt: "Uma página de amostra, ainda sem fotos.", es: "Una página de muestra, todavía sin fotos.", en: "A sample page, still without photos." } },
      { em: "2026-12-23T08:10", titulo: { pt: "Catálogo no ar", es: "Catálogo en línea", en: "Catalogue live" }, texto: { pt: "As sementes entraram na vitrine.", es: "Las semillas entraron en la vitrina.", en: "The seeds went into the shop window." } },
      { em: "2026-12-23T16:45", titulo: { pt: "Entrega", es: "Entrega", en: "Delivery" }, texto: { pt: "O catálogo saiu inteiro, com as conferências verdes.", es: "El catálogo salió completo, con las comprobaciones en verde.", en: "The whole catalogue went out, with the checks green." } },
    ],
    // 12.350.000.000 nano = US$ 12,35 (12,35 / 1e9 nano)
    nanoUsd: 12_350_000_000,
  },
};

/** O selo de cada cartão. Conta na regra (anexo C): valor 1 e princípios 6, 8 e 10 são parte; o resto é sim. */
const SELOS: Record<string, "sim" | "parte"> = {
  "valor-1": "parte", // perguntas 30 > 0: parte, sem sim
  "valor-2": "sim", // 14/7 = 2 >= 1
  "valor-3": "sim", // pararam 6 > 0 e 6/7 = 0,86 >= 0,8
  "valor-4": "sim", // mudancas 2 + 1 = 3 > 0
  "principio-1": "sim", // mediana 1200 <= 1440
  "principio-2": "sim", // mudancas 3 > 0
  "principio-3": "sim", // ritmo 2 >= 1
  "principio-4": "sim", // presença 0,86 >= 0,8
  "principio-5": "sim", // 12/20 = 0,6 >= 0,5
  "principio-6": "parte", // comentarios 4 > 0: parte, sem sim
  "principio-7": "sim", // etapas aceitas 35 > 0
  "principio-8": "parte", // madrugada 25%: <= 33, mas > 10
  "principio-9": "sim", // 36/40 = 0,9 >= 0,9
  "principio-10": "parte", // até 400 linhas 31%: >= 10, mas < 50
  "principio-11": "sim", // 12/20 = 0,6 >= 0,5
  "principio-12": "sim", // lições 95 > 0
};

/** Pastas temporárias desta rodada: a medida fica fora do repositório. */
const temps: string[] = [];
test.afterEach(() => {
  for (const d of temps.splice(0)) rmSync(d, { recursive: true, force: true });
});

/** Uma pasta de medida nova. Com `medida`, já escreve o arquivo; sem ela, a pasta fica sem arquivo. */
function pasta(medida?: unknown): string {
  const dir = mkdtempSync(join(tmpdir(), "obs-como-"));
  temps.push(dir);
  if (medida !== undefined) escreve(dir, medida);
  return dir;
}

/** Troca o arquivo de uma vez (escreve ao lado e renomeia): o servidor nunca lê a metade. */
function escreve(dir: string, medida: unknown) {
  const destino = join(dir, "como-trabalhamos.json");
  const temp = `${destino}.tmp`;
  writeFileSync(temp, typeof medida === "string" ? medida : JSON.stringify(medida));
  renameSync(temp, destino);
}

const placar = (page: Page) => page.locator(".ct-placar > p");

test("CT-1 (A-1, R-1): o botão troca de visão pelo endereço, o Voltar do navegador volta, e a busca e a medida da árvore voltam como estavam", async ({ page, start }) => {
  const app = await start({ env: { OBS_AGILE: pasta() } });
  await page.setViewportSize({ width: 1272, height: 649 });
  await page.goto(app.url("/agile?q=sementes&medida=pontos"));
  const visoes = page.locator(".agile-visoes");
  await expect(visoes).toBeVisible();
  // o botão fica na linha do título: o centro dele e o do h1 estão a menos de 20 px
  const [titulo, grupo] = await Promise.all([page.locator(".agile-cab h1").boundingBox(), visoes.boundingBox()]);
  expect(Math.abs(titulo!.y + titulo!.height / 2 - (grupo!.y + grupo!.height / 2))).toBeLessThan(20);

  await visoes.getByRole("button", { name: tx("pt", "Como trabalhamos") }).click();
  await expect(page).toHaveURL(/visao=como/);
  await expect(page).toHaveURL(/q=sementes/); // os outros parâmetros ficam no endereço
  await expect(page).toHaveURL(/medida=pontos/);
  await expect(page.locator("article.ct")).toBeVisible();

  await visoes.getByRole("button", { name: tx("pt", "Épicos") }).click();
  await expect(page).not.toHaveURL(/visao=como/);
  await expect(page.locator("article.ct")).toHaveCount(0);
  // a árvore voltou como estava: a busca com o texto e a medida "Pontos" marcada
  await expect(page.locator(".agile-busca input")).toHaveValue("sementes");
  await expect(page.locator(".agile-medida button", { hasText: "Pontos" })).toHaveAttribute("aria-pressed", "true");

  // Voltar do navegador leva de volta à visão "Como trabalhamos"
  await page.goBack();
  await expect(page).toHaveURL(/visao=como/);
  await expect(page.locator("article.ct")).toBeVisible();
});

test("CT-2 (A-2, R-2): a história de quatro cenas em dois dias, com o dia uma vez em cada dia e a hora em todas; o link abre a conversa", async ({ page, start }) => {
  const app = await start({ env: { OBS_AGILE: pasta(MEDIDA) } });
  await page.goto(app.url("/agile?visao=como"));
  await expect(page.locator("section#historia h2")).toHaveText(tx("pt", "Primeiro, uma história de verdade"));
  await expect(page.locator("ol.ct-cenas > li")).toHaveCount(4); // as quatro cenas do arquivo
  // o dia aparece uma vez em cada dia: 22/12 (cenas 1 e 2) e 23/12 (cenas 3 e 4)
  await expect(page.locator("ol.ct-cenas time.ct-hora small")).toHaveText(["22/12", "23/12"]);
  // a hora aparece nas quatro: 09h05, 21h30, 08h10, 16h45 (hora em português: "21h30")
  const horas = ["09h05", "21h30", "08h10", "16h45"];
  for (const [i, h] of horas.entries()) await expect(page.locator("ol.ct-cenas time.ct-hora").nth(i)).toContainText(h);
  // custo: 12.350.000.000 nano = US$ 12,35
  await expect(page.locator("section#historia p.ct-corpo").last()).toContainText(tx("pt", "Custou {valor} em agentes, pelo preço oficial.", { valor: "≈ US$ 12,35" }));
  // o link abre a aba Conversa da tarefa 4101
  await expect(page.getByRole("link", { name: tx("pt", "Abrir essa história, com a conversa inteira") })).toHaveAttribute("href", "/tarefas/4101?aba=conversa");
});

test("CT-3 (A-3, R-3): as 16 ideias com número, selo e 'medido'; o alto soma 12 e 4 e 0; cada sinal leva ao cartão e põe o foco nele, com o teclado", async ({ page, start }) => {
  const app = await start({ env: { OBS_AGILE: pasta(MEDIDA) } });
  await page.goto(app.url("/agile?visao=como"));
  // 16 cartões: 4 valores e 12 princípios, cada um com "medido" para abrir a fonte
  await expect(page.locator("article[id^='valor-']")).toHaveCount(4);
  await expect(page.locator("article[id^='principio-']")).toHaveCount(12);
  await expect(page.locator(".ct-fonte > summary")).toHaveCount(16);
  await expect(page.locator(".ct-fonte > summary").first()).toHaveText(tx("pt", "medido"));
  // o alto soma: 12 cumpridos (sim), 4 em parte, 0 ainda não, de 16 ideias
  await expect(placar(page)).toHaveText(
    `12 ${tx("pt", "cumpridos")}, 4 ${tx("pt", "em parte")}, 0 ${tx("pt", "ainda não")}, ${tx("pt", "de {n} ideias: 4 valores e 12 princípios.", { n: 16 })}`,
  );
  // cada cartão tem o selo da regra
  for (const [id, selo] of Object.entries(SELOS)) await expect(page.locator(`#${id} .ct-selo`), id).toHaveAttribute("data-selo", selo);
  await expect(page.locator(".ct-ponto[data-selo='sim']")).toHaveCount(12);
  await expect(page.locator(".ct-ponto[data-selo='parte']")).toHaveCount(4);
  await expect(page.locator(".ct-ponto[data-selo='nao']")).toHaveCount(0);

  // o sinal de "Falar direto" (princípio 6, o 10º sinal: 4 valores antes) leva ao cartão pelo teclado
  const sinal = page.locator(".ct-ponto").nth(9);
  await expect(sinal).toHaveAttribute("aria-label", `${tx("pt", "Falar direto, sem intermediário")}: ${tx("pt", "em parte")}`);
  await sinal.focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("#principio-6")).toBeFocused();
  // e com o mouse: o primeiro sinal (valor 1) põe o foco no seu cartão
  await page.locator(".ct-ponto").first().click();
  await expect(page.locator("#valor-1")).toBeFocused();

  // cultura DevOps: as cinco letras da CALMS e as cinco medidas do DORA; falhas e conserto ainda sem medida
  await expect(page.locator(".ct-letra")).toHaveText(["C", "A", "L", "M", "S"]);
  await expect(page.locator(".ct-dora > div")).toHaveCount(5);
  await expect(page.locator(".ct-dora > div:nth-child(n+4) dd b")).toHaveText([tx("pt", "ainda não medimos"), tx("pt", "ainda não medimos")]);
  // recuperação com 5 casos (6 h): cumprido; com 1 caso vira em parte; com 0, ainda não medimos
  await expect(page.locator(".ct-dora > div:nth-child(3) .ct-selo")).toHaveAttribute("data-selo", "sim");

  // como no ensaio: os links da CALMS, do aviso de 2025 e do DORA
  await expect(page.getByRole("link", { name: "CALMS", exact: true })).toHaveAttribute("href", "https://www.atlassian.com/devops/frameworks/calms-framework");
  await expect(page.getByRole("link", { name: tx("pt", "costuma custar estabilidade") })).toHaveAttribute("href", "https://dora.dev/insights/dora-2025-year-in-review/");
  await expect(page.locator("a[href='https://dora.dev/guides/dora-metrics/']")).toHaveCount(2); // no texto e nas fontes
  // números como no ensaio: mediana 1200 -> "1.200 min"; ritmo 14/7 = 2; mudança 900 e 1300 min; 2 e 1 por dia; 6 h
  await expect(page.locator("#principio-1 .ct-prova b")).toHaveText("1.200 min");
  await expect(page.locator("#principio-3 .ct-prova b")).toHaveText("2");
  await expect(page.locator(".ct-dora > div:nth-child(1) dd b")).toHaveText("Aurora 900 min, Boreal 1.300 min");
  await expect(page.locator(".ct-dora > div:nth-child(3) dd b")).toHaveText("6 h");
  // a letra com o eixo óptico: "Compartilhamento" numa linha só (24 px) a 1272
  await page.evaluate(() => document.fonts.ready);
  expect((await page.locator(".ct-calms h3").nth(4).boundingBox())!.height).toBeLessThanOrEqual(26);
  // "Compartilhamento" também numa linha a 984
  await page.setViewportSize({ width: 984, height: 662 });
  expect((await page.locator(".ct-calms h3").nth(4).boundingBox())!.height).toBeLessThanOrEqual(26);
  // a 1272 os quatro "Em parte" ficam na mesma linha, e os grupos de sinais têm nome
  await page.setViewportSize({ width: 1272, height: 649 });
  const tops = await page.locator(".ct-quais").first().locator("button").evaluateAll((l) => l.map((b) => Math.round(b.getBoundingClientRect().top)));
  expect(tops).toHaveLength(4);
  expect(new Set(tops).size).toBe(1);
  await expect(page.getByRole("group", { name: tx("pt", "Os 4 valores") }).getByRole("button")).toHaveCount(4);
  await expect(page.getByRole("group", { name: tx("pt", "Os 12 princípios") }).getByRole("button")).toHaveCount(12);

  // as perguntas foram feitas nas histórias que pararam (6), não no total (20); respostas 25, mediana 2,7 min
  await expect(page.locator("#valor-1 .ct-prova")).toContainText(tx("pt", "perguntas ao dono, em {n} histórias. As {m} respostas medidas levaram {t} min, na mediana.", { n: "6", m: "25", t: "2,7" }));
  // os dois links sem negrito (medido no filho, se houver)
  for (const nome of ["CALMS", tx("pt", "costuma custar estabilidade")]) {
    expect(await page.getByRole("link", { name: nome, exact: true }).evaluate((a) => getComputedStyle(a.firstElementChild ?? a).fontWeight), nome).toBe("400");
  }
  // o parágrafo da conversa termina em ponto, e o pé segue na mesma frase
  await expect(page.locator("section#historia p.ct-corpo").last()).toHaveText(/conversa inteira\.$/);
  await expect(page.locator("p.ct-fontes")).toContainText(`DevOps. ${tx("pt", "Números medidos em {a}; os do GitHub, em {b}.", { a: "24/12 11:35", b: "24/12 11:20" })}`);
  // "Compartilhamento" numa linha também nas larguras do meio
  for (const largura of [701, 800, 950, 961, 968, 975, 976]) {
    await page.setViewportSize({ width: largura, height: 649 });
    expect((await page.locator(".ct-calms h3").nth(4).boundingBox())!.height, `${largura} px`).toBeLessThanOrEqual(26);
  }
});

test("CT-4 (A-8, R-8): a medida muda e o selo muda sem recarregar, com o 'medido' aberto continuando aberto", async ({ page, start }) => {
  const dir = pasta(MEDIDA);
  const app = await start({ env: { OBS_AGILE: dir } });
  // o relógio da página é do teste: a batida de 60 s chega com runFor, sem esperar o minuto
  await page.clock.install();
  await page.goto(app.url("/agile?visao=como"));
  const cartao = page.locator("#principio-10");
  await expect(cartao.locator(".ct-selo")).toHaveAttribute("data-selo", "parte");
  await cartao.locator(".ct-fonte > summary").click(); // abre o "medido"
  await page.evaluate(() => {
    (window as unknown as Record<string, unknown>).marca = "sem recarregar";
  });

  // a medida nova: até 60% das entregas com até 400 linhas (antes 31%): 60 >= 50, sim
  escreve(dir, { ...MEDIDA, numeros: { ...MEDIDA.numeros, ate400Pct: 60 } });
  await page.clock.runFor(61_000);

  await expect(cartao.locator(".ct-selo")).toHaveAttribute("data-selo", "sim");
  await expect(cartao.locator(".ct-selo")).toHaveText(tx("pt", "cumprido"));
  // 12 + 1 = 13 cumpridos; 4 - 1 = 3 em parte; 0 ainda não; 13 + 3 = 16 ideias
  await expect(placar(page)).toHaveText(
    `13 ${tx("pt", "cumpridos")}, 3 ${tx("pt", "em parte")}, 0 ${tx("pt", "ainda não")}, ${tx("pt", "de {n} ideias: 4 valores e 12 princípios.", { n: 16 })}`,
  );
  // "Entregar em pedaços menores" sai de "O que ainda falta" (lotes agora sim)
  await expect(page.locator("section#falta")).not.toContainText(tx("pt", "Entregar em pedaços menores"));
  // não recarregou (a marca da página continua) e o "medido" aberto continua aberto
  expect(await page.evaluate(() => (window as unknown as Record<string, unknown>).marca)).toBe("sem recarregar");
  await expect(cartao.locator(".ct-fonte")).toHaveAttribute("open", "");

  for (const [casos, horas, selo, frase] of [
    [1, 6, "parte", tx("pt", "só um caso no período: pouco para tirar média")],
    [0, null, "nao", tx("pt", "nenhum caso no período")],
  ] as const) {
    escreve(dir, { ...MEDIDA, dora: { ...MEDIDA.dora, recuperacao: { casos, horas } } });
    await page.clock.runFor(61_000);
    await expect(page.locator(".ct-dora > div:nth-child(3) .ct-selo")).toHaveAttribute("data-selo", selo);
    await expect(page.locator(".ct-dora > div:nth-child(3)")).toContainText(frase);
  }
});

test("CT-5 (A-9, R-9): sem o arquivo, pela metade, de outra versão e com um número faltando, a página diz o que falta e o resto continua", async ({ page, start }) => {
  const dir = pasta();
  const app = await start({ env: { OBS_AGILE: dir } });
  const aviso = tx("pt", "Os números desta página ainda não foram medidos.");

  // sem o arquivo: o aviso, o Manifesto e as fontes; sem as ideias
  await page.goto(app.url("/agile?visao=como"));
  await expect(page.getByText(aviso)).toBeVisible();
  await expect(page.locator("#principios")).toHaveCount(0);
  await expect(page.locator("section#manifesto")).toBeVisible();
  await expect(page.locator("p.ct-fontes")).toBeVisible();

  // pela metade (JSON cortado): o mesmo
  const texto = JSON.stringify(MEDIDA);
  escreve(dir, texto.slice(0, Math.floor(texto.length / 2)));
  await page.reload();
  await expect(page.getByText(aviso)).toBeVisible();

  // de outra versão: o mesmo
  escreve(dir, { ...MEDIDA, versao: 2 });
  await page.reload();
  await expect(page.getByText(aviso)).toBeVisible();

  // com um número só faltando (comentários): só aquela ideia diz "ainda não medimos"; as outras continuam
  escreve(dir, { ...MEDIDA, numeros: { ...MEDIDA.numeros, comentarios: null } });
  await page.reload();
  const cartao = page.locator("#principio-6");
  await expect(cartao).toContainText(tx("pt", "ainda não medimos"));
  await expect(cartao.locator(".ct-selo")).toHaveAttribute("data-selo", "nao");
  await expect(cartao.locator(".ct-selo")).toHaveText(tx("pt", "ainda não"));
  await expect(page.locator("#valor-2 .ct-selo")).toHaveAttribute("data-selo", "sim");
  await expect(page.getByText(aviso)).toHaveCount(0);
});

test("CT-6 (A-7, R-7): o Manifesto inteiro nos três idiomas: pt e en lado a lado, es e en, e só en em inglês", async ({ page, start }) => {
  const app = await start({ env: { OBS_AGILE: pasta(MEDIDA) } });
  /** Abre a página na língua pedida e abre o Manifesto. */
  async function abre(l: Lingua) {
    await page.context().addCookies([{ name: "obs-idioma-escolhido", value: l, url: app.url("/") }]);
    await page.goto(app.url("/agile?visao=como"));
    await page.locator("details.ct-inteiro > summary").click();
    await expect(page.locator("details.ct-inteiro > summary")).toContainText(tx(l, "Ler os 4 valores e os 12 princípios no texto original"));
  }
  /** O bloco de um idioma: 4 valores (ul), 12 princípios (ol) e os 17 autores na linha miúda. */
  async function confere(lang: string) {
    const bloco = page.locator(`.ct-mani[lang="${lang}"]`);
    await expect(bloco.locator("ul > li")).toHaveCount(4); // 4 valores
    await expect(bloco.locator("ol > li")).toHaveCount(12); // 12 princípios
    const autores = (await bloco.locator("p.ct-miudo").first().textContent()) ?? "";
    expect(autores.split(" · ")).toHaveLength(17); // 17 autores: 16 separadores + 1
  }

  // português: o original em inglês e a tradução em português lado a lado
  await abre("pt");
  await expect(page.locator(".ct-mani")).toHaveCount(2);
  await confere("pt-BR");
  await confere("en");
  await expect(page.locator(".ct-fontes")).toContainText(tx("pt", "Fontes:"));
  // espanhol: o espanhol e o inglês
  await abre("es");
  await expect(page.locator(".ct-mani")).toHaveCount(2);
  await confere("es");
  await confere("en");
  // inglês: só o original
  await abre("en");
  await expect(page.locator(".ct-mani")).toHaveCount(1);
  await confere("en");
  await expect(page.locator(".ct-mani[lang='en'] p.ct-miudo").nth(1)).toContainText("this declaration may be freely copied in any form, but only in its entirety through this notice.");
  // 6 fontes, uma por link (agilemanifesto, DORA x2, Fowler, IT Revolution, Atlassian)
  await expect(page.locator(".ct-fontes a")).toHaveCount(6);
});

test("CT-7 (A-11, R-11): nas larguras 1272, 984 e 390 a página não rola para o lado, e a árvore cabe em 649 px", async ({ page, start }) => {
  const app = await start({ env: { OBS_AGILE: pasta(MEDIDA) } });
  for (const largura of [1272, 984, 390]) {
    await page.setViewportSize({ width: largura, height: 649 });
    await page.goto(app.url("/agile?visao=como"));
    await expect(page.locator("article.ct")).toBeVisible();
    const sobra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(sobra, `${largura} px rola para o lado`).toBeLessThanOrEqual(0);
  }
  // a árvore de épicos continua cabendo em 1272 × 649
  await page.setViewportSize({ width: 1272, height: 649 });
  await page.goto(app.url("/agile"));
  await expect(page.locator(".agile-visoes")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeLessThanOrEqual(649);
});

test("CT-8 (R-8, A-8): a página só faz GET ao próprio painel, sem sair para a internet, e o pé diz a hora da medida e a do GitHub", async ({ page, start }) => {
  const app = await start({ env: { OBS_AGILE: pasta(MEDIDA) } });
  const pedidos: { url: string; metodo: string }[] = [];
  page.on("request", (r) => pedidos.push({ url: r.url(), metodo: r.method() }));
  await page.goto(app.url("/agile?visao=como"));
  await expect(page.locator("article.ct")).toBeVisible();
  // o pé: a hora da medida (24/12 11:35) e a do GitHub (24/12 11:20), na hora de São Paulo
  await expect(page.locator("p.ct-fontes")).toContainText(tx("pt", "Números medidos em {a}; os do GitHub, em {b}.", { a: "24/12 11:35", b: "24/12 11:20" }));

  const externos = pedidos.filter((p) => !p.url.startsWith(app.origin));
  expect(externos, "pedidos para fora do painel").toEqual([]);
  expect(pedidos.filter((p) => p.metodo !== "GET"), "pedidos que não são GET").toEqual([]);
  const como = pedidos.filter((p) => p.url.includes("/api/agile/como"));
  expect(como.length, "a página pede a medida ao próprio painel").toBeGreaterThan(0);
  for (const p of como) expect(new URL(p.url).search, "a medida não leva parâmetro").toBe("");
});
