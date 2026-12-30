"use client";
// A página de um épico. Lê `/api/agile` (épicos e histórias) e `/api/agile/trabalho` (custo, agentes e "Pronto quando").
import "./epico.css";
import "./agile.css";
import { useEffect, useState, type ComponentProps, type MouseEvent } from "react";
import { flushSync } from "react-dom";
import { BARRA, Barra, conta, iniciais, LinhaDaHistoria, NOMES, Sinal, textoDoPeriodo } from "./Agile";
import { AoVivo } from "./AoVivo";
import { useBatida, useBusca, useLiveCalmo } from "./data";
import { contagem, int, tk, usd } from "./format";
import { useIdioma } from "./Idioma";
import { Sigla } from "./Sigla";
import { localAtual, t, type Chave } from "@/lib/idioma";
import type { Trabalho } from "@/server/agile/trabalho";
import FONTES from "@/i18n/fontes.json";

type Historia = ComponentProps<typeof LinhaDaHistoria>["h"];
interface Resposta {
  factories: { id: string; nome: string }[];
  epicos: { chave: string; factory: string; nome: string; objetivo: string; cor: string }[];
  historias: Historia[];
}
type Situacao = ComponentProps<typeof Sinal>["s"];

const GRUPOS: (Situacao | "voce")[] = ["andamento", "voce", "esperando", "erro", "planejada", "concluida", "cancelada"];
/** Concluída e Cancelada mostram só estas até o "Ver mais". */
const LIMITE = 5;

/** Grupo da história: cancelada, esperando você ou a coluna. */
const grupoDe = (h: Historia): Situacao | "voce" => (h.coluna === null ? "cancelada" : h.esperaVoce ? "voce" : h.coluna);

// "Comentários" mora em fontes.json, fora da tabela geral (como em Conversa.tsx, que não exporta a função)
/** A palavra "Comentários" no idioma atual. */
function palavraComentarios(): string {
  const lingua = localAtual().slice(0, 2);
  return lingua === "pt" ? "Comentários" : FONTES["Comentários"][lingua === "es" ? 0 : 1]!;
}

/** Histórias de uma situação, com contagem e pontos; sem pontos mostra traço. */
function Grupo({ id, historias }: { id: Situacao | "voce"; historias: Historia[] }) {
  const [todas, setTodas] = useState(false);
  const s: Situacao = id === "voce" ? "esperando" : id;
  const corta = !todas && (id === "concluida" || id === "cancelada") && historias.length > LIMITE;
  const pontos = historias.reduce((soma, h) => soma + (h.pontos?.valor ?? 0), 0);
  const semPontos = historias.every((h) => !h.pontos);
  /** Mostra todas as histórias do grupo e leva o foco à primeira nova. */
  const mostraTodas = (ev: MouseEvent<HTMLButtonElement>) => {
    const secao = ev.currentTarget.closest("section")!;
    flushSync(() => setTodas(true));
    secao.querySelectorAll<HTMLElement>("a.agile-titulo")[LIMITE]?.focus();
  };
  return (
    <section className="ep-cartao ep-grupo" data-situacao={s}>
      <h2>
        <Sinal s={s} lado={14} />
        {t(id === "voce" ? "Esperando você" : NOMES[id])}
        <span>
          {t(historias.length === 1 ? "1 história · {p}" : "{n} histórias · {p}", {
            n: int(historias.length),
            p: semPontos ? "–" : contagem(pontos, "1 ponto", "{n} pontos"),
          })}
        </span>
      </h2>
      {(corta ? historias.slice(0, LIMITE) : historias).map((h) => (
        <LinhaDaHistoria key={h.chave} h={h} q="" />
      ))}
      {corta && (
        <button type="button" className="ep-mais" aria-expanded="false" onClick={mostraTodas}>
          {tk("Ver mais {n}", { n: int(historias.length - LIMITE) })}
        </button>
      )}
    </section>
  );
}

