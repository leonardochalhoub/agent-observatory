"use client";
import "./trace-na-ordem.css";
import { useParams } from "next/navigation";
import { type KeyboardEvent, useEffect, useLayoutEffect, useRef, useState } from "react";
import { t, traduz } from "@/lib/idioma";
import type { PassoDoTrace, PassosDoTrace } from "@/server/trace-passos";
import type { TraceDetalhe as Dados, Vinculo } from "@/server/traces";
import { useCaminho } from "./Caminho";
import { dateTime, duration, int, STATUS, usd } from "./format";
import { useIdioma } from "./Idioma";
import { fraseDoPasso, pastaDoPasso, PassoLinha } from "./PassoLinha";
import { PassoPainel } from "./PassoPainel";
import { especialista, PapelSelo, tarefa } from "./Traces";

const PAGINA = 300;
const SIMBOLO_ESTADO: Record<string, string> = { done: "✓", failed: "✕", running: "▶" };

function useMedia(consulta: string): boolean {
  const [vale, setVale] = useState(false);
  useEffect(() => {
    const m = window.matchMedia(consulta);
    const ler = () => setVale(m.matches);
    ler();
    m.addEventListener("change", ler);
    return () => m.removeEventListener("change", ler);
  }, [consulta]);
  return vale;
}

/** Um pedido que só vale para o endereço e a tentativa que o fizeram: `undefined` enquanto carrega, `null` na falha. */
function usePedido<T>(url: string) {
  const [tentativa, setTentativa] = useState(0);
  const [res, setRes] = useState<{ chave: string; dados: T | null } | null>(null);
  const chave = `${url}#${tentativa}`;
  useEffect(() => {
    const pedido = new AbortController();
    const minha = `${url}#${tentativa}`;
    fetch(url, { signal: pedido.signal })
      .then(async (r) => (r.ok ? ((await r.json()) as T) : null))
      .catch(() => null)
      .then((dados) => {
        if (!pedido.signal.aborted) setRes({ chave: minha, dados });
      });
    return () => pedido.abort();
  }, [url, tentativa]);
  return { dados: res?.chave === chave ? res.dados : undefined, denovo: () => setTentativa((n) => n + 1) };
}

function Falha({ texto, denovo }: { texto: string; denovo: () => void }) {
  return (
    <div className="trace-erro">
      <div role="alert">{texto}</div>
      <button type="button" className="tno-btn" onClick={denovo}>
        {t("Tentar de novo")}
      </button>
    </div>
  );
}

function Cabecalho({ d, passos, mais, alternarMais, botaoMais }: { d: Dados; passos: PassosDoTrace | null; mais: boolean; alternarMais: () => void; botaoMais: React.Ref<HTMLButtonElement> }) {
  const { trace: x, pai } = d;
  const erros = passos?.erros ?? x.errors;
  const total = passos?.total ?? x.spans;
  return (
    <header data-testid="cabecalho" className="tno-cab">
      <div className="tno-topo">
        <h1 title={x.name}>{x.name}</h1>
        <span data-testid="pilula-estado" className="tno-pilula">
          <span aria-hidden="true">{SIMBOLO_ESTADO[x.status] ?? "●"}</span> {t(STATUS[x.status] ?? "desconhecido")}
        </span>
        {erros > 0 && (
          <span data-testid="pilula-erros" className="tno-pilula tno-pilula-erro">
            <span aria-hidden="true">✕</span> {t(erros === 1 ? "{n} erro" : "{n} erros", { n: int(erros) })}
          </span>
        )}
        <span className="tno-acoes">
          <a className="tno-btn" href={`/api/traces/${x.id}/json`}>
            {t("Baixar JSON")}
          </a>
          <button ref={botaoMais} type="button" className="tno-btn" aria-expanded={mais} onClick={alternarMais}>
            {t("Mais detalhes")}
          </button>
        </span>
      </div>
      <p className="tno-meta">
        <PapelSelo papel={x.papel} />
        <span>{traduz(especialista(x))}</span>
        <span>{x.model ?? t("não registrado")}</span>
        <span>{t("esforço {esforco}", { esforco: x.effort || t("não registrado") })}</span>
        <span>{t("temperatura {t}", { t: traduz(x.temperature) })}</span>
        <span>
          {t("Quem pediu")}: {pai ? <a href={`/traces/${pai.id}`}>{pai.name}</a> : t("não registrado")}
        </span>
      </p>
      <p className="tno-meta">
        <span>{x.durationMs === null ? t("não registrado") : duration(x.durationMs)}</span>
        <span>{x.nanoUsd === null ? t("custo não calculado") : usd(x.nanoUsd)}</span>
        <span>{t("{n} tokens", { n: int(x.tokens) })}</span>
        <span>{t(total === 1 ? "{n} passo" : "{n} passos", { n: int(total) })}</span>
        {erros === 0 && <span>{t("nenhum erro")}</span>}
      </p>
    </header>
  );
}

