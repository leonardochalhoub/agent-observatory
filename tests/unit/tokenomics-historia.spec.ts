// F76 tokenomics-historia: varreduras do repositório para a aba Tokenomics (sem servidor e sem navegador).
// TKH-1 e TKH-2: fotos em WebP, pequenas e com crédito. TKH-3 e TKH-4: cores só no CSS da aba. TKH-6: esta folha
// não põe a faixa da amostra no painel (os blocos da equipe são da folha tokenomics-equipe, TKE-2).
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, test } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Foto } from "../../src/components/tokenomics/dia";
import type { ChaveTk } from "../../src/components/format";

const RAIZ = join(__dirname, "..", "..");
const ler = (p: string) => readFileSync(join(RAIZ, p), "utf8");
/** Todos os arquivos de um diretório, recursivo, como caminhos relativos à raiz. */
const arquivosDe = (dir: string): string[] =>
  readdirSync(join(RAIZ, dir), { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile())
    .map((e) => relative(RAIZ, join(e.parentPath, e.name)));


describe("TKH-1 e TKH-2: fotos", () => {
  // A regra é testada com bytes e crédito sintéticos. O pacote publicado pode não ter foto (`fotos: {}`): nesse caso, nada a conferir.
  const webp = (tamanho: number): Buffer => {
    const bytes = Buffer.alloc(tamanho);
    bytes.write("RIFF", 0, "ascii");
    bytes.writeUInt32LE(tamanho - 8, 4);
    bytes.write("WEBP", 8, "ascii");
    return bytes;
  };
  // cabeçalho RIFF....WEBP: sem isso não é WebP, mesmo com a extensão certa
  const reprovaFoto = (bytes: Buffer): string | null => {
    if (bytes.subarray(0, 4).toString("ascii") !== "RIFF") return "sem cabeçalho RIFF";
    if (bytes.subarray(8, 12).toString("ascii") !== "WEBP") return "não é WEBP";
    if (bytes.length > 300 * 1024) return "maior que 300 KB";
    return null;
  };
  type Credito = { autor?: string; licenca?: string; pagina?: string };
  type FotoCompleta = { autor: string; licenca: string; pagina: string };
  const reprovaCredito = (f: Credito | undefined): string | null => {
    if (!f) return "sem crédito";
    if (!f.autor?.trim()) return "sem autor";
    if (!["CC0", "CC BY 4.0", "CC BY-SA 4.0", "Domínio público"].includes(f.licenca ?? "")) return "licença não livre";
    if (!/^https:\/\/commons\.wikimedia\.org\//.test(f.pagina ?? "")) return "página fora do Commons";
    return null;
  };
  const sinteticas = JSON.parse(ler("tests/fixtures/tokenomics-fotos-sinteticas.json")) as Record<string, FotoCompleta>;
  const publicado = (JSON.parse(ler("config/tokenomics.json")) as { fotos?: Record<string, FotoCompleta> }).fotos ?? {};

  test("TKH-1: a regra aceita WebP sintético de até 300 KB e recusa cabeçalho errado ou tamanho acima", () => {
    expect(reprovaFoto(webp(20 * 1024))).toBeNull();
    expect(reprovaFoto(Buffer.from("JFIF0000000000", "ascii"))).toBe("sem cabeçalho RIFF");
    expect(reprovaFoto(webp(301 * 1024))).toBe("maior que 300 KB");
  });
  test("TKH-1: cada foto publicada que tiver arquivo passa na regra", () => {
    for (const nome of Object.keys(publicado)) {
      const caminho = join(RAIZ, "public", "tokenomics", `${nome}.webp`);
      if (existsSync(caminho)) expect(reprovaFoto(readFileSync(caminho)), nome).toBeNull();
    }
  });
  test("TKH-2: a regra de crédito aceita o sintético e recusa o que falta", () => {
    for (const nome of Object.keys(sinteticas)) expect(reprovaCredito(sinteticas[nome]), nome).toBeNull();
    expect(reprovaCredito({ licenca: "CC0", pagina: "https://commons.wikimedia.org/wiki/File:Sintetica.jpg" })).toBe("sem autor");
    expect(reprovaCredito({ autor: "Autor inventado", licenca: "Todos os direitos", pagina: "https://commons.wikimedia.org/wiki/File:Sintetica.jpg" })).toBe("licença não livre");
    expect(reprovaCredito({ autor: "Autor inventado", licenca: "CC0", pagina: "https://exemplo.invalido/foto" })).toBe("página fora do Commons");
  });
  test("TKH-2: cada foto publicada tem crédito válido e arquivo com o mesmo nome (sem URL quebrada)", () => {
    for (const nome of Object.keys(publicado)) {
      expect(reprovaCredito(publicado[nome]), nome).toBeNull();
      expect(existsSync(join(RAIZ, "public", "tokenomics", `${nome}.webp`)), nome).toBe(true);
    }
  });
  test("TKH-2: sem entrada de foto a figura não aparece; com foto sintética ela aponta para o arquivo dela", () => {
    const figura = (nome: "ceu" | "via", fotos: Record<string, FotoCompleta>) =>
      renderToStaticMarkup(createElement(Foto, { nome, fotos, alt: "Foto sintética" as ChaveTk, legenda: "Legenda sintética" as ChaveTk }));
    expect(figura("ceu", {})).toBe("");
    expect(figura("ceu", sinteticas)).toContain('src="/tokenomics/ceu.webp"');
    for (const nome of Object.keys(publicado)) expect(figura(nome as "ceu" | "via", publicado), nome).toContain(`src="/tokenomics/${nome}.webp"`);
  });
});

describe("TKH-3 e TKH-4: cores", () => {
  test("TKH-3: os tokens --tk-* da aba só são declarados no CSS dela, sob a raiz .tk (B-10: cores só na aba)", () => {
    // outra página também usa o prefixo --tk-, presa à raiz .ct: o que vale é nada da aba vazar para fora de .tk
    const daAba = arquivosDe("src").filter((f) => /tokenomics/i.test(f) && /\.(css|ts|tsx)$/.test(f) && /--tk-[a-z-]+\s*:/.test(ler(f)));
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

describe("TKH-6: o escopo desta folha", () => {
  test("TKH-6: o painel não mostra a faixa da amostra nem o aviso de sistema de amostra (B-1, R-17)", () => {
    const fontes = [...arquivosDe("src/app/tokenomics"), ...arquivosDe("src/components/tokenomics"), "src/i18n/tokenomics.json"];
    for (const f of fontes) expect(ler(f), f).not.toMatch(/ainda não está no painel|todos os números aqui são inventados/);
  });
});
