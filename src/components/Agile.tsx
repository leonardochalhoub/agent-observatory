"use client";
// A aba Agile: Factory > Épico > História. Só lê `/api/agile`; as contas de factory, de épico, do resumo, da busca e de Pontos são feitas aqui, a partir de `historias`.
import "./epico.css";
import "./agile.css";
import "./muda.css";
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { AoVivo } from "./AoVivo";
import { ComoTrabalhamos, VisoesDaAgile } from "./ComoTrabalhamos";
import { useBatida, useBusca, useLiveCalmo } from "./data";
import { contagem, dataCurta, int } from "./format";
import { useIdioma } from "./Idioma";
import { NovoEpico } from "./NovoEpico";
import { haQuanto } from "@/lib/factories";
import { datas, t, type Chave } from "@/lib/idioma";
import { formatDateTime } from "@/lib/period";
import type { IdColuna } from "@/server/quadro";

interface Pontos { valor: number; origem: "medido" | "estimado"; porque: string | null; etapas: { xs: number; s: number; minutos: number } | null; mudado?: { em: string } }
interface Historia {
  numero: number; chave: string; titulo: string; epico: string | null; factory: string;
  coluna: IdColuna | null; esperaVoce: boolean; bot: string; pontos: Pontos | null; comentarios: number;
  comecouEm: string | null; mexidaEm: string | null; terminadaEm: string | null;
}
interface Epico { chave: string; factory: string; nome: string; objetivo: string; cor: string }
interface Resposta {
  factories: { id: string; nome: string; sigla: string }[];
  epicos: Epico[];
  historias: Historia[];
  avisos: { tipo: "sem-registro" | "linha-ilegivel"; n?: number }[];
}

type Situacao = IdColuna | "cancelada";
type Medida = "quantidade" | "pontos";
type Aberto = Set<string> | "tudo";

const SEM_FACTORY = "sem-factory";
/** A ordem das barras e da legenda. */
export const BARRA: IdColuna[] = ["concluida", "andamento", "esperando", "erro", "planejada"];
export const NOMES: Record<Situacao, Chave> = { concluida: "Concluída", andamento: "Em andamento", esperando: "Esperando", erro: "Com erro", planejada: "Planejada", cancelada: "Cancelada" };
/** Exemplo de chave da busca vazia: é a da própria spec, igual nos três idiomas. */
const EXEMPLO = "obs-249".toUpperCase();
const MARCA = "\u0000";

// ---------- contas ----------

const situacao = (h: Historia): Situacao => h.coluna ?? "cancelada";
const semAcento = (x: string) => x.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const porcento = (parte: number, total: number) => (total ? Math.round((parte * 100) / total) : 0);

export function conta(historias: Historia[]) {
  const zero = (): Record<IdColuna, number> => ({ planejada: 0, andamento: 0, esperando: 0, erro: 0, concluida: 0 });
  const r = { n: 0, pt: 0, q: zero(), pts: zero(), canceladas: 0, voce: 0, sp: 0 };
  for (const h of historias) {
    if (h.coluna === null) {
      r.canceladas++;
      continue;
    }
    const valor = h.pontos?.valor ?? 0;
    if (h.esperaVoce) r.voce++;
    if (!h.pontos) r.sp++;
    r.n++;
    r.pt += valor;
    r.q[h.coluna]++;
    r.pts[h.coluna] += valor;
  }
  return r;
}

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

const anoDe = (ms: number) => formatDateTime(new Date(ms)).slice(6, 10);
/** "dd/mm" no horário de São Paulo; o ano só quando não é o de agora. */
const dia = (ms: number) => datas(formatDateTime(new Date(ms)).slice(0, anoDe(ms) === anoDe(Date.now()) ? 5 : 10));
export function textoDoPeriodo(historias: Historia[]): string {
  const p = periodo(historias);
  if (!p) return t("não começou");
  const de = dia(p[0]);
  const ate = p[1] === null ? t("hoje") : dia(p[1]);
  return de === ate ? de : `${de} → ${ate}`;
}

