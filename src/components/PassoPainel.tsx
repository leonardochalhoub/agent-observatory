"use client";
import { Fragment, type ReactNode, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { chamadaLegivel } from "@/lib/chamada-legivel";
import { duracaoDoPasso } from "@/lib/duracao-do-passo";
import { localAtual, t, traduz } from "@/lib/idioma";
import { linhasDoBloco } from "@/lib/linhas-do-bloco";
import type { PassoDoTrace, PassosDoTrace } from "@/server/trace-passos";
import type { IoMessage, SpanIo } from "@/server/spans";
import { int } from "./format";
import { fraseDoPasso, limpa, veredito } from "./PassoLinha";

const LINHA = 22;
const LINHA_CODIGO = 20;

type Formato = { tipo: "texto"; corpo: string } | { tipo: "codigo"; lang: string; corpo: string } | { tipo: "json"; corpo: string };

function formato(m: IoMessage, saidaEmCodigo?: boolean): Formato {
  // a chamada sai em letra de código, com o comando e as quebras como o agente escreveu
  if (m.role === "tool_call") return { tipo: "codigo", lang: "", corpo: chamadaLegivel(m.text) };
  const limpo = m.text.trim();
  const cerca = /^```([^\n`]*)\n((?:(?!```)[\s\S])*?)\n?```$/.exec(limpo);
  if (cerca) return { tipo: "codigo", lang: cerca[1]!.trim(), corpo: cerca[2]! };
  if (limpo.startsWith("{") || limpo.startsWith("[")) {
    try {
      const v: unknown = JSON.parse(limpo);
      if (v !== null && typeof v === "object") return { tipo: "json", corpo: JSON.stringify(v, null, 2) };
    } catch {
      /* não é JSON: segue como texto */
    }
  }
  // sem nenhuma quebra de verdade, os escapes viram quebra e aspas
  const corpo = m.text.includes("\n") ? m.text : m.text.replace(/\\n/g, "\n").replace(/\\"/g, '"');
  return saidaEmCodigo && m.role === "tool" ? { tipo: "codigo", lang: "", corpo } : { tipo: "texto", corpo };
}

/** O que estas ferramentas devolvem é saída de programa; o que alguém escreveu fica em letra comum. */
const ESCRITAS = new Set(["chamou", "skill", "pesquisou", "pagina"]);
const devolveCodigo = (ferramentas: PassoDoTrace[]) => ferramentas.length > 0 && !ferramentas.some((f) => ESCRITAS.has(f.frase.tipo));

const TRECHO = /(\*\*[^*\n]+\*\*|`[^`\n]+`|\[REDIGIDO:[^\]]*\])/;
function emLinha(texto: string): ReactNode[] {
  return texto.split(TRECHO).map((p, i) => {
    if (i % 2 === 0) return p;
    if (p.startsWith("**")) return <strong key={i}>{emLinha(p.slice(2, -2))}</strong>;
    if (p.startsWith("`")) return <code key={i}>{limpa(p.slice(1, -1))}</code>;
    return <span key={i} className="tno-segredo">{limpa(p)}</span>;
  });
}