/** Barras de histórias e pontos concluídos; sem total, traço. */
function Andamento({ historias }: { historias: Historia[] }) {
  const r = conta(historias);
  const linhas: [Chave, "quantidade" | "pontos", number, number][] = [
    ["Histórias", "quantidade", r.q.concluida, r.n],
    ["Pontos", "pontos", r.pts.concluida, r.pt],
  ];
  return (
    <section className="ep-cartao ep-duas" aria-label={t("Andamento")}>
      {linhas.map(([nome, medida, feito, total]) => (
        <div key={medida}>
          <span>{t(nome)}</span>
          <Barra historias={historias} medida={medida} />
          <span className="agile-num">
            {total ? (
              <>
                <b>{int(feito)}</b>
                {t("{n} de {total}", { n: "", total: int(total) })}
              </>
            ) : (
              "–"
            )}
            {medida === "pontos" && r.sp > 0 && <small>{t("{n} sem pontos", { n: int(r.sp) })}</small>}
          </span>
        </div>
      ))}
      <ul className="agile-legenda">
        {BARRA.filter((k) => r.q[k]).map((k) => (
          <li key={k} data-situacao={k}>
            <Sinal s={k} lado={12} />
            {t(NOMES[k])}
            <b>{int(r.q[k])}</b>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Custo do épico; diz "sem dado", "nenhum gasto" ou "custo não calculado" conforme o caso. */
function Custo({ conta: c }: { conta: Trabalho["epicos"][string] | undefined }) {
  if (!c) return t("sem dado");
  if (c.agentes === 0) return t("nenhum gasto");
  if (c.nanoUsd === null) return t("custo não calculado");
  return (
    <>
      {usd(c.nanoUsd)}
      <small>{t("pelo preço oficial da API")}</small>
      {c.semPreco > 0 && <small>{contagem(c.semPreco, "falta o custo de {n} chamada", "falta o custo de {n} chamadas")}</small>}
    </>
  );
}

/** Página de um épico: andamento, custo e histórias; mostra carregando, erro ou que não achou. */
export function PaginaDoEpico({ chave }: { chave: string }) {
  useIdioma();
  const versao = useLiveCalmo(30_000) + useBatida(30_000);
  const agile = useBusca<Resposta>("/api/agile", versao);
  const trabalho = useBusca<Trabalho>("/api/agile/trabalho", versao);
  const dados = agile.data;
  const e = dados?.epicos.find((x) => x.chave === chave);

  useEffect(() => {
    if (e) document.title = `${e.chave} · ${e.nome}`;
  }, [e?.chave, e?.nome]);

  const pilula = <AoVivo dados={agile.certo} />;

  if (dados && !e)
    return (
      <div className="agile">
        <div className="agile-vazio">
          <p>{t("Não achei o épico {chave}.", { chave })}</p>
          <a className="agile-todos" href="/agile" style={{ display: "inline-flex", alignItems: "center", marginTop: 12, textDecoration: "none" }}>
            {t("Voltar à aba Agile")}
          </a>
        </div>
      </div>
    );

  if (!dados || !e || !trabalho.data) {
    const falhou = (!dados && agile.falhou) || (!trabalho.data && trabalho.falhou);
    return (
      <div className="agile">
        <div className="ep">
          <div className="ep-topo">
            <nav className="ep-caminho" aria-label={t("Caminho")}>
              <a href="/agile">{t("Agile")}</a>
            </nav>
            {pilula}
          </div>
          {falhou ? (
            <div className="agile-vazio" role="alert">
              <p>{t("Não foi possível carregar os dados.")}</p>
              <button
                type="button"
                className="agile-todos"
                onClick={() => {
                  agile.tentar();
                  trabalho.tentar();
                }}
              >
                {t("Tentar de novo")}
              </button>
            </div>
          ) : (
            // carregando: o título e a grade no lugar em que o conteúdo entra
            <div aria-hidden="true">
              <div style={{ height: 70 }} />
              <div className="ep-fita" />
              <div className="ep-grade">
                <div className="ep-principal">
                  <div className="ep-cartao ep-duas" style={{ height: 112 }} />
                </div>
                <div className="ep-cartao ep-lado" style={{ height: 320 }} />
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  const historias = dados.historias.filter((h) => h.epico === e.chave);
  const nomeDaFactory = e.factory === "sem-factory" ? t("Sem factory") : (dados.factories.find((f) => f.id === e.factory)?.nome.replace(/^Factory (?=.)/, "") ?? e.factory);
  const irmaos = dados.epicos.filter((x) => x.factory === e.factory).sort((a, b) => a.chave.localeCompare(b.chave, undefined, { numeric: true }));
  const i = irmaos.findIndex((x) => x.chave === e.chave);
  const anterior = irmaos[i - 1];
  const proximo = irmaos[i + 1];
  const doTrabalho = trabalho.data.epicos[e.chave];
  const gente = [...new Set(historias.map((h) => h.bot))];

  return (
    <div className="agile">
      <div className="ep" data-cor-epico={e.cor}>
        <div className="ep-topo">
          <nav className="ep-caminho" aria-label={t("Caminho")}>
            <a href="/agile">{t("Agile")}</a>
            <span aria-hidden="true">›</span>
            <a href={`/agile?factory=${encodeURIComponent(e.factory)}`}>{nomeDaFactory}</a>
            <span aria-hidden="true">›</span>
            <span className="agile-marca" aria-hidden="true" />
            <span className="agile-chave" aria-current="page">{e.chave}</span>
          </nav>
          {pilula}
        </div>
        <div className="sg-nome sg-titulo">
          <Sigla chave={e.chave} />
          <h1 className="ep-nome">{e.nome}</h1>
        </div>
        {e.objetivo && <p className="ep-objetivo">{e.objetivo}</p>}
        <div className="ep-fita" aria-hidden="true" />
        <div className="ep-grade">
          <div className="ep-principal">
            <Andamento historias={historias} />
            {doTrabalho?.prontoQuando && (
              <section className="ep-cartao ep-pronto">
                <h2>{t("Pronto quando")}</h2>
                <p>{doTrabalho.prontoQuando}</p>
              </section>
            )}
            {historias.length === 0 && <div className="agile-vazio">{t("Ainda não há histórias neste épico.")}</div>}
            {GRUPOS.map((g) => {
              const doGrupo = historias.filter((h) => grupoDe(h) === g);
              return doGrupo.length > 0 && <Grupo key={g} id={g} historias={doGrupo} />;
            })}
          </div>
          <aside className="ep-cartao ep-lado">
            <h2>{t("Detalhes")}</h2>
            <dl>
              <dt>{t("Factory")}</dt>
              <dd>{nomeDaFactory}</dd>
              <dt>{t("Período")}</dt>
              <dd>{textoDoPeriodo(historias)}</dd>
              <dt>{t("Responsáveis")}</dt>
              <dd>
                {gente.length ? (
                  <span className="ep-gente">
                    {gente.map((bot) => (
                      <span key={bot} className="agile-bot" title={bot} role="img" aria-label={bot}>{iniciais(bot)}</span>
                    ))}
                  </span>
                ) : (
                  "–"
                )}
              </dd>
              <dt>{t("Custo")}</dt>
              <dd><Custo conta={doTrabalho} /></dd>
              <dt>{t("Agentes")}</dt>
              <dd>{int(doTrabalho?.agentes ?? null)}</dd>
              <dt>{palavraComentarios()}</dt>
              <dd>{int(historias.reduce((soma, h) => soma + h.comentarios, 0))}</dd>
            </dl>
            {(anterior || proximo) && (
              <div className="ep-vizinhos">
                {anterior && (
                  <a href={`/agile/epicos/${anterior.chave}`} title={t("Épico anterior: {nome}", { nome: anterior.nome })}>{t("← Anterior")}</a>
                )}
                {proximo && (
                  <a href={`/agile/epicos/${proximo.chave}`} title={t("Próximo épico: {nome}", { nome: proximo.nome })}>{t("Próximo →")}</a>
                )}
              </div>
            )}
          </aside>
        </div>
      </div>
    </div>
  );
}
