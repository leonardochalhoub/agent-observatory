"use client";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { Papel, SortKey, TracePage, TraceRow } from "@/server/traces";
import { dataCurta, duration, int, STATUS, usd } from "./format";

const PAGINA = 30;
type Ordem = { sort: SortKey; dir: "asc" | "desc" };
const PADRAO: Ordem = { sort: "inicio", dir: "desc" };

/** Colunas na ordem do Designer. Só as com `chave` ordenam (o `sort` da API); `num` alinha à direita. */
const COLUNAS: { rotulo: string; chave?: SortKey; num?: true }[] = [
  { rotulo: "Agente", chave: "nome" },
  { rotulo: "Tarefa / Projeto" },
  { rotulo: "Modelo · esforço" },
  { rotulo: "Início", chave: "inicio" },
  { rotulo: "Duração", chave: "duracao", num: true },
  { rotulo: "Tokens", chave: "tokens", num: true },
  { rotulo: "Custo", chave: "custo", num: true },
  { rotulo: "Spans", chave: "spans", num: true },
  { rotulo: "Ferramentas", chave: "ferramentas", num: true },
  { rotulo: "Erros", chave: "erros", num: true },
  { rotulo: "Estado" },
];

// o símbolo é decorativo: o papel sai sempre em texto (nunca só o ícone)
const SIMBOLO: Partial<Record<Papel, string>> = { supervisor: "✦", worker: "⚙", "sub-worker": "⚙", juiz: "⚖" };

const modelo = (t: TraceRow) => `${t.model ?? "modelo não registrado"} · ${t.effort ?? "sem esforço"}`;
const especialista = (t: TraceRow) => (t.especialista ? `especialista: ${t.especialista}` : "sem especialista");

function PapelSelo({ papel }: { papel: Papel }) {
  return (
    <span className="trace-papel">
      <span aria-hidden="true">{SIMBOLO[papel] ? `${SIMBOLO[papel]} ` : ""}</span>
      <span data-testid="trace-papel">{papel}</span>
    </span>
  );
}

function Linha({ t }: { t: TraceRow }) {
  const router = useRouter();
  const abre = `/traces/${t.id}`;
  return (
    <tr
      data-testid="trace-linha"
      onClick={(e) => {
        // o link do nome já navega; o clique no resto da linha leva ao mesmo lugar
        if ((e.target as HTMLElement).closest("a")) return;
        router.push(abre);
      }}
    >
      <td>
        <a href={abre} className="trace-nome">
          {t.name}
        </a>
        <div>
          <PapelSelo papel={t.papel} />
        </div>
        <div className="muted">{especialista(t)}</div>
      </td>
      <td>{t.project}</td>
      <td>{modelo(t)}</td>
      <td>{dataCurta(t.startedAt)}</td>
      <td className="num">{duration(t.durationMs)}</td>
      <td className="num" data-testid="trace-tokens" title={int(t.tokens)}>
        {int(t.tokens)}
      </td>
      <td className="num">{usd(t.nanoUsd)}</td>
      <td className="num">{t.spans}</td>
      <td className="num">{t.tools}</td>
      <td className="num" data-testid="trace-erros">
        {t.errors > 0 ? `✕ ${t.errors}` : "0"}
      </td>
      <td>{STATUS[t.status] ?? t.status}</td>
    </tr>
  );
}

/** Mesmos números da linha, em cartão, para a tela de 390 px (a tabela some abaixo de 600 px). */
function Cartao({ t }: { t: TraceRow }) {
  return (
    <li>
      <a data-testid="trace-cartao" className="trace-cartao" href={`/traces/${t.id}`}>
        <strong>{t.name}</strong>
        <PapelSelo papel={t.papel} />
        <span className="muted">{especialista(t)}</span>
        <span className="muted">{modelo(t)}</span>
        <span className="trace-cartao-numeros">
          <span>{duration(t.durationMs)}</span>
          <span>{`${int(t.tokens)} tokens`}</span>
          <span>{usd(t.nanoUsd)}</span>
          <span>{`${t.spans} spans`}</span>
        </span>
      </a>
    </li>
  );
}

