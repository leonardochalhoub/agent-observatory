// Ao vivo em todas as telas (folha ao-vivo-em-todas): o que sai (Stale, LiveStatus, o botão de pausar do movimento) e o que entra (a pílula nas telas, a pausa única).
// Varredura do código-fonte, sem navegador. Dados inventados (Loja Aurora).
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, test } from "vitest";

const RAIZ = process.cwd();
const le = (arquivo: string) => readFileSync(join(RAIZ, arquivo), "utf8");

// todo .ts e .tsx de uma pasta, em qualquer subpasta
function fontes(pasta: string): string[] {
  return readdirSync(join(RAIZ, pasta)).flatMap((nome) => {
    const caminho = join(RAIZ, pasta, nome);
    if (statSync(caminho).isDirectory()) return fontes(join(pasta, nome));
    return /\.tsx?$/.test(nome) ? [relative(RAIZ, caminho)] : [];
  });
}
const codigo = () => [...fontes("src/components"), ...fontes("src/app")];

describe("ao vivo em todas as telas", () => {
  // AU-1 [R-4, R-2]: Stale e LiveStatus saem de data.ts (junto com o que só eles usavam), e o layout não monta Stale
  test("AU-1: data.ts não exporta Stale, LiveStatus, rotuloAoVivo, dadosVelhos nem CALMA_MS, e o layout não monta Stale", () => {
    const data = le("src/components/data.ts");
    for (const nome of ["Stale", "LiveStatus", "rotuloAoVivo", "dadosVelhos", "CALMA_MS"]) {
      expect(data, nome).not.toMatch(new RegExp(`export (function|const) ${nome}\\b`));
    }
    expect(le("src/app/layout.tsx")).not.toMatch(/\bStale\b/);
  });

  // AU-2 [R-9, D5]: nenhuma tela usa LiveStatus, o botão de pausar do movimento nem o seu seletor
  test("AU-2: nenhum componente ou página usa LiveStatus, 'Pausar movimento', 'Retomar movimento' ou quadro-pausa", () => {
    for (const arquivo of codigo()) {
      const texto = le(arquivo);
      expect(texto, `${arquivo} usa LiveStatus`).not.toMatch(/\bLiveStatus\b/);
      expect(texto, `${arquivo} tem o botão de pausar do movimento`).not.toMatch(/"Pausar movimento"|"Retomar movimento"/);
      expect(texto, `${arquivo} tem quadro-pausa`).not.toMatch(/quadro-pausa/);
    }
  });

  // AU-3 [D14, B-5]: giro.ts é a pausa de data.ts; não guarda escolha no navegador nem lê o "reduzir movimento"
  test("AU-3: giro.ts usa a pausa de ./data e não guarda escolha no navegador nem lê o reduzir movimento", () => {
    const giro = le("src/components/giro.ts");
    expect(giro).toMatch(/from "\.\/data"/);
    expect(giro).not.toMatch(/localStorage|matchMedia|prefers-reduced-motion/);
  });

  // AU-4 [B-2]: Traces, a página de um trace, FinOps, Desempenho e o quadro montam a pílula AoVivo
  test("AU-4: Traces, a página de um trace, FinOps, Desempenho e o quadro montam <AoVivo />", () => {
    for (const arquivo of ["src/components/Traces.tsx", "src/components/TraceNaOrdem.tsx", "src/components/Finops.tsx", "src/components/Desempenho.tsx", "src/components/Quadro.tsx"]) {
      expect(le(arquivo), arquivo).toMatch(/import \{ AoVivo \} from "\.\/AoVivo"/);
      expect(le(arquivo), arquivo).toMatch(/<AoVivo\b/);
    }
  });

  // AU-5 [R-16]: a lista de Traces usa o aviso de carregando das outras listas
  test("AU-5: a lista de Traces usa o mesmo aviso de carregando das outras listas", () => {
    expect(le("src/components/Traces.tsx")).toMatch(/<Estado tipo="carregando"/);
  });

  // AU-6 [B-9]: a pílula não diz "reconectando" em nenhum estado
  test("AU-6: a pílula não diz 'reconectando' em nenhum estado", () => {
    expect(le("src/components/AoVivo.tsx")).not.toMatch(/reconectando/);
  });

  // AU-7 [R-17, D11]: "Centralizar tudo" não tem barra-resto (fica na barra do celular); "Pausar movimento" não está no grafo
  test("AU-7: o botão Centralizar tudo do grafo não é barra-resto, e o grafo não tem o botão de pausar", () => {
    const grafo = le("src/components/Graph.tsx");
    const centraliza = grafo.split("\n").find((linha) => linha.includes("fitView()"));
    expect(centraliza, "linha do Centralizar tudo").toBeDefined();
    expect(centraliza).not.toMatch(/barra-resto/);
    expect(grafo).not.toMatch(/alternaPausa|Pausar movimento/);
  });
});
