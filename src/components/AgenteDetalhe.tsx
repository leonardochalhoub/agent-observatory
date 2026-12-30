"use client";
import "./agentes-rankings.css";
import { useEffect, useId, useRef, type KeyboardEvent, type ReactNode } from "react";
import type { LinhaDoAgente } from "@/server/agentes";
import { rotuloPapel, tokensTotal, valor } from "@/lib/agentes";
import { type Chave, t } from "@/lib/idioma";
import { useIdioma } from "./Idioma";
import { contagem, dateTime, int, minutos, modeloCurto, usd } from "./format";

/** Diálogo com os dados de uma linha do agente. Esc e Fechar fecham; `origem` (o botão que abriu) recebe o foco de volta. */
export function AgenteDetalhe({ linha, origem, onFechar }: { linha: LinhaDoAgente; origem: HTMLElement; onFechar: () => void }) {
  useIdioma();
  const id = useId();
  const caixa = useRef<HTMLElement>(null);

  // o foco vai para o diálogo ao abrir, e volta ao botão de origem quando ele sai da tela
  useEffect(() => {
    caixa.current?.focus();
    return () => origem.focus();
  }, [origem]);

  useEffect(() => {
    /** Fecha o detalhe do agente quando a tecla é Escape. */
    const esc = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") onFechar();
    };
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [onFechar]);

  // diálogo modal: o Tab não sai dele; com um só botão, ele fica no Fechar
  /** Mantém o foco do Tab dentro do diálogo, voltando do último botão ao primeiro e vice-versa. */
  function prende(e: KeyboardEvent<HTMLElement>) {
    if (e.key !== "Tab") return;
    const botoes = Array.from(caixa.current?.querySelectorAll<HTMLElement>("button:not([disabled])") ?? []);
    const primeiro = botoes[0];
    const ultimo = botoes[botoes.length - 1];
    if (!primeiro || !ultimo) return;
    if (e.shiftKey && (document.activeElement === primeiro || document.activeElement === caixa.current)) {
      e.preventDefault();
      ultimo.focus();
    } else if (!e.shiftKey && document.activeElement === ultimo) {
      e.preventDefault();
      primeiro.focus();
    }
  }

  const nunca = linha.chamadas === 0;
  /** Texto para campo sem valor: "nunca chamado" se o agente não tem chamadas, senão "sem dado". */
  const vazio = (): string => (nunca ? t("nunca chamado") : t("sem dado"));
  const nome = linha.semEspecialidade ? t("⚠ sem especialidade") : (linha.especialidade ?? t("sem dado"));
  const tk = linha.tokens;
  const cache = valor(linha, "cache");
  const tempo = linha.tempo;

  const campos: { rotulo: Chave; corpo: ReactNode }[] = [
    { rotulo: "Especialidade" as Chave, corpo: linha.semEspecialidade ? t("falha de registro") : (linha.especialidade ?? t("sem dado")) },
    { rotulo: "Origem", corpo: `${rotuloPapel(linha.papel) ?? t("sem dado")} · ${linha.origem ?? t("sem dado")}` },
    { rotulo: "Chamadas", corpo: int(linha.chamadas) },
    {
      rotulo: "Tarefas",
      corpo: linha.tarefas.length === 0 ? vazio() : <ul className="agente-lista">{linha.tarefas.map((x) => <li key={x.numero}>{`${x.numero} · ${x.titulo}`}</li>)}</ul>,
    },
    {
      rotulo: "Tokens",
      corpo:
        nunca || !tk ? (
          vazio()
        ) : (
          <>
            <span className="numero">{int(tokensTotal(tk))}</span>
            <span className="pequeno">
              {t("entrada · saída · cache")}: {int(tk.input)} · {int(tk.output)} · {int(typeof cache === "number" ? cache : null)}
            </span>
          </>
        ),
    },
    {
      rotulo: "Custo",
      corpo: nunca ? (
        vazio()
      ) : (
        <>
          <span className="numero">{usd(linha.nanoUsd, linha.semPreco)}</span>
          <span className="pequeno">{t("equivalente em API, não cobrança")}</span>
        </>
      ),
    },
    {
      rotulo: "Modelos",
      corpo:
        nunca || linha.modelos.length === 0 ? (
          vazio()
        ) : (
          <span className="modelos">
            {linha.modelos.map((m, i) => (
              <span key={i}>
                {i > 0 && " · "}
                <b>{modeloCurto(m.modelo) ?? m.modelo}</b> {contagem(m.chamadas, "{n} chamada de modelo", "{n} chamadas de modelo")}
              </span>
            ))}
          </span>
        ),
    },
    {
      rotulo: "Temperaturas",
      corpo:
        nunca || linha.temperaturas.length === 0 ? (
          vazio()
        ) : (
          <span>
            {linha.temperaturas.map((x, i) => (
              <span key={i}>
                {i > 0 && " · "}
                {x.temperatura ?? t("sem dado")} · {contagem(x.chamadas, "{n} chamada de modelo", "{n} chamadas de modelo")}
              </span>
            ))}
          </span>
        ),
    },
    {
      rotulo: "Tempo mediano",
      corpo:
        nunca || !tempo ? (
          vazio()
        ) : (
          <>
            <span className="numero">{minutos(tempo.mediana / 60)}</span>
            <span className="pequeno">
              {tempo.p90 !== null && tempo.p99 !== null ? (
                <>
                  {t("p90")} {minutos(tempo.p90 / 60)} · {t("p99")} {minutos(tempo.p99 / 60)} · {contagem(tempo.casos, "{n} caso", "{n} casos")}
                </>
              ) : (
                <>
                  {t("maior")} {minutos(tempo.maior / 60)} · {contagem(tempo.casos, "{n} caso", "{n} casos")}
                </>
              )}
            </span>
          </>
        ),
    },
    { rotulo: "Última vez", corpo: nunca ? t("nunca chamado") : dateTime(linha.ultimaVez) },
    { rotulo: "Projeto", corpo: linha.projetos.length === 0 ? vazio() : linha.projetos.join(" · ") },
    { rotulo: "Factory", corpo: linha.factories.length === 0 ? vazio() : linha.factories.join(" · ") },
  ];

  return (
    <div className="agente-fundo">
      <section ref={caixa} role="dialog" aria-modal="true" aria-labelledby={`${id}-titulo`} tabIndex={-1} className="agente-detalhe" onKeyDown={prende}>
        <div className="agente-detalhe-cab">
          <h2 id={`${id}-titulo`}>{t("Detalhe do agente {nome}", { nome })}</h2>
          <button type="button" className="agente-fechar" onClick={onFechar}>
            {t("Fechar")}
          </button>
        </div>
        <dl className="agente-campos">
          {campos.map((c) => (
            <div key={c.rotulo}>
              <dt>{t(c.rotulo)}</dt>
              <dd>{c.corpo}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}
