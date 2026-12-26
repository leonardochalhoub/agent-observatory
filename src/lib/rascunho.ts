// O rascunho do supervisor: as regras que o comando (`npm run rascunho`) e a tela usam (spec 320 v1, parte 2, R-10 e R-13).
// Puro: sem servidor e sem tela. O link é `[nome](endereço)`; só http, https ou caminho do próprio painel.

/** Letras (por ponto de código) do que o supervisor escreveu; a redação pode encurtar o que se grava depois. */
export const LETRAS_DO_RASCUNHO = 600;

export type MotivoDoRascunho = "vazio" | "longo" | "sem-link" | "link-nao-permitido";
export type Valida = { ok: true } | { ok: false; motivo: MotivoDoRascunho };
export type Parte = { tipo: "texto"; texto: string } | { tipo: "link"; texto: string; href: string };

/** Nome com pelo menos um caractere visível e sem colchete; endereço sem espaço e sem `)`. */
const LINK = /\[([^[\]]*\S[^[\]]*)\]\(([^)\s]*)\)/g;

/** Só http, https ou caminho do próprio painel: uma barra, sem `//` nem contrabarra logo depois. */
export function enderecoPermitido(url: string): boolean {
  if (/^https?:\/\/[^/?#\s]/i.test(url)) return true;
  return /^\/(?![/\\])/.test(url);
}

/** Recusa o texto inteiro se: vazio, longo, um `](` que não forma link permitido, ou nenhum link permitido. */
export function validaRascunho(texto: string): Valida {
  const aparado = texto.trim();
  if (aparado === "") return { ok: false, motivo: "vazio" };
  if ([...aparado].length > LETRAS_DO_RASCUNHO) return { ok: false, motivo: "longo" };
  const abertos = aparado.split("](").length - 1;
  const permitidos = [...aparado.matchAll(LINK)].filter((m) => enderecoPermitido(m[2]!)).length;
  if (abertos > permitidos) return { ok: false, motivo: "link-nao-permitido" };
  if (permitidos === 0) return { ok: false, motivo: "sem-link" };
  return { ok: true };
}

/** Cada linha do texto em partes. Link permitido vira `link`; o que não passa fica como texto, escrito como está. */
export function linhasDoRascunho(texto: string): Parte[][] {
  return texto.split("\n").map((linha) => {
    const partes: Parte[] = [];
    let ultimo = 0;
    for (const m of linha.matchAll(LINK)) {
      const [inteiro, nome, href] = m;
      if (!enderecoPermitido(href!)) continue;
      const inicio = m.index!;
      if (inicio > ultimo) partes.push({ tipo: "texto", texto: linha.slice(ultimo, inicio) });
      partes.push({ tipo: "link", texto: nome!, href: href! });
      ultimo = inicio + inteiro!.length;
    }
    if (ultimo < linha.length) partes.push({ tipo: "texto", texto: linha.slice(ultimo) });
    return partes;
  });
}
