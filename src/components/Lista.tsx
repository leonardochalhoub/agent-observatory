"use client";
import "./lista.css";
// o botão "Ver a fonte" (.fonte) tem o estilo do cartão: a rota da lista abre sem o Dashboard
import "./dashboard.css";
import type { ReactNode } from "react";
import type { LinhaAgente, LinhaFolha, LinhaHoras, LinhaSessao, LinhaTarefa, Resposta } from "@/server/lista";
import type { RespostaFactories } from "@/lib/factories";
import { t, traduz, type Chave } from "@/lib/idioma";
import { papelNaTela, type Papel } from "@/lib/papel";
import { PERIODOS, porcento } from "@/lib/indicadores";
import { useBusca, useLiveCalmo } from "./data";
import { Estado } from "./Estado";
import { dateTime, horasDePessoa, int, NO_DATA, tk, usd } from "./format";
import { useIdioma } from "./Idioma";
import { pedidoDoPeriodo, useFactory, usePeriodo } from "./FactoryNoTopo";
import { textoDoIntervalo } from "./Periodo";
import { Sigla, useSiglas, type Chaves } from "./Sigla";
import { VerAFonte, type Source } from "./Provenance";

/** "Sem factory": são os bots (a parte "fora das factories"). */
const SEM = "sem-factory";
const TIPOS = ["custo", "agentes", "tarefas", "aceite", "horas"] as const;
type Tipo = (typeof TIPOS)[number];
/** O título da lista: o nome do cartão que ela abre (a parte de horas tem o seu). */
const TITULO = { custo: "Equivalente em API", agentes: "Agentes", tarefas: "Tarefas concluídas", aceite: "Aceitas na 1ª tentativa", horas: "Tempo dos agentes" } satisfies Record<Tipo, Chave>;
/** O campo de cada lista, o mesmo que a janela "Ver a fonte" já conhece. */
const CAMPO = { custo: "usd", agentes: "agents", tarefas: "tarefas", aceite: "aceite", horas: "trabalho" } satisfies Record<Tipo, string>;

/** A lista pedida pelo endereço. `horas` precisa de `parte` (agentes ou bots); o resto ignora `parte`. */
export type ListaDoEndereco = { tipo: Tipo; parte: "agentes" | "conversas" | "total" | "semVinculo" | null };
/** Valida o tipo e a parte pedidos no endereço; tipo desconhecido, ou horas sem parte válida, devolve null. */
export function listaDoEndereco(tipo: string, parte: string | null): ListaDoEndereco | null {
  if (!(TIPOS as readonly string[]).includes(tipo)) return null;
  const doTipo = tipo as Tipo;
  if (doTipo !== "horas") return { tipo: doTipo, parte: null };
  const canonica = parte === "bots" ? "conversas" : parte === "todas" ? "total" : parte;
  return canonica === "agentes" || canonica === "conversas" || canonica === "total" || canonica === "semVinculo" ? { tipo: doTipo, parte: canonica } : null;
}

/** O período e a factory do endereço, como o Dashboard os põe nos links. Semana vai junto, para a volta ser explícita. */
export function qsDaLista(e: { p: string; de?: string | null; ate?: string | null }, factory: string | null): string {
  const q = new URLSearchParams();
  if (e.p === "intervalo" && e.de && e.ate) {
    q.set("periodo", "intervalo");
    q.set("de", e.de);
    q.set("ate", e.ate);
  } else q.set("periodo", e.p);
  if (factory !== null) q.set("factory", factory);
  return q.toString();
}

interface Conteudo {
  cabecalho: string[];
  linhas: ReactNode[][];
  total: string;
  /** o nome do cartão de origem e o número que ele mostra (o mesmo do rodapé) */
  card: string;
  valor: string;
}

/** A coluna Agente: o nome da execução e o projeto, sem o identificador da sessão. O projeto não se repete se o nome já o tem. */
const agenteDaLinha = (l: LinhaSessao): string => (l.projeto && !l.titulo.includes(l.projeto) ? `${l.titulo} · ${l.projeto}` : l.titulo);

/** O rótulo de cada tipo de sessão (o que a lista Agentes mostra ao lado do motivo quando falta o nome). */
const TIPO_DE_SESSAO = { subagente: "Subagente", "executor-laco": "Executor do laço", "conversa-bot": "Conversa com bot", "conversa-solta": "Conversa solta" } satisfies Record<LinhaAgente["tipoSessao"], Chave>;

/** Um campo que falta: "não registrado", com o motivo do servidor quando houver. Falta nunca vira zero nem outro texto. */
const ausente = (motivo: string | null) => (
  <>
    {t("não registrado")}
    {motivo && <small>{traduz(motivo)}</small>}
  </>
);

