"use client";
// F297 vigia-olho: o olho do Vigia na linha do título do quadro, o custo, o modelo e o cartão. Lê e grava só por /api/vigia.
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import type { Leitura } from "@/server/vigia";
import { datas, t, type Chave } from "@/lib/idioma";
import { formatDateTime } from "@/lib/period";
import { custoDoVigia, estadoDoOlho, type Estado } from "@/lib/vigia";
import { dolar, int, modeloCurto, NO_DATA } from "./format";
import { useIdioma } from "./Idioma";
import "./vigia.css";

const INTERVALO = 15_000;
const PALAVRA: Record<Estado, Chave> = { olhando: "olhando", agindo: "agindo", desligado: "desligado", "sem-sinal": "sem sinal", ligando: "ligando" };

/** `claude-haiku-5-5` vira "Claude Haiku 5.5"; nome que `modeloCurto` não encurta segue como veio. */
const nomeCompleto = (modelo: string) => {
  const curto = modeloCurto(modelo);
  // nome de produto, não se traduz
  return curto === modelo ? modelo : ["Claude", curto].join(" ");
};

/** O olho egípcio: aberto é ligado, fechado (sem íris) é desligado. */
function Olho({ estado }: { estado: Estado | null }) {
  const ponto = estado === "sem-sinal" ? "pont" : undefined;
  return (
    <svg width="36" height="28" viewBox="0 0 36 28" aria-hidden="true" focusable="false">
      <path className={ponto} d="M3 7Q17 0 33 7" />
      {estado === "desligado" ? (
        <>
          <path d="M3 13Q16 19 29 13H34M7 15.1 5.5 18M22 15.6 23.5 18.6M26 14.4 28.2 16.8" />
          <path d="M12 18V25M17 18Q20 26 27 25Q32 24 30 21" />
        </>
      ) : (
        <>
          <path className={ponto} d="M3 13Q16 4 29 13Q16 22 3 13ZM29 13H34" />
          <path className={ponto} d="M12 18V25M17 18Q20 26 27 25Q32 24 30 21" />
          {estado && <circle className={estado === "olhando" || estado === "agindo" ? "iris cheia" : estado === "ligando" ? "iris pulsa" : "iris"} cx="16" cy="13" r="3.6" />}
          {estado === "sem-sinal" && <path className="meia" d="M3 13Q16 4 29 13Q16 10 3 13Z" />}
          {/* ligando: a pálpebra de cima caída até a metade */}
          {estado === "ligando" && <path className="meia" d="M3 13Q16 4 29 13Z" />}
        </>
      )}
    </svg>
  );
}

/** Valor em dólar aproximado, ou "sem dado". */
const dinheiro = (v: number | null) => (v === null ? t(NO_DATA) : `≈ ${dolar(v)}`);
/** "dd/mm/aaaa hh:mm" em São Paulo. */
const quando = (iso: string | null) => (iso && !Number.isNaN(Date.parse(iso)) ? datas(formatDateTime(new Date(iso)).slice(0, 16)) : t(NO_DATA));
/** Segundos passados desde o instante, nunca negativo. */
const segundos = (iso: string) => Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 1000));

/** Linhas do cartão do Vigia: estado, modelo, custos e contagens; o que falta aparece como "sem dado". */
function linhasDoCartao(l: Leitura, estado: Estado): [Chave, ReactNode][] {
  const custo = custoDoVigia(l);
  const sinal =
    estado === "desligado" ? null
    : estado === "ligando" && l.desde ? t("ligando há {n} s", { n: segundos(l.desde) })
    : l.batida ? t("sinal há {n} s", { n: segundos(l.batida) })
    : null;
  const modelo = l.modelo ? nomeCompleto(l.modelo) : t(NO_DATA);
  // o effort entra como o identificador registrado (high, xhigh, max…); ausente, não aparece
  const esforco = l.esforco ? ` · ${l.esforco}` : "";
  /** Contagem total e a parte dela numa frase; faltando uma, "sem dado". */
  const conta = (total: number | null, parte: number | null, frase: Chave) =>
    total === null || parte === null ? t(NO_DATA) : `${int(total)} · ${t(frase, { n: int(parte) })}`;
  return [
    ["Estado", sinal ? `${t(PALAVRA[estado])} · ${sinal}` : t(PALAVRA[estado])],
    [l.ligado ? "Ligado desde" : "Desligado desde", quando(l.desde)],
    ["Modelo", `${modelo}${esforco}`],
    ["Hoje", dinheiro(custo.hoje)],
    ["Custo na última hora", dinheiro(custo.hora)],
    ["Total", dinheiro(l.custoTotal)],
    ["Análises hoje", conta(l.analisesHoje, l.pediramOrdem, "{n} pediram ordem")],
    ["Ordens hoje", conta(l.ordensHoje, l.respondidas, "{n} respondidas")],
    ["Propostas de lição", int(l.propostas)],
  ];
}

