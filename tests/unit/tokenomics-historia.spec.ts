// F76 tokenomics-historia: varreduras do repositório para a aba Tokenomics (sem servidor e sem navegador).
// TKH-1 e TKH-2: fotos em WebP, pequenas e com crédito. TKH-3 e TKH-4: cores só no CSS da aba. TKH-5 e TKH-6: esta folha
// não põe os blocos da folha da equipe nem a faixa da amostra no painel.
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, test } from "vitest";

const RAIZ = join(__dirname, "..", "..");
const ler = (p: string) => readFileSync(join(RAIZ, p), "utf8");
/** Todos os arquivos de um diretório, recursivo, como caminhos relativos à raiz. */
const arquivosDe = (dir: string): string[] =>
  readdirSync(join(RAIZ, dir), { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile())
    .map((e) => relative(RAIZ, join(e.parentPath, e.name)));

const FOTOS = ["ceu", "via", "esteira"] as const;

describe("TKH-1 e TKH-2: fotos", () => {
  test("TKH-1: cada foto é um WebP de até 300 KB, do tamanho da amostra (B-11)", () => {
    for (const nome of FOTOS) {
      const caminho = join(RAIZ, "public", "tokenomics", `${nome}.webp`);
      expect(existsSync(caminho), nome).toBe(true);
      const bytes = readFileSync(caminho);
      // cabeçalho RIFF....WEBP: sem isso não é WebP, mesmo com a extensão certa
      expect(bytes.subarray(0, 4).toString("ascii"), nome).toBe("RIFF");
      expect(bytes.subarray(8, 12).toString("ascii"), nome).toBe("WEBP");
      expect(bytes.length, nome).toBeLessThanOrEqual(300 * 1024);
    }
  });
  test("TKH-2: cada foto tem autor, licença livre e link da página de origem no config público (R-15)", () => {
    // o bloco "fotos" vem do config/tokenomics.json da folha da base; esta folha só lê
    const config = JSON.parse(ler("config/tokenomics.json")) as { fotos?: Record<string, { autor?: string; licenca?: string; pagina?: string }> };
    for (const nome of FOTOS) {
      const f = config.fotos?.[nome];
      expect(f, nome).toBeDefined();
      expect(f!.autor?.trim(), nome).not.toBe("");
      expect(["CC0", "CC BY 4.0", "CC BY-SA 4.0", "Domínio público"], nome).toContain(f!.licenca);
      expect(f!.pagina, nome).toMatch(/^https:\/\/commons\.wikimedia\.org\//);
    }
  });
});

describe("TKH-3 e TKH-4: cores", () => {
  test("TKH-3: os tokens --tk-* da aba só são declarados no CSS dela, sob a raiz .tk (B-10: cores só na aba)", () => {
    // outra página também usa o prefixo --tk-, presa à raiz .ct: o que vale é nada da aba vazar para fora de .tk
    const daAba = arquivosDe("src").filter((f) => /tokenomics/i.test(f) && /\.(css|ts|tsx)$/.test(f) && ler(f).includes("--tk-"));
    expect(daAba).toEqual(["src/components/tokenomics.css"]);
    const soltas = ler("src/components/tokenomics.css").split("\n").filter((l) => /--tk-[a-z-]+\s*:/.test(l) && !/\.tk\b/.test(l));
    expect(soltas).toEqual([]);
  });
  test("TKH-4: nenhuma cor fixa nos .ts e .tsx da aba (tokens no CSS, claro e escuro)", () => {
    // procura cor escrita em propriedade de estilo ou atributo (fill, stroke, color…): "#b3" de âncora não conta
    const cor = /(color|fill|stroke|background|border)[^;\n"]*#[0-9a-fA-F]{3,8}\b|\b(rgb|hsl)a?\(/i;
    const fontes = [...arquivosDe("src/app/tokenomics"), ...arquivosDe("src/components/tokenomics")].filter((f) => /\.tsx?$/.test(f));
    const achados = fontes.filter((f) => cor.test(ler(f)));
    expect(achados).toEqual([]);
  });
});

describe("TKH-5 e TKH-6: o escopo desta folha", () => {
  test("TKH-5: a aba não traz os blocos da folha da equipe (ids b4, b5, b7, b8) nem os seus textos (B-1)", () => {
    const fontes = [...arquivosDe("src/app/tokenomics"), ...arquivosDe("src/components/tokenomics")].filter((f) => /\.tsx?$/.test(f));
    for (const f of fontes) {
      expect(ler(f), f).not.toMatch(/id=["'{]?["']?b[4578]\b/);
      expect(ler(f), f).not.toMatch(/Quanta autonomia|E se fosse uma equipe|Onde você entra|Como contamos/);
    }
  });
  test("TKH-6: o painel não mostra a faixa da amostra nem o aviso de sistema de amostra (B-1, R-17)", () => {
    const fontes = [...arquivosDe("src/app/tokenomics"), ...arquivosDe("src/components/tokenomics"), "src/i18n/tokenomics.json"];
    for (const f of fontes) expect(ler(f), f).not.toMatch(/ainda não está no painel|todos os números aqui são inventados/);
  });
});
