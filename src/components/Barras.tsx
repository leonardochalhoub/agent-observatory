import type { ReactNode } from "react";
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
  /** a frase-link embaixo da barra da linha `fixa` */
  notaFixa?: Nota;
  /** a tabela inteira, recolhida embaixo das barras */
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
        <a className="barras-nota" href={nota.href}>
          {nota.texto}
        </a>
      )}
    </li>
  );
}

/** Um card de barras: as 5 maiores por custo, "Outros" com a soma do resto (a partir de 7 linhas; com `fixa`, todas) e, recolhida, a tabela. Sem linhas, diz isso. */
export function Barras({ id, titulo, plural, linhas, total, nome, dica, source, fixa, notaFixa, children }: Props) {
  const { itens, outros } = fixa === undefined ? maiores(linhas) : { itens: linhas, outros: null };
  // a escala é a maior entre as barras e "Outros", para que nenhuma passe da trilha
  const maior = Math.max(0, ...itens.map((l) => l.metric.nanoUsd ?? 0), outros?.nanoUsd ?? 0);
  return (
    <section className="card" data-testid={id}>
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
          <details className="barras-mais">
            <summary>{outros ? t("Ver todos ({n})", { n: linhas.length }) : t("Ver como tabela")}</summary>
            {children}
          </details>
        </>
      )}
    </section>
  );
}
