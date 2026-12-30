// As peças da aba Agile que a árvore, a Conversa e o quadro usam.
import { contagem, dataCurta, int } from "./format";
import { t, type Chave } from "@/lib/idioma";
import type { IdColuna } from "@/server/quadro";

export { contagem } from "./format";

export interface Pontos { valor: number; origem: "medido" | "estimado"; porque: string | null; etapas: { xs: number; s: number; minutos: number } | null; mudado?: { em: string } }
export interface Historia {
  numero: number; chave: string; titulo: string; epico: string | null; factory: string;
  coluna: IdColuna | null; esperaVoce: boolean; bot: string; pontos: Pontos | null; comentarios: number;
  comecouEm: string | null; mexidaEm: string | null; terminadaEm: string | null;
}

export type Situacao = IdColuna | "cancelada";

export const NOMES: Record<Situacao, Chave> = { concluida: "Concluída", andamento: "Em andamento", esperando: "Esperando", erro: "Com erro", planejada: "Planejada", cancelada: "Cancelada" };

/** Texto sem acentos e em minúsculas, para busca. */
export const semAcento = (x: string) => x.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Conta histórias e pontos por situação; canceladas ficam à parte e história sem pontos é contada. */
export function conta(historias: Historia[]) {
  /** Contadores zerados por situação. */
  const zero = (): Record<IdColuna, number> => ({ planejada: 0, andamento: 0, esperando: 0, erro: 0, concluida: 0 });
  const r = { n: 0, pt: 0, q: zero(), pts: zero(), canceladas: 0, voce: 0, sp: 0 };
  for (const h of historias) {
    if (h.coluna === null) {
      r.canceladas++;
      continue;
    }
    const valor = h.pontos?.valor ?? 0;
    if (h.esperaVoce) r.voce++;
    if (!h.pontos) r.sp++;
    r.n++;
    r.pt += valor;
    r.q[h.coluna]++;
    r.pts[h.coluna] += valor;
  }
  return r;
}

export const ICONES = { abre: "M6 3.5 10.5 8 6 12.5", busca: "M7 12A5 5 0 1 0 7 2a5 5 0 0 0 0 10z M10.7 10.7 14 14", limpa: "M4 4l8 8M12 4l-8 8" };
/** Ícone de traço a partir do caminho dado. */
export function Icone({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}
/** Ícone de balão de fala. */
export function Fala() {
  return (
    <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M2.5 3.5h11v7.5H7.4L4.6 13.4V11H2.5Z" />
    </svg>
  );
}
/** Sinal de cada situação pela forma, além da cor. */
export function Sinal({ s, lado }: { s: Situacao; lado: number }) {
  const cheio = s === "concluida" || s === "erro";
  return (
    <svg viewBox="0 0 14 14" width={lado} height={lado} aria-hidden="true">
      {cheio ? (
        <>
          <circle cx="7" cy="7" r="6" fill="currentColor" />
          <path d={s === "erro" ? "M5 5l4 4M9 5l-4 4" : "M4.3 7.2 6.2 9.1 9.7 5.2"} fill="none" stroke="var(--color-subtle)" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </>
      ) : (
        <circle cx="7" cy="7" r="5.25" fill="none" stroke="currentColor" strokeWidth="1.5" strokeDasharray={s === "planejada" ? "2.3 1.824" : undefined} />
      )}
      {s === "andamento" && <circle cx="7" cy="7" r="2.6" fill="currentColor" />}
      {s === "esperando" && <path d="M7 1.75a5.25 5.25 0 0 1 0 10.5Z" fill="currentColor" />}
      {s === "cancelada" && <path d="M3.5 10.5 10.5 3.5" stroke="currentColor" strokeWidth="1.5" />}
    </svg>
  );
}

/** Marca o trecho achado pela busca; sem achado, devolve o texto puro. */
export function realca(texto: string, q: string) {
  const base = semAcento(texto);
  const i = q && base.length === texto.length ? base.indexOf(q) : -1;
  if (i < 0) return texto;
  return (
    <>
      {texto.slice(0, i)}
      <mark>{texto.slice(i, i + q.length)}</mark>
      {texto.slice(i + q.length)}
    </>
  );
}

/** Duas iniciais do nome, em maiúsculas. */
export const iniciais = (nome: string) => {
  const palavras = nome.trim().split(/\s+/);
  return (palavras.length > 1 ? palavras[0]!.charAt(0) + palavras[1]!.charAt(0) : nome.trim().slice(0, 2)).toUpperCase();
};

/** Pontos da história com a origem e o porquê na dica; sem pontos, traço. */
export function PontosDaHistoria({ h }: { h: Historia }) {
  const p = h.pontos;
  if (!p) return <span className="agile-pontos">–</span>;
  const [um, varios]: [Chave, Chave] =
    p.origem === "estimado"
      ? ["1 ponto, estimado", "{n} pontos, estimado"]
      : h.coluna === "concluida"
        ? ["1 ponto, medido", "{n} pontos, medido"]
        : ["1 ponto, medido até agora", "{n} pontos, medido até agora"];
  const frase = contagem(p.valor, um, varios);
  const etapas = p.etapas && t("{s} etapas S e {xs} XS, {m} min em média", { s: int(p.etapas.s), xs: int(p.etapas.xs), m: int(p.etapas.minutos) });
  const mudado = p.mudado && t("mudado por você, {quando}", { quando: dataCurta(p.mudado.em) });
  return (
    <span className="agile-pontos" data-origem={p.origem} title={[frase, mudado, p.porque, etapas].filter(Boolean).join("\n")}>
      {int(p.valor)}
      <span className="sr-only">{frase.slice(int(p.valor).length)}</span>
    </span>
  );
}
