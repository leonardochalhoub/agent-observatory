"use client";
import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { type Chave, t, traduz } from "@/lib/idioma";
import { juntaTentativas } from "@/lib/tentativas";
import { useIdioma } from "./Idioma";
import { rodape, semParte, textoDoPasso, type Passo } from "@/lib/detalhe";
import type { AgentDetail, Chamada, Decisao, TokensDoAgente } from "@/server/detail";
import type { runTree } from "@/server/metrics";
import { esforcoTexto } from "@/lib/esforco";
import { papelNaTela, tiposDoGrupo } from "@/lib/papel";
import { AgentCard } from "./AgentCard";
import { Estado } from "./Estado";
import { useJson } from "./data";
import { contagem, dateTime, firstLine, int, LABELS, modeloCurto, usd } from "./format";
import { agrupar, type Arv, ICONE, type No, STATE } from "./Graph";
import { Num } from "./Provenance";

/** Abre o detalhe de um agente; `voltar` é o elemento que recebe o foco quando o painel fecha. */
export type Abrir = (agente: string, voltar: HTMLElement) => void;

// label é o texto visível (curto); nome e dica (aria-label e title) só onde o rótulo curto não basta
type AbaDef = { id: "resumo" | "contexto" | "io" | "decisoes" | "tokens"; label: Chave; nome?: Chave; dica?: Chave };
const ABAS: readonly AbaDef[] = [
  { id: "resumo", label: "Resumo" },
  { id: "contexto", label: "Contexto" },
  { id: "io", label: "E/S", nome: "E/S, entrada e saída", dica: "Entrada e saída" },
  { id: "decisoes", label: "Decisões" },
  { id: "tokens", label: "Tokens" },
];
type Aba = AbaDef["id"];

const PAPEL = { entrada: "Entrada", saida: "Saída", pensamento: "Pensamento" } as const;

// o modelo à vista é o curto, em negrito; o nome técnico fica na dica
/** Nome curto do modelo em negrito, com o nome técnico na dica. */
const Modelo = ({ nome }: { nome: string }) => <strong title={nome}>{modeloCurto(nome)}</strong>;

// texto longo quebra linha dentro do painel; sem isso uma mensagem de 32 KiB estoura a tela
const TEXTO: CSSProperties = { whiteSpace: "pre-wrap", overflowWrap: "anywhere" };

// regra do dono: bloco longo mostra as 30 primeiras linhas; "ver tudo" abre o resto
const LIMITE_LINHAS = 30;
const LIMITE_LISTA = 30;

/** Bloco de texto com as primeiras 30 linhas e "ver tudo"; avisa quando a fonte foi cortada. */
function Trecho({ testid, titulo, texto, cortada }: { testid: string; titulo: string; texto: string; cortada: boolean }) {
  useIdioma();
  const [todo, setTodo] = useState(false);
  const linhas = texto.split("\n");
  const longo = linhas.length > LIMITE_LINHAS;
  return (
    <section data-testid={testid}>
      <h3>{titulo}</h3>
      <pre style={TEXTO}>{todo || !longo ? texto : linhas.slice(0, LIMITE_LINHAS).join("\n")}</pre>
      {longo && !todo && (
        <button type="button" onClick={() => setTodo(true)}>
          {t("ver tudo")}
        </button>
      )}
      {cortada && <p className="muted">{t("cortado no limite de 32 KiB")}</p>}
    </section>
  );
}

/** Lista com no máximo 30 itens visíveis; o resto abre com "mais N" (testid `${testid}-mais`). */
function Limitada<T>({ testid, itens, render }: { testid: string; itens: T[]; render: (item: T, i: number) => ReactNode }) {
  useIdioma();
  const [todos, setTodos] = useState(false);
  const visiveis = todos ? itens : itens.slice(0, LIMITE_LISTA);
  return (
    <>
      {visiveis.map(render)}
      {!todos && itens.length > LIMITE_LISTA && (
        <button type="button" data-testid={`${testid}-mais`} onClick={() => setTodos(true)}>
          {t("mais {n}" as Chave, { n: int(itens.length - LIMITE_LISTA) })}
        </button>
      )}
    </>
  );
}