/** Aba Traces: uma linha por agente (supervisor, worker, sub-worker, juiz), ordenável, 30 por vez. */
export function Traces() {
  const [ordem, setOrdem] = useState<Ordem>(PADRAO);
  const chave = `${ordem.sort}:${ordem.dir}`;
  // as linhas da lista são de uma ordem só; `chave` diz de qual. Enquanto a ordem nova não chega, a tela fica vazia.
  const [lista, setLista] = useState<{ chave: string; count: number; rows: TraceRow[] }>({ chave: "", count: 0, rows: [] });
  const pendente = useRef<AbortController | null>(null);

  // offset 0 troca a lista; offset > 0 soma. Um pedido novo cancela o anterior, então resposta atrasada não entra na ordem errada.
  const buscar = (o: Ordem, offset: number) => {
    pendente.current?.abort();
    const pedido = new AbortController();
    pendente.current = pedido;
    const k = `${o.sort}:${o.dir}`;
    const query = new URLSearchParams({ sort: o.sort, dir: o.dir, limit: String(PAGINA), offset: String(offset) });
    fetch(`/api/traces?${query}`, { signal: pedido.signal })
      .then(async (r) => {
        if (!r.ok) throw new Error(String(r.status));
        const p = (await r.json()) as TracePage;
        if (pedido.signal.aborted) return;
        setLista((atual) => ({ chave: k, count: p.count, rows: offset > 0 ? [...atual.rows, ...p.rows] : p.rows }));
      })
      .catch(() => {
        // sem dado: a tabela fica vazia e o contador diz "0 de 0 traces"; a página não quebra
        if (!pedido.signal.aborted && offset === 0) setLista({ chave: k, count: 0, rows: [] });
      });
  };

  // a busca depende só da ordem (`buscar` é recriada a cada render, mas o resultado é o mesmo)
  useEffect(() => {
    buscar(ordem, 0);
    return () => pendente.current?.abort();
  }, [ordem]);

  const pronto = lista.chave === chave;
  const linhas = pronto ? lista.rows : [];
  const restam = pronto ? lista.count - linhas.length : 0;
  const ordenar = (sort: SortKey) =>
    setOrdem((o) => (o.sort === sort ? { sort, dir: o.dir === "desc" ? "asc" : "desc" } : { sort, dir: "desc" }));

  return (
    <>
      <p className="muted" data-testid="traces-contador">
        {pronto ? `${linhas.length} de ${lista.count} traces` : ""}
      </p>
      <div className="traces-tabela">
        <table aria-label="Traces" aria-busy={!pronto}>
          <thead>
            <tr>
              {COLUNAS.map((c) => {
                if (!c.chave) return <th key={c.rotulo} scope="col" className={c.num ? "num" : undefined}>{c.rotulo}</th>;
                const ativa = ordem.sort === c.chave;
                return (
                  <th
                    key={c.rotulo}
                    scope="col"
                    className={c.num ? "num" : undefined}
                    aria-sort={ativa ? (ordem.dir === "desc" ? "descending" : "ascending") : undefined}
                  >
                    <button type="button" className="ghost" onClick={() => ordenar(c.chave!)}>
                      {c.rotulo}
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {linhas.map((t) => (
              <Linha key={t.id} t={t} />
            ))}
          </tbody>
        </table>
      </div>
      <ul className="traces-cartoes">
        {linhas.map((t) => (
          <Cartao key={t.id} t={t} />
        ))}
      </ul>
      {restam > 0 && (
        <button type="button" onClick={() => buscar(ordem, linhas.length)}>
          {`Mostrar mais ${Math.min(PAGINA, restam)}`}
        </button>
      )}
    </>
  );
}

/** Página de um trace: o nome do agente e os links de volta. O resto da página é de outra folha. */
export function TraceId() {
  const { id } = useParams<{ id: string }>();
  // undefined: carregando; null: não achado (sem `run.name`, ou falha)
  const [nome, setNome] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    const pedido = new AbortController();
    setNome(undefined);
    fetch(`/api/runs/${encodeURIComponent(id)}`, { signal: pedido.signal })
      .then(async (r) => {
        if (!r.ok) return null;
        const corpo = (await r.json()) as { run?: { name?: string } };
        return corpo.run?.name || null;
      })
      .then((n) => {
        if (!pedido.signal.aborted) setNome(n);
      })
      .catch(() => {
        if (!pedido.signal.aborted) setNome(null);
      });
    return () => pedido.abort();
  }, [id]);
  return (
    <>
      <nav className="trace-voltar">
        <a className="ghost" href="/traces">← Traces</a>
        <a className="ghost" href={`/?run=${encodeURIComponent(id)}`}>Voltar à arquitetura</a>
      </nav>
      <h1>{nome === undefined ? "Carregando…" : (nome ?? "trace não encontrado")}</h1>
    </>
  );
}
