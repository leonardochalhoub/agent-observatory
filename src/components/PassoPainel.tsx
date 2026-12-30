"use client";
import { Fragment, type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";
import { chamadaLegivel } from "@/lib/chamada-legivel";
import { t, traduz } from "@/lib/idioma";
import type { PassoDoTrace, PassosDoTrace } from "@/server/trace-passos";
import type { IoMessage, SpanIo } from "@/server/spans";
import { int } from "./format";
import { fraseDoPasso, limpa, veredito } from "./PassoLinha";

export type Parte = "entrada" | "saida" | "metadados";

/** 20 linhas de 20 px: o que passa disso fica atrás de "Ver tudo". */
const ALTURA_FECHADA = 400;

type Formato = { tipo: "texto"; corpo: string } | { tipo: "codigo"; lang: string; corpo: string } | { tipo: "json"; corpo: string };

const CADEIA = /"(?:[^"\\]|\\.)*"/y;
const TOKEN = /[^\s{}[\],:"]+/y;

/**
 * Recuo de um JSON sem tocar nos tokens: texto, número, true/false/null saem como vieram
 * (JSON.parse + JSON.stringify perderia dígitos de inteiro grande e reescreveria expoentes).
 * Devolve null quando não é JSON.
 */
function reformataJson(texto: string): string | null {
  try {
    JSON.parse(texto); // só confirma que é JSON; o valor não é usado
  } catch {
    return null;
  }
  /** Indenta um JSON: quebra de linha mais o recuo do nível. */
  const quebra = (n: number) => "\n" + "  ".repeat(n);
  let saida = "";
  let nivel = 0;
  let i = 0;
  while (i < texto.length) {
    const c = texto[i]!;
    if (/\s/.test(c)) {
      i++;
    } else if (c === '"') {
      CADEIA.lastIndex = i;
      const m = CADEIA.exec(texto)!;
      saida += m[0];
      i += m[0].length;
    } else if (c === "{" || c === "[") {
      const fecha = c === "{" ? "}" : "]";
      let j = i + 1;
      while (j < texto.length && /\s/.test(texto[j]!)) j++;
      if (texto[j] === fecha) {
        saida += c + fecha; // vazio fica {} ou []
        i = j + 1;
      } else {
        nivel++;
        saida += c + quebra(nivel);
        i++;
      }
    } else if (c === "}" || c === "]") {
      nivel--;
      saida += quebra(nivel) + c;
      i++;
    } else if (c === ",") {
      saida += "," + quebra(nivel);
      i++;
    } else if (c === ":") {
      saida += ": ";
      i++;
    } else {
      TOKEN.lastIndex = i;
      const m = TOKEN.exec(texto)!;
      saida += m[0];
      i += m[0].length;
    }
  }
  return saida;
}

/** Decide como mostrar a mensagem: código, JSON indentado ou texto. */
function formato(m: IoMessage, saidaEmCodigo?: boolean): Formato {
  // a chamada sai em letra de código, com o comando e as quebras como o agente escreveu
  if (m.role === "tool_call") return { tipo: "codigo", lang: "", corpo: chamadaLegivel(m.text) };
  const limpo = m.text.trim();
  const cerca = /^```([^\n`]*)\n((?:(?!```)[\s\S])*?)\n?```$/.exec(limpo);
  if (cerca) return { tipo: "codigo", lang: cerca[1]!.trim(), corpo: cerca[2]! };
  if (limpo.startsWith("{") || limpo.startsWith("[")) {
    // não é JSON: segue como texto
    const arrumado = reformataJson(limpo);
    if (arrumado !== null) return { tipo: "json", corpo: arrumado };
  }
  // sem nenhuma quebra de verdade, os escapes viram quebra e aspas
  const corpo = m.text.includes("\n") ? m.text : m.text.replace(/\\n/g, "\n").replace(/\\"/g, '"');
  return saidaEmCodigo && m.role === "tool" ? { tipo: "codigo", lang: "", corpo } : { tipo: "texto", corpo };
}

/** O que estas ferramentas devolvem é saída de programa; o que alguém escreveu fica em letra comum. */
const ESCRITAS = new Set(["chamou", "skill", "pesquisou", "pagina"]);
/** Diz se o retorno é saída de programa: há ferramentas e nenhuma devolve texto escrito por alguém. */
const devolveCodigo = (ferramentas: PassoDoTrace[]) => ferramentas.length > 0 && !ferramentas.some((f) => ESCRITAS.has(f.frase.tipo));

const TRECHO = /(\*\*[^*\n]+\*\*|`[^`\n]+`|\[REDIGIDO:[^\]]*\])/;
/** Converte negrito, código e trecho redigido de uma linha em nós do React. */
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

/** Corpo de uma mensagem: texto marcado ou bloco de código; fechado, sem linhas em branco. */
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
}

/** Quem mandou, em palavras. */
const quem = (m: IoMessage) =>
  m.role === "tool" ? t("Resultado") : m.role === "system" ? t("Instruções") : m.role === "tool_call" ? (m.name ?? t("não registrado")) : t("Mensagem");

/** O texto como a pessoa lê: a chamada sai arrumada, o resto como veio. */
const visto = (m: IoMessage) => (m.role === "tool_call" ? chamadaLegivel(m.text) : m.text);

/** Bloco de um passo, com rótulo, mensagens, "Ver tudo" e "Copiar"; sem mensagem, mostra o texto de vazio e, se cortado, a fonte. */
function Bloco({ b, avisar, previa = false, inteiro = false }: { b: DadosDoBloco; avisar: () => void; previa?: boolean; inteiro?: boolean }) {
  const [aberto, setAberto] = useState(false);
  const [cortado, setCortado] = useState(false);
  const dentro = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = dentro.current;
    if (!el) return;
    /** Vê se o conteúdo passa da altura fechada, para oferecer "Ver tudo". */
    const medir = () => setCortado(el.getBoundingClientRect().height > (previa ? 40 : ALTURA_FECHADA) + 0.5);
    medir();
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    return () => ro.disconnect();
  }, [previa]);
  const formatos = b.msgs.map((m) => formato(m, b.codigo));
  const unico = b.msgs.length <= 1;
  const primeiro = formatos[0];
  const caracteres = b.msgs.reduce((n, m) => n + visto(m).length, 0);
  const [antes, depois = ""] = t("Cortado no banco. O texto inteiro está em {fonte}.").split("{fonte}");
  /** Copia o texto do bloco e avisa; falhando, segue o comportamento do bloco. */
  const copiar = () => {
    void navigator.clipboard?.writeText(limpa(b.msgs.map(visto).join("\n\n"))).then(avisar, () => {});
  };
  return (
    <div data-testid="bloco" data-bloco={b.nome} data-falhou={b.falhou ? "true" : undefined} className="tno-bloco">
      <div className="tno-bloco-cab">
        <span data-testid="bloco-rotulo" className="tno-rotulo">{b.rotulo}</span>
        {unico && primeiro?.tipo === "codigo" && primeiro.lang && <span data-testid="bloco-linguagem" className="tno-papel">{primeiro.lang}</span>}
        <span className="tno-acoes">
          {!inteiro && (cortado || aberto) && (
            <button type="button" className="tno-btn" aria-expanded={aberto} onClick={() => setAberto((a) => !a)}>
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
      <div className="tno-caixa" data-caixa={b.nome} data-linha="20" data-aberto={inteiro || aberto} data-previa={previa && !aberto} data-testid={unico ? "bloco-texto" : undefined}>
        <div ref={dentro}>
          {b.msgs.length === 0 ? (
            <span className="muted">{b.vazio}</span>
          ) : unico ? (
            <Corpo f={primeiro!} fechado={!inteiro && !aberto} />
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
                    <Corpo f={f} fechado={!inteiro && !aberto} />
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

/** Pede a entrada e a saída de um passo; null se falhar. */
const pedeIo = async (run: string, passo: string, signal: AbortSignal): Promise<SpanIo | null> =>
  fetch(`/api/runs/${encodeURIComponent(run)}/spans/${encodeURIComponent(passo)}/io`, { signal })
    .then(async (r) => (r.ok ? ((await r.json()) as SpanIo) : null))
    .catch(() => null);

/** Botão fechado com o tamanho do que guarda. */
type Gaveta = { chave: string; rotulo: string; caracteres: number; conteudo: () => ReactNode };

/** Os botões das gavetas (com `extra` ao lado) e a gaveta aberta. */
function Gavetas({ gavetas, extra }: { gavetas: Gaveta[]; extra?: ReactNode }) {
  const [gaveta, setGaveta] = useState<string | null>(null);
  const aberta = gavetas.find((g) => g.chave === gaveta);
  return (
    <>
      <div data-testid="botoes-painel" className="tno-botoes">
        {gavetas.map((g) => (
          <button key={g.chave} type="button" className="tno-btn" aria-expanded={gaveta === g.chave} onClick={() => setGaveta((x) => (x === g.chave ? null : g.chave))}>
            {`${g.rotulo} · ${t("{n} caracteres", { n: int(g.caracteres) })}`}
          </button>
        ))}
        {extra}
      </div>
      {aberta && <div className="tno-gaveta">{aberta.conteudo()}</div>}
    </>
  );
}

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

/** Junta as mensagens num texto só, separadas por linha em branco. */
const texto = (msgs: IoMessage[]) => msgs.map((m) => limpa(m.text)).join("\n\n");
/** Devolve a função que desenha as mensagens como texto puro na gaveta. */
const literal = (msgs: IoMessage[]) => () => <div className="tno-gaveta-texto">{texto(msgs)}</div>;

/** "O trabalho inteiro": o que o agente recebeu, o que entregou e o contexto. */
export function Inteiro({ run, dados, emAndamento }: { run: string; dados: PassosDoTrace; emAndamento: boolean }) {
  const [aviso, setAviso] = useState("");
  const [aberto, setAberto] = useState(false);
  const blocos: DadosDoBloco[] = [
    { nome: "recebeu-tarefa", rotulo: t("Recebeu a tarefa"), msgs: dados.recebeu ? [dados.recebeu] : [], vazio: t("não registrado") },
    { nome: "entregou", rotulo: emAndamento ? t("Última resposta") : t("Entregou"), msgs: dados.entregou ? [dados.entregou] : [], vazio: t("Sem resposta registrada.") },
  ];
  const contexto: Gaveta = { chave: "contexto", rotulo: t("Contexto do Orca"), caracteres: dados.contexto.reduce((n, c) => n + c.caracteres, 0), conteudo: /** Argumentos da chamada em JSON, como a gaveta os mostra. */ () => <ContextoRemoto run={run} ids={dados.contexto.map((c) => c.id)} /> };
  return (
    <div className="tno-trabalho">
      <details onToggle={(e) => setAberto(e.currentTarget.open)}>
        <summary aria-controls="tno-inteiro-corpo">{t("O trabalho inteiro")}</summary>
      </details>
      <section id="tno-inteiro-corpo" data-testid="inteiro" className="tno-inteiro" aria-label={t("O trabalho inteiro")} tabIndex={0}>
        {/* sem nenhum passo, este é o único painel da página */}
        <div data-testid={dados.passos.length === 0 ? "painel" : undefined} className="tno-inteiro-in">
          {blocos.map((b) => (
            <Bloco key={b.nome} b={b} previa={!aberto} inteiro={aberto} avisar={() => setAviso(t("Copiado"))} />
          ))}
          {dados.contexto.length > 0 && <Gavetas gavetas={[contexto]} />}
          <div aria-live="polite" className="tno-aviso">{aviso}</div>
        </div>
      </section>
    </div>
  );
}

/** As partes abertas de um passo. Só monta com alguma aberta: o /io é pedido aí, e cancelado quando fecha. */
export function PassoPainel({ run, passo, dados, abertas }: { run: string; passo: PassoDoTrace; dados: PassosDoTrace; abertas: Parte[] }) {
  const [tentativa, setTentativa] = useState(0);
  const [res, setRes] = useState<{ chave: string; io: SpanIo | null } | null>(null);
  const [aviso, setAviso] = useState("");
  const id = passo.id;
  const chave = `${id}#${tentativa}`;
  useEffect(() => {
    const pedido = new AbortController();
    void pedeIo(run, id, pedido.signal).then((io) => {
      if (!pedido.signal.aborted) setRes({ chave: `${id}#${tentativa}`, io });
    });
    return () => pedido.abort();
  }, [run, id, tentativa]);

  const atual = res?.chave === chave ? res : null;
  const io = atual?.io ?? null;
  /** Marca o aviso de texto copiado. */
  const avisar = () => setAviso(t("Copiado"));

  /** Monta uma parte aberta do passo (entrada, saída ou metadados); sem a resposta do pedido, nada. */
  const parte = (nome: Parte): ReactNode => {
    if (!io) return null;
    const nomes = new Set(dados.contexto.map((c) => c.nome));
    const julgou = passo.kind === "julgamento";
    const ferramenta = passo.kind === "ferramenta";
    if (nome === "entrada") {
      // o que o modelo recebe são as saídas das ferramentas do passo anterior
      const anterior = passo.kind === "modelo" ? dados.passos[dados.passos.findIndex((p) => p.id === id) - 1] : undefined;
      const b: DadosDoBloco = { nome: "recebeu", rotulo: julgou ? t("Recebeu para avaliar") : t("Recebeu"), msgs: io.input.filter((m) => !nomes.has(m.role)), vazio: t("não registrado"), codigo: devolveCodigo(anterior?.filhos ?? []) };
      return <Bloco b={b} avisar={avisar} />;
    }
    if (nome === "saida") {
      const falhou = ferramenta && passo.erro;
      const b: DadosDoBloco = {
        nome: ferramenta ? "voltou" : "respondeu",
        rotulo: julgou ? t("Veredito") : falhou ? `✕ ${t("Falhou")}` : ferramenta ? t("Voltou") : t("Respondeu"),
        msgs: io.output.filter((m) => m.role !== "thinking"),
        vazio: passo.frase.tipo === "semTexto" ? fraseDoPasso(passo) : t("Sem resposta registrada."),
        codigo: ferramenta && devolveCodigo([passo]),
        falhou,
      };
      return <Bloco b={b} avisar={avisar} />;
    }
    const contexto = io.input.filter((m) => nomes.has(m.role));
    const raciocinio = io.output.filter((m) => m.role === "thinking" && m.text.trim() !== "");
    const gavetas: Gaveta[] = [];
    if (contexto.length > 0) gavetas.push({ chave: "contexto", rotulo: t("Contexto do Orca"), caracteres: texto(contexto).length, conteudo: literal(contexto) });
    if (raciocinio.length > 0) gavetas.push({ chave: "raciocinio", rotulo: t("Raciocínio"), caracteres: texto(raciocinio).length, conteudo: literal(raciocinio) });
    const chamada = ferramenta ? io.input.find((m) => m.role === "tool_call") : undefined;
    if (chamada) {
      // chamada livre, sem JSON: fica como veio
      const args = reformataJson(chamada.text) ?? chamada.text;
      gavetas.push({ chave: "args", rotulo: t("Argumentos · JSON"), caracteres: chamada.text.length, conteudo: /** Conteúdo da gaveta dos argumentos da chamada. */ () => <pre data-formato="json">{limpa(args)}</pre> });
    }
    const bruto = JSON.stringify(io, null, 2);
    gavetas.push({ chave: "bruto", rotulo: t("Dados brutos · JSON"), caracteres: bruto.length, conteudo: /** Conteúdo da gaveta dos dados brutos. */ () => <pre>{limpa(bruto)}</pre> });
    const v = julgou ? io.veredito : undefined;
    return (
      <>
        {passo.inicioMs !== null && <p className="tno-papel">{t("Início")}: {relogio(passo.inicioMs)}</p>}
        {v && <p data-testid="bloco-veredito" className="tno-veredito">{`${v.verdict ? veredito(v.verdict) : t("não registrado")} · ${v.judgeType ? traduz(v.judgeType) : t("não registrado")}`}</p>}
        <Gavetas
          gavetas={gavetas}
          extra={
            <>
              <a className="tno-btn" href={`/api/traces/${run}/json?passo=${encodeURIComponent(id)}`}>
                {t("Baixar JSON")}
              </a>
              {passo.trace !== undefined && (
                <a className="tno-btn" href={`/traces/${passo.trace}`}>
                  {t("Abrir o trace")}
                </a>
              )}
            </>
          }
        />
      </>
    );
  };

  const ORDEM: Parte[] = ["entrada", "saida", "metadados"];
  return (
    <div data-testid="painel" className="tno-painel">
      {atual === null && <p className="muted">{t("Carregando…")}</p>}
      {atual !== null && io === null && (
        <div className="trace-erro">
          <div role="alert">{t("Não foi possível ler a entrada e a saída deste passo.")}</div>
          <button type="button" className="tno-btn" onClick={() => setTentativa((n) => n + 1)}>
            {t("Tentar de novo")}
          </button>
        </div>
      )}
      {ORDEM.filter((p) => abertas.includes(p)).map((p) => (
        <div key={p} id={`passo-${id}-${p}`} data-parte={p} className="tno-parte">
          {parte(p)}
        </div>
      ))}
      <div aria-live="polite" className="tno-aviso">{aviso}</div>
    </div>
  );
}

/** Desde o início do trace: mm:ss, ou h:mm:ss a partir de 1 h. */
function relogio(ms: number): string {
  const s = Math.floor(ms / 1000);
  /** Número com dois dígitos. */
  const dois = (n: number) => String(n).padStart(2, "0");
  const resto = `${dois(Math.floor(s / 60) % 60)}:${dois(s % 60)}`;
  return s >= 3600 ? `${Math.floor(s / 3600)}:${resto}` : resto;
}
