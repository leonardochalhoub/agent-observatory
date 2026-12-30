"use client";
import "./trace-na-ordem.css";
import "./trace-escala.css";
import { useParams } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { t, traduz, type Chave } from "@/lib/idioma";
import { janelaDaLista } from "@/lib/janela-da-lista";
import { NOME_DO_PAPEL } from "@/lib/papel";
import type { PassoDoTrace, PassosDoTrace } from "@/server/trace-passos";
import type { TraceDetalhe as Dados, Vinculo } from "@/server/traces";
import { AoVivo } from "./AoVivo";
import { useCaminho } from "./Caminho";
import { useBatida, useBusca } from "./data";
import { dataCurta, dateTime, duration, int, modeloCurto, STATUS, usd } from "./format";
import { useIdioma } from "./Idioma";
import { fraseDoPasso, Icone, partesDoPasso, pastaDoPasso, PassoLinha, tempoExato } from "./PassoLinha";
import { Inteiro, type Parte } from "./PassoPainel";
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
  header.tno-cab > .tno-acoes { grid-area: 2 / 1; margin: 0; }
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

/** Um pedido que se refaz sozinho a cada 10 s (a janela de `useBusca`): `undefined` enquanto carrega, `null` na falha. `certo` é a hora dos números. */
function usePedido<T>(url: string) {
  const busca = useBusca<T>(url, useBatida(10_000), { minimo: 10_000 });
  return { dados: busca.data ?? (busca.falhou ? null : undefined), denovo: busca.tentar, certo: busca.certo };
}

/** Mensagem de erro com o botão de tentar de novo. */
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

