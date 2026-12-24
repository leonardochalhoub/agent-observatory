"use client";
import "./trace-na-ordem.css";
import { useParams } from "next/navigation";
import { type KeyboardEvent, useEffect, useLayoutEffect, useRef, useState } from "react";
import { t, traduz, type Chave } from "@/lib/idioma";
import { janelaDaLista } from "@/lib/janela-da-lista";
import { NOME_DO_PAPEL } from "@/lib/papel";
import type { PassoDoTrace, PassosDoTrace } from "@/server/trace-passos";
import type { TraceDetalhe as Dados, Vinculo } from "@/server/traces";
import { useCaminho } from "./Caminho";
import { dateTime, duration, int, modeloCurto, STATUS, usd } from "./format";
import { useIdioma } from "./Idioma";
import { fraseDoPasso, Icone, pastaDoPasso, PassoLinha } from "./PassoLinha";
import { PassoPainel } from "./PassoPainel";
import { especialista, nomeNaTela, projeto, tarefa } from "./Traces";

const PAGINA = 300;
// os botões do alto ficam fora do "cabecalho" (lá os links são só nomes de agente, que é dado) e a grade os põe na linha do título;
// no celular, numa linha própria entre o título e os dados. O `header.` vence a regra `.tno-cab` do CSS da página.
const CSS_CABECALHO = `
header.tno-cab { display: grid; grid-template-columns: minmax(0, 1fr) auto; grid-template-rows: repeat(3, auto); align-content: start; gap: 2px 8px; }
.tno-cab-dados { display: grid; grid-area: 1 / 1 / 4 / -1; grid-template-columns: subgrid; grid-template-rows: subgrid; min-width: 0; }
.tno-cab-dados > .tno-topo { grid-column: 1; }
.tno-cab-dados > .tno-meta { grid-column: 1 / -1; }
header.tno-cab > .tno-acoes { grid-area: 1 / 2; align-self: end; }
@media (max-width: 599px) {
  header.tno-cab { grid-template-columns: minmax(0, 1fr); grid-template-rows: repeat(4, auto); }
  .tno-cab-dados { grid-row: 1 / 5; }
  .tno-cab-dados > [data-testid="cab-l2"] { grid-row: 3; }
  .tno-cab-dados > [data-testid="cab-l3"] { grid-row: 4; }
  header.tno-cab > .tno-acoes { grid-area: 2 / 1; margin: 6px 0 0; }
  header.tno-cab > .tno-acoes > * { flex: 1 1 0; }
}
`;
const SIMBOLO_ESTADO: Record<string, string> = { done: "✓", failed: "✕", running: "▶" };
const ESFORCO: Record<string, Chave> = { low: "baixo", medium: "médio", high: "alto", xhigh: "muito alto", max: "máximo" };