function Par({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <div data-testid="trace-par" className="trace-par">
      <dt>{rotulo}</dt>
      <dd>{valor}</dd>
    </div>
  );
}

function Detalhes({ d }: { d: Dados }) {
  const { trace: x, filhos } = d;
  const b = x.tokensBy;
  const escrita = b.cacheWriteShort === null && b.cacheWriteLong === null ? null : (b.cacheWriteShort ?? 0) + (b.cacheWriteLong ?? 0);
  const num = (n: number | null) => (n === null ? t("não registrado") : int(n));
  const quando = (iso: string | null) => (iso ? dateTime(iso) : t("não registrado"));
  return (
    <section aria-label={t("Mais detalhes")} className="tno-detalhes" tabIndex={0}>
      <dl>
        <Par rotulo={t("Projeto")} valor={x.project} />
        <Par rotulo={t("Tarefa")} valor={traduz(tarefa(x))} />
        <Par rotulo={t("Início")} valor={quando(x.startedAt)} />
        <Par rotulo={t("Fim")} valor={quando(x.endedAt)} />
        <Par rotulo={t("Duração")} valor={x.durationMs === null ? t("não registrado") : duration(x.durationMs)} />
        <Par rotulo={t("Entrada")} valor={num(b.input)} />
        <Par rotulo={t("Saída")} valor={num(b.output)} />
        <Par rotulo={t("Escrita de cache")} valor={num(escrita)} />
        <Par rotulo={t("Leitura de cache")} valor={num(b.cacheRead)} />
        <Par rotulo={t("Total")} valor={num(x.tokens)} />
        <Par rotulo={t("Chamadas ao modelo")} valor={num(x.chamadas)} />
        <Par rotulo={t("Contexto máximo")} valor={num(x.contextoMax)} />
      </dl>
      {filhos.length > 0 && (
        <>
          <h2>{t("Agentes chamados")}</h2>
          <ul>
            {filhos.map((f: Vinculo) => (
              <li key={f.id}>
                <a href={`/traces/${f.id}`}>{f.name}</a> <span className="muted">{f.papel}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

interface Linha {
  p: PassoDoTrace;
  nivel: 0 | 1;
}
/** Uma linha da lista, ou o "+ N" das ferramentas guardadas de uma resposta. */
type Item = Linha | { mais: string; n: number };

/** Na ordem que o servidor entrega. Sem filtro, a resposta com mais de cinco ferramentas mostra três, as que falharam e a escolhida. */
function itensDe(passos: PassoDoTrace[], passa: ((p: PassoDoTrace) => boolean) | null, abertas: Record<string, boolean>, sel: string | null): Item[] {
  return passos.flatMap((p): Item[] => {
    const filhos = p.filhos ?? [];
    const vistos = passa ? filhos.filter(passa) : filhos.length <= 5 || abertas[p.id] ? filhos : filhos.filter((f, i) => i < 3 || f.erro || f.id === sel);
    const guardados = passa ? 0 : filhos.length - vistos.length;
    return [
      ...(!passa || passa(p) ? [{ p, nivel: 0 as const }] : []),
      ...vistos.map((f) => ({ p: f, nivel: 1 as const })),
      ...(guardados > 0 ? [{ mais: p.id, n: guardados }] : []),
    ];
  });
}

const doEndereco = () => new URLSearchParams(window.location.search).get("span");
const guarda = (sel: string | null) => window.history.replaceState(null, "", `${window.location.pathname}${sel === null ? "" : `?span=${encodeURIComponent(sel)}`}`);

function Trace({ id }: { id: string }) {
  const detalhe = usePedido<Dados>(`/api/traces/${encodeURIComponent(id)}`);
  const lista = usePedido<PassosDoTrace>(`/api/traces/${encodeURIComponent(id)}/passos`);
  const passos = lista.dados ?? null;
  const todos = passos ? passos.passos.flatMap((p) => [p, ...(p.filhos ?? [])]) : [];
  // a escolha fica no estado e no endereço: o `?span=` chega um quadro depois e a seta andaria do passo antigo
  const [sel, setSel] = useState<string | null>(null);
  const [tela, setTela] = useState<"lista" | "passo">("lista");
  const [busca, setBusca] = useState("");
  const [soErro, setSoErro] = useState(false);
  const [abertas, setAbertas] = useState<Record<string, boolean>>({});
  const [limite, setLimite] = useState(PAGINA);
  const [mais, setMais] = useState(false);
  const botaoMais = useRef<HTMLButtonElement>(null);
  const listbox = useRef<HTMLDivElement>(null);
  const rolagem = useRef<number | null>(null);
  const celular = useMedia("(max-width: 899px)");
  const semBarra = useMedia("(min-width: 900px) and (max-width: 1099px)");
  const escolhido = todos.find((p) => p.id === sel) ?? null;

  // quando os passos chegam, o passo do endereço volta a ser o escolhido; um que não existe volta a "O trabalho inteiro"
  const chegou = useRef<PassosDoTrace | null>(null);
  useLayoutEffect(() => {
    if (!passos || chegou.current === passos) return;
    chegou.current = passos;
    const url = doEndereco();
    if (url === null) return;
    if (todos.some((p) => p.id === url)) {
      setSel(url);
      setTela("passo");
    } else guarda(null);
  });

  const { mostraSpan } = useCaminho();
  const nome = escolhido ? fraseDoPasso(escolhido) : null;
  useEffect(() => {
    mostraSpan(nome === null ? null : { trace: id, nome });
    return () => mostraSpan(null);
  }, [id, nome, mostraSpan]);

  useEffect(() => {
    if (!mais) return;
    const esc = (e: globalThis.KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setMais(false);
      botaoMais.current?.focus();
    };
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [mais]);

  // no celular, a lista e o passo são duas telas: a volta cai na mesma altura
  useLayoutEffect(() => {
    if (!celular || rolagem.current === null) return;
    if (tela === "passo") document.querySelector('[data-testid="painel"]')?.scrollIntoView({ block: "nearest" });
    else {
      window.scrollTo(0, rolagem.current);
      rolagem.current = null;
      listbox.current?.querySelector<HTMLElement>('[aria-selected="true"]')?.focus({ preventScroll: true });
    }
  }, [tela, celular]);

  useLayoutEffect(() => {
    listbox.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: "nearest" });
  }, [sel]);

  const escolher = (novo: string | null) => {
    setSel(novo);
    guarda(novo);
  };
  const abrir = (novo: string | null) => {
    if (celular) {
      rolagem.current = window.scrollY;
      setTela("passo");
    }
    escolher(novo);
  };

  const d = detalhe.dados;
  if (d === undefined) return <div className="tno" data-testid="trace-na-ordem"><h1>{t("Trace")}</h1><p className="muted">{t("Carregando…")}</p></div>;
  if (d === null) return <div className="tno" data-testid="trace-na-ordem"><h1>{t("Trace")}</h1><Falha texto={t("Não foi possível ler este trace.")} denovo={detalhe.denovo} /></div>;

  const q = busca.trim().toLowerCase();
  const passa = q || soErro ? (p: PassoDoTrace) => (!soErro || p.erro) && (!q || `${fraseDoPasso(p)} ${pastaDoPasso(p)}`.toLowerCase().includes(q)) : null;
  const itens = passos ? itensDe(passos.passos, passa, abertas, sel) : [];
  const total = d.trace.durationMs;
  const temErro = todos.some((p) => p.erro);
  const proximoErro = () => {
    const depois = todos.slice(todos.findIndex((p) => p.id === sel) + 1).find((p) => p.erro) ?? todos.find((p) => p.erro);
    if (!depois) return;
    setBusca("");
    const i = passos ? itensDe(passos.passos, null, abertas, depois.id).findIndex((x) => "p" in x && x.p.id === depois.id) : 0;
    setLimite((n) => Math.max(n, i + 1));
    abrir(depois.id);
  };

  const teclado = (e: KeyboardEvent<HTMLDivElement>) => {
    const alvo = e.target as HTMLElement;
    if (alvo.getAttribute("role") !== "option") return;
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      alvo.click();
      return;
    }
    const opcoes = [...e.currentTarget.querySelectorAll<HTMLElement>('[role="option"]')];
    const i = opcoes.indexOf(alvo);
    const j = e.key === "ArrowDown" ? i + 1 : e.key === "ArrowUp" ? i - 1 : e.key === "Home" ? 0 : e.key === "End" ? opcoes.length - 1 : null;
    if (j === null) return;
    e.preventDefault();
    const novo = opcoes[j];
    if (!novo) return;
    novo.focus();
    // a linha "+ N" recebe o foco, mas não é um passo
    if (!novo.classList.contains("tno-mais")) escolher(novo.dataset.id || null);
  };

  return (
    <div className="tno" data-testid="trace-na-ordem" data-tela={tela}>
      <Cabecalho d={d} passos={passos} mais={mais} alternarMais={() => setMais((v) => !v)} botaoMais={botaoMais} />
      {mais && <Detalhes d={d} />}
      {lista.dados === undefined && (
        <div data-testid="colunas" className="tno-colunas">
          <p className="tno-esqueleto muted">{t("Carregando…")}</p>
          <p className="tno-esqueleto muted">{t("Carregando…")}</p>
        </div>
      )}
      {lista.dados === null && <Falha texto={t("Não foi possível ler os passos deste trace.")} denovo={lista.denovo} />}
      {passos && (
        <div data-testid="colunas" className="tno-colunas">
          <div className="tno-esquerda">
            <div data-testid="barra-passos" className="tno-barra-passos">
              {temErro && (
                <>
                  <button type="button" className="tno-btn" aria-pressed={!soErro} onClick={() => setSoErro(false)}>
                    {t("Todos")}
                  </button>
                  <button type="button" className="tno-btn" aria-pressed={soErro} onClick={() => setSoErro(true)}>
                    {t("Com erro")}
                  </button>
                </>
              )}
              <input type="search" className="tno-busca" aria-label={t("Buscar nos passos")} placeholder={t("Buscar nos passos")} value={busca} onChange={(e) => setBusca(e.target.value)} />
              {temErro && (
                <button type="button" className="tno-btn" onClick={proximoErro}>
                  {t("Ir ao próximo erro")}
                </button>
              )}
            </div>
            <div ref={listbox} role="listbox" aria-label={t("Passos")} data-testid="lista-passos" className="tno-lista" onKeyDown={teclado}>
              <div role="option" aria-selected={escolhido === null} tabIndex={escolhido === null ? 0 : -1} data-testid="passo-todo" data-id="" className="tno-passo tno-todo" onClick={() => abrir(null)}>
                <span className="tno-icone" aria-hidden="true">▤</span>
                <span className="tno-frase">{t("O trabalho inteiro")}</span>
              </div>
              {itens.slice(0, limite).map((x) =>
                "p" in x ? (
                  <PassoLinha key={x.p.id} p={x.p} nivel={x.nivel} selecionado={x.p.id === sel} barra={!semBarra && !!total && (x.p.duracaoMs ?? 0) >= total * 0.05} onEscolher={() => abrir(x.p.id)} />
                ) : (
                  <div key={`mais-${x.mais}`} role="option" aria-selected={false} tabIndex={-1} className="tno-mais" onClick={() => setAbertas((a) => ({ ...a, [x.mais]: true }))}>
                    {t("+ {n} ferramentas", { n: x.n })}
                  </div>
                ),
              )}
            </div>
            {itens.length > limite && (
              <button type="button" className="tno-btn" onClick={() => setLimite((n) => n + PAGINA)}>
                {t("Mostrar mais passos")}
              </button>
            )}
            {todos.length === 0 && <p className="muted">{t("Este agente ainda não fez nenhum passo.")}</p>}
            {todos.length > 0 && itens.length === 0 && <p className="muted">{t("Nenhum passo com esse filtro.")}</p>}
          </div>
          <PassoPainel
            key={escolhido?.id ?? "todo"}
            run={id}
            passo={escolhido}
            dados={passos}
            modelo={d.trace.model}
            emAndamento={d.trace.status === "running"}
            voltar={() => setTela("lista")}
          />
        </div>
      )}
    </div>
  );
}

/** Página de um trace: o que o agente recebeu e entregou, e o que fez, na ordem. Outro trace começa do zero. */
export function TraceNaOrdem() {
  useIdioma();
  const { id } = useParams<{ id: string }>();
  return <Trace key={id} id={id} />;
}
