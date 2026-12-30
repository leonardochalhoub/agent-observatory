"use client";
import "./factory-school.css";
import { useEffect, useRef, useState, type ReactNode } from "react";
import periodoEn from "../../docs/img/aula-tokenomics-periodo-en.png";
import periodoEs from "../../docs/img/aula-tokenomics-periodo-es.png";
import periodoPt from "../../docs/img/aula-tokenomics-periodo.png";
import quadroEn from "../../docs/img/quadro-en.png";
import quadroEs from "../../docs/img/quadro-es.png";
import quadroPt from "../../docs/img/quadro-pt.png";
import traceEn from "../../docs/img/trace-en.png";
import traceEs from "../../docs/img/trace-es.png";
import tracePt from "../../docs/img/trace-pt.png";
import { useIdioma } from "./Idioma";
import { CASOS, CREDITOS, DATA_AULA, IMAGENS, METRICAS, PARTES, PERCURSO, PERGUNTA, ROTULOS, VERSAO_AULA, type Parte } from "@/lib/factory-school";
import { localAtual, t, TEXTOS, type Chave } from "@/lib/idioma";

/** Texto da aula na língua de agora: o português dos dados é a chave do catálogo. */
const tx = (texto: string, valores?: Record<string, string>) => t(texto as Chave, valores);
/** Número com a pontuação da língua de agora. */
const numero = (n: number) => n.toLocaleString(localAtual(), { maximumFractionDigits: 2 });
/** As colunas numéricas da tabela de métricas, na ordem em que aparecem. */
const COLUNAS = ["ciclos", "folhas", "aceitos", "mediana", "p90", "p99"] as const;

/** Abre a parte que recolhe, quando o endereço ou o índice aponta para ela. */
const abre = (id: string) => document.getElementById(id)?.querySelector("details")?.setAttribute("open", "");

/** O desenho de traço de cada etapa do percurso. */
const ICONES: Record<string, ReactNode> = {
  pedido: <path d="M4 5h16v11H9l-5 4z" />,
  spec: <path d="M6 3h9l4 4v14H6zM9 12h7M9 16h7" />,
  especialistas: <path d="M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3 20c0-4 3-6 6-6s6 2 6 6M16 6a3 3 0 0 1 0 5M18 14c2 1 3 3 3 6" />,
  prova: <path d="M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6zM8 12l3 3 5-6" />,
  entrega: <path d="M3 8l9-5 9 5v8l-9 5-9-5zM3 8l9 5 9-5M12 13v8" />,
  licao: <path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3 11v1h6v-1a6 6 0 0 0-3-11z" />,
};
/** Etapas que não são avanço: a que espera a pessoa e a entrega validada, cada uma com o seu texto. */
const ESTADOS: Record<string, { cor: string; rotulo: string }> = {
  spec: { cor: "espera", rotulo: ROTULOS.decisao },
  entrega: { cor: "validada", rotulo: ROTULOS.validada },
};

