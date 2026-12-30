"use client";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { contagem, emOrdem, noPeriodo, plural, seloDaFactory, seloDaTarefa, temposDoBrilho, type Factory, type RespostaFactories, type Selo, type TarefaDaFactory } from "@/lib/factories";
import { datas, t, traduz } from "@/lib/idioma";
import { curto } from "@/lib/numero";
import { useBusca, useLiveCalmo } from "./data";
import { Estado } from "./Estado";
import { Fluxo } from "./Fluxo";
import { Sigla, useSiglas, type Chaves } from "./Sigla";
import { dataComAno, dataCurta, dataDoPasso, int, usd, type PassoDoMarco } from "./format";
import "./factories.css";
import { AoVivo } from "./AoVivo";
import { useCaminho, type Numeros } from "./Caminho";
import { pedidoDoPeriodo, qsDoPeriodo, usePeriodo } from "./FactoryNoTopo";
import type { Escolha } from "./tokenomics/filtro";

/** "no período" no intervalo De e Até; os períodos de calendário, o texto de `noPeriodo`. */
const noPeriodoDaTela = (p: Escolha["p"]): string => (p === "intervalo" ? t("no período") : noPeriodo(p));
/** O período dos atalhos da factory: sempre dito, porque a lista de dentro dela pode ter outro padrão que não a semana. */
const periodoDoAtalho = (e: Escolha): string => (e.p === "intervalo" && e.de && e.ate ? `periodo=intervalo&de=${e.de}&ate=${e.ate}` : `periodo=${e.p}`);

// ao vivo: no máximo um pedido a cada 15 s; o último aviso nunca se perde
const AO_VIVO_MS = 15_000;
const SEM = "sem-factory";
const TAMANHO_DA_LISTA = 10;

// sem DOM (teste em node) não há o que medir
const useMedida = typeof window === "undefined" ? useEffect : useLayoutEffect;

/** Só dinheiro, sem o que falta: "custo não calculado" quando há execução sem preço, "nenhum gasto" quando não há execução. */
const dinheiro = (nano: number | null, execucoes: number) => (nano !== null ? usd(nano) : execucoes === 0 ? t("nenhum gasto") : t("custo não calculado"));

/** "2 chamadas sem custo calculado": a parte sem preço, com a contagem no idioma escolhido. */
const semCusto = (n: number) => t("{n} sem custo calculado", { n: plural(n, "chamada", "chamadas") });

/** Custo do cartão e da linha "Sem factory": agentes (se houve), o dinheiro, a parte sem preço (se houver preço) e os tokens. */
function custoDe(f: { execucoes: number; nanoUsd: number | null; semPreco: number; tokens: number | null }): string {
  const partes = [
    f.execucoes > 0 ? plural(f.execucoes, "agente", "agentes") : null,
    dinheiro(f.nanoUsd, f.execucoes),
    f.nanoUsd !== null && f.semPreco > 0 ? semCusto(f.semPreco) : null,
    f.tokens !== null ? `${curto(f.tokens)} tokens` : null,
  ];
  return partes.filter(Boolean).join(" · ");
}

/** Um número com a sua hora: "3 agora" para o que é de agora, "11 neste mês" para o que é do período. */
const quantas = (n: number, quando: string) => `${int(n)} ${quando}`;

/** "Sem factory" sai da tabela de idioma; as outras, o nome que o servidor manda. */
const nomeDe = (f: Factory) => (f.id === SEM ? t("Sem factory") : f.nome);
/** O resumo de "Sem factory" é texto fixo do servidor; o das outras vem do factories.yaml e não se traduz. */
const resumoDe = (f: Factory) => (f.id === SEM ? traduz(f.resumo) : f.resumo);

