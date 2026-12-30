"use client";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { Bloco, dashboard, Origens } from "@/server/dashboard";
import type { quadro } from "@/server/quadro";
import { linhaDoAceite, PERIODOS, porcento, variacao } from "@/lib/indicadores";
import { HORA } from "@/lib/tempos";
import type { Escolha } from "./tokenomics/filtro";
import { useBusca, useLiveCalmo } from "./data";
import { Estado } from "./Estado";
import { dataCurta, int, modeloCurto, NO_DATA, usd } from "./format";
import { Quadro as QuadroVivo } from "./Quadro";
import { FonteDoIndicador, type Source } from "./Provenance";
import { TempoDosAgentes, type DadosDaFaixa, type ListasDaFaixa, type Parte } from "./TempoDosAgentes";
import { qsDaLista } from "./Lista";
import { useIdioma } from "./Idioma";
import { comFactory, enderecoDaFactory, useFactory } from "./FactoryNoTopo";
import { useCaminho, type Numeros } from "./Caminho";
import { datas, t, traduz } from "@/lib/idioma";
import { Avisos, type AvisoCanto } from "./Avisos";
import { chaveArquivos, chaveOrca, chavePreco } from "./avisos";
import { diaSP, Periodo, textoDoIntervalo, type Escolhido, type Intervalo } from "./Periodo";
import "./dashboard.css";

import { metadadosDaLista, metadadosDoCusto } from "@/lib/provenance-metadados";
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

/** O número abre a lista e o botão de informação abre a procedência. */
function Cartao({ id, nome, significado, periodo, nomePeriodo, factory, numero, linha, href, destMetadados, fontesHref, fonte, fonteLocal, horaDaLeitura }: { id: string; nome: string; significado: string; periodo: string; nomePeriodo: string; factory: string; numero: string | null; linha: string; href?: string; destMetadados: string; fontesHref: string; fonte?: Source; fonteLocal?: { rule: string; note: string }; horaDaLeitura?: string | null }) {
  const tituloRef = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => {
    const titulo = tituloRef.current;
    if (!titulo) return;
    /** Tira o período do título do cartão quando ele não cabe. */
    const mede = () => {
      delete titulo.dataset.semPeriodo;
      if (titulo.scrollWidth > titulo.clientWidth) titulo.dataset.semPeriodo = "";
    };
    mede();
    const observador = new ResizeObserver(mede);
    observador.observe(titulo);
    return () => observador.disconnect();
  }, [nome, nomePeriodo]);
  return (
    <div className="indicador" data-testid={`indicador-${id}`}>
      <h2 ref={tituloRef}>{nome}<span> · {nomePeriodo}</span></h2>
      <FonteDoIndicador key={JSON.stringify([fonte, periodo, factory])} nome={nome} cartao={id} valor={numero} significado={significado} periodo={periodo} factory={factory} src={fonte} fonteLocal={fonteLocal} horaDaLeitura={horaDaLeitura} href={destMetadados} fontesHref={fontesHref} />
      <p className="indicador-numero">{numero === null ? <span className="esqueleto" aria-hidden="true" /> : href ? <a className="abre" href={href}>{numero}</a> : numero}</p>
      <p className="indicador-linha">{linha}</p>
    </div>
  );
}

/** Um recorte da resposta (a página toda, ou uma factory): o que a faixa lê dele. */
interface Recorte {
  execucoes: { total: number };
  tempo: { ms: number | null };
  origens?: Origens;
}

/** Uma parte da faixa, a partir do bloco do servidor. Sem execução no recorte, o dado falta (`null`); sem chamada e sem tempo, o custo é zero de verdade. */
function parteDe(bloco: Bloco | undefined, comExecucao: boolean): Parte {
  if (!bloco || !comExecucao) return { horas: null, centavos: null };
  const semNada = bloco.ms === 0 && bloco.execucoes === 0;
  return { horas: bloco.horas, centavos: bloco.custoCentavos ?? (semNada ? 0 : null) };
}

/** Soma de duas partes: cada número só existe se os dois existem (o custo também, então um preço que falta não vira zero). */
const somaDe = (a: Parte, b: Parte): Parte => ({
  horas: a.horas === null || b.horas === null ? null : a.horas + b.horas,
  centavos: a.centavos === null || b.centavos === null ? null : a.centavos + b.centavos,
});