// custo próprio: a mesma leitura do cartão (US$ com a parte sem dado), sem o total com os filhos
/** Custo próprio do agente em dólar, com a parte sem dado; sem custo, diz a falta. */
const custo = (c: TokensDoAgente["tokens"]) => usd(c.usd === null ? null : c.usd * 1e9, c.missing);

const LINHAS_TOKENS = [
  { campo: "input", valor: /** Tokens de entrada do agente. */ (t: TokensDoAgente["tokens"]) => t.input },
  { campo: "output", valor: /** Tokens de saída do agente. */ (t: TokensDoAgente["tokens"]) => t.output },
  { campo: "cache_write", valor: /** Tokens de escrita de cache do agente. */ (t: TokensDoAgente["tokens"]) => t.cacheWrite },
  { campo: "cache_read", valor: /** Tokens de leitura de cache do agente. */ (t: TokensDoAgente["tokens"]) => t.cacheRead },
  { campo: "total", valor: /** Total de tokens do agente. */ (t: TokensDoAgente["tokens"]) => t.total },
] as const;

// regra do dono: no máximo 30 linhas visíveis; o resto abre com "mais N"
const LIMITE_DECISOES = 30;

// no máximo 30 chamadas visíveis, como as decisões; o resto abre com "mais N"
const LIMITE_CHAMADAS = 30;
/** Custo de uma chamada em dólar; sem valor, diz a falta. */
const custoChamada = (dolares: number | null) => usd(dolares === null ? null : dolares * 1e9);

/** Chamadas do agente, em ordem de hora: hora, modelo, os quatro tokens, custo e a fonte (recolhida em "ver a fonte"). */
function Chamadas({ chamadas }: { chamadas: Chamada[] }) {
  useIdioma();
  const [todas, setTodas] = useState(false);
  const visiveis = todas ? chamadas : chamadas.slice(0, LIMITE_CHAMADAS);
  return (
    <>
      <ol>
        {visiveis.map((c, i) => (
          <li key={i} data-testid="detail-chamada">
            <span>{dateTime(c.instante)}</span> · <span>{c.modelo ? <Modelo nome={c.modelo} /> : t("sem modelo")}</span> · <span>{t("esforço: {esforco}", { esforco: esforcoTexto(c.esforco) })}</span>
            <br />
            <span>
              {t(LABELS.input!)}: <span data-col="input">{int(c.input)}</span>
            </span>{" "}
            <span>
              {t(LABELS.output!)}: <span data-col="output">{int(c.output)}</span>
            </span>{" "}
            <span>
              {t(LABELS.cache_write!)}: <span data-col="cache_write">{int(c.cacheWrite)}</span>
            </span>{" "}
            <span>
              {t(LABELS.cache_read!)}: <span data-col="cache_read">{int(c.cacheRead)}</span>
            </span>{" "}
            <span>
              {t(LABELS.usd!)}: <span data-col="usd">{custoChamada(c.usd)}</span>
            </span>
            <details>
              <summary>{t("ver a fonte")}</summary>
              <code>{c.fonte}</code>
            </details>
          </li>
        ))}
      </ol>
      {!todas && chamadas.length > LIMITE_CHAMADAS && (
        <button type="button" data-testid="detail-chamadas-mais" onClick={() => setTodas(true)}>
          {t("mais {n}" as Chave, { n: int(chamadas.length - LIMITE_CHAMADAS) })}
        </button>
      )}
    </>
  );
}

/**
 * Texto de uma decisão. A registrada pela fonte é dado e sai igual; as outras são frases do site.
 * Na de modelo, a frase inteira é uma chave e um marcador guarda o lugar do negrito.
 */
