"use client";
import { type KeyboardEvent, useRef } from "react";
import { duracaoDoPasso } from "@/lib/duracao-do-passo";
import { localAtual, t, traduz, type Chave } from "@/lib/idioma";
import type { Frase, PassoDoTrace, PassosDoTrace, TipoDeFerramenta } from "@/server/trace-passos";
import { int, usd } from "./format";
import { PassoPainel, type Parte } from "./PassoPainel";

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

const DESENHOS = {
  resposta: <path d="M2.5 3.5h11v7.2h-6L4.6 13v-2.3H2.5z" />,
  leu: <path d="M4 1.8h5.2L12 4.6v9.6H4zM6.2 7.4h3.6M6.2 10h3.6" />,
  editou: <path d="M2.8 13.2l.6-2.7 7-7 2.1 2.1-7 7z" />,
  criou: <path d="M4 1.8h5.2L12 4.6v9.6H4zM8 7v4M6 9h4" />,
  rodou: <path d="M2.6 4.4 6 7.8l-3.4 3.4M7.6 11.6h5.6" />,
  buscou: (
    <>
      <circle cx="7" cy="7" r="4.2" />
      <path d="m10.2 10.2 3.2 3.2" />
    </>
  ),
  falhou: <path d="m4 4 8 8M12 4l-8 8" />,
  outro: <circle cx="8" cy="8" r="2.4" />,
  proximo: <path d="M8 2.6v9.6M4 8.6l4 4 4-4" />,
  seta: <path d="m6 3.5 4.5 4.5L6 12.5" />,
};
type NomeDoIcone = keyof typeof DESENHOS;

export function Icone({ nome }: { nome: NomeDoIcone }) {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {DESENHOS[nome]}
    </svg>
  );
}

function iconeDoPasso(p: PassoDoTrace): NomeDoIcone {
  if (p.erro) return "falhou";
  if (p.kind === "modelo") return "resposta";
  const tipo = p.frase.tipo;
  if (tipo === "leu" || tipo === "editou" || tipo === "criou" || tipo === "buscou") return tipo;
  if (tipo === "rodou" || tipo === "rodouComando") return "rodou";
  return tipo === "procurou" ? "buscou" : "outro";
}

const TIPO_DA_FRASE: Partial<Record<Frase["tipo"], Chave>> = { leu: "Leitura", editou: "Edição", criou: "Arquivo novo", rodou: "Comando", rodouComando: "Comando", buscou: "Busca", procurou: "Busca", chamou: "Agente" };
const tipoDoPasso = (p: PassoDoTrace): Chave => (p.kind === "modelo" ? "Resposta" : p.kind === "julgamento" ? "Avaliação" : (TIPO_DA_FRASE[p.frase.tipo] ?? "Ferramenta"));

const ROTULO: Record<Parte, [abrir: Chave, ocultar: Chave]> = {
  entrada: ["Entrada", "Ocultar entrada"],
  saida: ["Saída", "Ocultar saída"],
  metadados: ["Metadados", "Ocultar metadados"],
};

/** As partes que o passo tem para abrir; sem entrada nem saída não há nenhuma (a avaliação guarda o veredito nos metadados). */
export function partesDoPasso(p: PassoDoTrace): Parte[] {
  const partes: Parte[] = [];
  if (p.tem?.entrada) partes.push("entrada");
  if (p.tem?.saida) partes.push("saida");
  if (partes.length || p.kind === "julgamento") partes.push("metadados");
  return partes;
}

interface Props {
  run: string;
  p: PassoDoTrace;
  dados: PassosDoTrace;
  nivel: 0 | 1;
  /** as partes abertas, na ordem em que foram abertas */
  abertas: Parte[];
  escolhido: boolean;
  /** a maior duração do trace: a barra é proporcional a ela */
  maximo: number;
  /** os passos de dentro estão recolhidos; null quando não há seta (sem filhos, ou lista filtrada) */
  recolhido: boolean | null;
  recolher: () => void;
  abrir: (partes: Parte[]) => void;
}

