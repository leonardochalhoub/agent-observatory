"use client";
// A aba Spec da página da tarefa. Todo texto da spec sai como texto do React: nunca HTML, e nenhum link nasce dele.
import "./spec.css";
import { Fragment, useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { dateTime } from "@/components/format";
import { Estado } from "@/components/Estado";
import { datas, t, traduz } from "@/lib/idioma";
import type { BlocoSpec, Citacao, Item, Secao } from "@/lib/spec";
import { dia, pedacos, type Pedaco } from "@/lib/tarefa";
import type { Resposta } from "@/server/spec";
import { ouveAPausa, pausadaAgora, useBatida, useLiveCalmo } from "./data";

export type CargaSpec = { estado: "carregando" } | { estado: "falhou" } | { estado: "ok"; dados: Resposta };
export interface BuscaSpec {
  carga: CargaSpec;
  /** a versão escolhida não pôde ser lida: o que já se lia continua na tela */
  falhouVersao: boolean;
  escolhe: (versao: number) => void;
  tentar: () => void;
}

/** A busca da spec: ao abrir (só com `habilitada`, quando o detalhe da tarefa já chegou), ao escolher uma versão e quando a aba do navegador volta à frente, sem trocar o que se lê por "carregando". O aviso ao vivo e a batida de 10 s só pedem de novo quando não há pedido no ar: o que corre não é abortado nem repetido. Com `parado` (tarefa encerrada), aviso e batida não pedem. */
export function useSpec(numero: string, habilitada: boolean, parado = false): BuscaSpec {
  const [carga, setCarga] = useState<CargaSpec>({ estado: "carregando" });
  const [falhouVersao, setFalhouVersao] = useState(false);
  const pedido = useRef<AbortController | null>(null);
  // a versão pedida de novo na volta à aba; `undefined` acompanha a última
  const fixa = useRef<number | undefined>(undefined);

  const busca = useCallback(
    (versao: number | undefined, falhou: () => void) => {
      pedido.current?.abort();
      const p = new AbortController();
      pedido.current = p;
      const consulta = versao === undefined ? "" : `?versao=${versao}`;
      fetch(`/api/tarefas/${encodeURIComponent(numero)}/spec${consulta}`, { signal: p.signal })
        .then(async (r): Promise<Resposta> => {
          if (r.status === 404 && versao === undefined) return { tipo: "nenhuma" };
          if (!r.ok) throw new Error(String(r.status));
          return (await r.json()) as Resposta;
        })
        .then(
          (dados) => {
            if (p.signal.aborted) return;
            pedido.current = null;
            setFalhouVersao(false);
            setCarga({ estado: "ok", dados });
          },
          () => {
            if (p.signal.aborted) return;
            pedido.current = null;
            falhou();
          },
        );
    },
    [numero],
  );
  // falha sem nada na tela é erro; com a spec na tela, ela fica
  const semTrocar = useCallback(() => setCarga((c) => (c.estado === "ok" ? c : { estado: "falhou" })), []);

  useEffect(() => {
    if (!habilitada) return;
    fixa.current = undefined;
    setCarga({ estado: "carregando" });
    setFalhouVersao(false);
    busca(undefined, semTrocar);
    const volta = () => {
      if (document.visibilityState === "visible" && !pausadaAgora()) busca(fixa.current, semTrocar);
    };
    document.addEventListener("visibilitychange", volta);
    // pausada, a resposta que saiu antes da pausa não troca a tela
    const sai = ouveAPausa(() => {
      if (pausadaAgora()) pedido.current?.abort();
    });
    return () => {
      sai();
      document.removeEventListener("visibilitychange", volta);
      pedido.current?.abort();
    };
  }, [busca, semTrocar, habilitada]);

  // aviso e relógio da tela pedem a Spec de novo, sem "carregando"; a versão escolhida (`fixa`) segue como está
  const versao = useLiveCalmo(10_000) + useBatida(10_000);
  const vista = useRef(versao);
  useEffect(() => {
    if (vista.current === versao) return;
    vista.current = versao;
    // com um pedido no ar, o aviso e a batida esperam a resposta dele: não aborta nem repete
    const noAr = pedido.current !== null && !pedido.current.signal.aborted;
    if (habilitada && !parado && !pausadaAgora() && !noAr) busca(fixa.current, semTrocar);
  }, [versao, busca, semTrocar, habilitada, parado]);

  return {
    carga,
    falhouVersao,
    escolhe: (versao) => {
      const ultima = carga.estado === "ok" && "versoes" in carga.dados ? carga.dados.versoes.at(-1)?.n : undefined;
      fixa.current = versao === ultima ? undefined : versao;
      setFalhouVersao(false);
      busca(versao, () => setFalhouVersao(true));
    },
    tentar: () => {
      setCarga({ estado: "carregando" });
      busca(fixa.current, semTrocar);
    },
  };
}

function Trechos({ l }: { l: Pedaco[] }): ReactNode {
  return l.map((p, i) =>
    p.tipo === "forte" ? <strong key={i}><Trechos l={pedacos(p.texto)} /></strong> :p.tipo === "codigo" ? <code key={i}>{p.texto}</code> : <Fragment key={i}>{p.texto}</Fragment>,
  );
}

const textoDe = (l: Pedaco[]) => l.map((p) => p.texto).join("");
export const ehTabela = (l: Pedaco[]) => textoDe(l).startsWith("|");
export const ehRegua = (l: Pedaco[]) => /^\|[\s|:-]*-[\s|:-]*$/.test(textoDe(l));

/** As células de uma linha `| a | b |`: o `|` só separa no texto solto, nunca dentro de negrito ou código. */
export function celulas(linha: Pedaco[]): Pedaco[][] {
  const out: Pedaco[][] = [[]];
  for (const p of linha) {
    if (p.tipo !== "texto") out.at(-1)!.push(p);
    else
      p.texto.split("|").forEach((texto, i) => {
        if (i > 0) out.push([]);
        if (texto !== "") out.at(-1)!.push({ tipo: "texto", texto });
      });
  }
  // o que vem antes do primeiro `|` e depois do último não é célula
  out.shift();
  if (out.length > 0 && textoDe(out.at(-1)!).trim() === "") out.pop();
  return out;
}

function Tabela({ linhas }: { linhas: Pedaco[][] }) {
  const comTitulo = linhas.length > 1 && ehRegua(linhas[1]!);
  const corpo = linhas.slice(comTitulo ? 1 : 0).filter((l) => !ehRegua(l));
  return (
    <div className="spec-tabela">
      <table>
        {comTitulo && (
          <thead>
            <tr>{celulas(linhas[0]!).map((c, i) => <th key={i} scope="col"><Trechos l={c} /></th>)}</tr>
          </thead>
        )}
        <tbody>
          {corpo.map((l, i) => (
            <tr key={i}>{celulas(l).map((c, j) => <td key={j}><Trechos l={c} /></td>)}</tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Um parágrafo pode misturar texto e linhas de tabela: cada trecho seguido vira um dos dois. */
function Paragrafo({ linhas }: { linhas: Pedaco[][] }) {
  const trechos: { tabela: boolean; linhas: Pedaco[][] }[] = [];
  for (const l of linhas) {
    const tabela = ehTabela(l);
    const ultimo = trechos.at(-1);
    if (ultimo && ultimo.tabela === tabela) ultimo.linhas.push(l);
    else trechos.push({ tabela, linhas: [l] });
  }
  return trechos.map((trecho, i) =>
    trecho.tabela ? (
      <Tabela key={i} linhas={trecho.linhas} />
    ) : (
      <p key={i}>
        {trecho.linhas.map((l, j) => (
          <Fragment key={j}>
            {j > 0 && <br />}
            <Trechos l={l} />
          </Fragment>
        ))}
      </p>
    ),
  );
}

/** O critério de aceite (`**A-1.** ...`) é o destino da "prova A-1". */
const idDoCriterio = (l: Pedaco[]) => (l[0]?.tipo === "forte" ? /^(A-\d+)\.$/.exec(l[0].texto)?.[1] : undefined);

function BlocoDaSpec({ b }: { b: BlocoSpec }) {
  if (b.tipo === "codigo") return <pre className="spec-codigo" tabIndex={0}><code>{b.texto}</code></pre>;
  if ("itens" in b) {
    const itens = b.itens.map((it, i) => <li key={i} id={idDoCriterio(it)}><Trechos l={it} /></li>);
    return b.tipo === "lista" ? <ul>{itens}</ul> : <ol>{itens}</ol>;
  }
  if (b.tipo === "titulo") return <h3><Trechos l={b.linhas[0]!} /></h3>;
  return <Paragrafo linhas={b.linhas} />;
}

const Blocos = ({ blocos }: { blocos: BlocoSpec[] }) => blocos.map((b, i) => <BlocoDaSpec key={i} b={b} />);

type Fonte = Extract<Item, { tipo: "fonte" }>;
const TIPOS = { P: { palavra: "Dono", icone: "●" }, D: { palavra: "Nossa decisão", icone: "◇" }, F: { palavra: "Fonte", icone: "▪" } } as const;
const chaveDe = (c: Citacao) => `${c.tipo}${c.numero}`;

function Requisito({ r, fontes, alvo }: { r: Extract<Item, { tipo: "requisito" }>; fontes: Map<string, Fonte>; alvo: boolean }) {
  const [abertas, setAbertas] = useState<ReadonlySet<string>>(() => new Set(alvo ? [chaveDe(r.citacoes[0]!)] : []));
  const alterna = (chave: string) =>
    setAbertas((prev) => {
      const next = new Set(prev);
      if (!next.delete(chave)) next.add(chave);
      return next;
    });
  const esc = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "Escape") return;
    const chave = (e.target as HTMLElement).closest<HTMLElement>("[data-citacao]")?.dataset.citacao;
    if (!chave || !abertas.has(chave)) return;
    e.preventDefault();
    alterna(chave);
    e.currentTarget.querySelector<HTMLButtonElement>(`button[data-citacao="${chave}"]`)?.focus();
  };
  return (
    <div data-testid="spec-requisito" id={r.id} className="spec-requisito" onKeyDown={esc}>
      <p>
        <a className="spec-numero" href={`?spec=${r.id}`}>{r.id}</a> <span><Trechos l={r.texto} /></span>
      </p>
      <div className="spec-selos">
        {r.citacoes.map((c, i) => {
          const chave = chaveDe(c);
          const palavra = t(TIPOS[c.tipo].palavra);
          const aberta = abertas.has(chave);
          return (
            <button
              key={i}
              type="button"
              className="spec-selo"
              data-tipo={c.tipo}
              data-citacao={chave}
              aria-label={`${palavra} · ${chave}`}
              aria-expanded={aberta}
              aria-controls={aberta ? `${r.id}-${chave}` : undefined}
              onClick={() => alterna(chave)}
            >
              <span aria-hidden="true">{TIPOS[c.tipo].icone}</span>
              <span>
                <span className="spec-selo-palavra">{`${palavra} · `}</span>
                {chave}
              </span>
            </button>
          );
        })}
        {r.provas.map((p) => (
          <a key={p} className="spec-prova" href={`#${p}`}>{t("prova {id}", { id: p })}</a>
        ))}
      </div>
      {r.citacoes.map((c, i) => {
        const chave = chaveDe(c);
        const fonte = fontes.get(chave);
        if (!fonte || !abertas.has(chave)) return null;
        return (
          <div key={i} data-testid="spec-citacao" id={`${r.id}-${chave}`} data-citacao={chave} className="spec-citacao">
            <p className="spec-cabeca"><Trechos l={pedacos(`${chave} · ${fonte.cabeca}`)} /></p>
            <p><Trechos l={fonte.texto} /></p>
            {c.tipo === "D" && <p className="spec-cabeca">{t("Pode mudar quando você quiser.")}</p>}
          </div>
        );
      })}
    </div>
  );
}

function CitadaPor({ ids }: { ids: string[] }) {
  const [antes, depois] = t("Citada por {ids}").split("{ids}");
  return (
    <p className="spec-cabeca spec-citada">
      {antes}
      {ids.map((id) => (
        <a key={id} href={`#${id}`}>{id}</a>
      ))}
      {depois}
    </p>
  );
}

const nomeDaSecao = (s: Secao) => `${s.numero}. ${traduz(s.nome)}`;

/** O índice, com o próprio estado: rolar a página não redesenha o documento. */
function Indice({ secoes }: { secoes: Secao[] }) {
  const recolhido = useRef<HTMLDetailsElement>(null);
  const escolhida = useRef<number | null>(null);
  const [atual, setAtual] = useState<number | undefined>(secoes[0]?.numero);
  useEffect(() => {
    const caixa = (n: number) => document.getElementById(`spec-s${n}`)?.getBoundingClientRect();
    const mede = () => {
      let lida: number | undefined = secoes[0]?.numero;
      for (const s of secoes) if ((caixa(s.numero)?.top ?? Infinity) <= 96) lida = s.numero;
      // no fim da página as últimas seções não chegam ao alto
      const noFim = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 1;
      if (noFim && (window.scrollY > 0 || escolhida.current !== null)) {
        const r = escolhida.current === null ? undefined : caixa(escolhida.current);
        lida = r && r.top < window.innerHeight && r.bottom > 0 ? escolhida.current! : secoes.at(-1)?.numero;
      }
      setAtual(lida);
    };
    let quadro = 0;
    const pede = () => {
      quadro ||= requestAnimationFrame(() => {
        quadro = 0;
        mede();
      });
    };
    window.addEventListener("scroll", pede, { passive: true });
    window.addEventListener("resize", pede);
    pede();
    return () => {
      window.removeEventListener("scroll", pede);
      window.removeEventListener("resize", pede);
      cancelAnimationFrame(quadro);
    };
  }, [secoes]);

  const links = (fecha?: () => void) => (
    <ul>
      {secoes.map((s) => (
        <li key={s.numero}>
          <a
            href={`#spec-s${s.numero}`}
            aria-current={s.numero === atual ? "location" : undefined}
            onClick={() => {
              escolhida.current = s.numero;
              setAtual(s.numero);
              fecha?.();
            }}
          >
            {nomeDaSecao(s)}
          </a>
        </li>
      ))}
    </ul>
  );
  return (
    <div data-testid="spec-indice" className="spec-indice">
      <nav>{links()}</nav>
      <details ref={recolhido}>
        <summary>{t("Seções ({n})", { n: secoes.length })}</summary>
        {links(() => recolhido.current?.removeAttribute("open"))}
      </details>
    </div>
  );
}

function Pontos({ n }: { n: number }) {
  const [antes, depois] = t(n === 1 ? "{n} ponto" : "{n} pontos").split("{n}");
  return (
    <span data-testid="spec-pontos">
      {antes}
      <span className="spec-circulo">{n}</span>
      {depois}
    </span>
  );
}

type ComVersoes = Extract<Resposta, { versoes: unknown }>;

function Versoes({ dados, busca }: { dados: ComVersoes; busca: BuscaSpec }) {
  if (dados.versoes.length < 2) return null;
  return (
    <div className="spec-versoes">
      {dados.versoes.map((v) => (
        <button key={v.n} type="button" aria-current={v.n === dados.versao ? "true" : undefined} onClick={() => busca.escolhe(v.n)}>
          {t("Versão de {quando}", { quando: dateTime(v.data).slice(0, -3) })}
        </button>
      ))}
    </div>
  );
}

function Documento({ dados, busca, alvo, tarefa }: { dados: Extract<ComVersoes, { tipo: "spec" }>; busca: BuscaSpec; alvo: string | null; tarefa: string }) {
  const { ficha, abertura, secoes, anexo } = dados;
  const { fontes, citadas } = useMemo(() => {
    const fontes = new Map<string, Fonte>();
    const citadas = new Map<string, string[]>();
    for (const item of secoes.flatMap((s) => s.itens)) {
      if (item.tipo === "fonte") fontes.set(item.id, item);
      if (item.tipo !== "requisito") continue;
      for (const chave of new Set(item.citacoes.map(chaveDe))) citadas.set(chave, [...(citadas.get(chave) ?? []), item.id]);
    }
    return { fontes, citadas };
  }, [secoes]);
  // o endereço leva ao requisito uma vez, quando o documento aparece
  const levou = useRef(false);
  useEffect(() => {
    if (levou.current) return;
    levou.current = true;
    if (alvo && /^R-\d+$/.test(alvo)) document.getElementById(alvo)?.scrollIntoView();
  }, [alvo]);

  const campos = [
    [t("Versão"), ficha.versao],
    [t("Data"), ficha.data],
    [t("Autor"), ficha.autor],
    [t("Factory"), ficha.factory],
    // sem o valor do dono, o servidor manda `pontos: null` e o nosso não aparece (D8)
    [t("Pontos"), ficha.pontos === null ? t("Dê os seus pontos para ver os nossos") : <Pontos key="pontos" n={ficha.pontos} />],
    [t("Prazo"), ficha.prazo],
    [t("Risco"), ficha.risco],
  ] as const;
  return (
    <div className="spec-grade">
      <Indice secoes={secoes} />
      <div data-testid="spec-doc" className="spec-doc">
        {busca.falhouVersao && <p role="alert">{t("Não consegui ler a spec.")}</p>}
        {ficha.titulo.trim() !== tarefa.trim() && <h2 className="spec-titulo">{ficha.titulo}</h2>}
        <dl data-testid="spec-ficha" className="spec-ficha">
          {campos.map(([rotulo, valor]) => (
            <div key={rotulo}>
              <dt>{rotulo}</dt>
              <dd>{valor}</dd>
            </div>
          ))}
        </dl>
        {abertura.length > 0 && (
          <div data-testid="spec-abertura" className="spec-cabeca">
            <Blocos blocos={abertura} />
          </div>
        )}
        {secoes.map((s) => (
          <section key={s.numero} data-testid="spec-secao" id={`spec-s${s.numero}`} className="spec-secao">
            <h2>{nomeDaSecao(s)}</h2>
            {s.itens.map((item, i) => {
              if (item.tipo === "grupo") return <h3 key={i}><Trechos l={pedacos(item.nome)} /></h3>;
              if (item.tipo === "requisito") return <Requisito key={item.id} r={item} fontes={fontes} alvo={item.id === alvo} />;
              if (item.tipo === "bloco") return <BlocoDaSpec key={i} b={item.bloco} />;
              const ids = citadas.get(item.id);
              return (
                <div key={i} className="spec-fonte">
                  <p className="spec-cabeca"><Trechos l={pedacos(`${item.id} · ${item.cabeca}`)} /></p>
                  <p><Trechos l={item.texto} /></p>
                  {ids && <CitadaPor ids={ids} />}
                </div>
              );
            })}
            {s.numero === 9 && <Versoes dados={dados} busca={busca} />}
          </section>
        ))}
        {!secoes.some((s) => s.numero === 9) && <Versoes dados={dados} busca={busca} />}
        {anexo.length > 0 && (
          <details className="spec-anexo">
            <summary>{t("Anexo técnico, para os agentes")}</summary>
            <Blocos blocos={anexo} />
          </details>
        )}
      </div>
    </div>
  );
}

type Partes = Extract<Resposta, { tipo: "partes" }>["partes"];

function ListaDePartes({ partes }: { partes: Partes }) {
  const [aberta, setAberta] = useState<number | null>(null);
  const voltar = useRef<HTMLButtonElement>(null);
  const lista = useRef<HTMLUListElement>(null);
  const anterior = useRef<number | null>(null);
  // o foco acompanha a troca: no "Voltar" ao abrir, e na parte lida ao voltar
  useEffect(() => {
    if (aberta !== null) voltar.current?.focus();
    else if (anterior.current !== null) lista.current?.querySelectorAll("button")[anterior.current]?.focus();
    anterior.current = aberta;
  }, [aberta]);
  const parte = aberta === null ? undefined : partes[aberta];
  if (parte)
    return (
      <>
        <button ref={voltar} type="button" className="spec-botao" onClick={() => setAberta(null)}>{t("Voltar às partes")}</button>
        <p className="spec-cabeca">{t("Parte {n} de {total}", { n: aberta! + 1, total: partes.length })}</p>
        <section className="spec-secao">
          <h2>{parte.titulo}</h2>
          <Blocos blocos={parte.blocos} />
        </section>
      </>
    );
  return (
    <>
      <p>{t("Esta tarefa não teve uma spec única. Ela tem a spec de cada parte.")}</p>
      <ul ref={lista} className="spec-partes">
        {partes.map((p, i) => (
          <li key={p.folha}>
            <button type="button" data-testid="spec-parte" onClick={() => setAberta(i)}>
              <strong>{p.titulo}</strong>
              <span className="spec-cabeca">
                {p.assinadaEm === null ? t("sem assinatura") : t("assinada por {quem} em {quando}", { quem: p.por ?? "?", quando: datas(dia(p.assinadaEm)) })}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

/** O conteúdo da aba Spec. `resumo` é o que aparece quando não há spec para ler. */
export function Spec({ busca, alvo, tarefa, resumo }: { busca: BuscaSpec; alvo: string | null; tarefa: string; resumo: ReactNode }) {
  const { carga } = busca;
  if (carga.estado === "ok" && carga.dados.tipo === "spec") return <Documento dados={carga.dados} busca={busca} alvo={alvo} tarefa={tarefa} />;
  let corpo: ReactNode;
  if (carga.estado === "carregando") corpo = <Estado tipo="carregando" />;
  else if (carga.estado === "falhou")
    corpo = (
      <>
        <p role="alert">{t("Não consegui ler a spec.")}</p>
        <button type="button" className="spec-botao" onClick={busca.tentar}>{t("Tentar de novo")}</button>
        {resumo}
      </>
    );
  else if (carga.dados.tipo === "nenhuma")
    corpo = (
      <>
        <p>{t("Esta tarefa ainda não tem spec.")}</p>
        {resumo}
      </>
    );
  else if (carga.dados.tipo === "partes") corpo = <ListaDePartes partes={carga.dados.partes} />;
  else if (carga.dados.tipo === "livre")
    corpo = (
      <>
        {busca.falhouVersao && <p role="alert">{t("Não consegui ler a spec.")}</p>}
        <p className="spec-cabeca">{t("Spec anterior ao formato de 23/12/2026.")}</p>
        <section className="spec-secao">
          <Blocos blocos={carga.dados.blocos} />
        </section>
        <Versoes dados={carga.dados} busca={busca} />
      </>
    );
  return (
    <div data-testid="spec-doc" className="spec-doc">
      {corpo}
    </div>
  );
}
