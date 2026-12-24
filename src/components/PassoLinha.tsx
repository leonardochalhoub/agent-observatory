"use client";
import { t, traduz, type Chave } from "@/lib/idioma";
import type { Frase, PassoDoTrace, TipoDeFerramenta } from "@/server/trace-passos";
import { duration } from "./format";

/** O marcador que o servidor põe no lugar de um segredo. */
export const SEGREDO = /\[REDIGIDO:[^\]]*\]/g;
export const limpa = (s: string) => s.replace(SEGREDO, t("[segredo removido]"));

const CONTA: Record<TipoDeFerramenta, [um: Chave, varios: Chave]> = {
  leitura: ["{n} leitura", "{n} leituras"],
  edicao: ["{n} edição", "{n} edições"],
  arquivo: ["{n} arquivo novo", "{n} arquivos novos"],
  comando: ["{n} comando", "{n} comandos"],
  busca: ["{n} busca", "{n} buscas"],
  worker: ["{n} agente", "{n} agentes"],
  ferramenta: ["{n} ferramenta", "{n} ferramentas"],
};
const VEREDITOS: Record<string, Chave> = { UPHELD: "aceito", REFUTED: "refutado", aceito: "aceito", refutado: "refutado" };
export const veredito = (v: string) => (Object.hasOwn(VEREDITOS, v) ? t(VEREDITOS[v]!) : v);

function frase(f: Frase): string {
  switch (f.tipo) {
    case "texto": return f.texto;
    case "semTexto": return t("Respondeu (texto não registrado)");
    case "pediu": {
      const partes = f.conta.map((c) => t(CONTA[c.o][c.n === 1 ? 0 : 1], { n: c.n }));
      const ultima = partes.pop() ?? "";
      return t("Pediu {lista}", { lista: partes.length ? t("{a} e {b}", { a: partes.join(", "), b: ultima }) : ultima });
    }
    case "leu": return t("Leu {arquivo}", { arquivo: f.arquivo });
    case "editou": return t("Editou {arquivo}", { arquivo: f.arquivo });
    case "criou": return t("Criou {arquivo}", { arquivo: f.arquivo });
    case "buscou": return t("Buscou \"{texto}\" em {pasta}", { texto: f.texto, pasta: f.pasta || "." });
    case "rodou": return t("Rodou: {texto}", { texto: f.texto });
    case "rodouComando": return t("Rodou o comando: {texto}", { texto: f.texto });
    case "procurou": return t("Procurou os arquivos {texto}", { texto: f.texto });
    case "chamou": return t("Chamou {texto}", { texto: f.texto });
    case "skill": return t("Usou a skill {texto}", { texto: f.texto });
    case "pesquisou": return t("Pesquisou na internet: {texto}", { texto: f.texto });
    case "pagina": return t("Abriu a página {texto}", { texto: f.texto });
    case "usou": return t("Usou {texto}", { texto: f.texto });
    case "avaliou": return f.veredito === null ? t("Avaliou") : t("Avaliou: {veredito}", { veredito: veredito(f.veredito) });
  }
}

/** A frase do passo, como a lista, o painel e o caminho a escrevem. No comando que falhou, "Falhou" toma o lugar de "Rodou". */
export function fraseDoPasso(p: PassoDoTrace): string {
  const f = p.frase;
  if (!p.erro) return limpa(frase(f));
  return limpa(t("Falhou: {texto}", { texto: f.tipo === "rodou" || f.tipo === "rodouComando" ? f.texto : frase(f) }));
}
export const pastaDoPasso = (p: PassoDoTrace) => ((p.frase.tipo === "leu" || p.frase.tipo === "editou" || p.frase.tipo === "criou") ? limpa(p.frase.pasta) : "");

/** Desde o início do trace: mm:ss, ou h:mm:ss a partir de 1 h; sem hora, "–". */
function hora(ms: number | null): string {
  if (ms === null) return "–";
  const s = Math.floor(ms / 1000);
  const dois = (n: number) => String(n).padStart(2, "0");
  const resto = `${dois(Math.floor(s / 60) % 60)}:${dois(s % 60)}`;
  return s >= 3600 ? `${Math.floor(s / 3600)}:${resto}` : resto;
}

const ICONE = { modelo: "✦", ferramenta: "⚙", julgamento: "◇" } as const;

export function PassoLinha({ p, nivel, selecionado, barra, onEscolher }: { p: PassoDoTrace; nivel: 0 | 1; selecionado: boolean; barra: boolean; onEscolher: () => void }) {
  const pasta = pastaDoPasso(p);
  const texto = fraseDoPasso(p);
  return (
    <div role="option" aria-selected={selecionado} tabIndex={selecionado ? 0 : -1} data-testid="passo" data-id={p.id} data-kind={p.kind} data-nivel={nivel} data-erro={p.erro} className="tno-passo" onClick={onEscolher}>
      {nivel === 1 && <span data-testid="passo-filete" className="tno-filete" aria-hidden="true" />}
      <span data-testid="passo-hora" className="tno-hora">{hora(p.inicioMs)}</span>
      <span data-testid="passo-icone" className="tno-icone" aria-hidden="true">{p.erro ? "✕" : ICONE[p.kind]}</span>
      <span className="tno-frase" title={texto}>
        <span>{texto}</span>
        {pasta && <span className="tno-pasta"> {pasta}</span>}
      </span>
      {p.trace !== undefined && (
        <a className="tno-ir" href={`/traces/${p.trace}`} aria-label={t("Abrir o trace")} title={t("Abrir o trace")} onClick={(e) => e.stopPropagation()}>
          ↗
        </a>
      )}
      {barra && <span data-testid="passo-barra" className="tno-barra" aria-hidden="true" />}
      <span data-testid="passo-duracao" className="tno-duracao">{p.inicioMs === null || p.duracaoMs === null ? "–" : traduz(duration(p.duracaoMs))}</span>
    </div>
  );
}
