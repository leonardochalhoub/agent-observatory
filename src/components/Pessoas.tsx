"use client";
// A visão "Pessoas" da aba Agile: quem faz o trabalho. Nome, papel e contato só trafegam no corpo do POST e nas
// respostas de `/api/agile/pessoas`: nada vai ao endereço, ao console nem ao armazenamento do navegador.
import "./pessoas.css";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useBusca } from "./data";
import { contagem, int } from "./format";
import { useIdioma } from "./Idioma";
import { iniciais } from "./agile-pecas";
import { Lapis, manda } from "./Subtarefas";
import { t, type Chave } from "@/lib/idioma";
import type { Pessoa } from "@/server/agile/pessoas";
import type { Subtarefa } from "@/server/agile/subtarefas";

const ROTA = "/api/agile/pessoas";

/** O que a confirmação de apagar precisa da árvore: a chave e o título de cada história. */
type Arvore = { historias: { numero: number; chave: string; titulo: string }[] };
type Ficam = { id: number; historia: number; nome: string }[];

/** Diálogo para criar ou editar uma pessoa; nome e papel são obrigatórios, e falha é avisada. */
function Lateral({ pessoa, reler, fechou }: { pessoa: Pessoa | null; reler: () => void; fechou: () => void }) {
  const [nome, setNome] = useState(pessoa?.nome ?? "");
  const [papel, setPapel] = useState(pessoa?.papel ?? "");
  const [contato, setContato] = useState(pessoa?.contato ?? "");
  // o cadastro como estava ao abrir: o servidor recusa a gravação se outra já mudou algum desses campos
  const [aberto] = useState(pessoa ? { nome: pessoa.nome, papel: pessoa.papel, contato: pessoa.contato } : null);
  const [tentou, setTentou] = useState(false);
  const [falhou, setFalhou] = useState(false);
  const dialogo = useRef<HTMLDialogElement>(null);
  const campoNome = useRef<HTMLInputElement>(null);
  const campoPapel = useRef<HTMLInputElement>(null);
  const gravando = useRef(false);
  const semNome = tentou && !nome.trim();
  const semPapel = tentou && !papel.trim();

  useEffect(() => {
    if (!dialogo.current?.open) dialogo.current?.showModal();
    campoNome.current?.focus();
  }, []);

  /** Valida e grava a pessoa; fecha só se o servidor aceitar. */
  const grava = async (ev: FormEvent) => {
    ev.preventDefault();
    if (gravando.current) return;
    setTentou(true);
    setFalhou(false);
    if (!nome.trim()) return campoNome.current?.focus();
    if (!papel.trim()) return campoPapel.current?.focus();
    gravando.current = true;
    const dados = { nome: nome.trim(), papel: papel.trim(), contato: contato.trim() || null };
    const r = await manda(ROTA, pessoa ? { acao: "mudar", id: pessoa.id, esperado: aberto, ...dados } : { acao: "criar", ...dados });
    gravando.current = false;
    reler();
    if (r?.ok) dialogo.current?.close();
    else setFalhou(true);
  };

  /** Campo com rótulo e a mensagem de falta. */
  const campo = (id: string, rotulo: Chave, valor: string, muda: (v: string) => void, falta: boolean, erro: Chave, ref: typeof campoNome) => (
    <>
      <label className="rotulo" htmlFor={id}>{t(rotulo)}</label>
      <input ref={ref} id={id} maxLength={70} autoComplete="off" value={valor} aria-invalid={falta || undefined} aria-describedby={falta ? `${id}-erro` : undefined} onChange={(e) => muda(e.target.value)} />
      {falta && <div className="erro" id={`${id}-erro`}>{t(erro)}</div>}
    </>
  );

  return (
    <dialog ref={dialogo} className="agile-dialogo gente-lateral" aria-labelledby="gente-t" onClose={fechou}>
      <form onSubmit={grava} noValidate>
        <h2 id="gente-t">{pessoa ? t("Editar pessoa") : t("Nova pessoa")}</h2>
        {campo("gente-nome", "Nome", nome, setNome, semNome, "Escreva o nome.", campoNome)}
        {campo("gente-papel", "Papel", papel, setPapel, semPapel, "Escreva o papel.", campoPapel)}
        <label className="rotulo" htmlFor="gente-contato">{t("Contato (opcional)")}</label>
        <input id="gente-contato" maxLength={200} autoComplete="off" aria-describedby="gente-dica" value={contato} onChange={(e) => setContato(e.target.value)} />
        <div className="gente-dica" id="gente-dica">{t("E-mail ou telefone. Fica só neste computador.")}</div>
        {(semNome || semPapel) && <div className="erro" role="alert">{t("Não foi possível salvar. Confira os campos marcados.")}</div>}
        {falhou && !semNome && !semPapel && <div className="erro" role="alert">{t("Não foi possível gravar. A tela foi atualizada.")}</div>}
        <div className="pe">
          <button type="button" onClick={() => dialogo.current?.close()}>{t("Cancelar")}</button>
          <button type="submit">{t("Salvar")}</button>
        </div>
      </form>
    </dialog>
  );
}

