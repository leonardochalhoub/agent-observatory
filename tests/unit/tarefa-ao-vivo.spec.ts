// Página da tarefa ao vivo (folha pagina-ao-vivo). Teste de forma do código: a tela não pode ter relógio próprio que ignore a pausa
// e o tempo escolhido (armadilha 1 e D14 do SPEC_F78), e a pílula é a AoVivo, a mesma das outras telas, na faixa do topo.
// O comportamento (tempos, pausa, falha, Spec, lugar na faixa) é provado no e2e: tests/e2e/pagina-ao-vivo.spec.ts.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";

const PAGINA = join(process.cwd(), "src/app/tarefas/[numero]/page.tsx");
const FAIXA = join(process.cwd(), "src/components/FactoryNoTopo.tsx");
const CSS_FAIXA = join(process.cwd(), "src/components/factory-no-topo.css");

describe("a página da tarefa ao vivo", () => {
  const fonte = readFileSync(PAGINA, "utf8");

  test("TA-1: o relógio da página é o de data.ts: nem useBatida nem setInterval locais", () => {
    expect(fonte, "useBatida definido na própria página").not.toMatch(/function useBatida\b/);
    expect(fonte, "relógio próprio com setInterval").not.toMatch(/setInterval\(/);
    expect(fonte, "useBatida importado de data.ts").toMatch(/import \{[^}]*\buseBatida\b[^}]*\} from "@\/components\/data"/);
  });

  test("TA-2: a página não desenha a pílula (ela vive na faixa do topo) e não usa o LiveStatus antigo", () => {
    expect(fonte, "a página não tem mais <AoVivo>").not.toMatch(/<AoVivo\b/);
    expect(fonte, "LiveStatus fora da página").not.toMatch(/LiveStatus/);
  });

  test("TA-3: a faixa do topo desenha a AoVivo só na página de uma tarefa, e o CSS a põe na faixa, sem grade de título", () => {
    const faixa = readFileSync(FAIXA, "utf8");
    const css = readFileSync(CSS_FAIXA, "utf8");
    expect(faixa, "AoVivo importada na faixa").toMatch(/import \{ AoVivo\b[^}]*\} from "\.\/AoVivo"/);
    expect(faixa, "AoVivo só quando é a página de uma tarefa").toMatch(/const naTarefa = secao === "tarefas" && sub !== undefined && !leitura;/);
    expect(faixa, "a pílula entra na faixa").toMatch(/\{naTarefa && <AoVivo \/>\}/);
    expect(css, "a pílula é filha direta da faixa, sem ocupar linha").toMatch(/\.faixa > \.ao-vivo \{[^}]*flex: none/);
  });
});
