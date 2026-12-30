"use client";
// A aba Agile, visão Backlog: as histórias planejadas, por épico, com o lugar de cada uma na fila do Dashboard.
// A ordem é a do quadro (`/api/quadro/ordem`): o que muda aqui muda no Dashboard. Mesmas props do `QuadroAgile`.
import "./quadro.css";
import "./quadro-epico.css";
import "./backlog.css";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { useFala, useOrdem } from "./Quadro";
import { BotaoPosicao, FaixaFalha, useArrasto } from "./MoverCartao";
import { PontosDaHistoria, iniciais, semAcento } from "./agile-pecas";
import { trechoDoArraste, trechoDoBotao, type Acao } from "./arrasto";
import { contagem, dataCurta, int, NO_DATA } from "./format";
import { useIdioma } from "./Idioma";
import type { DadosDoQuadro, EpicoDoQuadro, HistoriaDoQuadro } from "./QuadroAgile";
import { t } from "@/lib/idioma";
import { Sigla } from "./Sigla";
import type { IdColuna } from "@/server/quadro";

type ColunaDoServidor = Parameters<typeof useOrdem>[0]["colunas"][number];
const COLUNA: IdColuna = "planejada";
/** Chave do grupo "Ainda sem épico" (o mesmo valor que o endereço e o seletor usam). */
const SEM = "sem";

/** `pedidaEm` vem de `/api/agile`, mas o tipo do quadro não o declara: lê-se aqui. */
const pedidaDe = (h: HistoriaDoQuadro): string | null => (h as HistoriaDoQuadro & { pedidaEm?: string | null }).pedidaEm ?? null;

interface Grupo {
  chave: string;
  epico: EpicoDoQuadro | null;
  nome: string;
  hs: HistoriaDoQuadro[];
}

/** Um grupo por épico, na ordem em que as histórias chegam (a da fila): o épico da primeira vem primeiro. "Ainda sem épico" por último. */
function agrupa(hs: HistoriaDoQuadro[], epicos: EpicoDoQuadro[]): Grupo[] {
  const porChave = new Map<string, HistoriaDoQuadro[]>();
  for (const h of hs) {
    const chave = h.epico ?? SEM;
    porChave.set(chave, [...(porChave.get(chave) ?? []), h]);
  }
  return [...porChave]
    .map(([chave, lista]) => {
      const epico = epicos.find((e) => e.chave === chave) ?? null;
      return { chave, epico, nome: chave === SEM ? t("Ainda sem épico") : (epico?.nome ?? chave), hs: lista };
    })
    .sort((a, b) => Number(a.chave === SEM) - Number(b.chave === SEM));
}

/** "3 histórias · 12 pontos". Os pontos só aparecem se alguma história tem; as que não têm são contadas à parte, e não viram zero. */
function resumo(hs: HistoriaDoQuadro[]): string {
  const com = hs.filter((h) => h.pontos);
  const partes = [contagem(hs.length, "1 história", "{n} histórias")];
  if (com.length) partes.push(contagem(com.reduce((soma, h) => soma + (h.pontos?.valor ?? 0), 0), "1 ponto", "{n} pontos"));
  if (com.length < hs.length) partes.push(t("{n} sem pontos", { n: int(hs.length - com.length) }));
  return partes.join(" · ");
}

