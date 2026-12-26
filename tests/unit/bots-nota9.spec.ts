// T-20261226-bots-nota9 (eval_1): a gaveta do bot lê os números de format.ts, usa tokens de cor, e os textos novos estão nos três idiomas.
// Só lê o código e as tabelas; a tela se prova em tests/e2e/bots-nota9.spec.ts. Nenhum dado real.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";

const RAIZ = join(__dirname, "..", "..");
const ler = (p: string) => readFileSync(join(RAIZ, p), "utf8");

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
];

const tabelas = () =>
  Object.assign(
    {},
    ...readdirSync(join(RAIZ, "src", "i18n"))
      .filter((f) => f.endsWith(".json"))
      .map((f) => JSON.parse(ler(join("src", "i18n", f))) as Record<string, string[]>),
  ) as Record<string, string[]>;

const lugares = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort();

describe("bots-nota9", () => {
  test("BN-U1 a gaveta usa os números de format.ts e tokens de cor, sem formatação própria nem cor fixa", () => {
    for (const arquivo of ["src/components/BotGaveta.tsx", "src/components/bots.css"]) {
      expect(ler(arquivo), arquivo).not.toMatch(/toLocaleString|Intl\.|#[0-9a-fA-F]{3,8}\b|rgba?\(/);
    }
    const gaveta = ler("src/components/BotGaveta.tsx");
    // data com ano (dd/mm/aaaa hh:mm) e duração vêm de format.ts
    expect(gaveta).toMatch(/dataComAno\(/);
    expect(gaveta).toMatch(/duration\(/);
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
    // o texto em português entra pela chave, sempre por `t(...)`: nenhum "Sem dado" escrito direto no JSX
    expect(ler("src/components/BotGaveta.tsx")).not.toMatch(/>\s*(Sem dado|Últimas sessões|Duração das sessões)\s*</);
  });
});