/** O percurso em seis etapas, com a volta da prova aos especialistas e o caminho da lição ao próximo pedido. */
function Percurso() {
  return (
    <section className="aula-percurso" aria-labelledby="h-percurso">
      <div className="aula-percurso-topo">
        <h2 id="h-percurso">{tx(ROTULOS.percurso)}</h2>
        <span className="aula-legenda">{tx(ROTULOS.avanco)}</span>
      </div>
      <ol>
        {PERCURSO.map((p) => (
          <li key={p.id} data-etapa={p.id} data-cor={ESTADOS[p.id]?.cor ?? "avanco"}>
            <svg className="aula-icone" viewBox="0 0 24 24" aria-hidden="true">{ICONES[p.id]}</svg>
            <span>
              {tx(p.rotulo)}
              {ESTADOS[p.id] && <small>{tx(ESTADOS[p.id]!.rotulo)}</small>}
            </span>
            {p.id === "prova" && (
              <small className="aula-volta">
                <svg viewBox="0 0 100 20" preserveAspectRatio="none" aria-hidden="true"><path d="M96 2C80 22 20 22 4 4M4 4l1 9M4 4l9 4" /></svg>
                {tx(ROTULOS.corrigir)}
              </small>
            )}
            {p.id === "licao" && (
              <small className="aula-proximo">
                <svg viewBox="0 0 40 10" aria-hidden="true"><path className="aula-tracejada" d="M1 5h34" /><path d="M31 1l5 4-5 4" /></svg>
                {tx(ROTULOS.proximo)}
              </small>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}

/** Onde cada recorte fica na imagem original: x, y, largura e altura. O período já é o recorte inteiro. */
const RECORTES = {
  kanban: { area: [536, 552, 456, 356], original: [2496, 1394], arquivos: { pt: quadroPt, es: quadroEs, en: quadroEn } },
  trace: { area: [1200, 356, 1248, 666], original: [2496, 1614], arquivos: { pt: tracePt, es: traceEs, en: traceEn } },
  tokenomics: { area: [0, 0, 1272, 132], original: [1272, 132], arquivos: { pt: periodoPt, es: periodoEs, en: periodoEn } },
} as const;

/** Um recorte real do painel, com legenda, texto alternativo e ampliação num diálogo (Esc fecha e devolve o foco). */
function Figura({ id }: { id: keyof typeof RECORTES }) {
  const { idioma } = useIdioma();
  const dialogo = useRef<HTMLDialogElement>(null);
  const imagem = IMAGENS.find((i) => i.id === id)!;
  const { area, original, arquivos } = RECORTES[id];
  const recorte = (
    <svg viewBox={area.join(" ")} role="img" aria-label={tx(imagem.alt)}>
      <image href={arquivos[idioma].src} width={original[0]} height={original[1]} />
    </svg>
  );
  return (
    <figure className="aula-figura" data-figura={id}>
      {recorte}
      <figcaption id={`leg-${id}`}>{tx(imagem.legenda)}</figcaption>
      <button type="button" aria-describedby={`leg-${id}`} onClick={() => dialogo.current?.showModal()}>{t("Ampliar imagem")}</button>
      <dialog ref={dialogo} aria-labelledby={`leg-${id}`}>
        <form method="dialog"><button>{t("Fechar")}</button></form>
        {recorte}
      </dialog>
    </figure>
  );
}

/** Os três casos medidos: problema, correção e resultado. */
function Casos() {
  return CASOS.map((c) => (
    <article key={c.id} id={c.id}>
      <h3>{tx(c.titulo)}</h3>
      <dl>
        <dt>{tx(ROTULOS.problema)}</dt><dd>{tx(c.problema)}</dd>
        <dt>{tx(ROTULOS.correcao)}</dt><dd>{tx(c.decisao)}</dd>
        <dt>{tx(ROTULOS.resultado)}</dt><dd>{tx(c.resultado)}</dd>
      </dl>
    </article>
  ));
}

/** Período, amostra, limites e a tabela das factories, que rola sozinha na tela estreita. */
function Metricas() {
  return (
    <>
      <dl>
        <dt>{tx(ROTULOS.periodo)}</dt><dd>{tx(METRICAS.periodo)}</dd>
        <dt>{tx(ROTULOS.amostra)}</dt><dd>{tx(METRICAS.amostra)}</dd>
        <dt>{tx(ROTULOS.limites)}</dt><dd>{tx(METRICAS.limites)}</dd>
      </dl>
      <div className="aula-tabela" role="region" aria-labelledby="h-metricas" tabIndex={0}>
        <table>
          <thead>
            <tr>
              <th scope="col">{tx(ROTULOS.factory)}</th>
              {COLUNAS.map((c) => <th key={c} scope="col">{tx(ROTULOS[c])}</th>)}
            </tr>
          </thead>
          <tbody>
            {METRICAS.linhas.map((l) => (
              <tr key={l.factory}>
                {/* nome próprio fica como está: fora do catálogo `t` quebra, e "Principal" o da casca traduziria */}
                <th scope="row">{l.factory !== "Principal" && Object.hasOwn(TEXTOS, l.factory) ? tx(l.factory) : l.factory}</th>
                {COLUNAS.map((c) => <td key={c}>{numero(l[c])}</td>)}
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row">{tx(ROTULOS.total)}</th>
              {COLUNAS.map((c) => <td key={c}>{numero(METRICAS.total[c])}</td>)}
            </tr>
          </tfoot>
        </table>
      </div>
    </>
  );
}

/** O miolo de uma parte: resposta curta, exemplo, frases, o que é próprio dela e a evidência. */
function Miolo({ parte }: { parte: Parte }) {
  return (
    <>
      {parte.resposta && <p><strong>{tx(ROTULOS.resposta)}:</strong> {tx(parte.resposta)}</p>}
      {parte.exemplo && <p><strong>{tx(ROTULOS.exemplo)}:</strong> {tx(parte.exemplo)}</p>}
      {parte.frases.map((f) => <p key={f}>{tx(f)}</p>)}
      {parte.id === "caminho-completo" && <><Figura id="kanban" /><Figura id="trace" /></>}
      {parte.id === "onde-a-pessoa-intervem" && <Casos />}
      {parte.id === "metricas" && <><Metricas /><Figura id="tokenomics" /></>}
      {parte.id === "creditos" && <p>{tx(CREDITOS.texto)} <a href={CREDITOS.url} rel="noreferrer">{CREDITOS.nome}</a></p>}
      {parte.evidencia && <p><strong>{tx(ROTULOS.evidencia)}:</strong> {tx(parte.evidencia)}</p>}
    </>
  );
}

/** A aula Factory School: versão e data, índice, percurso com setas e as partes em ordem. As sete camadas abrem e fecham. */
export function FactorySchool() {
  // o idioma de agora: ao trocar, a aula redesenha
  useIdioma();
  // o índice fica aberto na lateral da tela larga e recolhido na estreita
  const [largo, setLargo] = useState(false);
  useEffect(() => {
    const tela = window.matchMedia("(min-width: 900px)");
    /** Acompanha a largura da janela. */
    const mede = () => setLargo(tela.matches);
    mede();
    tela.addEventListener("change", mede);
    return () => tela.removeEventListener("change", mede);
  }, []);
  useEffect(() => {
    /** Abre a parte citada no endereço. */
    const doEndereco = () => abre(window.location.hash.slice(1));
    doEndereco();
    window.addEventListener("hashchange", doEndereco);
    return () => window.removeEventListener("hashchange", doEndereco);
  }, []);
  const [ano, mes, dia] = DATA_AULA.split("-").map(Number);
  return (
    <div className="aula">
      <header>
        <h1>{tx(ROTULOS.nome)}</h1>
        <p className="aula-meta">
          <span>{tx(ROTULOS.versao, { versao: VERSAO_AULA })}</span>
          <span>{tx(ROTULOS.data)}: <time dateTime={DATA_AULA}>{new Date(ano!, mes! - 1, dia).toLocaleDateString(localAtual())}</time></span>
        </p>
        <p className="aula-pergunta">{tx(PERGUNTA)}</p>
      </header>
      <nav aria-label={tx(ROTULOS.indice)}>
        <details open={largo}>
          <summary>{tx(ROTULOS.indice)}</summary>
          <ul>
            {PARTES.map((p) => <li key={p.id}><a href={`#${p.id}`} onClick={() => abre(p.id)}>{tx(p.titulo)}</a></li>)}
          </ul>
        </details>
      </nav>
      <Percurso />
      {PARTES.map((p) => (
        <section key={p.id} id={p.id} aria-labelledby={`h-${p.id}`}>
          {p.camada === undefined && p.id !== PARTES[0]!.id ? (
            <>
              <h2 id={`h-${p.id}`}>{tx(p.titulo)}</h2>
              <Miolo parte={p} />
            </>
          ) : (
            <details open={p.camada === 1}>
              <summary><h2 id={`h-${p.id}`}>{p.camada !== undefined && `${p.camada}. `}{tx(p.titulo)}</h2></summary>
              <Miolo parte={p} />
            </details>
          )}
        </section>
      ))}
    </div>
  );
}
