"use client";
import { useParams } from "next/navigation";
import { type ReactNode, useEffect, useState } from "react";
import type { TraceDetalhe as Dados, Vinculo } from "@/server/traces";
import { dateTime, duration, int, usd } from "./format";
import { especialista, PapelSelo, projeto, tarefa } from "./Traces";

// valor sem dado diz "não registrado" (nunca vazio); os formatadores de format.ts dizem "sem dado"
const NAO = "não registrado";
const num = (n: number | null) => (n === null ? NAO : int(n));
const texto = (s: string | null) => s || NAO;
const quando = (iso: string | null) => (iso ? dateTime(iso) : NAO);
const tempo = (ms: number | null) => (ms === null ? NAO : duration(ms));
const dolares = (nano: number | null) => (nano === null ? NAO : usd(nano));
const vinculoTexto = (v: Vinculo) => `${v.name} · ${v.papel}`;

function Par({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <div data-testid="trace-par" className="trace-par">
      <dt>{rotulo}</dt>
      <dd>{valor}</dd>
    </div>
  );
}

function Grupo({ titulo, nota, children }: { titulo: string; nota?: string; children: ReactNode }) {
  return (
    <div data-testid="trace-grupo" className="trace-grupo">
      <h2>{titulo}</h2>
      <dl>{children}</dl>
      {nota && <p className="muted">{nota}</p>}
    </div>
  );
}

/** Quem é o agente, de que tarefa, quem o chamou e quem ele chamou. */
function Cabecalho({ d }: { d: Dados }) {
  const { trace: t, pai, filhos } = d;
  return (
    <>
      <h1>{t.name}</h1>
      <p className="trace-identidade">
        <PapelSelo papel={t.papel} />
        <span>{especialista(t)}</span>
      </p>
      <p className="muted">
        <span>{tarefa(t)}</span> · <span>{projeto(t)}</span>
      </p>
      <p>{pai ? <a href={`/traces/${pai.id}`}>{`Pai: ${vinculoTexto(pai)}`}</a> : "Sem pai"}</p>
      <div data-testid="trace-filhos" className="trace-filhos">
        <p>{`Filhos: ${filhos.length}`}</p>
        {filhos.length > 0 && (
          <ul>
            {filhos.map((f) => (
              <li key={f.id}>
                <a href={`/traces/${f.id}`}>{vinculoTexto(f)}</a>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}

/** As estatísticas da sessão em 5 grupos, na ordem: tempo, tokens, custo, modelo e atividade. */
function Estatisticas({ d }: { d: Dados }) {
  const { trace: t } = d;
  const b = t.tokensBy;
  // escrita de cache é a curta mais a longa; sem nenhuma das duas, não há dado
  const escrita = b.cacheWriteShort === null && b.cacheWriteLong === null ? null : (b.cacheWriteShort ?? 0) + (b.cacheWriteLong ?? 0);
  return (
    <section aria-label="Estatísticas" className="trace-estatisticas">
      <div className="trace-grupos">
        <Grupo titulo="Tempo">
          <Par rotulo="Início" valor={quando(t.startedAt)} />
          <Par rotulo="Fim" valor={quando(t.endedAt)} />
          <Par rotulo="Duração" valor={tempo(t.durationMs)} />
        </Grupo>
        <Grupo titulo="Tokens">
          <Par rotulo="Entrada" valor={num(b.input)} />
          <Par rotulo="Saída" valor={num(b.output)} />
          <Par rotulo="Escrita de cache" valor={num(escrita)} />
          <Par rotulo="Leitura de cache" valor={num(b.cacheRead)} />
          <Par rotulo="Total" valor={num(t.tokens)} />
        </Grupo>
        <Grupo titulo="Custo" nota="equivalente em API">
          <Par rotulo="Valor" valor={dolares(t.nanoUsd)} />
        </Grupo>
        <Grupo titulo="Modelo">
          <Par rotulo="Modelo" valor={texto(t.model)} />
          <Par rotulo="Esforço" valor={texto(t.effort)} />
          <Par rotulo="Temperatura" valor={t.temperature} />
        </Grupo>
        <Grupo titulo="Atividade">
          <Par rotulo="Turnos" valor={int(t.turnos)} />
          <Par rotulo="Chamadas ao modelo" valor={int(t.chamadas)} />
          <Par rotulo="Ferramentas" valor={int(t.tools)} />
          <Par rotulo="Erros" valor={int(t.errors)} />
          {t.contextoMax !== null && <Par rotulo="Contexto máximo" valor={int(t.contextoMax)} />}
        </Grupo>
      </div>
    </section>
  );
}

/** Página de um trace: cabeçalho (pai, filhos, tarefa) e estatísticas. Troca de id ou "Tentar de novo" refaz o pedido. */
export function TraceDetalhe() {
  const { id } = useParams<{ id: string }>();
  const [tentativa, setTentativa] = useState(0);
  // o resultado só vale para o id e a tentativa que o pediram: trocar de trace nunca mostra o anterior
  const [resultado, setResultado] = useState<{ chave: string; dados: Dados | null } | null>(null);
  const chave = `${id}#${tentativa}`;
  useEffect(() => {
    const pedido = new AbortController();
    const minha = `${id}#${tentativa}`;
    fetch(`/api/traces/${encodeURIComponent(id)}`, { signal: pedido.signal })
      .then(async (r) => (r.ok ? ((await r.json()) as Dados) : null))
      .catch(() => null)
      .then((dados) => {
        if (!pedido.signal.aborted) setResultado({ chave: minha, dados });
      });
    return () => pedido.abort();
  }, [id, tentativa]);
  // null: carregando; `dados` null: falha ou 404
  const atual = resultado?.chave === chave ? resultado : null;
  const dados = atual?.dados ?? null;
  return (
    <>
      <div className="trace-cab" data-testid="trace-cabecalho">
        <nav className="trace-voltar">
          <a className="ghost" href="/traces">← Traces</a>
          <a className="ghost" href={`/?run=${encodeURIComponent(id)}`}>Voltar à arquitetura</a>
        </nav>
        {dados ? <Cabecalho d={dados} /> : <h1>Trace</h1>}
      </div>
      {!atual && <p className="muted">Carregando…</p>}
      {atual && !dados && (
        <div className="trace-erro">
          <div role="alert">Não foi possível ler este trace.</div>
          <button type="button" onClick={() => setTentativa((n) => n + 1)}>
            Tentar de novo
          </button>
        </div>
      )}
      {dados && <Estatisticas d={dados} />}
    </>
  );
}