function textoDaDecisao({ tipo, texto }: Decisao): ReactNode {
  if (tipo === "registrada") return texto;
  const modelo = tipo === "modelo" ? /^modelo (.+?) · esforço (.+)$/.exec(texto) : null;
  if (modelo) {
    const [antes, depois] = t("modelo {modelo} · esforço {esforco}", { modelo: "\u0000", esforco: traduz(modelo[2]!) }).split("\u0000");
    return (
      <>
        {antes}
        <Modelo nome={modelo[1]!} />
        {depois}
      </>
    );
  }
  const compactou = tipo === "compactou" ? /^compactou o contexto \((.+) → (.+)\)$/.exec(texto) : null;
  if (compactou) {
    /** Traduz o texto formatando o número do começo dele no idioma atual. */
    const comNumero = (v: string) => traduz(v.replace(/^\d+/, (n) => int(Number(n))));
    return t("compactou o contexto ({antes} → {depois})", { antes: comNumero(compactou[1]!), depois: comNumero(compactou[2]!) });
  }
  // o que falta dentro da frase também é texto do site
  return traduz(texto).replace(/sem veredito$/, () => t("sem veredito")).replace(/sem título$/, () => t("sem título"));
}

/** De onde se sabe quem delegou é frase do site, com o papel em maiúsculas; as outras fontes são arquivo e linha, ou o registro: dado. */
const fonteDaDecisao = ({ tipo, fonte }: Decisao) => (tipo === "delegou" ? traduz(fonte.replace(/\b(supervisor|worker|juiz)\b/g, (p) => p.toUpperCase())) : fonte);

/** Decisões estruturais, em ordem de hora; cada linha mostra a fonte (arquivo e linha, ou o evento). */
function Decisoes({ decisoes }: { decisoes: Decisao[] }) {
  useIdioma();
  const [todas, setTodas] = useState(false);
  const visiveis = todas ? decisoes : decisoes.slice(0, LIMITE_DECISOES);
  return (
    <>
      <ol>
        {visiveis.map((d, i) => (
          <li key={i} data-testid="detail-decisao" style={TEXTO}>
            {textoDaDecisao(d)}
            {d.cortada && <span className="muted"> {t("(cortado no limite de 32 KiB)")}</span>}
            <br />
            <span className="muted">
              {t("Fonte:")} <code data-operacao={d.tipo === "delegou" ? undefined : true}>{fonteDaDecisao(d)}</code>
            </span>
          </li>
        ))}
      </ol>
      {!todas && decisoes.length > LIMITE_DECISOES && (
        <button type="button" data-testid="detail-decisoes-mais" onClick={() => setTodas(true)}>
          {t("mais {n}" as Chave, { n: int(decisoes.length - LIMITE_DECISOES) })}
        </button>
      )}
    </>
  );
}

/** Casca do painel de detalhe (agente e grupo): a folha abaixo de 900 px com alça, o título que recebe o foco a cada `chave`, Fechar e Esc. */
function Casca({ rotulo, titulo, chave, cab, onClose, children }: { rotulo: string; titulo: string; chave: string; cab?: ReactNode; onClose: () => void; children: ReactNode }) {
  useIdioma();
  const ref = useRef<HTMLHeadingElement>(null);
  const arraste = useRef<number | null>(null);
  // abaixo de 900 px o painel é a folha inferior (CSS); a posição fica com o CSS, não com scrollIntoView
  const [estreito, setEstreito] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 899px)");
    /** Vê se a tela está abaixo de 900 px, quando o painel vira folha inferior. */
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
    /** Fecha o painel com a tecla Esc. */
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
        <h2 ref={ref} tabIndex={-1} title={titulo}>
          {titulo}
        </h2>
        {cab}
        <button type="button" onClick={onClose}>
          {t("Fechar")}
        </button>
      </div>
      <div className="detalhe-corpo" data-testid="detail-corpo">
        {children}
      </div>
    </section>
  );
}

// juiz: primeira palavra do veredito; sem veredito, a frase diz isso
/** Primeira palavra do veredito do juiz, ou "sem veredito". */
const veredito = (n: No) => n.judgment?.verdict?.trim().split(/\s+/)[0] || t("sem veredito");
// ícone da linha do grupo: juiz pelo veredito (✕ REFUTED, ✓ UPHELD, ? outro); o resto pelo estado
/** Ícone da linha do grupo: o juiz pelo veredito, os outros pelo estado. */
const iconeDoGrupo = (n: No) => {
  if (n.role !== "judge") return ICONE[n.status];
  const v = veredito(n);
  return v === "REFUTED" ? "✕" : v === "UPHELD" ? "✓" : "?";
};
const LIMITE_GRUPO = 30;

