"use client";
import { cloneElement, useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { t } from "@/lib/idioma";
import { juntaTentativas } from "@/lib/tentativas";
import { useIdioma } from "./Idioma";
import { rodape, semParte, textoDoPasso, type Passo } from "@/lib/detalhe";
import type { AgentDetail, Chamada, Decisao, TokensDoAgente } from "@/server/detail";
import type { runTree } from "@/server/metrics";
import { esforcoTexto } from "@/lib/esforco";
import { tiposDoGrupo } from "@/lib/papel";
import { AgentCard } from "./AgentCard";
import { Estado } from "./Estado";
import { useJson } from "./data";
import { dateTime, dolar, firstLine, int, LABELS, NO_DATA, usd } from "./format";
import { agrupar, type Arv, ICONE, type No, STATE } from "./Graph";
import { Num } from "./Provenance";

/** Abre o detalhe de um agente; `voltar` é o elemento que recebe o foco quando o painel fecha. */
export type Abrir = (agente: string, voltar: HTMLElement) => void;

// label é o texto visível (curto); nome e dica (aria-label e title) só onde o rótulo curto não basta
type AbaDef = { id: "resumo" | "contexto" | "io" | "decisoes" | "tokens"; label: string; nome?: string; dica?: string };
const ABAS: readonly AbaDef[] = [
  { id: "resumo", label: "Resumo" },
  { id: "contexto", label: "Contexto" },
  { id: "io", label: "E/S", nome: "E/S, entrada e saída", dica: "Entrada e saída" },
  { id: "decisoes", label: "Decisões" },
  { id: "tokens", label: "Tokens" },
];
type Aba = AbaDef["id"];

const PAPEL = { entrada: "Entrada", saida: "Saída", pensamento: "Pensamento" } as const;

// texto longo quebra linha dentro do painel; sem isso uma mensagem de 32 KiB estoura a tela
const TEXTO: CSSProperties = { whiteSpace: "pre-wrap", overflowWrap: "anywhere" };

// regra do dono: bloco longo mostra as 30 primeiras linhas; "ver tudo" abre o resto
const LIMITE_LINHAS = 30;
const LIMITE_LISTA = 30;

function Trecho({ testid, titulo, texto, cortada }: { testid: string; titulo: string; texto: string; cortada: boolean }) {
  const [todo, setTodo] = useState(false);
  const linhas = texto.split("\n");
  const longo = linhas.length > LIMITE_LINHAS;
  return (
    <section data-testid={testid}>
      <h3>{titulo}</h3>
      <pre style={TEXTO}>{todo || !longo ? texto : linhas.slice(0, LIMITE_LINHAS).join("\n")}</pre>
      {longo && !todo && (
        <button type="button" onClick={() => setTodo(true)}>
          ver tudo
        </button>
      )}
      {cortada && <p className="muted">cortado no limite de 32 KiB</p>}
    </section>
  );
}

/** Lista com no máximo 30 itens visíveis; o resto abre com "mais N" (testid `${testid}-mais`). */
function Limitada<T>({ testid, itens, render }: { testid: string; itens: T[]; render: (item: T, i: number) => ReactNode }) {
  const [todos, setTodos] = useState(false);
  const visiveis = todos ? itens : itens.slice(0, LIMITE_LISTA);
  return (
    <>
      {visiveis.map(render)}
      {!todos && itens.length > LIMITE_LISTA && (
        <button type="button" data-testid={`${testid}-mais`} onClick={() => setTodos(true)}>
          mais {itens.length - LIMITE_LISTA}
        </button>
      )}
    </>
  );
}

// custo próprio: a mesma leitura do cartão (US$ com a parte sem dado), sem o total com os filhos
const custo = (t: TokensDoAgente["tokens"]) => (t.usd === null ? NO_DATA : `≈ ${dolar(t.usd)}${t.missing ? ` parcial (${t.missing} sem dado)` : ""}`);

const LINHAS_TOKENS = [
  { campo: "input", valor: (t: TokensDoAgente["tokens"]) => t.input },
  { campo: "output", valor: (t: TokensDoAgente["tokens"]) => t.output },
  { campo: "cache_write", valor: (t: TokensDoAgente["tokens"]) => t.cacheWrite },
  { campo: "cache_read", valor: (t: TokensDoAgente["tokens"]) => t.cacheRead },
  { campo: "total", valor: (t: TokensDoAgente["tokens"]) => t.total },
] as const;

// regra do dono: no máximo 30 linhas visíveis; o resto abre com "mais N"
const LIMITE_DECISOES = 30;

// no máximo 30 chamadas visíveis, como as decisões; o resto abre com "mais N"
const LIMITE_CHAMADAS = 30;
const custoChamada = (usd: number | null) => (usd === null ? NO_DATA : `≈ ${dolar(usd)}`);

/** Chamadas do agente, em ordem de hora: hora, modelo, os quatro tokens, custo e a fonte (recolhida em "ver a fonte"). */
function Chamadas({ chamadas }: { chamadas: Chamada[] }) {
  const [todas, setTodas] = useState(false);
  const visiveis = todas ? chamadas : chamadas.slice(0, LIMITE_CHAMADAS);
  return (
    <>
      <ol>
        {visiveis.map((c, i) => (
          <li key={i} data-testid="detail-chamada">
            <span>{dateTime(c.instante)}</span> · <span>{c.modelo ?? "sem modelo"}</span> · <span>esforço: {esforcoTexto(c.esforco)}</span>
            <br />
            <span>
              {LABELS.input}: <span data-col="input">{int(c.input)}</span>
            </span>{" "}
            <span>
              {LABELS.output}: <span data-col="output">{int(c.output)}</span>
            </span>{" "}
            <span>
              {LABELS.cache_write}: <span data-col="cache_write">{int(c.cacheWrite)}</span>
            </span>{" "}
            <span>
              {LABELS.cache_read}: <span data-col="cache_read">{int(c.cacheRead)}</span>
            </span>{" "}
            <span>
              {LABELS.usd}: <span data-col="usd">{custoChamada(c.usd)}</span>
            </span>
            <details>
              <summary>ver a fonte</summary>
              <code>{c.fonte}</code>
            </details>
          </li>
        ))}
      </ol>
      {!todas && chamadas.length > LIMITE_CHAMADAS && (
        <button type="button" data-testid="detail-chamadas-mais" onClick={() => setTodas(true)}>
          mais {chamadas.length - LIMITE_CHAMADAS}
        </button>
      )}
    </>
  );
}

/** Decisões estruturais, em ordem de hora; cada linha mostra a fonte (arquivo e linha, ou o evento). */
function Decisoes({ decisoes }: { decisoes: Decisao[] }) {
  const [todas, setTodas] = useState(false);
  const visiveis = todas ? decisoes : decisoes.slice(0, LIMITE_DECISOES);
  return (
    <>
      <ol>
        {visiveis.map((d, i) => (
          <li key={i} data-testid="detail-decisao" style={TEXTO}>
            {d.texto}
            {d.cortada && <span className="muted"> (cortado no limite de 32 KiB)</span>}
            <br />
            <span className="muted">
              Fonte: <code>{d.fonte}</code>
            </span>
          </li>
        ))}
      </ol>
      {!todas && decisoes.length > LIMITE_DECISOES && (
        <button type="button" data-testid="detail-decisoes-mais" onClick={() => setTodas(true)}>
          mais {decisoes.length - LIMITE_DECISOES}
        </button>
      )}
    </>
  );
}

/** Casca do painel de detalhe (agente e grupo): a folha abaixo de 900 px com alça, o título que recebe o foco a cada `chave`, Fechar e Esc. */
function Casca({ rotulo, titulo, chave, cab, onClose, children }: { rotulo: string; titulo: string; chave: string; cab?: ReactNode; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLHeadingElement>(null);
  const arraste = useRef<number | null>(null);
  // abaixo de 900 px o painel é a folha inferior (CSS); a posição fica com o CSS, não com scrollIntoView
  const [estreito, setEstreito] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 899px)");
    const ler = () => setEstreito(mq.matches);
    ler();
    mq.addEventListener("change", ler);
    return () => mq.removeEventListener("change", ler);
  }, []);

  // a cada abertura (mesmo agente, de novo, ou outra vista do mesmo painel) o título recebe o foco
  useEffect(() => {
    ref.current?.focus({ preventScroll: true });
  }, [chave]);

  // Esc fecha com o foco em qualquer lugar da página; quem fecha devolve o foco
  useEffect(() => {
    const esc = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [onClose]);

  return (
    <section data-testid="detail" aria-label={rotulo} className="zona-detalhe" role={estreito ? "dialog" : undefined} aria-modal={estreito || undefined}>
      {estreito && (
        <div
          className="alca"
          data-testid="detail-alca"
          onPointerDown={(e) => {
            arraste.current = e.clientY;
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerUp={(e) => {
            if (arraste.current !== null && e.clientY - arraste.current > 60) onClose();
            arraste.current = null;
          }}
          onPointerCancel={() => {
            arraste.current = null;
          }}
        />
      )}
      <div className="detalhe-cab" data-testid="detail-cab">
        <h2 ref={ref} tabIndex={-1}>
          {titulo}
        </h2>
        {cab}
        <button type="button" onClick={onClose}>
          Fechar
        </button>
      </div>
      <div className="detalhe-corpo" data-testid="detail-corpo">
        {children}
      </div>
    </section>
  );
}

// juiz: primeira palavra do veredito; sem veredito, a frase diz isso
const veredito = (n: No) => n.judgment?.verdict?.trim().split(/\s+/)[0] || "sem veredito";
// ícone da linha do grupo: juiz pelo veredito (✕ REFUTED, ✓ UPHELD, ? outro); o resto pelo estado
const iconeDoGrupo = (n: No) => {
  if (n.role !== "judge") return ICONE[n.status];
  const v = veredito(n);
  return v === "REFUTED" ? "✕" : v === "UPHELD" ? "✓" : "?";
};
const LIMITE_GRUPO = 30;

// mesmo título da face: juízes e a contagem por tipo; senão o papel no plural (worker, sub-worker, executor)
function tituloDoGrupo(membros: No[]) {
  if (membros[0]!.role === "judge") return [`${membros.length} juízes`, ...tiposDoGrupo(membros)].join(" · ");
  const { papel } = membros[0]!;
  return `${membros.length} ${papel === "sub-worker" || papel === "executor" ? papel : "worker"}s`;
}

/** Lista do grupo: uma linha por agente, REFUTED primeiro; 30 linhas visíveis e o resto recolhido. Clicar numa linha abre o agente (`abrirFilho`). */
function Grupo({ run, chave, vez, onClose, abrirFilho }: { run: string; chave: string; vez: number; onClose: () => void; abrirFilho: (id: string) => void }) {
  const tree = useJson<Arv>(`/api/runs/${run}/tree`);
  const membros = tree ? agrupar(juntaTentativas(tree)).items.find((i) => i.chave === chave)?.grupo : undefined;
  const ordenados = membros ? [...membros].sort((a, b) => Number(veredito(a) !== "REFUTED") - Number(veredito(b) !== "REFUTED")) : [];
  const linha = (n: NonNullable<typeof membros>[number]) => (
    <li key={n.id} data-testid="grupo-linha" data-external-id={n.externalId}>
      <button type="button" onClick={() => abrirFilho(String(n.abre))}>
        <span aria-hidden="true" data-testid="grupo-icone">{iconeDoGrupo(n)}</span>
        <span className="grupo-texto">{n.role === "judge" ? veredito(n) : STATE[n.status]} · {n.model ?? "modelo não registrado"}</span>
        <span className="grupo-hora muted" data-testid="grupo-hora">{dateTime(n.own.startedAt)}</span>
        <span className="grupo-custo" data-testid="grupo-custo">{usd(n.own.nanoUsd, n.own.missing)}</span>
        <span aria-hidden="true" data-testid="grupo-chevron">›</span>
      </button>
    </li>
  );
  return (
    <Casca rotulo="Detalhe do grupo" titulo={membros ? tituloDoGrupo(membros) : "Grupo"} chave={`${vez}:grupo:${chave}`} onClose={onClose}>
      {!tree ? (
        <Estado tipo="carregando" />
      ) : !membros ? (
        <Estado tipo="vazio" texto="Grupo não encontrado." />
      ) : (
        <>
          <ul data-testid="grupo-lista" className="grupo-lista">{ordenados.slice(0, LIMITE_GRUPO).map(linha)}</ul>
          {ordenados.length > LIMITE_GRUPO && (
            <details>
              <summary>Mais {ordenados.length - LIMITE_GRUPO} itens</summary>
              <ul className="grupo-lista">{ordenados.slice(LIMITE_GRUPO).map(linha)}</ul>
            </details>
          )}
        </>
      )}
    </Casca>
  );
}

/** Painel de um agente: contexto (com o máximo), histórico de entrada e saída, decisões e tokens. Só o banco local; nada sai da máquina. `voltar` (grupo) volta à lista. */
function DetalheAgente({ run, agente, vez, onClose, voltar }: { run: string; agente: string; vez: number; onClose: () => void; voltar?: () => void }) {
  const [aba, setAba] = useState<Aba>("resumo");
  const detail = useJson<AgentDetail & { decisoes: Decisao[] } & TokensDoAgente>(`/api/runs/${run}/agentes/${agente}`);
  const tree = useJson<ReturnType<typeof runTree>>(`/api/runs/${run}/tree`);
  const node = tree?.nodes.find((n) => String(n.id) === agente);
  const emAndamento = node?.status === "running";
  const vazio = semParte(emAndamento);
  useIdioma();
  // qual das tentativas do trabalho é esta; com uma só, nada
  const juntada = tree && node ? juntaTentativas(tree) : undefined;
  const trabalho = juntada?.nodes.find((n) => n.id === juntada.dono.get(node!.id));
  const tentativa = trabalho?.antes.find((a) => a.no.id === node?.id)?.n ?? trabalho?.tentativa ?? null;

  const cartao = () => {
    // o AgentCard não tem hooks e está fora deste contrato: a linha entra no alto dele. Quando puder mudá-lo, vira propriedade
    const el = AgentCard({ node: node!, subtreeRunning: tree!.nodes.some((n) => n.status === "running" && node!.subtreeRuns.includes(n.id)), inferida: tree!.edges.some((e) => e.inferred && e.to === node!.id) });
    if (tentativa === null) return el;
    return cloneElement(el, undefined, <p data-testid="tentativa-de">{t("{n}ª tentativa · os números são só dela", { n: tentativa })}</p>, el.props.children);
  };

  // setas trocam de aba (circulares); Home e End vão à primeira e à última; o foco acompanha a aba
  const teclas = (e: KeyboardEvent<HTMLDivElement>) => {
    const atual = ABAS.findIndex((t) => t.id === aba);
    const to: Record<string, number> = { ArrowLeft: atual - 1, ArrowRight: atual + 1, Home: 0, End: ABAS.length - 1 };
    const next = to[e.key];
    if (next === undefined) return;
    e.preventDefault();
    const { id } = ABAS[(next + ABAS.length) % ABAS.length]!;
    setAba(id);
    document.getElementById(`detail-tab-${id}`)?.focus();
  };

  const panel = (id: Aba, children: ReactNode) => (
    <div role="tabpanel" id={`detail-painel-${id}`} aria-labelledby={`detail-tab-${id}`} hidden={aba !== id}>
      {children}
    </div>
  );

  return (
    <Casca
      rotulo="Detalhe do agente"
      titulo={node ? firstLine(node.name) : "Agente"}
      chave={`${vez}:${agente}`}
      onClose={onClose}
      cab={
        <>
          {node && <span className="badge">{node.papel}</span>}
          {node && (
            <a data-testid="abrir-trace" href={`/traces/${node.id}`}>
              Abrir o trace
            </a>
          )}
          {voltar && (
            <button type="button" data-testid="detail-voltar-grupo" onClick={voltar}>
              Voltar ao grupo
            </button>
          )}
        </>
      }
    >
        <div role="tablist" aria-label="Abas do detalhe" className="abas-detalhe" onKeyDown={teclas}>
          {ABAS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              id={`detail-tab-${t.id}`}
              data-testid={`detail-tab-${t.id}`}
              aria-selected={aba === t.id}
              aria-controls={`detail-painel-${t.id}`}
              aria-label={t.nome}
              title={t.dica}
              tabIndex={aba === t.id ? 0 : -1}
              onClick={() => setAba(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>
        {panel(
          "resumo",
          node && tree ? (
            cartao()
          ) : (
            <Estado tipo="carregando" />
          ),
        )}
        {!detail ? (
          <Estado tipo="carregando" />
        ) : (
          <>
            {panel(
              "contexto",
              <>
                {detail.contexto.length ? (
                  <Limitada testid="detail-partes" itens={detail.contexto} render={(p, i) => <Trecho key={i} testid="detail-parte" titulo={p.nome} texto={p.texto} cortada={p.cortada} />} />
                ) : (
                  <p>{vazio}</p>
                )}
              </>,
            )}
            {panel(
              "io",
              <>
                {detail.passos.length ? (
                  <Limitada
                    testid="detail-passos"
                    itens={detail.passos}
                    render={(p: Passo, i) => (
                      <Trecho
                        key={i}
                        testid="detail-passo"
                        titulo={p.nome ? `${PAPEL[p.papel]} · ${p.nome}` : PAPEL[p.papel]}
                        texto={textoDoPasso(p)}
                        cortada={p.cortada}
                      />
                    )}
                  />
                ) : (
                  <p>{vazio}</p>
                )}
                {rodape(detail.passos, emAndamento) && <p>{rodape(detail.passos, emAndamento)}</p>}
              </>,
            )}
            {panel(
              "decisoes",
              detail.decisoes.length ? (
                <Decisoes decisoes={detail.decisoes} />
              ) : (
                <p>Nenhuma decisão registrada pela fonte</p>
              ),
            )}
            {panel(
              "tokens",
              <>
                <dl className="fields">
                  {LINHAS_TOKENS.map((l) => (
                    <div key={l.campo} data-field={l.campo}>
                      <dt>{LABELS[l.campo]}</dt>
                      <dd>
                        <Num text={int(l.valor(detail.tokens))} src={{ field: l.campo, runs: agente }} />
                      </dd>
                    </div>
                  ))}
                  <div data-field="usd">
                    <dt>{LABELS.usd}</dt>
                    <dd>
                      <Num text={custo(detail.tokens)} src={{ field: "usd", runs: agente }} />
                    </dd>
                  </div>
                </dl>
                <h3>Chamadas</h3>
                <Chamadas chamadas={detail.chamadas} />
              </>,
            )}
          </>
        )}
    </Casca>
  );
}

/** Painel de detalhe: `agente` é o id de um agente ou `grupo:<chave>` (a lista do grupo). Na lista, escolher uma linha abre o agente, com "Voltar ao grupo"; a escolha vale só para esta abertura (`vez`). */
export function Detail({ run, agente, vez, onClose }: { run: string; agente: string; vez: number; onClose: () => void }) {
  const [filho, setFilho] = useState<{ vez: number; id: string } | null>(null);
  if (!agente.startsWith("grupo:")) return <DetalheAgente run={run} agente={agente} vez={vez} onClose={onClose} />;
  const escolhido = filho?.vez === vez ? filho.id : null;
  if (escolhido) return <DetalheAgente run={run} agente={escolhido} vez={vez} onClose={onClose} voltar={() => setFilho(null)} />;
  return <Grupo run={run} chave={agente.slice("grupo:".length)} vez={vez} onClose={onClose} abrirFilho={(id) => setFilho({ vez, id })} />;
}
