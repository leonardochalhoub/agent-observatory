// F76 tokenomics-equipe: contas puras e varreduras da folha da equipe (sem servidor e sem navegador).
// TKE-1: números só por format.ts. TKE-2: os blocos 4, 5, 7 e 8 estão na aba e com texto no i18n. TKE-3: régua, nível da factory,
// prazo por equipe e sugestões batem com a conta à mão dos dados inventados (DADOS_TRES). TKE-4: o estimado é tracejado no CSS.
import { readFileSync, readdirSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, test } from "vitest";
import { calc, nivel, nivelDaFactory, prazo, sugestoes, type ContasJson, type Filtro, type TokenomicsConfig } from "../../src/lib/tokenomics";
import config from "../../config/tokenomics.json";
import { DADOS, DADOS_TRES, TIMES_TRES } from "../e2e/tokenomics-dados";

const RAIZ = join(__dirname, "..", "..");
const ler = (p: string) => readFileSync(join(RAIZ, p), "utf8");
/** Todos os arquivos de um diretório, recursivo, como caminhos relativos à raiz. */
const arquivosDe = (dir: string): string[] =>
  readdirSync(join(RAIZ, dir), { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile())
    .map((e) => relative(RAIZ, join(e.parentPath, e.name)));
const fontesDaAba = () => [...arquivosDe("src/app/tokenomics"), ...arquivosDe("src/components/tokenomics")].filter((f) => /\.tsx?$/.test(f));

describe("TKE-1 e TKE-2: o escopo e os números", () => {
  test("TKE-1: nenhum número sai de outro lugar que não src/components/format.ts (B-12, regra de números)", () => {
    const achados = fontesDaAba().filter((f) => /toLocaleString|Intl\.NumberFormat/.test(ler(f)));
    expect(achados).toEqual([]);
  });

  test("TKE-2: a aba tem os quatro blocos da equipe (b4, b5, b7, b8) e os seus títulos estão na tabela de textos (B-1, R-9)", () => {
    const codigo = [...fontesDaAba(), "src/app/tokenomics/page.tsx"].map((f) => ler(f)).join("\n");
    for (const id of ["b4", "b5", "b7", "b8"]) expect(codigo, id).toMatch(new RegExp(`["'\`]${id}["'\`]`));
    // a chave não se repete entre tabelas: um título que outra aba já tem fica na tabela dela
    const textos = Object.assign({}, ...arquivosDe("src/i18n").map((f) => JSON.parse(ler(f)))) as Record<string, unknown>;
    for (const titulo of ["Quanta autonomia", "E se fosse uma equipe?", "Onde você entra", "Como contamos"]) expect(Object.keys(textos), titulo).toContain(titulo);
  });
});

describe("TKE-3 e TKE-4: as contas da folha e o estilo do estimado", () => {
  // Os 6 que contam em Tudo (T1, T2, T3, T4, T5, T9). Níveis pelo campo `nivel`: 5, 4, 3, 5, 4, 5.
  const JANELA_TUDO: Filtro = { de: DADOS_TRES.janela.de, ate: DADOS_TRES.janela.ate, f: "", t: null, time: 1 };
  const cfg = { ...(config as unknown as TokenomicsConfig), times: TIMES_TRES } as TokenomicsConfig;
  const dados = DADOS_TRES as unknown as ContasJson;

  test("TKE-3a: a régua conta 3, 2, 1, 0 e 0 tarefas nos níveis 5 a 1, e a soma é o total do recorte (6) (B-2, R-12)", () => {
    const c = calc(dados, cfg, JANELA_TUDO);
    expect(c.base.length).toBe(6);
    const niveis = c.base.map((t) => nivel(t)!);
    expect(niveis).toEqual([5, 4, 3, 5, 4, 5]);
    const contagem = [5, 4, 3, 2, 1].map((l) => niveis.filter((v) => v === l).length);
    expect(contagem).toEqual([3, 2, 1, 0, 0]);
    expect(contagem.reduce((s, v) => s + v, 0)).toBe(c.base.length);
  });

  test("TKE-3b: a factory fica no nível 4, porque 5 de 6 tarefas (83%) ficam no 4 ou acima, e o 5 pega só 3 de 6 (50%) (B-2, R-12)", () => {
    expect(nivelDaFactory([5, 4, 3, 5, 4, 5])).toBe(4);
  });

  test("TKE-3c: prazo da equipe de 8 em Tudo: 102 h de pessoa provável, 84 a 120 h na faixa; dias úteis = h ÷ (constroem × horas úteis) (B-5, R-9)", () => {
    const equipe8 = TIMES_TRES[1]!;
    // baixo usa 6 h úteis, provável 5 h, alto 4 h (decisão D5). 84 ÷ (5 × 6) = 2,8; 102 ÷ (5 × 5) = 4,08; 120 ÷ (5 × 4) = 6,0
    const [baixo, provavel, alto] = prazo([84, 102, 120], equipe8);
    expect(baixo).toBeCloseTo(2.8, 6);
    expect(provavel).toBeCloseTo(4.08, 6);
    expect(alto).toBeCloseTo(6.0, 6);
    // equipe de 3: 2 constroem, 5 h úteis no provável: 102 ÷ (2 × 5) = 10,2
    expect(prazo([84, 102, 120], TIMES_TRES[0])[1]).toBeCloseTo(10.2, 6);
  });

  test("TKE-3d: cada sugestão de 'Onde você entra' tem ao menos uma tarefa de origem (B-3, R-13)", () => {
    const c = calc(dados, cfg, JANELA_TUDO);
    const lista = sugestoes(c, DADOS as unknown as ContasJson);
    expect(lista.length).toBeGreaterThanOrEqual(1);
    for (const s of lista) expect(s.l.length, s.t).toBeGreaterThanOrEqual(1);
  });

  test("TKE-4: o estimado tem borda tracejada e o medido, borda cheia, no CSS da aba (B-4, R-14)", () => {
    const css = ler("src/components/tokenomics.css");
    expect(css).toMatch(/\.est\b[^{]*\{[^}]*dashed/);
    expect(css).toMatch(/\.med\b[^{]*\{[^}]*solid/);
  });
});
