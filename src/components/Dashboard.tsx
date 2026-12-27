"use client";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { dashboard } from "@/server/dashboard";
import type { quadro } from "@/server/quadro";
import { linhaDoAceite, PERIODOS, porcento, variacao } from "@/lib/indicadores";
import { custosEmCentavos } from "@/lib/tempos";
import type { Escolha } from "./tokenomics/filtro";
import { useBusca, useLiveCalmo } from "./data";
import { Estado } from "./Estado";
import { dataCurta, int, modeloCurto, NO_DATA, usd } from "./format";
import { Quadro as QuadroVivo } from "./Quadro";
import { VerAFonte, type Source } from "./Provenance";
import { TempoDosAgentes, type DadosDaFaixa, type ListasDaFaixa } from "./TempoDosAgentes";
import { qsDaLista } from "./Lista";
import { useIdioma } from "./Idioma";
import { comFactory, enderecoDaFactory, useFactory } from "./FactoryNoTopo";
import { useCaminho, type Numeros } from "./Caminho";
import { datas, t, traduz } from "@/lib/idioma";
import { Avisos, type AvisoCanto } from "./Avisos";
import { chaveArquivos, chaveOrca, chavePreco } from "./avisos";
import { diaSP, Periodo, textoDoIntervalo, type Escolhido, type Intervalo } from "./Periodo";
import "./dashboard.css";

type Painel = ReturnType<typeof dashboard>;
type Quadro = ReturnType<typeof quadro>;

/** Fonte de um número: o mesmo recorte do período da página, para a janela "Ver a fonte". `ate` é exclusivo. */
const fonteDe = (p: Painel, field: string, factory: string | null) => ({
  field,
  factory: factory ?? undefined,
  period: "intervalo",
  from: diaSP(new Date(p.periodo.de)),
  to: diaSP(new Date(Date.parse(p.periodo.ate) - 1)),
});

/** "falta o preço" com o modelo, quando o servidor sabe qual é. */
function faltaPreco(modelos: string[]): string {
  if (modelos.length === 0) return t("falta o preço");
  const nomes = modelos.map((m) => modeloCurto(m) ?? m).join(", ");
  return modelos.length > 1 ? t("falta o preço dos modelos {nomes}", { nomes }) : t("falta o preço do {nomes}", { nomes });
}

/** Segunda linha do aviso de preço: o nome quando é um modelo só, a quantidade quando são vários. */
function precoQueFalta(modelos: string[]): string {
  if (modelos.length === 0) return t("Falta o preço.");
  if (modelos.length > 1) return t("Falta o preço de {n} modelos.", { n: int(modelos.length) });
  return t("Falta o preço do {nome}.", { nome: modeloCurto(modelos[0]!) ?? modelos[0]! });
}

/** Só o que há para dizer: Orca fora, arquivos que não leram, chamadas sem preço. Cada um tem a sua chave (B-4) e as duas linhas (B-5). */
function atencaoDe(p: Painel, factory: string | null): AvisoCanto[] {
  const avisos: AvisoCanto[] = [];
  const { orcaForaDesde, arquivosComErro } = p.leitura;
  if (orcaForaDesde)
    avisos.push({ chave: chaveOrca(orcaForaDesde), texto: t("O painel não lê o Orca desde {quando}", { quando: dataCurta(orcaForaDesde) }), segunda: t("As tarefas podem estar atrasadas."), href: comFactory("/ingestao", factory) });
  const arquivos = chaveArquivos(p.leitura);
  if (arquivos && arquivosComErro > 0)
    avisos.push({ chave: arquivos, texto: arquivosComErro === 1 ? t("1 arquivo não foi lido") : t("{n} arquivos não foram lidos", { n: int(arquivosComErro) }), segunda: arquivosComErro === 1 ? t("Ficou fora dos números.") : t("Ficaram fora dos números."), href: comFactory("/ingestao", factory) });
  const preco = chavePreco(p.custo.modelosSemPreco, p.custo.semPreco);
  if (preco)
    avisos.push({
      chave: preco,
      texto: t(p.custo.semPreco === 1 ? "{n} chamada com custo não calculado" : "{n} chamadas com custo não calculado", { n: int(p.custo.semPreco) }),
      segunda: precoQueFalta(p.custo.modelosSemPreco),
      href: comFactory("/finops", factory),
    });
  return avisos;
}

