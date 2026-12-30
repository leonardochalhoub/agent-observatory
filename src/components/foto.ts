// F37 imagem-arquitetura: monta a folha no DOM, tira a imagem e grava o arquivo. Tudo no navegador, sem rede nem servidor.
// Texto de fora entra só por `textContent`; o HTML da folha vai ao SVG serializado, e o SVG vira PNG num canvas.
import { blocoDeMetadados, escalaDaFoto, limpa, nomeDoArquivo } from "@/lib/foto";
import { t, traduz, type Chave } from "@/lib/idioma";
import type { Pausa, TempoDoGrupo } from "@/server/contas-tarefas";
import type { Passo } from "@/server/recorte";
import { contagem, dateTime, duration } from "./format";

export type Situacao = { icone: string; texto: string; cor: string };
/** Um texto da tabela com os seus valores: o mesmo que `t` recebe. */
export type Rotulo = Parameters<typeof t>;
/** Um dado do topo; sem valor, não aparece. */
export type Dado = [nome: Chave, valor: string | null];
export type Painel = { run: string; notas: string[] };
export type Foto = { acima: string; titulo: string; situacao: Situacao; dados: Dado[]; paineis: Painel[]; pronta: boolean; de?: string };

/** "Agent Observatory", o nome da factory (se o passo tem endereço), e cada rótulo do fim, separados por " · ". */
export function linhaAcima(passos: Passo[] | undefined, ...fim: Rotulo[]): string {
  const fabrica = passos?.find((p) => p.tipo === "factory" && p.href)?.nome;
  return ["Agent Observatory", ...(fabrica ? [fabrica] : []), ...fim.map(([chave, valores]) => t(chave, valores))].join(" · ");
}

/** O reinício mais recente da lista, em qualquer ordem; sem reinício, `null`. */
export function reinicioMaisRecente(reinicios: string[] | null | undefined): string | null {
  if (!reinicios?.length) return null;
  return reinicios.reduce((maior, r) => (Date.parse(r) > Date.parse(maior) ? r : maior));
}

/** As pausas numa linha: "2 pausas: pergunta aberta do dono (20 min 00 s); sem registro (1 h 15 min)". */
export function pausasDeTexto(pausas: Pausa[]): string {
  if (!pausas.length) return contagem(0, "{n} pausa", "{n} pausas");
  const lista = pausas.map((p) => `${traduz(p.motivo)} (${duration(p.duracaoMs)})`).join("; ");
  return `${contagem(pausas.length, "{n} pausa", "{n} pausas")}: ${lista}`;
}

/** As linhas do tempo de um grupo, com os mesmos números da tela. Sem cobertura, "sem dado": nunca zero. */
export function dadosDoTempo(tempo: TempoDoGrupo | null | undefined): Dado[] {
  if (!tempo) return [];
  const sem = t("sem dado");
  return [
    ["Trabalho", tempo.trabalhoMs === null ? sem : duration(tempo.trabalhoMs)],
    ["Espera", tempo.esperaMs === null ? sem : duration(tempo.esperaMs)],
    ["Agente-horas", tempo.agenteHorasMs === null ? sem : duration(tempo.agenteHorasMs)],
    ["Pausas", tempo.pausas === null ? sem : pausasDeTexto(tempo.pausas)],
    ["Último reinício", tempo.reinicios === null ? sem : tempo.reinicios.length === 0 ? t("nenhum") : dateTime(reinicioMaisRecente(tempo.reinicios))],
  ];
}

/**
 * Início, fim e decorrido do grupo, para o cabeçalho e a foto. Com o resumo do servidor, só ele vale (não mistura com os nós);
 * sem resumo, o intervalo dos nós. Uma conta só: a tela e a exportação mostram os mesmos números.
 */