/** Os atalhos do cartão: a lista de tarefas, de execuções e de traces dela, no mesmo período. Zero não vira link; sem nenhum, não há lista. */
function AtalhosDaFactory({ f, periodo }: { f: Factory; periodo: string }) {
  /** Endereço de uma lista desta factory, no mesmo período. */
  const alvo = (aba: string) => `${aba}?factory=${f.id}&${periodo}`;
  const itens: [string, string][] = [];
  if (f.tarefas.length > 0) itens.push([alvo("/tarefas"), plural(f.tarefas.length, "tarefa", "tarefas")]);
  if (f.listas.execucoes > 0) itens.push([alvo("/execucoes"), plural(f.listas.execucoes, "execução", "execuções")]);
  if (f.listas.traces > 0) itens.push([alvo("/traces"), plural(f.listas.traces, "trace", "traces")]);
  if (itens.length === 0) return null;
  return (
    <ul data-testid="factory-atalhos" className="factory-atalhos">
      {itens.map(([href, texto]) => (
        <li key={href}>
          <a href={href}>{texto}</a>
        </li>
      ))}
    </ul>
  );
}

/** Selo do estado da factory: símbolo, texto e cor. */
function SeloDe({ selo, testid }: { selo: Selo; testid: string }) {
  return (
    <span data-testid={testid} data-cor={selo.cor} className="factory-selo">
      <span aria-hidden="true">{selo.simbolo}</span>
      {selo.texto}
    </span>
  );
}

/** Título e, à direita, a pílula com a hora dos números da tela (`certo`; null até a primeira resposta). */
function Titulo({ texto, certo }: { texto: string; certo: number | null }) {
  return (
    <div className="ao-cab">
      <h1>{texto}</h1>
      <AoVivo dados={certo} />
    </div>
  );
}

/** Uma data de passo em duas linhas: o dia em cima e a hora embaixo ("23/12" e "14:07"). O espaço entre elas fica no texto; o traço "–" fica sozinho. */
function DiaEHora({ texto }: { texto: string }) {
  const corte = texto.lastIndexOf(" ");
  if (corte < 0) return <span className="d-dia">{texto}</span>;
  return (
    <>
      <span className="d-dia">{texto.slice(0, corte)}</span>{" "}
      <span className="d-hora">{texto.slice(corte + 1)}</span>
    </>
  );
}

/** Uma data de passo na lista da factory: o dia e a hora de Brasília, o traço quando o passo não aconteceu (B-13). */
function colunaDoPasso(testid: string, iso: string | null, passo: PassoDoMarco) {
  const p = dataDoPasso(iso, passo, Date.now());
  return (
    <span data-testid={testid} aria-label={p.rotulo} title={p.dica}>
      <DiaEHora texto={p.texto} />
    </span>
  );
}

/** Sigla e link de uma tarefa na frase do que acontece agora. */
function TarefaDoAgora({ t: tarefa, siglas }: { t: TarefaDaFactory; siglas: Chaves }) {
  return (
    <>
      <Sigla numero={tarefa.numero} chave={siglas[tarefa.numero]} />
      <a className="factory-tarefa-link" href={`/tarefas/${tarefa.numero}`}>
        {tarefa.titulo}
      </a>
    </>
  );
}

/** A frase do que acontece agora, com o link da tarefa quando há uma. `data` formata a última atividade. */
function fraseAgora(f: Factory, siglas: Chaves, data: (iso: string) => string = dataCurta): ReactNode {
  const ordem = emOrdem(f.tarefas);
  if (f.estado === "trabalhando") {
    const ativas = ordem.filter((x) => x.agora);
    const agentes = plural(f.agentesAgora, "agente", "agentes");
    if (ativas.length === 0) return t("{agentes} em conversa, sem tarefa ligada", { agentes });
    const outras = ativas.length - 1;
    return (
      <>
        {t("{agentes} em", { agentes })} <TarefaDoAgora t={ativas[0]!} siglas={siglas} />
        {outras > 0 ? ` ${t("e mais {n}", { n: plural(outras, "tarefa", "tarefas") })}` : ""}
      </>
    );
  }
  if (f.estado === "esperando-voce") {
    const espera = ordem.find((x) => x.estado === "needs_you");
    return espera ? (
      <>
        {t("Espera a sua resposta em")} <TarefaDoAgora t={espera} siglas={siglas} />
      </>
    ) : (
      t("Espera a sua resposta")
    );
  }
  if (f.estado === "parada") return f.ultimaAtividade ? t("Última atividade em {data}", { data: data(f.ultimaAtividade) }) : t("Sem atividade registrada");
  return t("Nenhum agente dela apareceu no painel ainda");
}

