// Acabamento da faixa do quadro no Dashboard (só CSS). Dados inventados: a cena de dashboard-cena.ts, a leitura do Vigia por rota e relógio fixo.
// QF-1 (item A): a 390 px, a caixa de Vagas, CPU e RAM sem borda, com 8 px livres até as abas, e o rótulo sobre o valor.
// QF-2 (item B): o olho com 24 × 24 px nos dois temas, em 390 e 1272 px; o alvo de 44 px no celular e 32 px no computador; a linha não cresce por causa dele.
// QF-3 (item B): o olho com pelo menos 3:1 contra o fundo, nos dois temas, em 390 e 1272 px, nos três desenhos (desligado, olhando e sem sinal).
import type { Page } from "@playwright/test";
import { expect, test, type App } from "./app";
import { AGORA, cena, quadroFalso } from "./dashboard-cena";

type Estado = "olhando" | "desligado" | "sem-sinal";

const VAGAS = { limite: 7, ocupadas: 4, vazias: [] };
const MAQUINA = { cpuPct: 27, ramPct: 63, ramTotalGb: 32 };
const comFaixa = (periodo: string) => ({ ...quadroFalso(periodo), vagas: VAGAS, maquina: MAQUINA });

/** A leitura do Vigia como o servidor a devolve, para cada desenho do olho. */
const leitura = (estado: Estado) => ({
  ligado: estado !== "desligado",
  situacao: estado === "sem-sinal" ? "sem sinal" : estado,
  desde: AGORA,
  ultimaAcao: null,
  custoHoje: 0.031,
  custoHora: 0.047,
  ligando: false,
  batida: estado === "olhando" ? AGORA : null,
  custoTotal: 0.2,
  modelo: "claude-haiku-5-5",
  esforco: "low",
  analisesHoje: 0,
  pediramOrdem: 0,
  ordensHoje: 0,
  respondidas: 0,
  propostas: 0,
});

/** Abre o Dashboard a 390 px, em português; `estado.atual` diz o desenho do olho (muda com um reload). */
async function abre(page: Page, app: App, estado: { atual: Estado }) {
  await page.context().addCookies([{ name: "obs-idioma-escolhido", value: "pt", url: app.origin }]);
  await page.clock.setFixedTime(new Date(AGORA));
  await page.route("**/api/vigia", (route) => route.fulfill({ json: leitura(estado.atual) }));
  await cena(page, { quadro: comFaixa });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(app.url("/"));
  await expect(page.locator('[data-testid="quadro-cartao"]:visible').first()).toBeVisible();
  await expect(page.getByTestId("vigia")).toHaveAttribute("data-estado", estado.atual);
}

const vigia = (page: Page) => page.getByTestId("vigia");
const olho = (page: Page) => vigia(page).getByRole("switch");

test("QF-1 (item A): a 390 px, a caixa de Vagas, CPU e RAM não tem borda, deixa 8 px até as abas e põe o rótulo sobre o valor", async ({ page, start }) => {
  const app = await start();
  await abre(page, app, { atual: "desligado" });
  const caixa = await page.getByTestId("vigia-medidas").evaluate((el) => {
    const s = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    return {
      bordas: [s.borderTopWidth, s.borderRightWidth, s.borderBottomWidth, s.borderLeftWidth],
      topo: r.top,
      fim: r.bottom,
      rotuloSobre: [...el.children].every((grupo) => grupo.children[0]!.getBoundingClientRect().bottom <= grupo.children[1]!.getBoundingClientRect().top),
    };
  });
  const abas = (await page.locator('[data-testid="quadro"] .quadro-abas').boundingBox())!;
  console.log(`MEDIDA QF-1 390 px: caixa de ${caixa.topo.toFixed(2)} a ${caixa.fim.toFixed(2)}; abas em ${abas.y.toFixed(2)}; folga ${(abas.y - caixa.fim).toFixed(2)}; bordas ${caixa.bordas.join(" ")}; rótulo sobre o valor ${caixa.rotuloSobre}`);
  expect.soft(caixa.bordas, "sem borda").toEqual(["0px", "0px", "0px", "0px"]);
  expect.soft(abas.y - caixa.fim, "8 px livres entre a caixa e as abas").toBeCloseTo(8, 0);
  expect.soft(caixa.rotuloSobre, "rótulo sobre o valor").toBe(true);
});

