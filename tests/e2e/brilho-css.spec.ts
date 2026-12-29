// as cores, o giro, a força, a seta e a pausa do brilho, lidos no navegador.
// Só o CSS (globals.css e fluxo.css) num desenho mínimo com as classes que o desenho usa. Dados inventados.
import { fileURLToPath } from "node:url";
import { expect, test, type Page } from "@playwright/test";

const GLOBALS = fileURLToPath(new URL("../../src/app/globals.css", import.meta.url));
const FLUXO = fileURLToPath(new URL("../../src/components/fluxo.css", import.meta.url));

// as doze combinações da amostra aprovada: [escuro a, escuro b, claro a, claro b]
const PARES: [string, string, string, string][] = [
  ["#46efff", "#6592ff", "#008999", "#394fe0"],
  ["#ff78b5", "#ffba52", "#cb1467", "#c67000"],
  ["#c1ff42", "#35ec99", "#779600", "#00814f"],
  ["#bf87ff", "#ff71f6", "#7136db", "#b719be"],
  ["#ffdd44", "#ff716a", "#b78700", "#d82e28"],
  ["#61ffd9", "#b283ff", "#008979", "#8245d2"],
  ["#ff8492", "#8caaff", "#cf2849", "#3969c8"],
  ["#83eaff", "#f5ff65", "#007bb4", "#969200"],
  ["#ff934e", "#ff69e0", "#c54b00", "#c20f99"],
  ["#99ffab", "#6aafff", "#129841", "#2155d1"],
  ["#f0a6ff", "#fffa99", "#9727cd", "#a48a00"],
  ["#ff8060", "#56ffef", "#e23a12", "#008f9f"],
];

const MARCACAO = `<!doctype html><html><head></head><body>
<section class="fluxo" data-testid="fluxo">
  <div class="fluxo-palco">
    <button class="fluxo-no" data-testid="fluxo-etapa-implementa" style="left:0;top:0;width:200px">
      <span class="fluxo-brilho" data-testid="fluxo-brilho" aria-hidden="true" style="--ganho:1;--anel:2.5px;--mix:conic-gradient(var(--brilho-0-a),var(--brilho-0-b),var(--brilho-0-a))"></span>
      <span class="fluxo-papel" aria-hidden="true"></span>
      <strong>Implementa</strong>
    </button>
    <button class="fluxo-no" data-testid="fluxo-etapa-spec" style="left:0;top:120px;width:200px"><strong>Spec</strong></button>
    <svg class="fluxo-linhas" width="400" height="300">
      <line class="fluxo-seta-brilho" data-testid="fluxo-seta" data-sentido="ida" x1="10" y1="10" x2="150" y2="10" style="stroke:var(--brilho-0-a)"></line>
      <line class="fluxo-seta-brilho" data-testid="fluxo-seta" data-sentido="volta" x1="10" y1="40" x2="150" y2="40" style="stroke:var(--brilho-0-b)"></line>
    </svg>
  </div>
</section>
</body></html>`;

const tema = (page: Page, nome: "light" | "dark") => page.evaluate((n) => document.documentElement.setAttribute("data-theme", n), nome);

/** Estilo calculado de um seletor, lido no navegador. */
const estilo = (page: Page, seletor: string) =>
  page.evaluate((s) => {
    const el = document.querySelector(s) as HTMLElement;
    const c = getComputedStyle(el);
    return { anim: c.animationName, dur: c.animationDuration, timing: c.animationTimingFunction, count: c.animationIterationCount, dir: c.animationDirection, filtro: c.filter, opacidade: c.opacity, fundo: c.backgroundColor, isolamento: c.isolation, transform: c.transform };
  }, seletor);

test.beforeEach(async ({ page }) => {
  await page.setContent(MARCACAO);
  await page.addStyleTag({ path: GLOBALS });
  await page.addStyleTag({ path: FLUXO });
});

test("B-1 as doze combinações da amostra existem como tokens, no escuro e no claro", async ({ page }) => {
  for (const [nome, indice] of [["escuro", 0], ["claro", 2]] as const) {
    await tema(page, nome === "escuro" ? "dark" : "light");
    const valores = await page.evaluate(() => {
      const raiz = getComputedStyle(document.documentElement);
      return Array.from({ length: 12 }, (_, n) => [raiz.getPropertyValue(`--brilho-${n}-a`).trim().toLowerCase(), raiz.getPropertyValue(`--brilho-${n}-b`).trim().toLowerCase()]);
    });
    expect(valores, nome).toEqual(PARES.map((p) => [p[indice], p[indice + 1]]));
  }
});

