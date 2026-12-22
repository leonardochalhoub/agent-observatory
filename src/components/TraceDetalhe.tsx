"use client";
import { useParams } from "next/navigation";
import { type KeyboardEvent, type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { IoMessage, Span, SpanIo } from "@/server/spans";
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

// ---- cascata dos spans da sessão (fica aqui: o contrato da folha só escreve neste arquivo e no CSS; extrair para TraceCascata.tsx depois) ----
const GRUPOS = [
  { chave: "modelo", titulo: "Modelo", kinds: ["modelo"], simbolo: "✦" },
  { chave: "ferramenta", titulo: "Ferramenta", kinds: ["ferramenta"], simbolo: "⚙" },
  { chave: "contexto", titulo: "Contexto", kinds: ["contexto"], simbolo: "▢" },
  { chave: "julgamento", titulo: "Julgamento e decisões", kinds: ["julgamento", "gate", "decisão"], simbolo: "◇" },
  { chave: "filho", titulo: "Filhos", kinds: ["agente"], simbolo: "◆" },
] as const;
const grupoDe = (s: Span) => GRUPOS.find((g) => (g.kinds as readonly string[]).includes(s.kind))!;
const PAGINA = 100;
const FILTRO_TIPOS = ["modelo", "ferramenta", "contexto", "filho", "julgamento"];

function inicial(spans: Span[]): string | null {
  const url = new URLSearchParams(window.location.search).get("span");
  if (url && spans.some((s) => s.id === url)) return url;
  const ordem = GRUPOS.flatMap((g) => spans.filter((s) => grupoDe(s) === g));
  return (ordem.find((s) => s.status === "erro") ?? ordem.find((s) => s.kind === "modelo") ?? ordem[0])?.id ?? null;
}

function Linha({ s, t0, total, selecionado, onSel, onKey }: { s: Span; t0: number; total: number; selecionado: boolean; onSel: () => void; onKey: (e: KeyboardEvent) => void }) {
  const g = grupoDe(s);
  const esq = s.startMs === null ? 0 : Math.min(100, Math.max(0, ((s.startMs - t0) / total) * 100));
  const larg = s.durationMs === null || s.startMs === null ? 0 : Math.min(100 - esq, (s.durationMs / total) * 100);
  return (
    <div
      role="treeitem"
      aria-selected={selecionado}
      tabIndex={selecionado ? 0 : -1}
      data-testid="span-linha"
      className={`span-linha span-${g.chave}${s.status === "erro" ? " span-erro" : ""}`}
      onClick={onSel}
      onKeyDown={onKey}
    >
      <span className="span-nome" title={s.name}>
        <span aria-hidden="true">{g.simbolo}</span> {s.name}
      </span>
      <span className="span-dur">
        {s.durationMs === null ? "duração não registrada" : duration(s.durationMs)}
        {s.status === "erro" && <span className="span-erro-txt"> ✕ erro</span>}
        {s.kind === "agente" && s.run !== undefined && (
          <>
            {" · "}
            <a href={`/traces/${s.run}`}>Abrir o trace</a>
          </>
        )}
      </span>
      <span data-testid="span-trilho" aria-hidden="true" className="span-trilho">
        <span data-testid="span-barra" className="span-barra" style={{ left: `${esq}%`, width: `${larg}%` }} />
      </span>
    </div>
  );
}

// ---- painel Entrada e Saída do span (fica aqui: o contrato da folha só escreve neste arquivo e no CSS; extrair para TraceIo.tsx depois) ----
const LIMITE_LINHAS = 40;
const LIMITE_CHARS = 4000;
const SEGREDO = /\[REDIGIDO:[^\]]*\]/g;
const VEREDITO: Record<string, string> = { UPHELD: "aceito", REFUTED: "refutado" };

/** Segredo redigido aparece como "[segredo removido]" em --muted; o resto segue literal (nós de texto, nunca innerHTML). */
function Literal({ texto }: { texto: string }) {
  const partes = texto.split(SEGREDO);
  return (
    <>
      {partes.map((p, i) => (
        <span key={i}>
          {p}
          {i < partes.length - 1 && <span className="io-segredo">[segredo removido]</span>}
        </span>
      ))}
    </>
  );
}