export function PassoLinha({ run, p, dados, nivel, abertas, escolhido, maximo, recolhido, recolher, abrir }: Props) {
  const linha = useRef<HTMLLIElement>(null);
  const pasta = pastaDoPasso(p);
  const partes = partesDoPasso(p);
  const todas = partes.length > 1 && partes.every((x) => abertas.includes(x));
  const n = p.filhos?.length ?? 0;
  const semDado = p.duracaoMs === null;
  const rotuloDaSeta = n === 1 ? t(recolhido ? "Mostrar o passo dentro" : "Ocultar o passo dentro") : t(recolhido ? "Mostrar os {n} passos dentro" : "Ocultar os {n} passos dentro", { n: int(n) });
  const teclado = (e: KeyboardEvent) => {
    const ultima = abertas[abertas.length - 1];
    if (e.key !== "Escape" || !ultima) return;
    e.preventDefault();
    e.stopPropagation();
    abrir(abertas.slice(0, -1));
    linha.current?.querySelector<HTMLElement>(`[data-botao="${ultima}"]`)?.focus();
  };
  return (
    <li ref={linha} tabIndex={-1} data-testid="passo" data-id={p.id} data-kind={p.kind} data-nivel={nivel} data-erro={p.erro} data-escolhido={escolhido} className="tno-passo" onKeyDown={teclado}>
      {n > 0 && recolhido !== null ? (
        <button type="button" className="tno-seta" aria-expanded={!recolhido} aria-label={rotuloDaSeta} onClick={recolher}>
          <Icone nome="seta" />
        </button>
      ) : (
        <span />
      )}
      <span data-testid="passo-icone" data-icone={iconeDoPasso(p)} className="tno-icone" aria-hidden="true">
        <Icone nome={iconeDoPasso(p)} />
      </span>
      <div className="tno-corpo">
        <div className="tno-titulo">
          <div className="tno-nomes">
            <span data-testid="passo-tipo" className="tno-tipo">{t(tipoDoPasso(p))}</span>
            <span data-testid="passo-nome" className="tno-nome-passo">{fraseDoPasso(p)}</span>
            {pasta && <span className="tno-pasta"> {pasta}</span>}
          </div>
          {partes.length > 0 && (
            <div data-testid="passo-botoes" role="group" aria-label={fraseDoPasso(p)} className="tno-passo-botoes">
              {partes.map((parte) => {
                const aberta = abertas.includes(parte);
                return (
                  <button key={parte} type="button" data-botao={parte} className="tno-parte-btn" aria-expanded={aberta} aria-controls={aberta ? `passo-${p.id}-${parte}` : undefined} onClick={() => abrir(aberta ? abertas.filter((x) => x !== parte) : [...abertas, parte])}>
                    {t(ROTULO[parte][aberta ? 1 : 0])}
                  </button>
                );
              })}
              {partes.length > 1 && abertas.length > 0 && (
                <button type="button" className="tno-parte-btn" aria-expanded={todas} onClick={() => abrir(todas ? [] : [...abertas, ...partes.filter((x) => !abertas.includes(x))])}>
                  {t(todas ? "Ocultar tudo" : "Tudo")}
                </button>
              )}
            </div>
          )}
        </div>
        <div className="tno-dados">
          <span data-testid="passo-duracao">{p.duracaoMs === null ? t("sem dado") : p.inicioMs === null ? "–" : traduz(duracaoDoPasso(p.duracaoMs, localAtual()))}</span>
          {!semDado && maximo > 0 && (
            <span data-testid="passo-barra" className="tno-trilho-barra" aria-hidden="true">
              <i style={{ width: `${(p.duracaoMs! / maximo) * 100}%` }} />
            </span>
          )}
          {(p.erro || !semDado) && (
            <span data-testid="passo-estado" className="tno-estado">
              <span aria-hidden="true">{p.erro ? "✕" : "✓"}</span> {t(p.erro ? "Falhou" : "Concluído")}
            </span>
          )}
          {typeof p.nanoUsd === "number" && <span>{usd(p.nanoUsd)}</span>}
          {n > 0 && <span className="tno-dentro">{n === 1 ? t("1 passo dentro") : t("{n} passos dentro", { n: int(n) })}</span>}
          {p.trace !== undefined && (
            <a className="tno-ir" href={`/traces/${p.trace}`} aria-label={t("Abrir o trace")} title={t("Abrir o trace")}>
              ↗
            </a>
          )}
        </div>
      </div>
      <div data-testid="passo-resumo" className="tno-resumo">{p.resumo ? limpa(p.resumo) : t("sem resumo no registro")}</div>
      {abertas.length > 0 && <PassoPainel run={run} passo={p} dados={dados} abertas={abertas} />}
    </li>
  );
}
