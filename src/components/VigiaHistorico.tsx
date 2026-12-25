"use client";
// A página /vigia: o que o Vigia fez, analisou, propôs e parou de cobrar. Lê só /api/vigia/historico; o texto entra como veio.
import { useCallback, useEffect, useState, type ReactNode } from "react";
import type { Historico } from "@/server/vigia-historico";
import { t, type Chave } from "@/lib/idioma";
import { dateTime, dolar, int, modeloCurto, NO_DATA, tk } from "./format";
import { useIdioma } from "./Idioma";
import "./vigia.css";

const LONGO = 200;

function Longo({ texto }: { texto: string }) {
  const [tudo, setTudo] = useState(false);
  if (texto.length <= LONGO) return <span className="vg-texto">{texto}</span>;
  return (
    <span className="vg-texto">
      {tudo ? texto : `${texto.slice(0, LONGO)}…`}{" "}
      <button type="button" aria-expanded={tudo} onClick={() => setTudo(!tudo)}>
        {tudo ? t("Mostrar menos") : t("Mostrar tudo ({n} letras)", { n: int(texto.length) })}
      </button>
    </span>
  );
}

const ou = (v: string | null) => (v === null ? t(NO_DATA) : <Longo texto={v} />);

interface Coluna<T> {
  nome: Chave;
  numero?: boolean;
  valor: (linha: T) => ReactNode;
}

function Bloco<T>({ id, titulo, vazio, linhas, colunas }: { id: string; titulo: Chave; vazio: Chave; linhas: T[] | null; colunas: Coluna<T>[] }) {
  return (
    <section data-testid={id} aria-labelledby={`${id}-titulo`}>
      <h2 id={`${id}-titulo`}>{t(titulo)}</h2>
      {!linhas?.length ? (
        <p className="muted">{t(vazio)}</p>
      ) : (
        <table className="vg-tabela">
          <thead>
            <tr>
              {colunas.map((c) => (
                <th key={c.nome} scope="col" className={c.numero ? "vg-num" : undefined}>
                  {t(c.nome)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {linhas.map((l, i) => (
              <tr key={i}>
                {colunas.map((c) => (
                  <td key={c.nome} data-rotulo={t(c.nome)} className={c.numero ? "vg-num" : undefined}>
                    {c.valor(l)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

export function VigiaHistorico() {
  useIdioma();
  // undefined: carregando; null: a leitura falhou
  const [dados, setDados] = useState<Historico | null | undefined>(undefined);
  const [vez, setVez] = useState(0);
  const tenta = useCallback(() => {
    setDados(undefined);
    setVez((v) => v + 1);
  }, []);

  useEffect(() => {
    const controle = new AbortController();
    void (async () => {
      let lido: Historico | null = null;
      try {
        const r = await fetch("/api/vigia/historico", { cache: "no-store", signal: AbortSignal.any([controle.signal, AbortSignal.timeout(10_000)]) });
        if (r.ok) lido = (await r.json()) as Historico;
      } catch {
        /* fica null: erro na tela */
      }
      if (!controle.signal.aborted) setDados(lido);
    })();
    return () => controle.abort();
  }, [vez]);

  return (
    <main className="page vg-pagina" aria-busy={dados === undefined}>
      <h1>{t("Vigia")}</h1>
      {dados === undefined && <p className="muted">{t("Carregando…")}</p>}
      {dados === null && (
        <p role="alert">
          {t("Não foi possível carregar os dados.")}{" "}
          <button type="button" onClick={tenta}>
            {t("Tentar de novo")}
          </button>
        </p>
      )}
      {dados && (
        <>
          <Bloco
            id="vigia-acoes"
            titulo="Ações"
            vazio="Nenhuma ação registrada."
            linhas={dados.acoes}
            colunas={[
              { nome: "Quando", valor: (a) => dateTime(a.hora) },
              { nome: "Tarefa", valor: (a) => ou(a.tarefa) },
              { nome: "Motivos", valor: (a) => ou(a.motivos.length ? a.motivos.join("\n") : null) },
              { nome: "Resposta", valor: (a) => ou(a.resposta) },
              { nome: "Efeito", valor: (a) => ou(a.efeito) },
            ]}
          />
          <Bloco
            id="vigia-analises"
            titulo="Análises"
            vazio="Nenhuma análise registrada."
            linhas={dados.analises}
            colunas={[
              { nome: "Quando", valor: (a) => dateTime(a.hora) },
              { nome: "Tarefa", valor: (a) => ou(a.tarefa) },
              { nome: "Modelo", valor: (a) => ou(modeloCurto(a.modelo)) },
              { nome: "Custo", numero: true, valor: (a) => (a.custo === null ? t(NO_DATA) : `≈ ${dolar(a.custo)}`) },
              { nome: "Motivo", valor: (a) => ou(a.motivo) },
              { nome: "Pediu ordem", valor: (a) => (a.necessario === null ? t(NO_DATA) : a.necessario ? tk("sim") : t("não")) },
            ]}
          />
          <Bloco
            id="vigia-licoes"
            titulo="Lições propostas"
            vazio="Nenhuma proposta de lição."
            linhas={dados.licoes}
            colunas={[
              { nome: "Causa", valor: (l) => l.causa },
              { nome: "Texto", valor: (l) => <Longo texto={l.texto} /> },
              { nome: "Situação", valor: () => <span className="vg-etiqueta">{t("proposta")}</span> },
            ]}
          />
          <Bloco
            id="vigia-parados"
            titulo="O que parou de cobrar"
            vazio="Nada parou de cobrar."
            linhas={dados.parados}
            colunas={[
              { nome: "Quando", valor: (p) => dateTime(p.hora) },
              { nome: "Tipo", valor: (p) => ou(p.tipo) },
              { nome: "Ajudas", numero: true, valor: (p) => (p.ajudas === null || p.de === null ? t(NO_DATA) : t("{n} de {total}", { n: int(p.ajudas), total: int(p.de) })) },
              // a causa só aparece se o arquivo trouxer
              ...(dados.parados?.some((p) => p.causa) ? [{ nome: "Causa" as const, valor: (p: NonNullable<Historico["parados"]>[number]) => ou(p.causa) }] : []),
            ]}
          />
        </>
      )}
    </main>
  );
}
