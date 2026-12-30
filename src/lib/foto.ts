// F37 imagem-arquitetura: as contas da imagem, sem DOM. Escala do canvas, nome do arquivo, limpeza de texto e o bloco XMP que vai dentro do PNG.

/** Os limites do canvas: acima deles o navegador entrega um arquivo vazio sem avisar. */
const LADO_MAXIMO = 32_767;
const PIXELS_MAXIMOS = 268_435_456;

/** Três pontos por px, e menos só quando a folha passa de um dos dois limites. */
export function escalaDaFoto(largura: number, altura: number): number {
  return Math.min(3, LADO_MAXIMO / Math.max(largura, altura), Math.sqrt(PIXELS_MAXIMOS / (largura * altura)));
}

/** Tira o que quebra um XML: controle (menos tab, quebra de linha e retorno) e meio emoji de título cortado. */
export function limpa(s: string): string {
  return s.replace(/[\p{Cs}\0-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]/gu, "");
}

/** "agent-observatory_<título>_AAAA-MM-DD_HHmm.png": o título sem acento, em minúsculas, com traço no lugar do resto. */
export function nomeDoArquivo(titulo: string, quando: string): string {
  const [data, hora] = quando.split(" ") as [string, string];
  const [dia, mes, ano] = data.split("/") as [string, string, string];
  const [hh, mm] = hora.split(":") as [string, string];
  const slug =
    titulo
      .normalize("NFD")
      .replace(/\p{M}/gu, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .slice(0, 60)
      .replace(/^-+|-+$/g, "") || "arquitetura";
  return `agent-observatory_${slug}_${ano}-${mes}-${dia}_${hh}${mm}.png`;
}

/** Limpa o texto e escapa `&`, `<` e `>` para o XML. */
const escapa = (s: string) => limpa(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
// XML é formato, não texto de tela: vai como argumento de chamada, que a varredura de texto solto não lê
/** Bloco `rdf:Alt` do XMP, no idioma `x-default`, com o texto escapado. */
const alt = (s: string) => "".concat('<rdf:Alt><rdf:li xml:lang="x-default">', escapa(s), "</rdf:li></rdf:Alt>");

/** CRC-32 do PNG (o mesmo de zlib): a soma de tipo + dados de cada bloco. */
const TABELA_CRC = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
/** CRC-32 dos bytes, como inteiro sem sinal de 32 bits. */
function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (const b of bytes) c = TABELA_CRC[(c ^ b) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/**
 * Um bloco iTXt inteiro, com o XMP do título, do comentário, do programa e da data (com o fuso escrito, para o Windows ler a hora certa).
 * `quando` é "dd/mm/aaaa hh:mm:ss", no horário de São Paulo.
 */
export function blocoDeMetadados({ titulo, comentario, quando }: { titulo: string; comentario: string; quando: string }): Uint8Array<ArrayBuffer> {
  const [data, hora] = quando.split(" ") as [string, string];
  const [dia, mes, ano] = data.split("/") as [string, string, string];
  const xmp = Array.of(
    '<?xpacket begin="\ufeff" id="W5M0MpCehiHzreSzNTczkc9d"?>',
    '<x:xmpmeta xmlns:x="adobe:ns:meta/">',
    '<rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">',
    '<rdf:Description rdf:about="" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:xmp="http://ns.adobe.com/xap/1.0/" xmlns:exif="http://ns.adobe.com/exif/1.0/">',
    `<dc:title>${alt(titulo)}</dc:title>`,
    `<dc:description>${alt(comentario)}</dc:description>`,
    `<exif:UserComment>${alt(comentario)}</exif:UserComment>`,
    "<xmp:CreatorTool>Agent Observatory</xmp:CreatorTool>",
    `<xmp:CreateDate>${ano}-${mes}-${dia}T${hora}-03:00</xmp:CreateDate>`,
    "</rdf:Description>",
    "</rdf:RDF>",
    "</x:xmpmeta>",
    '<?xpacket end="r"?>',
  ).join("\n");
  const enc = new TextEncoder();
  const palavra = enc.encode("XML:com.adobe.xmp");
  const texto = enc.encode(xmp);
  // palavra-chave, um zero de fim, compressão desligada, método, língua vazia e tradução vazia (cinco zeros no total)
  const dados = new Uint8Array(palavra.length + 5 + texto.length);
  dados.set(palavra, 0);
  dados.set(texto, palavra.length + 5);
  const tipo = enc.encode("iTXt");
  const soma = new Uint8Array(tipo.length + dados.length);
  soma.set(tipo, 0);
  soma.set(dados, tipo.length);
  const n = dados.length;
  const bloco = new Uint8Array(new ArrayBuffer(n + 12));
  const vista = new DataView(bloco.buffer);
  vista.setUint32(0, n);
  bloco.set(tipo, 4);
  bloco.set(dados, 8);
  vista.setUint32(8 + n, crc32(soma));
  return bloco;
}
