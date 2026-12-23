"use client";
import { useParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Detail, type Abrir } from "@/components/Detail";
import { dateTime, duration, NO_DATA, usd } from "@/components/format";
import { Estado } from "@/components/Estado";
import { Graph } from "@/components/Graph";
import { ICONE_ESTADO } from "@/lib/estado";
import type { Arquitetura, DespachoArquitetura } from "@/server/tarefas";

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;
/** Tokens abreviados pt-BR com 3 algarismos ("1,5 mi"): a mesma conta de `Tarefas.tsx`, que não exporta a função. */
const compacto = (n: number) => n.toLocaleString("pt-BR", { notation: "compact", maximumSignificantDigits: 3 });

type Carga = { estado: "carregando" } | { estado: "falhou" } | { estado: "nao-achada" } | { estado: "ok"; dados: Arquitetura };

/**
 * Arquitetura da tarefa. Não usa `useBusca`: ele trata 404 como falha e pede de novo a cada 2 s,
 * e aqui 404 é "Tarefa não encontrada", sem nova tentativa.
 */
function useArquitetura(numero: string): { carga: Carga; tentar: () => void } {
  const [carga, setCarga] = useState<Carga>({ estado: "carregando" });
  const [tentativa, setTentativa] = useState(0);
  useEffect(() => {
    const pedido = new AbortController();
    setCarga({ estado: "carregando" });
    fetch(`/api/tarefas/${encodeURIComponent(numero)}`, { signal: pedido.signal })
      .then(async (r) => {
        if (r.status === 404) setCarga({ estado: "nao-achada" });
        else if (!r.ok) throw new Error(String(r.status));
        else setCarga({ estado: "ok", dados: (await r.json()) as Arquitetura });
      })
      .catch(() => {
        if (!pedido.signal.aborted) setCarga({ estado: "falhou" });
      });
    return () => pedido.abort();
  }, [numero, tentativa]);
  return { carga, tentar: () => setTentativa((n) => n + 1) };
}

/**
 * Estado do despacho em texto (nunca só cor); o símbolo é decorativo. Com sessão, é o estado da caixa do supervisor,
 * com o motivo embaixo. Sem sessão, a regra do Orca; estado fora da lista vai como veio.
 */
function estadoDo(d: DespachoArquitetura): { simbolo: string; rotulo: string; motivo: string | null } {
  if (d.estadoAgente) return { simbolo: ICONE_ESTADO[d.estadoAgente.codigo], rotulo: d.estadoAgente.texto, motivo: d.estadoAgente.motivo };
  if (d.parado) return { simbolo: "⏸", rotulo: "Parado", motivo: null };
  if (d.estado === "failed") return { simbolo: "✕", rotulo: "Falhou", motivo: null };
  if (d.estado === "completed" || d.estado === "done") return { simbolo: "✓", rotulo: "Concluído", motivo: null };
  if (d.estado === "running" || d.estado === "in_progress" || d.estado === "working") return { simbolo: "▶", rotulo: "Em andamento", motivo: null };
  return { simbolo: "", rotulo: d.estado ?? NO_DATA, motivo: null };
}

/** Quanto tempo o despacho parado está assim, a partir do último evento; sem evento, diz só que está parado. */
function paradoHa(ultimoEvento: string | null): string {
  if (!ultimoEvento) return "parado (sem evento registrado)";
  return `parado há ${duration(Date.now() - Date.parse(ultimoEvento))} (último evento em ${dateTime(ultimoEvento)})`;
}

type Detalhe = { run: string; agente: string; voltar: HTMLElement; vez: number };

