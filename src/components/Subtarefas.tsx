"use client";
// A região "Subtarefas" da gaveta da história. Lê e grava por `/api/agile/subtarefas`; o nome de quem faz vem de
// `/api/agile/pessoas`, pelo número. Os pontos daqui não entram na conta da história nem do épico.
import "./pessoas.css";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { useBusca } from "./data";
import { contagem, int, tk } from "./format";
import { useIdioma } from "./Idioma";
import { iniciais, NOMES, Sinal } from "./agile-pecas";
import { VALORES, type Escala } from "@/lib/escala-pontos";
import { datas, t } from "@/lib/idioma";
import { formatDateTime } from "@/lib/period";
import type { Pessoa } from "@/server/agile/pessoas";
import type { Situacao, Subtarefa } from "@/server/agile/subtarefas";

const SITUACOES: Situacao[] = ["planejada", "andamento", "concluida"];

/** O corpo vai só no POST; sem rede dá `null`. */
export async function manda(url: string, corpo: Record<string, unknown>): Promise<Response | null> {
  try {
    return await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(corpo) });
  } catch {
    return null;
  }
}

/** Ícone de lápis. */
export function Lapis() {
  return (
    <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M11 2.5 13.5 5 6 12.5l-3 .5.5-3z" />
    </svg>
  );
}

/** Prazo da subtarefa, com alerta quando venceu; sem prazo, diz isso. */
function Prazo({ s }: { s: Subtarefa }) {
  if (!s.prazo) return <span>{t("sem prazo")}</span>;
  const [ano, mes, dia] = s.prazo.split("-");
  const hoje = formatDateTime(new Date()).slice(0, 10);
  const anoDeHoje = hoje.slice(6);
  const vencida = s.situacao !== "concluida" && s.prazo < `${anoDeHoje}-${hoje.slice(3, 5)}-${hoje.slice(0, 2)}`;
  if (!vencida) return <span>{t("prazo {d}", { d: datas(`${dia}/${mes}/${ano}`) })}</span>;
  return (
    <span className="sub-venceu">
      <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M8 2.5 14.5 13.5h-13z M8 6.5v3 M8 11.6v.1" />
      </svg>
      {t("Venceu {d}", { d: datas(ano === anoDeHoje ? `${dia}/${mes}` : `${dia}/${mes}/${ano}`) })}
    </span>
  );
}

/** Quem faz: sem a lista de pessoas, quem está atribuído é "sem dado", nunca "sem pessoa". */
function Quem({ id, pessoas }: { id: number | null; pessoas: Pessoa[] | null }) {
  if (id === null) return <span>{t("sem pessoa")}</span>;
  const p = pessoas?.find((x) => x.id === id);
  if (!p) return <span>{t("sem dado")}</span>;
  return (
    <span className="sub-quem">
      <span className="agile-bot" aria-hidden="true">{iniciais(p.nome)}</span>
      {p.nome.split(/\s+/)[0]}
    </span>
  );
}

interface PropsDoForm {
  historia: number;
  sub: Subtarefa | null;
  escala: Escala | undefined;
  pessoas: Pessoa[] | null;
  reler: () => void;
  fechar: () => void;
}

