"use client";
// A aba Conversa da tarefa: tudo o que foi dito e feito nela, com os detalhes ao lado. Só lê; texto de fora sai como texto do React.
// Marcação e contas do desenho aprovado (tests/fixtures/conversa-desenho).
import "./agile.css";
import "./muda.css";
import "./conversa.css";
import { Fragment, useEffect, useId, useLayoutEffect, useRef, useState, type FocusEvent, type ReactNode } from "react";
import { Icone, Sinal, iniciais } from "./agile-pecas";
import { ComentarioDono } from "./ComentarioDono";
import { useBusca, useLiveCalmo } from "./data";
import { Estado } from "./Estado";
import { dataCurta, dataDoPasso, dateTime, duration, int, intervaloDeMarcos, NO_DATA, usd } from "./format";
import { CampoEpico, CampoPontos } from "./MudaHistoria";
import { PainelPontos } from "./PainelPontos";
import { AUTOR } from "./Rodape";
import { celulas, ehRegua, ehTabela } from "./Spec";
import { acharLinks, limiteAoVivo, marcas, montar, nomeDoAutor, rotuloMais, separaAnexos, temMais, visiveis, type Ac, type Vista } from "@/lib/conversa";
import { localAtual, t, type Chave } from "@/lib/idioma";
import { linhasDoRascunho } from "@/lib/rascunho";
import FONTES from "@/i18n/fontes.json";
import { blocos, estadoDaTarefa, pedacos, type Pedaco } from "@/lib/tarefa";
import type { Agile, Historia as HistoriaDaArvore } from "@/server/agile/arvore";
import type { Historia as HistoriaDaConversa, Pergunta, Rascunho } from "@/server/agile/conversas";

export type BuscaDaConversa = { data: HistoriaDaConversa | null; falhou: boolean; tentar: () => void };
/** A árvore do Agile que a aba lê: o painel de Pontos e os campos da coluna de detalhes leem a mesma busca. */
type BuscaDaArvore = { data: Agile | null; falhou: boolean; tentar: () => void };
type Comentario = Extract<Ac, { tipo: "comentario" }>;
/** O que a gaveta da Agile acrescenta à conversa. `custo`: `null` sem execução; `undefined` enquanto não chegou. */
export type NaGaveta = { custo: number | null | undefined; pediu: string | null; corpo: ReactNode };

const LINHAS = 20;
const CELULAR = "(max-width: 899px)";
const IC = {
  abre: "M6 3.5 10.5 8 6 12.5",
  busca: "M7 12A5 5 0 1 0 7 2a5 5 0 0 0 0 10z M10.7 10.7 14 14",
  lapis: "M10.8 2.7l2.5 2.5-7.8 7.8-3.2.7.7-3.2z",
  liga: "M6.5 9.5l3-3M7 4.5l1.2-1.2a3 3 0 0 1 4.3 4.3L11.3 8.8M9 11.5l-1.2 1.2a3 3 0 0 1-4.3-4.3L4.7 7.2",
  pr: "M4.5 5.5v5M4.5 5.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z M4.5 13.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z M11.5 13.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z M11.5 10.5V6a2 2 0 0 0-2-2H8",
  ordem: "M4.5 3v10M2.5 11l2 2 2-2M9 4h5M9 8h3.5M9 12h2",
  foto: "M2.5 3.5h11v9h-11z M2.5 10.5l3-3 3 3 2-2 3 3",
  certo: "M3.5 8.5l3 3 6-7",
  clipe: "M12.5 7.5l-5 5a3 3 0 0 1-4.2-4.2l5.4-5.4a2 2 0 0 1 2.8 2.8l-5.3 5.3a1 1 0 0 1-1.4-1.4l4.6-4.6",
};

/** Ícone menor que o de 16 px da aba Agile. */
const Menor = ({ d, lado }: { d: string; lado: number }) => (
  <svg viewBox="0 0 16 16" width={lado} height={lado} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={d} />
  </svg>
);

/** O texto traduzido com cada `{lugar}` trocado por um elemento. */
const frase = (chave: Chave, valores: Record<string, ReactNode>) =>
  t(chave)
    .split(/(\{\w+\})/)
    .map((p, i) => <Fragment key={i}>{/^\{\w+\}$/.test(p) ? valores[p.slice(1, -1)] : p}</Fragment>);

/** Várias frases numa chave só, separadas por " · ". */
const partes = (chave: Chave) => t(chave).split(" · ");

// "Comentários" mora em fontes.json, que fica fora da tabela geral (como em Fontes.tsx)
/** A palavra "Comentários" na língua da tela, tirada da tabela de Fontes. */
function palavraComentarios(): string {
  const lingua = localAtual().slice(0, 2);
  return lingua === "pt" ? "Comentários" : FONTES["Comentários"][lingua === "es" ? 0 : 1]!;
}

/** O texto com os trechos que casam com a busca destacados. */
const Marcado = ({ texto, termo }: { texto: string; termo: string }) =>
  marcas(texto, termo).map((p, i) => (p.marca ? <mark key={i}>{p.texto}</mark> : <Fragment key={i}>{p.texto}</Fragment>));

/** O texto com os links reconhecidos clicáveis, em outra aba, e a busca destacada. */
function Ligado({ texto, termo }: { texto: string; termo: string }) {
  return acharLinks(texto).map((p, i) =>
    p.tipo === "link" ? (
      <a key={i} href={p.href} target="_blank" rel="noopener noreferrer"><Marcado texto={p.texto} termo={termo} /></a>
    ) : (
      <Marcado key={i} texto={p.texto} termo={termo} />
    ),
  );
}

