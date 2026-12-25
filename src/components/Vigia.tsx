"use client";
// F297 vigia-olho: o olho do Vigia na linha do título do quadro, com o custo ao lado e a dica. Lê e grava só por /api/vigia.
import { useCallback, useEffect, useId, useRef, useState } from "react";
import type { Leitura } from "@/server/vigia";
import { t, type Chave } from "@/lib/idioma";
import { custoDoVigia, estadoDoOlho, type Estado } from "@/lib/vigia";
import { dolar, NO_DATA } from "./format";
import { useIdioma } from "./Idioma";
import "./vigia.css";

const INTERVALO = 15_000;
const PALAVRA: Record<Estado, Chave> = { olhando: "olhando", agindo: "agindo", desligado: "desligado", "sem-sinal": "sem sinal" };

/** O olho egípcio. A barra do desligado tem por baixo um traço na cor do fundo, que abre o corte no desenho. */
function Olho({ estado }: { estado: Estado | null }) {
  return (
    <svg width="36" height="28" viewBox="0 0 36 28" aria-hidden="true" focusable="false">
      <path d="M3 7Q17 0 33 7" />
      <path d="M3 13Q16 4 29 13Q16 22 3 13ZM29 13H34" />
      <path d="M12 18V25M17 18Q20 26 27 25Q32 24 30 21" />
      {estado && <circle className="iris" cx="16" cy="13" r="3.6" />}
      {estado === "desligado" && (
        <>
          <path className="vigia-corte" d="M6 26 30 2" />
          <path d="M6 26 30 2" />
        </>
      )}
    </svg>
  );
}

export function Vigia() {
  useIdioma();
  const id = useId();
  // undefined: ainda carregando; null: a leitura falhou
  const [leitura, setLeitura] = useState<Leitura | null | undefined>(undefined);
  const [falhou, setFalhou] = useState(false);
  const [sobre, setSobre] = useState(false);
  const [foco, setFoco] = useState(false);
  const [dispensada, setDispensada] = useState(false);
  // o mesmo que `leitura`, já no instante do clique: dois cliques seguidos não podem partir do estado velho
  const naTela = useRef<Leitura | null | undefined>(undefined);
  const confirmada = useRef<Leitura | null | undefined>(undefined);
  const cliques = useRef(0);
  const gravando = useRef(0);
  const fila = useRef(Promise.resolve());
  const pedido = useRef<AbortController | null>(null);

  const mostra = useCallback((l: Leitura | null | undefined) => {
    naTela.current = l;
    setLeitura(l);
  }, []);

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

  const clica = () => {
    const antes = naTela.current;
    if (!antes) return;
    const ligado = !antes.ligado;
    const nova: Leitura = { ...antes, ligado, situacao: ligado ? "sem sinal" : "desligado", custoHora: null };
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

  const dica = !!leitura && (sobre || foco) && !dispensada;
  useEffect(() => {
    if (!dica && !falhou) return;
    const esc = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setDispensada(true);
      setFalhou(false);
    };
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [dica, falhou]);

  const estado = leitura ? estadoDoOlho(leitura) : null;
  const custo = leitura ? custoDoVigia(leitura) : null;

  return (
    <span className="vigia" data-testid="vigia" data-estado={estado ?? undefined}>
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
          type="button"
          role="switch"
          className="vigia-olho"
          aria-label={t("Vigia")}
          aria-checked={leitura?.ligado ?? false}
          aria-describedby={id}
          aria-disabled={leitura ? undefined : true}
          onClick={clica}
          onFocus={(e) => {
            if (!e.currentTarget.matches(":focus-visible")) return;
            setFoco(true);
            setDispensada(false);
          }}
          onBlur={() => setFoco(false)}
        >
          <Olho estado={estado} />
        </button>
        {(dica || falhou) && (
          <span className="vigia-flutua">
            {falhou && (
              <span role="alert" className="vigia-erro">
                {t("Não foi possível ligar ou desligar o Vigia. Tente de novo.")}
              </span>
            )}
            {dica && (
              <span role="tooltip" className="vigia-dica" data-testid="vigia-dica">
                <span>{t(leitura.ligado ? "Clique para desligar: o agente e a cobrança param na hora." : "Clique para ligar.")}</span>
                {leitura.ultimaAcao && <span className="vigia-acao">{t("Última ação: {acao}", { acao: leitura.ultimaAcao })}</span>}
              </span>
            )}
          </span>
        )}
      </span>
      <span id={id} className="vigia-texto" data-testid="vigia-custo">
        {/* carregando: o texto já ocupa o lugar dele */}
        {leitura === undefined && "…"}
        {leitura !== undefined && <span className="vigia-nome">{`${t("Vigia")} `}</span>}
        {leitura === null && t(NO_DATA)}
        {estado && custo && (
          <>
            {t(PALAVRA[estado])}
            {` · ${custo.hoje === null ? t(NO_DATA) : `≈ ${dolar(custo.hoje)}`} ${t("hoje")}`}
            {custo.hora !== null && <span className="vigia-hora">{` · ≈ ${dolar(custo.hora)} ${t("por hora")}`}</span>}
          </>
        )}
      </span>
    </span>
  );
}
