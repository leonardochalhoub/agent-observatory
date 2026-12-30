"use client";
// A agenda da sprint (303, 304): o calendário com os rituais, a sugestão de Refinamento, a edição, o arraste (desktop), o teclado e o aviso com Desfazer.
// Lê `/api/agile/rituais`. A grade (acima de 900 px) e a lista (até 900 px) têm as mesmas peças; a escolha é do CSS (agenda.css).
// Cada cartão é um botão: um clique (ou Enter) abre a gaveta `RitualGaveta`; um arraste (5 px) muda o dia e o horário.
import "./agenda.css";
import { Fragment, useEffect, useRef, useState, type KeyboardEvent as TecladoEvent, type PointerEvent as PonteiroEvent } from "react";
import { contagem, diaCurto, diaDaSemana, horaDoDia, numero } from "./format";
import { useIdioma } from "./Idioma";
import { NOME, RitualGaveta } from "./RitualGaveta";
import { t } from "@/lib/idioma";
import { diasDaSprint, diasUteis, HORA_FINAL, HORA_INICIAL, PASSO, type Campos, type Tipo } from "@/lib/rituais";
import { proximaSprint } from "@/lib/sprint";
import type { Acao, Cartao, EstadoDosRituais } from "@/server/agile/rituais";

/** A grade vai das 9h às 18h: 540 minutos. O cartão é posicionado pela hora dentro dela. */
const SPAN = HORA_FINAL - HORA_INICIAL;
const HORAS = [9, 10, 11, 12, 13, 14, 15, 16, 17, 18];
/** Posição vertical, em %, de um horário em minutos dentro da grade. */
const pos = (min: number): string => `${((min - HORA_INICIAL) / SPAN) * 100}%`;
const LEGENDA: Tipo[] = ["Planning", "Daily", "Review", "Retrospectiva", "Refinamento"];
/** Abaixo de 45 min, o cartão da grade mostra uma linha só: "09:30 Daily". O horário fica na posição. */
const CURTO = 45;
const DESFAZER_MS = 6000;
/** Quanto o ponteiro precisa andar para virar arraste; antes disso, é clique e abre a gaveta. */
const ARRASTE_PX = 5;

interface Aviso {
  texto: string;
  desfazer: boolean;
  /** a chave da última ação: o Desfazer do aviso desfaz esta chave */
  chave: string;
  /** a factory em que a ação foi feita: o Desfazer volta para ela, mesmo se a barra já trocou o recorte */
  factory: string;
}
interface Previa {
  chave: string;
  dia: string;
  inicio: number;
}
type Corpo = { acao: Acao; chave: string; campos?: Campos };