export function janelaDoGrupo(tempo: TempoDoGrupo | null | undefined, nos: { startedAt: string | null; endedAt: string | null }[]): { inicio: string | null; fim: string | null; ms: number | null } {
  if (tempo) return { inicio: tempo.inicio, fim: tempo.fim, ms: tempo.decorridoMs };
  /** Instantes preenchidos, do mais antigo ao mais novo. */
  const instantes = (v: (string | null)[]) => v.filter((x): x is string => !!x).sort((a, b) => Date.parse(a) - Date.parse(b));
  const inicio = instantes(nos.map((n) => n.startedAt))[0] ?? null;
  const fim = instantes(nos.map((n) => n.endedAt)).at(-1) ?? null;
  return { inicio, fim, ms: inicio && fim ? Date.parse(fim) - Date.parse(inicio) : null };
}

/** Início, fim e duração do grupo no topo da foto. Sem resumo, a duração se chama "Duração", como antes. */
export function dadosDaJanela({ inicio, fim, ms }: { inicio: string | null; fim: string | null; ms: number | null }, resumo: boolean, inicioReal = resumo): Dado[] {
  return [
    [inicioReal ? "Início real" : "Início", inicio === null ? null : dateTime(inicio)],
    ["Fim", fim === null ? null : dateTime(fim)],
    [resumo ? "Decorrido" : "Duração", ms === null ? null : duration(ms)],
  ];
}

/** Situações em que a imagem não muda mais: as outras levam o aviso de que é a daquele momento. */
const FINAIS = new Set(["concluido", "falhou", "sem-resultado"]);
const SVG_NS = "http://www.w3.org/2000/svg";
const TEMPO_MAXIMO_MS = 60_000;
const PASSO_MS = 100;

const PARTES = new Intl.DateTimeFormat("en-GB", {
  timeZone: "America/Sao_Paulo",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});
/** "dd/mm/aaaa hh:mm:ss" no horário de São Paulo. */
function quandoDe(agora: Date): string {
  const p = Object.fromEntries(PARTES.formatToParts(agora).map((x) => [x.type, x.value]));
  return `${p.day}/${p.month}/${p.year} ${p.hour}:${p.minute}:${p.second}`;
}

/** Elemento do grafo de uma execução na página, ou null. */
const grafoDe = (run: string) => document.querySelector<HTMLElement>(`.graph[data-run="${CSS.escape(run)}"]`);

/** Cria um elemento com classe e texto. */
function el<K extends keyof HTMLElementTagNameMap>(tag: K, classe?: string, texto?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (classe) e.className = classe;
  if (texto !== undefined) e.textContent = texto;
  return e;
}

/** Quando o grafo está inteiro: todas as caixas medidas e visíveis, e todas as ligações desenhadas. */
function inteiro(run: string): boolean {
  const g = grafoDe(run);
  // `?.`: grafoDe pode devolver null; a conferência abaixo trata a falta.
  if (g?.querySelector('.workers-toggle[aria-expanded="false"]')) return false;
  if (!g || g.dataset.caixas === undefined) return false;
  const nos = g.querySelectorAll<HTMLElement>(".react-flow__node");
  if (nos.length !== Number(g.dataset.caixas)) return false;
  for (const no of nos) if (no.offsetWidth <= 0 || no.style.visibility === "hidden") return false;
  return g.querySelectorAll('[data-testid="edge"]').length === Number(g.dataset.linhas);
}

/** Espera o grafo de cada painel ficar inteiro. Abre o que estava recolhido (guarda para fechar depois) e relê `foto()`: a tela é ao vivo. */
async function espera(foto: () => Foto, abertos: HTMLElement[]): Promise<Foto> {
  const fim = Date.now() + TEMPO_MAXIMO_MS;
  for (;;) {
    const f = foto();
    for (const { run } of f.paineis) {
      const botao = grafoDe(run)?.querySelector<HTMLElement>('.workers-toggle[aria-expanded="false"]');
      if (botao && !abertos.includes(botao)) {
        abertos.push(botao);
        botao.click();
      }
    }
    if (f.pronta && f.paineis.every(({ run }) => inteiro(run))) return f;
    if (Date.now() > fim) throw new Error("a arquitetura não ficou inteira a tempo");
    await new Promise((ok) => setTimeout(ok, PASSO_MS));
  }
}