/** Um cartão. Com `href`, o número é link para a lista; "Ver a fonte" (`fonte`) fica ao lado do número, nunca dentro do link. */
function Cartao({ id, nome, periodo, numero, linha, title, href, fonte }: { id: string; nome: string; periodo: string; numero: string | null; linha: string; title?: string; href?: string; fonte?: Source }) {
  const tituloRef = useRef<HTMLHeadingElement>(null);
  // a partir de 1200 px o título não quebra; se "· período" não cabe nele, o período some (como abaixo de 1200 px) e o cartão não muda de altura
  useLayoutEffect(() => {
    const h = tituloRef.current;
    if (!h) return;
    const mede = () => {
      delete h.dataset.semPeriodo;
      if (h.scrollWidth > h.clientWidth) h.dataset.semPeriodo = "";
    };
    mede();
    const observador = new ResizeObserver(mede);
    observador.observe(h);
    return () => observador.disconnect();
  }, [nome, periodo]);
  return (
    <div className="indicador" data-testid={`indicador-${id}`} title={title}>
      <h2 ref={tituloRef}>
        {nome}
        <span> · {periodo}</span>
      </h2>
      {/* número ainda não chegou: a mesma altura, com uma barra no lugar. "Ver a fonte" fica do lado, fora do <p>: o texto do número é só o número */}
      <div className="indicador-numero-linha">
        <p className="indicador-numero">{numero === null ? <span className="esqueleto" aria-hidden="true" /> : href ? <a className="abre" href={href}>{numero}</a> : numero}</p>
        {fonte && <VerAFonte src={fonte} id={id} />}
      </div>
      <p className="indicador-linha">{linha}</p>
    </div>
  );
}

/** "Sem factory": são os bots (a faixa lê o custo e as horas deles). */
const SEM_FACTORY = "sem-factory";

/**
 * Os números da faixa "Tempo dos agentes", da mesma resposta (B-13). `visto` é a factory escolhida, ou a página toda; `todas`
 * é a página toda (de lá saem os bots). Sem execução no período, zero de verdade; sem o dado, `null`, nunca zero.
 */
function dadosDaFaixa(visto: Painel, todas: Painel, factory: string | null): DadosDaFaixa {
  const semDado = (valor: number | null | undefined, execucoes: number) => valor ?? (execucoes === 0 ? 0 : null);
  const total = semDado(visto.tempo.ms, visto.execucoes.total);
  const trabalho = semDado(visto.trabalho?.ms, visto.execucoes.total);
  // dentro de uma factory, a conta não separa os bots: a faixa diz "só no total"
  if (factory !== null) return { total, agentes: trabalho, bots: null, custoBots: null, daFactory: true };
  // os bots são "Sem factory": resposta sem a conta (sem porFactory) não tem o número; sem conversa com bot, zero de verdade
  const dosBots = todas.porFactory?.[SEM_FACTORY];
  const bots = dosBots ? semDado(dosBots.trabalho?.ms, dosBots.execucoes.total) : null;
  const custoBots = dosBots ? semDado(dosBots.custo.nanoUsd, dosBots.execucoes.total) : null;
  // o trabalho de agente é o das factories mais os bots; se a conta não fecha, não há número (nunca negativo)
  const agentes = trabalho === null || bots === null || trabalho < bots ? null : trabalho - bots;
  return { total, agentes, bots, custoBots, daFactory: false };
}

