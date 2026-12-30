"use client";
// A pílula "ao vivo": de que hora são os dados, a pausa e os tempos de atualizar.
import { useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import { localAtual, t } from "@/lib/idioma";
import { assina, escolheTempo, estadoDaPilula, leituraDaPilula, ouveAPausa, pausaAoVivo, registraPilula, tentaAgora, TEMPOS_ATUALIZAR_S, type EstadoDaPilula } from "./data";
import { useIdioma } from "./Idioma";
import "./ao-vivo.css";

const LUGAR = "\u0000";

/** A hora de São Paulo na pílula, no idioma escolhido: AM/PM em inglês, 24 h em português e espanhol. */
export function horaDaPilula(ms: number): string {
  const local = localAtual();
  const relogio = local === "en-US" ? "h12" : "h23";
  return new Intl.DateTimeFormat(local, { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: relogio }).format(ms);
}

// os dígitos da fonte não medem igual (0 e 1 são mais estreitos), então o medidor reserva a hora mais larga
/** A maior hora do idioma, para o medidor da pílula; em inglês conta o AM. */
export function maiorHora(): string {
  // 05:22:22 UTC é 02:22:22 em São Paulo: em 12 h não há hora 22
  return localAtual() === "en-US" ? horaDaPilula(Date.UTC(2027, 0, 2, 5, 22, 22)) : "22:22:22";
}

type Leitura = ReturnType<typeof leituraDaPilula> & { agora: number; online: boolean; estreito: boolean };

/** Diz se o estado da pílula é de falha: parado, velho, sem conexão ou atrasado. */
const emFalha = (e: EstadoDaPilula) => e === "parado" || e === "velho" || e === "sem-conexao" || e === "atrasado";

/** O desenho do estado na pílula: anéis no ao vivo, ponto oco no recente, arco na busca, barras na pausa e triângulo de alerta nos demais. */
function Sinal({ estado }: { estado: EstadoDaPilula }) {
  if (estado === "vivo")
    return (
      <>
        <i className="anel-v" />
        <i className="anel-v" />
        <i className="ponto" />
      </>
    );
  if (estado === "recente") return <i className="ponto oco" />;
  if (estado === "buscando")
    return (
      <>
        <i className="anel-v busca" />
        <i className="ponto busca" />
        <svg className="arco" viewBox="0 0 14 14">
          <path d="M12 7a5 5 0 1 1-5-5" />
        </svg>
      </>
    );
  if (estado === "pausado")
    return (
      <svg className="pausa" viewBox="0 0 12 12">
        <path d="M2 0h3v12H2zM7 0h3v12H7z" />
      </svg>
    );
  return (
    <svg viewBox="0 0 14 14">
      <path d="M7 1.8 13 12H1zM7 5.5v3M7 10.4v.1" />
    </svg>
  );
}

/** O painel fica 8 px abaixo da pílula, alinhado à direita dela, e a 8 px ou mais das bordas. */
function posiciona(painel: HTMLElement) {
  const pilula = painel.parentElement?.querySelector(".ao-pilula");
  if (!pilula || !painel.matches(":popover-open")) return;
  const r = pilula.getBoundingClientRect();
  const { clientWidth, clientHeight } = document.documentElement;
  painel.style.left = `${Math.max(8, Math.min(r.right - painel.offsetWidth, clientWidth - 8 - painel.offsetWidth))}px`;
  painel.style.top = `${Math.max(8, Math.min(r.bottom + 8, clientHeight - 8 - painel.offsetHeight))}px`;
}

// uma pílula por tela: entre as montadas, aparece a primeira que traz a hora dos dados; sem nenhuma, a primeira
const montadas = new Map<string, boolean>();
const revejam = new Set<() => void>();
/** Qual pílula montada aparece: a primeira que traz a hora dos dados; sem nenhuma, a primeira. */
const dona = () => [...montadas].find(([, comDados]) => comDados)?.[0] ?? montadas.keys().next().value;

// os nós da faixa, entregues pela própria faixa (ref): valem mesmo quando ela chega, ou é trocada, depois da peça
type Lugar = "faixa" | "periodo";
const nos: Record<Lugar, Element | null> = { faixa: null, periodo: null };
const leitores = new Set<() => void>();
/** Cria a ref de um lugar da faixa, que guarda o nó e avisa quem o espera. */
const registra = (lugar: Lugar) => (no: Element | null) => {
  nos[lugar] = no;
  leitores.forEach((f) => f());
};
export const registraFaixa = registra("faixa");
export const registraLugar = registra("periodo");
/** Assina as trocas dos nós da faixa e devolve o cancelamento. */
function ouveOsNos(f: () => void) {
  leitores.add(f);
  return () => {
    leitores.delete(f);
  };
}

/** O elemento da faixa onde a peça se desenha; `null` no servidor e onde não há faixa (a peça fica no lugar dela). */
export function useNaFaixa(lugar: Lugar): Element | null {
  return useSyncExternalStore(ouveOsNos, () => nos[lugar], () => null);
}

/** A pílula "ao vivo": o estado, a hora dos dados, a pausa e os tempos de atualizar. */
export function AoVivo({ dados }: { dados?: number | null }) {
  useIdioma();
  const id = useId();
  const painel = useRef<HTMLDivElement>(null);
  const faixa = useNaFaixa("faixa");
  const [aparece, setAparece] = useState(true);
  const comDados = dados !== undefined;
  useLayoutEffect(() => {
    /** Refaz a decisão de esta pílula aparecer. */
    const ve = () => setAparece(dona() === id);
    montadas.set(id, comDados);
    revejam.add(ve);
    revejam.forEach((f) => f());
    return () => {
      montadas.delete(id);
      revejam.delete(ve);
      revejam.forEach((f) => f());
    };
  }, [id, comDados]);
  // nulo no servidor e antes de montar: "vivo", sem hora
  const [l, setL] = useState<Leitura | null>(null);
  /** Lê o estado ao vivo, a hora, a conexão e a largura da tela. */
  const le = () => setL({ ...leituraDaPilula(), agora: Date.now(), online: navigator.onLine, estreito: window.matchMedia("(max-width: 899px)").matches });

  useEffect(() => {
    const sai = registraPilula();
    // mantém a conexão ao vivo aberta nesta tela
    const fim = assina({ run: null, sobe: /** Esta tela não reage aos avisos; a assinatura só segura a conexão. */ () => {} });
    const semPausa = ouveAPausa(le);
    le();
    const relogio = setInterval(le, 500);
    /** Reposiciona o painel quando a página rola ou muda de tamanho. */
    const acompanha = () => painel.current && posiciona(painel.current);
    window.addEventListener("online", le);
    window.addEventListener("offline", le);
    window.addEventListener("resize", acompanha);
    window.addEventListener("scroll", acompanha, true);
    return () => {
      clearInterval(relogio);
      window.removeEventListener("online", le);
      window.removeEventListener("offline", le);
      window.removeEventListener("resize", acompanha);
      window.removeEventListener("scroll", acompanha, true);
      semPausa();
      sai();
      fim();
    };
    // `le` só lê o estado de fora e grava com `setL`
  }, []);

  // a tela que passa `dados` (mesmo nulo) diz só a hora dos seus números, nunca a de outra busca
  const dadosMs = l ? (dados !== undefined ? dados : (l.certo ?? l.ultimoMs)) : null;
  const estado = l ? estadoDaPilula({ ...l, dadosMs }) : "vivo";

  // o leitor de tela só ouve ao entrar em falha e ao voltar
  const falhava = useRef(false);
  const [fala, setFala] = useState<"falha" | "atraso" | "voltou" | null>(null);
  useEffect(() => {
    if (emFalha(estado)) {
      // o mesmo valor não repete a fala
      falhava.current = true;
      setFala(estado === "atrasado" ? "atraso" : "falha");
    } else if (falhava.current && (estado === "vivo" || estado === "buscando")) {
      falhava.current = false;
      setFala("voltou");
    }
  }, [estado]);

  const rotulo = estado === "pausado" ? t("Pausado") : estado === "sem-conexao" ? t("Sem conexão") : estado === "parado" || estado === "velho" ? t("Sem atualizar") : estado === "atrasado" ? t("Atrasado") : t("Ao vivo");

  // atrasado: a hora é a da última volta terminada, não a da chegada da resposta
  const mostrada = estado === "atrasado" ? l!.parada : dadosMs;
  const quando = mostrada === null ? null : horaDaPilula(mostrada);
  let pref = "";
  let visivel = "";
  // a busca com hora já mostrada mantém a hora: só sem hora diz "atualizando…"
  if (estado === "buscando" && quando === null) visivel = t("atualizando…");
  else if (estado === "velho" && l && dadosMs !== null) visivel = t("dados com {n} min", { n: Math.floor((l.agora - dadosMs) / 60_000) });
  else if (quando) {
    pref = (estado === "pausado" ? t("última foto {hora}", { hora: LUGAR }) : t("dados de {hora}", { hora: LUGAR })).split(LUGAR)[0]!;
    visivel = quando;
  }
  const depois = estado === "parado" && l?.proxima ? ` · ${t("tentando de novo em {n} s", { n: Math.max(0, Math.ceil((l.proxima - l.agora) / 1000)) })}` : "";
  const lido = `${pref}${visivel}${depois}`;
  // abaixo de 900 px o prefixo some: o nome do botão começa pelo que sobra à vista
  const sinal = l?.estreito ? `${rotulo} ${visivel}` : rotulo;
  const nome = t("{sinal}, {texto}. Abrir a pausa e os tempos", { sinal, texto: lido }).replace(", .", ".");

  const explica = t("Para os dados e o movimento da tela. Os agentes continuam trabalhando.");

  /** As setas andam pelos tempos de atualizar, dando a volta, escolhem o tempo e levam o foco. */
  const setas = (e: KeyboardEvent<HTMLDivElement>) => {
    const passo = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    if (!passo || !l) return;
    e.preventDefault();
    const n = TEMPOS_ATUALIZAR_S.length;
    const i = (TEMPOS_ATUALIZAR_S.findIndex((s) => s === l.tempo) + passo + n) % n;
    escolheTempo(TEMPOS_ATUALIZAR_S[i]!);
    le();
    e.currentTarget.querySelectorAll("button")[i]!.focus();
  };

  const peca = (
    <span className="ao-vivo">
      <button type="button" popoverTarget={id} aria-haspopup="dialog" aria-label={nome}>
        <span className="ao-pilula" data-estado={estado}>
          <span className="ao-sinal" aria-hidden="true">
            <Sinal estado={estado} />
          </span>
          <b className="ao-rotulo">{rotulo}</b>{" "}
          <i className="ao-filete" aria-hidden="true" />
          {/* os medidores são pseudo-elementos (CSS, `attr`): reservam a largura do maior texto que pode aparecer, sem entrar na leitura nem no texto da pílula */}
          <span className="ao-texto" data-medida-pref={t("dados de {hora}", { hora: maiorHora() })} data-medida-hora={maiorHora()} data-medida-busca={t("atualizando…")}>
            <span className="ao-vis">
              {visivel &&
                (pref ? (
                  <>
                    <span className="ao-pref">{pref}</span>
                    <span className="ao-hora">{visivel}</span>
                  </>
                ) : (
                  visivel
                ))}
              {depois && <span className="ao-pref">{depois}</span>}
            </span>
          </span>
          <svg className="ao-indica" viewBox="0 0 12 12" aria-hidden="true">
            <path d="M2 4.5 6 8.5 10 4.5" />
          </svg>
        </span>
      </button>
      {(estado === "parado" || estado === "velho") && (
        <span>
          <button type="button" className="ao-tentar" onClick={() => tentaAgora()}>
            {t("Tentar agora")}
          </button>
        </span>
      )}
      <span className="sr-only" role="status">
        {fala === "falha" ? t("Sem atualizar") : fala === "atraso" ? t("Atrasado") : fala === "voltou" ? t("Dados atualizados") : ""}
      </span>
      <div
        ref={painel}
        id={id}
        popover="auto"
        className="ao-painel"
        role="dialog"
        aria-label={t("Atualização ao vivo")}
        onToggle={(e) => {
          if (e.newState !== "open") return;
          posiciona(e.currentTarget);
          e.currentTarget.querySelector<HTMLElement>('[aria-checked="true"]')?.focus();
        }}
      >
        {l && (
          <>
            {/* o resumo do painel: o estado e a hora, que a 390 não mostra na pílula */}
            <p className="ao-resumo">{quando === null ? rotulo : `${rotulo} · ${t("dados de {hora}", { hora: quando })}`}</p>
            <button type="button" className="ao-pausa" data-pausado={l.pausada || undefined} aria-describedby={`${id}-explica`} title={explica} onClick={() => pausaAoVivo(!l.pausada)}>
              <svg viewBox="0 0 12 12" aria-hidden="true">
                <path d={l.pausada ? "M3 1.5 10.5 6 3 10.5z" : "M2 0h3v12H2zM7 0h3v12H7z"} />
              </svg>
              {l.pausada ? t("Retomar atualização") : t("Pausar atualização")}
            </button>
            <p id={`${id}-explica`} className="ao-explica">
              {explica}
            </p>
            <p className="ao-legenda">{t("Atualizar no máximo a cada")}</p>
            <div className="ao-grade-tempos" role="radiogroup" aria-label={t("Atualizar no máximo a cada")} onKeyDown={setas}>
              {TEMPOS_ATUALIZAR_S.map((s) => (
                <button
                  key={s}
                  type="button"
                  role="radio"
                  aria-checked={s === l.tempo}
                  tabIndex={s === l.tempo ? 0 : -1}
                  onClick={() => {
                    escolheTempo(s);
                    le();
                  }}
                >
                  {s < 60 ? `${s} s` : `${s / 60} min`}
                </button>
              ))}
            </div>
          </>
        )}
      </div>
    </span>
  );
  if (!aparece) return null;
  return faixa ? createPortal(peca, faixa) : peca;
}