/** Os contadores da equipe, somados pelos grafos dos painéis. Só entra o papel que existe. */
function equipeDe(runs: string[]): Dado | null {
  /** Soma um contador nos grafos das execuções; o que falta conta 0. */
  const soma = (campo: string) => runs.reduce((s, r) => s + Number(grafoDe(r)?.dataset[campo] ?? 0), 0);
  const partes: string[] = [];
  const sup = soma("supervisores");
  if (sup) partes.push(sup === 1 ? t("1 SUPERVISOR") : t("{n} SUPERVISORES", { n: sup }));
  const ag = soma("agentes");
  if (ag) partes.push(ag === 1 ? t("1 agente") : t("{n} agentes", { n: ag }));
  const wk = soma("workers");
  if (wk) partes.push(wk === 1 ? t("1 WORKER") : t("{n} WORKERS", { n: wk }));
  const jz = soma("juizes");
  if (jz) partes.push(jz === 1 ? t("1 JUIZ") : t("{n} JUÍZES", { n: jz }));
  return partes.length ? ["Equipe", partes.join(" · ")] : null;
}

/** Cópia do grafo para a folha: as caixas e ligações como estão, com 16 px em volta para o brilho e sem o zoom da tela. */
function grafoClone(run: string): { caixa: HTMLElement; fundo: string } {
  const g = grafoDe(run)!;
  const vista = g.querySelector<HTMLElement>(".react-flow__viewport")!;
  const caixas = [...vista.querySelectorAll<HTMLElement>(".react-flow__node")].map((n) => {
    const m = /translate\(\s*(-?[\d.]+)px,\s*(-?[\d.]+)px\)/.exec(n.style.transform);
    return { x: Number(m?.[1] ?? 0), y: Number(m?.[2] ?? 0), w: n.offsetWidth, h: n.offsetHeight };
  });
  const canto = caixas.length ? caixas : [{ x: 0, y: 0, w: 0, h: 0 }];
  const minX = Math.min(...canto.map((c) => c.x));
  const minY = Math.min(...canto.map((c) => c.y));
  const copia = vista.cloneNode(true) as HTMLElement;
  copia.style.transform = `translate(${16 - minX}px, ${16 - minY}px)`;
  // o destaque do mouse e o giro são da tela, não da imagem
  for (const a of ["data-destacado", "data-destacada", "data-gira"]) copia.querySelectorAll(`[${a}]`).forEach((e) => e.removeAttribute(a));
  const caixa = el("div", "graph react-flow foto-grafo");
  if (g.dataset.denso) caixa.dataset.denso = g.dataset.denso;
  caixa.style.width = `${Math.max(...canto.map((c) => c.x + c.w)) - minX + 32}px`;
  caixa.style.height = `${Math.max(...canto.map((c) => c.y + c.h)) - minY + 32}px`;
  caixa.append(copia);
  // o fundo da folha é a primeira cor de fundo, do grafo para fora
  let fundo = "";
  for (let p: Element | null = vista; p && !fundo; p = p.parentElement) {
    const c = getComputedStyle(p).backgroundColor;
    if (c !== "rgba(0, 0, 0, 0)") fundo = c;
  }
  return { caixa, fundo };
}

