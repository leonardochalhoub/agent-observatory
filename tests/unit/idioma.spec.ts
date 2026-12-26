// F28 idioma-base: a tabela de textos e a função `t`. A chave é o texto em português; o valor é [espanhol, inglês].
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";
import { afterEach, describe, expect, test } from "vitest";
import { define, IDIOMAS, lerIdioma, localAtual, t, traduz, type Chave } from "../../src/lib/idioma";

const RAIZ = join(__dirname, "..", "..");
const le = (p: string) => JSON.parse(readFileSync(p, "utf8")) as Record<string, string[]>;
const pasta = (p: string) => readdirSync(join(RAIZ, p)).filter((f) => f.endsWith(".json")).map((f) => [f, le(join(RAIZ, p, f))] as const);
const TABELAS = pasta("src/i18n");
const lugares = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort();

afterEach(() => define("pt"));

describe("ID-1: a tabela", () => {
  test("tem as traduções combinadas de cada tela pronta", () => {
    const tudo = Object.assign({}, ...TABELAS.map(([, x]) => x)) as Record<string, string[]>;
    for (const [arquivo, combinado] of pasta("tests/fixtures/idioma"))
      for (const [chave, par] of Object.entries(combinado)) expect(tudo[chave], `${arquivo}: ${chave}`).toEqual(par);
  });
  test("cada texto tem espanhol e inglês, com os mesmos lugares para os valores, e não se repete entre arquivos", () => {
    const vistas = new Map<string, string>();
    for (const [arquivo, tabela] of TABELAS)
      for (const [chave, par] of Object.entries(tabela)) {
        expect(par, `${arquivo}: ${chave}`).toHaveLength(2);
        for (const texto of par) {
          expect(texto.trim(), `${arquivo}: ${chave}`).not.toBe("");
          expect(lugares(texto), `${arquivo}: ${chave}`).toEqual(lugares(chave));
        }
        expect(vistas.get(chave), `"${chave}" em ${arquivo}`).toBeUndefined();
        vistas.set(chave, arquivo);
      }
  });
});

describe("ID-2: t", () => {
  test("em português devolve a própria chave; nos outros, a tradução", () => {
    expect(t("Tarefas")).toBe("Tarefas");
    define("es");
    expect(t("Tarefas")).toBe("Tareas");
    define("en");
    expect(t("Tarefas")).toBe("Tasks");
  });
  test("troca os valores, e um valor nunca é traduzido nem lido como outro lugar", () => {
    define("en");
    expect(t("Tarefa «{nome}»", { nome: "Tarefas" })).toBe("Task “Tarefas”");
    expect(t("{aba} {n}, só de {por}", { aba: t("Tarefas"), n: "1.199", por: "{n}" })).toBe("Tasks 1.199, only from {n}");
  });
  test("lugar sem valor continua escrito, para o erro aparecer", () => {
    expect(t("Tarefa {n}")).toBe("Tarefa {n}");
  });
  test("nome de propriedade de objeto não vira valor", () => {
    expect(t("Tarefa {n}", { constructor: "x" } as never)).toBe("Tarefa {n}");
  });
});

describe("ID-6: traduz, para o texto de interface que vem pronto do servidor", () => {
  test("acha o texto na tabela, com os valores nos lugares; em português ele volta igual", () => {
    expect(traduz("Tarefa 10")).toBe("Tarefa 10");
    define("en");
    expect(traduz("Execuções")).toBe("Runs");
    expect(traduz("Tarefa 10")).toBe("Task 10");
    expect(traduz("Tarefa «Execuções»")).toBe("Task “Execuções”");
    define("es");
    expect(traduz("ao vivo · dados de 14:03:22")).toBe("en vivo · datos de las 14:03:22");
  });
  test("vence a forma com mais texto fixo, e o que não está na tabela volta como veio", () => {
    define("en");
    // "Tarefa {n}" também casaria, com «…» dentro do valor
    expect(traduz("Tarefa «10»")).toBe("Task “10”");
    for (const s of ["Um motivo que ninguém traduziu", "", "constructor", "Tarefa"]) expect(traduz(s)).toBe(s === "Tarefa" ? "Task" : s);
  });
});

describe("ID-3: o idioma escolhido", () => {
  test("só espanhol e inglês valem; o resto é português", () => {
    expect([lerIdioma("es"), lerIdioma("en"), lerIdioma("pt")]).toEqual(["es", "en", "pt"]);
    for (const v of [undefined, "", "EN", "fr", "es-ES", "constructor", "__proto__"]) expect(lerIdioma(v), String(v)).toBe("pt");
  });
  test("cada idioma tem a marca do html, a sigla e o nome no próprio idioma", () => {
    expect(IDIOMAS).toEqual({
      pt: { lang: "pt-BR", sigla: "PT-BR", nome: "Português (Brasil)" },
      es: { lang: "es-ES", sigla: "ES-ES", nome: "Español (España)" },
      en: { lang: "en-US", sigla: "EN-US", nome: "English (United States)" },
    });
    define("es");
    expect(localAtual()).toBe("es-ES");
  });
});

// ---------- ID-4: nenhum texto de tela fora da tabela ----------

