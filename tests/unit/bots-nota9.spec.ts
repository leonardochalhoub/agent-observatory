// T-20261226-bots-nota9 e T-20261222-bots-nota9-b (eval_1): a gaveta do bot lê os números de format.ts, usa tokens de cor
// (com contraste entre preenchido e trilho nos dois temas), os textos novos estão nos três idiomas, e o servidor devolve todas as sessões.
// Só lê o código, as tabelas e um banco temporário com dados inventados; a tela se prova em tests/e2e/bots-nota9.spec.ts.
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, test } from "vitest";
import { define } from "../../src/lib/idioma";
import { openDb } from "../../src/server/db";

const RAIZ = join(__dirname, "..", "..");
const ler = (p: string) => readFileSync(join(RAIZ, p), "utf8");
const DIR = mkdtempSync(join(tmpdir(), "bots-nota9-"));
afterAll(() => rmSync(DIR, { recursive: true, force: true }));

// módulos novos: se ainda não existem, cada teste cai com a razão (e o arquivo não quebra o typecheck)
const carrega = (caminho: string) => import(caminho).catch((e) => ({ falta: String(e?.message ?? e).split("\n")[0] }));
const pronto = (m: any) => {
  if (m.falta) throw new Error(`falta o módulo: ${m.falta}`);
  return m;
};

/** Textos novos da gaveta: a chave é o português; cada uma tem espanhol e inglês com os mesmos lugares ({n}, {m}...). */
const NOVOS = [
  "Duração das sessões",
  "mediana {m} · p90 {p} · p99 {q} · {n} casos",
  "mediana {m} · maior {x} · poucos dados (n={n})",
  "sem dado: nenhuma sessão com início e fim",
  "Últimas sessões",
  "deduzido",
  "Sem dado ({n})",
  "{n} chamada sem preço",
  "{n} chamadas sem preço",
  "{n} sessão sem hora de fim",
  "{n} sessões sem hora de fim",
  "{n} agente sem projeto declarado",
  "{n} agentes sem projeto declarado",
  "{n} chamada sem nome de modelo",
  "{n} chamadas sem nome de modelo",
  // T-20261222-bots-nota9-b
  "Ver mais ({n})",
  "do primeiro ao último registro",
  "{p} do custo",
  "menos de 1% do custo",
  "· barra relativa ao maior",
  "· barra é parte do custo do bot",
];

const tabelas = () =>
  Object.assign(
    {},
    ...readdirSync(join(RAIZ, "src", "i18n"))
      .filter((f) => f.endsWith(".json"))
      .map((f) => JSON.parse(ler(join("src", "i18n", f))) as Record<string, string[]>),
  ) as Record<string, string[]>;

const lugares = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort();

/** Cor `#rrggbb` do token `nome` dentro de um bloco de `css` (o primeiro que começa com `inicio`). */
const token = (css: string, inicio: string, nome: string): string => {
  const at = css.indexOf(inicio);
  if (at < 0) throw new Error(`falta o bloco ${inicio}`);
  const bloco = css.slice(at, css.indexOf("}", at));
  const achado = new RegExp(`${nome}:\\s*(#[0-9a-fA-F]{6})`).exec(bloco);
  if (!achado) throw new Error(`falta ${nome} em ${inicio}`);
  return achado[1]!;
};
/** Luminância relativa (WCAG) de `#rrggbb`. */
const luminancia = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const lin = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * lin(r!) + 0.7152 * lin(g!) + 0.0722 * lin(b!);
};
const contraste = (a: string, b: string) => {
  const [x, y] = [luminancia(a), luminancia(b)].sort((p, q) => q - p);
  return (x! + 0.05) / (y! + 0.05);
};

