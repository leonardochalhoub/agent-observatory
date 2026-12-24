// F37 folha imagem-arquitetura: as contas da imagem, sem navegador: escala, nome do arquivo, limpeza do texto e os dados gravados no PNG.
import { crc32 } from "node:zlib";
import { afterEach, describe, expect, test } from "vitest";
import { linhaAcima } from "../../src/components/foto";
import { blocoDeMetadados, escalaDaFoto, limpa, nomeDoArquivo } from "../../src/lib/foto";
import { define } from "../../src/lib/idioma";

afterEach(() => define("pt"));

describe("FO-1: a escala", () => {
  test("três pontos por px enquanto couber", () => {
    for (const [l, a] of [[1056, 700], [1600, 1420], [4000, 5000]] as const) expect(escalaDaFoto(l, a), `${l} × ${a}`).toBe(3);
  });
  test("acima do limite do navegador, cai só o necessário: nunca passa de 32.767 de lado nem de 268.435.456 pontos", () => {
    for (const [l, a] of [[4571, 6533], [5000, 6600], [12_000, 900], [900, 20_000], [9000, 14_000]] as const) {
      const e = escalaDaFoto(l, a);
      expect(e, `${l} × ${a}`).toBeLessThan(3);
      expect(Math.max(l, a) * e).toBeLessThanOrEqual(32_767.001);
      expect(l * a * e * e).toBeLessThanOrEqual(268_435_456 * 1.000001);
      // encosta num dos dois limites: não perde qualidade à toa
      expect(Math.max((Math.max(l, a) * e) / 32_767, (l * a * e * e) / 268_435_456), `${l} × ${a}`).toBeGreaterThan(0.999);
    }
  });
});

describe("FO-2: o nome do arquivo", () => {
  test("título sem acento nem sinal, com o dia e a hora", () => {
    expect(nomeDoArquivo("Fatura do cartão: conferência & ação!", "23/12/2026 09:05:59")).toBe("agent-observatory_fatura-do-cartao-conferencia-acao_2026-12-23_0905.png");
  });
  test("título comprido é cortado em 60 letras, sem traço sobrando na ponta", () => {
    const nome = nomeDoArquivo(`${"palavra ".repeat(20)}fim`, "01/02/2026 23:59:00");
    const meio = /^agent-observatory_(.+)_2026-02-01_2359\.png$/.exec(nome)![1]!;
    expect(meio.length).toBeLessThanOrEqual(60);
    expect(meio).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
    // 60 letras exatas, com a 60ª sendo um espaço
    expect(nomeDoArquivo(`${"a".repeat(59)} b`, "01/02/2026 23:59:00")).toBe(`agent-observatory_${"a".repeat(59)}_2026-02-01_2359.png`);
  });
  test("título sem letra nem número vira `arquitetura`, e nada do título escapa da pasta", () => {
    for (const titulo of ["", "   ", "🚀🚀", "日本語", "../../"]) expect(nomeDoArquivo(titulo, "23/12/2026 14:07:00"), JSON.stringify(titulo)).toBe("agent-observatory_arquitetura_2026-12-23_1407.png");
    expect(nomeDoArquivo("../etc/passwd\u0000.exe", "23/12/2026 14:07:00")).toBe("agent-observatory_etc-passwd-exe_2026-12-23_1407.png");
  });
});

describe("FO-3: o texto que vem de fora", () => {
  test("caractere de controle e meio emoji saem; quebra de linha, tabulação e emoji inteiro ficam", () => {
    expect(limpa("a\u0000b\u0007c\u001b[1md\u000be\u000cf\ufffeg\uffff")).toBe("abc[1mdefg");
    expect(limpa("metade \ud83d e outra \ude80, inteiro \ud83d\ude80")).toBe("metade  e outra , inteiro \ud83d\ude80");
    expect(limpa("linha\n\tcom <b> & \"aspas\"")).toBe("linha\n\tcom <b> & \"aspas\"");
  });
});