function formato(texto: string): { tipo: "codigo"; lang: string; corpo: string } | { tipo: "json"; corpo: string } | { tipo: "texto" } {
  const t = texto.trim();
  const cerca = /^```([^\n`]*)\n([\s\S]*?)\n?```$/.exec(t);
  if (cerca) return { tipo: "codigo", lang: cerca[1]!.trim(), corpo: cerca[2]! };
  if (t.startsWith("{") || t.startsWith("[")) {
    try {
      const v: unknown = JSON.parse(t);
      if (v !== null && typeof v === "object") return { tipo: "json", corpo: JSON.stringify(v, null, 2) };
    } catch {
      /* não é JSON: segue como texto */
    }
  }
  return { tipo: "texto" };
}

function Mensagem({ m, avisar }: { m: IoMessage; avisar: () => void }) {
  const [tudo, setTudo] = useState(false);
  const [fonte, setFonte] = useState(false);
  // a chamada de ferramenta fica literal (o JSON que o agente enviou, sem reformatar)
  const f = m.role === "tool_call" ? ({ tipo: "texto" } as const) : formato(m.text);
  const base = f.tipo === "texto" ? m.text : f.corpo;
  const longo = base.split("\n").length > LIMITE_LINHAS || base.length > LIMITE_CHARS;
  const mostrado = longo && !tudo ? base.split("\n").slice(0, LIMITE_LINHAS).join("\n").slice(0, LIMITE_CHARS) : base;
  const copiar = () => {
    void navigator.clipboard?.writeText(m.text).then(avisar, () => {});
  };
  return (
    <div className="io-msg">
      <div className="io-msg-cab">
        <strong data-testid="io-papel">{m.role}</strong>
        {m.name && m.name !== m.role && <span className="muted">{m.name}</span>}
        {f.tipo === "codigo" && f.lang && (
          <span data-testid="io-linguagem" className="muted">
            {f.lang}
          </span>
        )}
        <button type="button" className="ghost" onClick={copiar}>
          Copiar
        </button>
      </div>
      {f.tipo === "texto" ? (
        <div data-testid="io-texto" className="io-texto">
          <Literal texto={mostrado} />
        </div>
      ) : (
        <pre data-testid="io-texto" data-formato={f.tipo} className="io-texto io-mono">
          {mostrado}
        </pre>
      )}
      {longo && (
        <>
          <button type="button" className="ghost" aria-expanded={tudo} onClick={() => setTudo(true)}>
            Mostrar tudo
          </button>
          {tudo && (
            <button type="button" className="ghost" onClick={() => setTudo(false)}>
              Mostrar menos
            </button>
          )}
        </>
      )}
      {m.segredos > 0 && <p className="muted io-nota">{`${m.segredos} ${m.segredos === 1 ? "segredo removido" : "segredos removidos"} neste bloco`}</p>}
      {m.truncated && (
        <p data-testid="io-corte" className="io-corte">
          {`Cortado: mostrando os primeiros ${Math.round((m.cutAtBytes ?? 32768) / 1024)} KiB`}{" "}
          <button type="button" className="ghost" aria-expanded={fonte} onClick={() => setFonte((v) => !v)}>
            Ver a fonte
          </button>
          {fonte && (
            <code data-testid="io-fonte" className="io-mono">
              {m.fonte}
            </code>
          )}
        </p>
      )}
    </div>
  );
}

function Lado({ id, titulo, msgs, avisar }: { id: string; titulo: string; msgs: IoMessage[]; avisar: () => void }) {
  const [aberto, setAberto] = useState(true);
  return (
    <section data-testid={id} className="io-lado">
      <h3>
        <button type="button" aria-expanded={aberto} onClick={() => setAberto((v) => !v)}>
          {titulo}
        </button>
      </h3>
      {aberto && (msgs.length === 0 ? <p className="muted">Sem conteúdo registrado.</p> : msgs.map((m, i) => <Mensagem key={i} m={m} avisar={avisar} />))}
    </section>
  );
}

function PainelIo({ run, span }: { run: string; span: Span }) {
  const [tentativa, setTentativa] = useState(0);
  const [res, setRes] = useState<{ chave: string; io: SpanIo | null } | null>(null);
  const [aviso, setAviso] = useState("");
  const chave = `${run}/${span.id}#${tentativa}`;
  useEffect(() => {
    const pedido = new AbortController();
    const minha = `${run}/${span.id}#${tentativa}`;
    setAviso("");
    fetch(`/api/runs/${encodeURIComponent(run)}/spans/${encodeURIComponent(span.id)}/io`, { signal: pedido.signal })
      .then(async (r) => (r.ok ? ((await r.json()) as SpanIo) : null))
      .catch(() => null)
      .then((io) => {
        if (!pedido.signal.aborted) setRes({ chave: minha, io });
      });
    return () => pedido.abort();
  }, [run, span.id, tentativa]);
  const atual = res?.chave === chave ? res : null;
  const io = atual?.io ?? null;
  const avisar = () => setAviso("Copiado");
  const cab = [
    span.kind,
    span.name,
    span.durationMs === null ? null : duration(span.durationMs),
    span.tokens != null ? `${int(span.tokens)} tokens` : null,
    span.nanoUsd != null ? usd(span.nanoUsd) : null,
    span.model || null,
    span.effort ? `esforço ${span.effort}` : null,
  ].filter(Boolean);
  let corpo: ReactNode;
  if (!atual) corpo = <p className="muted">Carregando…</p>;
  else if (!io)
    corpo = (
      <div className="trace-erro">
        <div role="alert">Não foi possível ler a entrada e a saída deste span.</div>
        <button type="button" onClick={() => setTentativa((n) => n + 1)}>
          Tentar de novo
        </button>
      </div>
    );
  else if (io.semLigacao) corpo = <p>Sem ligação com a conversa registrada: a fonte não permite saber a entrada e a saída desta chamada.</p>;
  else
    corpo = (
      <>
        {io.kind === "julgamento" && io.veredito && (
          <p data-testid="io-veredito" className="io-veredito">{`${(io.veredito.verdict && VEREDITO[io.veredito.verdict]) ?? io.veredito.verdict} · ${io.veredito.judgeType}`}</p>
        )}
        <Lado id="io-entrada" titulo="Entrada" msgs={io.input} avisar={avisar} />
        <Lado id="io-saida" titulo="Saída" msgs={io.output} avisar={avisar} />
      </>
    );
  return (
    <aside role="region" aria-label="Entrada e saída" tabIndex={0} className="io-painel">
      <header className="io-cab">
        {cab.map((c, i) => (
          <span key={i} className={i === 0 ? "muted" : undefined}>
            {c}
          </span>
        ))}
      </header>
      <div aria-live="polite" className="io-aviso">
        {aviso}
      </div>
      {corpo}
    </aside>
  );
}