/** Os quatro números do período. Sem `p` (ainda carregando), a mesma grade com a barra no lugar de cada número. */
function Indicadores({ p, factory, nomePeriodo, q, quadroFalhou, qs }: { p: Painel | null; factory: string | null; nomePeriodo: string; q: Quadro | null; quadroFalhou: boolean; qs: string }) {
  // a lista de cada cartão: o mesmo período e a mesma factory deste cartão
  const lista = (caminho: string) => `/lista/${caminho}?${qs}`;
  // a variação só sai com o período anterior: sem ele, a linha fica vazia e o cartão não muda de altura
  const comparar = (agora: number | null, antes: number | null) => (p?.anterior && agora !== null ? (variacao(agora, antes, traduz(datas(p.anterior.rotulo))) ?? "") : "");

  const nano = p ? (p.custo.nanoUsd ?? (p.execucoes.total === 0 ? 0 : null)) : null;
  const prontas = q?.colunas.find((c) => c.id === "concluida");
  const concluidas = !prontas ? null : factory === null ? prontas.total : prontas.cartoes.filter((c) => c.factoryId === factory).length;
  const concluidasAntes = (factory === null ? q?.concluidasAntes : q?.porFactory?.[factory]?.concluidasAntes) ?? null;
  const pct = p ? porcento(p.aceite) : null;

  return (
    <section data-testid="indicadores" className="indicadores" aria-busy={p === null}>
      <Cartao
        id="custo"
        nome={t("Equivalente em API")}
        periodo={nomePeriodo}
        numero={p === null ? null : nano === null ? t("não calculado") : usd(nano)}
        href={p && nano !== null ? lista("custo") : undefined}
        fonte={p && nano !== null ? fonteDe(p, "usd", factory) : undefined}
        linha={p === null ? "" : nano === null ? (p.execucoes.total > 0 ? faltaPreco(p.custo.modelosSemPreco) : "") : comparar(nano, p.custo.antes ?? 0)}
      />
      <Cartao
        id="tarefas"
        nome={t("Tarefas concluídas")}
        periodo={nomePeriodo}
        numero={concluidas !== null ? int(concluidas) : quadroFalhou ? t(NO_DATA) : null}
        href={concluidas !== null ? lista("tarefas") : undefined}
        fonte={p && concluidas !== null ? fonteDe(p, "tarefas", factory) : undefined}
        linha={concluidas === null ? "" : comparar(concluidas, concluidasAntes)}
      />
      <Cartao
        id="execucoes"
        nome={t("Agentes")}
        periodo={nomePeriodo}
        title={t("Quantos agentes trabalharam: cada sessão conta uma vez")}
        numero={p === null ? null : int(p.execucoes.total)}
        href={p === null ? undefined : lista("agentes")}
        fonte={p ? fonteDe(p, "agents", factory) : undefined}
        linha={p === null ? "" : comparar(p.execucoes.total, p.execucoes.antes)}
      />
      <Cartao
        id="aceite"
        nome={t("Aceitas na 1ª tentativa")}
        periodo={nomePeriodo}
        numero={p === null ? null : pct === null ? "–" : `${pct}%`}
        href={p && pct !== null ? lista("aceite") : undefined}
        fonte={p && pct !== null ? fonteDe(p, "aceite", factory) : undefined}
        linha={p === null ? "" : linhaDoAceite(p.aceite, p.aceite.antes)}
      />
    </section>
  );
}

