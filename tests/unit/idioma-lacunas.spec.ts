// Lacunas de idioma que o ID-1, o ID-4 e o R-2 não veem: tradução igual ao português e texto escrito direto na tela.
// O que é aceito está em tests/fixtures/idioma-pendencias.json, e só pode diminuir (os tetos abaixo).
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";
import { describe, expect, test } from "vitest";

const RAIZ = join(__dirname, "..", "..");
const TETO = { es: 310, en: 15, pendencias: 4 };

type Tabela = Record<string, string[]>;
type Pendencia = { arquivo: string; texto: string; tela: string; motivo: string };
type Aceitos = { termos: string[]; iguais: { es: string[]; en: string[] }; pendencias: Pendencia[] };
type Solto = { arquivo: string; texto: string };

const ACEITOS = JSON.parse(readFileSync(join(RAIZ, "tests", "fixtures", "idioma-pendencias.json"), "utf8")) as Aceitos;
const I18N = join(RAIZ, "src", "i18n");
const TABELA: Tabela = Object.assign({}, ...readdirSync(I18N).filter((f) => f.endsWith(".json")).map((f) => JSON.parse(readFileSync(join(I18N, f), "utf8")) as Tabela));

/** Medidas que se escrevem igual nos três idiomas. */
const UNIDADES = new Set(["ms", "min", "px", "KB", "MB", "GB", "mil", "mi"]);
/** As palavras de 2 letras ou mais, sem lugares `{n}`, entidades HTML, bloco `@page` e unidades. */
const palavras = (texto: string): string[] =>
  // os lugares saem antes do `@page`: um `{}` dentro do bloco CSS o fecharia cedo
  (texto.replace(/\{\w*\}/g, " ").replace(/@page[^{]*\{[^}]*\}/g, " ").replace(/&#?\w+;/g, " ").match(/\p{L}{2,}/gu) ?? []).filter((p) => !UNIDADES.has(p));
const soTermos = (texto: string, termos: Set<string>) => palavras(texto).every((p) => termos.has(p));

/** B-1: chaves cuja tradução é o próprio português e não são só nomes e termos. */
function iguaisAoPortugues(tabela: Tabela, termos: Set<string>, idioma: "es" | "en"): string[] {
  const i = idioma === "es" ? 0 : 1;
  return Object.entries(tabela).filter(([chave, par]) => par[i] === chave && !soTermos(chave, termos)).map(([chave]) => chave);
}

const FALADOS = /^(title|aria-label|placeholder|alt|label)$/;

/** Os pedaços de texto que uma expressão entrega à tela. O que passa por uma chamada (`t`, `tk`, `traduz`…) não é solto. */
function entregues(n: ts.Expression): string[] {
  if (ts.isStringLiteralLike(n)) return [n.text];
  if (ts.isTemplateExpression(n)) return [n.head.text + n.templateSpans.map((s) => `{}${s.literal.text}`).join(""), ...n.templateSpans.flatMap((s) => entregues(s.expression))];
  if (ts.isParenthesizedExpression(n) || ts.isAsExpression(n) || ts.isNonNullExpression(n) || ts.isSatisfiesExpression(n)) return entregues(n.expression);
  if (ts.isConditionalExpression(n)) return [...entregues(n.whenTrue), ...entregues(n.whenFalse)];
  if (ts.isArrayLiteralExpression(n)) return n.elements.flatMap(entregues);
  if (ts.isBinaryExpression(n)) {
    const op = n.operatorToken.kind;
    if (op === ts.SyntaxKind.AmpersandAmpersandToken) return entregues(n.right);
    if (op === ts.SyntaxKind.BarBarToken || op === ts.SyntaxKind.QuestionQuestionToken || op === ts.SyntaxKind.PlusToken) return [...entregues(n.left), ...entregues(n.right)];
  }
  return [];
}

/** B-2: texto solto num `.tsx`: no JSX, em filho entre chaves ou em atributo que a pessoa lê ou ouve. */
function textosSoltos(arquivo: string, codigo: string, termos: Set<string>): Solto[] {
  const fonte = ts.createSourceFile(arquivo, codigo, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const achados: string[] = [];
  const anda = (n: ts.Node) => {
    if (ts.isJsxText(n)) achados.push(n.text);
    else if (ts.isJsxExpression(n) && n.expression && !ts.isJsxAttribute(n.parent)) achados.push(...entregues(n.expression));
    else if (ts.isJsxAttribute(n) && FALADOS.test(n.name.getText()) && n.initializer) {
      const valor = ts.isJsxExpression(n.initializer) ? n.initializer.expression : n.initializer;
      if (valor) achados.push(...entregues(valor));
    }
    ts.forEachChild(n, anda);
  };
  anda(fonte);
  return achados
    .map((s) => s.replace(/\s+/g, " ").trim())
    .filter((s) => !soTermos(s, termos))
    .map((texto) => ({ arquivo, texto }));
}

const TELAS = ["src/app", "src/components"].flatMap((p) =>
  (readdirSync(join(RAIZ, p), { recursive: true }) as string[]).filter((f) => f.endsWith(".tsx")).map((f) => `${p}/${f}`),
);
const TERMOS = new Set(ACEITOS.termos);

const chaveDe = (s: Solto) => `${s.arquivo} ${JSON.stringify(s.texto)}`;
/** O que foi achado e não está aceito, e o que está aceito e já não acontece. */
function compara(achados: string[], aceitos: string[]) {
  return { fora: achados.filter((a) => !aceitos.includes(a)), sobra: aceitos.filter((a) => !achados.includes(a)) };
}

describe("B-1: tradução igual ao português", () => {
  test.each(["es", "en"] as const)("em %s, só nomes, termos aceitos e chaves listadas, sem sobra", (idioma) => {
    const { fora, sobra } = compara(iguaisAoPortugues(TABELA, TERMOS, idioma), ACEITOS.iguais[idioma]);
    // numa linha só: o fim da saída não corta chave nenhuma
    expect(fora.map((c) => JSON.stringify(c)).join(", "), "igual ao português").toBe("");
    expect(sobra.join("\n"), "na fixture e já não acontece").toBe("");
  });
});

describe("B-2: texto escrito direto na tela", () => {
  test("todo texto solto está em termos ou em pendencias, sem sobra", () => {
    expect(TELAS.length).toBeGreaterThan(50);
    const achados = TELAS.flatMap((a) => textosSoltos(a, readFileSync(join(RAIZ, a), "utf8"), TERMOS)).map(chaveDe);
    const { fora, sobra } = compara(achados, ACEITOS.pendencias.map(chaveDe));
    expect(fora.join("\n"), "texto solto").toBe("");
    expect(sobra.join("\n"), "na fixture e já não acontece").toBe("");
  });
});

describe("B-3: a lista de aceitos é curta e explicada", () => {
  test("não passa do teto, não repete e cada pendência diz onde e por quê", () => {
    const { iguais, pendencias, termos } = ACEITOS;
    expect(iguais.es.length).toBeLessThanOrEqual(TETO.es);
    expect(iguais.en.length).toBeLessThanOrEqual(TETO.en);
    expect(pendencias.length).toBeLessThanOrEqual(TETO.pendencias);
    for (const lista of [termos, iguais.es, iguais.en, pendencias.map(chaveDe)]) expect(new Set(lista).size).toBe(lista.length);
    for (const p of pendencias) for (const campo of [p.arquivo, p.texto, p.tela, p.motivo]) expect(campo?.trim(), chaveDe(p)).toBeTruthy();
  });
});

describe("contraexemplos com entrada inventada", () => {
  const termos = new Set(["Claude"]);
  test("igual não listado é acusado; nome próprio, não", () => {
    const tabela: Tabela = { "Fechar janela": ["Fechar janela", "Close window"], "Claude {n}": ["Claude {n}", "Claude {n}"] };
    expect(compara(iguaisAoPortugues(tabela, termos, "es"), []).fora).toEqual(["Fechar janela"]);
    expect(iguaisAoPortugues(tabela, termos, "en")).toEqual([]);
  });
  test.each([
    ['<b title="fechar" />', "fechar"],
    ["<b aria-label={x ? `abrir ${n}` : t(\"Tarefas\")} />", "abrir {}"],
    ["<b placeholder={\"buscar\"} />", "buscar"],
    ["<b>sim</b>", "sim"],
    ['<b>{x && "vazio"}</b>', "vazio"],
  ])("%s é acusado", (jsx, texto) => {
    expect(textosSoltos("x.tsx", `const a = ${jsx};`, termos)).toEqual([{ arquivo: "x.tsx", texto }]);
  });
  test("tradução, entidade, @page, unidade e nome próprio não são texto solto", () => {
    const jsx = '<b title={t("Tarefas")} className="caixa">&gt; {`${n} ms`} {tk("a")} {traduz("b")} Claude <style>{"@page { size: landscape }"}</style></b>';
    expect(textosSoltos("x.tsx", `const a = ${jsx};`, termos)).toEqual([]);
  });
  test("entrada que já não acontece é apontada", () => {
    expect(compara(["a"], ["a", "b"]).sobra).toEqual(["b"]);
  });
});
