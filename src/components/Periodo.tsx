"use client";
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import { useNaFaixa } from "./AoVivo";
import { useSearchParams } from "next/navigation";
import type { Periodo as PeriodoCalendario } from "@/server/dashboard";
import { PERIODOS } from "@/lib/indicadores";
import { periodRange } from "@/lib/period";
import { datas, t, type Idioma } from "@/lib/idioma";
import { useIdioma } from "./Idioma";
import { doEndereco } from "./tokenomics/filtro";
import "./dashboard.css";
import "./periodo.css";

/** O que está escolhido: um período de calendário, ou o intervalo que a pessoa pôs em De e Até. */
export type Escolhido = PeriodoCalendario | "intervalo";
/** Dias civis de São Paulo em aaaa-mm-dd, os dois incluídos. */
export type Intervalo = { de: string; ate: string };

const DIA = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" });
/** Dia civil de São Paulo ("aaaa-mm-dd") de um instante: o mesmo calendário das contas. */
export const diaSP = (at: Date): string => DIA.format(at);

/** O texto de um intervalo, na ordem do idioma ("01/12/2026 a 10/12/2026"; em inglês, "12/01/2026 to 12/10/2026"). */
export function textoDoIntervalo({ de, ate }: Intervalo): string {
  const br = (iso: string) => iso.split("-").reverse().join("/");
  return datas(`${br(de)} a ${br(ate)}`);
}

/** Como o campo mostra uma data: dd/mm/aaaa, ou mm/dd/aaaa em inglês. */
function campo(iso: string, idioma: Idioma): string {
  const [ano, mes, dia] = iso.split("-");
  return idioma === "en" ? `${mes}/${dia}/${ano}` : `${dia}/${mes}/${ano}`;
}

/** Do que a pessoa digitou para aaaa-mm-dd, se a data existe no calendário; `null` se não. */
function leCampo(texto: string, idioma: Idioma): string | null {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(texto.trim());
  if (m === null) return null;
  const [dia, mes] = idioma === "en" ? [m[2], m[1]] : [m[1], m[2]];
  const iso = `${m[3]}-${mes}-${dia}`;
  const ms = Date.parse(`${iso}T00:00:00Z`);
  return !Number.isNaN(ms) && new Date(ms).toISOString().slice(0, 10) === iso ? iso : null;
}

type Campo = "de" | "ate";
type Checagem = { ok: true; de: string; ate: string } | { ok: false; mensagem: string; campos: Campo[] };

/** As regras do painel, na ordem: vazio, data que não existe, De depois de Até, Até depois de hoje. `hoje` é o dia civil de São Paulo. */
function checa(valores: Record<Campo, string>, idioma: Idioma, hoje: string): Checagem {
  const vazios = (["de", "ate"] as const).filter((c) => valores[c].trim() === "");
  if (vazios.length > 0) return { ok: false, mensagem: t("Preencha De e Até."), campos: vazios };
  const de = leCampo(valores.de, idioma);
  const ate = leCampo(valores.ate, idioma);
  if (de === null || ate === null)
    return { ok: false, mensagem: t("Data inválida. Use dd/mm/aaaa."), campos: (["de", "ate"] as const).filter((c) => (c === "de" ? de : ate) === null) };
  if (de > ate) return { ok: false, mensagem: t("De não pode ser depois de Até."), campos: ["de"] };
  if (ate > hoje) return { ok: false, mensagem: t("Até não pode ser depois de hoje."), campos: ["ate"] };
  return { ok: true, de, ate };
}

/** Os dias de um período de calendário, de agora: do primeiro dia até hoje (nunca depois de hoje). */
function diasDe(chave: PeriodoCalendario, agora: Date): Intervalo {
  const r = periodRange(chave, agora);
  const hoje = diaSP(agora);
  const ate = diaSP(new Date(r.to.getTime() - 1)); // `to` é exclusivo
  return { de: diaSP(r.from), ate: ate > hoje ? hoje : ate };
}

const CAMPOS: [Campo, "De" | "Até"][] = [
  ["de", "De"],
  ["ate", "Até"],
];

/**
 * O grupo Período da página: os quatro períodos e Personalizado, que abre o painel De e Até. O painel fecha com Esc (e devolve o foco
 * ao botão) ou com um clique fora (sem mudar nada). O `title` do grupo diz o que vale para as abas; as setas andam entre os botões.
 */