/** A página que abre: período, linha de atenção e os cinco indicadores. Cada pedido tem o seu aviso ao vivo e a sua falha. */
export function Dashboard({ inicial, linkInvalido }: { inicial: Escolha; linkInvalido: boolean }) {
  useIdioma();
  // o título mora na faixa, fora da linha do conteúdo
  const { mostraTitulo, mostraNumeros } = useCaminho();
  useLayoutEffect(() => {
    mostraTitulo("Dashboard");
    return () => mostraTitulo(null);
  }, [mostraTitulo]);
  // o período: um de calendário, ou o intervalo De e Até (que vai junto para as duas rotas)
  const [escolhido, setEscolhido] = useState<Escolhido>(inicial.p);
  const [intervalo, setIntervalo] = useState<Intervalo | null>(inicial.p === "intervalo" && inicial.de && inicial.ate ? { de: inicial.de, ate: inicial.ate } : null);
  // o aviso do link inválido vale só até a primeira escolha: o endereço muda sem recarregar, então a prop da carga ficaria velha
  const [avisoLink, setAvisoLink] = useState(linkInvalido);
  const pedido = escolhido === "intervalo" && intervalo ? `periodo=intervalo&from=${intervalo.de}&to=${intervalo.ate}` : `periodo=${escolhido}`;
  // o nome do período nos cartões: o nome curto do botão, ou o intervalo quando há um
  const nomePeriodo = escolhido === "intervalo" && intervalo ? textoDoIntervalo(intervalo) : t(PERIODOS.find(([chave]) => chave === escolhido)?.[2] ?? "semana");
  // ao vivo: o painel no máximo a cada 15 s e o quadro a cada 2 s; o último aviso nunca se perde
  const avisoPainel = useLiveCalmo(15_000);
  const avisoQuadro = useLiveCalmo(2_000);
  const painel = useBusca<Painel>(`/api/dashboard?${pedido}`, avisoPainel);
  const quadroBusca = useBusca<Quadro>(`/api/quadro?${pedido}`, avisoQuadro);
  const p = painel.data;
  // a conta de cada linha da faixa: as execuções de cada factory (porFactory). Sem porFactory, nenhuma linha tem número
  const numeros = useMemo<Numeros>(
    () => (p?.porFactory ? { texto: (n) => int(n), total: p.execucoes.total, porId: Object.fromEntries(Object.entries(p.porFactory).map(([id, r]) => [id, r.execucoes.total])) } : null),
    [p],
  );
  useEffect(() => {
    mostraNumeros(numeros);
    return () => mostraNumeros(null);
  }, [numeros, mostraNumeros]);
  // a factory da faixa vale na página inteira, sem pedido novo: os números dela já vêm nas duas respostas
  const factory = useFactory();
  const daFabrica = factory === null ? undefined : p?.porFactory?.[factory];
  // sem os números da factory escolhida, o esqueleto: o total de todas nunca aparece com o nome de uma
  const visto = factory === null ? p : p && daFabrica ? { ...p, ...daFabrica } : null;
  // a faixa "Tempo dos agentes" sai da mesma resposta dos cartões, e espera como eles quando a factory ainda não chegou
  const faixa = visto && p ? dadosDaFaixa(visto, p, factory) : null;
  const custoAgentesBruto = (() => {
    if (!visto || !p) return null;
    if (factory !== null) return visto.custo.nanoUsd ?? (visto.execucoes.total === 0 ? 0 : null);
    const por = Object.entries(p.porFactory ?? {}).filter(([id]) => id !== SEM_FACTORY).map(([, v]) => v);
    if (por.some((v) => v.custo.nanoUsd === null && v.execucoes.total > 0)) return null;
    return por.reduce((s, v) => s + (v.custo.nanoUsd ?? 0), 0);
  })();
  const custoBotsBruto = faixa?.custoBots ?? (factory !== null ? 0 : null);
  const custos = p && custoAgentesBruto !== null && custoBotsBruto !== null
    ? custosEmCentavos(visto?.custo.nanoUsd ?? null, custoAgentesBruto, custoBotsBruto)
    : null;
  // o período e a factory que cada lista leva no endereço (o intervalo leva de e ate)
  const qs = qsDaLista({ p: escolhido, de: intervalo?.de, ate: intervalo?.ate }, factory);
  const listas: ListasDaFaixa = { agentes: `/lista/horas?parte=agentes&${qs}`, bots: factory === null ? `/lista/horas?parte=bots&${qs}` : undefined };
  const q = quadroBusca.data;
  const contas = factory === null ? undefined : q?.porFactory?.[factory];
  const naoExiste = factory !== null && q?.porFactory !== undefined && !contas;
  const semNada = contas?.total === 0 && daFabrica?.execucoes.total === 0;
  const todasAsFactories = () => window.history.pushState(null, "", `${window.location.pathname}${enderecoDaFactory(window.location.search, null)}`);
  // a última resposta do quadro fica na tela enquanto o período novo chega (B-9)
  const [quadroVisto, setQuadroVisto] = useState<Quadro | null>(null);
  useEffect(() => {
    if (quadroBusca.data) setQuadroVisto(quadroBusca.data);
  }, [quadroBusca.data]);

  // o endereço leva o período (Semana fica de fora; o intervalo leva de e ate) e a tela troca sem recarregar
  const enderecoDo = (valor: Escolhido, dias: Intervalo | null) => {
    const q = new URLSearchParams(window.location.search);
    q.delete("periodo");
    q.delete("de");
    q.delete("ate");
    if (valor === "intervalo" && dias) {
      q.set("periodo", "intervalo");
      q.set("de", dias.de);
      q.set("ate", dias.ate);
    } else if (valor !== "semana") q.set("periodo", valor);
    window.history.replaceState(null, "", `${window.location.pathname}${q.size ? `?${q}` : ""}`);
  };
  const escolhe = (chave: Escolhido) => {
    setAvisoLink(false);
    setEscolhido(chave);
    setIntervalo(null);
    enderecoDo(chave, null);
  };
  const aplica = (dias: Intervalo) => {
    setAvisoLink(false);
    setEscolhido("intervalo");
    setIntervalo(dias);
    enderecoDo("intervalo", dias);
  };

  const texto = p
    ? [
        datas(p.periodo.rotulo),
        p.leitura.em ? t("dados de {quando}", { quando: dataCurta(p.leitura.em) }) : null,
        p.semComparacao ? t("sem comparação: {motivo}", { motivo: datas(traduz(p.semComparacao)) }) : null,
      ]
        .filter(Boolean)
        .join(" · ")
    : "";
  const avisos = visto ? atencaoDe(visto, factory) : null;
  const cabRef = useRef<HTMLDivElement>(null);

  return (
    <div className="dashboard">
      <div className="dashboard-cab" ref={cabRef}>
        <p className="dashboard-periodo-texto" data-testid="dashboard-periodo">
          {texto}
        </p>
        <Periodo escolhido={escolhido} intervalo={intervalo} linkInvalido={avisoLink} onEscolhe={escolhe} onAplica={aplica} />
      </div>
      <Avisos avisos={avisos} cabRef={cabRef} />
      {(naoExiste || semNada) && (
        <div className="aviso-factory" role="status">
          <p>
            {naoExiste
              ? t("A factory «{id}» não existe.", { id: factory! })
              : t("A factory «{nome}» ainda não tem tarefas.", { nome: factory === "sem-factory" ? t("Sem factory") : (q?.nomes?.[factory!]?.replace(/^Factory /, "") ?? factory!) })}
          </p>
          <button type="button" onClick={todasAsFactories}>
            {t("Todas as factories")}
          </button>
        </div>
      )}
      {!naoExiste && (
        <>
          {/* sem o painel, os cartões ficam com a barra no lugar (B-11); o "Tentar de novo" toma o lugar da faixa */}
          <Indicadores p={visto} factory={factory} nomePeriodo={nomePeriodo} q={q} quadroFalhou={quadroBusca.falhou} qs={qs} />
          {p === null && painel.falhou ? (
            <Estado tipo="erro" acao={{ rotulo: t("Tentar de novo"), onClick: painel.tentar }} />
          ) : (
            <TempoDosAgentes dados={faixa} custoAgentes={custos?.agentes ?? custoAgentesBruto} listas={listas} />
          )}
          <QuadroVivo dados={quadroVisto} factory={factory} semNada={semNada} pendente={q === null && !quadroBusca.falhou} falhou={quadroBusca.falhou} tentar={quadroBusca.tentar} />
        </>
      )}
    </div>
  );
}