describe("FO-4: os dados dentro do PNG", () => {
  const le = (b: Uint8Array) => {
    const bloco = Buffer.from(b);
    const n = bloco.readUInt32BE(0);
    expect(bloco.length, "tamanho, tipo, conteúdo e soma").toBe(n + 12);
    expect(bloco.toString("latin1", 4, 8)).toBe("iTXt");
    expect(bloco.readUInt32BE(8 + n), "soma do bloco").toBe(crc32(bloco.subarray(4, 8 + n)));
    // palavra-chave do XMP, sem compressão, sem língua e sem tradução
    expect(bloco.toString("latin1", 8, 8 + 22)).toBe("XML:com.adobe.xmp\0\0\0\0\0");
    return bloco.toString("utf8", 30, 8 + n);
  };
  test("um bloco iTXt com XMP: título, comentário, programa e data", () => {
    const xmp = le(blocoDeMetadados({ titulo: "Título com ação 🚀", comentario: "Bot: bot-a | Custo: ≈ US$ 6,25", quando: "23/12/2026 14:07:31" }));
    expect(xmp).toContain('<dc:title><rdf:Alt><rdf:li xml:lang="x-default">Título com ação 🚀</rdf:li></rdf:Alt></dc:title>');
    for (const campo of ["dc:description", "exif:UserComment"]) expect(xmp).toContain(`<${campo}><rdf:Alt><rdf:li xml:lang="x-default">Bot: bot-a | Custo: ≈ US$ 6,25</rdf:li></rdf:Alt></${campo}>`);
    expect(xmp).toContain("<xmp:CreatorTool>Agent Observatory</xmp:CreatorTool>");
    expect(xmp, "o fuso vai escrito: o Windows lê a hora terminada em Z como se fosse a daqui").toContain("<xmp:CreateDate>2026-12-23T14:07:31-03:00</xmp:CreateDate>");
    for (const [prefixo, espaco] of [["dc", "http://purl.org/dc/elements/1.1/"], ["xmp", "http://ns.adobe.com/xap/1.0/"], ["exif", "http://ns.adobe.com/exif/1.0/"], ["rdf", "http://www.w3.org/1999/02/22-rdf-syntax-ns#"], ["x", "adobe:ns:meta/"]]) expect(xmp).toContain(`xmlns:${prefixo}="${espaco}"`);
  });
  test("sinais do título não quebram o XML", () => {
    const xmp = le(blocoDeMetadados({ titulo: 'a < b & c > d "e"\u0007\ud83d', comentario: "</rdf:li>", quando: "01/01/2027 00:00:00" }));
    expect(xmp).toContain(">a &lt; b &amp; c &gt; d \"e\"</rdf:li>");
    expect(xmp).toContain(">&lt;/rdf:li&gt;</rdf:li>");
    expect(xmp).toContain("<xmp:CreateDate>2027-01-01T00:00:00-03:00</xmp:CreateDate>");
  });
});

describe("FO-5: a linha acima do título", () => {
  const passos: any[] = [{ tipo: "factory", nome: "Factory Horta", href: "/factories/horta" }, { tipo: "tarefa", nome: "Canteiro", href: "/tarefas/10" }];
  test("site, factory e onde a pessoa está, na língua da tela", () => {
    expect(linhaAcima(passos, ["Tarefa"])).toBe("Agent Observatory · Factory Horta · Tarefa");
    define("en");
    expect(linhaAcima(passos, ["Tarefa {n}", { n: "Canteiro" }], ["Execução"])).toBe("Agent Observatory · Factory Horta · Task Canteiro · Run");
  });
  test("sem factory declarada (passo sem endereço) ou sem caminho, ela não aparece", () => {
    expect(linhaAcima([{ tipo: "factory", nome: "Sem factory", href: null } as any], ["Tarefa"])).toBe("Agent Observatory · Tarefa");
    expect(linhaAcima(undefined, ["Tarefa"])).toBe("Agent Observatory · Tarefa");
  });
});
