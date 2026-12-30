"use client";
import { AoVivo } from "./AoVivo";
import { Capped } from "./Capped";
import { Fragment, useEffect, useMemo, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import type { GrupoDeSoltos, ListedRun } from "@/server/metrics";
import type { TarefaComTotais } from "@/server/tarefas";
import { t, type Chave } from "@/lib/idioma";
import { canonico } from "@/lib/endereco";
import { rotuloNaTela } from "@/lib/nome-da-execucao";
import { Estado } from "./Estado";
import { RecorteDaLista, useCaminho, type Numeros } from "./Caminho";
import { enderecoDaFactory } from "./FactoryNoTopo";
import { Num } from "./Provenance";
import { Sigla, useSiglas } from "./Sigla";
import { useBusca } from "./data";
import { useIdioma } from "./Idioma";
import { paramsDoPeriodo, periodoDoEndereco } from "./Periodo";
import { contagem, dataCurta, dateTime, diaCurto, int, STATUS, subtituloPartes, usd } from "./format";

export { openable } from "./openable";

const PAGINA = 50;
const TAREFA_NUM = /^\d{1,15}$/;
/** A contagem de execuções, no singular ou plural. */
const escreve = (n: number) => contagem(n, "{n} execução", "{n} execuções");

/** A tarefa de cada execução: a do despacho mais novo que a chamou. Despachos por início, do mais antigo ao mais novo; o último ganha. */
function tarefaDeCadaExecucao(tarefas: TarefaComTotais[]): Map<number, { numero: number; titulo: string }> {
  /** O início do despacho em ms; sem data, 0. */
  const inicio = (iso: string | null) => Date.parse(iso ?? "") || 0;
  const despachos = tarefas.flatMap((t) => t.despachos.map((d) => ({ t, d }))).sort((a, b) => inicio(a.d.inicio) - inicio(b.d.inicio));
  const mapa = new Map<number, { numero: number; titulo: string }>();
  for (const { t, d } of despachos) for (const id of d.execucoes) mapa.set(id, { numero: t.numero, titulo: t.titulo });
  return mapa;
}

// motivo de solto em palavras simples; o que não está nesta tabela aparece como veio do servidor
const MOTIVOS: Record<string, Chave> = {
  "pai desconhecido": "não ficou registrado quem chamou",
  "dois candidatos": "duas conversas podem ter chamado",
  "lançado por script, antes do registro de nascimento": "começou antes de o painel registrar quem chama quem",
};
/** O motivo do solto em palavras simples; o desconhecido sai como veio. */
const motivo = (m: string): string => (Object.hasOwn(MOTIVOS, m) ? t(MOTIVOS[m]!) : m);
/** O estado traduzido; o desconhecido sai como veio. */
const statusDe = (s: string): string => (Object.hasOwn(STATUS, s) ? t(STATUS[s]!) : s);

/** Título do grupo de soltos: "2 WORKERS sem SUPERVISOR · painel · 20/12". */
const grupoTitulo = (n: number, repo: string, dia: string) =>
  t(n === 1 ? "{n} WORKER sem SUPERVISOR · {repo} · {dia}" : "{n} WORKERS sem SUPERVISOR · {repo} · {dia}", { n: int(n), repo, dia });

// forma e texto dizem o mesmo; o ícone é decorativo (aria-hidden)
const ICONE_STATUS: Record<string, string> = { done: "●", failed: "✕", running: "▶", idle: "○", unknown: "?" };
const COR_STATUS: Record<string, string> = { failed: "var(--color-expense)", running: "var(--color-income)" };
// com `partido`, na coluna estreita só o número fica à vista (.selo-palavra some); o texto inteiro segue no title e no DOM.
// O número vem sempre antes do primeiro espaço ("1.234 WORKERS"), então o corte é nesse espaço.
/** Selo com ícone e texto; `partido` deixa só o número à vista na coluna estreita. */
const Selo = ({ icone, cor, partido, children }: { icone: string; cor?: string; partido?: boolean; children: string }) => {
  const corte = partido ? children.indexOf(" ") : -1;
  return (
    <span className="badge" style={cor ? { color: cor } : undefined} title={children}>
      <span aria-hidden="true">{icone} </span>
      {corte < 0 ? children : (
        <>
          <span>{children.slice(0, corte)}</span>
          <span className="selo-palavra"> {children.slice(corte + 1)}</span>
        </>
      )}
    </span>
  );
};

/** O subtítulo do cartão: os pedaços com " · ", o modelo em negrito e o motivo do solto na tradução da tela. */
const Subtitulo = ({ r }: { r: ListedRun }) => (
  <>
    {subtituloPartes(r).map((p, i) => (
      <Fragment key={i}>
        {i > 0 && " · "}
        {p.tipo === "modelo" ? <strong>{p.texto}</strong> : p.tipo === "motivo" ? motivo(p.texto) : p.texto}
      </Fragment>
    ))}
  </>
);
/** O subtítulo em texto corrido, para a dica. */
const textoDoSubtitulo = (r: ListedRun) => subtituloPartes(r).map((p) => (p.tipo === "motivo" ? motivo(p.texto) : p.texto)).join(" · ");

/** A lista de execuções, com busca, "só com WORKERS", tarefa e grupos de soltos; vazia, falha e carregando aparecem como tais. */
export function Runs() {
  useIdioma();
  const siglas = useSiglas();
  const [search, setSearch] = useState("");
  const [onlyWorkers, setOnlyWorkers] = useState(false);
  const [limite, setLimite] = useState(PAGINA);
  const urlAtual = useSearchParams();
  const { alvo, lista, mostraTitulo, mostraNumeros, fabricas } = useCaminho();
  const rota = canonico(usePathname());
  // ao lado de uma execução aberta (?run=) o endereço é da execução: a tarefa escolhida fica aqui, num state, e o endereço não muda
  const lateral = lista === null;
  const [tarefaLocal, setTarefaLocal] = useState<string | null>(null);
  // na lista, a tarefa e a factory do endereço. null = todas. Tarefa fora do formato numérico vem como texto e não é pedida
  const tarefa = lateral ? tarefaLocal : urlAtual.get("tarefa");
  const factory = !lateral && alvo?.startsWith("factory=") ? alvo.slice("factory=".length) : null;
  // fora do formato numérico o servidor responde 400: a tela não pede e mostra o vazio da tarefa
  const tarefaInvalida = tarefa !== null && !TAREFA_NUM.test(tarefa);
  // o servidor filtra e pagina: a busca, o "só com workers" e o recorte (tarefa ou factory) valem para todas as execuções
  const query = search.trim();
  const params = new URLSearchParams({ limit: String(limite) });
  if (query) params.set("q", query);
  if (onlyWorkers) params.set("workers", "1");
  if (tarefa !== null && !tarefaInvalida) params.set("tarefa", tarefa);
  else if (factory) params.set("factory", factory);
  // a lista pede o período do endereço (Semana quando ele não traz nenhum); dentro de uma execução aberta, a lista segue sem período
  const periodoDaLista = periodoDoEndereco(urlAtual.toString());
  const periodo = paramsDoPeriodo(periodoDaLista.escolhido, periodoDaLista.intervalo);
  if (!lateral) periodo.forEach((valor, chave) => params.set(chave, valor));
  // a troca de factory mostra o dado antigo, marcado, até o novo chegar (`trocando`)
  const { data, falhou, tentar, trocando, certo } = useBusca<{ runs: ListedRun[]; count: number; all: number; grupos?: GrupoDeSoltos[]; antigos?: GrupoDeSoltos[]; porFactory?: Record<string, number> }>(tarefaInvalida ? null : `/api/runs?${params}`, 0, { trocando: true });
  // a pílula com a hora da lista só entra depois de montada: no HTML do servidor ela sairia junto da do cabeçalho
  const [montada, setMontada] = useState(false);
  useEffect(() => setMontada(true), []);
  // com a factory escolhida, a conta das linhas vem de um pedido sem ela (`limit=1`, com o mesmo período: só a conta); sem factory, da própria lista
  const conta = new URLSearchParams(periodo);
  conta.set("limit", "1");
  const semFactoria = useBusca<{ count: number; porFactory?: Record<string, number> }>(factory ? `/api/runs?${conta}` : null);
  const contas = factory ? semFactoria.data : data;
  // a conta de cada linha da faixa; sem `porFactory` (ainda não chegou ou falhou), a linha fica vazia, nunca zero
  const numeros = useMemo<Numeros>(() => (!lateral && contas?.porFactory ? { texto: escreve, total: contas.count, porId: contas.porFactory } : null), [contas, lateral]);
  // o título da aba vai para a faixa, e a conta para as linhas dela (ao lado de uma execução aberta, nenhum dos dois)
  useEffect(() => {
    if (lateral) return;
    mostraTitulo("Execuções");
    return () => mostraTitulo(null);
  }, [lateral, mostraTitulo]);
  useEffect(() => {
    mostraNumeros(numeros);
    return () => mostraNumeros(null);
  }, [numeros, mostraNumeros]);
  const nomeDaFactory = (factory === null ? "" : (fabricas?.find((f) => f.id === factory)?.nome ?? factory)).replace(/^Factory /, "");
  // se /api/tarefas falhar, o select fica só com "Todas as tarefas" e a lista segue; na factory, só as tarefas dela
  const tarefas = useBusca<{ tarefas: TarefaComTotais[] }>(factory ? `/api/tarefas?${new URLSearchParams({ factory })}` : "/api/tarefas").data?.tarefas ?? [];
  const tarefaDaExecucao = tarefaDeCadaExecucao(tarefas);
  // o item aberto (?run=) leva aria-current; a lista só aparece sem ?run=, então hoje ninguém o marca
  const aberto = urlAtual.get("run");
  const filtering = !!query || onlyWorkers;
  /** Tira a busca e o filtro e volta à primeira página. */
  const limpar = () => {
    setSearch("");
    setOnlyWorkers(false);
    setLimite(PAGINA);
  };
  // na lista, a escolha é o recorte do endereço: troca a URL sem recarregar, e "Todas as tarefas" tira qualquer recorte
  /** Escolhe a tarefa: na lista vai para o endereço; ao lado de uma execução aberta fica só na tela. */
  const escolherTarefa = (valor: string | null) => {
    setLimite(PAGINA);
    if (lateral) {
      setTarefaLocal(valor);
      return;
    }
    // com `null` no lugar do state, o Next acompanha a troca: a faixa e as abas leem o recorte novo
    window.history.replaceState(null, "", `${window.location.pathname}${valor === null ? "" : `?tarefa=${valor}`}`);
  };
  const vazioDaTarefa = <Estado tipo="vazio" texto={t("Nenhuma execução para esta tarefa.")} />;
  // os atalhos da linha (só na lista larga, por CSS): sem execução aberta ao lado; a tarefa some dentro do recorte de uma tarefa
  /** Atalhos para a tarefa e os traces da execução; com execução aberta ao lado, nenhum. */
  const atalhos = (r: ListedRun) => {
    if (aberto !== null) return null;
    const da = tarefa === null ? tarefaDaExecucao.get(r.id) : undefined;
    return (
      <>
        {da && (
          <>
            <Sigla numero={da.numero} chave={siglas[da.numero]} />
            <a className="run-atalho run-tarefa" data-testid="run-tarefa" href={`/tarefas/${da.numero}`} title={da.titulo}>
              {r.label === da.titulo ? t("Abrir a tarefa") : t("Tarefa: {titulo}", { titulo: da.titulo })}
            </a>
          </>
        )}
        <a className="run-atalho" data-testid="run-traces" href={`/traces?run=${r.id}`}>{contagem(r.runIds.length, "{n} trace", "{n} traces")}</a>
      </>
    );
  };
  /** As linhas da lista; execução sem custo aparece como falta de dado. */
  const items = (list: ListedRun[]) => (
    <ul className="run-lista">
      {list.map((r) => (
        <li key={r.id} className="run-item" data-testid="run-item" data-run-id={r.id} aria-current={String(r.id) === aberto ? "true" : undefined}>
          <a className="run-nome" data-testid="run-nome" href={`/?run=${r.id}`} title={rotuloNaTela(r.label)}>{rotuloNaTela(r.label)}</a>
          <span className="run-de">
            <span className="muted run-projeto" data-testid="run-projeto" title={textoDoSubtitulo(r)}>
              <Subtitulo r={r} />
            </span>
            {atalhos(r)}
          </span>
          <span className="run-selos" data-testid="run-selos">
            {r.workers > 0 && <Selo icone="◆" partido>{contagem(r.workers, "{n} WORKER", "{n} WORKERS")}</Selo>}
            {r.judges > 0 && <Selo icone="◇" partido>{contagem(r.judges, "{n} JUIZ", "{n} JUÍZES")}</Selo>}
            {r.over200k > 0 && <Selo icone="▲" partido>{t("{n} acima de 200k", { n: int(r.over200k) })}</Selo>}
            <Selo icone={ICONE_STATUS[r.status] ?? "○"} cor={COR_STATUS[r.status]}>{statusDe(r.status)}</Selo>
          </span>
          <span className="muted run-data" data-testid="run-data" title={dateTime(r.startedAt)}>{dataCurta(r.startedAt)}</span>
          <span className="run-custo" data-testid="run-custo">
            {r.nanoUsd === null ? usd(null) : <Num text={usd(r.nanoUsd, r.missing)} field="usd" src={{ field: "usd", runs: r.runIds.join(",") }} />}
          </span>
        </li>
      ))}
    </ul>
  );
  /** Os soltos agrupados, recolhidos, com os motivos. */
  const gruposDoDia = (lista: GrupoDeSoltos[]) => lista.map((g) => (
    <details key={g.key} className="run-grupo" data-testid="run-grupo">
      <summary data-testid="run-grupo-titulo">{grupoTitulo(g.runs.length, g.repo, diaCurto(g.dia))}</summary>
      <p className="muted run-grupo-motivo" data-testid="run-grupo-motivo">{g.motivos.map((m) => t("{n}: {motivo}", { n: int(m.n), motivo: motivo(m.motivo) })).join(" · ")}</p>
      {items(g.runs)}
    </details>
  ));
  const grupos = gruposDoDia(data?.grupos ?? []);
  // soltos de antes do registro: um só grupo, recolhido, no fim da lista
  const antigos = data?.antigos ?? [];
  const nAntigos = antigos.reduce((n, g) => n + g.runs.length, 0);
  // com recorte (tarefa ou factory), `all` já vem filtrado pelo servidor: o contador usa `count`
  const nDaTarefa = tarefaInvalida ? 0 : data?.count;
  const contadorDoDado =
    tarefa !== null
      ? nDaTarefa === undefined ? "" : contagem(nDaTarefa, "{n} execução desta tarefa", "{n} execuções desta tarefa")
      : factory !== null
        ? data ? contagem(data.count, "{n} execução desta factory", "{n} execuções desta factory") : ""
        : data
          ? filtering
            ? t(data.all === 1 ? "{n} de {total} execução" : "{n} de {total} execuções", { n: int(data.count), total: int(data.all) })
            : contagem(data.all, "{n} execução", "{n} execuções")
          : "";
  // as que uma conversa de bot chamou não têm linha em Todas, só na factory delas: a diferença entre a soma das factories e o total
  const nosBots = data?.porFactory ? Object.values(data.porFactory).reduce((soma, n) => soma + n, 0) - data.count : 0;
  // com a troca em curso, o número é o do dado antigo: some até o novo chegar (nenhum número fica sob outro nome)
  const contador = trocando ? "" : contadorDoDado;
  return (
    <>
      {/* com `tarefa` inválida a lista não pede nada: fica a pílula do cabeçalho */}
      {montada && !lateral && !tarefaInvalida && <AoVivo dados={certo} />}
      <div className="card run-filtros" data-testid="run-filtros">
        <label className="busca">
          {t("Buscar")}{" "}
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setLimite(PAGINA);
            }}
          />
        </label>
        <label>
          <input
            type="checkbox"
            checked={onlyWorkers}
            onChange={(e) => {
              setOnlyWorkers(e.target.checked);
              setLimite(PAGINA);
            }}
          />{" "}
          {t("Só com WORKERS")}
        </label>
        <label htmlFor="filtro-tarefa">{t("Tarefa")}</label>
        <select id="filtro-tarefa" value={tarefa ?? ""} onChange={(e) => escolherTarefa(e.target.value || null)}>
          <option value="">{t("Todas as tarefas")}</option>
          {tarefas.map((x) => (
            <option key={x.numero} value={String(x.numero)}>
              {siglas[x.numero] ? `${siglas[x.numero]} ${x.titulo}` : x.titulo}
            </option>
          ))}
        </select>
        <RecorteDaLista />
        <span className="muted" data-testid="run-count">
          {contador}
        </span>
      </div>
      {!lateral && factory === null && tarefa === null && !tarefaInvalida && !trocando && nosBots > 0 && (
        <p className="muted" data-testid="run-nos-bots">
          {contagem(nosBots, "Mais {n} execução aparece dentro da conversa com o bot que a chamou; numa factory ela tem linha própria.", "Mais {n} execuções aparecem dentro das conversas com os bots que as chamaram; numa factory elas têm linha própria.")}
        </p>
      )}
      <div data-testid="run-list" aria-busy={trocando} style={trocando ? { opacity: 0.55 } : undefined}>
        {tarefaInvalida ? (
          vazioDaTarefa
        ) : !data ? (
          falhou ? <Estado tipo="erro" acao={{ rotulo: t("Tentar de novo"), onClick: tentar }} /> : <Estado tipo="carregando" linhas={6} />
        ) : data.runs.length === 0 && grupos.length === 0 && antigos.length === 0 ? (
          // com filtro ligado, a culpa é dele; sem filtro, o recorte diz que não há nada dele ainda (sem botão de limpar)
          filtering ? (
            <Estado tipo="vazio" texto={t("Nenhuma execução neste filtro")} acao={{ rotulo: t("Limpar filtros"), onClick: limpar }} />
          ) : tarefa !== null ? (
            vazioDaTarefa
          ) : factory !== null ? (
            // a factory sem execução: diz o nome e leva de volta a todas (o período fica no endereço)
            <Estado
              tipo="vazio"
              texto={t("A factory «{nome}» ainda não tem execuções.", { nome: nomeDaFactory })}
              acao={{ rotulo: t("Todas as factories"), onClick: /** Volta a mostrar todas as factories, mantendo o resto do endereço. */ () => window.history.pushState(null, "", `${rota}${enderecoDaFactory(window.location.search, null)}`) }}
            />
          ) : (
            <Estado tipo="vazio" texto={t("Nenhuma execução registrada.")} acao={{ rotulo: t("Atualizar"), onClick: tentar }} />
          )
        ) : (
          <>
            {grupos}
            <Capped items={data.runs} render={items} />
            {data.count > data.runs.length && (
              <button type="button" data-testid="run-mais" onClick={() => setLimite(limite + PAGINA)}>
                {t("Carregar mais ({n})", { n: int(data.count - data.runs.length) })}
              </button>
            )}
            {antigos.length > 0 && (
              <details className="run-grupo" data-testid="run-grupo-antigos">
                <summary data-testid="run-grupo-antigos-titulo">
                  {t(nAntigos === 1 ? "De antes de 21/12/2026: {n} WORKER sem SUPERVISOR conhecido" : "De antes de 21/12/2026: {n} WORKERS sem SUPERVISOR conhecido", { n: int(nAntigos) })}
                </summary>
                {gruposDoDia(antigos)}
              </details>
            )}
            {factory !== null && <p className="muted">{t("Uma execução que trabalhou para mais de uma factory conta em cada uma.")}</p>}
          </>
        )}
      </div>
    </>
  );
}
