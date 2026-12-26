// R-2: nenhuma tela fica fora da conferência de idioma, e tradução que falta é acusada.
// O texto solto de cada arquivo listado é conferido pelo ID-4 (idioma.spec.ts).
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";
import { describe, expect, test } from "vitest";

const RAIZ = join(__dirname, "..", "..");
const COMBINADO = join(RAIZ, "tests", "fixtures", "idioma");
const TELAS = ["src/app", "src/components"].flatMap((p) =>
  (readdirSync(join(RAIZ, p), { recursive: true }) as string[]).filter((f) => f.endsWith(".tsx")).map((f) => `${p}/${f}`),
);
const LISTADOS = new Set(
  readdirSync(COMBINADO).filter((f) => f.endsWith(".arquivos")).flatMap((f) => readFileSync(join(COMBINADO, f), "utf8").split("\n").map((l) => l.trim())),
);

/** Todas as tabelas de src/i18n somadas: algumas telas trazem a sua sem passar por idioma.ts. */
const I18N = join(RAIZ, "src", "i18n");
const TABELA: Record<string, string[]> = Object.assign({}, ...readdirSync(I18N).filter((f) => f.endsWith(".json")).map((f) => JSON.parse(readFileSync(join(I18N, f), "utf8"))));

/** As chaves escritas por extenso em `t("...")` nas telas. */
const CHAVES = TELAS.flatMap((arquivo) => {
  const fonte = ts.createSourceFile(arquivo, readFileSync(join(RAIZ, arquivo), "utf8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const achadas: string[] = [];
  const anda = (n: ts.Node) => {
    if (ts.isCallExpression(n) && n.expression.getText() === "t" && n.arguments[0] && ts.isStringLiteralLike(n.arguments[0])) achadas.push(n.arguments[0].text);
    ts.forEachChild(n, anda);
  };
  anda(fonte);
  return achadas;
});
const semTraducao = (tabela: Record<string, string[]>) =>
  [...new Set(CHAVES)].filter((c) => !Object.hasOwn(tabela, c) || tabela[c]!.length !== 2 || tabela[c]!.some((x) => !x.trim()));

describe("R-2: cobertura do idioma", () => {
  test("todo .tsx de src/app e src/components está em alguma lista .arquivos", () => {
    expect(TELAS.length).toBeGreaterThan(50);
    expect(TELAS.filter((a) => !LISTADOS.has(a))).toEqual([]);
  });

  test("retirar uma tradução de uma cópia da tabela é detectado", () => {
    expect(semTraducao(TABELA)).toEqual([]);
    const chave = CHAVES[0]!;
    const { [chave]: _, ...sem } = TABELA;
    expect(semTraducao(sem)).toEqual([chave]);
    expect(semTraducao({ ...TABELA, [chave]: [TABELA[chave]![0]!, ""] })).toEqual([chave]);
  });
});