test("B-2 o giro leva 12 s, em repetição linear, no sentido horário", async ({ page }) => {
  const e = await estilo(page, '[data-testid="fluxo-brilho"]');
  expect(e).toMatchObject({ anim: "fluxo-gira", dur: "12s", timing: "linear", count: "infinite" });
  // 3 s de 12 s: o quarto de volta é 90 graus, com ângulo positivo (horário na tela)
  const angulo = await page.evaluate(() => {
    const el = document.querySelector('[data-testid="fluxo-brilho"]') as HTMLElement;
    el.getAnimations()[0]!.pause();
    el.getAnimations()[0]!.currentTime = 3000;
    const m = getComputedStyle(el).transform.match(/matrix\(([^)]+)\)/);
    const [a, b] = m![1]!.split(",").map(Number);
    return (Math.atan2(b!, a!) * 180) / Math.PI;
  });
  expect(angulo).toBeCloseTo(90, 0);
});

test("B-3 a força é 1,25 vez a do cartão em andamento e cresce com cada tarefa a mais", async ({ page }) => {
  const forca = (ganho: number) =>
    page.evaluate((g) => {
      const el = document.querySelector('[data-testid="fluxo-brilho"]') as HTMLElement;
      el.style.setProperty("--ganho", String(g));
      const c = getComputedStyle(el);
      return { filtro: c.filter, opacidade: Number(c.opacity) };
    }, ganho);
  await tema(page, "light");
  const um = await forca(1);
  expect(um.filtro).toBe("blur(15px)"); // 12 px do cartão x 1,25
  expect(um.opacidade).toBeCloseTo(0.35, 3); // 0,28 x 1,25
  const oito = await forca(2.05); // 1 + 0,15 x 7: oito tarefas
  expect(parseFloat(oito.filtro.replace(/[^0-9.]/g, ""))).toBeCloseTo(30.75, 2);
  expect(oito.opacidade).toBeCloseTo(0.7175, 3);
  // sem --ganho, o CSS usa 1 (var(--ganho, 1)): nunca um brilho sem blur e com opacidade cheia
  const semGanho = await page.evaluate(() => {
    const el = document.querySelector('[data-testid="fluxo-brilho"]') as HTMLElement;
    el.style.removeProperty("--ganho");
    const c = getComputedStyle(el);
    return { filtro: c.filter, opacidade: Number(c.opacity) };
  });
  expect(semGanho.filtro).toBe("blur(15px)");
  expect(semGanho.opacidade).toBeCloseTo(0.35, 3);
  await tema(page, "dark");
  expect((await forca(1)).opacidade).toBeCloseTo(0.5, 3); // 0,40 x 1,25
});

test("B-4 a seta corre no sentido do movimento: ida para a frente, volta para trás, em 1,8 s", async ({ page }) => {
  const ida = await estilo(page, '[data-sentido="ida"]');
  expect(ida).toMatchObject({ anim: "fluxo-corre", dur: "1.8s", dir: "normal", count: "infinite" });
  const volta = await estilo(page, '[data-sentido="volta"]');
  expect(volta).toMatchObject({ anim: "fluxo-corre", dur: "1.8s", dir: "reverse" });
});

test("B-5 com o movimento reduzido no sistema, nada gira nem corre; com o movimento pausado, também não", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  expect((await estilo(page, '[data-testid="fluxo-brilho"]')).anim).toBe("none");
  expect((await estilo(page, '[data-sentido="ida"]')).anim).toBe("none");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  expect((await estilo(page, '[data-testid="fluxo-brilho"]')).anim).toBe("fluxo-gira");
  await page.evaluate(() => document.querySelector(".fluxo")!.setAttribute("data-pausado", "sim"));
  expect((await estilo(page, '[data-testid="fluxo-brilho"]')).anim).toBe("none");
  expect((await estilo(page, '[data-sentido="volta"]')).anim).toBe("none");
});

test("B-6 o brilho não preenche a caixa: o miolo (papel) tem o fundo da caixa sem brilho, e a caixa isola o brilho", async ({ page }) => {
  await tema(page, "light");
  // o anel é o fundo da caixa com tarefa (B-9 de fluxo-brilho): o que não pode preencher é o miolo, o papel
  const com = await estilo(page, '[data-testid="fluxo-etapa-implementa"] .fluxo-papel');
  const sem = await estilo(page, '[data-testid="fluxo-etapa-spec"]');
  expect(com.fundo).toBe(sem.fundo);
  expect((await estilo(page, '[data-testid="fluxo-etapa-implementa"]')).isolamento).toBe("isolate");
});