function Cascata({ id }: { id: string }) {
  const [tentativa, setTentativa] = useState(0);
  const [res, setRes] = useState<{ chave: string; spans: Span[] | null; t0: number; total: number } | null>(null);
  const [sel, setSel] = useState<string | null>(null);
  const [aberto, setAberto] = useState(true);
  const [fechados, setFechados] = useState<Record<string, boolean>>({});
  const [extra, setExtra] = useState<Record<string, number>>({});
  const [tipo, setTipo] = useState("");
  const [soErro, setSoErro] = useState(false);
  const [busca, setBusca] = useState("");
  const mover = useRef(false);
  const chave = `${id}#${tentativa}`;
  useEffect(() => {
    const pedido = new AbortController();
    fetch(`/api/runs/${encodeURIComponent(id)}/spans`, { signal: pedido.signal })
      .then(async (r) => (r.ok ? ((await r.json()) as { spans: Span[] }).spans : null))
      .catch(() => null)
      .then((todos) => {
        if (pedido.signal.aborted) return;
        const raiz = todos?.find((s) => s.depth === 0);
        const proprios = todos?.filter((s) => s.depth === 1) ?? null;
        const inicio = raiz?.startMs ?? Math.min(...(todos ?? []).map((s) => s.startMs ?? Infinity));
        const fim = Math.max(...(todos ?? []).map((s) => (s.startMs ?? 0) + (s.durationMs ?? 0)));
        const total = raiz?.durationMs ?? fim - inicio;
        setRes({ chave: `${id}#${tentativa}`, spans: proprios, t0: Number.isFinite(inicio) ? inicio : 0, total: total > 0 ? total : 1 });
        // com ?span= na URL o foco vai à linha escolhida, para as setas funcionarem após recarregar
        if (new URLSearchParams(window.location.search).has("span")) mover.current = true;
        setSel(proprios ? inicial(proprios) : null);
      });
    return () => pedido.abort();
  }, [id, tentativa]);
  // layout effect: o foco já está na linha quando a seleção aparece (setas logo após recarregar)
  useLayoutEffect(() => {
    if (!mover.current) return;
    mover.current = false;
    document.querySelector<HTMLElement>('[data-testid="span-linha"][aria-selected="true"]')?.focus();
  }, [sel]);
  useEffect(() => {
    if (!aberto) return;
    const esc = (e: globalThis.KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setAberto(false);
      document.querySelector<HTMLElement>('[data-testid="span-linha"][aria-selected="true"]')?.focus();
    };
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [aberto]);

  const atual = res?.chave === chave ? res : null;
  const spans = atual?.spans ?? null;
  let corpo: ReactNode;
  if (!atual) corpo = <p className="muted">Carregando…</p>;
  else if (!spans)
    corpo = (
      <div className="trace-erro">
        <div role="alert">Não foi possível ler os spans deste trace.</div>
        <button type="button" onClick={() => setTentativa((n) => n + 1)}>
          Tentar de novo
        </button>
      </div>
    );
  else if (spans.length === 0) corpo = <p className="muted">Esta sessão não tem spans.</p>;
  else {
    const q = busca.trim().toLowerCase();
    const passa = (s: Span) => (!tipo || grupoDe(s).chave === tipo) && (!soErro || s.status === "erro") && (!q || s.name.toLowerCase().includes(q));
    const filtrados = spans.filter(passa);
    const grupos = GRUPOS.map((g) => ({ g, itens: filtrados.filter((s) => grupoDe(s) === g) })).filter((x) => x.itens.length > 0);
    const visiveis = grupos.flatMap(({ g, itens }) => (fechados[g.chave] ? [] : itens.slice(0, PAGINA + (extra[g.chave] ?? 0))));
    const escolher = (sid: string) => {
      setSel(sid);
      setAberto(true);
      window.history.replaceState(null, "", `${window.location.pathname}?span=${encodeURIComponent(sid)}`);
    };
    const tecla = (e: KeyboardEvent, sid: string) => {
      if (e.key === "Enter") {
        e.preventDefault();
        escolher(sid);
      } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        const alvo = visiveis[visiveis.findIndex((s) => s.id === sid) + (e.key === "ArrowDown" ? 1 : -1)];
        if (alvo) {
          mover.current = true;
          escolher(alvo.id);
        }
      }
    };
    corpo = (
      <>
        <div className="traces-filtros">
          <label htmlFor="span-tipo">Tipo</label>
          <select id="span-tipo" value={tipo} onChange={(e) => setTipo(e.target.value)}>
            <option value="">Todos os tipos</option>
            {FILTRO_TIPOS.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
          <label>
            <input type="checkbox" checked={soErro} onChange={(e) => setSoErro(e.target.checked)} /> Só com erro
          </label>
          <label htmlFor="span-busca">Buscar</label>
          <input id="span-busca" type="search" value={busca} onChange={(e) => setBusca(e.target.value)} />
          <span data-testid="span-contador" className="muted">{`${filtrados.length} de ${spans.length} spans`}</span>
        </div>
        <div data-testid="span-regua" aria-hidden="true" className="span-regua">
          {[0, 0.25, 0.5, 0.75, 1].map((f) => (
            <span key={f}>{duration(atual.total * f)}</span>
          ))}
        </div>
        {grupos.map(({ g, itens }) => {
          const aberto = !fechados[g.chave];
          const ms = itens.reduce((a, s) => a + (s.durationMs ?? 0), 0);
          const custos = itens.filter((s) => s.nanoUsd != null);
          const resumo = `${itens.length} spans · ${duration(ms)}${custos.length ? ` · ${usd(custos.reduce((a, s) => a + (s.nanoUsd ?? 0), 0))}` : ""}`;
          const mostrados = itens.slice(0, PAGINA + (extra[g.chave] ?? 0));
          const restantes = itens.length - mostrados.length;
          return (
            <div key={g.chave} className="span-bloco">
              <button type="button" data-testid="span-grupo" aria-expanded={aberto} className="span-grupo" onClick={() => setFechados((f) => ({ ...f, [g.chave]: aberto }))}>
                <strong>{g.titulo}</strong> <span className="muted">{resumo}</span>
              </button>
              {aberto && (
                <>
                  <div role="tree" aria-label={g.titulo} className="span-arvore">
                    {mostrados.map((s) => (
                      <Linha key={s.id} s={s} t0={atual.t0} total={atual.total} selecionado={s.id === sel} onSel={() => escolher(s.id)} onKey={(e) => tecla(e, s.id)} />
                    ))}
                  </div>
                  {restantes > 0 && (
                    <button type="button" className="ghost" onClick={() => setExtra((x) => ({ ...x, [g.chave]: (x[g.chave] ?? 0) + PAGINA }))}>
                      {`Mostrar mais (${restantes} restantes)`}
                    </button>
                  )}
                </>
              )}
            </div>
          );
        })}
      </>
    );
  }
  const aberta = aberto ? spans?.find((s) => s.id === sel) : undefined;
  return (
    <div className="trace-corpo">
      <section aria-label="Cascata de spans" className="trace-cascata">
        <h2>Cascata de spans</h2>
        {corpo}
      </section>
      {aberta && <PainelIo run={id} span={aberta} />}
    </div>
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
      {dados && <Cascata id={id} />}
    </>
  );
}
