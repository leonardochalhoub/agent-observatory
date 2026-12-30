import { type KeyboardEvent, type ReactNode, useEffect, useRef } from "react";
import type { Metric } from "@/server/metrics";
import { largura, maiores } from "@/lib/barras";
import { fatia } from "@/lib/dias";
import { t } from "@/lib/idioma";
import { dolar, int } from "./format";
import { Num, type Source } from "./Provenance";
import "./barras.css";

type Linha = { key: string; metric: Metric };
type Nota = { href: string; texto: string };
type Props = {
  id: string;
  titulo: string;
  /** "modelos" ou "projetos": só vai no título da soma de "Outros" */
  plural: string;
  linhas: Linha[];
  /** custo do período inteiro, a base da fatia de cada linha */
  total: number | null;
  /** o nome que a pessoa lê (o técnico vai no title) */
  nome: (k: string) => string;
  /** o que vai no title, quando a chave não serve como está */
  dica?: (k: string) => string;
  /** sem ela, o número é só texto: não há fonte para abrir */
  source?: (k: string) => Source;
  /** a lista já vem na ordem da tela, inteira (sem "Outros"), e a linha desta chave, a última, ganha um filete */
  fixa?: string;
  /** a frase embaixo da barra da linha `fixa`, com o link de onde ela vem */
  notaFixa?: Nota;
  /** a lista inteira está aberta na faixa; o pai guarda qual, uma por vez */
  aberta: boolean;
  muda: (aberta: boolean) => void;
  /** a tabela inteira, que vai na faixa embaixo dos cartões */
  children: ReactNode;
};

/** Uma barra: nome à esquerda; valor e fatia à direita; a trilha embaixo, com a barra proporcional à maior. A trilha é `aria-hidden`: o valor já está escrito. */
function Item({ nome, title, classe, nano, missing, maior, total, valor, nota }: { nome: string; title?: string; classe?: string; nano: number | null; missing: number; maior: number; total: number | null; valor: ReactNode; nota?: Nota }) {
  const parte = nano === null || total === null ? null : fatia(nano, total);
  return (
    <li data-barra className={classe}>
      <div className="barras-topo">
        <strong className="barras-nome" style={{ fontWeight: 600 }} title={title}>{nome}</strong>{" "}
        <span className="barras-valor" style={{ fontWeight: 400 }}>
          {nano !== null && missing > 0 && (
            <>
              <span className="muted" title={t(missing === 1 ? "falta o custo de {n} chamada" : "falta o custo de {n} chamadas", { n: int(missing) })}>{t("parcial")}</span>{" "}
            </>
          )}
          {nano === null ? <span>{t("custo não calculado")}</span> : valor}
          {parte && (
            <span className="muted">
              {" · "}
              <span data-testid="finops-fatia">{parte}</span>
            </span>
          )}
        </span>
      </div>
      <div className="barras-trilha" data-trilha aria-hidden="true">
        <span className="barras-barra" style={{ width: `${largura(nano, maior)}%` }} />
      </div>
      {nota && (
        <div className="barras-nota">
          <span>{nota.texto}</span>
          <a href={nota.href}>{t("Ver de onde vem")}</a>
        </div>
      )}
    </li>
  );
}

/** Um card de barras: as 5 maiores por custo, "Outros" com a soma do resto (a partir de 7 linhas; com `fixa`, todas) e o botão que abre a tabela numa faixa logo depois do card. Sem linhas, diz isso. */
export function Barras({ id, titulo, plural, linhas, total, nome, dica, source, fixa, notaFixa, aberta, muda, children }: Props) {
  const { itens, outros } = fixa === undefined ? maiores(linhas) : { itens: linhas, outros: null };
  // a escala é a maior entre as barras e "Outros", para que nenhuma passe da trilha
  const maior = Math.max(0, ...itens.map((l) => l.metric.nanoUsd ?? 0), outros?.nanoUsd ?? 0);
  const temFaixa = aberta && linhas.length > 0;
  const botao = useRef<HTMLButtonElement>(null);
  const cabeca = useRef<HTMLHeadingElement>(null);
  // só o clique rola até a faixa: a faixa que volta com outro período não puxa a página
  const rolar = useRef(false);
  useEffect(() => {
    if (!temFaixa || !rolar.current) return;
    rolar.current = false;
    cabeca.current?.scrollIntoView({ block: "start", behavior: "instant" });
  }, [temFaixa]);
  /** Fecha a faixa aberta e devolve o foco ao botão que a abriu. */
  const fecha = () => {
    muda(false);
    botao.current?.focus();
  };
  /** Fecha a faixa com a tecla Escape, se ela estiver à mostra. */
  const esc = (e: KeyboardEvent) => {
    if (e.key === "Escape" && temFaixa) fecha();
  };
  const fechar = (
    <button type="button" className="barras-botao" onClick={fecha}>
      {t("Fechar")}
    </button>
  );
  return (
    <>
      <section className={fixa === undefined ? "card" : "card barras-fabrica"} data-testid={id}>
        <h2>{titulo}</h2>
        {linhas.length === 0 ? (
          <p className="muted">{t("Nenhuma execução neste período.")}</p>
        ) : (
          <>
            <ul className="barras">
              {itens.map((l) => (
                <Item
                  key={l.key}
                  classe={l.key === fixa ? "barras-fixa" : undefined}
                  nome={nome(l.key)}
                  // com `fixa`, a chave é um código interno: não vira dica
                  title={fixa === undefined ? (dica?.(l.key) ?? l.key) || undefined : undefined}
                  nota={l.key === fixa ? notaFixa : undefined}
                  nano={l.metric.nanoUsd}
                  missing={l.metric.missing}
                  maior={maior}
                  total={total}
                  valor={l.metric.nanoUsd === null ? null : source ? <Num text={`≈ ${dolar(l.metric.nanoUsd / 1e9)}`} src={{ ...source(l.key), field: "usd" }} field="usd" /> : <span>≈ {dolar(l.metric.nanoUsd / 1e9)}</span>}
                />
              ))}
              {outros && (
                <Item
                  key="outros"
                  classe="barras-outros"
                  nome={t("Outros ({n})", { n: outros.n })}
                  title={t(plural === "modelos" ? "soma de {n} modelos; veja cada um em Ver todos" : "soma de {n} projetos; veja cada um em Ver todos", { n: outros.n })}
                  nano={outros.nanoUsd}
                  missing={outros.missing}
                  maior={maior}
                  total={total}
                  valor={outros.nanoUsd === null ? null : <span>≈ {dolar(outros.nanoUsd / 1e9)}</span>}
                />
              )}
            </ul>
            <button
              ref={botao}
              type="button"
              className="barras-botao"
              aria-expanded={aberta}
              aria-controls={`${id}-faixa`}
              onKeyDown={esc}
              onClick={(e) => {
                // nem todo navegador foca o botão no clique
                e.currentTarget.focus({ preventScroll: true });
                rolar.current = !aberta;
                muda(!aberta);
              }}
            >
              {outros ? t("Ver todos ({n})", { n: linhas.length }) : t("Ver como tabela")}
            </button>
          </>
        )}
      </section>
      {temFaixa && (
        <section className="card barras-faixa" id={`${id}-faixa`} data-testid="finops-faixa" aria-labelledby={`${id}-titulo`} onKeyDown={esc}>
          <div className="barras-faixa-topo">
            <h3 ref={cabeca} id={`${id}-titulo`}>
              {titulo}
            </h3>
            {fechar}
          </div>
          {children}
          {fechar}
        </section>
      )}
    </>
  );
}