/** Visão Backlog do Agile: a fila de planejadas por épico, que se reordena por botão ou arraste; mostra esqueleto, erro ou "Nada na fila". */
export function Backlog({ cab, dados, falhou, tentar, factory, q }: { cab: ReactNode; dados: DadosDoQuadro | null; falhou: boolean; tentar: () => void; factory: string | null; q: string }) {
  useIdioma();
  const params = useSearchParams();
  // o épico do endereço (`epico=`); um valor que não existe não filtra nada
  const [escolhido, setEscolhido] = useState(() => params.get("epico") ?? "");
  // com um cartão na mão, a lista fica com os dados de quando ele foi pego
  const [segurando, setSegurando] = useState(false);
  const congelado = useRef<DadosDoQuadro | null>(null);
  const dadosAtuais = useRef<DadosDoQuadro | null>(dados);
  dadosAtuais.current = dados;
  const ponteiro = useRef({ x: 0, y: 0 });
  const foraDoGrupo = useRef(false);
  const focar = useRef<number | null>(null);
  const raiz = useRef<HTMLDivElement>(null);
  const { fala, anuncia } = useFala();

  useEffect(() => {
    /** Guarda a posição do ponteiro durante o arraste. */
    const ponto = (e: PointerEvent) => {
      ponteiro.current = { x: e.clientX, y: e.clientY };
    };
    window.addEventListener("pointermove", ponto);
    return () => window.removeEventListener("pointermove", ponto);
  }, []);

  useLayoutEffect(() => {
    if (focar.current === null) return;
    const alvo = raiz.current?.querySelector<HTMLElement>(`[data-item="${focar.current}"] [data-testid="cartao-posicao"]`);
    focar.current = null;
    alvo?.focus();
  });

  const usa = segurando && congelado.current ? congelado.current : dados;
  const historias = usa?.historias ?? [];
  const porNumero = new Map(historias.map((h) => [h.numero, h] as const));
  const epicos = usa?.epicos ?? [];
  // sem a ordem (o servidor antigo, por alguns segundos depois da entrega) ou sem o lugar, a tela espera: não mostra lista vazia
  const esperando = !usa || !usa.ordem || historias.some((h) => h.lugar === undefined);
  const pronto = !esperando;

  // a Planejada inteira, sem as que estão em Revisão: o lugar e o movimento contam por esta lista
  const cheia = historias.filter((h) => !h.revisao && h.coluna === COLUNA).sort((a, b) => (a.lugar ?? 0) - (b.lugar ?? 0));
  const colunas = [{ id: COLUNA, nome: "Planejada", cartoes: cheia.map((h) => ({ numero: h.numero, titulo: h.titulo, esperaVoce: h.esperaVoce })) }] as unknown as ColunaDoServidor[];
  const { naOrdem, aoMover, falha } = useOrdem({ colunas, ordem: usa ? { ...usa.ordem, autoria: usa.autoria } : undefined, tentar, anuncia });
  // a fila inteira, na ordem da tela (a que a pessoa pediu por cima da do servidor)
  const fila = naOrdem(colunas[0]!).cartoes.map((i) => porNumero.get(i.numero)!);
  const numeros = fila.map((h) => h.numero);
  const lugar = new Map(fila.map((h, i) => [h.numero, i + 1] as const));

  // o que a página deixa ver: factory e busca; as contas da lista ao lado saem daqui, sem o épico escolhido
  const nomeDo = new Map(epicos.map((e) => [e.chave, e.nome] as const));
  /** Diz se o texto, sem acento, contém a busca. */
  const acha = (x: string) => semAcento(x).includes(q);
  /** Diz se a história casa com a busca, pelo épico, chave, título ou bot. */
  const casa = (h: HistoriaDoQuadro): boolean => {
    if (!q) return true;
    const nome = h.epico ? (nomeDo.get(h.epico) ?? "") : "";
    return (h.epico !== null && acha(`${h.epico} ${nome}`)) || acha(`${h.chave} ${h.titulo} ${h.bot}`);
  };
  const deFora = fila.filter((h) => (factory === null || h.factory === factory) && casa(h));
  const todos = agrupa(deFora, epicos);
  const epico = escolhido === SEM || epicos.some((e) => e.chave === escolhido) ? escolhido : "";
  const visiveis = deFora.filter((h) => !epico || (h.epico ?? SEM) === epico);
  const grupos = agrupa(visiveis, epicos);

  // o endereço: a escolha vai para a URL com `replaceState`, sem mexer nos outros parâmetros
  /** Filtra pelo épico e grava a escolha no endereço. */
  const escolhe = (chave: string) => {
    setEscolhido(chave);
    const url = new URL(window.location.href);
    if (chave) url.searchParams.set("epico", chave);
    else url.searchParams.delete("epico");
    window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
  };

  /** Manda a nova ordem do trecho movido. */
  const mudaOrdem = (numero: number, trecho: number[]) =>
    aoMover(COLUNA, { numero, titulo: porNumero.get(numero)?.titulo ?? "", trecho, ordem: [...trecho, ...numeros.filter((n) => !trecho.includes(n))] });
  /** Move a história pelos botões de posição, dentro do grupo, e mantém o foco nela. */
  const pelaPosicao = (numero: number, acao: Acao, grupo: HistoriaDoQuadro[]) => {
    const trecho = trechoDoBotao(numeros, grupo.map((h) => h.numero), numero, acao);
    if (!trecho) return;
    focar.current = numero;
    mudaOrdem(numero, trecho);
  };

  // o arrasto: a célula é o épico (a seção do grupo); soltar fora dela não manda nada
  /** Número da história acima da qual soltar; fora do grupo de origem, null. */
  const alvoDoArraste = (numero: number, y: number): number | null => {
    const h = porNumero.get(numero);
    const x = ponteiro.current.x;
    const sob = [...document.querySelectorAll<HTMLElement>(".bl-grupo")].find((c) => {
      const r = c.getBoundingClientRect();
      return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
    });
    foraDoGrupo.current = !h || !sob || sob.dataset.grupo !== (h.epico ?? SEM);
    if (foraDoGrupo.current || !h || !sob) return null;
    const outros = [...sob.querySelectorAll<HTMLElement>('[data-testid="quadro-item"]')].filter((li) => li.dataset.item !== String(numero));
    const abaixo = outros.find((li) => {
      const r = li.getBoundingClientRect();
      return r.top + r.height / 2 > y;
    });
    if (abaixo) return Number(abaixo.dataset.item);
    const resto = numeros.filter((n) => n !== numero);
    const ultimo = outros.at(-1);
    return ultimo ? (resto[resto.indexOf(Number(ultimo.dataset.item)) + 1] ?? null) : (numeros[numeros.indexOf(numero) + 1] ?? null);
  };
  const { mao, aperta, arrastado } = useArrasto(
    (numero, y) => alvoDoArraste(numero, y),
    (numero, abaixoDe) => {
      if (foraDoGrupo.current || !porNumero.has(numero)) return;
      const trecho = trechoDoArraste(numeros, numero, abaixoDe);
      if (!trecho) return;
      focar.current = numero;
      mudaOrdem(numero, trecho);
    },
    (numero) => {
      if (numero !== null) congelado.current = dadosAtuais.current;
      setSegurando(numero !== null);
    },
  );

  /** Cartão de uma história na fila, com o lugar, os pontos, o bot e quando foi pedida; sem dado, diz isso. */
  const cartao = (h: HistoriaDoQuadro, grupo: HistoriaDoQuadro[]) => {
    const naMao = mao?.numero === h.numero ? mao : null;
    const pedida = pedidaDe(h);
    const n = lugar.get(h.numero) ?? 0;
    return (
      <li
        key={h.numero}
        className="quadro-item"
        data-testid="quadro-item"
        data-item={h.numero}
        data-situacao={COLUNA}
        data-arrastando={naMao ? "" : undefined}
        style={naMao ? { position: "fixed", left: naMao.left, top: naMao.top, width: naMao.largura, transform: `translate3d(0, ${naMao.dy}px, 0)` } : undefined}
        onPointerDown={(e) => {
          ponteiro.current = { x: e.clientX, y: e.clientY };
          aperta(e, h.numero);
        }}
        onClickCapture={(e) => {
          // o clique que o navegador dá ao soltar um arrasto não abre a tarefa; detail 0 é o Enter do teclado
          if (arrastado.current && e.detail > 0) e.preventDefault();
        }}
      >
        <a className="bl-linha" data-testid="quadro-cartao" href={`/tarefas/${h.numero}`} draggable={false} onDragStart={(e) => e.preventDefault()}>
          <span className="bl-lugar" title={t("posição {n} de {total}", { n, total: fila.length })}>{int(n)}</span>
          <span className="sg-nome">
            <Sigla numero={h.numero} chave={h.chave} classe="agile-chave" />
            <span className="bl-titulo">{h.titulo}</span>
          </span>
          <PontosDaHistoria h={h} />
          <span className="agile-bot" title={h.bot || t(NO_DATA)} role="img" aria-label={h.bot || t(NO_DATA)}>{iniciais(h.bot)}</span>
          <span className="bl-quando">{pedida ? t("pedida {quando}", { quando: dataCurta(pedida) }) : t(NO_DATA)}</span>
        </a>
        <BotaoPosicao
          titulo={h.titulo}
          noTopo={fila[0]?.numero === h.numero}
          primeiro={grupo[0]?.numero === h.numero}
          ultimo={grupo.at(-1)?.numero === h.numero}
          move={(acao) => pelaPosicao(h.numero, acao, grupo)}
        />
      </li>
    );
  };

  /** Seção de um épico, com o resumo e as histórias dele. */
  const painel = (g: Grupo) => (
    <section key={g.chave} className="bl-grupo" data-grupo={g.chave} data-cor-epico={g.epico?.cor} data-sem={g.epico ? undefined : true}>
      <div className="bl-cab">
        {g.epico && <span className="agile-marca" aria-hidden="true" />}
        <span className="sg-nome">
          <Sigla chave={g.epico?.chave} />
          <b>{g.nome}</b>
        </span>
        <span>{resumo(g.hs)}</span>
      </div>
      <ul className="quadro-lista bl-lista">{g.hs.map((h) => cartao(h, g.hs))}</ul>
    </section>
  );

  // a lista ao lado (a partir de 1201 px): "Todos os épicos" e um botão por épico, com a contagem de planejadas
  const lado = (
    <aside className="bl-lado" aria-label={t("Épicos")}>
      <h2>{t("Épicos")}</h2>
      <button type="button" aria-pressed={epico === ""} onClick={() => escolhe("")}>
        <span />
        <span>{t("Todos os épicos")}</span>
        <span>{int(deFora.length)}</span>
      </button>
      {todos.map((g) => (
        <button key={g.chave} type="button" aria-pressed={epico === g.chave} data-cor-epico={g.epico?.cor} onClick={() => escolhe(g.chave)}>
          {g.epico ? <span className="agile-marca" aria-hidden="true" /> : <span />}
          <span>
            <Sigla chave={g.epico?.chave} />
            {g.nome}
          </span>
          <span>{int(g.hs.length)}</span>
        </button>
      ))}
    </aside>
  );

  return (
    <div ref={raiz} className="quadro" aria-busy={esperando && !falhou ? true : undefined}>
      <div className="agile-cab qe-cab">
        {cab}
        <div className="qe-barra bl-barra">
          <p className="bl-nota">
            {pronto && (
              <>
                <svg viewBox="0 0 16 16" width={16} height={16} fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" aria-hidden="true">
                  <circle cx={8} cy={8} r={6.25} />
                  <path d="M8 7.2v3.6M8 5v.1" />
                </svg>
                <span>
                  <b>{resumo(visiveis)}</b>
                  {". "}
                  {t("O número é o lugar de cada uma na fila. Quando abre uma vaga, entra a primeira que pode começar. A lista segue a sua ordem; depois, o que mudou por último.")}
                </span>
              </>
            )}
          </p>
          <select aria-label={t("Épico")} value={epico} onChange={(e) => escolhe(e.target.value)} disabled={!pronto}>
            <option value="">{t("Épico: todos")}</option>
            {todos.map((g) => (
              <option key={g.chave} value={g.chave}>{g.epico ? `${g.epico.chave} ${g.nome}` : g.nome}</option>
            ))}
          </select>
        </div>
      </div>
      {!usa && falhou ? (
        <div className="agile-vazio" role="alert">
          <p>{t("Não foi possível carregar os dados.")}</p>
          <button type="button" className="agile-todos" onClick={tentar}>{t("Tentar de novo")}</button>
        </div>
      ) : esperando ? (
        // carregando: a mesma geometria da lista, em esqueleto
        <div className="bl" aria-hidden="true">
          <div>
            <span className="esqueleto" />
            <span className="esqueleto" />
            <span className="esqueleto" />
          </div>
        </div>
      ) : (
        <>
          {falha && <FaixaFalha titulo={falha.titulo} tentar={falha.tentar} />}
          <div className="bl">
            <div>{visiveis.length > 0 ? grupos.map(painel) : <p className="quadro-vazia-geral">{t("Nada na fila.")}</p>}</div>
            {lado}
          </div>
        </>
      )}
      <p data-testid="quadro-fala" role="status" className="sr-only">
        {fala}
      </p>
    </div>
  );
}