describe("bots-nota9", () => {
  test("BN-U1 a gaveta usa os números de format.ts e tokens de cor, sem formatação própria nem cor fixa", () => {
    for (const arquivo of ["src/components/BotGaveta.tsx", "src/components/bots.css"]) {
      expect(ler(arquivo), arquivo).not.toMatch(/toLocaleString|Intl\.|#[0-9a-fA-F]{3,8}\b|rgba?\(/);
    }
    const gaveta = ler("src/components/BotGaveta.tsx");
    // data com ano (dd/mm/aaaa hh:mm), duração e custo com as mesmas casas da lista vêm de format.ts
    expect(gaveta).toMatch(/dataComAno\(/);
    expect(gaveta).toMatch(/duration\(/);
    expect(gaveta).toMatch(/usdNaLista\(/);
    // o bloco "Sem dado" é um details recolhido
    expect(gaveta).toMatch(/<details/);
    expect(gaveta).toMatch(/data-bloco="semdado"/);
    // a barra de 6 px e a hachura do "deduzido" são de tokens do tema
    expect(ler("src/components/bots.css")).toMatch(/\.bots-barra \{[^}]*height: 6px/);
    expect(ler("src/components/bots.css")).toMatch(/repeating-linear-gradient\([^)]*var\(--color-/);
  });

  test("BN-U2 as medidas de duração vêm de src/lib/medidas.ts; o servidor não tem cópia da conta de quantil", () => {
    expect(ler("src/server/bots.ts")).toMatch(/from "\.\.\/lib\/medidas"/);
    expect(ler("src/server/bots.ts")).not.toMatch(/length - 1\) \*/);
  });

  test("BN-U7 a linha na base do cabeçalho fixo usa o token de borda do tema, sem cor fixa", () => {
    // T-20261222-bots-nota9-e: a regra do cabeçalho traz a linha de baixo com var(--color-border)
    const css = ler("src/components/bots.css");
    const regra = /\.bots-gaveta header \{[^}]*\}/.exec(css)?.[0] ?? "";
    expect(regra, "regra do cabeçalho").not.toBe("");
    expect(regra).toMatch(/border-bottom: 1px solid var\(--color-border\)/);
  });

  test("BN-U3 os textos novos estão nos três idiomas, com os mesmos lugares, e sem texto de tela solto no JSX", () => {
    const tudo = tabelas();
    for (const chave of NOVOS) {
      const par = tudo[chave];
      expect(par, chave).toHaveLength(2);
      for (const texto of par!) {
        expect(texto.trim(), chave).not.toBe("");
        expect(lugares(texto), chave).toEqual(lugares(chave));
      }
    }
    // o texto em português entra pela chave, sempre por `t(...)`: nada escrito direto no JSX
    expect(ler("src/components/BotGaveta.tsx")).not.toMatch(/>\s*(Sem dado|Últimas sessões|Duração das sessões|Ver mais)\s*</);
  });

  test("BN-U4 o custo de uma lista tem as mesmas casas; sem valor, 'sem dado'", async () => {
    define("pt");
    const F = pronto(await carrega("../../src/components/format"));
    // um valor de 0,00004 US$ pede cinco casas, e a lista inteira sai com cinco
    expect(F.casasDaLista([30_000_000_000, null])).toBe(2);
    expect(F.casasDaLista([30_000_000_000, 40_000])).toBe(5);
    expect(F.usdNaLista(null, 5)).toBe("sem dado");
    expect([30_000_000_000, 40_000_000, 40_000].map((nano: number) => F.usdNaLista(nano, 5))).toEqual(["≈ US$ 30,00000", "≈ US$ 0,04000", "≈ US$ 0,00004"]);
    // T-20261222-bots-nota9-d: o ruído binário de 0,0095 (que o toFixed(20) mostrava) não conta como casa
    // 9.458.230 nano = 0,00945823 US$ -> "0,0095" (4 casas); 1.234.567 nano = 0,001234567 US$ -> 4 casas; 7.000.000 nano = 0,007 US$ -> 3 casas
    expect(F.casasDaLista([9_458_230])).toBe(4);
    expect(F.casasDaLista([1_234_567])).toBe(4);
    expect(F.casasDaLista([7_000_000])).toBe(3);
    expect(F.casasDaLista([9_458_230, 30_000_000_000])).toBe(4);
    expect(F.usdNaLista(9_458_230, F.casasDaLista([9_458_230]))).toBe("≈ US$ 0,0095");
    expect(F.usdNaLista(1_234_567, F.casasDaLista([1_234_567]))).toBe("≈ US$ 0,0012");
    define("pt");
  });

  test("BN-U5 o trilho da barra tem contraste de 3:1 ou mais com o preenchido, nos dois temas", () => {
    const css = ler("src/app/globals.css");
    const claro = ":root {";
    const escuroSistema = ':root:not([data-theme="light"])';
    const escuroManual = ':root[data-theme="dark"]';
    // o token do trilho existe nos três blocos; o preenchido é --color-muted
    for (const inicio of [claro, escuroSistema, escuroManual]) {
      const trilho = token(css, inicio, "--color-trilho");
      const preenchido = token(css, inicio, "--color-muted");
      expect(contraste(preenchido, trilho), `${inicio}: ${preenchido} sobre ${trilho}`).toBeGreaterThanOrEqual(3);
    }
    // no claro, o trilho é mais claro que o do começo deste trabalho (#71717a)
    expect(luminancia(token(css, claro, "--color-trilho"))).toBeGreaterThan(luminancia("#71717a"));
    // a barra usa o trilho e o preenchido, nada de cor fixa
    const barra = ler("src/components/bots.css");
    expect(barra).toMatch(/\.bots-barra \{[^}]*var\(--color-trilho\)/);
    expect(barra).toMatch(/\.bots-barra > i \{[^}]*var\(--color-muted\)/);
  });

  test("BN-U6 o servidor devolve todas as sessões próprias do período, a mais nova primeiro (a tela é que mostra 10)", async () => {
    const M = pronto(await carrega("../../src/server/bots"));
    const path = join(DIR, "onze.db");
    const db = openDb(path);
    const run = db.raw.prepare(
      "INSERT INTO run (id, external_id, source, kind, role, name, title, project, parent_ext, billing, started_at, ended_at, inferred) VALUES (?, ?, 'claude-code', 'bot', ?, 'sessão inventada', 'sessão inventada', '', NULL, 'unknown', ?, ?, 0)",
    );
    // 11 sessões do mesmo bot, uma por dia de 1 a 11 de dezembro, cada uma de 10 minutos
    for (let i = 0; i < 11; i++) {
      const inicio = new Date(Date.UTC(2026, 11, 1 + i, 10)).toISOString();
      const fim = new Date(Date.UTC(2026, 11, 1 + i, 10, 10)).toISOString();
      run.run(i + 1, `onze-${i + 1}`, "Forno Lua", inicio, fim);
    }
    const conta = M.contaDosBots(db, { period: "intervalo", from: "2026-12-01", to: "2026-12-31", now: new Date("2026-12-25T12:00:00.000Z") }, { dona: new Map(), projetos: new Map(), tarefas: [] });
    db.close();
    const forno = conta.linhas.find((l: any) => l.nome === "Forno Lua");
    expect(forno.proprio.sessoes).toBe(11);
    expect(forno.recentes).toHaveLength(11);
    expect(forno.recentes[0].inicio).toBe("2026-12-11T10:00:00.000Z");
    expect(forno.recentes[10].inicio).toBe("2026-12-01T10:00:00.000Z");
    expect(forno.duracao).toMatchObject({ casos: 11, mediana: 600_000 });
  });
});
