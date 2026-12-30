"use client";
import { useRef, useState, type KeyboardEvent } from "react";
import { dataCurta } from "@/components/format";
import { useIdioma } from "@/components/Idioma";
import { t, traduz } from "@/lib/idioma";

export type ItemSupervisor = {
  ref: string;
  /** número pela ordem de início */
  n: number;
  nome: string;
  estado: { simbolo: string; rotulo: string; cor: string };
  inicio: string | null;
  /** já formatado; nulo não aparece */
  custo: string | null;
};

type Props = {
  /** na ordem de `ordemDosDespachos` */
  itens: ItemSupervisor[];
  atual: ItemSupervisor;
  todos: boolean;
  escolhe: (ref: string) => void;
  verTodos: () => void;
  umPorVez: () => void;
};

/** O seletor da linha dos números e a lista dele (`popover` nativo). Em "Ver todos", o mesmo botão volta a um por vez. */
export function SeletorSupervisor({ itens, atual, todos, escolhe, verTodos, umPorVez }: Props) {
  useIdioma();
  const [aberta, setAberta] = useState(false);
  const botao = useRef<HTMLButtonElement>(null);
  const lista = useRef<HTMLDivElement>(null);
  const total = itens.length;
  const contagem = t("{n} de {total}", { n: atual.n, total });
  const rotuloTodos = t("Todos · {n}", { n: total });
  /** Fecha a lista e devolve o foco ao botão. */
  const fecha = () => {
    lista.current?.hidePopover();
    botao.current?.focus();
  };
  /** A lista fica na camada de cima: o alto sai do botão, e a borda direita é a do conteúdo (`.shell`). */
  const posiciona = () => {
    const el = lista.current!;
    const r = botao.current!.getBoundingClientRect();
    el.style.top = `${r.bottom + 4}px`;
    el.style.right = `${document.documentElement.clientWidth - botao.current!.closest(".shell")!.getBoundingClientRect().right}px`;
    el.style.maxHeight = `${Math.min(360, Math.max(120, window.innerHeight - r.bottom - 12))}px`;
  };
  /** Setas, Home e End andam pela lista, sem dar a volta. */
  const setas = (e: KeyboardEvent<HTMLDivElement>) => {
    const botoes = [...e.currentTarget.querySelectorAll("button")];
    const i = botoes.indexOf(document.activeElement as HTMLButtonElement);
    let proximo: number;
    if (e.key === "ArrowDown") proximo = Math.min(botoes.length - 1, i + 1);
    else if (e.key === "ArrowUp") proximo = Math.max(0, i - 1);
    else if (e.key === "Home") proximo = 0;
    else if (e.key === "End") proximo = botoes.length - 1;
    else return;
    e.preventDefault();
    botoes[proximo]?.focus();
  };
  return (
    <div className="supervisor-lugar">
      <button
        ref={botao}
        type="button"
        className="supervisor-botao"
        data-testid="seletor-supervisor"
        popoverTarget={todos ? undefined : "lista-supervisores"}
        aria-expanded={todos ? undefined : aberta}
        aria-label={todos ? `${t("Mostrar um por vez")} (${rotuloTodos})` : `${t("Trocar de SUPERVISOR")}: ${contagem}, ${atual.nome}`}
        title={todos ? t("Mostrar um por vez") : atual.nome}
        onClick={(e) => {
          if (!todos) return;
          // sem isto o mesmo clique abriria a lista, que volta a ser o alvo do botão ao redesenhar
          e.preventDefault();
          umPorVez();
        }}
      >
        {todos ? (
          <span className="supervisor-contagem">{rotuloTodos}</span>
        ) : (
          <>
            <span className="supervisor-contagem">{t("SUPERVISOR {n} de {total}", { n: atual.n, total })}</span>
            <span aria-hidden="true">▾</span>
          </>
        )}
      </button>
      <div
        ref={lista}
        id="lista-supervisores"
        popover="auto"
        className="supervisor-lista"
        data-testid="lista-supervisores"
        onKeyDown={setas}
        onBeforeToggle={(e) => {
          if (e.newState === "open") posiciona();
        }}
        onToggle={(e) => {
          const abriu = e.newState === "open";
          setAberta(abriu);
          if (abriu) return e.currentTarget.querySelector<HTMLButtonElement>('[aria-current="true"]')?.focus();
          const foco = document.activeElement;
          if (foco === null || foco === document.body || e.currentTarget.contains(foco)) botao.current?.focus();
        }}
      >
        {itens.map((i) => (
          <button
            key={i.ref}
            type="button"
            className="supervisor-item"
            data-testid="supervisor-item"
            aria-current={i.ref === atual.ref ? "true" : undefined}
            onClick={() => {
              fecha();
              escolhe(i.ref);
            }}
          >
            <span className="supervisor-item-nome">{i.nome}</span>
            <span className="supervisor-item-dados">
              <span data-cor={i.estado.cor} className="estado-despacho">
                {i.estado.simbolo && <span aria-hidden="true">{i.estado.simbolo} </span>}
                {traduz(i.estado.rotulo)}
              </span>
              <span>{t("início {quando}", { quando: dataCurta(i.inicio) })}</span>
              {i.custo !== null && <span>{i.custo}</span>}
            </span>
          </button>
        ))}
        <button
          type="button"
          className="supervisor-todos"
          data-testid="ver-todos"
          onClick={() => {
            fecha();
            verTodos();
          }}
        >
          {t("Ver todos ({n})", { n: total })}
        </button>
      </div>
    </div>
  );
}