const ORDEM: Record<IdColuna, number> = { andamento: 0, esperando: 2, erro: 3, planejada: 4, concluida: 5 };
const posicao = (h: Historia) => (h.coluna === null ? 6 : h.esperaVoce ? 1 : ORDEM[h.coluna]);
const quando = (h: Historia) => Date.parse(h.terminadaEm ?? h.mexidaEm ?? "") || 0;
const porEstado = (a: Historia, b: Historia) => posicao(a) - posicao(b) || quando(b) - quando(a);
/** Épico com trabalho andando vem primeiro, depois esperando, por fazer e pronto. */
function peso(historias: Historia[]): number {
  const r = conta(historias);
  return r.q.andamento ? 0 : r.q.esperando ? 1 : r.q.concluida < r.n ? 2 : 3;
}

// ---------- pedaços ----------

const ICONES = { abre: "M6 3.5 10.5 8 6 12.5", busca: "M7 12A5 5 0 1 0 7 2a5 5 0 0 0 0 10z M10.7 10.7 14 14", limpa: "M4 4l8 8M12 4l-8 8" };
export function Icone({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}
function Fala() {
  return (
    <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M2.5 3.5h11v7.5H7.4L4.6 13.4V11H2.5Z" />
    </svg>
  );
}
export function Sinal({ s, lado }: { s: Situacao; lado: number }) {
  const cheio = s === "concluida" || s === "erro";
  return (
    <svg viewBox="0 0 14 14" width={lado} height={lado} aria-hidden="true">
      {cheio ? (
        <>
          <circle cx="7" cy="7" r="6" fill="currentColor" />
          <path d={s === "erro" ? "M5 5l4 4M9 5l-4 4" : "M4.3 7.2 6.2 9.1 9.7 5.2"} fill="none" stroke="var(--color-subtle)" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </>
      ) : (
        <circle cx="7" cy="7" r="5.25" fill="none" stroke="currentColor" strokeWidth="1.5" strokeDasharray={s === "planejada" ? "2.3 1.824" : undefined} />
      )}
      {s === "andamento" && <circle cx="7" cy="7" r="2.6" fill="currentColor" />}
      {s === "esperando" && <path d="M7 1.75a5.25 5.25 0 0 1 0 10.5Z" fill="currentColor" />}
      {s === "cancelada" && <path d="M3.5 10.5 10.5 3.5" stroke="currentColor" strokeWidth="1.5" />}
    </svg>
  );
}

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

function realca(texto: string, q: string): ReactNode {
  const base = semAcento(texto);
  const i = q && base.length === texto.length ? base.indexOf(q) : -1;
  if (i < 0) return texto;
  return (
    <>
      {texto.slice(0, i)}
      <mark>{texto.slice(i, i + q.length)}</mark>
      {texto.slice(i + q.length)}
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

export const iniciais = (nome: string) => {
  const palavras = nome.trim().split(/\s+/);
  return (palavras.length > 1 ? palavras[0]!.charAt(0) + palavras[1]!.charAt(0) : nome.trim().slice(0, 2)).toUpperCase();
};

function PontosDaHistoria({ h }: { h: Historia }) {
  const p = h.pontos;
  if (!p) return <span className="agile-pontos">–</span>;
  const [um, varios]: [Chave, Chave] =
    p.origem === "estimado"
      ? ["1 ponto, estimado", "{n} pontos, estimado"]
      : h.coluna === "concluida"
        ? ["1 ponto, medido", "{n} pontos, medido"]
        : ["1 ponto, medido até agora", "{n} pontos, medido até agora"];
  const frase = contagem(p.valor, um, varios);
  const etapas = p.etapas && t("{s} etapas S e {xs} XS, {m} min em média", { s: int(p.etapas.s), xs: int(p.etapas.xs), m: int(p.etapas.minutos) });
  const mudado = p.mudado && t("mudado por você, {quando}", { quando: dataCurta(p.mudado.em) });
  return (
    <span className="agile-pontos" data-origem={p.origem} title={[frase, mudado, p.porque, etapas].filter(Boolean).join("\n")}>
      {int(p.valor)}
      <span className="sr-only">{frase.slice(int(p.valor).length)}</span>
    </span>
  );
}

export function LinhaDaHistoria({ h, q }: { h: Historia; q: string }) {
  const s = situacao(h);
  const comentarios = contagem(h.comentarios, "1 comentário", "{n} comentários");
  const dica = [h.terminadaEm && t("Fechada em {data}", { data: dataCurta(h.terminadaEm) }), h.mexidaEm && t("Último movimento em {data}", { data: dataCurta(h.mexidaEm) })].filter(Boolean).join("\n");
  return (
    <div className="agile-historia" data-cancelada={h.coluna === null ? true : undefined}>
      <span className="agile-chave">{h.chave}</span>
      <a className="agile-titulo" href={`/tarefas/${h.numero}`}>{realca(h.titulo, q)}</a>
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
          <p>
            {e ? (
              <>
                <span className="agile-chave">{e.chave}</span>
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

function Resumo({ historias, medida }: { historias: Historia[]; medida: Medida }) {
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

export function Agile() {
  useIdioma();
  const params = useSearchParams();
  const aoVivo = useLiveCalmo(30_000);
  // a batida: o registro dos épicos muda sem aviso do servidor, e o "há N min" anda
  const { data, falhou, tentar, certo } = useBusca<Resposta>("/api/agile", aoVivo + useBatida(30_000));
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

  useEffect(() => {
    if (!criado) return;
    const chave = criado.chave || data?.epicos.find((e) => e.factory === criado.factory && e.nome === criado.nome)?.chave;
    // sem a chave, a linha "Ainda sem épico" (que não tem chave) casaria
    if (!chave) return;
    const linha = [...document.querySelectorAll(".agile-epico-linha")].find((el) => el.querySelector("p .agile-chave")?.textContent === chave);
    if (!(linha instanceof HTMLElement)) return;
    linha.tabIndex = -1;
    linha.style.outlineOffset = "-2px";
    linha.focus();
    setCriado(null);
  }, [criado, data]);

  useEffect(() => {
    const novo = new URLSearchParams(window.location.search);
    const poe = (nome: string, valor: string) => (valor ? novo.set(nome, valor) : novo.delete(nome));
    poe("aberto", aberto === "tudo" ? "tudo" : [...aberto].join(","));
    poe("medida", medida === "pontos" ? "pontos" : "");
    poe("q", busca.trim() ? busca : "");
    const texto = novo.toString();
    if (texto === new URLSearchParams(window.location.search).toString()) return;
    window.history.replaceState(null, "", texto ? `${window.location.pathname}?${texto}` : window.location.pathname);
  }, [aberto, medida, busca]);

  const escreve = (valor: string) => {
    setBusca(valor);
    setFechados(new Set());
  };

  const todas = data ? montar(data) : [];
  const filtrada = todas.find((f) => f.id === escolhida);
  // factory sem história não aparece
  const mostradas = (filtrada ? [filtrada] : todas).filter((f) => f.historias.length > 0);
  const visiveis = q ? filtrar(mostradas, q) : mostradas;
  const ids = visiveis.flatMap((f) => [f.id, ...f.grupos.map((g) => g.id)]);
  const estaAberto = (id: string) => (q ? !fechados.has(id) : aberto === "tudo" || aberto.has(id));
  const algum = ids.some(estaAberto);
  const alterna = (id: string) => {
    const troca = (antes: Set<string>) => {
      const novo = new Set(antes);
      if (!novo.delete(id)) novo.add(id);
      return novo;
    };
    if (q) setFechados(troca);
    else setAberto((antes) => troca(antes === "tudo" ? new Set(ids) : antes));
  };
  const todosOuNenhum = () => {
    setFechados(new Set(algum && q ? ids : []));
    if (!q) setAberto(algum ? new Set() : "tudo");
  };

  const historias = mostradas.flatMap((f) => f.historias);
  if (params.get("visao") === "como") return <ComoTrabalhamos />;
  return (
    <div className="agile" onKeyDown={teclas}>
      <div className="agile-cab">
        <h1>{t("Agile")}</h1>
        <AoVivo dados={certo} />
        <VisoesDaAgile />
        <span className="agile-busca">
          <Icone d={ICONES.busca} />
          <input
            ref={campo}
            type="search"
            aria-label={t("Buscar épico ou história")}
            placeholder={t("Buscar épico ou história")}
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
        <div className="agile-medida" role="group" aria-label={t("O que as barras medem")}>
          <button type="button" aria-pressed={medida === "quantidade"} onClick={() => setMedida("quantidade")}>{t("Quantidade")}</button>
          <button type="button" aria-pressed={medida === "pontos"} onClick={() => setMedida("pontos")}>{t("Pontos")}</button>
        </div>
        <button type="button" className="agile-todos" disabled={!data} onClick={todosOuNenhum}>
          {algum ? t("Fechar todos") : t("Abrir todos")}
        </button>
      </div>

      {!data ? (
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
          <Resumo historias={historias} medida={medida} />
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