/** A folha: topo (acima, título, situação, dados, legenda), um corpo por painel e o pé. Devolve também o fundo do primeiro grafo. */
function folha(f: Foto, equipe: Dado | null, pe: string): HTMLElement {
  const raiz = el("div", "foto");
  const topo = el("div", "foto-topo");
  topo.append(el("div", "foto-acima", f.acima));
  const etiqueta = el("span", "foto-etiqueta", [f.situacao.icone, f.situacao.texto].filter(Boolean).join(" "));
  etiqueta.dataset.cor = f.situacao.cor;
  topo.append(titulo(f, etiqueta));
  const dados = el("div", "foto-dados");
  for (const [nome, valor] of [...f.dados, ...(equipe ? [equipe] : [])]) {
    if (valor === null) continue;
    const d = el("div", "foto-dado");
    d.append(el("span", "foto-dado-nome", t(nome)), el("span", "foto-dado-valor", valor));
    dados.append(d);
  }
  topo.append(dados);
  topo.append(legenda(f.paineis[0]?.run));
  raiz.append(topo);
  let fundo = "";
  for (const p of f.paineis) {
    const corpo = el("div", "foto-corpo");
    for (const nota of p.notas) corpo.append(el("div", "foto-nota", nota));
    const grafo = grafoClone(p.run);
    fundo ||= grafo.fundo;
    corpo.append(grafo.caixa);
    if (f.paineis.length > 1) {
      const moldura = el("div", "foto-painel");
      moldura.append(corpo);
      raiz.append(moldura);
    } else raiz.append(corpo);
  }
  raiz.append(el("div", "foto-pe", pe));
  raiz.style.backgroundColor = fundo;
  return raiz;
}

/** Linha do título da foto, com a etiqueta. */
function titulo(f: Foto, etiqueta: HTMLElement): HTMLElement {
  const linha = el("div", "foto-titulo");
  linha.append(el("span", "foto-nome", f.titulo), etiqueta);
  return linha;
}

/** A legenda da tela, com a ponta da seta que a legenda da tela não tem. */
function legenda(run: string | undefined): HTMLElement {
  const ul = el("ul", "foto-legenda");
  const originais = run === undefined ? [] : [...(grafoDe(run)?.querySelectorAll<HTMLElement>(".legenda > li") ?? [])];
  for (const li of originais) {
    const c = li.cloneNode(true) as HTMLElement;
    c.className = "foto-ligacao";
    const svg = c.querySelector("svg");
    if (svg) {
      svg.setAttribute("viewBox", "0 0 32 8");
      const ponta = document.createElementNS(SVG_NS, "path");
      ponta.setAttribute("d", "M25 0 32 4 25 8Z");
      ponta.style.fill = "var(--muted)";
      svg.append(ponta);
    }
    ul.append(c);
  }
  return ul;
}