/** Calendário da sprint com os rituais, editáveis por clique, arraste ou teclado; mostra carregando ou erro, e some se a rota der 404. */
export function AgendaDaSprint({ factory }: { factory: string | null }) {
  useIdioma();
  const url = `/api/agile/rituais${factory ? `?factory=${encodeURIComponent(factory)}` : ""}`;
  const [carga, setCarga] = useState<{ url: string; estado: EstadoDosRituais } | null>(null);
  const [falha, setFalha] = useState<{ url: string; sumiu: boolean } | null>(null);
  const [tentativa, setTentativa] = useState(0);
  const [aberto, setAberto] = useState<string | null>(null);
  const [aviso, setAviso] = useState<Aviso | null>(null);
  const [erro, setErro] = useState(false);
  const [erroDeCampos, setErroDeCampos] = useState(false);
  const [previa, setPrevia] = useState<Previa | null>(null);
  const secao = useRef<HTMLElement>(null);
  const grade = useRef<HTMLDivElement>(null);
  const abriu = useRef<HTMLElement | null>(null);
  const ocupado = useRef(false);
  /** a chave do cartão que deve voltar a ter o foco depois da próxima carga (movimento pelo teclado) */
  const foco = useRef<string | null>(null);
  /** o clique que vem logo depois de um arraste não abre a gaveta */
  const suprimeClique = useRef(false);

  // cada troca de factory ou de tentativa pede de novo; o pedido anterior é cancelado
  useEffect(() => {
    const pedido = new AbortController();
    fetch(url, { signal: pedido.signal, cache: "no-store" })
      .then(async (r) => {
        if (r.status === 404) return setFalha({ url, sumiu: true });
        if (!r.ok) throw new Error(String(r.status));
        setCarga({ url, estado: (await r.json()) as EstadoDosRituais });
        setFalha(null);
      })
      .catch(() => {
        if (!pedido.signal.aborted) setFalha({ url, sumiu: false });
      });
    return () => pedido.abort();
  }, [url, tentativa]);

  // o botão Desfazer some depois de um tempo; o aviso fica
  useEffect(() => {
    if (!aviso?.desfazer) return;
    const id = setTimeout(() => setAviso((a) => (a ? { ...a, desfazer: false } : a)), DESFAZER_MS);
    return () => clearTimeout(id);
  }, [aviso]);

  // o cartão movido pelo teclado segue com o foco no lugar novo; a grade e a lista têm o mesmo cartão, o visível recebe o foco
  useEffect(() => {
    const chave = foco.current;
    if (chave === null) return;
    foco.current = null;
    for (const el of secao.current?.querySelectorAll<HTMLElement>(`[data-chave="${chave}"]`) ?? []) {
      if (el.offsetParent !== null) {
        el.focus();
        return;
      }
    }
  }, [carga]);

  const estado = carga?.url === url ? carga.estado : null;
  const caiu = falha?.url === url ? falha : null;
  if (caiu?.sumiu) return null;
  if (caiu && !estado)
    return (
      <section className="agenda agenda-erro">
        <p role="alert">{t("Não foi possível carregar os dados.")}</p>
        <button type="button" onClick={() => setTentativa((n) => n + 1)}>
          {t("Tentar de novo")}
        </button>
      </section>
    );
  // carregando: a mesma geometria da grade, sem salto
  if (!estado) return <section className="agenda" aria-busy="true"><div className="agenda-carregando" aria-hidden="true" /></section>;

  const { sprint, rituais, sugestao, hoje } = estado;
  const dias = diasDaSprint(sprint);
  const uteis = diasUteis(sprint);
  const uteisSet = new Set(uteis);
  const aceito = rituais.some((r) => r.tipo === "Refinamento");
  // a sugestão entra como cartão só enquanto não foi aceita; aceita, ela já está em `rituais`
  const base: Cartao[] = [...rituais, ...(sugestao && !aceito ? [sugestao] : [])];
  // durante um arraste, o cartão aparece onde o ponteiro o leva
  const cartoes = previa ? base.map((r) => (r.chave === previa.chave ? { ...r, dia: previa.dia, inicio: previa.inicio } : r)) : base;
  /** Cartões do dia. */
  const doDia = (dia: string) => cartoes.filter((r) => r.dia === dia);
  const cartaoAberto = aberto === null ? null : (base.find((r) => r.chave === aberto) ?? null);
  const razao = sugestao ? t("{razao} seguem para a Sprint {k}", { razao: contagem(sugestao.n, "1 história aberta sem pontos", "{n} histórias abertas sem pontos"), k: numero(proximaSprint(sprint).numero) }) : null;

  /** Envia a ação à rota e recarrega; um pedido por vez, e devolve se gravou. */
  const envia = async (corpo: Corpo, texto: string, desfazer: boolean, factory: string = estado.factory): Promise<boolean> => {
    if (ocupado.current) return false;
    ocupado.current = true;
    setErro(false);
    setErroDeCampos(false);
    let status = 0;
    try {
      const r = await fetch("/api/agile/rituais", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...corpo, factory }),
      });
      status = r.status;
    } catch {
      status = 0;
    }
    ocupado.current = false;
    if (status >= 200 && status < 300) {
      setAberto(null);
      setAviso({ texto, desfazer, chave: corpo.chave, factory });
      setTentativa((n) => n + 1);
      return true;
    }
    // campo fora da regra: nada foi gravado e a gaveta fica aberta, com o aviso
    if (status === 400 && corpo.campos) {
      setErroDeCampos(true);
      return false;
    }
    setAberto(null);
    setErro(true);
    setTentativa((n) => n + 1);
    return false;
  };

  // Salvar na gaveta: só o que mudou; sem mudança, só fecha
  /** Grava o que mudou no cartão aberto; sem mudança, só fecha. */
  const salvar = (campos: Campos) => {
    if (!cartaoAberto) return;
    if (Object.keys(campos).length === 0) {
      setAberto(null);
      return;
    }
    void envia({ acao: "editar", chave: cartaoAberto.chave, campos }, t("Ritual salvo"), true);
  };

  // Cancelar, apagar ou aceitar o cartão aberto na gaveta
  /** Cancela, apaga ou aceita o cartão aberto. */
  const agir = (acao: "cancelar" | "apagar" | "aceitar") => {
    if (!cartaoAberto) return;
    const texto = { cancelar: t("Ritual cancelado"), apagar: t("Ritual apagado"), aceitar: t("Ritual aceito") }[acao];
    void envia({ acao, chave: cartaoAberto.chave }, texto, true);
  };

  // mover (arraste ou setas): só dia e horário; o aviso diz para onde foi
  /** Muda dia ou horário do ritual e avisa para onde foi. */
  const mover = (r: Cartao, campos: Campos, pelaTecla: boolean) => {
    const texto = t("Ritual movido para {d}, {h}", { d: diaCurto(campos.dia ?? r.dia), h: horaDoDia(campos.inicio ?? r.inicio) });
    if (pelaTecla) foco.current = r.chave;
    void envia({ acao: "editar", chave: r.chave, campos }, texto, true);
  };

  // Delete cancela; as setas movem pelos dias úteis da sprint (esquerda e direita) e em 15 min (cima e baixo), sem passar da grade
  /** Delete cancela o ritual; as setas mudam o dia útil ou 15 minutos. */
  const teclado = (r: Cartao) => (e: TecladoEvent<HTMLButtonElement>) => {
    if (e.key === "Delete") {
      e.preventDefault();
      void envia({ acao: "cancelar", chave: r.chave }, t("Ritual cancelado"), true);
      return;
    }
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      const i = uteis.indexOf(r.dia);
      const vizinho = i < 0 ? undefined : uteis[e.key === "ArrowLeft" ? i - 1 : i + 1];
      if (vizinho === undefined) return;
      e.preventDefault();
      mover(r, { dia: vizinho }, true);
      return;
    }
    if (e.key === "ArrowUp" || e.key === "ArrowDown") {
      const inicio = r.inicio + (e.key === "ArrowUp" ? -PASSO : PASSO);
      if (inicio < HORA_INICIAL || inicio + r.duracao > HORA_FINAL) return;
      e.preventDefault();
      mover(r, { inicio }, true);
    }
  };

  // o arraste: o ponteiro sobre uma coluna dá o dia; o horário é o início original mais o quanto o ponteiro desceu, em 15 min
  /** Começa o arraste do cartão, que só vale depois de 5 px. */
  const arrastar = (r: Cartao) => (e: PonteiroEvent<HTMLButtonElement>) => {
    if (e.button !== 0) return;
    const coluna = e.currentTarget.parentElement?.getBoundingClientRect().height ?? 0;
    if (coluna === 0) return;
    suprimeClique.current = false;
    const ponto = { x: e.clientX, y: e.clientY, movido: false };
    /** Dia e horário sob o ponteiro, arredondado ao passo e preso à grade. */
    const alvo = (ev: PointerEvent): { dia: string; inicio: number } => {
      const colunas = Array.from(grade.current?.querySelectorAll<HTMLElement>("[data-dia]:not([data-ritual])") ?? []);
      const sob = colunas.find((c) => {
        const b = c.getBoundingClientRect();
        return ev.clientX >= b.left && ev.clientX < b.right;
      });
      const passo = Math.round((r.inicio + ((ev.clientY - ponto.y) / coluna) * SPAN) / PASSO) * PASSO;
      return { dia: sob?.dataset.dia ?? r.dia, inicio: Math.min(Math.max(passo, HORA_INICIAL), HORA_FINAL - r.duracao) };
    };
    /** Encerra o arraste e tira os ouvintes. */
    const fim = () => {
      window.removeEventListener("pointermove", aoMover);
      window.removeEventListener("pointerup", aoSoltar);
      window.removeEventListener("pointercancel", fim);
      setPrevia(null);
    };
    /** Mostra a prévia do cartão onde o ponteiro está. */
    const aoMover = (ev: PointerEvent) => {
      if (!ponto.movido) {
        if (Math.hypot(ev.clientX - ponto.x, ev.clientY - ponto.y) < ARRASTE_PX) return;
        ponto.movido = true;
      }
      setPrevia({ chave: r.chave, ...alvo(ev) });
    };
    /** Grava o novo lugar; fora de dia útil, não grava nada. */
    const aoSoltar = (ev: PointerEvent) => {
      fim();
      if (!ponto.movido) return;
      suprimeClique.current = true;
      const a = alvo(ev);
      // soltar fora de dia útil não grava nada
      if (!uteisSet.has(a.dia)) return;
      const campos: Campos = {};
      if (a.dia !== r.dia) campos.dia = a.dia;
      if (a.inicio !== r.inicio) campos.inicio = a.inicio;
      if (Object.keys(campos).length > 0) mover(r, campos, false);
    };
    window.addEventListener("pointermove", aoMover);
    window.addEventListener("pointerup", aoSoltar);
    window.addEventListener("pointercancel", fim);
  };

  // a gaveta fechou (Esc, Fechar ou depois de gravar): o foco volta ao cartão que a abriu
  /** Fecha a gaveta e devolve o foco ao cartão que a abriu. */
  const fechou = () => {
    setAberto(null);
    setErroDeCampos(false);
    const el = abriu.current;
    if (el?.isConnected) el.focus();
  };

  /** Desfaz a ação do aviso na factory em que foi feita. */
  const desfazerAviso = (a: Aviso) => void envia({ acao: "desfazer", chave: a.chave }, t("Ritual desfeito"), false, a.factory);

  /** Botão de um ritual, na grade ou na lista. */
  const cartao = (r: Cartao, naGrade: boolean) => {
    const ehSugestao = r.tipo === "Refinamento";
    const nome = r.titulo ?? t(ehSugestao && !aceito ? "Refinamento (sugerido)" : NOME[r.tipo]);
    const linhaUnica = naGrade && r.duracao < CURTO;
    const conteudo = linhaUnica ? (
      <b>
        {horaDoDia(r.inicio)} {nome}
      </b>
    ) : (
      <>
        <b>{nome}</b>
        <small>
          {horaDoDia(r.inicio)}–{horaDoDia(r.inicio + r.duracao)}
        </small>
      </>
    );
    // o cartão de uma linha ancora pelo fim: a caixa de 16 px termina na hora de fim, e não sobe até o início
    const estilo = naGrade
      ? linhaUnica
        ? { top: `max(0px, calc(${pos(r.inicio + r.duracao)} - 16px))`, height: 16, minHeight: 0 }
        : { top: pos(r.inicio), minHeight: `max(20px, ${(r.duracao / SPAN) * 100}%)` }
      : undefined;
    return (
      <button
        key={r.chave}
        type="button"
        className={`ev${ehSugestao ? " ev-sugestao" : ""}${previa?.chave === r.chave ? " arrastando" : ""}${linhaUnica ? " ev-linha" : ""}`}
        data-tipo={r.tipo}
        data-ritual={r.tipo}
        data-chave={r.chave}
        data-dia={r.dia}
        data-inicio={r.inicio}
        data-duracao={r.duracao}
        data-aceito={ehSugestao ? String(aceito) : undefined}
        style={estilo}
        onClick={(ev) => {
          if (suprimeClique.current) {
            suprimeClique.current = false;
            return;
          }
          abriu.current = ev.currentTarget;
          setAberto(r.chave);
        }}
        onKeyDown={teclado(r)}
        onPointerDown={naGrade ? arrastar(r) : undefined}
      >
        {conteudo}
      </button>
    );
  };

  return (
    <section ref={secao} className="agenda" data-testid="agenda" aria-label={t("Calendário da Sprint {n}", { n: numero(sprint.numero) })}>
      <div ref={grade} className="agenda-grade" data-testid="agenda-grade" data-semanas={sprint.semanas}>
        <div className="horas" aria-hidden="true">
          {HORAS.map((h) => (
            <span key={h} style={{ top: pos(h * 60) }}>
              {h}h
            </span>
          ))}
        </div>
        {dias.map((dia, i) => {
          const feriado = !uteisSet.has(dia);
          const coluna = i < 5 ? i + 2 : i + 3;
          const segunda = i % 5 === 0;
          return (
            <Fragment key={dia}>
              <div className={dia === hoje ? "dia-cab hoje" : "dia-cab"} data-cab={dia} style={{ gridColumn: coluna }}>
                <span className="dia-nome">
                  {diaDaSemana(dia)} <b>{numero(Number(dia.slice(8)))}</b>
                </span>
                <span className="dia-data">{feriado ? t("feriado nacional") : segunda ? diaCurto(dia) : null}</span>
              </div>
              <div className="dia-corpo" data-dia={dia} data-feriado={feriado ? "true" : undefined} style={{ gridColumn: coluna }}>
                {doDia(dia).map((r) => cartao(r, true))}
              </div>
            </Fragment>
          );
        })}
        <div className="meio" aria-hidden="true" style={{ gridColumn: 7 }} />
      </div>

      <ol className="agenda-lista" data-testid="agenda-lista">
        {dias.map((dia) => {
          const feriado = !uteisSet.has(dia);
          const itens = doDia(dia);
          return (
            <li key={dia} className="agenda-lista-dia">
              <p className="dia-cab">
                <b>
                  {diaDaSemana(dia)} {diaCurto(dia)}
                </b>
                {feriado && <span>{t("feriado nacional")}</span>}
              </p>
              {itens.length > 0 && <ul>{itens.map((r) => <li key={r.chave}>{cartao(r, false)}</li>)}</ul>}
            </li>
          );
        })}
      </ol>

      <ul className="agenda-legenda">
        {LEGENDA.map((tipo) => (
          <li key={tipo} data-tipo={tipo}>
            <span className="agenda-amostra" aria-hidden="true" />
            {t(tipo === "Refinamento" ? "Refinamento (sugerido)" : NOME[tipo])}
          </li>
        ))}
        <li>
          <span className="agenda-amostra agenda-amostra-feriado" aria-hidden="true" />
          {t("feriado nacional")}
        </li>
      </ul>
      <p className="agenda-nota">{t("Os rituais padrão já estão na agenda. Sugestões entram só com o seu aceite.")}</p>
      <p className="agenda-nota">{t("Teclado: setas movem, Enter abre, Delete cancela.")}</p>
      <p className="agenda-aviso" role="status">
        {aviso && (
          <>
            {aviso.texto}
            {aviso.desfazer && (
              <button type="button" onClick={() => desfazerAviso(aviso)}>
                {t("Desfazer")}
              </button>
            )}
          </>
        )}
      </p>
      {erro && <p role="alert">{t("Não foi possível gravar. A tela foi atualizada.")}</p>}

      <RitualGaveta
        cartao={cartaoAberto}
        sugerido={cartaoAberto?.tipo === "Refinamento" && !aceito}
        razao={cartaoAberto?.tipo === "Refinamento" ? razao : null}
        uteis={uteis}
        factory={estado.factory}
        erroDeCampos={erroDeCampos}
        aoSalvar={salvar}
        aoAgir={agir}
        aoFechar={fechou}
      />
    </section>
  );
}