/** Desenha os pedaços de uma linha: código, negrito ou texto com links. */
const Trechos = ({ l, termo }: { l: Pedaco[]; termo: string }) =>
  l.map((p, i) =>
    p.tipo === "codigo" ? (
      <code key={i}><Marcado texto={p.texto} termo={termo} /></code>
    ) : p.tipo === "forte" ? (
      <strong key={i}><Ligado texto={p.texto} termo={termo} /></strong>
    ) : (
      <Ligado key={i} texto={p.texto} termo={termo} />
    ),
  );

/** Separa o texto em cercas de código, tabelas e o resto (parágrafos e listas). */
function partesDe(texto: string): { tipo: "codigo" | "tabela" | "prosa"; linhas: string[] }[] {
  const saida: { tipo: "codigo" | "tabela" | "prosa"; linhas: string[] }[] = [];
  let cerca = false;
  for (const linha of texto.replace(/\r\n?/g, "\n").split("\n")) {
    if (linha.trim().startsWith("```")) {
      cerca = !cerca;
      saida.push({ tipo: cerca ? "codigo" : "prosa", linhas: [] });
      continue;
    }
    const tipo = cerca ? "codigo" : ehTabela(pedacos(linha.trim())) ? "tabela" : "prosa";
    const ultima = saida.at(-1);
    if (ultima?.tipo === tipo) ultima.linhas.push(linha);
    else saida.push({ tipo, linhas: [linha] });
  }
  return saida.filter((p) => p.linhas.length > 0);
}

/** Tabela do texto, com cabeçalho quando há régua; de quatro colunas em diante recebe foco para rolar pelo teclado. */
function Tabela({ linhas, termo }: { linhas: string[]; termo: string }) {
  const l = linhas.map((x) => pedacos(x.trim()));
  const comTitulo = l.length > 1 && ehRegua(l[1]!);
  return (
    // de quatro colunas em diante ela corre de lado: o foco deixa rolar pelo teclado
    <table tabIndex={celulas(l[0]!).length > 3 ? 0 : undefined}>
      {comTitulo && (
        <thead>
          <tr>{celulas(l[0]!).map((c, i) => <th key={i} scope="col"><Trechos l={c} termo={termo} /></th>)}</tr>
        </thead>
      )}
      <tbody>
        {l.slice(comTitulo ? 1 : 0).filter((x) => !ehRegua(x)).map((x, i) => (
          <tr key={i}>{celulas(x).map((c, j) => <td key={j}><Trechos l={c} termo={termo} /></td>)}</tr>
        ))}
      </tbody>
    </table>
  );
}

/** O texto formatado: código, tabelas, listas, títulos e parágrafos. */
function Marcacao({ texto, termo }: { texto: string; termo: string }) {
  return partesDe(texto).map((parte, i) => {
    if (parte.tipo === "codigo") return <pre key={i} tabIndex={0}><code><Marcado texto={parte.linhas.join("\n")} termo={termo} /></code></pre>;
    if (parte.tipo === "tabela") return <Tabela key={i} linhas={parte.linhas} termo={termo} />;
    return blocos(parte.linhas.join("\n")).map((b, j) => {
      const chave = `${i}.${j}`;
      if ("itens" in b) {
        const itens = b.itens.map((it, k) => <li key={k}><Trechos l={it} termo={termo} /></li>);
        return b.tipo === "lista" ? <ul key={chave}>{itens}</ul> : <ol key={chave}>{itens}</ol>;
      }
      const linhas = b.linhas.map((l, k) => (
        <Fragment key={k}>
          {k > 0 && <br />}
          <Trechos l={l} termo={termo} />
        </Fragment>
      ));
      return b.tipo === "titulo" ? <div key={chave} className="texto-titulo">{linhas}</div> : <p key={chave}>{linhas}</p>;
    });
  });
}

/** Texto longo mostra 10 linhas; na busca aparece inteiro. */
export function Texto({ texto, termo }: { texto: string; termo: string }) {
  const caixa = useRef<HTMLDivElement>(null);
  const id = useId();
  const [aberto, setAberto] = useState(false);
  const [longo, setLongo] = useState(false);
  useLayoutEffect(() => {
    const el = caixa.current;
    if (!el) return;
    /** Mede a altura sem o corte para saber se o texto passa de 10 linhas; escondido, não muda nada. */
    const mede = () => {
      // escondido (outra aba) não tem altura: fica como estava
      if (el.clientHeight === 0) return;
      // a altura inteira se mede sem o corte, senão o resultado dependeria do que o corte esconde
      const cortada = el.classList.contains("cortado");
      el.classList.remove("cortado");
      const altura = el.scrollHeight;
      el.classList.toggle("cortado", cortada);
      setLongo(temMais(altura, 10 * parseFloat(getComputedStyle(el).lineHeight)));
    };
    mede();
    const observador = new ResizeObserver(mede);
    observador.observe(el);
    return () => observador.disconnect();
  }, [texto, termo]);
  const busca = termo.trim() !== "";
  const cortado = longo && !aberto && !busca;
  // um link escondido pelo corte que recebe o foco abre o texto
  /** Abre o texto quando o foco cai num link escondido pelo corte. */
  const foco = (e: FocusEvent) => {
    if (cortado && e.target.getBoundingClientRect().top >= caixa.current!.getBoundingClientRect().bottom) setAberto(true);
  };
  return (
    <>
      <div id={id} ref={caixa} className={cortado ? "texto-item aberto cortado" : "texto-item aberto"} onFocus={foco}>
        <Marcacao texto={texto} termo={termo} />
      </div>
      {longo && !busca && (
        <button type="button" className="conversa-tudo" aria-expanded={aberto} aria-controls={id} onClick={() => setAberto((a) => !a)}>
          {aberto ? t("Mostrar menos") : t("Mostrar tudo ({n} letras)", { n: int(texto.length) })}
        </button>
      )}
    </>
  );
}

