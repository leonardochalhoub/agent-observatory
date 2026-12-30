"use client";
import { type KeyboardEvent, useRef } from "react";
import { localAtual, t, type Chave } from "@/lib/idioma";
import type { Frase, PassoDoTrace, PassosDoTrace, TipoDeFerramenta } from "@/server/trace-passos";
import { dateTime, int } from "./format";
import { PassoPainel, type Parte } from "./PassoPainel";

/** O marcador que o servidor põe no lugar de um segredo. */
export const SEGREDO = /\[REDIGIDO:[^\]]*\]/g;
/** Troca o marcador de segredo pelo aviso de segredo removido. */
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
/** Traduz o veredito conhecido; outro texto sai como veio. */
export const veredito = (v: string) => (Object.hasOwn(VEREDITOS, v) ? t(VEREDITOS[v]!) : v);

/** Frase do passo no idioma atual, pelo tipo. */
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
/** Pasta do arquivo lido, editado ou criado; nos outros passos, vazio. */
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

/** Ícone de traço pelo nome. */
export function Icone({ nome }: { nome: NomeDoIcone }) {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {DESENHOS[nome]}
    </svg>
  );
}

/** Ícone do passo: falha, resposta do modelo ou o tipo da ferramenta. */
function iconeDoPasso(p: PassoDoTrace): NomeDoIcone {
  if (p.erro) return "falhou";
  if (p.kind === "modelo") return "resposta";
  const tipo = p.frase.tipo;
  if (tipo === "leu" || tipo === "editou" || tipo === "criou" || tipo === "buscou") return tipo;
  if (tipo === "rodou" || tipo === "rodouComando") return "rodou";
  return tipo === "procurou" ? "buscou" : "outro";
}

const TIPO_DA_FRASE: Partial<Record<Frase["tipo"], Chave>> = { leu: "Leitura", editou: "Edição", criou: "Arquivo novo", rodou: "Comando", rodouComando: "Comando", buscou: "Busca", procurou: "Busca", chamou: "Agente" };
/** Nome do tipo do passo. */
const tipoDoPasso = (p: PassoDoTrace): Chave => (p.kind === "modelo" ? "Resposta" : p.kind === "julgamento" ? "Avaliação" : (TIPO_DA_FRASE[p.frase.tipo] ?? "Ferramenta"));

/** Sempre em segundos, sem perder milissegundo. A coluna pede casas fixas, para alinhar; a régua usa só as necessárias. */
export function tempoExato(ms: number, casas = 0) {
  return `${(ms / 1000).toLocaleString(localAtual(), { minimumFractionDigits: casas, maximumFractionDigits: 3 })} s`;
}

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
  ordem: number;
  nivel: 0 | 1;
  /** as partes abertas, na ordem em que foram abertas */
  abertas: Parte[];
  escolhido: boolean;
  /** início e duração comuns a todas as barras */
  inicioTrace: string | null;
  escala: number | null;
  /** os passos de dentro estão recolhidos; null quando não há seta (sem filhos, ou lista filtrada) */
  recolhido: boolean | null;
  recolher: () => void;
  abrir: (partes: Parte[]) => void;
}

/**
 * Uma linha da lista de passos do trace, com os botões das partes e, no passo escolhido, as relações dele.
 * Tempos em ms; sem dado, mostra que falta em vez de zero. Devolve o item da lista.
 */