export function Periodo({
  escolhido,
  intervalo,
  linkInvalido,
  onEscolhe,
  onAplica,
  naFaixa = true,
}: {
  escolhido: Escolhido;
  intervalo: Intervalo | null;
  /** o endereço trazia um período que não existe: a tela mostra Semana e avisa */
  linkInvalido: boolean;
  onEscolhe: (chave: PeriodoCalendario) => void;
  onAplica: (intervalo: Intervalo) => void;
  naFaixa?: boolean;
}) {
  const { idioma } = useIdioma();
  const ids = useId();
  const erroId = `${ids}-erro`;
  const aplicado = escolhido === "intervalo" ? intervalo : null;
  const [aberto, setAberto] = useState(false);
  const [valores, setValores] = useState<Record<Campo, string>>({ de: "", ate: "" });
  const botao = useRef<HTMLButtonElement>(null);
  const painel = useRef<HTMLDivElement>(null);
  const primeiro = useRef<HTMLInputElement>(null);
  const lugar = useNaFaixa("periodo");

  const abre = () => {
    // sem intervalo aplicado, os campos mostram o período atual (Até nunca depois de hoje)
    const dias = aplicado ?? diasDe(escolhido === "intervalo" ? "semana" : escolhido, new Date());
    setValores({ de: campo(dias.de, idioma), ate: campo(dias.ate, idioma) });
    setAberto(true);
  };
  const fecha = () => {
    setAberto(false);
    botao.current?.focus();
  };

  useEffect(() => {
    if (aberto) primeiro.current?.focus();
  }, [aberto]);

  // clique fora fecha sem mudar o período; o botão que abre o painel não conta como "fora"
  useEffect(() => {
    if (!aberto) return;
    const fora = (e: PointerEvent) => {
      const alvo = e.target as Node;
      if (!painel.current?.contains(alvo) && !botao.current?.contains(alvo)) setAberto(false);
    };
    document.addEventListener("pointerdown", fora);
    return () => document.removeEventListener("pointerdown", fora);
  }, [aberto]);

  const checagem = aberto ? checa(valores, idioma, diaSP(new Date())) : null;
  const erro = checagem !== null && !checagem.ok ? checagem : null;
  const aplica = () => {
    if (checagem === null || !checagem.ok) return;
    onAplica({ de: checagem.de, ate: checagem.ate });
    fecha();
  };
  // "24 h" é só o texto do botão; por extenso é "Últimas 24 horas"
  const rotuloDoEscopo = aplicado ? textoDoIntervalo(aplicado) : escolhido === "24h" ? t("Últimas 24 horas") : t(PERIODOS.find(([chave]) => chave === escolhido)?.[1] ?? "Semana");

  const setas = (e: KeyboardEvent<HTMLDivElement>) => {
    const passo = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!passo) return;
    const botoes = Array.from(e.currentTarget.querySelectorAll("button"));
    const i = botoes.indexOf(e.target as HTMLButtonElement);
    if (i === -1) return;
    e.preventDefault();
    botoes[(i + passo + botoes.length) % botoes.length]!.focus();
  };

  const peca = (
    <div className="periodo">
      <div role="group" aria-label={t("Período")} title={t("{p}, vale para as abas", { p: rotuloDoEscopo })} className="dashboard-periodos" onKeyDown={setas}>
        {PERIODOS.map(([chave, rotulo]) => (
          <button key={chave} type="button" data-testid={`periodo-${chave}`} title={chave === "24h" ? t("Últimas 24 horas") : undefined} aria-pressed={escolhido === chave} onClick={() => onEscolhe(chave)}>
            {t(rotulo)}
          </button>
        ))}
        <button
          ref={botao}
          type="button"
          data-testid="periodo-intervalo"
          aria-haspopup="dialog"
          aria-expanded={aberto}
          aria-pressed={aplicado !== null}
          onClick={() => (aberto ? fecha() : abre())}
        >
          {t("Personalizado")}
          {aplicado && `: ${textoDoIntervalo(aplicado)}`}
        </button>
      </div>
      {checagem !== null && (
        <div
          ref={painel}
          role="dialog"
          aria-label={t("Personalizado")}
          className="periodo-painel"
          onKeyDown={(e) => {
            if (e.key === "Escape") fecha();
          }}
        >
          <div className="periodo-campos">
            {CAMPOS.map(([c, rotulo]) => (
              <label key={c} className="periodo-campo">
                {t(rotulo)}
                <input
                  ref={c === "de" ? primeiro : undefined}
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  placeholder={idioma === "en" ? "mm/dd/yyyy" : "dd/mm/aaaa"}
                  value={valores[c]}
                  aria-invalid={erro !== null && erro.campos.includes(c) ? true : undefined}
                  aria-describedby={erro !== null ? erroId : undefined}
                  onChange={(e) => setValores((v) => ({ ...v, [c]: e.target.value }))}
                />
              </label>
            ))}
          </div>
          {erro !== null && (
            <p id={erroId} className="periodo-erro" role="status">
              {erro.mensagem}
            </p>
          )}
          <button type="button" className="periodo-aplicar" disabled={checagem === null || !checagem.ok} onClick={aplica}>
            {t("Aplicar")}
          </button>
        </div>
      )}
      {linkInvalido && (
        <p className="periodo-aviso" role="status">
          {t("Período do link inválido; mostrando {p}.", { p: t("Semana") })}
        </p>
      )}
    </div>
  );
  return naFaixa && lugar ? createPortal(peca, lugar) : peca;
}