/** Diálogo de confirmação para apagar uma pessoa, listando as subtarefas que ficam sem ela. */
function Confirma({ pessoa, ficam, dados, reler, fechou }: { pessoa: Pessoa; ficam: Ficam; dados: Arvore | null; reler: () => void; fechou: () => void }) {
  const [falhou, setFalhou] = useState(false);
  const dialogo = useRef<HTMLDialogElement>(null);
  const cancela = useRef<HTMLButtonElement>(null);
  const gravando = useRef(false);

  useEffect(() => {
    if (!dialogo.current?.open) dialogo.current?.showModal();
    cancela.current?.focus();
  }, []);

  /** Apaga a pessoa com a confirmação; um pedido por vez. */
  const apaga = async () => {
    if (gravando.current) return;
    gravando.current = true;
    setFalhou(false);
    const r = await manda(ROTA, { acao: "apagar", id: pessoa.id, confirmar: true });
    gravando.current = false;
    reler();
    if (r?.ok) dialogo.current?.close();
    else setFalhou(true);
  };

  return (
    <dialog ref={dialogo} className="agile-dialogo" role="alertdialog" aria-labelledby="gente-apaga-t" onClose={fechou}>
      <h2 id="gente-apaga-t">{t("Apagar {nome}?", { nome: pessoa.nome })}</h2>
      <p>{t("O nome e o contato saem do arquivo. Não dá para desfazer.")}</p>
      {ficam.length === 0 ? (
        <p>{t("Nenhuma subtarefa fica sem pessoa.")}</p>
      ) : (
        <>
          <p>{t("Estas subtarefas ficam sem pessoa:")}</p>
          <ul className="gente-ficam">
            {ficam.map((s) => {
              const h = dados?.historias.find((x) => x.numero === s.historia);
              return (
                <li key={s.id}>
                  <span>{s.nome}</span>
                  <small>{h ? `${h.chave} ${h.titulo}` : t("OBS-{n}", { n: s.historia })}</small>
                </li>
              );
            })}
          </ul>
        </>
      )}
      {falhou && <div className="erro" role="alert">{t("Não foi possível gravar. A tela foi atualizada.")}</div>}
      <div className="pe">
        <button ref={cancela} type="button" onClick={() => dialogo.current?.close()}>{t("Cancelar")}</button>
        <button type="button" className="gente-apaga" onClick={apaga}>
          {ficam.length ? t("Apagar e deixar {n} sem pessoa", { n: int(ficam.length) }) : t("Apagar pessoa")}
        </button>
      </div>
    </dialog>
  );
}