/** O texto da chave com o número em negrito no lugar de `{n}`. */
function ComNumero({ chave, n }: { chave: Chave; n: number | null }) {
  const [antes, depois = ""] = t(chave).split("{n}");
  return (
    <>
      {antes}
      {n === null ? int(n) : <b>{int(n)}</b>}
      {depois}
    </>
  );
}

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
  const ferramentas = passos?.ferramentas ?? x.tools;
  const estado = t(STATUS[x.status] ?? "desconhecido");
  const nomeInteiro = especialista(x);
  const nomeCurto = x.especialista ? x.especialista.split(":").pop()! : nomeInteiro;
  const esforco = !x.effort ? t("não registrado") : Object.hasOwn(ESFORCO, x.effort) ? t(ESFORCO[x.effort]!) : x.effort;
  const temperatura = traduz(x.temperature);
  return (
    <header className="tno-cab">
      <div data-testid="cabecalho" className="tno-cab-dados">
      <div className="tno-topo">
        <h1 title={nomeNaTela(x)}>{nomeNaTela(x)}</h1>
        <span data-testid="pilula-estado" data-estado={x.status} className="tno-pilula">
          <span aria-hidden="true">{SIMBOLO_ESTADO[x.status] ?? "●"}</span> {estado.charAt(0).toUpperCase() + estado.slice(1)}
        </span>
        {erros > 0 && (
          <span data-testid="pilula-erros" className="tno-pilula tno-pilula-erro">
            <span aria-hidden="true">✕</span> {t(erros === 1 ? "{n} erro" : "{n} erros", { n: int(erros) })}
          </span>
        )}
      </div>
      <p data-testid="cab-l2" className="tno-meta">
        <span data-dado="papel" className="tno-maiuscula">{t(NOME_DO_PAPEL[x.papel])}</span>
        <span data-dado="especialista" title={nomeInteiro}>{nomeCurto}</span>
        <span data-dado="modelo" title={`${x.model ?? t("não registrado")} · ${x.effort || t("não registrado")}`}>
          <b>{modeloCurto(x.model) ?? t("não registrado")}</b>
          {" · "}
          {t("esforço {esforco}", { esforco })}
        </span>
        <span data-dado="temperatura" title={temperatura}>{t("temperatura {t}", { t: temperatura.split(" · ")[0]! })}</span>
        <span data-dado="quem" title={pai ? nomeNaTela(pai) : undefined}>
          {t("Quem pediu")}: {pai ? <a href={`/traces/${pai.id}`}>{nomeNaTela(pai)}</a> : t("não registrado")}
        </span>
      </p>
      <p data-testid="cab-l3" className="tno-meta">
        <span data-dado="tempo">{x.durationMs === null ? t("não registrado") : <b>{duration(x.durationMs)}</b>}</span>
        <span data-dado="custo">{x.nanoUsd === null ? t("custo não calculado") : <b>{usd(x.nanoUsd)}</b>}</span>
        <span data-dado="tokens">
          <ComNumero chave="{n} tokens" n={x.tokens} />
        </span>
        <span data-dado="passos">
          <ComNumero chave={total === 1 ? "{n} passo" : "{n} passos"} n={total} />
          {" ("}
          {t(ferramentas === 1 ? "{n} ferramenta" : "{n} ferramentas", { n: int(ferramentas) })}
          {")"}
        </span>
        {erros === 0 && <span data-dado="erros">{t("nenhum erro")}</span>}
      </p>
      </div>
      <style href="tno-cabecalho" precedence="default">{CSS_CABECALHO}</style>
      <span className="tno-acoes">
        <button ref={botaoMais} type="button" className="tno-btn" aria-expanded={mais} onClick={alternarMais}>
          {t("Mais detalhes")}
        </button>
        <a className="tno-btn" href={`/api/traces/${x.id}/json`}>
          {t("Baixar JSON")}
        </a>
      </span>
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
        <Par rotulo={t("Especialista")} valor={x.especialista ?? especialista(x)} />
        <Par rotulo={t("Temperatura")} valor={traduz(x.temperature)} />
        {/* aqui é o projeto, nunca o motivo da falta de prova */}
        <Par rotulo={t("Projeto")} valor={projeto({ ...x, semProva: null })} />
        <Par rotulo={t("Tarefa")} valor={tarefa(x)} />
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
                <a href={`/traces/${f.id}`}>{nomeNaTela(f)}</a> <span className="muted">{t(NOME_DO_PAPEL[f.papel])}</span>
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
  const [buscando, setBuscando] = useState(false);
  const lupa = useRef<HTMLButtonElement>(null);
  const [abertas, setAbertas] = useState<Record<string, boolean>>({});
  // o trecho desenhado da lista; `chave` diz para qual escolha e filtro ele foi calculado
  const [janela, setJanela] = useState({ chave: "", inicio: 0 });
  const focar = useRef<string | null>(null);
  const virar = useRef<"começo" | "fim" | null>(null);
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
  }, [sel, janela.chave]);

  // depois de desenhada a janela nova: o começo ou o fim do trecho virado, ou a opção que o teclado pediu
  useLayoutEffect(() => {
    const lista = listbox.current;
    if (!lista) return;
    if (virar.current) lista.scrollTop = virar.current === "começo" ? 0 : lista.scrollHeight;
    virar.current = null;
    if (focar.current === null) return;
    lista.querySelector<HTMLElement>(`[role="option"][data-id="${focar.current}"]`)?.focus();
    focar.current = null;
  });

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
  const posicao = sel === null ? -1 : itens.findIndex((x) => "p" in x && x.p.id === sel);
  const janelaEm = (alvo: number | null, de: number) => janelaDaLista({ total: itens.length, inicio: de, alvo, tamanho: PAGINA });
  // a janela só procura o escolhido quando a escolha ou o filtro mudam: virar o trecho não volta para ele
  const chave = JSON.stringify([sel, q, soErro]);
  if (passos && janela.chave !== chave) setJanela({ chave, inicio: janelaEm(Math.max(posicao, 0), janela.inicio) });
  const inicio = janelaEm(null, janela.inicio);
  const escolhidoDesenhado = posicao >= inicio && posicao < inicio + PAGINA;
  const virarPara = (novo: number, lado: "começo" | "fim") => {
    virar.current = lado;
    setJanela({ chave, inicio: janelaEm(null, novo) });
  };
  const total = d.trace.durationMs;
  const temErro = todos.some((p) => p.erro);
  const proximoErro = () => {
    const depois = todos.slice(todos.findIndex((p) => p.id === sel) + 1).find((p) => p.erro) ?? todos.find((p) => p.erro);
    if (!depois) return;
    setBusca("");
    // o único erro já escolhido, fora do trecho desenhado, também volta à vista
    setJanela((j) => ({ ...j, chave: "" }));
    abrir(depois.id);
  };

  const fecharBusca = () => {
    setBusca("");
    setBuscando(false);
  };

  const teclado = (e: KeyboardEvent<HTMLDivElement>) => {
    const alvo = e.target as HTMLElement;
    if (alvo.getAttribute("role") !== "option") return;
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      alvo.click();
      return;
    }
    // anda pela lista inteira, não só pelo trecho desenhado
    // "O trabalho inteiro" não está em `itens`: fica na posição -1
    const idDe = (x: Item | undefined) => (!x ? "" : "p" in x ? x.p.id : `mais-${x.mais}`);
    const i = itens.findIndex((x) => idDe(x) === alvo.dataset.id);
    const j = e.key === "ArrowDown" ? i + 1 : e.key === "ArrowUp" ? i - 1 : e.key === "Home" ? -1 : e.key === "End" ? itens.length - 1 : null;
    if (j === null) return;
    e.preventDefault();
    if (j < -1 || j >= itens.length) return;
    const x = itens[j];
    focar.current = idDe(x);
    setJanela((atual) => ({ ...atual, inicio: janelaEm(Math.max(j, 0), atual.inicio) }));
    // a linha "+ N" recebe o foco, mas não é um passo
    if (!x) escolher(null);
    else if ("p" in x) escolher(x.p.id);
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
              {buscando ? (
                <input
                  type="search"
                  autoFocus
                  className="tno-busca"
                  aria-label={t("Buscar nos passos")}
                  placeholder={t("Buscar nos passos")}
                  value={busca}
                  onChange={(e) => setBusca(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key !== "Escape") return;
                    // o Esc da busca não fecha também o "Mais detalhes"
                    e.preventDefault();
                    e.stopPropagation();
                    fecharBusca();
                    lupa.current?.focus();
                  }}
                />
              ) : (
                <span className="tno-nome">
                  {t("Passos")} ({int(passos.total)})
                </span>
              )}
              {temErro && (
                <>
                  <div data-testid="trilho-erro" className="tno-trilho">
                    <button type="button" aria-pressed={!soErro} onClick={() => setSoErro(false)}>
                      {t("Todos")}
                    </button>
                    <button type="button" aria-pressed={soErro} onClick={() => setSoErro(true)}>
                      {t("Com erro")} {int(passos.erros)}
                    </button>
                  </div>
                  <button type="button" className="tno-mini" aria-label={t("Ir ao próximo erro")} title={t("Ir ao próximo erro")} onClick={proximoErro}>
                    <Icone nome="proximo" />
                  </button>
                </>
              )}
              <button ref={lupa} type="button" className="tno-mini" aria-label={t("Buscar nos passos")} title={t("Buscar nos passos")} aria-expanded={buscando} onClick={() => (buscando ? fecharBusca() : setBuscando(true))}>
                <Icone nome="buscou" />
              </button>
            </div>
            {inicio > 0 && (
              <button type="button" className="tno-btn" onClick={() => virarPara(inicio - PAGINA, "fim")}>
                {t("Mostrar passos anteriores")}
              </button>
            )}
            <div ref={listbox} role="listbox" aria-label={t("Passos")} data-testid="lista-passos" className="tno-lista" onKeyDown={teclado}>
              {/* com o escolhido fora do trecho, o Tab entra na lista por aqui */}
              <div role="option" aria-selected={escolhido === null} tabIndex={escolhido === null || !escolhidoDesenhado ? 0 : -1} data-testid="passo-todo" data-id="" className="tno-passo tno-todo" onClick={() => abrir(null)}>
                <span className="tno-hora">00:00</span>
                <span data-icone="tudo" className="tno-icone" aria-hidden="true">
                  <Icone nome="tudo" />
                </span>
                <span className="tno-frase">{t("O trabalho inteiro")}</span>
                <span className="tno-fim" />
                <span className="tno-duracao">{total === null ? "–" : traduz(duration(total))}</span>
              </div>
              {itens.slice(inicio, inicio + PAGINA).map((x) =>
                "p" in x ? (
                  <PassoLinha key={x.p.id} p={x.p} nivel={x.nivel} selecionado={x.p.id === sel} barra={!semBarra && !!total && (x.p.duracaoMs ?? 0) >= total * 0.05} onEscolher={() => abrir(x.p.id)} />
                ) : (
                  <div key={`mais-${x.mais}`} role="option" aria-selected={false} tabIndex={-1} data-id={`mais-${x.mais}`} className="tno-mais" onClick={() => setAbertas((a) => ({ ...a, [x.mais]: true }))}>
                    {t("+ {n} ferramentas", { n: x.n })}
                  </div>
                ),
              )}
              {/* sem papel: dentro da lista, só as opções têm um */}
              {todos.length === 0 && <div className="tno-vazia muted">{t("Este agente ainda não fez nenhum passo.")}</div>}
              {todos.length > 0 && itens.length === 0 && <div className="tno-vazia muted">{t("Nenhum passo com esse filtro.")}</div>}
            </div>
            {inicio + PAGINA < itens.length && (
              <button type="button" className="tno-btn" onClick={() => virarPara(inicio + PAGINA, "começo")}>
                {t("Mostrar mais passos")}
              </button>
            )}
          </div>
          <PassoPainel
            key={escolhido?.id ?? "todo"}
            run={id}
            passo={escolhido}
            dados={passos}
            duracaoMs={d.trace.durationMs}
            posicao={todos.findIndex((p) => p.id === sel) + 1}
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
