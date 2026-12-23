"use client";
import { useParams, useSearchParams } from "next/navigation";
import { Fragment, type KeyboardEvent, type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { IoMessage, Span, SpanIo } from "@/server/spans";
import type { TraceDetalhe as Dados, Vinculo } from "@/server/traces";
import { dateTime, duration, int, usd } from "./format";
import { useCaminho } from "./Caminho";
import { especialista, PapelSelo, projeto, tarefa } from "./Traces";

// valor sem dado diz "não registrado" (nunca vazio); os formatadores de format.ts dizem "sem dado"
const NAO = "não registrado";
const num = (n: number | null) => (n === null ? NAO : int(n));
const texto = (s: string | null) => s || NAO;
const quando = (iso: string | null) => (iso ? dateTime(iso) : NAO);
const tempo = (ms: number | null) => (ms === null ? NAO : duration(ms));
const dolares = (nano: number | null) => (nano === null ? NAO : usd(nano));
// o chip mostra até 3 casas a partir de 1 centavo (≈ US$ 0,012); abaixo disso vale a regra de usd()
const custoChip = (nano: number) => (nano >= 1e7 ? `≈ US$ ${(nano / 1e9).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 3 })}` : usd(nano));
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

type Topo = { id: string; filhosAberto: boolean; alternarFilhos: () => void; maisAberto: boolean; alternarMais: () => void };

/** Cabeçalho compacto: voltar, título, papel e tarefa, faixa de números e o modelo. Os filhos e as estatísticas completas ficam atrás de botões. */
function Cabecalho({ d, id, filhosAberto, alternarFilhos, maisAberto, alternarMais }: Topo & { d: Dados }) {
  const { trace: t, pai, filhos } = d;
  return (
    <>
      <nav className="trace-voltar">
        <a className="ghost" href="/traces">← Traces</a>
        <a className="ghost" href={`/?run=${encodeURIComponent(id)}`}>Voltar à arquitetura</a>
        <span className="trace-botoes">
          <button type="button" className="ghost" aria-expanded={filhosAberto} onClick={alternarFilhos}>{`Filhos (${filhos.length})`}</button>
          <button type="button" className="ghost" aria-expanded={maisAberto} onClick={alternarMais}>Mais detalhes</button>
        </span>
        {filhosAberto && (
          <div data-testid="trace-filhos" className="trace-filhos">
            {filhos.length === 0 ? (
              <p>Este trace não tem filhos.</p>
            ) : (
              <ul>
                {filhos.map((f) => (
                  <li key={f.id}>
                    <a href={`/traces/${f.id}`}>{vinculoTexto(f)}</a>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </nav>
      <h1>{t.name}</h1>
      <p className="trace-meta">
        <PapelSelo papel={t.papel} />
        <span>{especialista(t)}</span>
        <span>{tarefa(t)}</span>
        <span>{projeto(t)}</span>
        {pai ? <a href={`/traces/${pai.id}`}>{`Pai: ${vinculoTexto(pai)}`}</a> : <span>Sem pai</span>}
      </p>
      <Faixa t={t} />
    </>
  );
}

function Chip({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <div data-testid="trace-chip" className="trace-chip">
      <span className="trace-chip-rotulo">{rotulo}</span>
      <span className="trace-chip-valor">{children}</span>
    </div>
  );
}

/** Os 5 números que mais importam, sempre à vista, e o modelo com a temperatura. */
function Faixa({ t }: { t: Dados["trace"] }) {
  return (
    <div data-testid="trace-faixa" className="trace-faixa">
      <Chip rotulo="Duração">{tempo(t.durationMs)}</Chip>
      <Chip rotulo="Custo">{t.nanoUsd === null ? NAO : custoChip(t.nanoUsd)}</Chip>
      <Chip rotulo="Tokens">{num(t.tokens)}</Chip>
      <Chip rotulo="Spans">
        {int(t.spans)} <small>{`${int(t.tools)} ${t.tools === 1 ? "ferramenta" : "ferramentas"}`}</small>
      </Chip>
      <Chip rotulo="Erros">{`${int(t.errors)} ${t.errors === 1 ? "erro" : "erros"}`}</Chip>
      <p data-testid="trace-modelo" className="trace-modelo">{`${texto(t.model)} · ${texto(t.effort)} · temperatura ${t.temperature}`}</p>
    </div>
  );
}

/** As estatísticas da sessão em 5 grupos, na ordem: tempo, tokens, custo, modelo e atividade. */
function Estatisticas({ d }: { d: Dados }) {
  const { trace: t } = d;
  const b = t.tokensBy;
  // escrita de cache é a curta mais a longa; sem nenhuma das duas, não há dado
  const escrita = b.cacheWriteShort === null && b.cacheWriteLong === null ? null : (b.cacheWriteShort ?? 0) + (b.cacheWriteLong ?? 0);
  return (
    <section aria-label="Estatísticas" className="trace-estatisticas" tabIndex={0}>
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

// B-5: candidatos na ordem de hoje (erro primeiro, depois o primeiro modelo, depois a ordem do grupo), até 10
const CANDIDATOS = 10;
function candidatos(spans: Span[]): Span[] {
  const ordem = GRUPOS.flatMap((g) => spans.filter((s) => grupoDe(s) === g));
  const lista = [ordem.find((s) => s.status === "erro"), ordem.find((s) => s.kind === "modelo"), ...ordem].filter((s): s is Span => !!s);
  return lista.filter((s, i) => lista.indexOf(s) === i).slice(0, CANDIDATOS);
}

/** O primeiro candidato com Entrada ou Saída; sem nenhum, o primeiro candidato. */
async function primeiroComConteudo(run: string, spans: Span[], signal: AbortSignal): Promise<string | null> {
  const lista = candidatos(spans);
  const ios = await Promise.all(
    lista.map((s) =>
      fetch(`/api/runs/${encodeURIComponent(run)}/spans/${encodeURIComponent(s.id)}/io`, { signal })
        .then(async (r) => (r.ok ? ((await r.json()) as SpanIo) : null))
        .catch(() => null),
    ),
  );
  const i = ios.findIndex((io) => !!io && !io.semLigacao && (io.input.length > 0 || io.output.length > 0));
  return (lista[i >= 0 ? i : 0] ?? null)?.id ?? null;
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

/** Segredo redigido aparece como "[segredo removido]" em --muted; o resto segue literal (nós de texto, nunca HTML cru). */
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

// regra 2: a system vem recolhida numa linha; as mensagens que não são system, exceto as 2 últimas, ficam num grupo "N mensagens anteriores"
function Lado({ id, titulo, msgs, avisar, aberto, alternar }: { id: string; titulo: string; msgs: IoMessage[]; avisar: () => void; aberto: boolean; alternar: () => void }) {
  const [grupo, setGrupo] = useState(false);
  const [sistemas, setSistemas] = useState<Record<number, boolean>>({});
  const naoSistema = msgs.flatMap((m, i) => (m.role === "system" ? [] : [i]));
  const anteriores = naoSistema.slice(0, Math.max(0, naoSistema.length - 2));
  const colapsavel = anteriores.length > 0 || msgs.some((m) => m.role === "system");
  const conteudo = msgs.map((m, i) => {
    if (m.role === "system")
      return (
        <Fragment key={i}>
          <button type="button" data-testid="io-linha-recolhida" className="io-recolhida" aria-expanded={!!sistemas[i]} onClick={() => setSistemas((s) => ({ ...s, [i]: !s[i] }))}>
            {`${m.role} · ${int(m.text.length)} caracteres · ${m.text.replace(/\s+/g, " ").slice(0, 100)}`}
          </button>
          {sistemas[i] && <Mensagem m={m} avisar={avisar} />}
        </Fragment>
      );
    if (!anteriores.includes(i)) return <Mensagem key={i} m={m} avisar={avisar} />;
    const n = anteriores.length;
    return (
      <Fragment key={i}>
        {i === anteriores[0] && (
          <button type="button" className="io-grupo" aria-expanded={grupo} onClick={() => setGrupo((g) => !g)}>
            {`${n} ${n === 1 ? "mensagem anterior" : "mensagens anteriores"}`}
          </button>
        )}
        {grupo && <Mensagem m={m} avisar={avisar} />}
      </Fragment>
    );
  });
  return (
    <section data-testid={id} className="io-lado">
      <div data-testid="io-cabecalho" className="io-cabecalho">
        <h3>
          <button type="button" aria-expanded={aberto} onClick={alternar}>
            {titulo}
          </button>
        </h3>
        {aberto && colapsavel && (
          <span className="io-acoes">
            <button
              type="button"
              className="ghost"
              onClick={() => {
                setGrupo(true);
                setSistemas(Object.fromEntries(msgs.flatMap((m, i) => (m.role === "system" ? [[i, true] as const] : []))));
              }}
            >
              Expandir todas
            </button>
            <button
              type="button"
              className="ghost"
              onClick={() => {
                setGrupo(false);
                setSistemas({});
              }}
            >
              Recolher todas
            </button>
          </span>
        )}
      </div>
      <div data-testid="io-area" className="io-area">
        {aberto && (msgs.length === 0 ? <p className="muted">Sem conteúdo registrado.</p> : conteudo)}
      </div>
    </section>
  );
}

type Aba = "entrada" | "saida";
const ABAS: Aba[] = ["entrada", "saida"];
const ROTULO_ABA: Record<Aba, string> = { entrada: "Entrada", saida: "Saída" };
const CABECALHO_SECAO = 36;

/** Regra 1 do Designer: a altura útil do painel (io-corpo) é dividida entre as duas seções. Curta fica natural; com uma longa, ela leva o resto; com as duas longas, 50/50. Só lado a lado (≥ 1100 px); abaixo disso a aba mostra uma seção por vez. */
function dividir(corpo: HTMLElement) {
  const lados = Array.from(corpo.querySelectorAll<HTMLElement>(":scope > .io-lado"));
  if (lados.length !== 2) return;
  const lado = window.matchMedia("(min-width: 900px)").matches;
  const areas = lados.map((l) => l.querySelector<HTMLElement>(".io-area")!);
  // scrollHeight mede o conteúdo inteiro mesmo com a área cortada: a altura natural vale em qualquer estado
  const [e = 0, s = 0] = areas.map((a) => CABECALHO_SECAO + a.scrollHeight);
  const B = corpo.clientHeight;
  const alvos = lado && e + s > B ? (Math.min(e, s) <= B / 2 ? (e <= s ? [e, B - e] : [B - s, s]) : [B / 2, B / 2]) : [e, s];
  lados.forEach((l, i) => {
    l.style.height = lado ? `${Math.floor(alvos[i] ?? 0)}px` : "";
    const area = areas[i]!;
    // fade e foco de teclado só quando a seção rola
    const rola = area.scrollHeight > area.clientHeight;
    l.dataset.rola = String(rola);
    if (rola) area.tabIndex = 0;
    else area.removeAttribute("tabindex");
  });
}

/** Abaixo de 1100 px o painel vira a folha de baixo (dialog); a flag segue o media query. */
function useFolha(): boolean {
  const [folha, setFolha] = useState(false);
  useEffect(() => {
    const m = window.matchMedia("(max-width: 899px)");
    const ler = () => setFolha(m.matches);
    ler();
    m.addEventListener("change", ler);
    return () => m.removeEventListener("change", ler);
  }, []);
  return folha;
}

function PainelIo({ run, span, folha, temAnterior, temProximo, andar, fechar }: { run: string; span: Span; folha: boolean; temAnterior: boolean; temProximo: boolean; andar: (d: number) => void; fechar: () => void }) {
  const [tentativa, setTentativa] = useState(0);
  const [res, setRes] = useState<{ chave: string; io: SpanIo | null } | null>(null);
  const [aviso, setAviso] = useState("");
  const [abertos, setAbertos] = useState<Record<Aba, boolean>>({ entrada: true, saida: true });
  const [aba, setAba] = useState<Aba>("entrada");
  const caixa = useRef<HTMLElement>(null);
  const areaCorpo = useRef<HTMLDivElement>(null);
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
  const pronto = atual !== null;
  // a folha recebe o foco ao abrir (é um diálogo); no desktop o foco segue na lista
  useEffect(() => {
    if (folha && pronto) caixa.current?.focus();
  }, [folha, pronto]);
  // a altura é recalculada ao abrir um span, ao recolher/abrir uma seção, ao trocar de aba e ao redimensionar a janela (não ao abrir um grupo: a Saída não pode mexer)
  useLayoutEffect(() => {
    const el = areaCorpo.current;
    if (!el) return;
    dividir(el);
    const ro = new ResizeObserver(() => dividir(el));
    ro.observe(el);
    return () => ro.disconnect();
  }, [pronto, io, abertos, aba]);
  const alterna = (k: Aba) => setAbertos((a) => ({ ...a, [k]: !a[k] }));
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
  if (!io)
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
        <Lado id="io-entrada" titulo="Entrada" msgs={io.input} avisar={avisar} aberto={abertos.entrada} alternar={() => alterna("entrada")} />
        <Lado id="io-saida" titulo="Saída" msgs={io.output} avisar={avisar} aberto={abertos.saida} alternar={() => alterna("saida")} />
      </>
    );
  const veredito = io && !io.semLigacao && io.kind === "julgamento" && io.veredito && (
    <p data-testid="io-veredito" className="io-veredito">{`${(io.veredito.verdict && VEREDITO[io.veredito.verdict]) ?? io.veredito.verdict} · ${io.veredito.judgeType}`}</p>
  );
  const painel = (
    <aside ref={caixa} role="region" aria-label="Entrada e saída" tabIndex={0} className="io-painel" data-aba={aba}>
      <header className="io-cab">
        {cab.map((c, i) => (
          <span key={i} className={i === 0 ? "muted" : undefined}>
            {c}
          </span>
        ))}
      </header>
      {folha && (
        <div className="io-nav">
          <button type="button" disabled={!temAnterior} onClick={() => andar(-1)}>
            Anterior
          </button>
          <button type="button" disabled={!temProximo} onClick={() => andar(1)}>
            Próximo
          </button>
          <button type="button" onClick={fechar}>
            Fechar
          </button>
        </div>
      )}
      {folha && (
        <div
          role="tablist"
          aria-label="Seções"
          className="io-abas"
          onKeyDown={(e) => {
            if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
            e.preventDefault();
            const outra: Aba = aba === "entrada" ? "saida" : "entrada";
            setAba(outra);
            (e.currentTarget.children[ABAS.indexOf(outra)] as HTMLElement).focus();
          }}
        >
          {ABAS.map((a) => (
            <button key={a} type="button" role="tab" aria-selected={aba === a} tabIndex={aba === a ? 0 : -1} onClick={() => setAba(a)}>
              {ROTULO_ABA[a]}
            </button>
          ))}
        </div>
      )}
      <div aria-live="polite" className="io-aviso">
        {aviso}
      </div>
      {veredito}
      <div ref={areaCorpo} data-testid="io-corpo" className="io-corpo">
        {corpo}
      </div>
    </aside>
  );
  // o painel só aparece pronto: a Entrada e a Saída, com os botões do cabeçalho, já existem quando ele está à vista (ou a falha, que também é um estado pronto). Tradeoff: sem "Carregando…" dentro do painel; se a leitura ficar lenta, um esqueleto fora de role="region" é o caminho
  if (!pronto) return null;
  // a folha é um diálogo (nome "Entrada e saída"); no desktop a caixa é transparente e o aside é a região
  return (
    <div className="io-caixa" role={folha ? "dialog" : undefined} aria-label={folha ? "Entrada e saída" : undefined}>
      {painel}
    </div>
  );
}

function Cascata({ id, topo }: { id: string; topo: ReactNode }) {
  const folha = useFolha();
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
        const url = new URLSearchParams(window.location.search).get("span");
        if (proprios && url && proprios.some((s) => s.id === url)) setSel(url);
        else if (!proprios) setSel(null);
        else
          void primeiroComConteudo(id, proprios, pedido.signal).then((sid) => {
            if (!pedido.signal.aborted) setSel(sid);
          });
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

  const escolher = (sid: string) => {
    setSel(sid);
    setAberto(true);
    window.history.replaceState(null, "", `${window.location.pathname}?span=${encodeURIComponent(sid)}`);
  };
  const atual = res?.chave === chave ? res : null;
  const spans = atual?.spans ?? null;
  // o span de `?span=` vai ao caminho, com o nome dele; sem ele, ou sem os spans carregados, o caminho termina no trace
  const spanNaUrl = useSearchParams().get("span");
  const { mostraSpan } = useCaminho();
  useEffect(() => {
    const s = spanNaUrl === null ? undefined : spans?.find((x) => x.id === spanNaUrl);
    mostraSpan(s ? { trace: id, nome: s.name } : null);
    return () => mostraSpan(null);
  }, [id, spanNaUrl, spans, mostraSpan]);
  // a ordem em que Anterior/Próximo andam: só as linhas que estão na tela
  let navegaveis: Span[] = [];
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
    navegaveis = visiveis;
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
        <div className="trace-filtros-barra">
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
  const pos = navegaveis.findIndex((s) => s.id === sel);
  const andar = (d: number) => {
    const alvo = navegaveis[pos + d];
    if (alvo) escolher(alvo.id);
  };
  const fechar = () => {
    setAberto(false);
    document.querySelector<HTMLElement>('[data-testid="span-linha"][aria-selected="true"]')?.focus();
  };
  return (
    <div className="trace-pagina">
      {topo}
      <div className="trace-corpo">
      <div className="trace-esquerda">
        <section aria-label="Cascata de spans" className="trace-cascata">
          <h2 className="trace-sr">Cascata de spans</h2>
          {corpo}
        </section>
      </div>
      {/* key pelo span: trocar de span começa do zero (Entrada na frente, grupos fechados, rolagem no topo) */}
      {aberta && <PainelIo key={aberta.id} run={id} span={aberta} folha={folha} temAnterior={pos > 0} temProximo={pos >= 0 && pos < navegaveis.length - 1} andar={andar} fechar={fechar} />}
      </div>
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
  const [filhosAberto, setFilhosAberto] = useState(false);
  const [maisAberto, setMaisAberto] = useState(false);
  const topo = (
    <>
      <div className="trace-cab" data-testid="trace-cabecalho">
        {dados ? (
          <Cabecalho d={dados} id={id} filhosAberto={filhosAberto} alternarFilhos={() => setFilhosAberto((v) => !v)} maisAberto={maisAberto} alternarMais={() => setMaisAberto((v) => !v)} />
        ) : (
          <>
            <nav className="trace-voltar">
              <a className="ghost" href="/traces">← Traces</a>
              <a className="ghost" href={`/?run=${encodeURIComponent(id)}`}>Voltar à arquitetura</a>
            </nav>
            <h1>Trace</h1>
          </>
        )}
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
      {dados && maisAberto && <Estatisticas d={dados} />}
    </>
  );
  // com o trace carregado, o cabeçalho e as estatísticas ficam na coluna que rola, ao lado do painel
  return dados ? <Cascata id={id} topo={topo} /> : topo;
}
