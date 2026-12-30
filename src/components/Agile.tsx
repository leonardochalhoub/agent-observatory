"use client";
// A aba Agile: Factory > Épico > História. Só lê `/api/agile`; as contas de factory, de épico, do resumo, da busca e de Pontos são feitas aqui, a partir de `historias`.
import "./epico.css";
import "./agile.css";
import "./muda.css";
import "./sprints.css";
import { useEffect, useRef, useState, type KeyboardEvent, type MouseEvent, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { AgendaDaSprint } from "./AgendaDaSprint";
import { AoVivo } from "./AoVivo";
import { ComoTrabalhamos, VisoesDaAgile } from "./ComoTrabalhamos";
import { Conversa, Texto } from "./Conversa";
import { useBatida, useBusca, useLiveCalmo } from "./data";
import { contagem, dataCurta, diaCurto, int, NO_DATA, numero } from "./format";
import { useIdioma } from "./Idioma";
import { MUDOU_HISTORIA } from "./MudaHistoria";
import { NovoEpico } from "./NovoEpico";
import { Pessoas } from "./Pessoas";
import { Subtarefas } from "./Subtarefas";
import { periodoDaFaixa, usePeriodo } from "./FactoryNoTopo";
import { QuadroAgile, type HistoriaDoQuadro } from "./QuadroAgile";
import { MUDOU_SPRINT } from "./sprint-quadro";
import { Backlog } from "./Backlog";
import { LinhaDoTempo } from "./LinhaDoTempo";
import { Relatorios } from "./Relatorios";
import { Sigla } from "./Sigla";
import { nomeDoAutor } from "@/lib/conversa";
import { canonico } from "@/lib/endereco";
import { haQuanto } from "@/lib/factories";
import type { Escala } from "@/lib/escala-pontos";
import { datas, t, type Chave } from "@/lib/idioma";
import { formatDateTime } from "@/lib/period";
import { proximaSprint, sprintDoAno, type Sprint } from "@/lib/sprint";
import type { IdColuna } from "@/server/quadro";
import type { Historia as HistoriaDaConversa } from "@/server/agile/conversas";
import type { Trabalho } from "@/server/agile/trabalho";
import type { Aberta, Destino, Estado as EstadoDasSprints, Feita, NaoTerminada, Revisao } from "@/server/agile/sprints";
import { conta, Fala, Icone, ICONES, iniciais, NOMES, PontosDaHistoria, realca, semAcento, Sinal, type Historia, type Situacao } from "./agile-pecas";

export { conta, Icone, iniciais, NOMES, Sinal } from "./agile-pecas";

interface Epico { chave: string; factory: string; nome: string; objetivo: string; cor: string }
interface Resposta {
  factories: { id: string; nome: string; sigla: string }[];
  epicos: Epico[];
  historias: HistoriaDoQuadro[];
  avisos: { tipo: "sem-registro" | "linha-ilegivel"; n?: number }[];
  /** a ordem guardada pelo dono (a do Dashboard): o quadro e a conta do Dashboard leem a mesma */
  ordem: { versao: number; lista: number[] };
}

type Medida = "quantidade" | "pontos";
type Aberto = Set<string> | "tudo";

const SEM_FACTORY = "sem-factory";
/** A ordem das barras e da legenda. */
export const BARRA: IdColuna[] = ["concluida", "andamento", "esperando", "erro", "planejada"];
/** Exemplo de chave da busca vazia: é a da própria spec, igual nos três idiomas. */
const EXEMPLO = "obs-249".toUpperCase();
const MARCA = "\u0000";

// ---------- contas ----------

/** A coluna da história; sem coluna, é cancelada. */
const situacao = (h: Historia): Situacao => h.coluna ?? "cancelada";
/** Porcentagem inteira; sem total, 0. */
const porcento = (parte: number, total: number) => (total ? Math.round((parte * 100) / total) : 0);

/** Começo e fim do trabalho; fim nulo = ainda não acabou. Nulo = não começou. */
function periodo(historias: Historia[]): [number, number | null] | null {
  const contam = historias.filter((h) => h.coluna !== null);
  const inicios = contam.flatMap((h) => {
    const d = h.comecouEm ?? h.terminadaEm;
    return d ? [Date.parse(d)] : [];
  });
  if (!inicios.length) return null;
  const fins = contam.flatMap((h) => (h.coluna === "concluida" && h.terminadaEm ? [Date.parse(h.terminadaEm)] : []));
  return [Math.min(...inicios), fins.length === contam.length ? Math.max(...fins) : null];
}

/** O ano do instante, no fuso das datas da tela. */
const anoDe = (ms: number) => formatDateTime(new Date(ms)).slice(6, 10);
/** "dd/mm" no horário de São Paulo; o ano só quando não é o de agora. */
const dia = (ms: number) => datas(formatDateTime(new Date(ms)).slice(0, anoDe(ms) === anoDe(Date.now()) ? 5 : 10));
/** O período do trabalho das histórias ("de → até", com "hoje" se não acabou); sem começo, "não começou". */
export function textoDoPeriodo(historias: Historia[]): string {
  const p = periodo(historias);
  if (!p) return t("não começou");
  const de = dia(p[0]);
  const ate = p[1] === null ? t("hoje") : dia(p[1]);
  return de === ate ? de : `${de} → ${ate}`;
}

const ORDEM: Record<IdColuna, number> = { andamento: 0, esperando: 2, erro: 3, planejada: 4, concluida: 5 };
/** Ordem da história na lista: em andamento, esperando você, esperando, erro, planejada, concluída e cancelada. */
const posicao = (h: Historia) => (h.coluna === null ? 6 : h.esperaVoce ? 1 : ORDEM[h.coluna]);
/** A hora do fim ou do último movimento; sem nenhuma, 0. */
const quando = (h: Historia) => Date.parse(h.terminadaEm ?? h.mexidaEm ?? "") || 0;
/** Ordena pelo estado e, no empate, a mais recente primeiro. */
const porEstado = (a: Historia, b: Historia) => posicao(a) - posicao(b) || quando(b) - quando(a);
/** Épico com trabalho andando vem primeiro, depois esperando, por fazer e pronto. */
function peso(historias: Historia[]): number {
  const r = conta(historias);
  return r.q.andamento ? 0 : r.q.esperando ? 1 : r.q.concluida < r.n ? 2 : 3;
}

// ---------- pedaços ----------

/** "3 de 19" com o primeiro número em negrito; o `texto` vem com a marca no lugar dele. */
function negrito(texto: string, numero: number): ReactNode {
  const [, resto] = texto.split(MARCA);
  return (
    <>
      <b>{int(numero)}</b>
      {resto}
    </>
  );
}

/** A barra por situação, em histórias ou em pontos. */
export function Barra({ historias, medida }: { historias: Historia[]; medida: Medida }) {
  const r = conta(historias);
  const emPontos = medida === "pontos";
  const v = emPontos ? r.pts : r.q;
  const ks = BARRA.filter((k) => v[k]);
  const rotulo = ks.map((k) => `${t(NOMES[k])}: ${int(v[k])}`).join(", ");
  const dica = ks.map((k) => `${emPontos ? contagem(v[k], "1 ponto", "{n} pontos") : contagem(v[k], "1 história", "{n} histórias")} · ${t(NOMES[k]).toLowerCase()}`).join("\n");
  return (
    <span className="agile-barra" role={ks.length ? "img" : undefined} aria-label={ks.length ? rotulo : undefined} aria-hidden={ks.length ? undefined : true} title={dica || undefined}>
      {ks.map((k) => (
        <span key={k} data-situacao={k} style={{ flexGrow: v[k] }} />
      ))}
    </span>
  );
}

/** Barra, pontos, histórias e datas de uma factory ou de um épico. */
function Andamento({ historias, medida }: { historias: Historia[]; medida: Medida }) {
  const r = conta(historias);
  const emPontos = medida === "pontos";
  const periodoTexto = textoDoPeriodo(historias);
  return (
    <>
      <Barra historias={historias} medida={medida} />
      <span className="agile-num">
        {r.pt ? negrito(t("{n} de {total}", { n: MARCA, total: int(r.pt) }), r.pts.concluida) : "–"}
        {r.sp > 0 && <small>{t("{n} sem pontos", { n: int(r.sp) })}</small>}
      </span>
      <span className="agile-num agile-his">
        <span className="agile-largo">{r.n ? negrito(t("{n} de {total}", { n: MARCA, total: int(r.n) }), r.q.concluida) : "–"}</span>
        <span className="agile-celular">
          {emPontos
            ? negrito(t("{a} de {b} pontos", { a: MARCA, b: int(r.pt) }), r.pts.concluida)
            : negrito(t("{a} de {b} histórias", { a: MARCA, b: int(r.n) }), r.q.concluida)}
        </span>
      </span>
      <span className="agile-num agile-datas">{periodoTexto}</span>
    </>
  );
}

/** Linha de uma história: sigla, título, situação, pontos, bot, comentários e há quanto tempo se mexeu ("–" sem dado). */
export function LinhaDaHistoria({ h, q }: { h: Historia; q: string }) {
  const s = situacao(h);
  const comentarios = contagem(h.comentarios, "1 comentário", "{n} comentários");
  const dica = [h.terminadaEm && t("Fechada em {data}", { data: dataCurta(h.terminadaEm) }), h.mexidaEm && t("Último movimento em {data}", { data: dataCurta(h.mexidaEm) })].filter(Boolean).join("\n");
  return (
    <div className="agile-historia" data-cancelada={h.coluna === null ? true : undefined}>
      <span className="sg-nome">
        <Sigla numero={h.numero} chave={h.chave} classe="agile-chave" />
        <a className="agile-titulo" href={`/tarefas/${h.numero}`}>{realca(h.titulo, q)}</a>
      </span>
      <span className="agile-lado">
        <span className="agile-situacao" data-situacao={s}>
          <Sinal s={s} lado={14} />
          {t(h.esperaVoce && h.coluna !== null ? "Esperando você" : NOMES[s])}
        </span>
        <PontosDaHistoria h={h} />
        <span className="agile-bot" title={h.bot} role="img" aria-label={h.bot}>{iniciais(h.bot)}</span>
        <span className="agile-fala" title={comentarios}>
          <Fala />
          {int(h.comentarios)}
          <span className="sr-only">{comentarios.slice(int(h.comentarios).length)}</span>
        </span>
        <span className="agile-quando" title={dica || undefined}>{h.mexidaEm ? haQuanto(h.mexidaEm, Date.now()) : "–"}</span>
      </span>
    </div>
  );
}

// ---------- a árvore ----------

/** Um grupo de histórias dentro da factory: um épico, ou (sem `epico`) as que ainda não têm. */
interface Grupo { id: string; epico: Epico | null; historias: Historia[] }
interface NoDaFactory { id: string; nome: string; historias: Historia[]; grupos: Grupo[]; epicos: number }

/** Só as histórias do período da faixa: as que começaram, terminaram ou se mexeram nele (`de` incluído, `ate` exclusivo). Épico com história, e nenhuma nele, sai; épico sem nenhuma história (recém-criado) fica. */
function historiasDoPeriodo(dados: Resposta, de: number, ate: number): Resposta {
  /** Diz se a data cai no período; sem data, não. */
  const dentro = (iso: string | null) => {
    const ms = Date.parse(iso ?? "");
    return ms >= de && ms < ate;
  };
  const historias = dados.historias.filter((h) => dentro(h.comecouEm) || dentro(h.terminadaEm) || dentro(h.mexidaEm));
  /** Diz se o épico não tem história alguma, em período nenhum. */
  const semNenhuma = (chave: string) => !dados.historias.some((h) => h.epico === chave);
  return { ...dados, historias, epicos: dados.epicos.filter((e) => semNenhuma(e.chave) || historias.some((h) => h.epico === e.chave)) };
}

/** A árvore por factory: cada épico com as histórias por estado, as sem épico num grupo à parte, e as factories da que tem mais histórias para a que tem menos, com "Sem factory" no fim. */
function montar(dados: Resposta): NoDaFactory[] {
  const nos = dados.factories.map((f) => {
    const historias = dados.historias.filter((h) => h.factory === f.id);
    const epicos = dados.epicos.filter((e) => e.factory === f.id);
    const grupos: Grupo[] = epicos.map((e) => ({ id: e.chave, epico: e, historias: historias.filter((h) => h.epico === e.chave).sort(porEstado) }));
    grupos.sort((a, b) => peso(a.historias) - peso(b.historias));
    const soltas = historias.filter((h) => !epicos.some((e) => e.chave === h.epico)).sort(porEstado);
    if (soltas.length) grupos.push({ id: `sem.${f.id}`, epico: null, historias: soltas });
    return { id: f.id, nome: f.id === SEM_FACTORY ? t("Sem factory") : f.nome, historias, grupos, epicos: epicos.length };
  });
  // da que tem mais histórias para a que tem menos; "Sem factory" no fim
  return nos.sort((a, b) => Number(a.id === SEM_FACTORY) - Number(b.id === SEM_FACTORY) || conta(b.historias).n - conta(a.historias).n || a.nome.localeCompare(b.nome));
}

/** A busca: o épico que casa mostra todas as suas histórias; senão, só as que casam. */
function filtrar(nos: NoDaFactory[], q: string): NoDaFactory[] {
  /** Diz se a chave ou o nome casam com a busca, sem contar acento. */
  const acha = (chave: string, nome: string) => semAcento(`${chave} ${nome}`).includes(q);
  return nos.flatMap((f) => {
    const grupos = f.grupos.flatMap((g) => {
      if (g.epico && acha(g.epico.chave, g.epico.nome)) return [g];
      const historias = g.historias.filter((h) => h.coluna !== null && acha(h.chave, h.titulo));
      return historias.length ? [{ ...g, historias: [...historias, ...g.historias.filter((h) => h.coluna === null)] }] : [];
    });
    return grupos.length ? [{ ...f, grupos }] : [];
  });
}

/** `inteiro` é o grupo com todas as histórias: os números do épico não encolhem na busca. */
function BlocoDoEpico({ grupo, inteiro, aberto, alterna, medida, q }: { grupo: Grupo; inteiro: Historia[]; aberto: boolean; alterna: () => void; medida: Medida; q: string }) {
  const [verCanceladas, setVerCanceladas] = useState(false);
  const e = grupo.epico;
  const r = conta(inteiro);
  const contam = grupo.historias.filter((h) => h.coluna !== null);
  const canceladas = grupo.historias.filter((h) => h.coluna === null);
  const nome = e ? e.nome : t("Ainda sem épico");
  return (
    <div className="agile-epico" data-cor-epico={e?.cor} data-sem={e ? undefined : true}>
      <div className="agile-epico-linha" onClick={alterna}>
        <button type="button" className="agile-abre" aria-expanded={aberto} aria-label={`${nome}: ${contagem(r.n, "1 história", "{n} histórias")}`}>
          <Icone d={ICONES.abre} />
        </button>
        <div className="agile-epico-nome">
          <span className="agile-marca" aria-hidden="true" />
          <span className="sg-nome">
            <Sigla chave={e?.chave} classe="agile-chave" />
            <b>
              {e ? (
                <a href={`/agile/epicos/${e.chave}`} onClick={(ev) => ev.stopPropagation()}>
                  {realca(e.nome, q)}
                </a>
              ) : (
                nome
              )}
              {r.n > 0 && r.q.concluida === r.n && (
                <span className="agile-pronto">
                  <Sinal s="concluida" lado={12} />
                  {t("pronto")}
                </span>
              )}
            </b>
          </span>
          <p>
            {e ? (
              <>
                <span className="agile-estreito">{textoDoPeriodo(inteiro)} · </span> {e.objetivo}
              </>
            ) : (
              t("Entram num épico quando a spec delas disser qual é.")
            )}
          </p>
        </div>
        <Andamento historias={inteiro} medida={medida} />
      </div>
      {aberto && (
        <>
          {contam.map((h) => (
            <LinhaDaHistoria key={h.chave} h={h} q={q} />
          ))}
          {canceladas.length > 0 && (
            <div className="agile-canceladas">
              <button type="button" aria-expanded={verCanceladas} onClick={() => setVerCanceladas((v) => !v)}>
                {contagem(canceladas.length, "1 cancelada", "{n} canceladas")}
              </button>{" "}
              · {t(canceladas.length === 1 ? "não conta" : "não contam")}
            </div>
          )}
          {verCanceladas && canceladas.map((h) => <LinhaDaHistoria key={h.chave} h={h} q={q} />)}
        </>
      )}
    </div>
  );
}

/** `children` é a barra da sprint: a terceira coluna, na linha do percentual. */
function Resumo({ historias, medida, children }: { historias: Historia[]; medida: Medida; children: ReactNode }) {
  const r = conta(historias);
  const emPontos = medida === "pontos";
  const v = emPontos ? r.pts : r.q;
  const total = emPontos ? r.pt : r.n;
  const ks = BARRA.filter((k) => v[k]);
  const chave: Chave = emPontos ? (total === 1 ? "{a} de {b} ponto pronto" : "{a} de {b} pontos prontos") : total === 1 ? "{a} de {b} história pronta" : "{a} de {b} histórias prontas";
  return (
    <section className="agile-resumo" aria-label={t("Andamento geral")}>
      <div>
        <div className="agile-porcento">{total ? `${porcento(v.concluida, total)}%` : "–"}</div>
        <div className="agile-conta">{t(chave, { a: int(v.concluida), b: int(total) })}</div>
      </div>
      <div>
        <div className="agile-geral" role="img" aria-label={ks.map((k) => `${t(NOMES[k])}: ${int(v[k])}`).join(", ") || "–"}>
          {ks.map((k) => (
            <span key={k} data-situacao={k} style={{ flex: `${v[k]} 1 0` }} title={`${t(NOMES[k])}: ${int(v[k])} · ${porcento(v[k], total)}%`}>
              {v[k] / total > 0.09 && int(v[k])}
            </span>
          ))}
        </div>
        <ul className="agile-legenda">
          {ks.map((k) => (
            <li key={k} data-situacao={k}>
              <Sinal s={k} lado={12} />
              {t(NOMES[k])}
              <b>{int(v[k])}</b>
            </li>
          ))}
          {r.voce > 0 && <li>{contagem(r.voce, "1 espera você", "{n} esperam você")}</li>}
          {r.canceladas > 0 && <li>{contagem(r.canceladas, "1 cancelada, não conta", "{n} canceladas, não contam")}</li>}
        </ul>
      </div>
      {children}
    </section>
  );
}

// ---------- a tela ----------

/** Setas: cima e baixo andam, a direita abre, a esquerda fecha ou volta ao pai. */
function teclas(ev: KeyboardEvent<HTMLDivElement>) {
  const el = ev.target as HTMLElement;
  if (!el.matches(".agile-abre, .agile-titulo, .agile-canceladas button") || ev.altKey || ev.ctrlKey || ev.metaKey) return;
  const todos = [...ev.currentTarget.querySelectorAll<HTMLElement>(".agile-abre, .agile-titulo, .agile-canceladas button")];
  const i = todos.indexOf(el);
  const abre = el.matches(".agile-abre");
  const aberto = el.getAttribute("aria-expanded") === "true";
  if (ev.key === "ArrowDown") todos[i + 1]?.focus();
  else if (ev.key === "ArrowUp") todos[i - 1]?.focus();
  else if (ev.key === "ArrowRight") {
    if (abre && !aberto) el.click();
  } else if (ev.key === "ArrowLeft") {
    if (abre && aberto) el.click();
    else if (!abre) el.closest(".agile-epico")?.querySelector<HTMLElement>(".agile-abre")?.focus();
    else if (el.closest(".agile-epico")) el.closest(".agile-factory")?.querySelector<HTMLElement>(".agile-factory-cab .agile-abre")?.focus();
  } else return;
  ev.preventDefault();
}

// ---------- a barra da sprint (tarefa 302) ----------

interface Carga { url: string; estado: EstadoDasSprints }
type Gaveta = { modo: "fechar" } | { modo: "ver"; revisao: Revisao };

/** Soma os pontos de uma lista; história sem pontos não soma. */
const pontosDe = (xs: { pontos: number | null }[]) => xs.reduce((soma, x) => soma + (x.pontos ?? 0), 0);
/** Os pontos com a unidade; sem pontos, o texto de falta de dado. */
const ptsDe = (p: number | null) => (p === null ? t(NO_DATA) : t("{n} pts", { n: numero(p) }));

/**
 * A barra da sprint no topo da aba: a sprint de hoje (ou a aberta), o progresso, o aviso, a revisão da última fechada e o botão principal.
 * Só lê e grava por `/api/agile/sprints`. Nada aparece de uma factory enquanto o pedido de outra ainda não chegou.
 */
export function SprintBarra({ factory, historias, nomes }: { factory: string | null; historias: Historia[]; nomes: Resposta["factories"] }) {
  const url = `/api/agile/sprints${factory ? `?factory=${encodeURIComponent(factory)}` : ""}`;
  const [carga, setCarga] = useState<Carga | null>(null);
  const [falha, setFalha] = useState<{ url: string; sumiu: boolean } | null>(null);
  const [tentativa, setTentativa] = useState(0);
  const [aviso, setAviso] = useState<string | null>(null);
  const [erro, setErro] = useState(false);
  const [gaveta, setGaveta] = useState<Gaveta | null>(null);
  const [destinos, setDestinos] = useState<Record<number, Destino>>({});
  const dialogo = useRef<HTMLDialogElement>(null);
  const abriu = useRef<HTMLButtonElement | null>(null);
  const ocupado = useRef(false);

  // cada troca de factory ou de tentativa pede de novo, e o pedido anterior é cancelado
  useEffect(() => {
    const pedido = new AbortController();
    fetch(url, { signal: pedido.signal, cache: "no-store" })
      .then(async (r) => {
        if (r.status === 404) return setFalha({ url, sumiu: true });
        if (!r.ok) throw new Error(String(r.status));
        setCarga({ url, estado: (await r.json()) as EstadoDasSprints });
        setFalha(null);
      })
      .catch(() => {
        if (!pedido.signal.aborted) setFalha({ url, sumiu: false });
      });
    return () => pedido.abort();
  }, [url, tentativa]);

  useEffect(() => {
    setAviso(null);
    setErro(false);
  }, [url]);

  // o quadro põe e tira histórias da sprint: a barra busca de novo para contar a pertença nova
  useEffect(() => {
    /** Pede a sprint de novo quando o quadro muda a pertença. */
    const avisa = () => setTentativa((n) => n + 1);
    window.addEventListener(MUDOU_SPRINT, avisa);
    return () => window.removeEventListener(MUDOU_SPRINT, avisa);
  }, []);

  // a gaveta abre e fecha como `<dialog>` nativo: Esc fecha e o `onClose` devolve o foco a quem abriu
  useEffect(() => {
    const d = dialogo.current;
    if (!d) return;
    if (gaveta && !d.open) d.showModal();
    else if (!gaveta && d.open) d.close();
  }, [gaveta]);

  const estado = carga?.url === url ? carga.estado : null;
  // a sprint conta só as histórias da pertença dela (a da aberta, ou a planejada)
  const dosMembros = new Set((estado?.membros ?? []).map((m) => m.numero));
  const caiu = falha?.url === url ? falha : null;
  if (caiu?.sumiu) return null;

  const aberta = estado?.aberta ?? null;
  const alvo: Sprint | null = aberta ? sprintDoAno(aberta.ano, aberta.numero) : (estado?.proxima ?? null);
  const daSprint = nomes.find((f) => f.id === estado?.factory);
  const nomeBruto = daSprint?.nome ?? estado?.factory ?? "";
  // o nome declarado que já começa por "Factory" não ganha o prefixo de novo
  const nomeDaFactory = estado && (estado.factory === SEM_FACTORY ? t("Sem factory") : /^Factory\b/.test(nomeBruto) ? nomeBruto : `${t("Factory")} ${nomeBruto}`);
  const ultima = estado?.revisoes.at(-1) ?? null;
  const revisao = gaveta?.modo === "ver" ? gaveta.revisao : null;
  const base = revisao ?? aberta;
  const proximoNum = base ? proximaSprint(base).numero : 0;

  // histórias da factory que a barra mostra: canceladas não contam nem entram na revisão
  const daFactory = historias.filter((h) => h.factory === estado?.factory && dosMembros.has(h.numero));
  const vivas = daFactory.filter((h) => h.coluna !== null);
  const soma = conta(daFactory);
  const feitas: Feita[] = revisao ? revisao.feitas : vivas.filter((h) => h.coluna === "concluida").map((h) => ({ numero: h.numero, titulo: h.titulo, pontos: h.pontos?.valor ?? null }));
  const naoTerminadas: NaoTerminada[] = revisao
    ? revisao.naoTerminadas
    : vivas
        .filter((h) => h.coluna !== "concluida")
        .map((h) => ({ numero: h.numero, titulo: h.titulo, pontos: h.pontos?.valor ?? null, coluna: h.coluna ?? "", destino: destinos[h.numero] ?? "proxima" }));
  const passam = naoTerminadas.filter((h) => h.destino === "proxima");
  const a = pontosDe(feitas);
  const b = a + pontosDe(naoTerminadas);
  const c = pontosDe(passam);

  const chaveDe = new Map(historias.map((h) => [h.numero, h.chave] as const));
  /** A sigla e o título da história, para as listas da revisão. */
  const nomeComSigla = (h: { numero: number; titulo: string }) => (
    <span className="sg-nome sg-revisao">
      <Sigla numero={h.numero} chave={chaveDe.get(h.numero)} />
      <span className="sprint-nome">{h.titulo}</span>
    </span>
  );

  /** Um pedido de ação; devolve o que o servidor respondeu, ou `null` com a tela atualizada. Um pedido por vez. */
  const envia = async (corpo: Record<string, unknown>): Promise<unknown> => {
    if (!estado || ocupado.current) return null;
    ocupado.current = true;
    setErro(false);
    let dados: unknown = null;
    try {
      const resp = await fetch("/api/agile/sprints", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...corpo, factory: estado.factory }) });
      if (resp.ok) dados = await resp.json();
      else setErro(true);
    } catch {
      setErro(true);
    } finally {
      ocupado.current = false;
      setGaveta(null);
      setTentativa((n) => n + 1);
    }
    return dados;
  };
  /** Inicia a sprint e avisa o número dela. */
  const inicia = async () => {
    const dados = (await envia({ acao: "iniciar" })) as Aberta | null;
    if (dados) setAviso(t("Sprint {n} iniciada", { n: numero(dados.numero) }));
  };
  /** Fecha a sprint com o destino de cada história não terminada e avisa quantas passam. */
  const fecha = async () => {
    const dados = (await envia({ acao: "fechar", destinos: Object.fromEntries(naoTerminadas.map((h) => [h.numero, h.destino])) })) as Revisao | null;
    if (dados) setAviso(t("Sprint {n} fechada. Passaram adiante: {k}", { n: numero(dados.numero), k: numero(passam.length) }));
  };
  /** O botão principal: abre o fechamento se há sprint aberta; senão, inicia. */
  const principal = (ev: MouseEvent<HTMLButtonElement>) => {
    abriu.current = ev.currentTarget;
    if (aberta) {
      setDestinos({});
      setGaveta({ modo: "fechar" });
    } else inicia();
  };
  /** Abre a revisão da última sprint fechada. */
  const abreRevisao = (ev: MouseEvent<HTMLButtonElement>) => {
    abriu.current = ev.currentTarget;
    if (ultima) setGaveta({ modo: "ver", revisao: ultima });
  };
  /** Fecha a gaveta e devolve o foco a quem a abriu. */
  const fechou = () => {
    setGaveta(null);
    abriu.current?.focus();
  };

  if (caiu)
    return (
      <section className="sprint-barra" data-testid="sprint-barra">
        <span className="sprint-erro" role="alert">{t("Não foi possível carregar os dados.")}</span>
        <button type="button" onClick={() => setTentativa((n) => n + 1)}>{t("Tentar de novo")}</button>
      </section>
    );

  return (
    <section className="sprint-barra" data-testid="sprint-barra" aria-label={alvo ? t("Sprint {n}", { n: numero(alvo.numero) }) : undefined} aria-busy={estado ? undefined : true}>
      {estado && alvo && (
        <>
          {nomeDaFactory && <span className="sprint-factory" data-testid="sprint-factory">{nomeDaFactory}</span>}
          <span className="sprint-titulo">{t("Sprint {n}", { n: numero(alvo.numero) })}</span>
          <span className="sprint-datas">{`${diaCurto(alvo.inicio)} – ${diaCurto(alvo.fim)}`}</span>
          <span className="sprint-estado" data-estado={aberta ? "aberta" : "planejada"}>{aberta ? t("Em andamento") : `◌ ${t("Planejada")}`}</span>
          <span className="sprint-progresso">
            {t("{a} de {b} pontos", { a: numero(soma.pts.concluida), b: numero(soma.pt) })}
            {soma.sp > 0 && <> · {t("{n} sem pontos", { n: numero(soma.sp) })}</>}
          </span>
          <span className="sprint-aviso" role="status" title={aviso ?? undefined}>{aviso}</span>
          {erro && <span className="sprint-erro" role="alert">{t("Não foi possível gravar. A tela foi atualizada.")}</span>}
          {ultima && <button type="button" onClick={abreRevisao}>{t("Revisão da Sprint {n}", { n: numero(ultima.numero) })}</button>}
          <button type="button" className="sprint-principal" onClick={principal}>
            {aberta ? t("Fechar a sprint") : t("Iniciar a Sprint {n}", { n: numero(alvo.numero) })}
          </button>
        </>
      )}
      <dialog ref={dialogo} className="agile-dialogo sprint-gaveta" aria-labelledby="sprint-gaveta-t" onClose={fechou}>
        {gaveta && estado && (revisao || alvo) && (
          <>
            <h2 id="sprint-gaveta-t">{revisao ? t("Revisão da Sprint {n}", { n: numero(revisao.numero) }) : t("Revisão do fechamento")}</h2>
            {revisao && <p className="sprint-chip">{t("Fechada")}</p>}
            <p className="sprint-frase">{t("{a} pts prontos de {b}. {c} pts seguem adiante.", { a: numero(a), b: numero(b), c: numero(c) })}</p>
            <h3>{t("Feitas ({n})", { n: numero(feitas.length) })}</h3>
            <ul className="sprint-lista">
              {feitas.map((h) => (
                <li key={h.numero}>
                  {nomeComSigla(h)}
                  <span className="sprint-pts">{ptsDe(h.pontos)}</span>
                </li>
              ))}
            </ul>
            <h3>{t("Não terminadas ({n}): para onde vão?", { n: numero(naoTerminadas.length) })}</h3>
            <ul className="sprint-lista">
              {naoTerminadas.map((h) => (
                <li key={h.numero}>
                  {nomeComSigla(h)}
                  <span className="sprint-pts">{ptsDe(h.pontos)}</span>
                  {revisao ? (
                    <span>{h.destino === "backlog" ? t("Voltar ao backlog") : t("Sprint {n}", { n: numero(proximoNum) })}</span>
                  ) : (
                    <select
                      aria-label={chaveDe.get(h.numero) ?? h.titulo}
                      value={h.destino === "backlog" ? "b" : String(proximoNum)}
                      onChange={(ev) => setDestinos((antes) => ({ ...antes, [h.numero]: ev.target.value === "b" ? "backlog" : "proxima" }))}
                    >
                      <option value={String(proximoNum)}>{t("Sprint {n}", { n: numero(proximoNum) })}</option>
                      <option value="b">{t("Voltar ao backlog")}</option>
                    </select>
                  )}
                </li>
              ))}
            </ul>
            <div className="sprint-acoes">
              {revisao ? (
                <button type="button" onClick={() => dialogo.current?.close()}>{t("Fechar")}</button>
              ) : (
                <>
                  <button type="button" onClick={() => dialogo.current?.close()}>{t("Cancelar")}</button>
                  <button type="button" className="sprint-principal" onClick={fecha}>{t("Fechar a Sprint {n}", { n: numero(alvo?.numero ?? 0) })}</button>
                </>
              )}
            </div>
          </>
        )}
      </dialog>
    </section>
  );
}

