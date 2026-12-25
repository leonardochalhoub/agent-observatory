"use client";
// A agenda da sprint (tarefa 303): o calendário de duas semanas com os rituais, a sugestão de Refinamento e a gaveta do aceite.
// Lê `/api/agile/rituais`. A grade (acima de 900 px) e a lista (até 900 px) têm as mesmas peças; a escolha é do CSS (agenda.css).
import "./agenda.css";
import { Fragment, useEffect, useRef, useState } from "react";
import { contagem, diaCurto, diaDaSemana, horaDoDia, numero } from "./format";
import { useIdioma } from "./Idioma";
import { t, type Chave } from "@/lib/idioma";
import { diasDaSprint, diasUteis, type Ritual, type Tipo } from "@/lib/rituais";
import { proximaSprint } from "@/lib/sprint";
import type { Acao, EstadoDosRituais } from "@/server/agile/rituais";

/** A grade vai das 9h às 18h: 540 minutos. O cartão é posicionado pela hora dentro dela. */
const INICIO = 540;
const SPAN = 540;
const HORAS = [9, 10, 11, 12, 13, 14, 15, 16, 17, 18];
const pos = (min: number): string => `${((min - INICIO) / SPAN) * 100}%`;
const LEGENDA: Tipo[] = ["Planning", "Daily", "Review", "Retrospectiva", "Refinamento"];
const NOME: Record<Tipo, Chave> = { Planning: "Planning", Daily: "Daily", Review: "Review", Retrospectiva: "Retrospectiva", Refinamento: "Refinamento" };
/** Abaixo de 45 min, o cartão da grade mostra uma linha só: "09:30 Daily". O horário fica na posição. */
const CURTO = 45;
const DESFAZER_MS = 6000;

interface Aviso {
  texto: string;
  desfazer: boolean;
}

