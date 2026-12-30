"use client";
import { Capped } from "./Capped";
import { CappedRemoto } from "./CappedRemoto";
import { DiaADia } from "./DiaADia";
import { type ReactNode, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { BlocoTarefas, CostStateDiff, FinopsPagina, Metric } from "@/server/metrics";
import type { PeriodKey } from "@/lib/period";
import { dateTime, dolar, horaDoDia, int, LABELS, modeloCurto, signed, usd, value } from "./format";
import { useIdioma } from "./Idioma";
import { useCaminho, type Numeros } from "./Caminho";
import { enderecoDaFactory, enderecoDoPeriodo, useFactory, usePeriodo } from "./FactoryNoTopo";
import type { Escolha } from "./tokenomics/filtro";
import { type Chave, datas, EMPRESAS, IDIOMAS, localAtual, t, traduz } from "@/lib/idioma";
import { Estado } from "./Estado";
import { AoVivo } from "./AoVivo";
import { useLiveCalmo } from "./data";
import { Num, type Source } from "./Provenance";
import { Barras } from "./Barras";
import { porCusto } from "@/lib/barras";
import { fatia } from "@/lib/dias";
import { type Operacao, SEM_FABRICA } from "@/lib/operacoes";
import { ESCOLHAS, type Escolhas, UltimasOperacoes } from "./UltimasOperacoes";
import { TempoECusto } from "./TempoECusto";
import { RelatorioBarra, RelatorioCabecalho, useImpressao } from "./RelatorioFinops";
import { blocosDoRelatorio } from "@/lib/relatorio";

type Result = FinopsPagina & { tarefas?: BlocoTarefas };
type Row = { key: string; metric: Metric };
type Query = { period: PeriodKey; from?: string; to?: string; project?: string; factory?: string };
/** Uma carga inteira: a resposta de /api/finops, o pedido que a gerou e a hora. Sem `data`, a carga falhou. `base` é o pedido sem a factory da faixa. */
type Snapshot = { query: Query; base: Query; data?: Result; at?: string; certo?: number };
const TIMEOUT_MS = 30_000;
// falhou a carga: tenta de novo sozinho, como as outras abas (RETRY_MS de data.ts)
const RETRY_MS = 2000;
// espera depois da última mudança de filtro, antes de pedir a busca de novo
const DEBOUNCE_MS = 300;
/** As formas de cobrança do topo, nesta ordem. `segue` vem depois da fatia, após `junta`; `unica` é a nota do primeiro cartão quando só esta forma teve chamada. */
const FORMAS = [
  { key: "subscription", id: "kpi-assinatura", titulo: "Pela assinatura", junta: " ", segue: "do equivalente", unica: "(estimativa) · tudo pela assinatura" },
  { key: "api", id: "kpi-api", titulo: "Pago por uso", junta: " ", segue: "do equivalente", unica: "(estimativa) · tudo pago por uso" },
  { key: "unknown", id: "kpi-sem-cobranca", titulo: "Cobrança não identificada", junta: " · ", segue: "o painel não sabe como foi cobrado", unica: "(estimativa) · o painel não sabe como foi cobrado" },
] as const;
/** Nome curto do modelo, ou a própria chave se não houver. */
const modeloDe = (k: string) => modeloCurto(k) ?? k;
/** O que o servidor escreve no lugar de um projeto: só isto é texto da tela; o resto do nome é dado. */
const RESERVAS: Chave[] = ["cópia temporária", "não registrado"];
/** Traduz os nomes reservados de projeto; qualquer outro é dado e sai como veio. */
const doProjeto = (p: string) => {
  const reserva = RESERVAS.find((r) => r === p);
  return reserva ? t(reserva) : p;
};
/** Quando a tabela foi conferida (datas AAAA-MM-DD): um dia só, ou o intervalo sem repetir o mês e o ano iguais (em inglês o mês vem sempre no começo). */
function conferida(de: string, ate: string) {
  /** Data AAAA-MM-DD escrita como dia/mês/ano. */
  const br = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}`;
  if (de === ate) return t("(conferida em {dia})", { dia: datas(br(de)) });
  const soDia = de.slice(0, 7) === ate.slice(0, 7) && localAtual() !== IDIOMAS.en.lang;
  const inicio = soDia ? de.slice(8, 10) : de.slice(0, 4) === ate.slice(0, 4) ? br(de).slice(0, 5) : br(de);
  return t("(conferida de {inicio} a {fim})", { inicio: datas(inicio), fim: datas(br(ate)) });
}

/** Valor da faixa quando a factory não tem custo calculado (nenhum número real é negativo). */
const SEM_CUSTO = -1;

/** Rótulo do balde de tempo: a hora (no idioma; em português, "14h") quando a chave tem hora, senão dia e mês, com o ano se pedido. */
const bucketLabel = (key: string, year: boolean) => (key.includes("T") ? (localAtual() === IDIOMAS.pt.lang ? `${key.slice(11)}h` : horaDoDia(Number(key.slice(11, 13)) * 60)) : datas(`${key.slice(8, 10)}/${key.slice(5, 7)}${year ? `/${key.slice(0, 4)}` : ""}`));
/** Rótulo de cada projeto como o HTML o mostra: nunca "Todos" (a opção sem filtro) nem igual ao de outro. */
function projectLabels(projects: string[]) {
  const used = new Set(["Todos", t("Todos")]);
  return projects.map((p) => {
    const name = doProjeto(p.replace(/\s+/g, " ").trim()) || t("(sem nome)");
    let label = name === "Todos" ? t("{nome} (projeto)", { nome: name }) : name;
    for (let n = 2; used.has(label); n++) label = `${name} (${n})`;
    used.add(label);
    return [p, label] as const;
  });
}

/** Balde ou total sem execução: o texto que o substitui; `null` quando houve chamada. */
const idleText = (m: Metric) => (m.calls === 0 ? t("nenhuma execução · {custo}", { custo: dolar(0) }) : null);

/** No cartão, o número fica numa linha: só o "parcial (N sem dado)" pode ir para a linha de baixo. */
const custoDoCartao = (m: Metric) => {
  if (m.nanoUsd === null) return value(m, "usd");
  const numero = usd(m.nanoUsd).replace(/ /g, "\u00a0");
  return m.missing ? `${numero} ${t("parcial ({n} sem dado)", { n: m.missing })}` : numero;
};

/** Uma linha de aviso com o ⚠ à frente; o ícone é decorativo, o texto já diz o aviso. */
const Aviso = ({ children }: { children: ReactNode }) => (
  <li>
    <span data-aviso-icone aria-hidden="true">⚠</span> {children}
  </li>
);

/** A diferença contra o cost-state: número por sentido e, a pedido, a fonte de cada execução. */
function CostState({ diff: { over, behind, above, rows, rowsTotal }, more }: { diff: Result["quality"]["costState"]; more: () => Promise<CostStateDiff[]> }) {
  const [open, setOpen] = useState(false);
  /** Monta a tabela do cost-state com as linhas recebidas. */
  const table = (list: typeof rows) => (
    <div className="scroll">
      <table>
        <thead>
          <tr>
            {(["Execução", "Projeto", "Modelo", "Diferença (US$)", "Diferença (tokens)", "Linha do cost-state", "Linha do transcript"] as const).map((h) => (
              <th key={h}>{t(h)}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {list.map((r) => (
            <tr key={r.id} data-testid="cost-state-row">
              <th scope="row">{r.id}</th>
              <td>{doProjeto(r.project)}</td>
              <td>{r.models.join(", ")}</td>
              <td>{signed(r.usd)}</td>
              <td>{int(r.tokens)}</td>
              <td><code>{r.costState}</code></td>
              <td>{r.transcript === null ? t("sem chamada local") : <code>{r.transcript}</code>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
  return (
    <Aviso>
      {t("Há diferença para o cost-state do Claude Code.")}{" "}
      <span>
        {over.runs > 0 && (
          <span>
            {t(
              over.runs === 1
                ? "O cost-state do Claude Code registra {custo} ({tokens} tokens) a mais em {n} execução, sem registro nos arquivos locais. O total acima conta só o que tem fonte."
                : "O cost-state do Claude Code registra {custo} ({tokens} tokens) a mais em {n} execuções, sem registro nos arquivos locais. O total acima conta só o que tem fonte.",
              { custo: signed(over.usd), tokens: int(over.tokens), n: int(over.runs) },
            )}{" "}
          </span>
        )}
        {behind.runs > 0 && (
          <span>
            {t(behind.runs === 1 ? "Em {n} sessão ainda aberta o cost-state está atrasado ({custo})." : "Em {n} sessões ainda abertas o cost-state está atrasado ({custo}).", { n: int(behind.runs), custo: signed(behind.usd) })}{" "}
          </span>
        )}
        {above.runs > 0 && (
          <span>
            {t(above.runs === 1 ? "Em {n} execução encerrada o painel está acima do cost-state do Claude Code ({custo})." : "Em {n} execuções encerradas o painel está acima do cost-state do Claude Code ({custo}).", { n: int(above.runs), custo: signed(above.usd) })}{" "}
          </span>
        )}
      </span>
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}>
        {t("ver a fonte")}
      </button>
      {open && <CappedRemoto items={rows} total={rowsTotal} more={more} render={table} />}
    </Aviso>
  );
}

/** Uma linha por chave, um número por coluna, cada um com a fonte do seu recorte. */
function Rows({ head, rows, fields, label, source, shown }: { head: string; rows: Row[]; fields: string[]; label: (k: string) => string; source?: (k: string) => Source; shown?: number }) {
  // a tabela de tokens (sem coluna de US$) conta o vazio em tokens
  /** Texto de linha sem execução; sem coluna de dólar, conta o vazio em tokens. */
  const idle = (m: Metric) => (idleText(m) && !fields.includes("usd") ? t("nenhuma execução · 0 tokens") : idleText(m));
  /** O número com o botão da fonte, quando há fonte; senão, o texto puro. */
  const numero = (text: string, k: string, f: string) => (source ? <Num text={text} src={{ ...source(k), field: f }} field={f} /> : text);
  /** Monta a tabela com uma linha por chave; linha sem execução ocupa todas as colunas com o aviso. */
  const table = (list: Row[]) => (
    <div className="scroll">
      <table>
        <thead>
          <tr>
            <th>{head}</th>
            {fields.map((f) => (
              <th key={f}>{t(LABELS[f]!)}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {list.map((r) => (
            <tr key={r.key}>
              <th scope="row" style={{ fontWeight: 600 }}>{label(r.key)}</th>
              {idle(r.metric) ? (
                <td colSpan={fields.length}>
                  {numero(idle(r.metric)!, r.key, fields[0]!)}
                </td>
              ) : (
                fields.map((f) => (
                  <td key={f}>
                    {numero(value(r.metric, f), r.key, f)}
                  </td>
                ))
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
  return <Capped items={rows} render={table} shown={shown} />;
}

/** O período do endereço como o pedido da API: `period`, e `from` e `to` só no intervalo (sem chave vazia, que a API leria como texto). */
function periodoDoEndereco(e: Escolha): Pick<Query, "period" | "from" | "to"> {
  return e.p === "intervalo" && e.de && e.ate ? { period: e.p, from: e.de, to: e.ate } : { period: e.p };
}

/** Página FinOps: custo equivalente em API (estimativa), dias, barras, tempo e operações; mostra carregando, erro ou factory inexistente. */
export function Finops() {
  useIdioma();
  // o título mora na faixa
  const { mostraTitulo, mostraNumeros } = useCaminho();
  useLayoutEffect(() => {
    mostraTitulo("FinOps");
    return () => mostraTitulo(null);
  }, [mostraTitulo]);
  const factory = useFactory();
  // o período é o do endereço (a faixa do alto o troca): a carga começa com ele e o efeito abaixo segue as trocas
  const { escolha: periodo } = usePeriodo();
  // cada objeto é um pedido: trocar o filtro ou pedir de novo cria outro, e só a resposta do atual aparece
  const [query, setQuery] = useState<Query>(() => periodoDoEndereco(periodo));
  useEffect(() => {
    const novo = periodoDoEndereco(periodo);
    setQuery((q) => {
      if (q.period === novo.period && q.from === novo.from && q.to === novo.to) return q;
      // o Projeto fica; o intervalo antigo sai antes do novo entrar
      const { from: _de, to: _ate, ...resto } = q;
      return { ...resto, ...novo };
    });
  }, [periodo.p, periodo.de, periodo.ate]);
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const pedido = useMemo<Query>(() => (factory === null ? query : { ...query, factory }), [query, factory]);
  // os blocos recolhidos guardam o que a pessoa abriu: a carga desmonta a página, o estado fica aqui
  const [maisAberto, setMaisAberto] = useState(false);
  const [avisosAbertos, setAvisosAbertos] = useState(false);
  const { imprimindo, quando } = useImpressao();
  // a faixa aberta embaixo dos cartões (uma por vez, pelo id do card): segue de um período para o outro
  const [faixa, setFaixa] = useState<string | null>(null);
  /** Propriedades que abrem ou fecham uma das faixas de barras, uma por vez. */
  const daFaixa = (id: string) => ({ id, aberta: faixa === id, muda: /** Abre a faixa deste cartão ou fecha a que estiver aberta. */ (abre: boolean) => setFaixa(abre ? id : null) });
  // a ordem, a quantidade e os filtros da lista de operações seguem de um período para o outro (B-5)
  const [escolhas, setEscolhas] = useState<Escolhas>(ESCOLHAS);
  // a 1ª carga e o "Tentar de novo" saem na hora; mudança de filtro espera DEBOUNCE_MS
  const primeira = useRef(true);
  const agora = useRef(false);
  // ao vivo: a carga atual se refaz no máximo a cada 30 s, sem zerar os números (eles ficam até a nova chegar)
  const aoVivo = useLiveCalmo(30_000);
  useEffect(() => {
    if (aoVivo > 0) agora.current = true;
  }, [aoVivo]);
  useEffect(() => {
    const espera = primeira.current || agora.current ? 0 : DEBOUNCE_MS;
    primeira.current = false;
    agora.current = false;
    let dropped = false;
    let request: AbortController | undefined;
    let limit: ReturnType<typeof setTimeout> | undefined;
    let pending: ReturnType<typeof setTimeout> | undefined;
    let retry: ReturnType<typeof setTimeout> | undefined;
    // cada tentativa tem o seu pedido e o seu limite; a falha espera RETRY_MS e tenta de novo, até dar certo
    /** Pede a carga de /api/finops; falhando, mantém os números na tela e tenta de novo. */
    const busca = () => {
      const tentativa = new AbortController();
      request = tentativa;
      const limite = setTimeout(() => tentativa.abort(), TIMEOUT_MS);
      limit = limite;
      fetch(`/api/finops?${new URLSearchParams(pedido)}`, { signal: tentativa.signal })
        .then(async (r) => {
          if (!r.ok) throw new Error(String(r.status));
          return { data: await r.json(), certo: Date.parse(r.headers.get("x-dados-de") ?? "") || Date.now() };
        })
        .then(({ data, certo }) => {
          if (dropped) return;
          setSnapshot({ query: pedido, base: query, data, at: new Date().toISOString(), certo });
        })
        .catch(() => {
          if (dropped) return;
          // a falha de uma atualização ao vivo não zera os números que já estão na tela; a hora deles segue na pílula
          setSnapshot((atual) => (atual?.query === pedido && atual.data ? atual : { query: pedido, base: query }));
          retry = setTimeout(busca, RETRY_MS);
        })
        .finally(() => clearTimeout(limite));
    };
    if (espera) pending = setTimeout(busca, espera);
    else busca();
    return () => {
      dropped = true;
      clearTimeout(pending);
      clearTimeout(retry);
      clearTimeout(limit);
      request?.abort();
    };
  }, [pedido, aoVivo]);
  const current = snapshot?.query === pedido ? snapshot : null;
  // só a factory mudou e o novo não chegou: o que está na tela fica, com o pedido que o gerou
  const mostrado = current ?? (snapshot?.data && snapshot.base === query ? snapshot : null);
  const data = mostrado?.data;
  // o bloco de tarefas lista as factories declaradas; fora dele, a escolhida não existe
  const naoExiste = factory !== null && current?.data?.tarefas !== undefined && !current.data.tarefas.porFactory.some((x) => x.factory === factory);
  const { period, project = "", ...dates } = query;
  /** Refaz a carga atual na hora. */
  const reload = () => {
    agora.current = true;
    setQuery({ ...query });
  };
  // o escolhido continua na lista mesmo que ela não o traga (ou não tenha chegado)
  const projects = [...new Set([...(snapshot?.data?.projects ?? []), project])].filter((p): p is string => !!p).sort();
  // o rótulo de cada projeto, como o filtro o mostra; a chave vazia também precisa de um (a lista do filtro não a traz)
  const rotuloDoProjeto = new Map(projectLabels([...new Set([...projects, ...(data?.byProject ?? []).map((r) => r.key)])]));
  /** Rótulo do projeto como o filtro o mostra. */
  const projetoDe = (k: string) => rotuloDoProjeto.get(k) ?? doProjeto(k);
  // da mais cara para a mais barata, e o que não é de nenhuma factory por último
  const porFabrica = porCusto(snapshot?.data?.byFactory ?? []).sort((a, b) => Number(a.key === SEM_FABRICA) - Number(b.key === SEM_FABRICA));
  const nomesDasFabricas = new Map(porFabrica.flatMap((r) => (r.nome ? [[r.key, r.nome] as const] : [])));
  /** Nome da factory pela chave; sem factory ou sem nome, diz isso. */
  const fabricaDe = (k: string) => (k === SEM_FABRICA ? t("Sem factory") : (nomesDasFabricas.get(k) ?? t("(sem nome)")));
  // "Por factory" mostra todas, mesmo com uma escolhida: a base das fatias é a soma delas
  const totalDasFabricas = porFabrica.reduce<number | null>((soma, r) => (r.metric.nanoUsd === null ? soma : (soma ?? 0) + r.metric.nanoUsd), null);
  // a conta de cada linha da faixa: o custo da factory em dólar (byFactory). A faixa só recebe números, então o "custo não calculado" é o SEM_CUSTO, que a tela nunca mostra como número
  const numeros = useMemo<Numeros>(() => {
    const byFactory = snapshot?.data?.byFactory;
    if (!byFactory) return null;
    const porId: Record<string, number> = {};
    for (const r of byFactory) porId[r.key] = r.metric.nanoUsd ?? SEM_CUSTO;
    return { texto: /** Escreve o número de uma factory na faixa; sem custo calculado, diz isso em vez de um valor. */ (n) => (n === SEM_CUSTO ? t("custo não calculado") : usd(n)), total: totalDasFabricas ?? SEM_CUSTO, porId };
  }, [snapshot, totalDasFabricas]);
  useEffect(() => {
    mostraNumeros(numeros);
    return () => mostraNumeros(null);
  }, [numeros, mostraNumeros]);
  // a tabela de preços não muda com o período: a linha fica enquanto a próxima carga não chega
  const fontes = snapshot?.data?.fontes ?? [];
  // um dia clicado na barra de dias vira o intervalo de um dia só, no endereço (a faixa mostra Personalizado com ele)
  /** Põe no endereço o intervalo de um só dia, o clicado. */
  const vaiParaDia = (dia: string) => window.history.replaceState(null, "", `${window.location.pathname}${enderecoDoPeriodo(window.location.search, "intervalo", { de: dia, ate: dia })}`);
  // a fonte pede as datas que o instantâneo resolveu, nunca o período relativo (o dia pode virar com a tela aberta)
  /** Data AAAA-MM-DD, em São Paulo, de um instante em ms. */
  const day = (ms: number) => new Date(ms).toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
  /** Parâmetros da fonte de um número: o pedido da tela com as datas que a carga resolveu. */
  const src = (extra: Source = {}) => ({
    ...mostrado!.query,
    period: "intervalo",
    from: day(Date.parse(String(data!.range.from))),
    to: day(Date.parse(String(data!.range.to)) - 1), // `range.to` é exclusivo
    ...extra,
  });
  // o resto de uma lista longa: o mesmo recorte que a carga resolveu (`src()`), nunca o período relativo; `mais` soma o que só essa lista pede (a foto)
  /** Busca o resto de uma lista longa no mesmo recorte da carga; erro de status lança. */
  const resto = <T,>(more: "costState" | "operacoes", mais: Source = {}) => {
    const params = new URLSearchParams(Object.entries({ ...src(), ...mais, more }).filter(([, v]) => v !== undefined && v !== "").map(([k, v]) => [k, String(v)]));
    return fetch(`/api/finops?${params}`)
      .then((r) => {
        if (!r.ok) throw new Error(String(r.status));
        return r.json() as Promise<{ rows: T[] }>;
      })
      .then((j) => j.rows);
  };
  const since = data?.dataSince && Date.parse(data.dataSince) > Date.parse(String(data.range.from)) ? dateTime(data.dataSince).slice(0, 10) : null;
  // o ano entra quando as datas do recorte, ou o começo de uma semana dele, caem em anos diferentes
  const years = data ? new Set([src().from, src().to, ...data.buckets.map((b) => b.key)].map((d) => d.slice(0, 4))).size > 1 : false;
  /** Rótulo do balde, com o ano quando o recorte cruza anos. */
  const when = (k: string) => bucketLabel(k, years);
  const q = data?.quality;
  // a carga traz 30 linhas do cost-state e o total; resposta antiga sem o total conta as linhas que vieram
  const costTotal = q ? (q.costState.rowsTotal ?? q.costState.rows.length) : 0;
  // um item por aviso: a contagem do título é o tamanho desta lista
  const avisos: ReactNode[] = [];
  if (q && q.undatedCalls > 0) avisos.push(<Aviso key="sem-instante">{t("Há chamadas sem instante registrado: ficam fora de qualquer período.")}</Aviso>);
  if (q && q.unpricedCalls > 0) avisos.push(<Aviso key="sem-preco">{t("Há chamadas sem preço neste período: o equivalente é parcial.")}</Aviso>);
  if (q && q.callsWithoutTokens > 0)
    avisos.push(
      <Aviso key="sem-tokens">
        {t(q.callsWithoutTokens === 1 ? "{n} chamada sem registro de tokens nos arquivos locais: não entra no equivalente." : "{n} chamadas sem registro de tokens nos arquivos locais: não entram no equivalente.", { n: int(q.callsWithoutTokens) })}
      </Aviso>,
    );
  if (q && q.ignoredLines > 0)
    avisos.push(
      <Aviso key="linhas">
        {t("Há linhas ignoradas na leitura: ver")} <a href="/ingestao">{t("Ingestão")}</a>.
      </Aviso>,
    );
  // o cost-state lista execuções: não vai ao papel
  if (q && costTotal > 0 && !imprimindo) avisos.push(<CostState key="custo" diff={q.costState} more={() => resto<CostStateDiff>("costState")} />);
  // uma forma só repetiria o número do custo: o cartão só existe quando há mais de uma com chamada
  const formas = data
    ? FORMAS.flatMap((f) => {
        const metric = data.byBilling.find((r) => r.key === f.key)?.metric;
        return metric && metric.calls > 0 ? [{ ...f, metric }] : [];
      })
    : [];
  const unica = formas.length === 1 ? formas[0] : undefined;
  const cartoes = formas.length > 1 ? formas : [];
  // os filtros são os do pedido que gerou o que está na tela
  const filtroDaPagina = { factory: mostrado?.query.factory ?? "", projeto: mostrado?.query.project ?? "" };
  const blocos = blocosDoRelatorio({ ...filtroDaPagina, factoryDoCartao: escolhas.filtro.factory ?? "" });
  return (
    <main className="page finops" data-por-factory={blocos.porFactory ? undefined : "fora"} data-tempo={blocos.tempo}>
      <div className="ao-cab">
        {data && !naoExiste && current && <RelatorioBarra semFiltro={blocos.semFiltro} />}
        <AoVivo dados={mostrado?.certo ?? null} />
      </div>
      {data && !naoExiste && (
        <RelatorioCabecalho
          periodo={datas(traduz(data.range.label))}
          factory={filtroDaPagina.factory ? fabricaDe(filtroDaPagina.factory) : undefined}
          projeto={filtroDaPagina.projeto ? projetoDe(filtroDaPagina.projeto) : undefined}
          quando={quando}
        />
      )}
      <p className="muted">{t("Equivalente em API (estimativa): tokens × preço de tabela. É ≈, não é cobrança.")}</p>
      {fontes.length > 0 && (
        <p className="muted" data-testid="finops-fontes">
          {t("Cada modelo usa a tabela da sua empresa:")}{" "}
          {fontes.map((f, i) => (
            <span key={f.empresa}>
              {i > 0 && " · "}
              <a href={f.url} target="_blank" rel="noopener noreferrer">
                {EMPRESAS[f.empresa] ?? f.empresa}
              </a>{" "}
              {conferida(f.de, f.ate)}
            </span>
          ))}
          . {t("Antigravity e Grok ainda não entram na conta.")}
        </p>
      )}
      <section className="card filtros" data-testid="finops-filtros" aria-label={t("Filtros")}>
        <div className="campos">
          <label>
            {t("Projeto")}{" "}
            <select data-testid="finops-project" value={project} onChange={(e) => setQuery({ period, ...dates, ...(e.target.value ? { project: e.target.value } : {}) })}>
              <option value="">{t("Todos")}</option>
              {projectLabels(projects).map(([p, label]) => (
                <option key={p} value={p}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        </div>
      </section>
      {!mostrado && <Estado tipo="carregando" />}
      {current && !data && <Estado tipo="erro" acao={{ rotulo: t("Tentar de novo"), testid: "finops-retry", onClick: reload }} />}
      {naoExiste && (
        <div className="aviso-factory" role="status">
          <p>{t("A factory «{id}» não existe.", { id: factory })}</p>
          <button type="button" onClick={() => window.history.pushState(null, "", `${window.location.pathname}${enderecoDaFactory(window.location.search, null)}`)}>
            {t("Todas as factories")}
          </button>
        </div>
      )}
      {data && !naoExiste && (
        <div className="finops-dados" aria-busy={!current} inert={!current}>
          <div className="periodo-linha">
            <p data-testid="period-label">{datas(traduz(data.range.label))}</p>
            <p className="muted" data-testid="loaded-at">{t("dados de {quando}", { quando: dateTime(mostrado?.at ?? null) })}</p>
            {since && <p className="muted" data-testid="data-since">{t("dados desde {dia}", { dia: since })}</p>}
          </div>
          {/* o topo: o custo e como ele foi pago; cada forma com chamada tem o seu cartão, e a fatia dela no equivalente */}
          <section className="kpis" data-testid="finops-kpis" aria-label={t("Indicadores")}>
            <h2 className="sr-only">{t("Indicadores")}</h2>
            <article className="card kpi" data-testid="kpi-custo">
              <h3>{t("Equivalente em API")}</h3>
              <p className="big" data-testid="finops-total">
                <Num text={idleText(data.total) ?? custoDoCartao(data.total)} src={src({ field: "usd" })} />
              </p>
              <p className="muted">{t(unica ? unica.unica : "(estimativa)")}</p>
            </article>
            {cartoes.map((f) => {
              const parte = fatia(f.metric.nanoUsd, data.total.nanoUsd);
              return (
                <article className="card kpi" data-testid={f.id} key={f.key}>
                  <h3>{t(f.titulo)}</h3>
                  <p className="big">
                    <Num text={custoDoCartao(f.metric)} src={src({ field: "usd", billing: f.key })} />
                  </p>
                  <p className="muted">
                    {parte ? (
                      <>
                        <span data-testid="finops-fatia">{parte}</span>
                        {f.junta}
                        {t(f.segue)}
                      </>
                    ) : (
                      t("custo não calculado")
                    )}
                  </p>
                </article>
              );
            })}
          </section>
          <DiaADia buckets={data.buckets} bucket={data.range.bucket} total={data.total} label={when} source={(k) => src({ bucket: k })} onDay={vaiParaDia} />
          {/* modelo, projeto e factory em barras, lado a lado (barras.css); a tabela inteira, do maior custo para o menor, abre numa faixa embaixo deles */}
          <div className="barras-par">
            <Barras {...daFaixa("finops-tabela-model")} titulo={t("Por modelo")} plural="modelos" linhas={data.byModel} total={data.total.nanoUsd} nome={modeloDe} source={(k) => src({ model: k })}>
              <Rows head={t("Modelo")} rows={porCusto(data.byModel)} fields={["usd", "total"]} label={modeloDe} source={(k) => src({ model: k })} shown={data.byModel.length} />
            </Barras>
            <Barras {...daFaixa("finops-tabela-project")} titulo={t("Por projeto")} plural="projetos" linhas={data.byProject} total={data.total.nanoUsd} nome={projetoDe} dica={doProjeto} source={(k) => src({ project: k })}>
              <Rows head={t("Projeto")} rows={porCusto(data.byProject)} fields={["usd", "total"]} label={projetoDe} source={(k) => src({ project: k })} shown={data.byProject.length} />
            </Barras>
            <Barras {...daFaixa("finops-tabela-factory")} titulo={t("Por factory")} plural="factories" linhas={porFabrica} total={totalDasFabricas} nome={fabricaDe} fixa={SEM_FABRICA} notaFixa={{ href: "/factories/sem-factory", texto: t("Conversas com os bots, agentes sem SUPERVISOR conhecido e outras pastas") }} source={(k) => src({ factory: k })}>
              <Rows head={t("Factory")} rows={porFabrica} fields={["usd", "total"]} label={fabricaDe} source={(k) => src({ factory: k })} shown={porFabrica.length} />
            </Barras>
          </div>
          <TempoECusto bloco={data.tarefas} periodo={datas(traduz(data.range.label))} fabrica={mostrado!.query.factory ?? escolhas.filtro.factory} />
          {/* as últimas operações: a lista vem uma vez por carga (a foto dela); trocar o período desmonta o card e a escolha segue aqui */}
          <UltimasOperacoes
            key={data.foto}
            carrega={() => resto<Operacao>("operacoes", { foto: data.foto })}
            total={data.total}
            escolhas={escolhas}
            muda={setEscolhas}
            projeto={projetoDe}
            fabricas={nomesDasFabricas}
            source={(r) => src({ agent: r.agent, ...(r.model ? { model: r.model } : {}) })}
          />
          {/* o resto do topo, recolhido: tokens, chamadas, agentes e tempo; os números mudam de lugar, a fonte é a mesma */}
          <details className="card recolhido" data-testid="finops-mais-numeros" open={maisAberto} onToggle={(e) => setMaisAberto(e.currentTarget.open)}>
            <summary>
              <h2>{t("Mais números")}</h2>
            </summary>
            <div className="kpis">
              {/* sem execução, o custo já diz tudo: o cartão de tokens não aparece */}
              {!idleText(data.total) && (
                <article className="kpi" data-testid="kpi-tokens">
                  <h3>{t("Tokens")}</h3>
                  <p className="big" data-field="total">
                    <Num text={value(data.total, "total")} src={src({ field: "total" })} />
                  </p>
                </article>
              )}
              <article className="kpi" data-testid="kpi-chamadas">
                <h3>{t("Chamadas")}</h3>
                <p className="big" data-field="calls">
                  <Num text={value(data.total, "calls")} src={src({ field: "calls" })} />
                </p>
              </article>
              <article className="kpi" data-testid="kpi-agentes">
                <h3>{t("Agentes")}</h3>
                <p className="big" data-field="agents">
                  <Num text={value(data.total, "agents")} src={src({ field: "agents" })} />
                </p>
              </article>
              <article className="kpi" data-testid="kpi-parede">
                <h3>{t("Tempo somado")}</h3>
                <p className="big" data-field="duracao">
                  <Num text={value(data.total, "duracao")} src={src({ field: "duracao" })} />
                </p>
                <p className="muted">{t("Soma das execuções; as em paralelo contam cada uma.")}</p>
              </article>
            </div>
            {/* detalhe de tokens: uma linha de pares abaixo da grade, com os mesmos números do cartão de Tokens */}
            {!idleText(data.total) && (
              <dl className="tokens-detalhe" data-testid="finops-tokens-detalhe" aria-label={t("Tokens por tipo")}>
                {["input", "output", "cache_write", "cache_read"].map((f) => (
                  <div key={f} data-field={f}>
                    <dt>{t(LABELS[f]!)}</dt>
                    <dd>
                      <Num text={value(data.total, f)} src={src({ field: f })} />
                    </dd>
                  </div>
                ))}
              </dl>
            )}
          </details>
          {/* qualidade do dado: avisos sem número solto; as linhas ignoradas estão em /ingestao. Sem aviso, o bloco não existe; é o último da página */}
          {avisos.length > 0 && (
            <details className="card recolhido avisos" data-testid="finops-avisos" open={avisosAbertos || imprimindo} onToggle={(e) => !imprimindo && setAvisosAbertos(e.currentTarget.open)}>
              <summary>
                <h2>{t(avisos.length === 1 ? "Qualidade do dado: {n} aviso" : "Qualidade do dado: {n} avisos", { n: avisos.length })}</h2>
              </summary>
              <ul className="quality" aria-label={t("Qualidade do dado")}>
                {avisos}
              </ul>
            </details>
          )}
        </div>
      )}
    </main>
  );
}