/**
 * Os blocos da faixa "Tempo dos agentes", das origens que o servidor já fechou (B-1 a B-4). Com factory, são as dela, e o sem
 * vínculo é o da página toda (nomeado, fora do total da factory). Sem `origens` (resposta antiga), nada tem número. `null`
 * enquanto a factory ainda não chegou.
 */
function dadosDaFaixa(p: Painel, factory: string | null, daFabrica: Recorte | undefined): DadosDaFaixa | null {
  const recorte: Recorte | undefined = factory === null ? p : daFabrica;
  if (!recorte) return null;
  const origens = recorte.origens;
  const comExecucao = recorte.execucoes.total > 0;
  const total = parteDe(origens?.total, comExecucao);
  // tempo aberto: o tempo do recorte menos o total das origens; fica fora da soma, e negativo não sai
  const ms = recorte.tempo.ms;
  const aberto = origens && ms !== null && comExecucao ? Math.round((ms - origens.total.ms) / HORA) : null;
  const vinculadas = parteDe(origens?.conversasVinculadas, comExecucao);
  const semVinculo = factory === null ? parteDe(origens?.semVinculo, comExecucao) : parteDe(p.origens?.semVinculo, p.execucoes.total > 0);
  return {
    agentes: parteDe(origens?.agentes, comExecucao),
    conversas: factory === null ? somaDe(vinculadas, semVinculo) : vinculadas,
    semVinculo,
    total,
    aberto: aberto === null || aberto < 0 ? null : aberto,
    daFactory: factory !== null,
  };
}