/** Nome, estado, erros, quem rodou e os totais do trace; o que não foi registrado diz isso. */
function Cabecalho({ d, passos, mais, alternarMais, botaoMais, certo }: { d: Dados; passos: PassosDoTrace | null; mais: boolean; alternarMais: () => void; botaoMais: React.Ref<HTMLButtonElement>; certo: number | null }) {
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
        <AoVivo dados={certo} />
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

/** Um rótulo e seu valor. */
function Par({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <div data-testid="trace-par" className="trace-par">
      <dt>{rotulo}</dt>
      <dd>{valor}</dd>
    </div>
  );
}

/** Os campos completos do trace, tokens por tipo e os agentes que ele chamou. */
function Detalhes({ d }: { d: Dados }) {
  const { trace: x, pai, filhos } = d;
  const b = x.tokensBy;
  const escrita = b.cacheWriteShort === null && b.cacheWriteLong === null ? null : (b.cacheWriteShort ?? 0) + (b.cacheWriteLong ?? 0);
  /** Número inteiro; sem ele, "não registrado". */
  const num = (n: number | null) => (n === null ? t("não registrado") : int(n));
  /** Data e hora; sem ela, "não registrado". */
  const quando = (iso: string | null) => (iso ? dateTime(iso) : t("não registrado"));
  return (
    <section aria-label={t("Mais detalhes")} className="tno-detalhes" tabIndex={0}>
      <p className="tno-detalhes-quem">
        {t("Quem pediu")}: {pai ? <a href={`/traces/${pai.id}`}>{nomeNaTela(pai)}</a> : t("não registrado")}
      </p>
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

/** Na ordem que o servidor entrega. Filtrada, a lista mostra tudo o que passa; sem filtro, o que não está recolhido. */
function itensDe(passos: PassoDoTrace[], passa: ((p: PassoDoTrace) => boolean) | null, recolhidos: Record<string, boolean>): Linha[] {
  return passos.flatMap((p): Linha[] => {
    const filhos = p.filhos ?? [];
    const vistos = passa ? filhos.filter(passa) : recolhidos[p.id] ? [] : filhos;
    return [...(!passa || passa(p) ? [{ p, nivel: 0 as const }] : []), ...vistos.map((f) => ({ p: f, nivel: 1 as const }))];
  });
}

/** O passo que o endereço pede. */
const doEndereco = () => new URLSearchParams(window.location.search).get("span");
/** Grava o passo escolhido no endereço, ou o tira. */
const guarda = (sel: string | null) => {
  const url = new URL(window.location.href);
  if (sel === null) url.searchParams.delete("span");
  else url.searchParams.set("span", sel);
  window.history.replaceState(null, "", url);
};

/** O trace na ordem dos passos, com busca, filtro de erro e o passo escolhido no endereço; carregando e falha aparecem como tais. */
function Trace({ id }: { id: string }) {
  const detalhe = usePedido<Dados>(`/api/traces/${encodeURIComponent(id)}`);
  const lista = usePedido<PassosDoTrace>(`/api/traces/${encodeURIComponent(id)}/passos`);
  const passos = lista.dados ?? null;
  const todos = passos ? passos.passos.flatMap((p) => [p, ...(p.filhos ?? [])]) : [];
  // o passo escolhido é o da última parte aberta: fica no estado e no endereço
  const [sel, setSel] = useState<string | null>(null);
  const [busca, setBusca] = useState("");
  const [soErro, setSoErro] = useState(false);
  const [buscando, setBuscando] = useState(false);
  const lupa = useRef<HTMLButtonElement>(null);
  /** partes abertas de cada passo, na ordem; sem entrada, vale o padrão (só o que falhou vem com a Saída) */
  const [abertas, setAbertas] = useState<Record<string, Parte[]>>({});
  const [recolhidos, setRecolhidos] = useState<Record<string, boolean>>({});
  // o trecho desenhado da lista; `chave` diz para qual escolha e filtro ele foi calculado
  const [janela, setJanela] = useState({ chave: "", inicio: 0 });
  /** passo a trazer à vista assim que for desenhado */
  const trazer = useRef<{ id: string; foco: boolean } | null>(null);
  const virar = useRef<"começo" | "fim" | null>(null);
  const [mais, setMais] = useState(false);
  const botaoMais = useRef<HTMLButtonElement>(null);
  const ul = useRef<HTMLUListElement>(null);
  const escolhido = todos.find((p) => p.id === sel) ?? null;

  // quando os passos chegam, o passo do endereço abre as três partes e vem à vista; um que não existe sai do endereço
  const chegou = useRef(false);
  useLayoutEffect(() => {
    if (!passos || chegou.current) return;
    chegou.current = true;
    const url = doEndereco();
    if (url === null) return;
    const p = todos.find((x) => x.id === url);
    if (!p) return guarda(null);
    setSel(url);
    setAbertas({ [url]: partesDoPasso(p) });
    trazer.current = { id: url, foco: false };
  });

  const { mostraSpan, mostraQuando } = useCaminho();
  const nome = escolhido ? fraseDoPasso(escolhido) : null;
  useEffect(() => {
    mostraSpan(nome === null ? null : { trace: id, nome });
    return () => mostraSpan(null);
  }, [id, nome, mostraSpan]);

  const x = detalhe.dados?.trace;
  const quando = x ? `${dataCurta(x.startedAt)} · ${t("duração total {d}", { d: x.durationMs === null ? t("não registrado") : traduz(duration(x.durationMs)) })}` : null;
  useEffect(() => {
    mostraQuando(quando);
    return () => mostraQuando(null);
  }, [quando, mostraQuando]);

  // O Escape da seleção precisa existir também enquanto a página carrega: manter
  // este hook acima dos retornos evita mudar a ordem dos hooks ao chegar o trace.
  useEffect(() => {
    if (sel === null || mais) return;
    /** Esc fecha as partes do passo escolhido e devolve o foco à linha. */
    const esc = (e: globalThis.KeyboardEvent) => {
      if (e.key !== "Escape") return;
      const linha = ul.current?.querySelector<HTMLElement>(`[data-testid="passo"][data-id="${CSS.escape(sel)}"]`);
      if (!linha) return;
      e.preventDefault();
      setAbertas((a) => ({ ...a, [sel]: [] }));
      setSel(null);
      guarda(null);
      linha.focus();
    };
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [sel, mais]);

  useEffect(() => {
    if (!mais) return;
    /** Esc fecha "Mais detalhes" e devolve o foco ao botão. */
    const esc = (e: globalThis.KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setMais(false);
      botaoMais.current?.focus();
    };
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [mais]);

  // depois de desenhada a janela: o começo ou o fim do trecho virado, ou o passo pedido
  useLayoutEffect(() => {
    const el = ul.current;
    if (!el) return;
    if (virar.current) (virar.current === "começo" ? el.firstElementChild : el.lastElementChild)?.scrollIntoView({ block: "nearest" });
    virar.current = null;
    if (!trazer.current) return;
    const linha = el.querySelector<HTMLElement>(`[data-testid="passo"][data-id="${CSS.escape(trazer.current.id)}"]`);
    if (!linha) return;
    linha.scrollIntoView({ block: "start" });
    if (trazer.current.foco) linha.focus({ preventScroll: true });
    trazer.current = null;
  });

  const d = detalhe.dados;
  if (d === undefined) return <div className="tno" data-testid="trace-na-ordem"><h1>{t("Trace")}</h1><p className="muted">{t("Carregando…")}</p></div>;
  if (d === null) return <div className="tno" data-testid="trace-na-ordem"><h1>{t("Trace")}</h1><Falha texto={t("Não foi possível ler este trace.")} denovo={detalhe.denovo} /></div>;

  const fim = todos.reduce<number | null>((max, p) => p.inicioMs === null ? max : Math.max(max ?? 0, p.inicioMs + (p.duracaoMs ?? 0)), null);
  const escala = d.trace.durationMs !== null && d.trace.durationMs > 0 ? d.trace.durationMs : fim ?? d.trace.durationMs;
  const numeros = new Map(todos.map((p, i) => [p.id, i + 1]));
  const q = busca.trim().toLowerCase();
  /** Diz se o passo passa na busca e no filtro de erro; sem nenhum dos dois, não há filtro (`null`). */
  const passa = q || soErro ? (p: PassoDoTrace) => (!soErro || p.erro) && (!q || `${fraseDoPasso(p)} ${pastaDoPasso(p)}`.toLowerCase().includes(q)) : null;
  const itens = passos ? itensDe(passos.passos, passa, recolhidos) : [];
  const posicao = sel === null ? -1 : itens.findIndex((i) => i.p.id === sel);
  /** O começo do trecho desenhado que mostra o passo pedido. */
  const janelaEm = (alvo: number | null, de: number) => janelaDaLista({ total: itens.length, inicio: de, alvo, tamanho: PAGINA });
  // a janela só procura o escolhido quando a escolha ou o filtro mudam: virar o trecho não volta para ele
  const chave = JSON.stringify([sel, q, soErro]);
  if (passos && janela.chave !== chave) setJanela({ chave, inicio: janelaEm(Math.max(posicao, 0), janela.inicio) });
  const inicio = janelaEm(null, janela.inicio);
  /** Vira o trecho e marca qual ponta trazer à vista. */
  const virarPara = (novo: number, lado: "começo" | "fim") => {
    virar.current = lado;
    setJanela({ chave, inicio: janelaEm(null, novo) });
  };
  /** As partes abertas do passo; por padrão, só a saída do que falhou. */
  const abertasDe = (p: PassoDoTrace): Parte[] => abertas[p.id] ?? (p.erro && p.tem?.saida ? ["saida"] : []);
  /** Escolhe o passo e o grava no endereço. */
  const escolher = (novo: string | null) => {
    setSel(novo);
    guarda(novo);
  };
  /** Abre ou fecha partes de um passo; com alguma aberta ele vira o escolhido, e fechar todas o desmarca. */
  const abrir = (p: PassoDoTrace, partes: Parte[]) => {
    const abriu = partes.length > 0;
    setAbertas((a) => ({ ...a, [p.id]: partes }));
    escolher(abriu ? p.id : partes.length === 0 && sel === p.id ? null : sel);
  };
  const temErro = todos.some((p) => p.erro);
  /** Vai ao próximo erro, dando a volta, abrindo o que o esconde. */
  const proximoErro = () => {
    const depois = todos.slice(todos.findIndex((p) => p.id === sel) + 1).find((p) => p.erro) ?? todos.find((p) => p.erro);
    if (!depois) return;
    setBusca("");
    // o passo escondido por um recolhido volta a aparecer
    const pai = passos?.passos.find((p) => p.filhos?.some((f) => f.id === depois.id));
    if (pai) setRecolhidos((r) => ({ ...r, [pai.id]: false }));
    // o único erro já escolhido, fora do trecho desenhado, também volta à vista
    setJanela((j) => ({ ...j, chave: "" }));
    trazer.current = { id: depois.id, foco: true };
    escolher(depois.id);
  };

  /** Limpa e fecha a busca. */
  const fecharBusca = () => {
    setBusca("");
    setBuscando(false);
  };

  return (
    <div className="tno" data-testid="trace-na-ordem">
      <Cabecalho d={d} passos={passos} mais={mais} alternarMais={() => setMais((v) => !v)} botaoMais={botaoMais} certo={detalhe.certo} />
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
            <div className="tno-eixo" aria-hidden="true">
              <div className="tno-eixo-pista">
                {[0, 0.25, 0.5, 0.75, 1].map((f) => (
                  <span key={f} style={{ left: `${f * 100}%` }}>{escala === null ? (f === 0 ? tempoExato(0) : "–") : (escala > 60_000 ? duration : tempoExato)(escala * f)}</span>
                ))}
              </div>
              <span className="tno-eixo-duracao">{t("Duração")}</span>
            </div>
            <ul ref={ul} aria-label={t("Passos")} data-testid="lista-passos" className="tno-lista">
              {itens.slice(inicio, inicio + PAGINA).map(({ p, nivel }) => (
                <PassoLinha
                  key={p.id}
                  run={id}
                  p={p}
                  dados={passos}
                  ordem={numeros.get(p.id)!}
                  nivel={nivel}
                  abertas={abertasDe(p)}
                  escolhido={p.id === sel}
                  inicioTrace={d.trace.startedAt}
                  escala={escala}
                  recolhido={passa ? null : !!recolhidos[p.id]}
                  recolher={() => setRecolhidos((r) => ({ ...r, [p.id]: !r[p.id] }))}
                  abrir={(partes) => abrir(p, partes)}
                />
              ))}
              {todos.length === 0 && <li className="tno-vazia muted">{t("Este agente ainda não fez nenhum passo.")}</li>}
              {todos.length > 0 && itens.length === 0 && <li className="tno-vazia muted">{t("Nenhum passo com esse filtro.")}</li>}
            </ul>
            {inicio + PAGINA < itens.length && (
              <button type="button" className="tno-btn" onClick={() => virarPara(inicio + PAGINA, "começo")}>
                {t("Mostrar mais passos")}
              </button>
            )}
          </div>
          <Inteiro run={id} dados={passos} emAndamento={d.trace.status === "running"} />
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