export function PassoLinha({ run, p, dados, ordem, nivel, abertas, escolhido, inicioTrace, escala, recolhido, recolher, abrir }: Props) {
  const linha = useRef<HTMLLIElement>(null);
  const pasta = pastaDoPasso(p);
  const partes = partesDoPasso(p);
  const todas = partes.length > 1 && partes.every((x) => abertas.includes(x));
  const n = p.filhos?.length ?? 0;
  const pai = dados.passos.find((candidato) => candidato.filhos?.some((filho) => filho.id === p.id));
  /** Posição de um tempo na escala do trace, em %; sem escala, 0. */
  const proporcao = (ms: number) => escala ? (ms / escala) * 100 : 0;
  const inicio = p.inicioMs === null || escala === null ? null : Math.min(100, Math.max(0, proporcao(p.inicioMs)));
  const largura = inicio === null || p.duracaoMs === null ? null : Math.max(0, Math.min(100 - inicio, proporcao(p.duracaoMs)));
  /** Data e hora do passo a partir do começo do trace; sem base, "não registrado". */
  const instante = (offset: number | null) => {
    const base = inicioTrace ? Date.parse(inicioTrace) : Number.NaN;
    const timestamp = offset === null ? Number.NaN : base + offset;
    return Number.isFinite(timestamp) ? dateTime(new Date(timestamp).toISOString()) : t("não registrado");
  };
  /** Link para o passo que chamou (só o nome) ou que foi chamado ("Chamou: nome"). Devolve o `<a>` da seção de relações. */
  const linkDoPasso = (alvo: PassoDoTrace, relacao: "pai" | "filho") => {
    const nome = fraseDoPasso(alvo);
    const rótulo = t(relacao === "pai" ? "Chamado por {nome} · span {id}" : "Chamou {nome} · span {id}", { nome, id: alvo.id });
    return (
      <a
        key={alvo.id}
        data-testid={relacao === "pai" ? "span-pai" : "span-filho"}
        aria-label={rótulo}
        href={`/traces/${encodeURIComponent(run)}?span=${encodeURIComponent(alvo.id)}`}
      >
        {relacao === "pai" ? nome : <>{t("Chamou")}: {nome}</>}
      </a>
    );
  };
  const rotuloDaSeta = n === 1 ? t(recolhido ? "Mostrar o passo dentro" : "Ocultar o passo dentro") : t(recolhido ? "Mostrar os {n} passos dentro" : "Ocultar os {n} passos dentro", { n: int(n) });
  /** Esc fecha as partes abertas e mantém o foco na linha. */
  const teclado = (e: KeyboardEvent) => {
    if (e.key !== "Escape" || (!escolhido && abertas.length === 0)) return;
    e.preventDefault();
    e.stopPropagation();
    abrir([]);
    linha.current?.focus();
  };
  return (
    <li id={`passo-${p.id}`} ref={linha} tabIndex={-1} data-testid="passo" data-id={p.id} data-ordem={ordem} data-kind={p.kind} data-nivel={nivel} data-erro={p.erro} data-escolhido={escolhido} className="tno-passo" onKeyDown={teclado}>
      <div className="tno-rotulo-passo">
        <div className="tno-identificacao">
          <span className="tno-ordem">{int(ordem)}.</span>
          {n > 0 && recolhido !== null && (
            <button type="button" className="tno-seta" aria-expanded={!recolhido} aria-label={rotuloDaSeta} onClick={recolher}>
              <Icone nome="seta" />
            </button>
          )}
          <div className="tno-identidade" title={fraseDoPasso(p)}>
            <span data-testid="passo-icone" data-icone={iconeDoPasso(p)} className="tno-icone" aria-hidden="true"><Icone nome={iconeDoPasso(p)} /></span>
            <span className="tno-nomes">
              <span data-testid="passo-nome" className="tno-nome-passo">{fraseDoPasso(p)}</span>
              <span data-testid="passo-resumo" className="tno-subtitulo">{p.erro && `✕ ${t("Falhou")} · `}{t(tipoDoPasso(p))}{pasta && ` · ${pasta}`}</span>
            </span>
          </div>
          {p.trace !== undefined && (
            <a className="tno-ir" href={`/traces/${p.trace}`} aria-label={t("Abrir o trace")} title={t("Abrir o trace")}>
              ↗
            </a>
          )}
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
      <span className="tno-pista" aria-hidden="true">
        {inicio !== null && largura !== null && (
          <span className="tno-intervalo" style={{ left: `${inicio}%`, width: `${largura}%` }}>
            <i data-testid="passo-barra" className="tno-barra" />
          </span>
        )}
      </span>
      <span className="tno-duracao" data-testid="passo-duracao">{p.duracaoMs === null ? t("sem dado") : p.inicioMs === null ? "–" : tempoExato(p.duracaoMs, 3)}</span>
      {abertas.length > 0 && <PassoPainel run={run} passo={p} dados={dados} abertas={abertas} />}
      {escolhido && (
        <section className="tno-span-detalhe" aria-label={t("Relações do passo")}>
          <dl>
            <div><dt>{t("Chamado por")}</dt><dd>{pai ? linkDoPasso(pai, "pai") : t("Sem passo chamador")}</dd></div>
            <div><dt>{t("Chamou")}</dt><dd>{n ? p.filhos!.map((filho) => linkDoPasso(filho, "filho")) : t("Nenhum passo chamado")}</dd></div>
            <div><dt>{t("Início")}</dt><dd>{instante(p.inicioMs)}</dd></div>
            <div><dt>{t("Fim")}</dt><dd>{instante(p.inicioMs === null || p.duracaoMs === null ? null : p.inicioMs + p.duracaoMs)}</dd></div>
            <div><dt>{t("Duração")}</dt><dd>{p.duracaoMs === null ? t("não registrado") : tempoExato(p.duracaoMs, 3)}</dd></div>
          </dl>
          <a className="tno-span-voltar" data-testid="span-voltar" href={`#passo-${encodeURIComponent(p.id)}`}>{t("Voltar à linha")}</a>
        </section>
      )}
    </li>
  );
}