/** As linhas e o rodapé de cada tipo. O total vem da resposta: a tela não soma nada, salvo as horas do "agentes" (sem a linha dos bots). */
function conteudoDa(lista: ListaDoEndereco, dados: Resposta, nomeDe: (id: string) => string, siglas: Chaves): Conteudo {
  switch (lista.tipo) {
    case "custo": {
      const r = dados as Extract<Resposta, { linhas: LinhaSessao[] }>;
      const custo = r.total.nanoUsd === null ? t("custo não calculado") : usd(r.total.nanoUsd);
      return {
        cabecalho: [t("Agente"), t("Factory"), t("Data"), t("Custo")],
        linhas: r.linhas.map((l) => [agenteDaLinha(l), nomeDe(l.factoryId), dateTime(l.data), l.custo === null ? t("custo não calculado") : usd(l.custo)]),
        total: t("Total: {n} sessões · {usd}", { n: int(r.total.n), usd: custo }),
        card: t("Equivalente em API"),
        valor: custo,
      };
    }
    case "agentes": {
      const r = dados as Extract<Resposta, { linhas: LinhaAgente[] }>;
      const custo = r.total.nanoUsd === null ? t("custo não calculado") : usd(r.total.nanoUsd);
      return {
        cabecalho: [t("Agente"), t("Tarefa"), tk("Especialidade"), t("Factory"), t("Data"), t("Modelo"), t("Esforço"), t("Custo")],
        linhas: r.linhas.map((l) => {
          // papel e tipo de sessão formam a segunda linha; a especialidade fica em coluna própria
          // o papel sai como a tela o escreve (caixa alta e nome traduzido, `papelNaTela`); o que o painel não conhece sai como veio
          const papel = l.papel === null ? null : papelNaTela(l.papel as Papel);
          const sessao = l.tipoSessao ? t(TIPO_DE_SESSAO[l.tipoSessao]) : null;
          const sub = [...new Set([papel, sessao].filter((x): x is string => !!x))].join(" · ");
          return [
            <div className="lista-agente">
              <span className={`lista-agente-nome${l.nome === null ? " lista-agente-ausente" : ""}`}>{l.nome ?? t("Sem nome registrado")}</span>
              {sub && <small className="lista-agente-sub">{sub}</small>}
            </div>,
            l.tituloTarefa ?? t("não registrado"),
            l.especialidade || "—",
            nomeDe(l.factoryId),
            dateTime(l.data),
            l.modelos.length > 0 ? <strong>{l.modelos.join(", ")}</strong> : "—",
            l.esforcos.length > 0 ? l.esforcos.join(", ") : "—",
            l.custo === null ? t("custo não calculado") : usd(l.custo),
          ];
        }),
        total: t("Total: {n} sessões · {usd}", { n: int(r.total.n), usd: custo }),
        card: t("Agentes"),
        valor: int(r.total.n),
      };
    }
    case "tarefas": {
      const r = dados as Extract<Resposta, { linhas: LinhaTarefa[] }>;
      return {
        cabecalho: [t("Tarefa"), t("Factory"), t("Terminada em")],
        linhas: r.linhas.map((l) => [
          <>
            <Sigla numero={l.numero} chave={siglas[l.numero]} />
            {l.titulo}
          </>,
          nomeDe(l.factoryId),
          dateTime(l.fim),
        ]),
        total: t("Total: {n} tarefas", { n: int(r.total.n) }),
        card: t("Tarefas concluídas"),
        valor: int(r.total.n),
      };
    }
    case "aceite": {
      const r = dados as Extract<Resposta, { linhas: LinhaFolha[] }>;
      const pct = porcento({ aceitas: r.total.aceitas, total: r.total.n });
      return {
        cabecalho: [t("Folha"), t("Factory"), t("Data"), t("Aceita na 1ª tentativa")],
        linhas: r.linhas.map((l) => [l.folha, nomeDe(l.factoryId), dateTime(l.data), l.aceita ? t("Sim") : t("Não")]),
        total: t("Total: {a} de {t} aceitas", { a: int(r.total.aceitas), t: int(r.total.n) }),
        card: t("Aceitas na 1ª tentativa"),
        valor: pct === null ? t(NO_DATA) : `${pct}%`,
      };
    }
    case "horas": {
      const r = dados as Extract<Resposta, { linhas: LinhaHoras[] }>;
      // "agentes trabalhando" é o trabalho sem os bots: a linha "Sem factory" não entra aqui
      const linhas = lista.parte === "agentes" ? r.linhas.filter((l) => l.factoryId !== SEM) : r.linhas;
      const ms = r.total.ms;
      const centavos = (r.total as typeof r.total & { centavos?: number | null }).centavos;
      const h = ms === null ? null : ms / 3_600_000;
      // menos de uma hora não vira zero: a frase diz "< 1"
      const hTexto = h === null ? t(NO_DATA) : h > 0 && h < 1 ? "< 1" : int(Math.round(h));
      return {
        cabecalho: [t("Factory"), t("Horas de agente")],
        linhas: linhas.map((l) => [nomeDe(l.factoryId), horasDePessoa(l.ms / 3_600_000)]),
        total: `${t("Total: {h} h", { h: hTexto })}${centavos === undefined || centavos === null ? " · " + t("custo não calculado") : ` · ${usd(centavos * 10_000_000)}`}`,
        card: lista.parte === "agentes" ? t("agentes trabalhando") : t("fora das factories"),
        valor: horasDePessoa(h),
      };
    }
  }
}

