"use client";
// A gaveta de um cartão da agenda (304): `<dialog>` nativo com título, dia, início, duração e pauta, e as ações do cartão.
// Só manda ao pai o que o usuário mudou (`Salvar` sem mudança só fecha). Esc fecha e o `onClose` devolve o foco ao cartão, no pai.
import { useEffect, useRef, useState } from "react";
import { diaCurto, diaDaSemana, horaDoDia, minutos } from "./format";
import { montaConvite, nomeDoConvite } from "@/lib/convite";
import { datas, t, type Chave } from "@/lib/idioma";
import { HORA_FINAL, HORA_INICIAL, PASSO, PASSOS_DE_DURACAO, type Campos, type Tipo } from "@/lib/rituais";
import type { Cartao } from "@/server/agile/rituais";

export const NOME: Record<Tipo, Chave> = { Planning: "Planning", Daily: "Daily", Review: "Review", Retrospectiva: "Retrospectiva", Refinamento: "Refinamento" };
/** O modelo de pauta de cada tipo (D3): a chave é o texto em português, como na amostra. Mostra-se só quando `pauta` é `null`. */
export const MODELO: Record<Tipo, Chave> = {
  Planning: "Objetivo da sprint:\n• \n\nO que entra (pela ordem de prioridade):\n• \n\nCapacidade e riscos:\n• \n\nPontos: você dá os seus antes de ver os nossos.",
  Daily: "O que ficou pronto desde ontem:\n• \nO que vem hoje:\n• \nO que está travado e quem destrava:\n• ",
  Review: "Meta da sprint: cumprida? \nDemonstrar:\n• \nFicou de fora e por quê:\n• \nO que o dono achou:\n• ",
  Retrospectiva: "Foi bem:\n• \nAtrapalhou:\n• \nUma melhoria para a próxima sprint (com responsável):\n• \nEstimativas: onde erramos mais?",
  Refinamento: "Histórias a detalhar:\n• \nCritérios de aceite que faltam:\n• \nQuebrar o que passar de 8 pontos:\n• ",
};

const INICIOS = Array.from({ length: (HORA_FINAL - PASSO - HORA_INICIAL) / PASSO + 1 }, (_, i) => HORA_INICIAL + i * PASSO);

interface Props {
  /** o cartão aberto; `null` fecha a gaveta */
  cartao: Cartao | null;
  /** a factory da agenda: entra no identificador do convite */
  factory: string;
  /** a sugestão de Refinamento que ainda não foi aceita: a gaveta põe o foco em Aceitar */
  sugerido: boolean;
  razao: string | null;
  /** os dias úteis da sprint, para o campo Dia */
  uteis: string[];
  /** a última gravação foi recusada por campo fora da regra: a gaveta fica aberta com o aviso */
  erroDeCampos: boolean;
  aoSalvar: (campos: Campos) => void;
  aoAgir: (acao: "cancelar" | "apagar" | "aceitar") => void;
  aoFechar: () => void;
}

