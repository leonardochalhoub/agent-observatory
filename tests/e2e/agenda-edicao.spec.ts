// Edição, arraste e cancelamento na agenda da sprint (tarefa 304), no navegador de teste contra o servidor de produção. Dados inventados ("Loja Aurora").
// Cada caso põe OBS_AGILE numa pasta nova, com a factory inventada: nada vai para a pasta real da Factory.
// Conta das datas (CAL-2): 14/12/2026 é segunda; 15/12 terça; 18/12 sexta; 24/12 quinta; 25/12 feriado. Horário de São Paulo (UTC-3 fixo).
// Minutos do dia: 540 = 09:00, 600 = 10:00, 615 = 10:15, 900 = 15:00, 1080 = 18:00.
import { createHash } from "node:crypto";
import { existsSync, mkdtempSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "./app";

test.use({ timezoneId: "America/Sao_Paulo" });
test.describe.configure({ timeout: 240_000 });
expect.configure({ timeout: 15_000 });

const FABRICA = "loja-aurora";
/** 22/12/2026 15:00 em São Paulo: Sprint 26, de 14/12 a 25/12 (CAL-2). */
const AGORA = "2026-12-22T15:00:00-03:00";

/** Pasta nova do registro, com a factory inventada. */
function registro(): string {
  const dir = mkdtempSync(join(tmpdir(), "agenda-edicao-e2e-"));
  // as histórias 102 e 103 são da loja pelo épico: sem isso caem em "sem factory" e não há sugestão
  const linhasDoRegistro = [
    { tipo: "factory", id: FABRICA, sigla: "LAU" },
    { tipo: "epico", chave: "EP-1", factory: FABRICA, nome: "Vitrine" },
    { tipo: "historia", numero: 102, epico: "EP-1" },
    { tipo: "historia", numero: 103, epico: "EP-1" },
  ];
  writeFileSync(join(dir, "factory.jsonl"), linhasDoRegistro.map((l) => JSON.stringify(l) + "\n").join(""));
  writeFileSync(join(dir, "factories.yaml"), `- id: ${FABRICA}\n  nome: Loja Aurora\n  resumo: Inventada.\n  repos: [f-loja]\n`);
  return dir;
}
const ambiente = (dir: string) => ({ OBS_AGILE: dir, OBS_FACTORIES: join(dir, "factories.yaml"), FABRICA_DESEMPENHO_DIR: dir, OBS_NOW: AGORA });
const linhas = (dir: string): string[] => (existsSync(join(dir, "rituais.jsonl")) ? readFileSync(join(dir, "rituais.jsonl"), "utf8").split("\n").filter(Boolean) : []);
const tipos = (dir: string): string[] => linhas(dir).map((l) => JSON.parse(l).tipo);

/** Caminho e hash de cada arquivo da pasta, sem o log do stub do Orca: fontes e registros não mudam com a agenda. */
function assinatura(dir: string): string {
  return readdirSync(dir, { recursive: true })
    .map(String)
    .filter((p) => statSync(join(dir, p)).isFile() && !p.endsWith("orca.log"))
    .sort()
    .map((p) => `${p}:${createHash("sha256").update(readFileSync(join(dir, p))).digest("hex")}`)
    .join("\n");
}

/** Duas histórias abertas e sem pontos (102 e 103), e uma concluída (101): a sugestão de Refinamento sai com n = 2. */
function estoqueDeTarefas(dir: string): void {
  const orca = join(dir, "bin", "orca");
  const cria = (numero: number, titulo: string, status: string, fechada: string | null) => ({
    uid: `item-${numero}`, number: numero, title: titulo, status, createdAt: "2026-12-15T12:00:00Z", updatedAt: "2026-12-20T12:00:00Z", closedAt: fechada, links: [],
  });
  const itens = [cria(101, "Vitrine no ar", "done", "2026-12-20T12:00:00Z"), cria(102, "Carrinho", "ready", null), cria(103, "Frete", "ready", null)];
  const corpo = readFileSync(orca, "utf8").replace(
    'else if (cmd === "worktree ps --json")',
    `else if (cmd === "bot item list --bot bot-a --all --json --limit 100") out({ items: ${JSON.stringify(itens)}, nextCursor: null });\nelse if (cmd === "bot item list --bot bot-b --all --json --limit 100") out({ items: [], nextCursor: null });\nelse if (cmd === "worktree ps --json")`,
  );
  writeFileSync(orca, corpo);
}

const agendaURL = (app: { url: (p: string) => string }, extra = "") => app.url(`/agile?factory=${FABRICA}&visao=agenda${extra}`);

// ED-1 (B-1, A-1, R-1): arrastar a Review (24/12, 14:00) para terça 15/12 às 15:00 põe o cartão lá, e recarregar não o perde.
// Conta do arraste: a coluna de 15/12 tem altura H. 15:00 fica a (900 − 540) / 540 = 2/3 de H do topo, ou seja, H × 360 / 540.
// A pegada fica 2 px abaixo do topo do cartão e volta à mesma distância ao soltar; por isso o início sai exato em 900.
test("ED-1 B-1 A-1 R-1 arrastar a Review para terça 15/12 às 15:00 e recarregar mantém o cartão", async ({ page, start }) => {
  const dir = registro();
  const app = await start({ env: ambiente(dir) });
  await page.setViewportSize({ width: 1272, height: 649 });
  await page.goto(agendaURL(app));
  const grade = page.getByTestId("agenda-grade");
  const review = (await grade.locator('[data-ritual="Review"]').boundingBox())!;
  const alvo = (await grade.locator('[data-dia="2026-12-15"]:not([data-ritual])').boundingBox())!;
  const pegada = 2;
  await page.mouse.move(review.x + review.width / 2, review.y + pegada);
  await page.mouse.down();
  await page.mouse.move(alvo.x + alvo.width / 2, alvo.y + (alvo.height * 360) / 540 + pegada, { steps: 12 });
  await page.mouse.up();
  await expect(grade.locator('[data-ritual="Review"]')).toHaveAttribute("data-dia", "2026-12-15");
  await expect(grade.locator('[data-ritual="Review"]')).toHaveAttribute("data-inicio", "900");
  await expect(page.getByTestId("agenda").getByRole("status")).toContainText("Ritual movido");
  await page.reload();
  await expect(page.getByTestId("agenda-grade").locator('[data-ritual="Review"]')).toHaveAttribute("data-dia", "2026-12-15");
  expect(linhas(dir)).toHaveLength(1);
  expect(JSON.parse(linhas(dir)[0]!).campos).toEqual({ dia: "2026-12-15", inicio: 900 });
});

// ED-2 (B-2, R-2): clicar no Planning abre a gaveta com título, dia, início, duração e pauta; a pauta é a do modelo de Planning.
// Conta: Planning de 14/12 às 10:00 (600 min) por 120 min. Abrir não grava nada: o arquivo continua sem linhas.
test("ED-2 B-2 R-2 clicar no cartão abre a gaveta com os dados e a pauta do modelo; abrir não grava", async ({ page, start }) => {
  const dir = registro();
  const app = await start({ env: ambiente(dir) });
  await page.setViewportSize({ width: 1272, height: 649 });
  await page.goto(agendaURL(app));
  const grade = page.getByTestId("agenda-grade");
  await grade.locator('[data-ritual="Planning"]').click();
  const gaveta = page.getByRole("dialog");
  await expect(gaveta).toBeVisible();
  await expect(gaveta.getByLabel("Título")).toHaveValue("Planning");
  await expect(gaveta.getByLabel("Dia")).toHaveValue("2026-12-14");
  await expect(gaveta.getByLabel("Início")).toHaveValue("600");
  await expect(gaveta.getByLabel("Duração")).toHaveValue("120");
  await expect(gaveta.getByLabel("Pauta e notas")).toHaveValue(/^Objetivo da sprint:/);
  await page.keyboard.press("Escape");
  await expect(gaveta).toBeHidden();
  await grade.locator('[data-ritual="Retrospectiva"]').click();
  await expect(page.getByRole("dialog").getByLabel("Pauta e notas")).toHaveValue(/^Foi bem:/);
  expect(linhas(dir)).toHaveLength(0);
});

// ED-3 (B-3, R-1): pela gaveta, mudo título, início e duração da Review e salvo. Conta: 15:00 (900 min) + 90 min termina às 16:30 (990 min).
// Só os três campos mudados vão ao registro, sem a pauta. Depois de recarregar, a duração de 90 min continua.
test("ED-3 B-3 R-1 mudar título, início e duração pela gaveta e salvar; recarregar mantém", async ({ page, start }) => {
  const dir = registro();
  const app = await start({ env: ambiente(dir) });
  await page.setViewportSize({ width: 1272, height: 649 });
  await page.goto(agendaURL(app));
  const grade = page.getByTestId("agenda-grade");
  await grade.locator('[data-ritual="Review"]').click();
  const gaveta = page.getByRole("dialog");
  await gaveta.getByLabel("Título").fill("Demo da Loja Aurora");
  await gaveta.getByLabel("Início").selectOption("900");
  await gaveta.getByLabel("Duração").selectOption("90");
  await gaveta.getByRole("button", { name: "Salvar" }).click();
  await expect(gaveta).toBeHidden();
  const card = grade.locator('[data-ritual="Review"]');
  await expect(card).toHaveAttribute("data-inicio", "900");
  await expect(card).toHaveAttribute("data-duracao", "90");
  await expect(card).toContainText("Demo da Loja Aurora");
  await expect(page.getByTestId("agenda").getByRole("status")).toContainText("Ritual salvo");
  await page.reload();
  await expect(page.getByTestId("agenda-grade").locator('[data-ritual="Review"]')).toHaveAttribute("data-duracao", "90");
  expect(linhas(dir).map((l) => JSON.parse(l).campos)).toEqual([{ titulo: "Demo da Loja Aurora", inicio: 900, duracao: 90 }]);
});

// ED-4 (B-4, B-6, A-3, A-5, D2): cancelar uma Daily tira o cartão e Desfazer o traz; apagar a Review tira, e Desfazer também.
// Conta: 9 Dailies e 1 Review na tela. Cancelar a Daily de 15/12: 8 Dailies. Desfazer: 9. Linhas: cancelado, desfeito, apagado, desfeito = 4.
// Só o rituais.jsonl muda na pasta: os outros arquivos têm o mesmo hash de antes.
test("ED-4 B-4 B-6 A-3 A-5 cancelar e apagar tiram; Desfazer traz; só o registro de rituais cresce", async ({ page, start }) => {
  const dir = registro();
  const app = await start({ env: ambiente(dir) });
  await page.setViewportSize({ width: 1272, height: 649 });
  await page.goto(agendaURL(app));
  const grade = page.getByTestId("agenda-grade");
  const antes = assinatura(dir);
  await grade.locator('[data-dia="2026-12-15"] [data-ritual="Daily"]').click();
  await page.getByRole("dialog").getByRole("button", { name: "Cancelar o ritual" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(grade.locator('[data-ritual="Daily"]')).toHaveCount(8);
  await expect(page.getByTestId("agenda").getByRole("status")).toContainText("Ritual cancelado");
  await page.getByRole("button", { name: "Desfazer" }).click();
  await expect(grade.locator('[data-ritual="Daily"]')).toHaveCount(9);
  await grade.locator('[data-ritual="Review"]').click();
  await page.getByRole("dialog").getByRole("button", { name: "Apagar" }).click();
  await expect(grade.locator('[data-ritual="Review"]')).toHaveCount(0);
  await expect(page.getByTestId("agenda").getByRole("status")).toContainText("Ritual apagado");
  await page.getByRole("button", { name: "Desfazer" }).click();
  await expect(grade.locator('[data-ritual="Review"]')).toHaveCount(1);
  expect(tipos(dir)).toEqual(["ritual-cancelado", "ritual-desfeito", "ritual-apagado", "ritual-desfeito"]);
  const mudou = assinatura(dir).split("\n").filter((l) => !antes.split("\n").includes(l));
  expect(mudou.map((l) => l.split(":")[0])).toEqual(["rituais.jsonl"]);
});

// ED-5 (B-7, R-6): só com o teclado. Seta para a direita leva a Planning ao próximo dia útil (14/12 → 15/12); seta para baixo, 10:15 (600 + 15 = 615);
// Delete cancela; o Desfazer do aviso (foco e Enter) traz o cartão no dia e hora que a seta deu. O foco segue no cartão a cada passo.
// Linhas: movido (dia), movido (início), cancelado, desfeito = 4 tipos.
test("ED-5 B-7 R-6 teclado: setas movem, Delete cancela, e o Desfazer volta pelo teclado", async ({ page, start }) => {
  const dir = registro();
  const app = await start({ env: ambiente(dir) });
  await page.setViewportSize({ width: 1272, height: 649 });
  await page.goto(agendaURL(app));
  const grade = page.getByTestId("agenda-grade");
  const planning = grade.locator('[data-ritual="Planning"]');
  await planning.focus();
  await page.keyboard.press("ArrowRight");
  await expect(planning).toHaveAttribute("data-dia", "2026-12-15");
  await expect(planning).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(planning).toHaveAttribute("data-inicio", "615");
  await expect(planning).toBeFocused();
  await page.keyboard.press("Delete");
  await expect(grade.locator('[data-ritual="Planning"]')).toHaveCount(0);
  const desfazer = page.getByRole("button", { name: "Desfazer" });
  await desfazer.focus();
  await page.keyboard.press("Enter");
  await expect(grade.locator('[data-ritual="Planning"]')).toHaveAttribute("data-dia", "2026-12-15");
  await expect(grade.locator('[data-ritual="Planning"]')).toHaveAttribute("data-inicio", "615");
  expect(tipos(dir)).toEqual(["ritual-editado", "ritual-editado", "ritual-cancelado", "ritual-desfeito"]);
});

// ED-6 (B-5, R-4, A-4): a sugestão de Refinamento pode ser ajustada antes do aceite. Movida para sexta 18/12 às 10:00 (600 min),
// ela fica assim ao aceitar e ao recarregar. Conta: 18/12 é sexta (14 é segunda, +4 dias). A sugestão nasce em 16/12 às 15:00 (900 min).
// Linhas: editado (dia e início, um salvar) e aceito = 2.
test("ED-6 B-5 R-4 A-4 a sugestão ajustada antes do aceite fica no novo horário ao aceitar e ao recarregar", async ({ page, start }) => {
  const dir = registro();
  const app = await start({ env: ambiente(dir), prepare: estoqueDeTarefas });
  await page.setViewportSize({ width: 1272, height: 649 });
  await page.goto(agendaURL(app));
  const grade = page.getByTestId("agenda-grade");
  await grade.locator('[data-ritual="Refinamento"]').click();
  const gaveta = page.getByRole("dialog");
  await expect(gaveta).toContainText("2 histórias abertas sem pontos seguem para a Sprint 27");
  await gaveta.getByLabel("Dia").selectOption("2026-12-18");
  await gaveta.getByLabel("Início").selectOption("600");
  await gaveta.getByRole("button", { name: "Salvar" }).click();
  await expect(gaveta).toBeHidden();
  const sugestao = grade.locator('[data-ritual="Refinamento"]');
  await expect(sugestao).toHaveAttribute("data-dia", "2026-12-18");
  await expect(sugestao).toHaveAttribute("data-aceito", "false");
  await sugestao.click();
  await page.getByRole("button", { name: "Aceitar sugestão" }).click();
  await expect(sugestao).toHaveAttribute("data-aceito", "true");
  await page.reload();
  const depois = page.getByTestId("agenda-grade").locator('[data-ritual="Refinamento"]');
  await expect(depois).toHaveAttribute("data-dia", "2026-12-18");
  await expect(depois).toHaveAttribute("data-inicio", "600");
  await expect(depois).toHaveAttribute("data-aceito", "true");
  expect(tipos(dir)).toEqual(["ritual-editado", "ritual-aceito"]);
});

// ED-7 (B-8, A-6, R-6): a gaveta cabe. Em 390 × 844 (pt, claro), abre pela lista do celular e não rola para o lado; em 1272 × 649 (en, escuro),
// abre pela grade e a caixa fica dentro da janela. Conta: a gaveta tem no máximo 460 px de largura (min(460px, 100vw)); em 390 px é a tela inteira.
test("ED-7 B-8 A-6 R-6 a gaveta cabe em 390 × 844 e em 1272 × 649, nos dois temas e idiomas", async ({ page, start }) => {
  const app = await start({ env: ambiente(registro()) });
  // idioma e tema vêm do cookie, não da URL
  const troca = (idioma: string, tema: string) => page.context().addCookies([["obs-idioma-escolhido", idioma], ["obs-tema", tema]].map(([name, value]) => ({ name: name!, value: value!, url: app.url("/") })));
  await page.setViewportSize({ width: 390, height: 844 });
  await troca("pt", "light");
  await page.goto(agendaURL(app));
  await page.getByTestId("agenda-lista").locator('[data-ritual="Planning"]').click();
  const gaveta = page.getByRole("dialog");
  await expect(gaveta.getByRole("button", { name: "Salvar" })).toBeVisible();
  const pequena = (await gaveta.boundingBox())!;
  expect(pequena.x).toBeGreaterThanOrEqual(0);
  expect(pequena.x + pequena.width).toBeLessThanOrEqual(390.5);
  expect(pequena.y + pequena.height).toBeLessThanOrEqual(844.5);
  const sobra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(sobra, "390 × 844 com a gaveta aberta rola para o lado").toBeLessThanOrEqual(0);

  await page.setViewportSize({ width: 1272, height: 649 });
  await troca("en", "dark");
  await page.goto(agendaURL(app));
  await page.getByTestId("agenda-grade").locator('[data-ritual="Planning"]').click();
  const grande = page.getByRole("dialog");
  await expect(grande.getByRole("button", { name: "Save" })).toBeVisible();
  const caixa = (await grande.boundingBox())!;
  expect(caixa.width).toBeLessThanOrEqual(460.5);
  expect(caixa.x + caixa.width).toBeLessThanOrEqual(1272.5);
  expect(caixa.y + caixa.height).toBeLessThanOrEqual(649.5);
});