/** A lista de um cartão ou de uma parte da faixa. Período e factory vêm do endereço; a tela não monta conta nova. */
export function Lista({ tipo, parte }: { tipo: string; parte: string | null }) {
  useIdioma();
  const lista = listaDoEndereco(tipo, parte);
  const { escolha } = usePeriodo();
  const factory = useFactory();
  const aviso = useLiveCalmo(15_000);
  const pedido = pedidoDoPeriodo(escolha);
  const aplicaFactory = factory && lista?.parte !== "semVinculo" ? factory : null;
  const url = lista ? `/api/lista?tipo=${lista.tipo}${lista.parte ? `&parte=${lista.parte}` : ""}&${pedido}${aplicaFactory ? `&factory=${aplicaFactory}` : ""}` : null;
  const busca = useBusca<Resposta>(url, aviso);
  const siglas = useSiglas(lista?.tipo === "tarefas");
  // o nome de cada factory (o endereço só traz o id); "Sem factory" tem nome próprio
  const nomes = useBusca<RespostaFactories>(lista ? `/api/factories?${pedido}` : null, aviso);
  /** Nome da factory pelo id; sem o nome carregado, mostra o próprio id. */
  const nomeDe = (id: string): string => (id === SEM ? t("Sem factory") : (nomes.data?.factories.find((f) => f.id === id)?.nome ?? id));

  const volta = `/?${qsDaLista(escolha, factory)}`;
  const periodoTexto = escolha.p === "intervalo" && escolha.de && escolha.ate ? textoDoIntervalo({ de: escolha.de, ate: escolha.ate }) : t(PERIODOS.find(([chave]) => chave === escolha.p)?.[2] ?? "semana");
  const factoriaTexto = factory === null ? t("Todas as factories") : nomeDe(factory);
  const sub = t("{periodo} · {factoria}", { periodo: periodoTexto, factoria: factoriaTexto });

  if (lista === null) {
    return (
      <section className="lista" data-testid="lista-inexistente">
        <div className="lista-cab">
          <a className="voltar" href={volta} data-testid="lista-voltar">{t("← Voltar ao Dashboard")}</a>
        </div>
        <p>{t("Esta lista não existe.")}</p>
      </section>
    );
  }

  const conteudo = busca.data ? conteudoDa(lista, busca.data, nomeDe, siglas) : null;
  // a fonte é a janela existente; semVinculo é sempre global.
  const fonte: Source = { field: CAMPO[lista.tipo], factory: (lista.parte === "semVinculo" ? undefined : factory) ?? undefined, period: escolha.p, from: escolha.de ?? undefined, to: escolha.ate ?? undefined };
  const colunas = conteudo?.cabecalho.length ?? 1;

  return (
    <section className="lista" data-testid="lista">
      <div className="lista-cab">
        <a className="voltar" href={volta} data-testid="lista-voltar">{t("← Voltar ao Dashboard")}</a>
        <h1>{t(lista.tipo === "horas" ? "Tempo dos agentes" : TITULO[lista.tipo])}</h1>
        {conteudo && <VerAFonte src={fonte} id={lista.tipo} />}
      </div>
      <p className="lista-sub" data-testid="lista-sub">{sub}</p>
      {conteudo && (
        <p data-testid="lista-origem">{t("Esta lista abriu de: {card} = {valor}", { card: conteudo.card, valor: conteudo.valor })}</p>
      )}
      {!busca.data && busca.falhou ? (
        <Estado tipo="erro" acao={{ rotulo: t("Tentar de novo"), onClick: busca.tentar }} />
      ) : conteudo === null ? (
        <div className="rolagem">
          <Estado tipo="carregando" linhas={4} />
        </div>
      ) : (
        <div className="rolagem">
          <table className={lista.tipo === "agentes" ? "lista-agentes" : undefined}>
            <thead>
              <tr>
                {conteudo.cabecalho.map((c) => (
                  <th key={c} scope="col">
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {conteudo.linhas.length === 0 ? (
                <tr>
                  <td colSpan={colunas}>{t("Nenhuma linha neste período.")}</td>
                </tr>
              ) : (
                conteudo.linhas.map((cels, i) => (
                  <tr key={i}>
                    {cels.map((c, j) => (
                      <td key={j}>{c}</td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>
            <tfoot>
              <tr>
                <td colSpan={colunas} data-testid="total-lista">
                  {conteudo.total}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </section>
  );
}