/** Gaveta modal de um ritual da sprint, para aceitar a sugestão ou editar título, dia, horário, duração e pauta, e baixar o convite; fechada sem cartão. */
export function RitualGaveta({ cartao, factory, sugerido, razao, uteis, erroDeCampos, aoSalvar, aoAgir, aoFechar }: Props) {
  const caixa = useRef<HTMLDialogElement>(null);
  const tituloRef = useRef<HTMLInputElement>(null);
  const aceitarRef = useRef<HTMLButtonElement>(null);
  const diaRef = useRef<HTMLSelectElement>(null);
  const inicioRef = useRef<HTMLSelectElement>(null);
  const duracaoRef = useRef<HTMLSelectElement>(null);
  const pautaRef = useRef<HTMLTextAreaElement>(null);
  const aberta = cartao !== null;
  // o dia e a hora do último arquivo baixado; o texto sai de `t` a cada desenho
  const [baixado, setBaixado] = useState<{ dia: string; inicio: number } | null>(null);
  const avisoRef = useRef<HTMLDivElement>(null);
  useEffect(() => setBaixado(null), [cartao?.chave]);
  useEffect(() => {
    if (baixado) avisoRef.current?.scrollIntoView({ block: "nearest" });
  }, [baixado]);

  // a gaveta é `<dialog>` nativo: abre como modal e o foco vai a Aceitar (sugestão) ou ao Título
  useEffect(() => {
    const d = caixa.current;
    if (!d) return;
    if (aberta && !d.open) {
      d.showModal();
      (sugerido ? aceitarRef.current : tituloRef.current)?.focus();
    } else if (!aberta && d.open) d.close();
  }, [aberta, sugerido]);

  /** Envia só os campos que mudaram; pauta igual ao modelo volta a ser o modelo (nulo). */
  const salvar = () => {
    if (!cartao || !tituloRef.current || !diaRef.current || !inicioRef.current || !duracaoRef.current || !pautaRef.current) return;
    const campos: Campos = {};
    const titulo = tituloRef.current.value.trim();
    if (titulo !== (cartao.titulo ?? t(NOME[cartao.tipo]))) campos.titulo = titulo;
    if (diaRef.current.value !== cartao.dia) campos.dia = diaRef.current.value;
    if (Number(inicioRef.current.value) !== cartao.inicio) campos.inicio = Number(inicioRef.current.value);
    if (Number(duracaoRef.current.value) !== cartao.duracao) campos.duracao = Number(duracaoRef.current.value);
    // a pauta só vai se mudou; igual ao modelo volta a `null` (o modelo)
    const modelo = t(MODELO[cartao.tipo]);
    const pauta = pautaRef.current.value;
    if (pauta !== (cartao.pauta ?? modelo)) campos.pauta = pauta === modelo ? null : pauta;
    aoSalvar(campos);
  };

  // o arquivo leva o que está na tela, salvo ou não; é montado aqui, sem pedido ao servidor e sem gravar
  /** Monta no navegador o arquivo de convite com o que está na tela, salvo ou não, e o baixa sem gravar nada. */
  const baixarConvite = () => {
    if (!cartao || !tituloRef.current || !diaRef.current || !inicioRef.current || !duracaoRef.current || !pautaRef.current) return;
    const dia = diaRef.current.value;
    const inicio = Number(inicioRef.current.value);
    const texto = montaConvite({
      uid: `${cartao.chave.replace(/@/g, "-")}.${uteis[0]}.${factory}@agent-observatory`,
      titulo: tituloRef.current.value.trim() || t(NOME[cartao.tipo]),
      dia,
      inicio,
      duracao: Number(duracaoRef.current.value),
      pauta: pautaRef.current.value,
      agora: new Date(),
    });
    const url = URL.createObjectURL(new Blob([texto], { type: "text/calendar;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = nomeDoConvite(cartao.tipo, dia);
    // dentro da gaveta: fora do `<dialog>` modal a página está inerte
    caixa.current?.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    setBaixado({ dia, inicio });
  };

  return (
    <dialog ref={caixa} className="agenda-gaveta" aria-labelledby="agenda-gaveta-t" onClose={aoFechar}>
      {cartao && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            salvar();
          }}
        >
          <h2 id="agenda-gaveta-t">{t(sugerido ? "Refinamento (sugerido)" : NOME[cartao.tipo])}</h2>
          {razao && <p className="agenda-razao">{razao}</p>}
          <div className="gaveta-campos">
            <div className="gaveta-campo gaveta-largo">
              <label htmlFor="gaveta-titulo">{t("Título")}</label>
              <input id="gaveta-titulo" ref={tituloRef} type="text" defaultValue={cartao.titulo ?? t(NOME[cartao.tipo])} maxLength={60} />
            </div>
            <div className="gaveta-campo">
              <label htmlFor="gaveta-dia">{t("Dia")}</label>
              <select id="gaveta-dia" ref={diaRef} defaultValue={cartao.dia}>
                {uteis.map((d) => (
                  <option key={d} value={d}>
                    {diaDaSemana(d)} {diaCurto(d)}
                  </option>
                ))}
              </select>
            </div>
            <div className="gaveta-campo">
              <label htmlFor="gaveta-inicio">{t("Início")}</label>
              <select id="gaveta-inicio" ref={inicioRef} defaultValue={cartao.inicio}>
                {INICIOS.map((m) => (
                  <option key={m} value={m}>
                    {horaDoDia(m)}
                  </option>
                ))}
              </select>
            </div>
            <div className="gaveta-campo">
              <label htmlFor="gaveta-duracao">{t("Duração")}</label>
              <select id="gaveta-duracao" ref={duracaoRef} defaultValue={cartao.duracao}>
                {PASSOS_DE_DURACAO.map((m) => (
                  <option key={m} value={m}>
                    {minutos(m)}
                  </option>
                ))}
              </select>
            </div>
            <div className="gaveta-campo gaveta-largo">
              <label htmlFor="gaveta-pauta">{t("Pauta e notas")}</label>
              <textarea id="gaveta-pauta" ref={pautaRef} defaultValue={cartao.pauta ?? t(MODELO[cartao.tipo])} />
            </div>
          </div>
          {erroDeCampos && <p role="alert">{t("Não foi possível gravar. Confira os campos.")}</p>}
          <div className="gaveta-convite">
            <button type="button" onClick={baixarConvite} aria-describedby="gaveta-convite-dica">
              <svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M8 2.5v8 M4.5 7.5 8 11l3.5-3.5 M3 13.5h10" />
              </svg>
              {t("Baixar convite (.ics)")}
            </button>
            <p id="gaveta-convite-dica">{t("Baixa um arquivo de agenda. Nada é enviado.")}</p>
            <div ref={avisoRef} role="status">
              {baixado && (
                <>
                  <svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M3 8.5 6.5 12 13 4.5" />
                  </svg>
                  <span>
                    {t("Convite baixado: {d}, {h} (horário de São Paulo).", {
                      d: `${diaDaSemana(baixado.dia)}, ${datas(baixado.dia.split("-").reverse().join("/"))}`,
                      h: horaDoDia(baixado.inicio),
                    })}
                  </span>
                </>
              )}
            </div>
          </div>
          <div className="agenda-acoes">
            {sugerido && (
              <button ref={aceitarRef} type="button" className="agenda-principal" onClick={() => aoAgir("aceitar")}>
                {t("Aceitar sugestão")}
              </button>
            )}
            <button type="submit" className={sugerido ? undefined : "agenda-principal"}>
              {t("Salvar")}
            </button>
            <button type="button" onClick={() => aoAgir("cancelar")}>
              {t("Cancelar o ritual")}
            </button>
            <button type="button" onClick={() => aoAgir("apagar")}>
              {t("Apagar")}
            </button>
            <button type="button" onClick={() => caixa.current?.close()}>
              {t("Fechar")}
            </button>
          </div>
        </form>
      )}
    </dialog>
  );
}