/** Uma pergunta e suas opções, com a escolhida marcada. */
function Opcoes({ p, termo }: { p: Pergunta; termo: string }) {
  return (
    <div className="conversa-pergunta">
      <p><Marcado texto={p.texto} termo={termo} /></p>
      {p.opcoes.length > 0 && (
        <ul>
          {p.opcoes.map((o, i) => (
            <li key={i} data-escolhida={p.escolhida === i || undefined} aria-current={p.escolhida === i ? "true" : undefined}>
              {p.escolhida === i && <Menor d={IC.certo} lado={12} />}
              <Marcado texto={o} termo={termo} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Data curta, com a data e a hora inteiras na dica. */
const Hora = ({ em }: { em: string }) => <time dateTime={em} title={dateTime(em)}>{dataCurta(em)}</time>;

/** O texto do supervisor, já publicado: link permitido abre em outra aba; o que não passa sai como texto. */
function Rascunhado({ texto }: { texto: string }) {
  return linhasDoRascunho(texto).map((linha, i) => (
    <Fragment key={i}>
      {i > 0 && <br />}
      {linha.map((p, j) =>
        p.tipo === "link" ? (
          <a key={j} href={p.href} target="_blank" rel="noopener noreferrer">{p.texto}</a>
        ) : (
          <Fragment key={j}>{p.texto}</Fragment>
        ),
      )}
    </Fragment>
  ));
}

/** Um comentário: quem escreveu, quando, a que responde, o texto, as perguntas e os avisos de imagem e anexo que ficam no Orca. */
function Fala({ a, termo }: { a: Comentario; termo: string }) {
  const nome = nomeDoAutor(a.autor);
  const dono = a.autor.tipo === "dono";
  const supervisor = a.autor.tipo === "supervisor";
  // o supervisor não manda anexos: o texto dele vai inteiro
  const [texto, anexos]: [string, string[]] = supervisor ? [a.texto, []] : separaAnexos(a.texto);
  return (
    <>
      <span className="conversa-rosto" aria-hidden="true">{iniciais(dono ? AUTOR : nome)}</span>
      <div>
        <div className="conversa-quem">
          <b><Marcado texto={nome} termo={termo} /></b>
          {!dono && <i>{a.autor.tipo === "orca" ? t("sistema") : supervisor ? t("supervisor") : "bot"}</i>}
          <Hora em={a.em} />
        </div>
        {a.responde && (
          <p className="conversa-resposta">
            {a.responde.perguntas.length ? t("em resposta a “{pergunta}”", { pergunta: a.responde.perguntas.join("” e “") }) : t("em resposta a uma pergunta")}
          </p>
        )}
        {texto !== "" && (supervisor ? <div className="texto-item aberto"><Rascunhado texto={texto} /></div> : <Texto texto={texto} termo={termo} />)}
        {a.perguntas.map((p, i) => <Opcoes key={i} p={p} termo={termo} />)}
        {(anexos.length > 0 || a.imagens > 0) && (
          <p className="conversa-imagens">
            {a.imagens > 0 && (
              <span>
                <Menor d={IC.foto} lado={14} />
                {t("1 imagem, no Orca · {n} imagens, no Orca", { n: int(a.imagens) }).split(" · ")[a.imagens === 1 ? 0 : 1]}
              </span>
            )}
            {anexos.map((arquivo, i) => (
              <span key={i}>
                <Menor d={IC.clipe} lado={14} />
                {t("{arquivo}, no Orca", { arquivo })}
              </span>
            ))}
          </p>
        )}
      </div>
    </>
  );
}

/** O estado do Orca no nome de situação usado pelo sinal; o desconhecido cai em planejada. */
const situacaoDe = (estado: string | null) =>
  estado === "done" ? "concluida" : estado === "in_progress" ? "andamento" : estado === "needs_you" || estado === "waiting" ? "esperando" : estado === "canceled" ? "cancelada" : "planejada";

type Feito = Exclude<Ac, Comentario>;

/** O que a linha do histórico diz; `itens` são as mudanças de texto que viraram uma linha só. */
function Dito({ itens, termo }: { itens: Feito[]; termo: string }) {
  const a = itens[0]!;
  const nome = <Marcado texto={nomeDoAutor(a.autor)} termo={termo} />;
  const quem = <b>{nome}</b>;
  /** Nome traduzido do estado da tarefa, com a busca destacada. */
  const estado = (e: string | null) => <Marcado texto={t(estadoDaTarefa(e).texto as Chave)} termo={termo} />;
  switch (a.tipo) {
    case "criada":
      return frase("{quem} abriu a tarefa", { quem });
    case "situacao":
      return a.de === a.para ? (
        <>{frase("{quem} mudou o recado:", { quem })} <b>{estado(a.para)}</b></>
      ) : (
        <>{a.de && <>{estado(a.de)} → </>}<b>{estado(a.para)}</b> · {nome}</>
      );
    case "mudanca": {
      /** O valor de uma mudança de pontos ou de épico; sem valor, "–" para pontos e "Ainda sem épico" para épico. */
      const valor = (v: string | null) =>
        v === null ? (a.campo === "pontos" ? "–" : t("Ainda sem épico")) : <Marcado texto={a.campo === "pontos" ? int(Number(v)) : v} termo={termo} />;
      const chave: Chave =
        a.campo === "epico"
          ? a.de === null ? "{quem} pôs no épico “{para}”" : "{quem} mudou o épico de “{de}” para “{para}”"
          : a.daFactory ? "{quem} tirou os seus pontos" : a.de === null ? "{quem} pôs os pontos em {para}" : "{quem} mudou os pontos de {de} para {para}";
      return frase(chave, { quem, de: valor(a.de), para: <b>{valor(a.para)}</b> });
    }
    case "ligacao":
      if (a.alvo === "pr") {
        const numero = a.ref.split("#")[1];
        return <>{frase("{quem} ligou o pull request", { quem })} <Marcado texto={numero ? `#${numero}` : a.ref} termo={termo} /></>;
      }
      return <>{frase("{quem} chamou uma execução", { quem })}{a.titulo && <>: <Marcado texto={a.titulo} termo={termo} /></>}</>;
    default: {
      if (a.campo === "titulo")
        return frase("{quem} mudou o título de “{de}” para “{para}”", { quem, de: <Marcado texto={a.de ?? ""} termo={termo} />, para: <b><Marcado texto={a.para ?? ""} termo={termo} /></b> });
      const campos = new Set(itens.map((x) => (x.tipo === "edicao" ? x.campo : a.campo)));
      const chave = campos.size > 1 ? "{quem} mudou a descrição e o critério de aceite" : a.campo === "descricao" ? "{quem} mudou a descrição" : "{quem} mudou o critério de aceite";
      return <>{frase(chave, { quem })}{itens.length > 2 && t(", {n} vezes", { n: int(itens.length) })}</>;
    }
  }
}

/** Uma linha do histórico: ícone, frase, hora e, na mudança de situação, o recado. */
function Fato({ itens, termo }: { itens: Feito[]; termo: string }) {
  const a = itens[0]!;
  return (
    <>
      <span className="conversa-no">
        {a.tipo === "criada" || a.tipo === "situacao" ? <Sinal s={situacaoDe(a.tipo === "situacao" ? a.para : null)} lado={14} /> : <Menor d={a.tipo === "edicao" || a.tipo === "mudanca" ? IC.lapis : a.alvo === "pr" ? IC.pr : IC.liga} lado={14} />}
      </span>
      <div>
        <Dito itens={itens} termo={termo} /> <Hora em={a.em} />
        {a.tipo === "situacao" && a.nota && <p className="conversa-nota"><Marcado texto={a.nota} termo={termo} /></p>}
      </div>
    </>
  );
}

/** Uma `li` do fio. `inicio` marca a primeira de cada linha do limite, que recebe o foco. */
function Item({ a, itens, termo, inicio }: { a: Ac; itens?: Feito[]; termo: string; inicio: boolean }) {
  return a.tipo === "comentario" ? (
    <li className="conversa-fala" data-dono={a.autor.tipo === "dono" || undefined} data-linha={inicio || undefined} tabIndex={-1}>
      <Fala a={a} termo={termo} />
    </li>
  ) : (
    <li className="conversa-fato" data-linha={inicio || undefined} tabIndex={-1}>
      <Fato itens={itens ?? [a]} termo={termo} />
    </li>
  );
}

/** Comentários e ligações juntos abrem num botão; mudanças de texto juntas são uma frase. */
function Grupo({ itens, novo }: { itens: Ac[]; novo: boolean }) {
  const [aberto, setAberto] = useState(false);
  const a = itens[0]!;
  if (a.tipo !== "comentario" && a.tipo !== "ligacao") return <Item a={a} itens={itens as Feito[]} termo="" inicio />;
  const quem = nomeDoAutor(a.autor);
  const n = itens.length;
  const ultimo = itens.at(-1)!;
  return (
    <>
      <li className="conversa-fato" data-linha tabIndex={-1}>
        <span className="conversa-no">
          {a.tipo === "comentario" ? <span className="agile-bot" aria-hidden="true">{iniciais(quem)}</span> : <Menor d={IC.liga} lado={14} />}
        </span>
        <div>
          <button type="button" className="conversa-tudo" style={{ margin: 0, minHeight: 20 }} aria-expanded={aberto} onClick={() => setAberto((x) => !x)}>
            {t(a.tipo === "comentario" ? "{n} comentários de {quem}" : "{n} trabalhos ligados por {quem}", { n: int(n), quem })}
          </button>{" "}
          {a.tipo === "comentario" ? <time>{`${dataCurta(a.em)} a ${dataCurta(ultimo.em).split(" ")[1]}`}</time> : <Hora em={a.em} />}
        </div>
      </li>
      {aberto && (novo ? [...itens].reverse() : itens).map((x) => <Item key={x.id} a={x} termo="" inicio={false} />)}
    </>
  );
}

/** A pergunta mais nova ainda sem resposta nenhuma. */
function perguntaAberta(ev: Ac[]): Pergunta[] {
  const respondidas = new Set(ev.flatMap((a) => (a.tipo === "comentario" && a.responde ? [a.responde.id] : [])));
  for (const a of [...ev].reverse()) {
    if (a.tipo !== "comentario" || respondidas.has(a.id)) continue;
    const abertas = a.perguntas.filter((p) => p.escolhida === null);
    if (abertas.length) return abertas;
  }
  return [];
}

/** Caixa do que a tarefa espera: as perguntas abertas ou o texto da espera; fora de espera, não aparece. */
function Espera({ h }: { h: HistoriaDaConversa }) {
  if (h.estado !== "needs_you" && h.estado !== "waiting") return null;
  const voce = h.estado === "needs_you";
  const perguntas = voce ? perguntaAberta(h.conversa.acontecimentos) : [];
  const curta = voce ? (h.pergunta?.gist ?? h.pergunta?.text) : null;
  const texto = curta || h.espera?.text;
  if (!perguntas.length && !texto && !voce) return null;
  return (
    <div className="conversa-espera" data-situacao="esperando">
      <Sinal s="esperando" lado={16} />
      <div>
        <b>{perguntas.length || curta || !texto ? t("Espera você") : t("O que está esperando")}</b>
        {perguntas.length ? perguntas.map((p, i) => <Opcoes key={i} p={p} termo="" />) : texto && <p>{separaAnexos(texto)[0]}</p>}
        {voce && <p className="conversa-resposta">{t("Responda no Orca, no item desta tarefa.")}</p>}
      </div>
    </div>
  );
}

/** Um par de rótulo e valor da lista de detalhes. */
const Linha = ({ rotulo, children }: { rotulo: string; children: ReactNode }) => (
  <>
    <dt>{rotulo}</dt>
    <dd>{children}</dd>
  </>
);

/** Pull requests ligados, três à vista e o resto num botão; sem nenhum, não aparece. */
function Prs({ prs }: { prs: HistoriaDaConversa["prs"] }) {
  const [todos, setTodos] = useState(false);
  if (!prs.length) return null;
  // o gabarito não traz este rótulo: sai do texto que já diz "pull request" nas três línguas
  const termo = t("{quem} ligou o pull request");
  const rotulo = termo.slice(termo.indexOf("pull"));
  return (
    <dl>
      <Linha rotulo={rotulo.charAt(0).toUpperCase() + rotulo.slice(1)}>
        {(todos ? prs : prs.slice(0, 3)).map((p) => (
          <span key={p.ref} style={{ display: "block" }}>
            {p.url && /^https?:\/\//i.test(p.url) ? <a href={p.url} target="_blank" rel="noopener noreferrer">#{p.numero}</a> : `#${p.numero}`} {p.titulo}
          </span>
        ))}
        {!todos && prs.length > 3 && (
          <button type="button" className="conversa-tudo" onClick={() => setTodos(true)}>{t("Mostrar os {n}", { n: int(prs.length) })}</button>
        )}
      </Linha>
    </dl>
  );
}

/** Chave, pontos, épico, factory e responsável: o que vem da árvore do Agile. */
function DoAgile({ h, agile, item, gaveta }: { h: HistoriaDaConversa; agile: BuscaDaArvore; item: HistoriaDaArvore | undefined; gaveta?: NaGaveta }) {
  const factory = item && (item.factory === "sem-factory" ? t("Sem factory") : agile.data!.factories.find((f) => f.id === item.factory)?.nome.replace(/^Factory /, ""));
  const [chave, rotuloEpico, responsavel] = partes("Chave · Épico · Responsável");
  // na gaveta, a Factory vem depois de "Quem pediu"; na página da tarefa, antes do Responsável (não muda)
  const linhaFactory = factory && <Linha rotulo={t("Factory")}>{factory}</Linha>;
  const bloco = useRef<HTMLDListElement>(null);
  // os campos que se mudam ficam à vista também no celular: os detalhes abrem sozinhos (B-11, AM-8)
  useEffect(() => {
    const detalhes = bloco.current?.closest("details");
    if (detalhes) detalhes.open = true;
  }, []);
  return (
    <>
      {!agile.data && (agile.falhou ? <Estado tipo="erro" acao={{ rotulo: t("Tentar de novo"), onClick: agile.tentar }} /> : <Estado tipo="carregando" />)}
      <dl ref={bloco}>
        {item && !gaveta && <Linha rotulo={chave!}><span className="agile-chave">{item.chave}</span></Linha>}
        {agile.data && (
          <>
            <Linha rotulo={t("Pontos")}>
              <CampoPontos key={h.numero} numero={h.numero} dados={agile.data} item={item} reler={agile.tentar} />
            </Linha>
            <Linha rotulo={rotuloEpico!}>
              <CampoEpico key={h.numero} numero={h.numero} dados={agile.data} item={item} reler={agile.tentar} />
            </Linha>
          </>
        )}
        {!gaveta && linhaFactory}
        <Linha rotulo={responsavel!}>
          <span className="conversa-linha">
            <span className="agile-bot" aria-hidden="true">{iniciais(h.bot)}</span>
            {h.bot}
          </span>
        </Linha>
        {gaveta && <Linha rotulo={t("Quem pediu")}>{gaveta.pediu ?? t(NO_DATA)}</Linha>}
        {gaveta && linhaFactory}
      </dl>
    </>
  );
}

/** Os passos que aconteceram, em ordem de hora, cada um com a data de Brasília e o tempo desde o passo anterior (folha datas-dos-passos, B-14). */
function Datas({ h }: { h: HistoriaDaConversa }) {
  const [doPedido, abertaHa] = partes("Do pedido ao fim · Aberta há");
  const agora = Date.now();
  const marcos = (Object.keys(h.marcos) as (keyof HistoriaDaConversa["marcos"])[])
    .flatMap((passo) => {
      const em = h.marcos[passo];
      return em === null ? [] : [{ passo, em }];
    })
    .sort((a, b) => Date.parse(a.em) - Date.parse(b.em));
  const { comecou, concluida } = h.marcos;
  return (
    <>
      <ul data-testid="datas-marco">
        {marcos.map((m, i) => {
          const p = dataDoPasso(m.em, m.passo, agora);
          const anterior = marcos[i - 1];
          const intervalo = anterior ? Date.parse(m.em) - Date.parse(anterior.em) : 0;
          const depois = anterior ? t("{tempo} depois", {
            tempo: intervalo > 0 && intervalo < 60_000 ? t("menos de 1 min") : intervaloDeMarcos(anterior.em, m.em),
          }) : null;
          // sem execução registrada (início e fim iguais, ou menos de 1 min) a frase sumiria com "0 min": ela não sai
          const levou = m.passo === "concluida" && comecou && concluida && Date.parse(concluida) - Date.parse(comecou) >= 60_000 ? t("levou {tempo} do começo ao fim", { tempo: intervaloDeMarcos(comecou, concluida) }) : null;
          return (
            <li key={m.passo} data-passo={m.passo.replace(/[A-Z]/g, (letra) => `-${letra.toLowerCase()}`)} title={p.dica}>
              {p.rotulo} {p.texto}
              {depois && ` · ${depois}`}
              {levou && ` · ${levou}`}
            </li>
          );
        })}
      </ul>
      {h.criadaEm && (
        <dl>
          <Linha rotulo={(h.terminadaEm ? doPedido : abertaHa)!}>
            {duration((h.terminadaEm ? Date.parse(h.terminadaEm) : Date.now()) - Date.parse(h.criadaEm)).replace(/ \d+ s$/, "")}
          </Linha>
        </dl>
      )}
    </>
  );
}

/** As datas da gaveta, uma por linha: saem dos campos da própria conversa. */
function DatasDaGaveta({ h }: { h: HistoriaDaConversa }) {
  const [pedida, comecou, esperando, atualizada] = partes("Pedida · Começou · Esperando desde · Atualizada");
  const [doPedido, abertaHa] = partes("Do pedido ao fim · Aberta há");
  const desde = h.marcos?.esperandoVoce ?? h.marcos?.esperando;
  /** A data curta; sem data, o texto de falta de dado. */
  const data = (iso: string | null) => (iso ? <time dateTime={iso} title={dateTime(iso)}>{dataCurta(iso)}</time> : t(NO_DATA));
  return (
    <dl>
      <Linha rotulo={pedida!}>{data(h.criadaEm)}</Linha>
      <Linha rotulo={comecou!}>{data(h.comecouEm)}</Linha>
      {desde && <Linha rotulo={esperando!}>{data(desde)}</Linha>}
      {h.terminadaEm ? (
        <Linha rotulo={t(h.estado === "canceled" ? "Cancelada" : "Concluída")}>{data(h.terminadaEm)}</Linha>
      ) : (
        <Linha rotulo={atualizada!}>{data(h.atualizadaEm)}</Linha>
      )}
      <Linha rotulo={(h.terminadaEm ? doPedido : abertaHa)!}>
        {h.criadaEm ? duration((h.terminadaEm ? Date.parse(h.terminadaEm) : Date.now()) - Date.parse(h.criadaEm)).replace(/ \d+ s$/, "") : t(NO_DATA)}
      </Linha>
    </dl>
  );
}

/** A partir de 900 px ficam sempre abertos; no celular nascem fechados. */
function Detalhes({ h, agile, item, gaveta }: { h: HistoriaDaConversa; agile: BuscaDaArvore; item: HistoriaDaArvore | undefined; gaveta?: NaGaveta }) {
  const [celular, setCelular] = useState(() => matchMedia(CELULAR).matches);
  const [aberto, setAberto] = useState(!celular);
  useEffect(() => {
    const m = matchMedia(CELULAR);
    /** Ao cruzar o corte do celular, fecha no celular e abre na tela larga. */
    const muda = () => {
      setCelular(m.matches);
      setAberto(!m.matches);
    };
    m.addEventListener("change", muda);
    return () => m.removeEventListener("change", muda);
  }, []);
  const total = !gaveta && celular && !aberto && h.criadaEm && h.terminadaEm
    ? duration(Date.parse(h.terminadaEm) - Date.parse(h.criadaEm)).replace(/ \d+ s$/, "")
    : null;
  return (
    <details className="conversa-detalhes" open={aberto} onToggle={(e) => setAberto(e.currentTarget.open)}>
      <summary tabIndex={celular ? undefined : -1} onClick={(e) => !celular && e.preventDefault()}>
        <span className="conversa-detalhes-titulo">
          <span>{t("Detalhes")}</span>
          {total && <span className="conversa-detalhes-tempo">{partes("Do pedido ao fim · Aberta há")[0]} · {total}</span>}
        </span>
        <Icone d={IC.abre} />
      </summary>
      <DoAgile h={h} agile={agile} item={item} gaveta={gaveta} />
      {gaveta ? (
        <>
          <DatasDaGaveta h={h} />
          <dl>
            <Linha rotulo={t("Custo")}>{gaveta.custo === undefined ? t(NO_DATA) : gaveta.custo === null ? t("sem execução") : usd(gaveta.custo)}</Linha>
          </dl>
        </>
      ) : (
        <Datas h={h} />
      )}
      <Prs prs={h.prs} />
    </details>
  );
}

/** O fio da conversa, com filtro por tipo, só os seus, busca, ordem e "mostrar mais"; vazio, diz o motivo. */
function Lista({ h }: { h: HistoriaDaConversa }) {
  const [vista, setVista] = useState<Vista>("tudo");
  const [soDono, setSoDono] = useState(false);
  const [termo, setTermo] = useState("");
  const [novo, setNovo] = useState(true);
  const [limite, setLimite] = useState(LINHAS);
  const ev = h.conversa.acontecimentos;
  const linhas = montar(ev, { vista, soDono, termo, novo });
  const filtro = JSON.stringify([vista, soDono, termo, novo]);
  // o que chega ao vivo soma ao limite; com outro filtro, só se guarda a contagem
  const [visto, setVisto] = useState({ filtro, n: linhas.length });
  if (visto.filtro !== filtro || visto.n !== linhas.length) {
    if (visto.filtro === filtro) setLimite((l) => limiteAoVivo(l, linhas.length - visto.n));
    setVisto({ filtro, n: linhas.length });
  }
  const fio = useRef<HTMLOListElement>(null);
  const foco = useRef<number | null>(null);
  useEffect(() => {
    if (foco.current === null) return;
    fio.current?.querySelectorAll<HTMLElement>(":scope > [data-linha]")[foco.current]?.focus();
    foco.current = null;
  }, [limite]);
  /** Aplica a mudança de filtro e volta ao limite inicial. */
  const muda = (faz: () => void) => {
    faz();
    setLimite(LINHAS);
  };
  const vistas: [Vista, string, number?][] = [
    ["tudo", t("Tudo")],
    ["comentarios", palavraComentarios(), ev.filter((a) => a.tipo === "comentario").length],
    ["historico", t("Histórico")],
  ];
  const ordem = novo ? t("Mais recentes primeiro") : t("Mais antigos primeiro");
  const q = termo.trim();
  return (
    <section className="conversa-cartao" aria-label={t("Conversa")}>
      <div className="conversa-cab">
        <span className="agile-medida" role="group" aria-label={t("O que mostrar")}>
          {vistas.map(([v, rotulo, n]) => (
            <button key={v} type="button" aria-pressed={!soDono && vista === v} onClick={() => muda(() => { setVista(v); setSoDono(false); })}>
              {rotulo}
              {n !== undefined && <span>{int(n)}</span>}
            </button>
          ))}
        </span>
        {h.conversa.doDono > 0 && (
          <button type="button" className="conversa-seus" aria-pressed={soDono} onClick={() => muda(() => setSoDono((s) => !s))}>
            {t("Só os seus ({n})", { n: int(h.conversa.doDono) })}
          </button>
        )}
        <span className="agile-busca">
          <Icone d={IC.busca} />
          <input type="search" aria-label={t("Buscar na conversa")} placeholder={t("Buscar")} value={termo} onChange={(e) => muda(() => setTermo(e.target.value))} />
        </span>
        <button type="button" className="conversa-ordem" aria-label={ordem} title={ordem} onClick={() => muda(() => setNovo((x) => !x))}>
          <Icone d={IC.ordem} />
          <span>{ordem}</span>
        </button>
      </div>
      <ol className="conversa-fio" ref={fio}>
        {visiveis(linhas, limite).map((g) =>
          g.length > 1 ? <Grupo key={g[0]!.id} itens={g} novo={novo} /> : <Item key={g[0]!.id} a={g[0]!} termo={termo} inicio />,
        )}
        {linhas.length === 0 && <li className="conversa-vazio">{q ? t("Nada com “{q}” nesta conversa.", { q }) : t("Ainda sem comentários.")}</li>}
      </ol>
      {linhas.length > limite && (
        <button type="button" className="conversa-mais" onClick={() => { foco.current = limite; setLimite(limite + LINHAS); }}>
          {rotuloMais(linhas.length, limite)}
        </button>
      )}
    </section>
  );
}

/** Motivos que o servidor dá quando não avisa o bot. A tabela de `ComentarioDono` não é exportada, então a cópia fica aqui (6 linhas). */
type MotivoDoAviso = "orca-falhou" | "sem-item" | "sem-bot" | "sem-orca" | "desligado" | "limite";
const MOTIVO_DO_AVISO: Record<MotivoDoAviso, Chave> = {
  "orca-falhou": "o Orca não aceitou o aviso",
  "sem-item": "o item não está no Orca",
  "sem-bot": "o bot dono não está no Orca",
  "sem-orca": "o Orca não está configurado",
  desligado: "o aviso está desligado na configuração",
  limite: "passou de 10 avisos nesta hora",
};

const PRAZO_DA_DECISAO_MS = 30_000;
/** Recusa do servidor por código; qualquer outro código, ou falha de rede, cai em "não foi possível gravar". */
const RECUSA_DA_DECISAO: Record<number, Chave> = {
  403: "Não publicado: o painel recusou o pedido.",
  404: "Não publicado: o rascunho não foi encontrado.",
  409: "Não publicado: ele já foi decidido.",
};
const FALHA_DA_DECISAO: Chave = "Não publicado: não foi possível gravar.";

type Decisao = "publicar" | "nao-publicar";
type RespostaRascunho = { tom: "ok" | "aviso" | "erro"; texto: Chave; motivo?: Chave };

/** Resposta de 200 do servidor (`{decisao, avisado, motivo}`) na mensagem da tela. */
function deDecidido(decisao: Decisao, avisado: boolean, motivo: MotivoDoAviso | null): RespostaRascunho {
  if (decisao === "nao-publicar") return { tom: "ok", texto: "Em espera: o rascunho não foi publicado." };
  if (avisado) return { tom: "ok", texto: "Publicado e avisado ao bot." };
  return { tom: "aviso", texto: "Publicado, não avisado: {motivo}.", motivo: MOTIVO_DO_AVISO[motivo ?? "orca-falhou"] };
}

/** Os rascunhos do supervisor que esperam o seu ok (com Publicar e Não publicar) e os que ficaram em espera. */
function Rascunhos({ numero, lista, recarrega }: { numero: number; lista: Rascunho[]; recarrega: () => void }) {
  const [resposta, setResposta] = useState<RespostaRascunho | null>(null);
  const [enviando, setEnviando] = useState(false);
  // a trava vale antes do próximo render: dois cliques seguidos são um envio só
  const voando = useRef(false);

  /** Envia a decisão sobre o rascunho, um envio por vez e com prazo; a recusa ou a falha vira mensagem e nada é repetido sozinho. */
  const decide = async (id: string, decisao: Decisao) => {
    if (voando.current) return;
    voando.current = true;
    setEnviando(true);
    setResposta(null);
    try {
      const r = await fetch(`/api/tarefas/${numero}/rascunhos/${id}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ decisao }),
        signal: AbortSignal.timeout(PRAZO_DA_DECISAO_MS),
      });
      if (r.ok) {
        const { avisado, motivo } = (await r.json()) as { avisado: boolean; motivo: MotivoDoAviso | null };
        setResposta(deDecidido(decisao, avisado, motivo));
        recarrega();
      } else {
        setResposta({ tom: "erro", texto: RECUSA_DA_DECISAO[r.status] ?? FALHA_DA_DECISAO }); // a caixa segue como estava; não tenta de novo sozinha
      }
    } catch {
      setResposta({ tom: "erro", texto: FALHA_DA_DECISAO });
    } finally {
      voando.current = false;
      setEnviando(false);
    }
  };

  // sem rascunho e sem mensagem, a aba não ganha nada; a mensagem sobrevive ao último rascunho decidido
  if (lista.length === 0 && resposta === null) return null;
  return (
    <section className="rascunhos">
      {lista.map((r) => {
        const aguarda = r.estado === "aguardando";
        return (
          <div key={r.id} className="comentario-dono rascunho-item" data-estado={r.estado}>
            <span className="comentario-rotulo">{aguarda ? t("Esperando seu ok") : t("Em espera (não publicado)")}</span>
            <div className="texto-item aberto"><Rascunhado texto={r.texto} /></div>
            {aguarda && (
              <div className="comentario-linha">
                <button type="button" className="comentario-enviar" disabled={enviando} onClick={() => decide(r.id, "publicar")}>{t("Publicar")}</button>
                <button type="button" className="comentario-enviar" disabled={enviando} onClick={() => decide(r.id, "nao-publicar")}>{t("Não publicar")}</button>
              </div>
            )}
          </div>
        );
      })}
      <div className="comentario-resposta" role="status" data-tom={resposta?.tom}>
        {resposta && t(resposta.texto, resposta.motivo ? { motivo: t(resposta.motivo) } : {})}
      </div>
    </section>
  );
}

/** A conversa de uma tarefa: o que espera, o fio e os detalhes e, fora da gaveta, os pontos, os rascunhos e o campo de comentar; enquanto carrega ou se falha, mostra o estado. */
export function Conversa({ busca, gaveta }: { busca: BuscaDaConversa; gaveta?: NaGaveta }) {
  const h = busca.data;
  // a página pede a árvore com a tarefa: sem o valor do dono, o servidor não manda o nosso (D8). Sem história, não pede
  const agile = useBusca<Agile>(h ? `/api/agile?tarefa=${h.numero}` : null, useLiveCalmo(2_000));
  if (!h) return busca.falhou ? <Estado tipo="erro" acao={{ rotulo: t("Tentar de novo"), onClick: busca.tentar }} /> : <Estado tipo="carregando" />;
  const item: HistoriaDaArvore | undefined = agile.data?.historias.find((x) => x.numero === h.numero);
  return (
    <div className="agile conversa">
      <div className="conversa-coluna">
        <Espera h={h} />
        {gaveta?.corpo}
        {!gaveta && agile.data && item && <PainelPontos key={`pontos-${h.numero}`} numero={h.numero} dados={agile.data} item={item} reler={agile.tentar} />}
        <Lista h={h} />
        {!gaveta && <Rascunhos key={`rascunhos-${h.numero}`} numero={h.numero} lista={h.rascunhos ?? []} recarrega={busca.tentar} />}
        {!gaveta && <ComentarioDono key={`comentario-${h.numero}`} numero={h.numero} recarrega={busca.tentar} />}
      </div>
      <Detalhes h={h} agile={agile} item={item} gaveta={gaveta} />
    </div>
  );
}