test("QF-2 (item B): o olho mede 24 × 24 px nos dois temas, com alvo de 44 px no celular e 32 px no computador, e a linha não cresce por causa dele", async ({ page, start }) => {
  const app = await start();
  await abre(page, app, { atual: "olhando" });
  for (const [largura, altura, alvo] of [[390, 844, 44], [1272, 649, 32]] as const)
    for (const tema of ["light", "dark"] as const) {
      await page.setViewportSize({ width: largura, height: altura });
      await page.emulateMedia({ colorScheme: tema });
      const desenho = (await olho(page).locator("svg").boundingBox())!;
      const botao = (await olho(page).boundingBox())!;
      const linha = (await vigia(page).boundingBox())!;
      const cabeca = (await page.locator(".quadro-cab").boundingBox())!;
      console.log(`MEDIDA QF-2 ${largura} px ${tema}: olho ${desenho.width.toFixed(2)}×${desenho.height.toFixed(2)}; alvo ${botao.width.toFixed(2)}×${botao.height.toFixed(2)}; linha do olho ${linha.height.toFixed(2)}; cabeça ${cabeca.height.toFixed(2)}`);
      expect.soft(desenho.width, `${largura} ${tema}: largura do olho`).toBeCloseTo(24, 0);
      expect.soft(desenho.height, `${largura} ${tema}: altura do olho`).toBeCloseTo(24, 0);
      expect.soft(botao.width, `${largura} ${tema}: largura do alvo`).toBeCloseTo(alvo, 0);
      expect.soft(botao.height, `${largura} ${tema}: altura do alvo`).toBeCloseTo(alvo, 0);
      expect.soft(linha.height, `${largura} ${tema}: linha do olho`).toBeCloseTo(alvo, 0);
    }
  // 1272 px: a linha do título tem a mesma altura com o olho e sem ele
  await page.setViewportSize({ width: 1272, height: 649 });
  const [com, sem] = await page.locator(".quadro-cab").evaluate((cabeca) => {
    const agente = cabeca.querySelector<HTMLElement>('[data-testid="vigia-agente"]')!;
    const com = cabeca.getBoundingClientRect().height;
    agente.style.display = "none";
    const sem = cabeca.getBoundingClientRect().height;
    agente.style.display = "";
    return [com, sem];
  });
  console.log(`MEDIDA QF-2 1272 px: cabeça com o olho ${com.toFixed(2)}; sem o olho ${sem.toFixed(2)}`);
  expect(com, "a linha do título não fica mais alta com o olho").toBeLessThanOrEqual(sem + 0.5);
  expect(com, "a linha do título segue com 32 px").toBeCloseTo(32, 0);
});

test("QF-3 (item B): o olho tem pelo menos 3:1 contra o fundo, nos dois temas, em 390 e 1272 px, nos três desenhos", async ({ page, start }) => {
  const app = await start();
  const estado = { atual: "desligado" as Estado };
  await abre(page, app, estado);
  for (const desenho of ["desligado", "olhando", "sem-sinal"] as const) {
    estado.atual = desenho;
    await page.reload();
    await expect(vigia(page)).toHaveAttribute("data-estado", desenho);
    for (const [largura, altura] of [[390, 844], [1272, 649]] as const)
      for (const tema of ["light", "dark"] as const) {
        await page.setViewportSize({ width: largura, height: altura });
        await page.emulateMedia({ colorScheme: tema });
        // o contraste do desenho: a cor do traço com a opacidade de todos os pais, contra o fundo do primeiro pai pintado (WCAG)
        const contraste = await olho(page).locator("svg").evaluate((svg) => {
          const numeros = (cor: string) => cor.match(/[\d.]+/g)!.map(Number);
          let alfa = 1;
          for (let n: Element | null = svg; n; n = n.parentElement) alfa *= Number(getComputedStyle(n).opacity);
          const [r, g, b, a = 1] = numeros(getComputedStyle(svg).color);
          let fundo = [255, 255, 255];
          for (let n: Element | null = svg.parentElement; n; n = n.parentElement) {
            const cor = numeros(getComputedStyle(n).backgroundColor);
            if ((cor[3] ?? 1) > 0) {
              fundo = cor.slice(0, 3);
              break;
            }
          }
          const linear = (v: number) => {
            const c = v / 255;
            return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
          };
          const luz = (c: number[]) => 0.2126 * linear(c[0]!) + 0.7152 * linear(c[1]!) + 0.0722 * linear(c[2]!);
          const traco = [r!, g!, b!].map((v, i) => v * a * alfa + fundo[i]! * (1 - a * alfa));
          const [x, y] = [luz(traco), luz(fundo)];
          return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
        });
        console.log(`MEDIDA QF-3 ${largura} px ${tema} ${desenho}: contraste ${contraste.toFixed(2)}:1`);
        expect.soft(contraste, `${largura} px ${tema} ${desenho}: contraste`).toBeGreaterThanOrEqual(3);
      }
  }
});