/** Visão Pessoas do Agile: lista, cadastro e exclusão; mostra erro ou "Nenhuma pessoa ainda". */
export function Pessoas({ cab, dados }: { cab: ReactNode; dados: Arvore | null }) {
  useIdioma();
  const cadastro = useBusca<{ pessoas: Pessoa[] }>(ROTA);
  const subtarefas = useBusca<{ subtarefas: Subtarefa[] }>("/api/agile/subtarefas");
  const [editando, setEditando] = useState<{ pessoa: Pessoa | null } | null>(null);
  const [apagando, setApagando] = useState<{ pessoa: Pessoa; ficam: Ficam } | null>(null);
  const [falhou, setFalhou] = useState(false);
  const abriu = useRef<HTMLButtonElement | null>(null);
  const adiciona = useRef<HTMLButtonElement>(null);
  const pedindo = useRef(false);

  const pessoas = cadastro.data?.pessoas ?? null;
  const subs = subtarefas.data?.subtarefas ?? null;
  /** Pede de novo pessoas e subtarefas. */
  const reler = () => {
    cadastro.tentar();
    subtarefas.tentar();
  };
  /** Fecha o diálogo e devolve o foco a quem o abriu, ou ao botão de adicionar. */
  const fechou = () => {
    setEditando(null);
    setApagando(null);
    // quem abriu pode ter saído junto com a pessoa apagada
    const volta = abriu.current?.isConnected ? abriu.current : adiciona.current;
    volta?.focus();
  };
  // a linha apagada só sai quando a lista nova chega: se o foco estava nela, ele vai para "Adicionar pessoa"
  useEffect(() => {
    if (abriu.current && !abriu.current.isConnected) {
      abriu.current = null;
      if (document.activeElement === document.body) adiciona.current?.focus();
    }
  }, [pessoas]);

  /** Sem `confirmar`, o servidor só responde quem ficaria sem pessoa. */
  const pergunta = async (pessoa: Pessoa, botao: HTMLButtonElement) => {
    if (pedindo.current) return;
    pedindo.current = true;
    abriu.current = botao;
    setFalhou(false);
    const r = await manda(ROTA, { acao: "apagar", id: pessoa.id });
    const resposta = r?.status === 409 ? ((await r.json().catch(() => null)) as { subtarefas: Ficam } | null) : null;
    pedindo.current = false;
    if (resposta) return setApagando({ pessoa, ficam: resposta.subtarefas });
    setFalhou(true);
    reler();
  };

  /** Quantas subtarefas a pessoa tem. */
  const quantas = (id: number) => {
    const n = subs!.filter((s) => s.pessoa === id).length;
    return n === 0 ? t("nenhuma subtarefa") : contagem(n, "1 subtarefa", "{n} subtarefas");
  };

  return (
    <>
      <div className="agile-cab">{cab}</div>
      <section className="gente">
        <div className="gente-topo">
          <h2>{t("Pessoas")}</h2>
          <p>
            <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M4 7.5h8v6H4z M5.5 7.5V5.2a2.5 2.5 0 0 1 5 0v2.3" />
            </svg>
            {t("Fica só neste computador")}
          </p>
          <button
            ref={adiciona}
            type="button"
            className="gente-botao gente-forte"
            onClick={(ev) => {
              abriu.current = ev.currentTarget;
              setEditando({ pessoa: null });
            }}
          >
            {t("Adicionar pessoa")}
          </button>
        </div>
        {falhou && <p className="gente-erro" role="alert">{t("Não foi possível gravar. A tela foi atualizada.")}</p>}
        {!pessoas || !subs ? (
          (cadastro.falhou || subtarefas.falhou) && (
            <div className="agile-vazio" role="alert">
              <p>{t("Não foi possível carregar os dados.")}</p>
              <button type="button" className="gente-botao" onClick={reler}>{t("Tentar de novo")}</button>
            </div>
          )
        ) : pessoas.length === 0 ? (
          <div className="agile-vazio">
            <p><b>{t("Nenhuma pessoa ainda")}</b></p>
            <p>{t("Cadastre quem faz o trabalho para dar um nome a cada subtarefa. O contato é opcional.")}</p>
          </div>
        ) : (
          <ul className="gente-lista" aria-label={t("Pessoas")}>
            {pessoas.map((p) => (
              <li key={p.id}>
                <span className="gente-iniciais" aria-hidden="true">{iniciais(p.nome)}</span>
                <span className="gente-quem">
                  <b>{p.nome}</b>
                  <span>{p.papel}</span>
                </span>
                <span className="gente-contato" data-falta={p.contato === null || undefined}>{p.contato ?? t("sem contato")}</span>
                <span className="gente-conta">{quantas(p.id)}</span>
                <span className="gente-acoes">
                  <button
                    type="button"
                    className="gente-botao"
                    aria-label={t("Editar {nome}", { nome: p.nome })}
                    onClick={(ev) => {
                      abriu.current = ev.currentTarget;
                      setEditando({ pessoa: p });
                    }}
                  >
                    <Lapis />
                    {t("Editar")}
                  </button>
                  <button type="button" className="gente-botao" aria-label={t("Apagar {nome}", { nome: p.nome })} onClick={(ev) => pergunta(p, ev.currentTarget)}>{t("Apagar")}</button>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
      {editando && <Lateral pessoa={editando.pessoa} reler={reler} fechou={fechou} />}
      {apagando && <Confirma pessoa={apagando.pessoa} ficam={apagando.ficam} dados={dados} reler={reler} fechou={fechou} />}
    </>
  );
}