/** Formulário para criar ou editar uma subtarefa; o nome é obrigatório. */
function Formulario({ historia, sub, escala, pessoas, reler, fechar }: PropsDoForm) {
  const uid = useId();
  const [nome, setNome] = useState(sub?.nome ?? "");
  const [prazo, setPrazo] = useState(sub?.prazo ?? "");
  const [pontos, setPontos] = useState(sub?.pontos?.toString() ?? "");
  const [situacao, setSituacao] = useState<Situacao>(sub?.situacao ?? "planejada");
  const [pessoa, setPessoa] = useState(sub?.pessoa?.toString() ?? "");
  const [vazio, setVazio] = useState(false);
  const [falhou, setFalhou] = useState(false);
  const campo = useRef<HTMLInputElement>(null);
  const gravando = useRef(false);
  const esc: Escala = sub?.escala ?? escala ?? "fib";

  useEffect(() => campo.current?.focus(), []);

  /** Valida e grava a subtarefa; um pedido por vez, e falha é avisada. */
  const grava = async (ev: FormEvent) => {
    ev.preventDefault();
    if (gravando.current) return;
    const limpo = nome.trim();
    setFalhou(false);
    setVazio(!limpo);
    if (!limpo) return campo.current?.focus();
    gravando.current = true;
    const dados = {
      nome: limpo,
      prazo: prazo || null,
      pontos: pontos ? Number(pontos) : null,
      escala: pontos ? esc : null,
      situacao,
      pessoa: pessoa ? Number(pessoa) : null,
    };
    const r = await manda("/api/agile/subtarefas", sub ? { acao: "mudar", id: sub.id, ...dados } : { acao: "criar", historia, ...dados });
    gravando.current = false;
    reler();
    if (r?.ok) fechar();
    else setFalhou(true);
  };

  return (
    <form className="sub-form" onSubmit={grava} noValidate aria-labelledby={`${uid}-t`}>
      <h4 id={`${uid}-t`}>{sub ? t("Editar subtarefa") : t("Nova subtarefa")}</h4>
      <div className="sub-campo sub-inteiro">
        <label htmlFor={`${uid}-n`}>{t("Nome")}</label>
        <input ref={campo} id={`${uid}-n`} maxLength={120} autoComplete="off" value={nome} aria-invalid={vazio || undefined} aria-describedby={vazio ? `${uid}-e` : undefined} onChange={(e) => setNome(e.target.value)} />
        {vazio && <span className="gente-erro" id={`${uid}-e`} role="alert">{t("Escreva o nome da subtarefa.")}</span>}
      </div>
      <div className="sub-campo">
        <label htmlFor={`${uid}-d`}>{t("Prazo final")}</label>
        <input id={`${uid}-d`} type="date" value={prazo} onChange={(e) => setPrazo(e.target.value)} />
      </div>
      <div className="sub-campo">
        <label htmlFor={`${uid}-p`}>{t("Pontos")}</label>
        <select id={`${uid}-p`} value={pontos} onChange={(e) => setPontos(e.target.value)}>
          <option value="">{t("sem pontos")}</option>
          {VALORES[esc].map((v) => (
            <option key={v} value={v}>{int(v)}</option>
          ))}
        </select>
      </div>
      <div className="sub-campo">
        <label htmlFor={`${uid}-s`}>{t("Situação")}</label>
        <select id={`${uid}-s`} value={situacao} onChange={(e) => setSituacao(e.target.value as Situacao)}>
          {SITUACOES.map((s) => (
            <option key={s} value={s}>{t(NOMES[s])}</option>
          ))}
        </select>
      </div>
      <div className="sub-campo">
        <label htmlFor={`${uid}-q`}>{tk("Pessoa")}</label>
        <select id={`${uid}-q`} value={pessoa} onChange={(e) => setPessoa(e.target.value)}>
          <option value="">{t("sem pessoa")}</option>
          {/* quem já está atribuído não some da lista quando o cadastro não foi lido */}
          {pessoa && !pessoas?.some((p) => String(p.id) === pessoa) && <option value={pessoa}>{t("sem dado")}</option>}
          {pessoas?.map((p) => (
            <option key={p.id} value={p.id}>{p.nome}</option>
          ))}
        </select>
      </div>
      {falhou && <p className="gente-erro sub-inteiro" role="alert">{t("Não foi possível gravar. A tela foi atualizada.")}</p>}
      <div className="sub-pe sub-inteiro">
        <button type="button" className="gente-botao" onClick={fechar}>{t("Cancelar")}</button>
        <button type="submit" className="gente-botao gente-forte">{sub ? t("Salvar") : t("Adicionar")}</button>
      </div>
    </form>
  );
}

