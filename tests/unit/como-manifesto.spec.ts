// F81 como-trabalhamos (parte 1), A-7: o Manifesto de `src/lib/manifesto.json` é a cópia pronta da spec, letra por letra.
// A referência é `tests/fixtures/como/manifesto.json` (a supervisora copia os três arquivos prontos; este teste não cria a fixture).
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";

const RAIZ = join(__dirname, "..", "..");
const CODIGO = join(RAIZ, "src", "lib", "manifesto.json");
const REFERENCIA = join(RAIZ, "tests", "fixtures", "como", "manifesto.json");
/** sha256 do arquivo pronto, o mesmo que a spec F81 lista: prova que a cópia é a aprovada, não uma versão anterior. */
const SHA_PRONTO = "ad6929dc01929a911a08613d7aed59ea08e08d524d95c8364bf07533418befbf";
/** Aviso de cópia em inglês, como a licença do Manifesto pede (F4). A quebra de linha do arquivo vira espaço. */
const AVISO_EN = "this declaration may be freely copied in any form, but only in its entirety through this notice.";

describe("A-7: o Manifesto é a cópia pronta, letra por letra", () => {
  test("src/lib/manifesto.json é o mesmo texto da referência, caractere por caractere", () => {
    expect(readFileSync(CODIGO, "utf8")).toBe(readFileSync(REFERENCIA, "utf8"));
  });

  test("a referência é a versão aprovada (sha256 da spec)", () => {
    const sha = createHash("sha256").update(readFileSync(REFERENCIA)).digest("hex");
    expect(sha).toBe(SHA_PRONTO);
  });

  test("o conteúdo, lido como dado, é igual campo a campo", () => {
    const codigo = JSON.parse(readFileSync(CODIGO, "utf8"));
    const referencia = JSON.parse(readFileSync(REFERENCIA, "utf8"));
    expect(codigo).toEqual(referencia);
  });
});

describe("A-7: a forma do Manifesto (4 valores, 12 princípios, 17 autores, aviso)", () => {
  const m = JSON.parse(readFileSync(CODIGO, "utf8"));

  test("cada idioma tem os 4 valores e os 12 princípios", () => {
    for (const l of ["pt", "es", "en"]) {
      expect(m[l].v, `${l}: valores`).toHaveLength(4); // 4 valores do Manifesto
      expect(m[l].p, `${l}: princípios`).toHaveLength(12); // 12 princípios do Manifesto
      for (const [a, b] of m[l].v) expect([typeof a, typeof b], `${l}: valor sem par`).toEqual(["string", "string"]);
    }
  });

  test("os 17 autores estão na lista", () => {
    expect(m.autores).toHaveLength(17); // 17 autores do Manifesto (F4)
  });

  test("o aviso de cópia em inglês está inteiro (sem contar as quebras de linha)", () => {
    const aviso = String(m.en.a).replace(/\s+/g, " ");
    expect(aviso).toContain(AVISO_EN);
  });
});