/** Texto da folha dentro de um atributo ou um elemento XML. */
const escapa = (s: string) => limpa(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Uma regra de fonte com o arquivo dentro (data:), se a fonte já está carregada na página; senão, sai. */
async function fonte(r: CSSFontFaceRule): Promise<string | null> {
  const familia = r.style.getPropertyValue("font-family").replace(/["']/g, "").trim();
  /** Tira espaços e põe em maiúsculas, para comparar faixas de fonte. */
  const norma = (s: string) => s.replace(/\s/g, "").toUpperCase();
  const faixa = norma(r.style.getPropertyValue("unicode-range") || "U+0-10FFFF");
  const carregada = [...document.fonts].some((f) => f.status === "loaded" && f.family.replace(/["']/g, "") === familia && norma(f.unicodeRange) === faixa);
  const url = /url\(\s*["']?([^"')]+)["']?\s*\)/.exec(r.cssText);
  if (!carregada || !url) return null;
  // sem cache: a fonte é buscada de novo, e a imagem espera por ela
  // o endereço da regra é relativo à folha de estilo, não à página
  const resposta = await fetch(new URL(url[1]!, r.parentStyleSheet?.href ?? location.href), { cache: "no-store" });
  if (!resposta.ok) {
    console.error("a letra da página não entrou na imagem", resposta.status, resposta.url);
    return null;
  }
  const bytes = new Uint8Array(await resposta.arrayBuffer());
  let texto = "";
  for (let i = 0; i < bytes.length; i += 0x8000) texto += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return r.cssText.replace(url[0], `url(data:font/woff2;base64,${btoa(texto)})`);
}

/** As regras de estilo da página. Folha de outra origem (extensão do navegador) não pode ser lida: sai. */
async function estilosDaPagina(): Promise<string> {
  const regras: string[] = [];
  for (const folha of Array.from(document.styleSheets)) {
    let lista: CSSRuleList;
    try {
      lista = folha.cssRules;
    } catch {
      continue;
    }
    for (const r of Array.from(lista)) {
      if (r instanceof CSSFontFaceRule) {
        const f = await fonte(r);
        if (f) regras.push(f);
      } else regras.push(r.cssText);
    }
  }
  return regras.join("\n");
}

/** Um PNG de canvas, com os metadados no lugar que o bloco pede: depois do primeiro bloco (33 bytes). */
function comMetadados(png: Uint8Array, bloco: Uint8Array): Uint8Array<ArrayBuffer> {
  const saida = new Uint8Array(new ArrayBuffer(png.length + bloco.length));
  saida.set(png.subarray(0, 33), 0);
  saida.set(bloco, 33);
  saida.set(png.subarray(33), 33 + bloco.length);
  return saida;
}

/**
 * Tira a imagem da arquitetura e baixa o PNG. Devolve o nome do arquivo. Se algo falha, o erro sobe e nada é baixado pela metade.
 */
export async function baixaFoto(foto: () => Foto): Promise<string> {
  const estilos = await estilosDaPagina();
  const abertos: HTMLElement[] = [];
  const mesa = el("div", "foto-mesa");
  try {
    const f = await espera(foto, abertos);
    const agora = new Date();
    const quando = quandoDe(agora);
    const equipe = equipeDe(f.paineis.map((p) => p.run));
    let pe = t("Retrato de {quando} (UTC−3)", { quando: quando.slice(0, 16) });
    if (!FINAIS.has(f.situacao.cor)) pe += `. ${t("Situação e números daquele momento")}`;
    document.body.append(mesa);
    const raiz = folha(f, equipe, pe);
    mesa.append(raiz);
    const L = Math.ceil(raiz.offsetWidth);
    const A = Math.ceil(raiz.offsetHeight);
    const e = escalaDaFoto(L, A);
    if (e < 1) throw new Error("a arquitetura é grande demais para uma imagem");
    const tema = document.documentElement.dataset.theme || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
    const html = new XMLSerializer().serializeToString(raiz);
    const svg = [
      `<svg xmlns="http://www.w3.org/2000/svg" class="${escapa(document.documentElement.getAttribute("class") ?? "")}" data-theme="${escapa(tema)}"`,
      ` width="${Math.round(L * e)}" height="${Math.round(A * e)}" viewBox="0 0 ${L} ${A}">`,
      `<style>${estilos.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</style>`,
      `<foreignObject x="0" y="0" width="${L}" height="${A}"><body xmlns="http://www.w3.org/1999/xhtml">${html}</body></foreignObject></svg>`,
    ].join("");
    const img = new Image();
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(limpa(svg))}`;
    await img.decode();
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(L * e);
    canvas.height = Math.round(A * e);
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("sem canvas");
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const png = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, "image/png"));
    if (!png) throw new Error("o navegador não gerou o PNG");
    const comentario = [f.acima, `${t("Situação")}: ${f.situacao.texto}`, ...[...f.dados, ...(equipe ? [equipe] : [])].filter(([, v]) => v !== null).map(([n, v]) => `${t(n)}: ${v}`), pe, location.href].join(" | ");
    const bloco = blocoDeMetadados({ titulo: f.titulo, comentario, quando });
    const nome = nomeDoArquivo(f.titulo, quando);
    const arquivo = new Blob([comMetadados(new Uint8Array(await png.arrayBuffer()), bloco)], { type: "image/png" });
    const url = URL.createObjectURL(arquivo);
    const a = el("a");
    a.href = url;
    a.download = nome;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
    return nome;
  } finally {
    mesa.remove();
    for (const botao of abertos) if (botao.isConnected) botao.click();
  }
}
