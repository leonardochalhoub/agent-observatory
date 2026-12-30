"use client";
// A visão "Linha do tempo" da aba Agile: uma faixa por épico, dia a dia no horário de Brasília, com as passagens de situação de cada história.
// Lê `/api/agile/trabalho` (ao vivo, de 30 s). Os épicos e as histórias vêm de `/api/agile`, que a aba já lê e passa para cá. As contas são de `@/lib/passagens`.
import "./agile.css";
import "./tempo.css";
import { Fragment, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { conta, Icone, ICONES, NOMES, Sinal, type Historia } from "./agile-pecas";
import { useBatida, useBusca, useLiveCalmo } from "./data";
import { contagem, dataCurta, int } from "./format";
import { useIdioma } from "./Idioma";
import { Sigla } from "./Sigla";
import { localAtual, t, type Chave } from "@/lib/idioma";
import { linhas, tempo, trechos, type AgileDaLinha, type EstadoDoTrecho, type FactoryDaLinha, type LinhaDoEpico, type Passagem, type Trecho } from "@/lib/passagens";

const DIA = 864e5;
/** Brasília é UTC−3 o ano todo: o dia começa às 03:00 UTC. Meia-noite de Londres não serve. */
const FUSO = 3 * 36e5;
const SEM_FACTORY = "sem-factory";
/** "Tudo" olha no máximo 90 dias para trás. */
const MAXIMO_DIAS = 90;
/** Um dia precisa de 56 px para ter o nome escrito; abaixo disso, o nome só aparece a cada `k` dias. */
const PX_DO_NOME = 56;
const NT: Record<EstadoDoTrecho, Chave> = { andamento: "Em andamento", esperando: "Esperando", planejada: "Planejada", nada: "Sem trabalho aberto" };
const PERIODOS: [string, Chave][] = [
  ["7", "7 dias"],
  ["", "Tudo"],
];
/** A ordem das situações na legenda da lista (celular). */
const SITUACOES = ["concluida", "andamento", "esperando", "erro", "planejada"] as const;

/** O que a visão recebe de `/api/agile`: a mesma resposta que a árvore da aba lê. */
export interface DadosDaTempo extends AgileDaLinha {
  factories: { id: string; nome: string; sigla: string }[];
  epicos: { chave: string; factory: string; nome: string; cor: string }[];
  historias: Historia[];
}
interface Trabalho {
  passagens: Record<string, Passagem[]>;
}
interface Aberta {
  /** a faixa aberta (épico ou história), pelo id dela */
  id: string;
  nome: string;
  botao: HTMLButtonElement;
}

/** Meia-noite de Brasília do dia de `ms`. */
const meiaNoite = (ms: number) => Math.floor((ms - FUSO) / DIA) * DIA + FUSO;
/** Instante em ms no formato ISO. */
const iso = (ms: number) => new Date(ms).toISOString();
/** "dd/mm" de Brasília, de um instante. */
const dia = (ms: number) => dataCurta(iso(ms)).slice(0, 5);
/** Nome curto do dia da semana, em Brasília. */
const semana = (ms: number) => new Date(ms).toLocaleDateString(localAtual(), { weekday: "short", timeZone: "America/Sao_Paulo" }).replace(".", "");
/** Diz se o dia é sábado ou domingo. */
const folga = (ms: number) => [0, 6].includes(new Date(ms - FUSO).getUTCDay());
/** Posição, em %, de um instante na janela (0 a 100). */
const posicao = (ms: number, ini: number, fim: number) => Math.max(0, Math.min(100, ((ms - ini) / (fim - ini)) * 100));
/** Duração em ms escrita no idioma atual. */
const duracao = (ms: number) => tempo(ms, int, (u) => t(u));
/** "agora" quando o trecho ainda não acabou, senão a data. */
const ate = (b: number, agora: number) => (b >= agora - 1000 ? t("agora") : dataCurta(iso(b)));
/** Frase "de, até, tempo" de um trecho. */
const quando = (a: number, b: number, agora: number) => t("{de} → {ate} · {tempo}", { de: dataCurta(iso(a)), ate: ate(b, agora), tempo: duracao(b - a) });
/** Começo e fim do trabalho de um grupo: fim nulo = ainda não acabou; nulo = não começou. */
function periodoDe(hs: Historia[]): [number, number | null] | null {
  const vivas = hs.filter((h) => h.coluna !== null);
  const inicios = vivas.flatMap((h) => {
    const d = h.comecouEm ?? h.terminadaEm;
    return d ? [Date.parse(d)] : [];
  });
  if (!inicios.length) return null;
  // um fim ausente (ou inválido) não vira data: o grupo fica "ainda não acabou", sem inventar conclusão
  const fins = vivas.map((h) => (h.terminadaEm ? Date.parse(h.terminadaEm) : Number.NaN));
  const fim = vivas.every((h) => h.coluna === "concluida") && fins.every((f) => !Number.isNaN(f)) ? Math.max(...fins) : null;
  return [Math.min(...inicios), fim];
}

/** Uma faixa: o trecho de cada situação, o sinal de pronto no fim, e o botão que abre as passagens. */
function Faixa({ id, nome, trechos: tr, acabou, ini, fim, agora, abre }: { id: string; nome: string; trechos: Trecho[]; acabou: number | null; ini: number; fim: number; agora: number; abre: (id: string, nome: string, botao: HTMLButtonElement) => void }) {
  const dentro = tr.filter(([a, b]) => b > ini && a < fim);
  return (
    <button type="button" className="lt-pista" aria-haspopup="dialog" aria-label={t("Ver as passagens de {nome}", { nome })} data-de={nome} onClick={(ev) => abre(id, nome, ev.currentTarget)}>
      {dentro.map(([a, b, s], k) => (
        <span
          key={k}
          className="lt-b"
          data-situacao={s}
          style={{ left: `${posicao(a, ini, fim).toFixed(3)}%`, width: `${(posicao(b, ini, fim) - posicao(a, ini, fim)).toFixed(3)}%` }}
          title={`${t(NT[s])}\n${quando(a, b, agora)}`}
        />
      ))}
      {acabou !== null && acabou > ini && (
        <span
          className="lt-fim"
          role="img"
          aria-label={t("Tudo pronto em {data}", { data: dataCurta(iso(acabou)) })}
          title={t("Tudo pronto em {data}", { data: dataCurta(iso(acabou)) })}
          style={{ left: `${posicao(acabou, ini, fim).toFixed(3)}%` }}
        >
          <Sinal s="concluida" lado={12} />
        </span>
      )}
    </button>
  );
}

/** A barra de situações de um épico na lista do celular. */
function BarraDaLista({ historias }: { historias: Historia[] }) {
  const r = conta(historias);
  const ks = SITUACOES.filter((c) => r.q[c]);
  const rotulo = ks.map((c) => `${t(NOMES[c])}: ${int(r.q[c])}`).join(", ");
  return (
    <span className="agile-barra" role={ks.length ? "img" : undefined} aria-label={ks.length ? rotulo : undefined}>
      {ks.map((c) => (
        <span key={c} data-situacao={c} style={{ flexGrow: r.q[c] }} />
      ))}
    </span>
  );
}

/** Aviso de falha na carga, com botão para tentar de novo. */
const erro = (tenta: () => void) => (
  <div className="agile-vazio" role="alert">
    <p>{t("Não foi possível carregar os dados.")}</p>
    <button type="button" className="agile-todos" onClick={tenta}>{t("Tentar de novo")}</button>
  </div>
);

/** Visão Linha do tempo do Agile: uma faixa por épico, dia a dia; mostra esqueleto, erro ou aviso quando não há dado ou história. */
export function LinhaDoTempo({ cab, dados, falhou, tentar, factory }: { cab: ReactNode; dados: DadosDaTempo | null; falhou: boolean; tentar: () => void; factory: string | null }) {
  useIdioma();
  const params = useSearchParams();
  const aoVivo = useLiveCalmo(30_000);
  const batida = useBatida(30_000);
  const trab = useBusca<Trabalho>("/api/agile/trabalho", aoVivo + batida);
  const [abertos, setAbertos] = useState<Set<string>>(() => new Set());
  const [aberta, setAberta] = useState<Aberta | null>(null);
  const [pxDoDia, setPxDoDia] = useState(0);
  const popover = useRef<HTMLDivElement>(null);
  const diasRef = useRef<HTMLDivElement>(null);

  // o relógio: uma leitura por render, como a referência de contas.mjs
  const agora = Date.now();
  const dias7 = params.get("dias") === "7";
  const fim = meiaNoite(agora) + DIA;
  const passagens: Record<string, Passagem[]> = trab.data?.passagens ?? {};
  const historias = dados?.historias ?? [];
  const porNumero = new Map(historias.map((h) => [h.numero, h]));
  const inicios = historias.filter((h) => h.coluna !== null).flatMap((h) => (passagens[String(h.numero)] ?? []).map((p) => p[0]));
  const ini = dias7 ? fim - 7 * DIA : Math.max(fim - MAXIMO_DIAS * DIA, inicios.length ? meiaNoite(Math.min(...inicios)) : fim - DIA);
  const n = Math.round((fim - ini) / DIA);
  const colunas = Array.from({ length: n }, (_, k) => ini + k * DIA + 36e5);
  // quantos dias cabem entre dois nomes: o menor k que deixa 56 px ou mais
  const cada = pxDoDia > 0 ? Math.max(1, Math.ceil(PX_DO_NOME / pxDoDia)) : 1;

  const escolhida = dados?.factories.find((f) => f.id === factory) ?? null;
  /** Diz se a factory passa pelo filtro escolhido. */
  const filtra = (f: FactoryDaLinha) => !escolhida || f.factory === escolhida.id;
  const pronto = dados !== null && trab.data !== null;
  const janela = dados && pronto ? linhas(dados, passagens, agora, ini).filter(filtra) : [];
  const todas = dados && pronto ? linhas(dados, passagens, agora, -Infinity).filter(filtra) : [];
  const semHistoria = escolhida !== null && !historias.some((h) => h.factory === escolhida.id);
  const temGrade = janela.length > 0;

  // a faixa aberta acompanha a atualização: o popover lê o que cada faixa mostra agora
  const mapa = new Map<string, { nome: string; numero?: number; chave: string | undefined; trechos: Trecho[] }>();

  useEffect(() => {
    /** Mede a largura de um dia na grade, em px. */
    const mede = () => setPxDoDia((diasRef.current?.clientWidth ?? 0) / n);
    mede();
    window.addEventListener("resize", mede);
    return () => window.removeEventListener("resize", mede);
  }, [n, temGrade]);

  // o popover mostra e some com a faixa aberta; a posição é perto da faixa
  useEffect(() => {
    const el = popover.current;
    if (!el) return;
    if (aberta) {
      if (!el.matches(":popover-open")) el.showPopover();
      const r = aberta.botao.getBoundingClientRect();
      el.style.left = `${Math.min(r.left + r.width * 0.55, innerWidth - el.offsetWidth - 16)}px`;
      el.style.top = `${Math.max(16, Math.min(r.bottom + 4, innerHeight - el.offsetHeight - 16))}px`;
    } else if (el.matches(":popover-open")) el.hidePopover();
  }, [aberta]);

  // fechado pelo próprio navegador (clique fora): o estado acompanha
  useEffect(() => {
    const el = popover.current;
    /** Limpa a faixa aberta quando o navegador fecha o popover. */
    const fechou = () => {
      if (!el?.matches(":popover-open")) setAberta(null);
    };
    el?.addEventListener("toggle", fechou);
    return () => el?.removeEventListener("toggle", fechou);
  }, []);

  // Esc fecha e devolve o foco a quem abriu
  useEffect(() => {
    if (!aberta) return;
    /** Esc fecha o popover e devolve o foco à faixa. */
    const esc = (ev: KeyboardEvent) => {
      if (ev.key !== "Escape") return;
      ev.preventDefault();
      aberta.botao.focus();
      setAberta(null);
    };
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [aberta]);

  /** Abre as passagens de uma faixa. */
  const abre = (id: string, nome: string, botao: HTMLButtonElement) => setAberta({ id, nome, botao });
  /** Abre ou recolhe as histórias de um épico. */
  const alterna = (k: string) =>
    setAbertos((antes) => {
      const novo = new Set(antes);
      if (!novo.delete(k)) novo.add(k);
      return novo;
    });
  /** Põe no endereço o período escolhido (7 dias ou tudo). */
  const muda = (valor: string) => {
    const novo = new URLSearchParams(window.location.search);
    if (valor) novo.set("dias", valor);
    else novo.delete("dias");
    const texto = novo.toString();
    window.history.pushState(null, "", texto ? `${window.location.pathname}?${texto}` : window.location.pathname);
  };
  /** Nome da factory sem o prefixo, ou "Sem factory". */
  const nomeDe = (id: string) => (id === SEM_FACTORY ? t("Sem factory") : (dados?.factories.find((f) => f.id === id)?.nome ?? id).replace(/^Factory /, ""));
  // a ordem das histórias de um épico é a da primeira passagem de cada uma (o pedido)
  /** Instante da primeira passagem da história; sem passagem, vai para o fim. */
  const primeiroMs = (num: number) => passagens[String(num)]?.[0]?.[0] ?? Number.POSITIVE_INFINITY;
  /** Histórias do épico, pela ordem da primeira passagem. */
  const historiasDo = (l: LinhaDoEpico) =>
    l.historias
      .map((num) => porNumero.get(num))
      .filter((h): h is Historia => h !== undefined)
      .sort((a, b) => primeiroMs(a.numero) - primeiroMs(b.numero));

  /** Linha do épico na grade e, se aberto, uma por história. */
  const linhaDoEpico = (f: FactoryDaLinha, l: LinhaDoEpico) => {
    const e = dados?.epicos.find((x) => x.chave === l.epico);
    const k = l.epico ?? `sem:${f.factory}`;
    const nome = l.epico === null ? t("Ainda sem épico") : (e?.nome ?? l.epico);
    const aberto = abertos.has(k);
    mapa.set(`e:${k}`, { nome, chave: e?.chave, trechos: l.trechos });
    return (
      <Fragment key={k}>
        <div className="lt-linha" data-cor-epico={e?.cor}>
          <div className="lt-nome">
            <button type="button" className="agile-abre" aria-expanded={aberto} aria-label={`${nome}: ${contagem(l.historias.length, "1 história", "{n} histórias")}`} onClick={() => alterna(k)}>
              <Icone d={ICONES.abre} />
            </button>
            <span className="agile-marca" aria-hidden="true" />
            <span className="sg-nome">
              <Sigla chave={e?.chave} />
              {l.epico === null ? <span>{nome}</span> : <a href={`/agile/epicos/${l.epico}`}>{nome}</a>}
            </span>
          </div>
          <Faixa id={`e:${k}`} nome={nome} trechos={l.trechos} acabou={l.acabou} ini={ini} fim={fim} agora={agora} abre={abre} />
        </div>
        {aberto &&
          historiasDo(l).map((h) => {
            const tr = trechos([passagens[String(h.numero)] ?? []], agora);
            mapa.set(`h:${h.numero}`, { nome: h.titulo, numero: h.numero, chave: h.chave, trechos: tr });
            return (
              <div key={`h${h.numero}`} className="lt-linha" data-historia>
                <div className="lt-nome">
                  <span className="sg-nome">
                    <Sigla numero={h.numero} chave={h.chave} />
                    <a href={`/tarefas/${h.numero}`}>{h.titulo}</a>
                  </span>
                </div>
                <Faixa id={`h:${h.numero}`} nome={h.titulo} trechos={tr} acabou={h.coluna === "concluida" && h.terminadaEm ? Date.parse(h.terminadaEm) : null} ini={ini} fim={fim} agora={agora} abre={abre} />
              </div>
            );
          })}
      </Fragment>
    );
  };

  /** Cartão do épico na lista do celular: período, histórias prontas e barra de situações. */
  const cartao = (f: FactoryDaLinha, l: LinhaDoEpico) => {
    const e = dados?.epicos.find((x) => x.chave === l.epico);
    const nome = l.epico === null ? t("Ainda sem épico") : (e?.nome ?? l.epico);
    const hs = historiasDo(l);
    const p = periodoDe(hs);
    const quadro = p ? `${dia(p[0])} → ${p[1] !== null ? dia(p[1]) : t("hoje")}` : t("não começou");
    const texto = (
      <>
        <span className="agile-marca" aria-hidden="true" />
        <span className="sg-nome">
          <Sigla chave={e?.chave} />
          <b>{nome}</b>
        </span>
        <span>{`${quadro} · ${t(l.historias.length === 1 ? "{a} de {b} história pronta" : "{a} de {b} histórias prontas", { a: int(l.prontas), b: int(l.historias.length) })}`}</span>
        <BarraDaLista historias={hs} />
      </>
    );
    const chave = `${f.factory}:${l.epico ?? "sem"}`;
    return l.epico === null ? (
      <div key={chave} data-cor-epico={e?.cor}>
        {texto}
      </div>
    ) : (
      <a key={chave} href={`/agile/epicos/${l.epico}`} data-cor-epico={e?.cor}>
        {texto}
      </a>
    );
  };

  const desktop = (
    <div className="lt" style={{ "--dia": `${100 / n}%` } as CSSProperties}>
      <div className="lt-cab">
        <span>{t("Épico")}</span>
        <div className="lt-dias" ref={diasRef}>
          {colunas.map((d, k) => (
            <span key={k} data-folga={folga(d) || undefined} data-quieto={(n - 1 - k) % cada !== 0 || undefined}>
              <b>{dia(d)}</b>
              <span>{k === n - 1 ? t("hoje") : semana(d)}</span>
            </span>
          ))}
        </div>
      </div>
      {janela.map((f) => (
        <Fragment key={f.factory}>
          <h2 className="lt-factory">{nomeDe(f.factory)}</h2>
          {f.linhas.map((l) => linhaDoEpico(f, l))}
        </Fragment>
      ))}
      <div className="lt-hoje" aria-hidden="true" style={{ left: `calc(var(--nome) + (100% - var(--nome)) * ${posicao(agora, ini, fim) / 100})` }} />
    </div>
  );

  // no celular: uma lista de cartões, um por épico, com todos os épicos (sem janela)
  const lista = (
    <div className="lt-lista">
      <ul className="agile-legenda">
        {SITUACOES.filter((c) => historias.some((h) => h.coluna === c)).map((c) => (
          <li key={c} data-situacao={c}>
            <Sinal s={c} lado={12} />
            {t(NOMES[c])}
          </li>
        ))}
      </ul>
      {todas.map((f) => (
        <Fragment key={f.factory}>
          <h2>{nomeDe(f.factory)}</h2>
          {f.linhas.map((l) => cartao(f, l))}
        </Fragment>
      ))}
    </div>
  );

  const esqueleto = <div className="lt" aria-hidden="true" style={{ height: 300 }} />;
  let corpo: ReactNode;
  if (!dados) corpo = falhou ? erro(tentar) : esqueleto;
  else if (!trab.data) corpo = trab.falhou ? erro(trab.tentar) : esqueleto;
  else if (semHistoria && escolhida) corpo = <div className="agile-vazio">{t("Ainda não há histórias em {factory}.", { factory: nomeDe(escolhida.id) })}</div>;
  else
    corpo = (
      <>
        {temGrade ? desktop : dias7 && <div className="agile-vazio">{t("Nada aconteceu nos últimos 7 dias.")}</div>}
        {lista}
      </>
    );

  // o popover mostra a faixa aberta, dentro da janela, com a passagem mais nova em cima
  const itens = aberta ? (mapa.get(aberta.id)?.trechos ?? []).filter(([a, b]) => b > ini && a < fim).reverse() : [];

  return (
    <>
      <div className="agile-cab">
        {cab}
        <div className="lt-barra">
          <div className="agile-medida" role="group" aria-label={t("Linha do tempo")}>
            {PERIODOS.map(([valor, rotulo]) => (
              <button key={valor || "tudo"} type="button" aria-pressed={dias7 === (valor === "7")} onClick={() => muda(valor)}>
                {t(rotulo)}
              </button>
            ))}
          </div>
          <ul className="lt-legenda">
            {(Object.entries(NT) as [EstadoDoTrecho, Chave][]).map(([s, rotulo]) => (
              <li key={s}>
                <span className="lt-b lt-amostra" data-situacao={s} />
                {t(rotulo)}
              </li>
            ))}
          </ul>
          <p>{t("O que aconteceu de fato. Aqui não há prazo.")}</p>
        </div>
      </div>
      {corpo}
      <div ref={popover} popover="auto" role="dialog" className="lt-passagens" aria-label={aberta?.nome}>
        {aberta && (
          <>
            <h3>
              <Sigla numero={mapa.get(aberta.id)?.numero} chave={mapa.get(aberta.id)?.chave} />
              {aberta.nome}
            </h3>
            <ul>
              {itens.map(([a, b, s], k) => (
                <li key={k}>
                  <span className="lt-b lt-amostra" data-situacao={s} />
                  <span>
                    <b>{t(NT[s])}</b>
                    <small>{quando(a, b, agora)}</small>
                  </span>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </>
  );
}