/** O que acontece agora. Trabalhando ou esperando o dono, ganha o bloco com a borda na cor do estado. */
function Agora({ f, brilho, siglas }: { f: Factory; brilho: number | undefined; siglas: Chaves }) {
  const exec = f.estado === "trabalhando" ? "andamento" : f.estado === "esperando-voce" ? "esperando" : null;
  if (exec === null) {
    return (
      <p data-testid="factory-agora" className="factory-agora">
        {fraseAgora(f, siglas, dataComAno)}
      </p>
    );
  }
  return (
    <p data-testid="factory-agora" className="factory-agora fac-exec" data-estado={exec} style={exec === "andamento" ? ({ "--brilho-t": `${brilho}s` } as CSSProperties) : undefined}>
      {fraseAgora(f, siglas)}
    </p>
  );
}

/** A descrição até 3 linhas; o botão só existe quando o texto não cabe nelas. */
function Resumo({ texto }: { texto: string }) {
  const ref = useRef<HTMLParagraphElement>(null);
  const [passa, setPassa] = useState(false);
  const [aberto, setAberto] = useState(false);
  useMedida(() => {
    const el = ref.current!;
    /** Vê se a descrição passa de três linhas, para oferecer "Mostrar tudo". */
    const mede = () => setPassa(el.scrollHeight > 3 * parseFloat(getComputedStyle(el).lineHeight) + 1);
    mede();
    const olho = new ResizeObserver(mede);
    olho.observe(el);
    return () => olho.disconnect();
  }, [texto]);
  return (
    <div className="factory-descricao">
      <p ref={ref} data-testid="factory-resumo" className={aberto ? "factory-resumo" : "factory-resumo factory-resumo-curto"}>
        {texto}
      </p>
      {passa && (
        <button type="button" className="factory-mostrar" aria-expanded={aberto} onClick={() => setAberto(!aberto)}>
          {t(aberto ? "Mostrar menos" : "Mostrar tudo")}
        </button>
      )}
    </div>
  );
}

/** Nome da factory, com link para a página dela no mesmo período. */
function NomeDaFactory({ f, escolha }: { f: Factory; escolha: Escolha }) {
  return (
    <a data-testid="factory-link" href={`/factories/${f.id}${qsDoPeriodo(escolha)}`}>
      {nomeDe(f)}
    </a>
  );
}