/** O que o endereço pede: Semana sem `periodo`; intervalo só com De e Até que existem. `invalido`: o endereço trazia um período que não vale (a tela mostra Semana e avisa). */
export function periodoDoEndereco(busca: string): { escolhido: Escolhido; intervalo: Intervalo | null; invalido: boolean } {
  const e = doEndereco(busca, []);
  const pedido = new URLSearchParams(busca).get("periodo");
  return {
    escolhido: e.p,
    intervalo: e.p === "intervalo" && e.de && e.ate ? { de: e.de, ate: e.ate } : null,
    invalido: pedido !== null && pedido !== "" && pedido !== "semana" && e.p === "semana",
  };
}

/** Os parâmetros de período de uma chamada à API: `periodo=` (Semana quando não há escolha) e, no intervalo, `from` e `to`. */
export function paramsDoPeriodo(escolhido: Escolhido, intervalo: Intervalo | null): URLSearchParams {
  const p = new URLSearchParams({ periodo: escolhido });
  if (escolhido === "intervalo" && intervalo) {
    p.set("from", intervalo.de);
    p.set("to", intervalo.ate);
  }
  return p;
}

/** O grupo Período de uma lista (Execuções e Traces). O aviso do link vale até a primeira escolha; a escolha vai para `onMuda`, que guarda o período. */
export function PeriodoDaLista({ escolhido, intervalo, linkInvalido, onMuda, naFaixa }: { naFaixa?: boolean; escolhido: Escolhido; intervalo: Intervalo | null; linkInvalido: boolean; onMuda: (valor: Escolhido, dias: Intervalo | null) => void }) {
  const [escolheu, setEscolheu] = useState(false);
  const muda = (valor: Escolhido, dias: Intervalo | null) => {
    setEscolheu(true);
    onMuda(valor, dias);
  };
  return <Periodo naFaixa={naFaixa} escolhido={escolhido} intervalo={intervalo} linkInvalido={linkInvalido && !escolheu} onEscolhe={(chave) => muda(chave, null)} onAplica={(dias) => muda("intervalo", dias)} />;
}

/** O endereço com o período trocado: Semana sai dele; o intervalo leva `periodo=intervalo`, `de` e `ate`. */
function comPeriodo(busca: string, valor: Escolhido, dias: Intervalo | null): string {
  const q = new URLSearchParams(busca);
  q.delete("periodo");
  q.delete("de");
  q.delete("ate");
  if (valor === "intervalo" && dias) {
    q.set("periodo", "intervalo");
    q.set("de", dias.de);
    q.set("ate", dias.ate);
  } else if (valor !== "semana") q.set("periodo", valor);
  return q.size ? `?${q}` : "";
}

/** O grupo Período de uma página cujo período mora só no endereço (Execuções): a escolha troca o endereço sem recarregar, e a lista lê dele. */
export function PeriodoNoEndereco() {
  const busca = useSearchParams();
  const { escolhido, intervalo, invalido } = periodoDoEndereco(busca.toString());
  return (
    <PeriodoDaLista
      escolhido={escolhido}
      intervalo={intervalo}
      linkInvalido={invalido}
      onMuda={(valor, dias) => window.history.replaceState(null, "", `${window.location.pathname}${comPeriodo(window.location.search, valor, dias)}`)}
    />
  );
}