/** Olho do Vigia: mostra o estado, liga e desliga, e abre o cartão com os dados; sem leitura, aparece sem dado. */
export function Vigia({ quadroFalhou = false }: { quadroFalhou?: boolean }) {
  useIdioma();
  const id = useId();
  // undefined: ainda carregando; null: a leitura falhou
  const [leitura, setLeitura] = useState<Leitura | null | undefined>(undefined);
  const [falhou, setFalhou] = useState(false);
  const [sobre, setSobre] = useState(false);
  const [foco, setFoco] = useState(false);
  // aberto pelo botão dos custos: fica até Esc, novo clique ou o foco sair
  const [fixado, setFixado] = useState(false);
  const [dispensada, setDispensada] = useState(false);
  // o mesmo que `leitura`, já no instante do clique: dois cliques seguidos não podem partir do estado velho
  const naTela = useRef<Leitura | null | undefined>(undefined);
  const confirmada = useRef<Leitura | null | undefined>(undefined);
  const cliques = useRef(0);
  const gravando = useRef(0);
  const fila = useRef(Promise.resolve());
  const pedido = useRef<AbortController | null>(null);
  const flutua = useRef<HTMLSpanElement>(null);
  const olho = useRef<HTMLButtonElement>(null);
  const dados = useRef<HTMLButtonElement>(null);
  const cartaoEl = useRef<HTMLDivElement>(null);
  const abriuPeloBotao = useRef(false);
  const devolvendo = useRef(false);

  /** Guarda a leitura na tela e na referência, para dois cliques seguidos não partirem do estado velho. */
  const mostra = useCallback((l: Leitura | null | undefined) => {
    naTela.current = l;
    setLeitura(l);
  }, []);

  /** Pede o estado do Vigia; descarta resposta anterior a um clique. */
  const le = useCallback(async () => {
    pedido.current?.abort();
    const controle = new AbortController();
    pedido.current = controle;
    const antes = cliques.current;
    let nova: Leitura | null = null;
    try {
      const r = await fetch("/api/vigia", { cache: "no-store", signal: AbortSignal.any([controle.signal, AbortSignal.timeout(10_000)]) });
      if (r.ok) nova = (await r.json()) as Leitura;
    } catch {
      /* fica null: sem dado */
    }
    // resposta de antes de um clique não desfaz o que a pessoa acabou de pedir
    if (controle.signal.aborted || antes !== cliques.current || gravando.current > 0) return;
    confirmada.current = nova;
    mostra(nova);
  }, [mostra]);

  useEffect(() => {
    void le();
    const relogio = setInterval(() => void le(), INTERVALO);
    return () => {
      clearInterval(relogio);
      pedido.current?.abort();
    };
  }, [le]);

  /** Liga ou desliga na hora e grava em fila; falhando, volta ao confirmado. */
  const clica = () => {
    const antes = naTela.current;
    if (!antes) return;
    const ligado = !antes.ligado;
    const nova: Leitura = { ...antes, ligado, situacao: ligado ? "sem sinal" : "desligado", ligando: ligado, desde: new Date().toISOString(), batida: null, custoHora: null };
    cliques.current += 1;
    gravando.current += 1;
    setFalhou(false);
    mostra(nova);
    // em fila: o servidor recebe os cliques na ordem em que foram dados
    fila.current = fila.current.then(async () => {
      let ok = false;
      try {
        const r = await fetch("/api/vigia", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ligado }), signal: AbortSignal.timeout(30_000) });
        ok = r.ok;
      } catch {
        /* ok continua false */
      }
      if (ok) confirmada.current = nova;
      gravando.current -= 1;
      if (gravando.current > 0) return;
      if (!ok) {
        mostra(confirmada.current);
        setFalhou(true);
      }
      void le();
    });
  };

  const aberto = !!leitura && (fixado || ((sobre || foco) && !dispensada));
  useEffect(() => {
    if (!aberto && !falhou) return;
    /** Esc fecha o cartão e devolve o foco. */
    const esc = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      // o foco que estava no cartão volta a quem abriu, sem reabrir
      if (cartaoEl.current?.contains(document.activeElement)) {
        devolvendo.current = true;
        (abriuPeloBotao.current ? dados : olho).current?.focus();
        devolvendo.current = false;
      }
      setDispensada(true);
      setFixado(false);
      setFalhou(false);
    };
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [aberto, falhou]);

  // o cartão cabe na janela: encosta na borda direita se passar dela e rola por dentro se for mais alto que o espaço
  useLayoutEffect(() => {
    const caixa = flutua.current;
    const cartao = cartaoEl.current;
    if (!aberto || !caixa || !cartao) return;
    caixa.style.left = "0px";
    const r = caixa.getBoundingClientRect();
    caixa.style.left = `${Math.max(8 - r.left, Math.min(0, document.documentElement.clientWidth - 8 - r.right))}px`;
    cartao.style.maxHeight = `${Math.max(160, window.innerHeight - cartao.getBoundingClientRect().top - 8)}px`;
  });

  useEffect(() => {
    if (fixado) cartaoEl.current?.querySelector("a")?.focus();
  }, [fixado]);

  const estado = leitura ? estadoDoOlho(leitura) : null;
  const custo = leitura ? custoDoVigia(leitura) : null;
  const modelo = leitura?.modelo ? nomeCompleto(leitura.modelo) : null;

  return (
    <span
      className="vigia"
      data-testid="vigia"
      data-estado={estado ?? undefined}
      onBlur={(e) => {
        if (e.currentTarget.contains(e.relatedTarget)) return;
        setFoco(false);
        setFixado(false);
      }}
    >
      <span
        className="vigia-alvo"
        onPointerEnter={(e) => {
          if (e.pointerType !== "mouse") return;
          setSobre(true);
          setDispensada(false);
        }}
        onPointerLeave={() => setSobre(false)}
      >
        <button
          ref={olho}
          type="button"
          role="switch"
          className="vigia-olho"
          aria-label={estado ? t("Vigia {estado}", { estado: t(PALAVRA[estado]) }) : t("Vigia")}
          aria-checked={leitura?.ligado ?? false}
          aria-describedby={`${id}-custo`}
          aria-disabled={leitura ? undefined : true}
          onClick={clica}
          onFocus={(e) => {
            if (devolvendo.current || !e.currentTarget.matches(":focus-visible")) return;
            abriuPeloBotao.current = false;
            setFoco(true);
            setDispensada(false);
          }}
        >
          <Olho estado={estado} />
        </button>
        {(aberto || falhou) && (
          <span ref={flutua} className="vigia-flutua">
            {falhou && (
              <span role="alert" className="vigia-erro">
                {t("Não foi possível ligar ou desligar o Vigia. Tente de novo.")}
              </span>
            )}
            {aberto && leitura && estado && (
              <div ref={cartaoEl} id={`${id}-cartao`} role="dialog" aria-label={t("Vigia")} tabIndex={-1} className="vg-card" data-testid="vigia-cartao">
                <h3>{t("Vigia")}</h3>
                <dl>
                  {linhasDoCartao(leitura, estado).map(([nome, valor]) => (
                    <div key={nome}>
                      <dt>{t(nome)}</dt>
                      <dd>{valor}</dd>
                    </div>
                  ))}
                </dl>
                <p className="vg-ult">
                  <span>{t("Última ação")}</span>
                  {leitura.ultimaAcao ?? t(NO_DATA)}
                </p>
                <Link href="/vigia">{t("Ver ações, análises e lições →")}</Link>
                <p className="vg-dica">{t(leitura.ligado ? "Clique no olho para desligar: o agente e a cobrança param na hora." : "Clique no olho para ligar.")}</p>
              </div>
            )}
          </span>
        )}
      </span>
      {/* a leitura do quadro falhou: a tentativa automática segue; o aviso fica na linha do olho e some quando a resposta volta */}
      {quadroFalhou && (
        <span role="status" className="vigia-quadro">
          <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true" focusable="false">
            <path d="M2 6a4 4 0 0 1 7.1-2.5M9.4 1v2.6H6.8" />
          </svg>
          <span className="vigia-quadro-texto">{t("Atualização do quadro: tentando de novo")}</span>
        </span>
      )}
      <span className="vigia-nome">{t("Vigia")}</span>
      {/* o nome do botão é o texto visível; a ação de abrir os detalhes fica na descrição */}
      <span id={`${id}-detalhes`} className="sr-only">
        {t("Ver detalhes")}
      </span>
      <button
        ref={dados}
        type="button"
        className="vg-dados"
        aria-expanded={aberto}
        aria-controls={aberto ? `${id}-cartao` : undefined}
        aria-describedby={`${id}-detalhes`}
        onClick={() => {
          if (!leitura) return;
          abriuPeloBotao.current = true;
          setFixado(!aberto);
          setDispensada(aberto);
        }}
      >
        <span id={`${id}-custo`} className="vg-custo" data-testid="vigia-custo">
          {/* carregando: o texto já ocupa o lugar dele */}
          {leitura === undefined && "…"}
          {leitura === null && t(NO_DATA)}
          {custo && (
            <>
              {dinheiro(custo.hoje)}
              <span className="vg-hora">{` ${t("hoje")}`}</span>
              {estado === "ligando" && leitura?.desde ? (
                <span className="vg-hora">{` · ${t("ligando há {n} s", { n: segundos(leitura.desde) })}`}</span>
              ) : (
                // sem gasto na última hora, o olho mostra só o de hoje: o zero da hora não entra
                custo.hora !== null && custo.hora > 0 && <span className="vg-hora">{` · ≈ ${dolar(custo.hora)}/h`}</span>
              )}
            </>
          )}
        </span>
        {leitura && (
          <span className="vg-modelo" data-testid="vigia-modelo">
            {modelo ? <span>{modelo}</span> : t("modelo sem dado")}
            {modelo && leitura.esforco && (
              <>
                <span className="vg-ponto">{" · "}</span>
                <span>{leitura.esforco}</span>
              </>
            )}
          </span>
        )}
      </button>
    </span>
  );
}
