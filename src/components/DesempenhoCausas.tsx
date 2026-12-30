"use client";
import "./desempenho-causas.css";
import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { NOME_DA_CAUSA } from "./Desempenho";
import { Desenho, DESENHO_DA_LEITURA } from "./DesempenhoLicoes";
import { int } from "./format";
import { Sigla, type Chaves } from "./Sigla";
import { t, type Chave } from "@/lib/idioma";
import { curto } from "@/lib/indicadores";
import type { Causa, Desempenho as Resposta, Linha, LinhaCausa } from "@/server/desempenho";

/** "nada" é a linha dos minutos sem explicação, que a rota não manda como causa. */
export type ChaveDaCausa = Causa | "nada";
export interface LinhaDaCausa {
  causa: ChaveDaCausa;
  minutos: number;
  parte: number;
  tarefas: { tarefa: number; titulo: string; minutos: number }[];
  licao: LinhaCausa["licao"];
}

/** As causas da rota e, no fim, o que passou do previsto sem causa (do mesmo conjunto dos quatro números). */
export function linhasDasCausas(causas: LinhaCausa[], tarefas: Linha[], base: Resposta["numeros"]["base"]): LinhaDaCausa[] {
  const linhas: LinhaDaCausa[] = causas.map((c) => ({
    causa: c.causa,
    minutos: c.minutos,
    parte: c.parte,
    licao: c.licao,
    tarefas: c.tarefas
      .flatMap((n) => {
        const l = tarefas.find((x) => x.tarefa === n);
        const minutos = l?.causas.find((x) => x.causa === c.causa)?.minutos;
        return l && minutos !== undefined ? [{ tarefa: n, titulo: l.titulo, minutos }] : [];
      })
      .sort((a, b) => b.minutos - a.minutos || b.tarefa - a.tarefa),
  }));
  const passadas = tarefas.filter((l) => !l.aberta && (l.resultado === "passou" || l.resultado === "muito-acima") && (base !== "antes" || l.quando === "antes"));
  const sem = passadas
    .flatMap((l) => (l.semExplicacaoMin ? [{ tarefa: l.tarefa, titulo: l.titulo, minutos: l.semExplicacaoMin }] : []))
    .sort((a, b) => b.minutos - a.minutos || b.tarefa - a.tarefa);
  if (sem.length) {
    const minutos = sem.reduce((s, l) => s + l.minutos, 0);
    const excesso = passadas.reduce((s, l) => s + l.realMin - (l.previstoMin ?? 0), 0);
    linhas.push({ causa: "nada", minutos, parte: minutos / excesso, tarefas: sem, licao: null });
  }
  return linhas;
}

const DIZ_DA_CAUSA: Record<Causa, Chave> = {
  vaga: "A máquina estava cheia.",
  parada: "Mais de 10 min sem ninguém nela.",
  outra: "Só podia seguir depois de outra.",
  juiz: "Um JUIZ rodou sem haver risco.",
  testes: "Repetidos ou longos demais.",
  preparo: "Contrato, teste ou ambiente errado.",
  codigo: "O WORKER errou, e o ciclo voltou.",
  pressa: "Começou sem estimar ou ensaiar.",
  escopo: "Nasceram partes depois de começar.",
  partes: "Cada parte foi conferida sozinha.",
  ferramenta: "Defeito da Factory ou da máquina.",
};

/** Linhas à vista antes do "Ver todas". */
const PRIMEIRAS = 4;

/** Fração escrita em %; acima de zero que arredonda para 0 vira "<1%". */
const porCento = (parte: number) => {
  const pct = Math.round(parte * 100);
  return pct === 0 && parte > 0 ? "<1%" : `${pct}%`;
};
/** Minutos escritos por extenso curto. */
const duracao = (minutos: number) => curto(minutos * 60_000);

/** Situação da lição de uma causa: sem lição, ou a leitura dela; "nada" mostra traço. */
function Licao({ l }: { l: LinhaDaCausa }) {
  if (l.causa === "nada") return "—";
  if (!l.licao) return <b>{t("sem lição")}</b>;
  const { leitura, com, de } = l.licao;
  return (
    <span className="dc-selo" data-leitura={leitura}>
      <Desenho nome={DESENHO_DA_LEITURA[leitura]} lado={12} />
      {leitura === "voltou" ? t("voltou em {n} de {m}", { n: int(com), m: int(de) }) : t(leitura === "cedo" ? "cedo para dizer" : leitura === "nao-voltou" ? "não voltou" : "ajudou")}
    </span>
  );
}

