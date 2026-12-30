"use client";
import "./factory-school.css";
import { useEffect } from "react";
import { useIdioma } from "./Idioma";
import { CASOS, CREDITOS, DATA_AULA, METRICAS, PARTES, PERCURSO, PERGUNTA, ROTULOS, VERSAO_AULA, type Parte } from "@/lib/factory-school";
import { localAtual, t, type Chave } from "@/lib/idioma";

/** Texto da aula na língua de agora: o português dos dados é a chave do catálogo. */
const tx = (texto: string, valores?: Record<string, string>) => t(texto as Chave, valores);
/** Número com a pontuação da língua de agora. */
const numero = (n: number) => n.toLocaleString(localAtual(), { maximumFractionDigits: 2 });
/** As colunas numéricas da tabela de métricas, na ordem em que aparecem. */
const COLUNAS = ["ciclos", "folhas", "aceitos", "mediana", "p90", "p99"] as const;

/** Abre a parte que recolhe, quando o endereço ou o índice aponta para ela. */
const abre = (id: string) => document.getElementById(id)?.querySelector("details")?.setAttribute("open", "");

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
                <th scope="row">{l.factory}</th>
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
      {parte.id === "onde-a-pessoa-intervem" && <Casos />}
      {parte.id === "metricas" && <Metricas />}
      {parte.id === "creditos" && <p>{tx(CREDITOS.texto)} <a href={CREDITOS.url} rel="noreferrer">{CREDITOS.nome}</a></p>}
      {parte.evidencia && <p><strong>{tx(ROTULOS.evidencia)}:</strong> {tx(parte.evidencia)}</p>}
    </>
  );
}

/** A aula Factory School: versão e data, índice, percurso e as partes em ordem. As sete camadas abrem e fecham. */
export function FactorySchool() {
  // o idioma de agora: ao trocar, a aula redesenha
  useIdioma();
  useEffect(() => {
    /** Abre a parte citada no endereço. */
    const doEndereco = () => abre(window.location.hash.slice(1));
    doEndereco();
    window.addEventListener("hashchange", doEndereco);
    return () => window.removeEventListener("hashchange", doEndereco);
  }, []);
  return (
    <div className="aula">
      <header>
        <h1>{tx(ROTULOS.nome)}</h1>
        <p>{tx(ROTULOS.versao, { versao: VERSAO_AULA })}</p>
        <p>{tx(ROTULOS.data)}: <time dateTime={DATA_AULA}>{new Date(`${DATA_AULA}T12:00:00Z`).toLocaleDateString(localAtual(), { timeZone: "UTC" })}</time></p>
        <p>{tx(PERGUNTA)}</p>
      </header>
      <nav aria-labelledby="h-indice">
        <h2 id="h-indice">{tx(ROTULOS.indice)}</h2>
        <ul>
          {PARTES.map((p) => <li key={p.id}><a href={`#${p.id}`} onClick={() => abre(p.id)}>{tx(p.titulo)}</a></li>)}
        </ul>
      </nav>
      <section aria-labelledby="h-percurso">
        <h2 id="h-percurso">{tx(ROTULOS.percurso)}</h2>
        <ol>
          {PERCURSO.map((p) => <li key={p.id}>{tx(p.rotulo)}</li>)}
        </ol>
      </section>
      {PARTES.map((p) => (
        <section key={p.id} id={p.id} aria-labelledby={`h-${p.id}`}>
          {p.camada === undefined ? (
            <>
              <h2 id={`h-${p.id}`}>{tx(p.titulo)}</h2>
              <Miolo parte={p} />
            </>
          ) : (
            <details open={p.camada === 1}>
              <summary><h2 id={`h-${p.id}`}>{p.camada}. {tx(p.titulo)}</h2></summary>
              <Miolo parte={p} />
            </details>
          )}
        </section>
      ))}
    </div>
  );
}