// ---------- a gaveta da história ----------

/** O número da história de um link `/tarefas/<n>`, em qualquer idioma; outro link dá `null`. */
function numeroDoLink(a: Element): number | null {
  const m = /^\/tarefas\/(\d+)$/.exec(canonico((a.getAttribute("href") ?? "").split(/[?#]/)[0]!));
  return m ? Number(m[1]) : null;
}

/** O número da história aberta, lido de `ver` no endereço; sem número válido, `null`. */
function verDoEndereco(): number | null {
  const ver = new URLSearchParams(window.location.search).get("ver");
  return ver && /^\d+$/.test(ver) ? Number(ver) : null;
}

/** O endereço de agora com a história aberta (`ver`), ou sem ela. */
function enderecoCom(ver: number | null): URL {
  const url = new URL(window.location.href);
  if (ver === null) url.searchParams.delete("ver");
  else url.searchParams.set("ver", String(ver));
  return url;
}

/** O clique que sobra do toque fora não chega a quem está embaixo; o próximo toque já vale. */
function engoleOClique() {
  /** Descarta o clique que sobra do toque fora. */
  const engole = (ev: Event) => {
    ev.preventDefault();
    ev.stopPropagation();
    solta();
  };
  /** Deixa de descartar cliques. */
  const solta = () => {
    window.removeEventListener("click", engole, true);
    window.removeEventListener("pointerdown", solta, true);
  };
  window.addEventListener("click", engole, true);
  // só depois deste evento, senão o próprio toque fora já soltaria
  queueMicrotask(() => window.addEventListener("pointerdown", solta, true));
}

/** A história aberta por cima da visão, num `<dialog>` à direita; o endereço guarda qual é (`ver`). */
function HistoriaNaGaveta({ dados }: { dados: Resposta | null }) {
  const [ver, setVer] = useState<number | null>(null);
  const [copia, setCopia] = useState<"Link copiado" | "Não foi possível copiar" | null>(null);
  const dialogo = useRef<HTMLDialogElement>(null);
  const aberta = useRef<number | null>(null);
  const ultima = useRef<number | null>(null);
  const abriu = useRef<HTMLAnchorElement | null>(null);
  const conversa = useBusca<HistoriaDaConversa>(ver === null ? null : `/api/agile/historias/${ver}`, useLiveCalmo(10_000) + useBatida(10_000));
  const trabalho = useBusca<Trabalho>(ver === null ? null : "/api/agile/trabalho");

  /** Abre ou fecha a história na gaveta e limpa o aviso de cópia. */
  const mostra = (n: number | null) => {
    aberta.current = n;
    setVer(n);
    setCopia(null);
  };

  useEffect(() => {
    // fase de bolha: o clique que sobra de um arrasto já chega com `defaultPrevented`
    /** Intercepta o clique num link de tarefa para abrir na gaveta; cliques com tecla e links de dentro dela seguem normais. */
    const clique = (ev: globalThis.MouseEvent) => {
      if (ev.defaultPrevented || ev.button !== 0 || ev.ctrlKey || ev.metaKey || ev.shiftKey || ev.altKey) return;
      const link = (ev.target as Element).closest<HTMLAnchorElement>("a[href]");
      // os links de dentro da gaveta levam à página
      if (!link || link.closest("dialog.gaveta")) return;
      const n = numeroDoLink(link);
      if (n === null) return;
      ev.preventDefault();
      abriu.current = link;
      window.history.pushState({ gaveta: n }, "", enderecoCom(n));
      mostra(n);
    };
    /** Segue o endereço ao voltar ou avançar. */
    const volta = () => mostra(verDoEndereco());
    volta();
    document.addEventListener("click", clique);
    window.addEventListener("popstate", volta);
    return () => {
      document.removeEventListener("click", clique);
      window.removeEventListener("popstate", volta);
    };
  }, []);

  useEffect(() => {
    const d = dialogo.current!;
    if (ver !== null) {
      ultima.current = ver;
      if (!d.open) {
        d.showModal();
        // o foco é do diálogo, não do link da chave que o showModal escolheria (B-4)
        d.focus();
      }
      return;
    }
    if (ultima.current === null) return;
    if (d.open) d.close();
    const link = abriu.current?.isConnected
      ? abriu.current
      : [...document.querySelectorAll<HTMLAnchorElement>(".agile a[href]")].find((a) => !a.closest("dialog") && numeroDoLink(a) === ultima.current);
    link?.focus({ preventScroll: true });
    ultima.current = null;
    abriu.current = null;
  }, [ver]);

  useEffect(() => {
    if (!copia) return;
    const prazo = setTimeout(() => setCopia(null), 4_000);
    return () => clearTimeout(prazo);
  }, [copia]);

  /** Fecha a gaveta e tira `ver` do endereço: volta no histórico se foi aberta por clique. */
  const fecha = () => {
    const n = aberta.current;
    if (n === null) return;
    mostra(null);
    // aberta por clique, o Voltar desfaz; aberta pelo endereço, só o `ver` sai
    if (window.history.state?.gaveta === n) window.history.back();
    else window.history.replaceState(null, "", enderecoCom(null));
  };
  /** Copia o link da história e diz se deu certo. */
  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(enderecoCom(ver).href);
      setCopia("Link copiado");
    } catch {
      setCopia("Não foi possível copiar");
    }
  };

  const item = dados?.historias.find((h) => h.numero === ver);
  const epico = dados?.epicos.find((e) => e.chave === item?.epico);
  const h = conversa.data?.numero === ver ? conversa.data : null;
  const chave = ver === null ? "" : (item?.chave ?? t("OBS-{n}", { n: ver }));
  const titulo = h?.titulo ?? item?.titulo ?? "";
  const criada = h?.conversa.acontecimentos.find((a) => a.tipo === "criada");
  const criterios = h?.prontoQuando?.split("\n").filter((linha) => linha.trim()) ?? [];
  const s = item && situacao(item);

  return (
    <dialog
      ref={dialogo}
      className="gaveta"
      tabIndex={-1}
      aria-label={ver === null ? undefined : `${chave}: ${titulo}`}
      // o `close` de um diálogo de dentro também sobe no React: só vale o desta
      onClose={(ev) => {
        if (ev.target === ev.currentTarget && !ev.currentTarget.open) fecha();
      }}
      onPointerDown={(ev) => {
        if (ev.target !== ev.currentTarget || ev.clientX >= ev.currentTarget.getBoundingClientRect().left) return;
        // sem isto o toque no fundo leva o foco ao `body` depois de ele voltar à história
        ev.preventDefault();
        engoleOClique();
        ev.currentTarget.close();
        fecha();
      }}
    >
      {ver !== null && (
        <>
          <div className="g-fita" data-cor-epico={epico?.cor} aria-hidden="true" />
          <div className="g-topo">
            <a className="agile-chave" href={`/tarefas/${ver}`}>{chave}</a>
            <span className="fim">
              <span role="status">{copia && t(copia)}</span>
              <button type="button" className="g-acao" onClick={copiar}>{t("Copiar link")}</button>
              <a className="g-acao" href={`/tarefas/${ver}`}>{t("Abrir em página")}</a>
              <button type="button" aria-label={t("Fechar")} onClick={fecha}>
                <Icone d={ICONES.limpa} />
              </button>
            </span>
          </div>
          <div className="g-cab">
            <p className="g-epico" data-cor-epico={epico?.cor}>
              {epico && <span className="agile-marca" aria-hidden="true" />}
              {epico?.nome ?? t("Ainda sem épico")}
              {epico && <span className="agile-chave">{epico.chave}</span>}
            </p>
            <div className="g-titulo">
              <h2>{titulo}</h2>
              {item && s && (
                <span className="agile-situacao" data-situacao={s}>
                  <Sinal s={s} lado={14} />
                  {t(item.esperaVoce && item.coluna !== null ? "Esperando você" : NOMES[s])}
                </span>
              )}
            </div>
          </div>
          <Conversa
            key={ver}
            busca={{ ...conversa, data: h }}
            gaveta={{
              custo: trabalho.data ? (trabalho.data.custos[String(ver)] ?? null) : undefined,
              pediu: criada ? nomeDoAutor(criada.autor) : null,
              corpo: h && (
                <>
                  <section className="sec">
                    <h3>{t("Descrição")}</h3>
                    {h.descricao ? <Texto texto={h.descricao} termo="" /> : <p>{t("sem dado")}</p>}
                    <h3>{t("Critério de aceite")}</h3>
                    {criterios.length ? (
                      <ul>
                        {criterios.map((linha, i) => (
                          <li key={i}>{linha}</li>
                        ))}
                      </ul>
                    ) : (
                      <p>{t("sem dado")}</p>
                    )}
                  </section>
                  <Subtarefas key={ver} numero={ver} pontos={item?.pontos?.valor ?? null} escala={(item?.pontos as { escala?: Escala } | null | undefined)?.escala} />
                </>
              ),
            }}
          />
        </>
      )}
    </dialog>
  );
}

/** A aba Agile: mostra a visão pedida no endereço e, na de épicos, a árvore de factories, épicos e histórias do período, com busca, medida e o que está aberto guardados no endereço. Carregando ou com falha, mostra o estado. */
export function Agile() {
  useIdioma();
  const params = useSearchParams();
  const aoVivo = useLiveCalmo(30_000);
  // a batida: o registro dos épicos muda sem aviso do servidor, e o "há N min" anda
  const { data, falhou, tentar, certo } = useBusca<Resposta>("/api/agile", aoVivo + useBatida(30_000));
  // o período da faixa (Semana por padrão) filtra a árvore; as visões de tempo, relatórios e backlog ainda mostram tudo
  const { escolha } = usePeriodo();
  const alcance = periodoDaFaixa(escolha, new Date());
  const escolhida = params.get("factory");
  const [aberto, setAberto] = useState<Aberto>(() => {
    const lido = params.get("aberto");
    if (lido === "tudo") return "tudo";
    return new Set([...(lido?.split(",") ?? []), ...(escolhida ? [escolhida] : [])].filter(Boolean));
  });
  const [medida, setMedida] = useState<Medida>(() => (params.get("medida") === "pontos" ? "pontos" : "quantidade"));
  const [busca, setBusca] = useState(() => params.get("q") ?? "");
  // o que a pessoa fechou durante a busca; o que estava aberto antes fica guardado em `aberto`
  const [fechados, setFechados] = useState<Set<string>>(new Set());
  const campo = useRef<HTMLInputElement>(null);
  const q = semAcento(busca.trim());
  // a factory do diálogo "Novo épico", e o épico recém-criado que ainda espera o foco
  const [criandoEm, setCriandoEm] = useState<{ id: string; nome: string } | null>(null);
  const [criado, setCriado] = useState<{ factory: string; chave: string; nome: string } | null>(null);

  // pontos ou épico gravados na gaveta: a árvore de trás pede de novo
  useEffect(() => {
    window.addEventListener(MUDOU_HISTORIA, tentar);
    return () => window.removeEventListener(MUDOU_HISTORIA, tentar);
  }, [tentar]);

  useEffect(() => {
    if (!criado) return;
    const chave = criado.chave || data?.epicos.find((e) => e.factory === criado.factory && e.nome === criado.nome)?.chave;
    // sem a chave, a linha "Ainda sem épico" (que não tem chave) casaria
    if (!chave) return;
    const linha = [...document.querySelectorAll(".agile-epico-linha")].find((el) => el.querySelector(".agile-epico-nome .agile-chave")?.textContent === chave);
    if (!(linha instanceof HTMLElement)) return;
    linha.tabIndex = -1;
    linha.style.outlineOffset = "-2px";
    linha.focus();
    setCriado(null);
  }, [criado, data]);

  useEffect(() => {
    const novo = new URLSearchParams(window.location.search);
    /** Põe o parâmetro no endereço, ou o tira se vazio. */
    const poe = (nome: string, valor: string) => (valor ? novo.set(nome, valor) : novo.delete(nome));
    poe("aberto", aberto === "tudo" ? "tudo" : [...aberto].join(","));
    poe("medida", medida === "pontos" ? "pontos" : "");
    poe("q", busca.trim() ? busca : "");
    const texto = novo.toString();
    if (texto === new URLSearchParams(window.location.search).toString()) return;
    window.history.replaceState(null, "", texto ? `${window.location.pathname}?${texto}` : window.location.pathname);
  }, [aberto, medida, busca]);

  /** Grava a busca e esquece o que foi fechado na anterior. */
  const escreve = (valor: string) => {
    setBusca(valor);
    setFechados(new Set());
  };

  const noPeriodo = data ? historiasDoPeriodo(data, alcance.from.getTime(), alcance.to.getTime()) : null;
  const todas = noPeriodo ? montar(noPeriodo) : [];
  const filtrada = todas.find((f) => f.id === escolhida);
  // factory sem história não aparece, a não ser que tenha épico (o recém-criado, sem história, na factory dele)
  const mostradas = (filtrada ? [filtrada] : todas).filter((f) => f.historias.length > 0 || f.epicos > 0);
  const visiveis = q ? filtrar(mostradas, q) : mostradas;
  const ids = visiveis.flatMap((f) => [f.id, ...f.grupos.map((g) => g.id)]);
  /** Na busca tudo começa aberto; fora dela, vale o que a pessoa abriu. */
  const estaAberto = (id: string) => (q ? !fechados.has(id) : aberto === "tudo" || aberto.has(id));
  const algum = ids.some(estaAberto);
  /** Abre ou recolhe um nó. */
  const alterna = (id: string) => {
    /** Cópia do conjunto com o nó posto ou tirado. */
    const troca = (antes: Set<string>) => {
      const novo = new Set(antes);
      if (!novo.delete(id)) novo.add(id);
      return novo;
    };
    if (q) setFechados(troca);
    else setAberto((antes) => troca(antes === "tudo" ? new Set(ids) : antes));
  };
  /** Recolhe tudo se algum está aberto; senão, abre tudo. */
  const todosOuNenhum = () => {
    setFechados(new Set(algum && q ? ids : []));
    if (!q) setAberto(algum ? new Set() : "tudo");
  };

  const historias = mostradas.flatMap((f) => f.historias);
  const agenda = params.get("visao") === "agenda";
  const gaveta = <HistoriaNaGaveta dados={data} />;
  if (params.get("visao") === "tempo") {
    return (
      <div className="agile" onKeyDown={teclas}>
        <LinhaDoTempo
          cab={
            <>
              <h1 className="sr-only">{t("Agile")}</h1>
              <AoVivo dados={certo} />
              <VisoesDaAgile />
            </>
          }
          dados={data}
          falhou={falhou}
          tentar={tentar}
          factory={escolhida}
        />
        {gaveta}
      </div>
    );
  }
  if (params.get("visao") === "como") return <ComoTrabalhamos />;
  if (params.get("visao") === "pessoas") {
    return (
      <div className="agile">
        <Pessoas
          cab={
            <>
              <h1 className="sr-only">{t("Agile")}</h1>
              <AoVivo dados={certo} />
              <VisoesDaAgile />
            </>
          }
          dados={data}
        />
      </div>
    );
  }
  if (params.get("visao") === "relatorios") {
    return (
      <div className="agile">
        <Relatorios
          cab={
            <>
              <h1 className="sr-only">{t("Agile")}</h1>
              <AoVivo dados={certo} />
              <VisoesDaAgile />
            </>
          }
          dados={data}
          falhou={falhou}
          tentar={tentar}
          factory={escolhida}
        />
        {gaveta}
      </div>
    );
  }
  // o cabeçalho das duas visões de dados: título, ao vivo, visões e busca. O quadro usa o mesmo, sem a medida e o "Abrir todos" da árvore
  const quadro = params.get("visao") === "quadro";
  const backlog = params.get("visao") === "backlog";
  const rotuloBusca = backlog ? t("Buscar") : quadro ? t("Buscar épico, história ou responsável") : t("Buscar épico ou história");
  const cab = (
    <>
      <h1 className="sr-only">{t("Agile")}</h1>
      <AoVivo dados={certo} />
      <VisoesDaAgile />
      <span className="agile-busca">
        <Icone d={ICONES.busca} />
        <input
          ref={campo}
          type="search"
          aria-label={rotuloBusca}
          placeholder={quadro ? t("Buscar") : rotuloBusca}
          autoComplete="off"
          spellCheck={false}
          maxLength={200}
          value={busca}
          onChange={(e) => escreve(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== "Escape") return;
            e.preventDefault();
            escreve("");
          }}
        />
        {busca && (
          <button
            type="button"
            aria-label={t("Limpar a busca")}
            onClick={() => {
              escreve("");
              campo.current?.focus();
            }}
          >
            <Icone d={ICONES.limpa} />
          </button>
        )}
      </span>
    </>
  );
  if (quadro) {
    return (
      <div className="agile">
        <QuadroAgile
          cab={cab}
          barra={data && <div className="agenda-topo"><SprintBarra factory={escolhida} historias={data.historias} nomes={data.factories} /></div>}
          dados={data}
          falhou={falhou}
          tentar={tentar}
          factory={escolhida}
          q={q}
        />
        {gaveta}
      </div>
    );
  }
  if (backlog) {
    return (
      <div className="agile">
        <Backlog cab={cab} dados={data} falhou={falhou} tentar={tentar} factory={escolhida} q={q} />
        {gaveta}
      </div>
    );
  }
  return (
    <div className="agile" onKeyDown={teclas}>
      <div className="agile-cab">
        {agenda ? (
          <>
            <h1 className="sr-only">{t("Agile")}</h1>
            <AoVivo dados={certo} />
            <VisoesDaAgile />
          </>
        ) : (
          <>
            {cab}
            <div className="agile-medida" role="group" aria-label={t("O que as barras medem")}>
              <button type="button" aria-pressed={medida === "quantidade"} onClick={() => setMedida("quantidade")}>{t("Quantidade")}</button>
              <button type="button" aria-pressed={medida === "pontos"} onClick={() => setMedida("pontos")}>{t("Pontos")}</button>
            </div>
            <button type="button" className="agile-todos" disabled={!data} onClick={todosOuNenhum}>
              {algum ? t("Fechar todos") : t("Abrir todos")}
            </button>
          </>
        )}
      </div>

      {agenda ? (
        <>
          {data && (
            <div className="agenda-topo">
              <SprintBarra factory={escolhida} historias={data.historias} nomes={data.factories} />
            </div>
          )}
          <AgendaDaSprint factory={escolhida} />
        </>
      ) : !data ? (
        falhou ? (
          <div className="agile-vazio" role="alert">
            <p>{t("Não foi possível carregar os dados.")}</p>
            <button type="button" className="agile-todos" onClick={tentar}>{t("Tentar de novo")}</button>
          </div>
        ) : (
          // carregando: a mesma geometria do resumo e das factories fechadas
          <div aria-hidden="true">
            <div className="agile-resumo" style={{ height: 92 }} />
            <div className="agile-arvore">
              {Array.from({ length: 7 }, (_, i) => (
                <div key={i} className="agile-factory" style={{ height: 42 }} />
              ))}
            </div>
          </div>
        )
      ) : (
        <>
          <Resumo historias={historias} medida={medida}>
            <SprintBarra factory={escolhida} historias={data.historias} nomes={data.factories} />
          </Resumo>
          <div className="agile-arvore">
            <div className="agile-colunas" aria-hidden="true">
              <span />
              <span>{t("Factory, épico e história")}</span>
              <span>{t(medida === "pontos" ? "Andamento em pontos" : "Andamento")}</span>
              <span>{t("Pontos")}</span>
              <span>{t("Histórias")}</span>
              <span>{t("Datas de {ano}", { ano: anoDe(Date.now()) })}</span>
            </div>
            {filtrada && filtrada.historias.length === 0 && <div className="agile-vazio">{t("Ainda não há histórias em {factory}.", { factory: filtrada.nome })}</div>}
            {q && visiveis.length === 0 && <div className="agile-vazio">{t("Nada com \"{busca}\". Tente uma palavra do título ou a chave, como {exemplo}.", { busca: busca.trim(), exemplo: EXEMPLO })}</div>}
            {visiveis.map((f) => {
              const inteira = todas.find((x) => x.id === f.id)!;
              const abertaAgora = estaAberto(f.id);
              const epicos = contagem(f.epicos, "1 épico", "{n} épicos");
              return (
                <section key={f.id} className="agile-factory" data-aberta={abertaAgora || undefined}>
                  <div className="agile-factory-cab" onClick={() => alterna(f.id)}>
                    <button type="button" className="agile-abre" aria-expanded={abertaAgora} aria-label={`${f.nome}: ${epicos}`}>
                      <Icone d={ICONES.abre} />
                    </button>
                    <span className="agile-factory-nome">
                      <b>{f.nome}</b>
                      <span>
                        {epicos}
                        <span className="agile-nhis"> · {contagem(conta(inteira.historias).n, "1 história", "{n} histórias")}</span>
                        <span className="agile-estreito"> · {textoDoPeriodo(inteira.historias)}</span>
                      </span>
                    </span>
                    <Andamento historias={inteira.historias} medida={medida} />
                  </div>
                  {abertaAgora &&
                    f.grupos.map((g) => (
                      <BlocoDoEpico key={g.id} grupo={g} inteiro={inteira.grupos.find((x) => x.id === g.id)!.historias} aberto={estaAberto(g.id)} alterna={() => alterna(g.id)} medida={medida} q={q} />
                    ))}
                  {abertaAgora && !q && (
                    <button type="button" className="agile-novo" onClick={() => setCriandoEm({ id: f.id, nome: f.nome })}>
                      <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M8 3.5v9M3.5 8h9" />
                      </svg>
                      <span>{t("Novo épico")}</span>
                    </button>
                  )}
                </section>
              );
            })}
          </div>
          {data.avisos.length > 0 && (
            <ul className="agile-avisos">
              {data.avisos.map((a) => (
                <li key={a.tipo}>
                  {a.tipo === "sem-registro"
                    ? t("O registro dos épicos não foi encontrado: todas as tarefas aparecem sem épico.")
                    : contagem(a.n ?? 1, "1 linha do registro de épicos não pôde ser lida.", "{n} linhas do registro de épicos não puderam ser lidas.")}
                </li>
              ))}
            </ul>
          )}
        </>
      )}
      {!agenda && gaveta}
      {criandoEm && (
        <NovoEpico
          aberto
          factory={criandoEm}
          aoFechar={(novo) => {
            setCriandoEm(null);
            if (!novo) return;
            setCriado({ factory: criandoEm.id, ...novo });
            tentar();
          }}
        />
      )}
    </div>
  );
}