/** Subtarefas de uma história: contagem, pontos e lista; mostra erro ou "ainda não tem". */
export function Subtarefas({ numero, pontos, escala }: { numero: number; pontos: number | null; escala: Escala | undefined }) {
  useIdioma();
  const uid = useId();
  const subtarefas = useBusca<{ subtarefas: Subtarefa[] }>(`/api/agile/subtarefas?historia=${numero}`);
  const cadastro = useBusca<{ pessoas: Pessoa[] }>("/api/agile/pessoas");
  // o formulário aberto (o número da subtarefa, ou "nova") e quem recebe o foco quando ele fecha
  const [aberto, setAberto] = useState<number | "nova" | null>(null);
  const [voltar, setVoltar] = useState<number | "nova" | null>(null);
  const regiao = useRef<HTMLElement>(null);

  useEffect(() => {
    if (voltar === null) return;
    regiao.current?.querySelector<HTMLElement>(`[data-foco="${voltar}"]`)?.focus();
    setVoltar(null);
  }, [voltar]);

  const lista = subtarefas.data?.subtarefas ?? null;
  const pessoas = cadastro.data?.pessoas ?? null;
  const comPontos = lista?.filter((s) => s.pontos !== null) ?? [];
  const soma = comPontos.reduce((a, s) => a + s.pontos!, 0);
  const semPontos = (lista?.length ?? 0) - comPontos.length;
  const concluidas = lista?.filter((s) => s.situacao === "concluida").length ?? 0;
  /** Pede de novo subtarefas e pessoas. */
  const reler = () => {
    subtarefas.tentar();
    cadastro.tentar();
  };
  /** Fecha o formulário e marca para onde volta o foco. */
  const fechar = () => {
    setVoltar(aberto);
    setAberto(null);
  };
  /** Formulário de uma subtarefa existente ou nova. */
  const formulario = (sub: Subtarefa | null) => <Formulario key={sub?.id ?? "nova"} historia={numero} sub={sub} escala={escala} pessoas={pessoas} reler={reler} fechar={fechar} />;

  return (
    <section ref={regiao} className="sec subtarefas" aria-labelledby={`${uid}-t`}>
      <h3 id={`${uid}-t`}>{t("Subtarefas")}</h3>
      {!lista ? (
        subtarefas.falhou && (
          <div role="alert">
            <p>{t("Não foi possível carregar os dados.")}</p>
            <button type="button" className="gente-botao" onClick={subtarefas.tentar}>{t("Tentar de novo")}</button>
          </div>
        )
      ) : (
        <>
          {lista.length === 0 ? (
            <p>{t("Esta história ainda não tem subtarefas.")}</p>
          ) : (
            <>
              <p className="sub-conta">
                {`${contagem(lista.length, "1 subtarefa", "{n} subtarefas")} · ${concluidas === 0 ? t("nenhuma concluída") : contagem(concluidas, "1 concluída", "{n} concluídas")}`}
              </p>
              {comPontos.length > 0 && (
                <p>
                  {semPontos
                    ? t("Subtarefas: {s} ({k} sem pontos).", { s: contagem(soma, "1 ponto", "{n} pontos"), k: int(semPontos) })
                    : t("Subtarefas: {s}.", { s: contagem(soma, "1 ponto", "{n} pontos") })}
                </p>
              )}
              <p>{t("Quem conta é a história: {h}.", { h: pontos === null ? t("sem pontos") : contagem(pontos, "1 ponto", "{n} pontos") })}</p>
              <ul className="sub-lista">
                {lista.map((s) => (
                  <li key={s.id}>
                    {aberto === s.id ? (
                      formulario(s)
                    ) : (
                      <>
                        <span className="sub-sinal" data-situacao={s.situacao}>
                          <Sinal s={s.situacao} lado={14} />
                        </span>
                        <span className="sub-nome">{s.nome}</span>
                        <button type="button" className="sub-lapis" data-foco={s.id} aria-label={t("Editar subtarefa {nome}", { nome: s.nome })} onClick={() => setAberto(s.id)}>
                          <Lapis />
                          <span className="sub-rotulo">{t("Editar")}</span>
                        </button>
                        <span className="sub-dados">
                          <span data-situacao={s.situacao}>{t(NOMES[s.situacao])}</span>
                          <Prazo s={s} />
                          <span>{s.pontos === null ? t("sem pontos") : contagem(s.pontos, "1 ponto", "{n} pontos")}</span>
                          <Quem id={s.pessoa} pessoas={pessoas} />
                        </span>
                      </>
                    )}
                  </li>
                ))}
              </ul>
            </>
          )}
          {aberto === "nova" ? (
            formulario(null)
          ) : (
            <button type="button" className="gente-botao sub-adiciona" data-foco="nova" onClick={() => setAberto("nova")}>{t("Adicionar subtarefa")}</button>
          )}
        </>
      )}
    </section>
  );
}