export function AgendaDaSprint({ factory }: { factory: string | null }) {
  useIdioma();
  const url = `/api/agile/rituais${factory ? `?factory=${encodeURIComponent(factory)}` : ""}`;
  const [carga, setCarga] = useState<{ url: string; estado: EstadoDosRituais } | null>(null);
  const [falha, setFalha] = useState<{ url: string; sumiu: boolean } | null>(null);
  const [tentativa, setTentativa] = useState(0);
  const [gaveta, setGaveta] = useState(false);
  const [aviso, setAviso] = useState<Aviso | null>(null);
  const [erro, setErro] = useState(false);
  const dialogo = useRef<HTMLDialogElement>(null);
  const primeiro = useRef<HTMLButtonElement>(null);
  const abriu = useRef<HTMLButtonElement | null>(null);
  const ocupado = useRef(false);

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

  // a gaveta é `<dialog>` nativo: abre como modal e o foco vai ao botão principal
  useEffect(() => {
    const d = dialogo.current;
    if (!d) return;
    if (gaveta && !d.open) {
      d.showModal();
      primeiro.current?.focus();
    } else if (!gaveta && d.open) d.close();
  }, [gaveta]);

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
  const uteis = new Set(diasUteis(sprint));
  const aceito = rituais.some((r) => r.tipo === "Refinamento");
  // a sugestão é um cartão só: aceita, ele vem em `rituais`; sem aceite, vem em `sugestao`
  const refinamento: Ritual | null = rituais.find((r) => r.tipo === "Refinamento") ?? (sugestao ? { tipo: "Refinamento", dia: sugestao.dia, inicio: sugestao.inicio, duracao: sugestao.duracao } : null);
  const cartoes = [...rituais.filter((r) => r.tipo !== "Refinamento"), ...(refinamento ? [refinamento] : [])];
  const doDia = (dia: string) => cartoes.filter((r) => r.dia === dia);
  const razao = sugestao ? t("{razao} seguem para a Sprint {k}", { razao: contagem(sugestao.n, "1 história aberta sem pontos", "{n} histórias abertas sem pontos"), k: numero(proximaSprint(sprint).numero) }) : null;

  const envia = async (acao: Acao, texto: string) => {
    if (ocupado.current) return;
    ocupado.current = true;
    setErro(false);
    let certo = false;
    try {
      const r = await fetch("/api/agile/rituais", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ acao, factory: estado.factory, chave: "Refinamento" }),
      });
      certo = r.ok;
    } catch {
      certo = false;
    }
    ocupado.current = false;
    setGaveta(false);
    setTentativa((n) => n + 1);
    if (certo) setAviso({ texto, desfazer: acao !== "desfazer" });
    else setErro(true);
  };

  const fechou = () => {
    setGaveta(false);
    abriu.current?.focus();
  };

  const cartao = (r: Ritual, grade: boolean) => {
    const sugerido = r.tipo === "Refinamento";
    const nome = t(sugerido && !aceito ? "Refinamento (sugerido)" : NOME[r.tipo]);
    const linhaUnica = grade && r.duracao < CURTO;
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
    const estilo = grade ? { top: pos(r.inicio), minHeight: `max(20px, ${(r.duracao / SPAN) * 100}%)` } : undefined;
    if (!sugerido)
      return (
        <div key={`${r.dia}-${r.tipo}`} className="ev" data-tipo={r.tipo} data-ritual={r.tipo} data-dia={r.dia} data-inicio={r.inicio} data-duracao={r.duracao} style={estilo}>
          {conteudo}
        </div>
      );
    return (
      <button
        key={`${r.dia}-${r.tipo}`}
        type="button"
        className="ev ev-sugestao"
        data-tipo={r.tipo}
        data-ritual={r.tipo}
        data-dia={r.dia}
        data-inicio={r.inicio}
        data-duracao={r.duracao}
        data-aceito={String(aceito)}
        style={estilo}
        onClick={(ev) => {
          abriu.current = ev.currentTarget;
          setGaveta(true);
        }}
      >
        {conteudo}
      </button>
    );
  };

  return (
    <section className="agenda" data-testid="agenda" aria-label={t("Calendário da Sprint {n}", { n: numero(sprint.numero) })}>
      <div className="agenda-grade" data-testid="agenda-grade" data-semanas={sprint.semanas}>
        <div className="horas" aria-hidden="true">
          {HORAS.map((h) => (
            <span key={h} style={{ top: pos(h * 60) }}>
              {h}h
            </span>
          ))}
        </div>
        {dias.map((dia, i) => {
          const feriado = !uteis.has(dia);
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
          const feriado = !uteis.has(dia);
          const itens = doDia(dia);
          return (
            <li key={dia} className="agenda-lista-dia">
              <p className="dia-cab">
                <b>{diaDaSemana(dia)} {diaCurto(dia)}</b>
                {feriado && <span>{t("feriado nacional")}</span>}
              </p>
              {itens.length > 0 && <ul>{itens.map((r) => <li key={`${r.dia}-${r.tipo}`}>{cartao(r, false)}</li>)}</ul>}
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
      <p className="agenda-nota">{t("Teclado: Enter abre, Esc fecha.")}</p>
      <p className="agenda-aviso" role="status">
        {aviso && (
          <>
            {aviso.texto}
            {aviso.desfazer && (
              <button type="button" onClick={() => envia("desfazer", t("Ritual desfeito"))}>
                {t("Desfazer")}
              </button>
            )}
          </>
        )}
      </p>
      {erro && <p role="alert">{t("Não foi possível gravar. A tela foi atualizada.")}</p>}

      <dialog ref={dialogo} className="agenda-gaveta" aria-labelledby="agenda-gaveta-t" onClose={fechou}>
        {gaveta && refinamento && (
          <>
            <h2 id="agenda-gaveta-t">{t(aceito ? "Refinamento" : "Refinamento (sugerido)")}</h2>
            {razao && <p className="agenda-razao">{razao}</p>}
            <p>
              {diaCurto(refinamento.dia)} · {horaDoDia(refinamento.inicio)}–{horaDoDia(refinamento.inicio + refinamento.duracao)}
            </p>
            <div className="agenda-acoes">
              {aceito ? (
                <button ref={primeiro} type="button" onClick={() => envia("cancelar", t("Ritual cancelado"))}>
                  {t("Cancelar o ritual")}
                </button>
              ) : (
                <button ref={primeiro} type="button" className="agenda-principal" onClick={() => envia("aceitar", t("Ritual aceito"))}>
                  {t("Aceitar sugestão")}
                </button>
              )}
              <button type="button" onClick={() => dialogo.current?.close()}>
                {t("Fechar")}
              </button>
            </div>
          </>
        )}
      </dialog>
    </section>
  );
}