/** Arquivos já traduzidos, um por linha em `tests/fixtures/idioma/<tela>.arquivos`: cada etapa da F28 soma os seus. */
const COMBINADO = join(RAIZ, "tests", "fixtures", "idioma");
const PRONTOS = readdirSync(COMBINADO).filter((f) => f.endsWith(".arquivos")).flatMap((f) => readFileSync(join(COMBINADO, f), "utf8").split("\n").filter(Boolean));
/** Nomes próprios e sinais, iguais nos três idiomas. */
const IGUAIS = new Set(["Agent Observatory", "America/Sao_Paulo", "Claude", "Codex", "Orca", "Factory", "US$ {}", "Leonardo Chalhoub"]);
const ATRIBUTOS = /^(title|aria-label|placeholder|alt|label|aria-description|aria-roledescription|aria-valuetext)$/;

/** Os textos que a pessoa lê num arquivo: texto solto no JSX, atributos falados e literais com cara de frase (acento, ou maiúscula, ou espaço). */
function textosDe(arquivo: string): { linha: number; texto: string; solto: boolean }[] {
  const fonte = ts.createSourceFile(arquivo, readFileSync(join(RAIZ, arquivo), "utf8"), ts.ScriptTarget.Latest, true, arquivo.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const achados: { linha: number; texto: string; solto: boolean }[] = [];
  /** Sobe por `? :`, `&&`, `||`, `??`, parênteses e listas até quem recebe o valor. */
  const quemRecebe = (n: ts.Node): ts.Node => {
    let p = n.parent;
    while (ts.isConditionalExpression(p) || ts.isParenthesizedExpression(p) || ts.isAsExpression(p) || ts.isArrayLiteralExpression(p) || (ts.isBinaryExpression(p) && /^(&&|\|\||\?\?)$/.test(p.operatorToken.getText()))) p = p.parent;
    return ts.isJsxExpression(p) ? p.parent : p;
  };
  const naoEhTexto = (n: ts.Node): boolean => {
    const p = n.parent;
    if (ts.isImportDeclaration(p) || ts.isExportDeclaration(p) || ts.isLiteralTypeNode(p) || ts.isExternalModuleReference(p) || ts.isExpressionStatement(p)) return true;
    if (ts.isBinaryExpression(p) && /^[=!]==?$/.test(p.operatorToken.getText())) return true;
    if (ts.isCaseClause(p) || ts.isElementAccessExpression(p) || (ts.isPropertyAssignment(p) && p.name === n)) return true;
    const dono = quemRecebe(n);
    if (ts.isJsxAttribute(dono)) return !ATRIBUTOS.test(dono.name.getText());
    if (ts.isPropertyAssignment(dono)) return /^["']?(className|id|role|type|method|data-[\w-]+|style)["']?$/.test(dono.name.getText());
    // o texto passado a outra função que não mostra nada (seletor, evento, formato, endereço)
    if (ts.isCallExpression(p)) return !/(^|\.)(t|createElement)$/.test(p.expression.getText());
    return false;
  };
  const frase = (s: string) => /[A-Za-zÀ-ú]{2,}/.test(s) && (/[À-ú…«»]/.test(s) || /^[A-ZÀ-Ú]/.test(s) || /[A-Za-zÀ-ú] [A-Za-zÀ-ú]/.test(s));
  const anda = (n: ts.Node) => {
    let texto: string | null = null;
    let solto = false;
    if (ts.isJsxText(n)) [texto, solto] = [n.text.replace(/\s+/g, " ").trim(), true];
    else if (ts.isStringLiteralLike(n) && !naoEhTexto(n)) texto = n.text;
    else if (ts.isTemplateExpression(n) && !naoEhTexto(n)) [texto, solto] = [n.head.text + n.templateSpans.map((x) => `{}${x.literal.text}`).join(""), true];
    if (texto !== null && (solto ? /[A-Za-zÀ-ú]{2,}/.test(texto.replace(/\{\}/g, "")) && frase(texto.replace(/\{\}/g, " ").trim()) : frase(texto)))
      achados.push({ linha: fonte.getLineAndCharacterOfPosition(n.getStart()).line + 1, texto, solto });
    ts.forEachChild(n, anda);
  };
  anda(fonte);
  return achados;
}

test("ID-4: nas telas prontas, todo texto está na tabela e nenhum fica solto no JSX ou montado com crase", () => {
  expect(PRONTOS.length).toBeGreaterThanOrEqual(4);
  const chaves = new Set(TABELAS.flatMap(([, x]) => Object.keys(x)));
  const nomes = new Set(Object.values(IDIOMAS).map((i) => i.nome));
  const fora = PRONTOS.flatMap((a) =>
    textosDe(a)
      .filter(({ texto, solto }) => !IGUAIS.has(texto) && !nomes.has(texto) && (solto || !chaves.has(texto)))
      .map(({ linha, texto }) => `${a}:${linha} ${JSON.stringify(texto)}`),
  );
  expect(fora).toEqual([]);
}, 30_000); // lê todas as telas: com a máquina cheia passa dos 5 s padrão

test("ID-5: o tipo Chave recusa texto que não está na tabela", () => {
  // @ts-expect-error texto fora da tabela não compila
  const errada: Chave = "Um texto que ninguém traduziu";
  expect(errada).toBeTruthy();
});