/** Os quatro números do período. Sem `p` (ainda carregando), a mesma grade com a barra no lugar de cada número. */
function Indicadores({ p, factory, nomePeriodo, factoryNome, periodoMovel, q, quadroFalhou, qs }: { p: Painel | null; factory: string | null; nomePeriodo: string; factoryNome: string; periodoMovel: boolean; q: Quadro | null; quadroFalhou: boolean; qs: string }) {
  // a lista de cada cartão: o mesmo período e a mesma factory deste cartão
  /** Endereço da lista de um cartão, no mesmo período e factory. */
  const lista = (caminho: string) => `/lista/${caminho}?${qs}`;
  const fontesHref = comFactory("/ingestao", factory);
  // a variação só sai com o período anterior: sem ele, a linha fica vazia e o cartão não muda de altura
  /** Frase da variação contra o período anterior; sem base, vazio. */
  const comparar = (agora: number | null, antes: number | null) => (p?.anterior && agora !== null ? (variacao(agora, antes, traduz(datas(p.anterior.rotulo))) ?? "") : "");

  const periodo = p ? traduz(datas(p.periodo.rotulo)) : nomePeriodo;
  const fonte = p ? { ...fonteDe(p, "usd", factory), amostra: 1, ...(periodoMovel && { period: "24h", from: undefined, to: undefined }) } : undefined;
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
        significado={t("Custo estimado das chamadas com preços de API.")}
        periodo={periodo}
        nomePeriodo={nomePeriodo}
        fontesHref={fontesHref}
        factory={factoryNome}
        numero={p === null ? null : nano === null ? t("não calculado") : usd(nano)}
        href={p && nano !== null ? lista("custo") : undefined}
        destMetadados={lista("custo")}
        fonte={fonte}
        fonteLocal={{ rule: metadadosDoCusto.rule, note: metadadosDoCusto.source }}
        horaDaLeitura={p?.leitura.em}
        linha={p === null ? "" : nano === null ? (p.execucoes.total > 0 ? faltaPreco(p.custo.modelosSemPreco) : "") : comparar(nano, p.custo.antes ?? 0)}
      />
      <Cartao
        id="tarefas"
        nome={t("Tarefas concluídas")}
        significado={t("Tarefas concluídas no período.")}
        periodo={periodo}
        nomePeriodo={nomePeriodo}
        fontesHref={fontesHref}
        factory={factoryNome}
        numero={concluidas !== null ? int(concluidas) : quadroFalhou ? t(NO_DATA) : null}
        href={concluidas !== null ? lista("tarefas") : undefined}
        destMetadados={lista("tarefas")}
        fonteLocal={{ rule: metadadosDaLista.tarefas.rule, note: "Tarefas do Orca e registros da factory" }}
        horaDaLeitura={p?.leitura.em}
        linha={concluidas === null ? "" : comparar(concluidas, concluidasAntes)}
      />
      <Cartao
        id="execucoes"
        nome={t("Agentes")}
        periodo={periodo}
        nomePeriodo={nomePeriodo}
        fontesHref={fontesHref}
        factory={factoryNome}
        significado={t("Quantos agentes trabalharam: cada sessão conta uma vez")}
        numero={p === null ? null : int(p.execucoes.total)}
        href={p === null ? undefined : lista("agentes")}
        destMetadados={lista("agentes")}
        fonteLocal={{ rule: "Contagem de execuções distintas com chamadas", note: "Registros de chamadas aos modelos no período" }}
        horaDaLeitura={p?.leitura.em}
        linha={p === null ? "" : comparar(p.execucoes.total, p.execucoes.antes)}
      />
      <Cartao
        id="aceite"
        nome={t("Aceitas na 1ª tentativa")}
        significado={t("Proporção de etapas aceitas na primeira tentativa.")}
        periodo={periodo}
        nomePeriodo={nomePeriodo}
        fontesHref={fontesHref}
        factory={factoryNome}
        numero={p === null ? null : pct === null ? "–" : `${pct}%`}
        href={p && pct !== null ? lista("aceite") : undefined}
        destMetadados={lista("aceite")}
        fonteLocal={{ rule: metadadosDaLista.aceite.rule, note: "Registros de tentativas da factory" }}
        horaDaLeitura={p?.leitura.em}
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
    () => (p?.porFactory ? { texto: /** Escreve o número de execuções de uma factory na faixa. */ (n) => int(n), total: p.execucoes.total, porId: Object.fromEntries(Object.entries(p.porFactory).map(([id, r]) => [id, r.execucoes.total])) } : null),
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
  const faixa = p ? dadosDaFaixa(p, factory, daFabrica) : null;
  // o período e a factory que cada lista leva no endereço (o intervalo leva de e ate)
  const qs = qsDaLista({ p: escolhido, de: intervalo?.de, ate: intervalo?.ate }, factory);
  const listas: ListasDaFaixa = {
    agentes: `/lista/horas?parte=agentes&${qs}`,
    conversas: `/lista/horas?parte=conversas&${qs}`,
    total: `/lista/horas?parte=total&${qs}`,
    semVinculo: `/lista/horas?parte=semVinculo&${qsDaLista({ p: escolhido, de: intervalo?.de, ate: intervalo?.ate }, null)}`,
  };
  const q = quadroBusca.data;
  const factoryNome = factory === null ? t("Todas as factories") : factory === "sem-factory" ? t("Sem factory") : q?.nomes?.[factory] ?? factory;
  const contas = factory === null ? undefined : q?.porFactory?.[factory];
  const naoExiste = factory !== null && q?.porFactory !== undefined && !contas;
  const semNada = contas?.total === 0 && daFabrica?.execucoes.total === 0;
  /** Volta a faixa para todas as factories, no endereço. */
  const todasAsFactories = () => window.history.pushState(null, "", `${window.location.pathname}${enderecoDaFactory(window.location.search, null)}`);
  // a última resposta do quadro fica na tela enquanto o período novo chega (B-9)
  const [quadroVisto, setQuadroVisto] = useState<Quadro | null>(null);
  useEffect(() => {
    if (quadroBusca.data) setQuadroVisto(quadroBusca.data);
  }, [quadroBusca.data]);

  // o endereço leva o período (Semana fica de fora; o intervalo leva de e ate) e a tela troca sem recarregar
  /** Põe o período no endereço sem recarregar. */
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
  /** Troca para um período de calendário. */
  const escolhe = (chave: Escolhido) => {
    setAvisoLink(false);
    setEscolhido(chave);
    setIntervalo(null);
    enderecoDo(chave, null);
  };
  /** Aplica o intervalo De e Até. */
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
          <Indicadores p={visto} factory={factory} nomePeriodo={nomePeriodo} factoryNome={factoryNome} periodoMovel={escolhido === "24h"} q={q} quadroFalhou={quadroBusca.falhou} qs={qs} />
          {p === null && painel.falhou ? (
            <Estado tipo="erro" acao={{ rotulo: t("Tentar de novo"), onClick: painel.tentar }} />
          ) : (
            <TempoDosAgentes key={qs} dados={faixa} listas={listas} periodo={p ? traduz(datas(p.periodo.rotulo)) : nomePeriodo} factory={factoryNome} horaDaLeitura={p?.leitura.em} fontesHref={comFactory("/ingestao", factory)} />
          )}
          <QuadroVivo dados={quadroVisto} factory={factory} semNada={semNada} pendente={q === null && !quadroBusca.falhou} falhou={quadroBusca.falhou} tentar={quadroBusca.tentar} />
        </>
      )}
    </div>
  );
}