// mesmo título da face: juízes e a contagem por tipo; senão o papel no plural (executor também é WORKER)
/** Título do grupo: a contagem de JUÍZES (com os tipos), SUB-WORKERS ou WORKERS. */
function tituloDoGrupo(membros: No[]) {
  if (membros[0]!.role === "judge") return [contagem(membros.length, "{n} JUIZ", "{n} JUÍZES"), ...tiposDoGrupo(membros)].join(" · ");
  if (membros[0]!.papel === "sub-worker") return t("{n} SUB-WORKERS", { n: int(membros.length) });
  return contagem(membros.length, "{n} WORKER", "{n} WORKERS");
}

/** Lista do grupo: uma linha por agente, REFUTED primeiro; 30 linhas visíveis e o resto recolhido. Clicar numa linha abre o agente (`abrirFilho`). */
function Grupo({ run, chave, vez, onClose, abrirFilho }: { run: string; chave: string; vez: number; onClose: () => void; abrirFilho: (id: string) => void }) {
  useIdioma();
  const tree = useJson<Arv>(`/api/runs/${run}/tree`);
  const membros = tree ? agrupar(juntaTentativas(tree)).items.find((i) => i.chave === chave)?.grupo : undefined;
  const ordenados = membros ? [...membros].sort((a, b) => Number(veredito(a) !== "REFUTED") - Number(veredito(b) !== "REFUTED")) : [];
  /** Linha de um agente na lista do grupo: estado ou veredito, modelo, hora e custo. */
  const linha = (n: NonNullable<typeof membros>[number]) => (
    <li key={n.id} data-testid="grupo-linha" data-external-id={n.externalId}>
      <button type="button" onClick={() => abrirFilho(String(n.abre))}>
        <span aria-hidden="true" data-testid="grupo-icone">{iconeDoGrupo(n)}</span>
        <span className="grupo-texto">{n.role === "judge" ? veredito(n) : traduz(STATE[n.status])} · {n.model ? <Modelo nome={n.model} /> : t("modelo não registrado")}</span>
        <span className="grupo-hora muted" data-testid="grupo-hora">{dateTime(n.own.startedAt)}</span>
        <span className="grupo-custo" data-testid="grupo-custo">{usd(n.own.nanoUsd, n.own.missing)}</span>
        <span aria-hidden="true" data-testid="grupo-chevron">›</span>
      </button>
    </li>
  );
  return (
    <Casca rotulo={t("Detalhe do grupo")} titulo={membros ? tituloDoGrupo(membros) : t("Grupo")} chave={`${vez}:grupo:${chave}`} onClose={onClose}>
      {!tree ? (
        <Estado tipo="carregando" />
      ) : !membros ? (
        <Estado tipo="vazio" texto={t("Grupo não encontrado.")} />
      ) : (
        <>
          <ul data-testid="grupo-lista" className="grupo-lista">{ordenados.slice(0, LIMITE_GRUPO).map(linha)}</ul>
          {ordenados.length > LIMITE_GRUPO && (
            <details>
              <summary>{t("Mais {n} itens", { n: int(ordenados.length - LIMITE_GRUPO) })}</summary>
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

  /** Cartão do agente no resumo, dizendo qual tentativa é quando há mais de uma. */
  const cartao = () => (
    <AgentCard
      node={node!}
      subtreeRunning={tree!.nodes.some((n) => n.status === "running" && node!.subtreeRuns.includes(n.id))}
      inferida={tree!.edges.some((e) => e.inferred && e.to === node!.id)}
      antes={tentativa === null ? null : <p data-testid="tentativa-de">{t("{n}ª tentativa · os números são só dela", { n: tentativa })}</p>}
    />
  );

  // setas trocam de aba (circulares); Home e End vão à primeira e à última; o foco acompanha a aba
  /** Setas, Home e End trocam de aba e levam o foco junto. */
  const teclas = (e: KeyboardEvent<HTMLDivElement>) => {
    const atual = ABAS.findIndex((a) => a.id === aba);
    const to: Record<string, number> = { ArrowLeft: atual - 1, ArrowRight: atual + 1, Home: 0, End: ABAS.length - 1 };
    const next = to[e.key];
    if (next === undefined) return;
    e.preventDefault();
    const { id } = ABAS[(next + ABAS.length) % ABAS.length]!;
    setAba(id);
    document.getElementById(`detail-tab-${id}`)?.focus();
  };

  /** Conteúdo de uma aba, escondido quando não é a escolhida. */
  const panel = (id: Aba, children: ReactNode) => (
    <div role="tabpanel" id={`detail-painel-${id}`} aria-labelledby={`detail-tab-${id}`} hidden={aba !== id}>
      {children}
    </div>
  );

  return (
    <Casca
      rotulo={t("Detalhe do agente")}
      titulo={node ? firstLine(node.name) : t("Agente")}
      chave={`${vez}:${agente}`}
      onClose={onClose}
      cab={
        <>
          {node && <span className="badge">{papelNaTela(node.papel)}</span>}
          {node && (
            <a data-testid="abrir-trace" href={`/traces/${node.id}`}>
              {t("Abrir o trace")}
            </a>
          )}
          {voltar && (
            <button type="button" data-testid="detail-voltar-grupo" onClick={voltar}>
              {t("Voltar ao grupo")}
            </button>
          )}
        </>
      }
    >
        <div role="tablist" aria-label={t("Abas do detalhe")} className="abas-detalhe" onKeyDown={teclas}>
          {ABAS.map((a) => (
            <button
              key={a.id}
              type="button"
              role="tab"
              id={`detail-tab-${a.id}`}
              data-testid={`detail-tab-${a.id}`}
              aria-selected={aba === a.id}
              aria-controls={`detail-painel-${a.id}`}
              aria-label={a.nome && t(a.nome)}
              title={a.dica && t(a.dica)}
              tabIndex={aba === a.id ? 0 : -1}
              onClick={() => setAba(a.id)}
            >
              {t(a.label)}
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
                  <Limitada testid="detail-partes" itens={detail.contexto} render={(p, i) => <Trecho key={i} testid="detail-parte" titulo={traduz(p.nome)} texto={p.texto} cortada={p.cortada} />} />
                ) : (
                  <p>{t(vazio)}</p>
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
                        titulo={p.nome ? `${t(PAPEL[p.papel])} · ${p.nome}` : t(PAPEL[p.papel])}
                        // com texto, é dado e sai igual; sem ele, é a frase do site
                        texto={p.texto ? textoDoPasso(p) : t(textoDoPasso(p) as Chave)}
                        cortada={p.cortada}
                      />
                    )}
                  />
                ) : (
                  <p>{t(vazio)}</p>
                )}
                {rodape(detail.passos, emAndamento) && <p>{t(rodape(detail.passos, emAndamento)!)}</p>}
              </>,
            )}
            {panel(
              "decisoes",
              detail.decisoes.length ? (
                <Decisoes decisoes={detail.decisoes} />
              ) : (
                <p>{t("Nenhuma decisão registrada pela fonte")}</p>
              ),
            )}
            {panel(
              "tokens",
              <>
                <dl className="fields">
                  {LINHAS_TOKENS.map((l) => (
                    <div key={l.campo} data-field={l.campo}>
                      <dt>{t(LABELS[l.campo]!)}</dt>
                      <dd>
                        <Num text={int(l.valor(detail.tokens))} src={{ field: l.campo, runs: agente }} />
                      </dd>
                    </div>
                  ))}
                  <div data-field="usd">
                    <dt>{t(LABELS.usd!)}</dt>
                    <dd>
                      <Num text={custo(detail.tokens)} src={{ field: "usd", runs: agente }} />
                    </dd>
                  </div>
                </dl>
                <h3>{t("Chamadas")}</h3>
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