/** Um contêiner por despacho: o grafo da execução do supervisor (o mesmo da aba Arquitetura), com o total e o que o despacho fez. */
function Despacho({ d, n, abrir, detalhe }: { d: DespachoArquitetura; n: number; abrir: (run: string) => Abrir; detalhe: Detalhe | null }) {
  const secao = useRef<HTMLElement>(null);
  const run = d.supervisor === null ? null : String(d.supervisor);
  const estado = estadoDo(d);
  // a raiz da execução não mostra "Abrir o trace" no Detail (ela já é a execução); aqui a página da tarefa põe o link, uma vez
  const traceDaRaiz = run !== null && detalhe !== null && detalhe.run === run && detalhe.agente === run;
  // no celular o grafo nasce fechado, e o botão "Abrir o grafo" só existe depois que a lista da execução chega: o observador
  // abre o grafo assim que o botão aparece (uma vez, depois desconecta); na página da tarefa o grafo é o conteúdo
  useEffect(() => {
    if (!matchMedia("(max-width: 899px)").matches || !secao.current) return;
    const el = secao.current;
    const abreGrafo = () => {
      const botao = el.querySelector<HTMLButtonElement>(".abrir-grafo");
      if (!botao || botao.getAttribute("aria-expanded") !== "false") return false;
      botao.click();
      return true;
    };
    if (abreGrafo()) return;
    const observador = new MutationObserver(() => {
      if (abreGrafo()) observador.disconnect();
    });
    observador.observe(el, { childList: true, subtree: true });
    return () => observador.disconnect();
  }, []);
  return (
    <section ref={secao} data-testid="despacho" className={d.parado ? "despacho despacho-parado" : "despacho"}>
      <h2>{`Despacho ${n} · ${d.titulo}`}</h2>
      <p data-testid="despacho-estado">
        {estado.simbolo && <span aria-hidden="true">{estado.simbolo} </span>}
        {estado.rotulo}
      </p>
      {estado.motivo && <p data-testid="despacho-motivo">{estado.motivo}</p>}
      {run !== null && <p data-testid="despacho-total">{usd(d.total.nanoUsd, d.total.missing)}</p>}
      {d.parado && <p data-testid="despacho-parado-ha">{paradoHa(d.ultimoEvento)}</p>}
      {traceDaRaiz && (
        <p>
          <a data-testid="abrir-trace" href={`/?run=${run}`}>
            Abrir o trace
          </a>
        </p>
      )}
      {run === null ? (
        <p className="muted">sem sessão registrada</p>
      ) : (
        <Graph run={run} abrir={abrir(run)} agente={detalhe?.run === run ? detalhe.agente : null} />
      )}
    </section>
  );
}

export default function Page() {
  const { numero } = useParams<{ numero: string }>();
  const { carga, tentar } = useArquitetura(numero);
  // um só detalhe aberto na página: o contêiner do grafo grava a execução dele (`run`) e a vez soma a cada abertura
  const [detalhe, setDetalhe] = useState<Detalhe | null>(null);
  const abrirDe = (run: string): Abrir => (agente, voltar) => setDetalhe((prev) => ({ run, agente, voltar, vez: (prev?.vez ?? 0) + 1 }));

  if (carga.estado === "carregando") return <main><Estado tipo="carregando" /></main>;
  if (carga.estado === "nao-achada")
    return (
      <main>
        <div data-testid="tarefa-nao-achada">
          <Estado tipo="vazio" texto="Tarefa não encontrada" acao={{ rotulo: "Voltar às tarefas", href: "/tarefas" }} />
        </div>
      </main>
    );
  if (carga.estado === "falhou") return <main><Estado tipo="erro" acao={{ rotulo: "Tentar de novo", onClick: tentar }} /></main>;

  const { tarefa: t, despachos } = carga.dados;
  const execucoes = despachos.flatMap((d) => (d.supervisor === null ? [] : [{ run: d.supervisor, titulo: d.titulo }]));
  const tokens = t.total.tokens.total;
  return (
    <main>
      <a className="ghost" href="/tarefas">← Tarefas</a>
      <div className={detalhe ? "tarefa-corpo com-detalhe" : "tarefa-corpo"}>
        <div className="tarefa-centro">
          <h1>{t.titulo}</h1>
          <p data-testid="tarefa-resumo" className={t.resumo?.trim() ? undefined : "muted"}>
            {t.resumo?.trim() ? t.resumo : "Sem resumo"}
          </p>
          <section data-testid="tarefa-pedido">
            <h2>Pedido do dono</h2>
            <p>{t.titulo}</p>
          </section>
          <p data-testid="tarefa-bot">{`${t.bot} · ${plural(despachos.length, "despacho", "despachos")} · sessão compartilhada entre tarefas`}</p>
          <p data-testid="tarefa-total">
            {`Total da tarefa: ${usd(t.total.nanoUsd, t.total.missing)} · ${tokens === null ? NO_DATA : `${compacto(tokens)} tokens`} · ${duration(t.total.durationMs)} (inclui despachos parados)`}
          </p>
          {despachos.map((d, i) => (
            <Despacho key={d.ref} d={d} n={i + 1} abrir={abrirDe} detalhe={detalhe} />
          ))}
          <section data-testid="tarefa-execucoes">
            <h2>Execuções desta tarefa</h2>
            <ul>
              {execucoes.map((e) => (
                <li key={e.run}>
                  <a href={`/?run=${e.run}`}>{e.titulo}</a>
                </li>
              ))}
            </ul>
          </section>
        </div>
        {detalhe && (
          <Detail
            run={detalhe.run}
            agente={detalhe.agente}
            vez={detalhe.vez}
            onClose={() => {
              detalhe.voltar.focus();
              setDetalhe(null);
            }}
          />
        )}
      </div>
    </main>
  );
}
