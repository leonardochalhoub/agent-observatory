// F71 cartao-das-tentativas (folha 2): o que o código da tela tem que ter, lido dos arquivos (varredura, como static.spec.ts).
// O comportamento e as cores vêm do navegador em tests/e2e/cartao-das-tentativas.spec.ts.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { layoutGraph } from "../../src/lib/graph-layout";

const RAIZ = join(__dirname, "..", "..");
const le = (p: string) => readFileSync(join(RAIZ, p), "utf8");

describe("cartão das tentativas: o código da tela", () => {
  it("a função antiga saiu de caixa.ts e a tela usa a regra nova (juntaTentativas)", () => {
    expect(le("src/lib/caixa.ts")).not.toMatch(/export function tentativas\b/);
    expect(le("src/components/Graph.tsx")).not.toMatch(/import \{[^}]*\btentativas\b[^}]*\} from "@\/lib\/caixa"/);
    expect(le("src/components/Graph.tsx")).toContain("juntaTentativas(");
    expect(le("src/components/Detail.tsx")).toContain("juntaTentativas(");
  });

  it("a lista é um popover de desenho próprio (useId), e o clique fora só fecha (regra em globals.css)", () => {
    const tela = le("src/components/Tentativas.tsx");
    expect(tela).toMatch(/popover="auto"/);
    expect(tela).toMatch(/useId\(/);
    const css = le("src/app/globals.css");
    expect(css).toContain("body:has(main [popover]:popover-open) * { pointer-events: none !important; }");
    expect(css).toContain("body:has(main [popover]:popover-open) [popover]:popover-open, body:has(main [popover]:popover-open) [popover]:popover-open * { pointer-events: auto !important; }");
  });

  it("o celular, o painel e a imagem: sem node-tentativa, a seta some na folha, e a Equipe conta trabalhos", () => {
    expect(le("src/components/Graph.tsx")).not.toContain("node-tentativa");
    expect(le("src/components/foto.css")).toMatch(/\.foto[^{]*\.tent-seta[^{]*\{[^}]*display:\s*none/);
    expect(le("src/components/Graph.tsx")).toMatch(/data-workers=\{equipe\.workers\}/);
    expect(le("src/components/Detail.tsx")).toContain("tentativa-de");
  });

  it("o vão entre fileiras é parâmetro: 60 de padrão, 40 quando a tela pede", () => {
    const nos = [{ id: 1, role: null }, { id: 2, role: null }];
    const arestas = [{ from: 1, to: 2, kind: "spawn" }];
    const alturas = new Map([[1, 199], [2, 232]]);
    // o worker começa depois do supervisor: 199 + 60 = 259 de padrão; 199 + 40 = 239 com o vão pedido
    const y = (vao?: number) => layoutGraph(1, nos, arestas, alturas, undefined, vao).nodes.find((n) => n.id === 2)!.y;
    expect([y(), y(40)]).toEqual([259, 239]);
  });

  it("a pilha tem um token só, #71717a, nos dois temas", () => {
    const css = le("src/components/tentativas.css");
    expect(css.match(/--tent-folha:[^;]*;/g)).toEqual(["--tent-folha: #71717a;"]);
  });
});