/** Os três números numa linha; o "quando" vem menor, para caber a 390 px. */
function NumerosDaFactory({ f, p }: { f: Factory; p: Escolha["p"] }) {
  const c = contagem(f.tarefas);
  const itens: [string, number, string][] = [
    [t("em andamento"), c.andamento, t("agora")],
    [t("esperando você"), c.esperando, t("agora")],
    [t("concluídas"), f.concluidas, noPeriodoDaTela(p)],
  ];
  return (
    <dl className="factory-numeros">
      {itens.map(([rotulo, n, quando]) => (
        <div key={rotulo}>
          <dt>{rotulo}</dt>
          <dd>
            {int(n)} <span className="factory-quando">{quando}</span>
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** Custo da factory, com os tokens na dica quando há conta. */
function CustoDaFactory({ f }: { f: Factory }) {
  return (
    <p data-testid="factory-custo" className="factory-custo" title={f.tokens !== null ? `${int(f.tokens)} tokens` : undefined}>
      {custoDe(f)}
    </p>
  );
}

/** Cartão de uma factory: estado, descrição, o que acontece agora, números, custo e atalhos. */
function Cartao({ f, escolha, instante, brilho, siglas }: { siglas: Chaves; f: Factory; escolha: Escolha; instante: number; brilho: number | undefined }) {
  return (
    <li data-testid="factory-cartao" data-estado={f.estado} className="factory-cartao">
      <h2 className="factory-nome">
        <NomeDaFactory f={f} escolha={escolha} />
      </h2>
      <SeloDe selo={seloDaFactory(f, instante)} testid="factory-estado" />
      <Resumo texto={f.resumo} />
      <Agora f={f} brilho={brilho} siglas={siglas} />
      <NumerosDaFactory f={f} p={escolha.p} />
      <CustoDaFactory f={f} />
      <AtalhosDaFactory f={f} periodo={periodoDoAtalho(escolha)} />
    </li>
  );
}

/** O que não é de nenhuma factory: rodapé da seção, sem cartão nem selo. Continua nas somas do topo. */
function ForaDeFactories({ f, escolha }: { f: Factory; escolha: Escolha }) {
  const ponto = <span aria-hidden="true">·</span>;
  return (
    <div data-testid="factory-fora" className="factory-fora">
      <span>
        {t("Fora de factories")}: <NomeDaFactory f={f} escolha={escolha} />
      </span>
      {ponto}
      <CustoDaFactory f={f} />
      {ponto}
      <NumerosDaFactory f={f} p={escolha.p} />
      <AtalhosDaFactory f={f} periodo={periodoDoAtalho(escolha)} />
    </div>
  );
}

/** Lugar de um cartão na ordem fixada na primeira resposta; a factory nova, que não estava nela, vai para o fim. */
const posicao = (ordem: string[], id: string): number => {
  const i = ordem.indexOf(id);
  return i < 0 ? ordem.length : i;
};

/** Lista das factories: a faixa do alto soma tudo; cada cartão abre a factory. */
export function ListaDeFactories() {
  const { escolha } = usePeriodo();
  const aoVivo = useLiveCalmo(AO_VIVO_MS);
  const { data, falhou, tentar, certo } = useBusca<RespostaFactories>(`/api/factories?${pedidoDoPeriodo(escolha)}`, aoVivo);
  const siglas = useSiglas();
  // o nome da aba vai para a faixa; a conta de cada linha dela são as tarefas concluídas, as mesmas do cartão
  const { mostraTitulo, mostraNumeros } = useCaminho();
  useEffect(() => {
    mostraTitulo("Factories");
    return () => mostraTitulo(null);
  }, [mostraTitulo]);
  const numeros = useMemo<Numeros>(() => {
    if (!data) return null;
    const todas = [...data.factories, data.sem];
    const porId: Record<string, number> = {};
    for (const f of todas) porId[f.id] = f.concluidas;
    return { texto: /** Escreve a contagem de tarefas concluídas na faixa. */ (n) => t(n === 1 ? "{n} tarefa" : "{n} tarefas", { n: int(n) }), total: todas.reduce((s, f) => s + f.concluidas, 0), porId };
  }, [data]);
  useEffect(() => {
    mostraNumeros(numeros);
    return () => mostraNumeros(null);
  }, [numeros, mostraNumeros]);
  // a ordem dos cartões é a da primeira resposta com factories; depois, a tela segue essa, mesmo que o servidor mude a dele
  const ordemFixa = useRef<string[] | null>(null);
  const instante = Date.now();

  let corpo: ReactNode;
  if (!data) {
    corpo = falhou ? <Estado tipo="erro" acao={{ rotulo: t("Tentar de novo"), onClick: tentar }} /> : <Estado tipo="carregando" linhas={4} />;
  } else {
    const { factories, sem, avisos } = data;
    if (ordemFixa.current === null && factories.length > 0) ordemFixa.current = factories.map((f) => f.id);
    const ordem = ordemFixa.current ?? [];
    const naGrade = [...factories].sort((a, b) => posicao(ordem, a.id) - posicao(ordem, b.id));
    // Sem factory fica fora da grade e da contagem de factories, mas entra nas somas do topo
    const todas = naGrade.concat(sem);
    const brilhos = temposDoBrilho(factories.map((f) => f.id));
    const nanos = todas.flatMap((f) => (f.nanoUsd === null ? [] : [f.nanoUsd]));
    const nanoTotal = nanos.length ? nanos.reduce((a, b) => a + b, 0) : null;
    const semPreco = todas.reduce((a, f) => a + f.semPreco, 0);
    const execucoes = todas.reduce((a, f) => a + f.execucoes, 0);
    /** Soma, entre as factories, as tarefas de um estado. */
    const soma = (chave: "andamento" | "esperando") => todas.reduce((a, f) => a + contagem(f.tarefas)[chave], 0);
    const trabalhando = factories.filter((f) => f.estado === "trabalhando").length;
    corpo = (
      <>
        <dl data-testid="factory-faixa" className="factory-faixa">
          <div>
            <dt>{t("factories trabalhando agora")}</dt>
            <dd>{`${trabalhando} ${t("de")} ${plural(factories.length, "factory", "factories")}`}</dd>
          </div>
          <div>
            <dt>{t("tarefas em andamento")}</dt>
            <dd>{quantas(soma("andamento"), t("agora"))}</dd>
          </div>
          <div>
            <dt>{t("esperando você")}</dt>
            <dd>{quantas(soma("esperando"), t("agora"))}</dd>
          </div>
          <div>
            <dt>
              {t("custo de {periodo}", { periodo: datas(traduz(data.periodo.rotulo)) })}
              {semPreco > 0 ? ` · ${semCusto(semPreco)}` : ""}
            </dt>
            <dd>{dinheiro(nanoTotal, execucoes)}</dd>
          </div>
        </dl>
        {avisos.length > 0 && (
          <div data-testid="factory-avisos" role="alert" className="factory-avisos">
            {avisos.map((a) => (
              <p key={a}>{traduz(a)}</p>
            ))}
          </div>
        )}
        {factories.length === 0 && <Estado tipo="vazio" texto={t("Nenhuma factory declarada ainda. Uma factory se declara no arquivo factories.yaml, na ferramenta da Factory.")} />}
        <Fluxo />
        <ul data-testid="factory-lista" className="factory-cartoes">
          {naGrade.map((f) => (
            <Cartao key={f.id} f={f} escolha={escolha} instante={instante} brilho={brilhos[f.id]} siglas={siglas} />
          ))}
        </ul>
        <ForaDeFactories f={sem} escolha={escolha} />
      </>
    );
  }

  return (
    <div className="factories">
      <div className="ao-cab">
        <AoVivo dados={certo} />
      </div>
      {corpo}
    </div>
  );
}

/** Uma factory (ou "Sem factory", com `id` = sem-factory): o que faz agora, os números e as tarefas, dez à vista. */
export function PaginaDaFactory({ id }: { id: string }) {
  const { escolha } = usePeriodo();
  const aoVivo = useLiveCalmo(AO_VIVO_MS);
  const { data, falhou, tentar, certo } = useBusca<RespostaFactories>(`/api/factories?${pedidoDoPeriodo(escolha)}`, aoVivo);
  const [todas, setTodas] = useState(false);
  const siglas = useSiglas();
  const instante = Date.now();
  const voltar = (
    <a className="ghost" href={`/factories${qsDoPeriodo(escolha)}`}>
      ← {t("Factories")}
    </a>
  );

  if (!data) {
    return (
      <div className="factories">
        {voltar}
        <Titulo texto="Factory" certo={certo} />
        {falhou ? <Estado tipo="erro" acao={{ rotulo: t("Tentar de novo"), onClick: tentar }} /> : <Estado tipo="carregando" linhas={4} />}
      </div>
    );
  }

  const f = data.factories.find((x) => x.id === id) ?? (id === SEM ? data.sem : undefined);
  if (!f) {
    return (
      <div className="factories">
        {voltar}
        <Titulo texto="Factory" certo={certo} />
        <Estado tipo="vazio" texto={t("Esta factory não está no arquivo factories.yaml.")} acao={{ rotulo: t("Ver todas as factories"), href: `/factories${qsDoPeriodo(escolha)}` }} />
      </div>
    );
  }

  const ehSem = f === data.sem;
  const tarefas = emOrdem(f.tarefas);
  const mostradas = todas ? tarefas : tarefas.slice(0, TAMANHO_DA_LISTA);
  const c = contagem(f.tarefas);
  return (
    <div className="factories">
      {voltar}
      <div className="factory-topo">
        <h1>{nomeDe(f)}</h1>
        <SeloDe selo={seloDaFactory(f, instante)} testid="factory-estado" />
        <AoVivo dados={certo} />
      </div>
      <p className="factory-resumo-pagina">{resumoDe(f)}</p>
      <Fluxo factory={f.id} />
      <section aria-label={t("Agora")} className="factory-agora-bloco">
        <p>{fraseAgora(f, siglas)}</p>
      </section>
      <dl data-testid="factory-faixa" className="factory-faixa">
        <div>
          <dt>{t("em andamento")}</dt>
          <dd>{quantas(c.andamento, t("agora"))}</dd>
        </div>
        <div>
          <dt>{t("esperando você")}</dt>
          <dd>{quantas(c.esperando, t("agora"))}</dd>
        </div>
        <div>
          <dt>{t("concluídas")}</dt>
          <dd>{quantas(f.concluidas, noPeriodoDaTela(escolha.p))}</dd>
        </div>
        <div>
          <dt>{t(f.execucoes === 1 ? "agente" : "agentes")}</dt>
          <dd>{int(f.execucoes)}</dd>
        </div>
        <div>
          <dt>
            {t("custo")}
            {f.nanoUsd !== null && f.semPreco > 0 ? ` · ${semCusto(f.semPreco)}` : ""}
          </dt>
          <dd>{dinheiro(f.nanoUsd, f.execucoes)}</dd>
        </div>
      </dl>
      {ehSem && f.partes.length > 0 && (
        <section className="factory-de-onde">
          <h2>{t("De onde vem")}</h2>
          <ul data-testid="factory-partes" className="factory-partes">
            {f.partes.map((p) => (
              <li key={p.nome}>
                <span className="factory-parte-nome">{traduz(p.nome)}</span>
                <span>{plural(p.execucoes, "agente", "agentes")}</span>
                <span>{dinheiro(p.nanoUsd, p.execucoes)}</span>
                {p.nanoUsd !== null && p.semPreco > 0 && <span className="muted">{semCusto(p.semPreco)}</span>}
              </li>
            ))}
          </ul>
        </section>
      )}
      <section className="factory-tarefas-bloco">
        <h2>{t("Tarefas")}</h2>
        {tarefas.length === 0 ? (
          <Estado tipo="vazio" texto={t("Nenhuma tarefa dela neste período.")} />
        ) : (
          <>
            <ul data-testid="factory-tarefas" className="factory-tarefas">
              {mostradas.map((x) => (
                <li key={x.numero} data-testid="factory-tarefa" className="factory-tarefa">
                  <Sigla numero={x.numero} chave={siglas[x.numero]} />
                  <a className="factory-tarefa-titulo" href={`/tarefas/${x.numero}`}>
                    {x.titulo}
                  </a>
                  <SeloDe selo={seloDaTarefa(x.estado, x.agora)} testid="factory-tarefa-estado" />
                  <span className="muted factory-tarefa-meta">
                    {[x.atualizadaEm ? t("atualizada {data}", { data: dataCurta(x.atualizadaEm) }) : t("sem data registrada"), x.execucoes > 0 ? plural(x.execucoes, "agente", "agentes") : t("ainda sem execução")].join(" · ")}
                  </span>
                  {/* as três datas dos passos, no mesmo formato da lista de Tarefas (folha datas-dos-passos, B-13) */}
                  <span className="factory-tarefa-datas">
                    {colunaDoPasso("factory-tarefa-pedida", x.marcos.pedida, "pedida")}
                    {colunaDoPasso("factory-tarefa-comecou", x.marcos.comecou, "comecou")}
                    {colunaDoPasso("factory-tarefa-concluida", x.marcos.concluida, "concluida")}
                  </span>
                </li>
              ))}
            </ul>
            {!todas && tarefas.length > TAMANHO_DA_LISTA && (
              <button type="button" data-testid="factory-todas" className="factory-todas" onClick={() => setTodas(true)}>
                {t("Ver as {n} tarefas", { n: int(tarefas.length) })}
              </button>
            )}
          </>
        )}
      </section>
    </div>
  );
}