/** Título, negrito e código, montados em nós do React (nunca HTML cru); o resto é o texto, linha por linha. */
function Marcado({ texto }: { texto: string }) {
  const linhas = texto.split("\n");
  const nos: ReactNode[] = [];
  for (let i = 0; i < linhas.length; i++) {
    const l = linhas[i]!;
    const fim = i < linhas.length - 1 ? "\n" : "";
    const titulo = /^(#{1,6}) +(.+)$/.exec(l);
    const fecha = l.startsWith("```") ? linhas.indexOf("```", i + 1) : -1;
    if (fecha > i) {
      nos.push(<code key={i} className="tno-codigo">{limpa(linhas.slice(i + 1, fecha).join("\n"))}</code>);
      i = fecha;
    } else if (titulo) {
      const H = titulo[1]!.length <= 2 ? "h3" : "h4";
      nos.push(<H key={i}>{emLinha(titulo[2]!)}</H>);
    } else nos.push(<Fragment key={i}>{emLinha(l)}{fim}</Fragment>);
  }
  return <>{nos}</>;
}

function Corpo({ f, fechado }: { f: Formato; fechado: boolean }) {
  // fechado, linha em branco não gasta uma linha do bloco
  if (f.tipo === "texto") return <Marcado texto={fechado ? f.corpo.trim().replace(/\n(?:[ \t\r]*\n)+/g, "\n") : f.corpo} />;
  return (
    <pre data-formato={f.tipo === "json" ? "json" : undefined}>
      <code>{limpa(f.corpo)}</code>
    </pre>
  );
}

interface DadosDoBloco {
  nome: "recebeu-tarefa" | "entregou" | "recebeu" | "respondeu" | "voltou";
  rotulo: string;
  msgs: IoMessage[];
  vazio: string;
  /** a saída de ferramenta sai em letra de código */
  codigo?: boolean;
  falhou?: boolean;
  extra?: ReactNode;
}

/** Quem mandou, em palavras. */
const quem = (m: IoMessage) =>
  m.role === "tool" ? t("Resultado") : m.role === "system" ? t("Instruções") : m.role === "tool_call" ? (m.name ?? t("não registrado")) : t("Mensagem");

/** O texto como a pessoa lê: a chamada sai arrumada, o resto como veio. */
const visto = (m: IoMessage) => (m.role === "tool_call" ? chamadaLegivel(m.text) : m.text);

function Bloco({ b, aberto, cortado, alternar, avisar }: { b: DadosDoBloco; aberto: boolean; cortado: boolean; alternar: () => void; avisar: () => void }) {
  const formatos = b.msgs.map((m) => formato(m, b.codigo));
  const unico = b.msgs.length <= 1;
  const primeiro = formatos[0];
  const caracteres = b.msgs.reduce((n, m) => n + visto(m).length, 0);
  const [antes, depois = ""] = t("Cortado no banco. O texto inteiro está em {fonte}.").split("{fonte}");
  const copiar = () => {
    void navigator.clipboard?.writeText(limpa(b.msgs.map(visto).join("\n\n"))).then(avisar, () => {});
  };
  return (
    <div data-testid="bloco" data-bloco={b.nome} data-falhou={b.falhou ? "true" : undefined} className="tno-bloco">
      <div className="tno-bloco-cab">
        <span data-testid="bloco-rotulo" className="tno-rotulo">{b.rotulo}</span>
        {unico && primeiro?.tipo === "codigo" && primeiro.lang && <span data-testid="bloco-linguagem" className="tno-papel">{primeiro.lang}</span>}
        <span className="tno-acoes">
          {(cortado || aberto) && (
            <button type="button" className="tno-btn" aria-expanded={aberto} onClick={alternar}>
              {aberto ? t("Mostrar menos") : t("Ver tudo ({n} caracteres)", { n: int(caracteres) })}
            </button>
          )}
          {b.msgs.length > 0 && (
            <button type="button" className="tno-btn" onClick={copiar}>
              {t("Copiar")}
            </button>
          )}
        </span>
      </div>
      {b.extra}
      <div className="tno-caixa" data-caixa={b.nome} data-linha={formatos.length > 0 && formatos.every((f) => f.tipo !== "texto") ? LINHA_CODIGO : LINHA} data-aberto={aberto} data-testid={unico ? "bloco-texto" : undefined}>
        <div>
          {b.msgs.length === 0 ? (
            <span className="muted">{b.vazio}</span>
          ) : unico ? (
            <Corpo f={primeiro!} fechado={!aberto} />
          ) : (
            b.msgs.map((m, i) => {
              const f = formatos[i]!;
              return (
                <div key={i}>
                  <p className="tno-papel">
                    <span data-testid="bloco-papel">{quem(m)}</span>
                    {f.tipo === "codigo" && f.lang && <span data-testid="bloco-linguagem"> {f.lang}</span>}
                  </p>
                  <div data-testid="bloco-texto" className="tno-msg">
                    <Corpo f={f} fechado={!aberto} />
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
      {b.msgs.filter((m) => m.truncated).map((m, i) => (
        <p key={i} data-testid="bloco-corte" className="tno-corte">
          {antes}
          <code data-testid="bloco-fonte">{m.fonte}</code>
          {depois}
        </p>
      ))}
    </div>
  );
}

const pedeIo = async (run: string, passo: string, signal: AbortSignal): Promise<SpanIo | null> =>
  fetch(`/api/runs/${encodeURIComponent(run)}/spans/${encodeURIComponent(passo)}/io`, { signal })
    .then(async (r) => (r.ok ? ((await r.json()) as SpanIo) : null))
    .catch(() => null);

/** Botão fechado com o tamanho do que guarda. */
type Gaveta = { chave: string; rotulo: string; caracteres: number; conteudo: () => ReactNode };

/** O contexto do trabalho inteiro só é pedido quando a pessoa abre. */
function ContextoRemoto({ run, ids }: { run: string; ids: string[] }) {
  const [tentativa, setTentativa] = useState(0);
  const [res, setRes] = useState<{ chave: string; msgs: IoMessage[] | null } | null>(null);
  const lista = ids.join(",");
  const chave = `${lista}#${tentativa}`;
  useEffect(() => {
    const pedido = new AbortController();
    void Promise.all(lista.split(",").map((id) => pedeIo(run, id, pedido.signal))).then((ios) => {
      // um item que falhe derruba o todo: contexto pela metade pareceria inteiro
      const msgs = ios.every((io) => io !== null) ? ios.flatMap((io) => [...io!.input, ...io!.output]) : null;
      if (!pedido.signal.aborted) setRes({ chave: `${lista}#${tentativa}`, msgs });
    });
    return () => pedido.abort();
  }, [run, lista, tentativa]);
  if (res?.chave !== chave) return <p className="muted">{t("Carregando…")}</p>;
  if (res.msgs === null)
    return (
      <div className="trace-erro">
        <div role="alert">{t("Não foi possível ler o contexto.")}</div>
        <button type="button" className="tno-btn" onClick={() => setTentativa((n) => n + 1)}>
          {t("Tentar de novo")}
        </button>
      </div>
    );
  if (res.msgs.length === 0) return <p className="muted">{t("não registrado")}</p>;
  return <>{res.msgs.map((m, i) => <div key={i} className="tno-gaveta-texto">{limpa(m.text)}</div>)}</>;
}

export function PassoPainel({ run, passo, dados, duracaoMs, posicao, emAndamento, voltar }: { run: string; passo: PassoDoTrace | null; dados: PassosDoTrace; duracaoMs: number | null; posicao: number; emAndamento: boolean; voltar: () => void }) {
  const [tentativa, setTentativa] = useState(0);
  const [res, setRes] = useState<{ chave: string; io: SpanIo | null } | null>(null);
  const [abertos, setAbertos] = useState<Record<string, boolean>>({});
  const [cortados, setCortados] = useState("");
  const [gaveta, setGaveta] = useState<string | null>(null);
  const [aviso, setAviso] = useState("");
  const painel = useRef<HTMLElement>(null);
  const dentro = useRef<HTMLDivElement>(null);
  const titulo = useId();
  const id = passo?.id ?? null;
  const chave = `${id}#${tentativa}`;
  // só o passo escolhido é pedido; trocar de passo cancela o pedido anterior
  useEffect(() => {
    if (id === null) return;
    const pedido = new AbortController();
    void pedeIo(run, id, pedido.signal).then((io) => {
      if (!pedido.signal.aborted) setRes({ chave: `${id}#${tentativa}`, io });
    });
    return () => pedido.abort();
  }, [run, id, tentativa]);

  // as linhas de cada bloco saem da altura do painel; o que passa fica atrás de "Ver tudo"
  const medir = () => {
    const el = painel.current;
    const conteudo = dentro.current;
    if (!el || !conteudo) return;
    const caixas = [...conteudo.querySelectorAll<HTMLElement>("[data-caixa]")];
    if (caixas.length === 0) return;
    const celular = window.matchMedia("(max-width: 899px)").matches;
    const alto = (e: Element) => e.getBoundingClientRect().height;
    const estilo = getComputedStyle(el);
    const bordas = alto(el) - el.clientHeight + parseFloat(estilo.paddingTop) + parseFloat(estilo.paddingBottom);
    const fixa = alto(conteudo) - caixas.reduce((n, c) => n + alto(c), 0) + bordas;
    const precisa = caixas.map((c) => Math.ceil(alto(c.firstElementChild!) / LINHA - 0.01));
    const { a, b } = linhasDoBloco({ alturaArea: celular ? window.innerHeight : alto(el), alturaFixa: fixa + 2 * LINHA, alturaLinha: LINHA, precisaA: precisa[0] ?? 0, precisaB: precisa[1] ?? 0 });
    const fora: string[] = [];
    caixas.forEach((c, i) => {
      const linha = Number(c.dataset.linha);
      const max = Math.floor(((i === 0 ? a : b) * LINHA) / linha) * linha;
      if (alto(c.firstElementChild!) > max + 0.5) fora.push(c.dataset.caixa!);
      const valor = c.dataset.aberto === "true" ? "" : `${max}px`;
      if (c.style.maxHeight !== valor) c.style.maxHeight = valor;
    });
    setCortados(fora.join(" "));
  };
  useLayoutEffect(medir);
  useEffect(() => {
    const ro = new ResizeObserver(medir);
    if (painel.current) ro.observe(painel.current);
    if (dentro.current) ro.observe(dentro.current);
    window.addEventListener("resize", medir);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", medir);
    };
  }, []);

  const atual = res?.chave === chave ? res : null;
  const io = atual?.io ?? null;
  const blocos: DadosDoBloco[] = [];
  const gavetas: Gaveta[] = [];
  const texto = (msgs: IoMessage[]) => msgs.map((m) => limpa(m.text)).join("\n\n");
  const literal = (msgs: IoMessage[]) => () => <div className="tno-gaveta-texto">{texto(msgs)}</div>;
  if (passo === null) {
    blocos.push(
      { nome: "recebeu-tarefa", rotulo: t("Recebeu a tarefa"), msgs: dados.recebeu ? [dados.recebeu] : [], vazio: t("não registrado") },
      { nome: "entregou", rotulo: emAndamento ? t("Última resposta") : t("Entregou"), msgs: dados.entregou ? [dados.entregou] : [], vazio: t("Sem resposta registrada.") },
    );
    if (dados.contexto.length > 0)
      gavetas.push({ chave: "contexto", rotulo: t("Contexto do Orca"), caracteres: dados.contexto.reduce((n, c) => n + c.caracteres, 0), conteudo: () => <ContextoRemoto run={run} ids={dados.contexto.map((c) => c.id)} /> });
  } else if (io) {
    const nomes = new Set(dados.contexto.map((c) => c.nome));
    const contexto = io.input.filter((m) => nomes.has(m.role));
    const raciocinio = io.output.filter((m) => m.role === "thinking" && m.text.trim() !== "");
    const entrada = io.input.filter((m) => !nomes.has(m.role));
    const saida = io.output.filter((m) => m.role !== "thinking");
    const julgou = passo.kind === "julgamento";
    const ferramenta = passo.kind === "ferramenta";
    const v = julgou ? io.veredito : undefined;
    const falhou = ferramenta && passo.erro;
    // o que o modelo recebe são as saídas das ferramentas do passo anterior
    const anterior = passo.kind === "modelo" ? dados.passos[dados.passos.findIndex((p) => p.id === passo.id) - 1] : undefined;
    blocos.push(
      { nome: "recebeu", rotulo: julgou ? t("Recebeu para avaliar") : t("Recebeu"), msgs: entrada, vazio: t("não registrado"), codigo: devolveCodigo(anterior?.filhos ?? []) },
      {
        nome: ferramenta ? "voltou" : "respondeu",
        rotulo: julgou ? t("Veredito") : falhou ? `✕ ${t("Falhou")}` : ferramenta ? t("Voltou") : t("Respondeu"),
        msgs: saida,
        vazio: t("Sem resposta registrada."),
        codigo: ferramenta && devolveCodigo([passo]),
        falhou,
        extra: v && <p data-testid="bloco-veredito" className="tno-veredito">{`${v.verdict ? veredito(v.verdict) : t("não registrado")} · ${v.judgeType ? traduz(v.judgeType) : t("não registrado")}`}</p>,
      },
    );
    if (contexto.length > 0) gavetas.push({ chave: "contexto", rotulo: t("Contexto do Orca"), caracteres: texto(contexto).length, conteudo: literal(contexto) });
    if (raciocinio.length > 0) gavetas.push({ chave: "raciocinio", rotulo: t("Raciocínio"), caracteres: texto(raciocinio).length, conteudo: literal(raciocinio) });
    const chamada = ferramenta ? io.input.find((m) => m.role === "tool_call") : undefined;
    if (chamada) {
      let args = chamada.text;
      try {
        args = JSON.stringify(JSON.parse(chamada.text), null, 2);
      } catch {
        /* chamada livre, sem JSON: fica como veio */
      }
      gavetas.push({ chave: "args", rotulo: t("Argumentos · JSON"), caracteres: chamada.text.length, conteudo: () => <pre data-formato="json">{limpa(args)}</pre> });
    }
    const bruto = JSON.stringify(io, null, 2);
    gavetas.push({ chave: "bruto", rotulo: t("Dados brutos · JSON"), caracteres: bruto.length, conteudo: () => <pre>{limpa(bruto)}</pre> });
  }
  const nome = passo ? fraseDoPasso(passo) : t("O trabalho inteiro");
  const aberta = gavetas.find((g) => g.chave === gaveta);
  const onde = passo ? t("passo {n} de {total}", { n: int(posicao), total: int(dados.total) }) : t(dados.total === 1 ? "{n} passo" : "{n} passos", { n: int(dados.total) });
  const ms = passo ? (passo.inicioMs === null ? null : passo.duracaoMs) : duracaoMs;
  const durou = ms === null ? t("não registrado") : traduz(duracaoDoPasso(ms, localAtual()));
  const resumo = `${onde} · ${durou}`;
  return (
    <section ref={painel} role="region" aria-labelledby={titulo} tabIndex={0} data-testid="painel" className="tno-painel">
      <div ref={dentro} className="tno-painel-in">
        <div data-testid="painel-cab" className="tno-painel-cab">
          <button type="button" className="tno-btn tno-voltar" onClick={voltar}>
            {t("← Passos")}
          </button>
          <h2 id={titulo} data-testid="painel-titulo" className="tno-nome" title={nome}>{nome}</h2>
          <span data-testid="painel-meta" className="tno-painel-meta" title={resumo}>{resumo}</span>
          {/* na linha do título, para o aviso não tirar altura do texto */}
          <div aria-live="polite" className="tno-aviso">
            {aviso}
          </div>
        </div>
        {passo !== null && atual === null && <p className="muted">{t("Carregando…")}</p>}
        {passo !== null && atual !== null && io === null && (
          <div className="trace-erro">
            <div role="alert">{t("Não foi possível ler a entrada e a saída deste passo.")}</div>
            <button type="button" className="tno-btn" onClick={() => setTentativa((n) => n + 1)}>
              {t("Tentar de novo")}
            </button>
          </div>
        )}
        {blocos.map((b) => (
          <Bloco key={b.nome} b={b} aberto={!!abertos[b.nome]} cortado={cortados.split(" ").includes(b.nome)} alternar={() => setAbertos((a) => ({ ...a, [b.nome]: !a[b.nome] }))} avisar={() => setAviso(t("Copiado"))} />
        ))}
        {(gavetas.length > 0 || passo !== null) && (
          <div data-testid="botoes-painel" className="tno-botoes">
            {gavetas.map((g) => (
              <button key={g.chave} type="button" className="tno-btn" aria-expanded={gaveta === g.chave} onClick={() => setGaveta((x) => (x === g.chave ? null : g.chave))}>
                {`${g.rotulo} · ${t("{n} caracteres", { n: int(g.caracteres) })}`}
              </button>
            ))}
            {passo !== null && (
              <a className="tno-btn" href={`/api/traces/${run}/json?passo=${encodeURIComponent(passo.id)}`}>
                {t("Baixar JSON")}
              </a>
            )}
            {passo?.trace !== undefined && (
              <a className="tno-btn" href={`/traces/${passo.trace}`}>
                {t("Abrir o trace")}
              </a>
            )}
          </div>
        )}
      </div>
      {aberta && <div className="tno-gaveta">{aberta.conteudo()}</div>}
    </section>
  );
}