/** Tabela "Por que demorou": minutos por causa, com a lição; sem causa, diz que nada passou do previsto. */
export function DesempenhoCausas({
  linhas,
  siglas,
  aberta,
  abre,
  comparadas = 0,
  base = "antes",
}: {
  linhas: LinhaDaCausa[];
  siglas: Chaves;
  aberta: ChaveDaCausa | null;
  abre: (causa: ChaveDaCausa | null) => void;
  comparadas?: number;
  base?: Resposta["numeros"]["base"];
}) {
  const params = useSearchParams();
  const raiz = useRef<HTMLElement>(null);
  const [todas, setTodas] = useState(() => linhas.findIndex((l) => l.causa === aberta) >= PRIMEIRAS);
  const maior = Math.max(0, ...linhas.map((l) => l.minutos));
  /** Botão de abrir da linha de uma causa. */
  const seta = (causa: ChaveDaCausa) => raiz.current?.querySelector<HTMLElement>(`[data-causa="${causa}"] .dc-seta`);
  // só ao montar: quem chega com uma causa aberta cai na seta dela
  useEffect(() => {
    if (aberta !== null) seta(aberta)?.focus();
  }, []);
  /** Endereço da visão Tarefas já na tarefa pedida. */
  const destino = (tarefa: number) => {
    const novo = new URLSearchParams(params.toString());
    novo.delete("visao");
    novo.set("tarefa", String(tarefa));
    return `/desempenho?${novo}`;
  };
  /** Esc fecha a causa aberta e devolve o foco. */
  const tecla = (e: React.KeyboardEvent) => {
    if (e.key !== "Escape" || aberta === null) return;
    e.preventDefault();
    seta(aberta)?.focus();
    abre(null);
  };
  return (
    <section className="desempenho-caixa dc-causas" ref={raiz} onKeyDown={tecla}>
      <h2 className="sr-only">{t("Por que demorou")}</h2>
      {linhas.length === 0 ? (
        <div className="desempenho-vazio">
          <b>{t("Nada passou do previsto.")}</b>
          {t("Quando passar, a causa aparece aqui com os minutos.")}
        </div>
      ) : (
        <>
          <div className="dc-cab">
            <span>{t("Causa")}</span>
            <span className="dc-cab-num">{t("Custou")}</span>
            <span className="dc-cab-num">{t("Parte")}</span>
            <span className="dc-escala">
              <span>{int(0)}</span>
              <span>{duracao(maior)}</span>
            </span>
            <span>{t("Lição")}</span>
          </div>
          {(todas ? linhas : linhas.slice(0, PRIMEIRAS)).map((l) => {
            const abriu = aberta === l.causa;
            const nome = l.causa === "nada" ? t("Sem explicação") : t(NOME_DA_CAUSA[l.causa]);
            return (
              <div key={l.causa} className={abriu ? "dc-causa abriu" : "dc-causa"} data-causa={l.causa}>
                <div className="dc-linha" onClick={() => abre(abriu ? null : l.causa)}>
                  <div className="dc-nome">
                    <b>{nome}</b>
                    <small>{t(l.causa === "nada" ? "Minutos sem registro." : DIZ_DA_CAUSA[l.causa])}</small>
                  </div>
                  <div className="dc-custou">
                    <b>{duracao(l.minutos)}</b>
                  </div>
                  <div className="dc-parte" data-resto={t("do tempo a mais")}>
                    {porCento(l.parte)}
                  </div>
                  <div className="dc-tempo">
                    <span className="dc-barra" aria-hidden="true">
                      <i style={{ width: `${maior ? (l.minutos * 100) / maior : 0}%` }} />
                    </span>
                    <span className="dc-n">{t(l.tarefas.length === 1 ? "{n} tarefa" : "{n} tarefas", { n: int(l.tarefas.length) })}</span>
                  </div>
                  <div className="dc-lic">
                    <Licao l={l} />
                  </div>
                  {/* sem onClick próprio: o clique sobe para a linha */}
                  <button type="button" className="dc-seta" aria-expanded={abriu} aria-label={t(abriu ? "Fechar tarefas de {causa}" : "Abrir tarefas de {causa}", { causa: nome })}>
                    <Desenho nome="seta" lado={18} />
                  </button>
                </div>
                {abriu && (
                  <ul className="dc-lista" data-detalhe={l.causa}>
                    {l.tarefas.map((x) => (
                      <li key={x.tarefa}>
                        <Sigla numero={x.tarefa} chave={siglas[x.tarefa]} />
                        <a href={destino(x.tarefa)}>{siglas[x.tarefa] ? x.titulo : `${x.tarefa} · ${x.titulo}`}</a>
                        <i aria-hidden="true" />
                        <span>{duracao(x.minutos)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
          <div className="dc-pe">
            <span>
              {t(
                base === "antes"
                  ? "Custo: só as {n} tarefas estimadas antes de começar. Lição: todas as que vieram depois dela."
                  : "Custo: as {n} tarefas comparadas, com estimativas feitas depois. Lição: todas as que vieram depois dela.",
                { n: int(comparadas) },
              )}
              <span className="dc-cel">{t("Barras de 0 a {max}.", { max: duracao(maior) })}</span>
            </span>
            {linhas.length > PRIMEIRAS && (
              <button type="button" className="dc-todas" data-testid="causas-todas" onClick={() => setTodas(!todas)}>
                {todas ? t("Ver menos") : t("Ver todas ({n})", { n: int(linhas.length) })}
              </button>
            )}
          </div>
        </>
      )}
    </section>
  );
}
