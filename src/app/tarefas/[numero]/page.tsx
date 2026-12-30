"use client";
import "./tarefa.css";
import { useParams, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { Frase, FraseQuem } from "@/components/Agora";
import { BotaoComposicao } from "@/components/Composicao";
import { Conversa } from "@/components/Conversa";
import { useBatida, useBusca, useLiveCalmo } from "@/components/data";
import { Detail, type Abrir } from "@/components/Detail";
import { contagem, dataCurta, dateTime, duration, int, usd } from "@/components/format";
import { gravaNoQuadro } from "@/components/revisao";
import { Estado } from "@/components/Estado";
import { Graph } from "@/components/Graph";
import { ComparacaoDoGrupo } from "@/components/ComparacaoDoGrupo";
import { TempoDaArquitetura } from "@/components/TempoDaArquitetura";
import { Spec, useSpec } from "@/components/Spec";
import { useCaminho } from "@/components/Caminho";
import { SeletorSupervisor, type ItemSupervisor } from "@/components/SeletorSupervisor";
import { useIdioma } from "@/components/Idioma";
import { dadosDaJanela, dadosDoTempo, linhaAcima, type Dado, type Foto } from "@/components/foto";
import { TextoDoItem } from "@/components/TextoDoItem";
import { Sigla, useSiglas } from "@/components/Sigla";
import { ICONE_ESTADO } from "@/lib/estado";
import { datas, localAtual, t as traducao, traduz } from "@/lib/idioma";
import { dia, estadoDaTarefa, nomeDoDespacho, ordemDosDespachos, semSupervisor, vivo } from "@/lib/tarefa";
import type { Historia as HistoriaDaConversa } from "@/server/agile/conversas";
import type { Passo } from "@/server/recorte";
import type { Arquitetura, DespachoArquitetura } from "@/server/tarefas";

/** Tokens abreviados com 3 algarismos ("1,5 mi"), na língua da tela: a mesma conta de `Tarefas.tsx`, que não exporta a função. */
const compacto = (n: number) => n.toLocaleString(localAtual(), { notation: "compact", maximumSignificantDigits: 3 });

type Carga = { estado: "carregando" } | { estado: "falhou" } | { estado: "nao-achada" } | { estado: "ok"; dados: Arquitetura };

type EstadoDoDespacho = { simbolo: string; rotulo: string; motivo: string | null; cor: string };

/** Estado do despacho em texto (nunca só cor); o símbolo é decorativo. Com sessão, é o estado da caixa do supervisor, com o motivo embaixo. Sem sessão, a regra do Orca. */
function estadoDo(d: DespachoArquitetura): EstadoDoDespacho {
  if (d.estadoAgente) return { simbolo: ICONE_ESTADO[d.estadoAgente.codigo], rotulo: d.estadoAgente.texto, motivo: d.estadoAgente.motivo, cor: d.estadoAgente.codigo };
  if (d.parado) return { simbolo: "⏸", rotulo: "Parado", motivo: null, cor: "ocioso" };
  if (d.estado === "failed") return { simbolo: "✕", rotulo: "Falhou", motivo: null, cor: "falhou" };
  if (d.estado === "completed" || d.estado === "done") return { simbolo: "✓", rotulo: "Concluído", motivo: null, cor: "concluido" };
  if (d.estado === "running" || d.estado === "in_progress" || d.estado === "working") return { simbolo: "▶", rotulo: "Em andamento", motivo: null, cor: "andamento" };
  return { simbolo: "", rotulo: "Estado desconhecido", motivo: null, cor: "sem-sinal" };
}

/** Quanto tempo o despacho parado está assim, a partir do último evento; sem evento, diz só que está parado. */
function paradoHa(ultimoEvento: string | null): string {
  if (!ultimoEvento) return traducao("parado (sem evento registrado)");
  return traducao("parado há {tempo} (último evento em {quando})", { tempo: duration(Date.now() - Date.parse(ultimoEvento)), quando: dateTime(ultimoEvento) });
}

/** A foto de uma tarefa com um grupo só: a tarefa inteira, com o bot, a criação e, se há chamadas, a duração e os totais. */
function fotoDaTarefa(t: Arquitetura["tarefa"], notas: string[], ctx: Contexto, tempo?: DespachoArquitetura["tempo"]): Foto {
  const estado = estadoDaTarefa(t.estado);
  const { calls, durationMs, nanoUsd, missing } = t.total;
  const tokens = t.total.tokens.total;
  const dados: Dado[] = [
    ["Bot", t.bot],
    ["Criada em", t.criadaEm === null ? null : datas(dia(t.criadaEm))],
  ];
  if (calls > 0) {
    dados.push(["Duração", durationMs === null ? null : duration(durationMs)]);
    dados.push(["Equivalente em API", nanoUsd === null ? traducao("custo não calculado: falta o preço deste modelo") : usd(nanoUsd, missing)]);
    dados.push(["Total de tokens", tokens === null ? null : compacto(tokens)]);
  }
  if (tempo) dados.push(...dadosDaJanela({ inicio: tempo.inicio, fim: tempo.fim, ms: tempo.decorridoMs }, true));
  dados.push(...dadosDoTempo(tempo));
  return {
    acima: linhaAcima(ctx.passos, ["Tarefa"]),
    titulo: t.titulo,
    situacao: { icone: estado.icone, texto: traduz(estado.texto), cor: estado.cor },
    dados,
    paineis: ctx.run === null ? [] : [{ run: ctx.run, notas }],
    pronta: ctx.pronta,
  };
}

/** Quanto durou a janela do despacho (do início ao fim do Orca); sem início ou fim, não há o que medir. */
function janelaDeTempo(d: DespachoArquitetura): string | null {
  if (d.inicio === null || d.fim === null) return null;
  const ms = Date.parse(d.fim) - Date.parse(d.inicio);
  return Number.isFinite(ms) && ms >= 0 ? duration(ms) : null;
}

/** A foto de um despacho: com um só, a tarefa inteira; com vários, o grupo dele, com o nome, a situação e os números dele. */
function fotoDoDespacho(t: Arquitetura["tarefa"], d: DespachoArquitetura, n: number, total: number, agora: number, ctx: Pick<Contexto, "passos" | "pronta">): Foto {
  const estado = estadoDo(d);
  const notas = [estado.motivo && traduz(estado.motivo), d.parado ? paradoHa(d.ultimoEvento) : null].filter((x): x is string => x !== null);
  const run = d.supervisor === null ? null : String(d.supervisor);
  if (total === 1) return fotoDaTarefa(t, notas, { ...ctx, run }, d.tempo);
  const nome = nomeDoDespacho(d.titulo, t.titulo, d.inicio, agora);
  return {
    acima: linhaAcima(ctx.passos, ["Tarefa {n}", { n: t.titulo }], ["grupo {n} de {total}", { n, total }]),
    titulo: nome,
    situacao: { icone: estado.simbolo, texto: traduz(estado.rotulo), cor: estado.cor },
    dados: [
      ["Bot", t.bot],
      ...(d.tempo ? dadosDaJanela({ inicio: d.tempo.inicio, fim: d.tempo.fim, ms: d.tempo.decorridoMs }, true) : []),
      ["Tempo do despacho", janelaDeTempo(d)],
      ...dadosDoTempo(d.tempo),
      ["Duração das execuções", d.total.durationMs === null ? null : duration(d.total.durationMs)],
      ["Equivalente em API", d.total.nanoUsd === null ? null : usd(d.total.nanoUsd, d.total.missing)],
      ["Total de tokens", d.total.tokens.total === null ? null : compacto(d.total.tokens.total)],
    ],
    paineis: run === null ? [] : [{ run, notas }],
    pronta: ctx.pronta,
    de: nome,
  };
}

/** O que toda foto da página leva: a Factory e a tarefa do caminho, o grafo (se há) e se o caminho já chegou. */
type Contexto = { passos: Passo[] | undefined; run: string | null; pronta: boolean };

/** As três abas do trilho, na ordem das setas: a arquitetura (despachos), a spec e a conversa. */
const ABAS = ["arquitetura", "spec", "conversa"] as const;
type Aba = (typeof ABAS)[number];

type Detalhe = { ref: string; run: string; agente: string; voltar: HTMLElement; vez: number };

/** De 900 px de largura em diante (o mesmo corte do CSS); acompanha a janela. */
function useLargo(): boolean {
  const [largo, setLargo] = useState(() => typeof window !== "undefined" && matchMedia("(min-width: 900px)").matches);
  useEffect(() => {
    const consulta = matchMedia("(min-width: 900px)");
    /** Atualiza o estado conforme a janela casa ou não com o corte de largura. */
    const muda = () => setLargo(consulta.matches);
    muda();
    consulta.addEventListener("change", muda);
    return () => consulta.removeEventListener("change", muda);
  }, []);
  return largo;
}

/** Em "Ver todos", quantos começam abertos. */
const ABERTOS = 12;

type DespachoProps = {
  d: DespachoArquitetura;
  /** sem cabeçalho: o único, ou o que está à vista */
  sozinho: boolean;
  /** número pela ordem de início */
  n: number;
  total: number;
  agora: number;
  tarefa: string;
  aberto: boolean;
  alterna: (aberto: boolean) => void;
  abrir: (run: string) => Abrir;
  detalhe: Detalhe | null;
  foto: Foto;
  encerrada: boolean;
};

/**
 * Um despacho: sozinho (sem cabeçalho) ou dentro de um grupo `details` com cabeçalho. O grafo é o da execução do supervisor, sem a tabela de passos.
 */
function Despacho({ d, sozinho, n, total, agora, tarefa, aberto, alterna, abrir, detalhe, foto, encerrada }: DespachoProps) {
  const secao = useRef<HTMLElement>(null);
  const run = d.supervisor === null ? null : String(d.supervisor);
  const estado = estadoDo(d);
  // no celular o grafo nasce fechado, e o botão "Abrir o grafo" só existe depois que a lista da execução chega: o observador
  // abre o grafo assim que o botão aparece (uma vez, depois desconecta); na página da tarefa o grafo é o conteúdo
  useEffect(() => {
    if (!matchMedia("(max-width: 899px)").matches || !secao.current) return;
    const el = secao.current;
    /** Clica no botão do grafo se ele existe e está fechado e devolve `true`; senão devolve `false`, e o observador segue esperando. */
    const abreGrafo = () => {
      const botao = el.querySelector<HTMLButtonElement>(".abrir-grafo");
      if (!botao || botao.getAttribute("aria-expanded") !== "false") return false;
      botao.click();
      return true;
    };
    if (abreGrafo()) return;
    const observador = new MutationObserver(() => {
      if (abreGrafo()) observador.disconnect();
    });
    observador.observe(el, { childList: true, subtree: true });
    return () => observador.disconnect();
    // o grupo recolhido desmonta o grafo: ao abrir de novo, o celular abre o grafo outra vez
  }, [aberto, sozinho]);
  const corpo = (
    <>
      {estado.motivo && <p data-testid="despacho-motivo">{traduz(estado.motivo)}</p>}
      {d.parado && <p data-testid="despacho-parado-ha">{paradoHa(d.ultimoEvento)}</p>}
      {run === null ? (
        <p className="muted">{traducao("Sem registro da conversa deste SUPERVISOR")}</p>
      ) : (
        <Graph run={run} abrir={abrir(run)} agente={detalhe?.run === run ? detalhe.agente : null} passos={false} foto={foto} cabe parado={encerrada} />
      )}
    </>
  );
  if (sozinho)
    return (
      <section ref={secao} data-testid="despacho" className={`despacho${d.parado ? " despacho-parado" : ""} sozinho`}>
        <div className="despacho-corpo">{corpo}</div>
      </section>
    );
  return (
    <section ref={secao} data-testid="despacho" className={`despacho${d.parado ? " despacho-parado" : ""}`}>
      {run !== null && (
        <a data-testid="despacho-execucao" className="despacho-execucao" href={`/?run=${run}`}>
          {traducao("Execução →")}
        </a>
      )}
      <details open={aberto} onToggle={(e) => alterna(e.currentTarget.open)}>
        <summary data-testid="despacho-cabecalho" className="despacho-cabecalho">
          <span className="seta-grupo" aria-hidden="true">
            {aberto ? "▾" : "▸"}
          </span>
          <span className="ordem">{traducao("{n} de {total}", { n, total })}</span>
          {vivo(d.estadoAgente?.codigo) && <span className="agora">{traducao("agora")}</span>}
          <h2>{nomeDoDespacho(d.titulo, tarefa, d.inicio, agora)}</h2>
          <span data-testid="despacho-estado" data-cor={estado.cor} className="estado-despacho">
            {estado.simbolo && <span aria-hidden="true">{estado.simbolo} </span>}
            {traduz(estado.rotulo)}
          </span>
          {d.total.nanoUsd !== null && <span data-testid="despacho-total">{usd(d.total.nanoUsd, d.total.missing)}</span>}
        </summary>
        {aberto && <div className="despacho-corpo">{corpo}</div>}
      </details>
    </section>
  );
}

/** Página de uma tarefa, com as abas Arquitetura, Spec e Conversa; a faixa de números mostra a duração do início ao fim, o custo e os tokens. */
export default function Page() {
  const { numero } = useParams<{ numero: string }>();
  // a arquitetura pela busca de data.ts: um relógio só, com a janela de 10 s (o tempo escolhido, se for maior), contada da última busca
  const arquitetura = useBusca<Arquitetura>(`/api/tarefas/${encodeURIComponent(numero)}`, useBatida(10_000), { minimo: 10_000 });
  const carga: Carga = arquitetura.nao
    ? { estado: "nao-achada" }
    : arquitetura.data
      ? { estado: "ok", dados: arquitetura.data }
      : arquitetura.falhou
        ? { estado: "falhou" }
        : { estado: "carregando" };
  const { tentar } = arquitetura;
  useIdioma();
  const siglas = useSiglas();
  // o caminho (Factory e tarefa) de quem a imagem leva junto: a foto só sai com ele pronto
  const { caminho, falhou } = useCaminho();
  // um só detalhe aberto na página: o contêiner do grafo grava a execução dele (`run`) e a vez soma a cada abertura
  const [detalhe, setDetalhe] = useState<Detalhe | null>(null);
  /** Para um despacho e sua execução, monta o que abre o painel de um agente; cada abertura soma a vez. */
  const abrirDe = (ref: string) => (run: string): Abrir => (agente, voltar) => setDetalhe((prev) => ({ ref, run, agente, voltar, vez: (prev?.vez ?? 0) + 1 }));
  // os despachos recolhidos, pelo `ref`: o ao vivo não reabre o que foi recolhido
  const [fechados, setFechados] = useState<ReadonlySet<string>>(() => new Set());
  // um por vez: o supervisor que a pessoa escolheu (o `ref`, nunca a posição) e "Ver todos"
  const [escolhido, setEscolhido] = useState<string | null>(null);
  const [todos, setTodos] = useState(false);
  const largo = useLargo();
  // o endereço vence a aba padrão: `?spec=` (mesmo inválido) e `?aba=spec` abrem a Spec
  const consulta = useSearchParams();
  const [escolha, setEscolha] = useState<Aba | null>(() => {
    if (consulta.has("spec")) return "spec";
    const pedida = consulta.get("aba");
    return pedida === "spec" || pedida === "arquitetura" || pedida === "conversa" ? pedida : null;
  });
  const [alvo, setAlvo] = useState(() => consulta.get("spec"));
  const tarefa = carga.estado === "ok" ? carga.dados.tarefa : null;
  // concluída ou cancelada: o grafo, a conversa e a spec não são pedidos de novo a cada aviso; reaberta, voltam ao vivo
  const encerrada = tarefa?.estado === "done" || tarefa?.estado === "canceled";
  const spec = useSpec(numero, carga.estado === "ok", encerrada);
  // planejada sem SUPERVISOR: não há arquitetura para abrir
  const desligada = tarefa?.estado === "planned" && carga.estado === "ok" && carga.dados.despachos.length === 0;
  const aba: Aba = desligada ? (escolha === "conversa" ? "conversa" : "spec") : (escolha ?? (tarefa?.estado === "planned" ? "spec" : "arquitetura"));
  // só pede depois de a tarefa carregar: antes disso um 404 pediria de novo sem fim
  const aoVivo = useLiveCalmo(10_000) + useBatida(10_000);
  const conversa = useBusca<HistoriaDaConversa>(carga.estado === "ok" ? `/api/agile/historias/${encodeURIComponent(numero)}` : null, encerrada ? 0 : aoVivo);
  // aberta uma vez, a aba fica montada (escondida): o que se abriu continua aberto e nada é pedido de novo
  const [abriuConversa, setAbriuConversa] = useState(false);
  if (aba === "conversa" && carga.estado === "ok" && !abriuConversa) setAbriuConversa(true);
  const semSpec = spec.carga.estado === "ok" && spec.carga.dados.tipo === "nenhuma";
  // com spec à vista, a aba não troca sozinha
  const specAVista = tarefa !== null && aba === "spec" && spec.carga.estado === "ok" && !semSpec;
  useEffect(() => {
    if (specAVista) setEscolha((e) => e ?? "spec");
  }, [specAVista]);
  // voltar ao quadro: a hora de saída já desfeita (esconde a tag até o dado novo chegar) e a tarefa em que a gravação falhou
  const [voltou, setVoltou] = useState<string | null>(null);
  const [naoVoltou, setNaoVoltou] = useState<string | null>(null);
  const voltando = useRef(false);
  /** Devolve a tarefa ao quadro. Ignora o clique enquanto grava; se falha, mostra o erro; se dá certo, esconde a tag e leva o foco à aba escolhida. */
  const voltaAoQuadro = async (revisao: string) => {
    if (voltando.current) return;
    voltando.current = true;
    setNaoVoltou(null);
    const ok = await gravaNoQuadro(Number(numero), false);
    voltando.current = false;
    if (!ok) return setNaoVoltou(numero);
    setVoltou(revisao);
    // o botão sai da tela: o foco vai para a aba escolhida
    document.querySelector<HTMLElement>('[data-testid="tarefa-trilho"] [aria-selected="true"]')?.focus({ preventScroll: true });
  };

  // o "Ver no quadro ›" aparece em todos os estados da página, sem depender de a tarefa ter carregado (B-8)
  const verNoQuadro = <a className="tarefa-quadro" href={`/agile?visao=quadro&historia=${encodeURIComponent(numero)}`}>{traducao("Ver no quadro ›")}</a>;
  if (carga.estado === "carregando") return <main>{verNoQuadro}<Estado tipo="carregando" /></main>;
  if (carga.estado === "nao-achada")
    return (
      <main>
        {verNoQuadro}
        <div data-testid="tarefa-nao-achada">
          <Estado tipo="vazio" texto={traducao("Tarefa não encontrada")} acao={{ rotulo: traducao("Voltar às tarefas"), href: "/tarefas" }} />
        </div>
      </main>
    );
  if (carga.estado === "falhou") return <main>{verNoQuadro}<Estado tipo="erro" acao={{ rotulo: traducao("Tentar de novo"), onClick: tentar }} /></main>;

  const { tarefa: t, despachos } = carga.dados;
  const agora = Date.now();
  const ordem = ordemDosDespachos(despachos);
  const estado = estadoDaTarefa(t.estado);
  const { calls } = t.total;
  const tokens = t.total.tokens.total;
  const resumo = t.resumo?.trim() ?? "";
  const revisao = t.revisao && t.revisao !== voltou ? t.revisao : null;
  // o resumo que repete o título não aparece
  const comResumo = resumo !== "" && resumo !== t.titulo.trim();
  /** Guarda se o despacho ficou recolhido, para a atualização ao vivo não o reabrir. */
  const alternaDe = (ref: string) => (aberto: boolean) =>
    setFechados((prev) => {
      if (prev.has(ref) === !aberto) return prev;
      const next = new Set(prev);
      if (aberto) next.delete(ref);
      else next.add(ref);
      return next;
    });
  // sem nenhum supervisor: a situação e, quando ainda pode mudar, o que vai aparecer
  const sem = despachos.length === 0 ? semSupervisor(t.estado, t.criadaEm, t.bot, agora) : null;
  // fora da Arquitetura não há grafo: o painel do agente fecha, senão ficaria espremido na altura do resumo
  /** Troca a aba e a grava no endereço; fora da Arquitetura fecha o painel do agente. Devolve `false` se a Arquitetura está desligada. */
  const trocaAba = (proxima: Aba) => {
    if (proxima === "arquitetura" && desligada) return false;
    setEscolha(proxima);
    setAlvo(null);
    if (proxima !== "arquitetura") setDetalhe(null);
    window.history.replaceState(null, "", `${window.location.pathname}?aba=${proxima}`);
    return true;
  };
  // à vista: o escolhido; sem escolha, o do painel aberto; sem painel, o primeiro da ordem (quem trabalha, ou o mais novo)
  const doPainel = detalhe ? ordem.find(({ d }) => d.ref === detalhe.ref) : undefined;
  const atual = ordem.find(({ d }) => d.ref === escolhido) ?? doPainel ?? ordem[0];
  const varios = largo && despachos.length > 1;
  const visiveis = varios && !todos && atual ? [atual] : ordem;
  /** Monta a linha do seletor de supervisores; sem custo calculado, o custo fica `null`. */
  const item = ({ n, d }: (typeof ordem)[number]): ItemSupervisor => ({
    ref: d.ref,
    n,
    nome: nomeDoDespacho(d.titulo, t.titulo, d.inicio, agora),
    estado: estadoDo(d),
    inicio: d.inicio,
    custo: d.total.nanoUsd === null ? null : usd(d.total.nanoUsd, d.total.missing),
  });
  // as setas andam pelas abas, sem dar a volta, e levam o foco junto; a Arquitetura desligada não recebe
  /** Setas esquerda e direita andam pelas abas, sem dar a volta, e levam o foco junto. */
  const setas = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    const proxima = ABAS[ABAS.indexOf(aba) + (e.key === "ArrowLeft" ? -1 : 1)];
    if (proxima && trocaAba(proxima)) document.getElementById(`aba-${proxima}`)?.focus();
  };
  const comentarios = conversa.data?.conversa.comentarios;
  return (
    <main className="tarefa-cabe">
      <div className="tarefa-topo">
        <Sigla numero={t.numero} chave={siglas[t.numero]} />
        <h1>{t.titulo}</h1>
        {verNoQuadro}
        <span data-testid="tarefa-estado" data-cor={estado.cor} className="pilula">
          <span aria-hidden="true">{estado.icone} </span>
          {traduz(estado.texto)}
        </span>
        {revisao !== null && (
          <span data-testid="tag-revisao" className="pilula">
            {traducao("Revisão")}
          </span>
        )}
        {/* trilho na linha do título, à direita: Arquitetura, Spec e Conversa */}
        <div data-testid="tarefa-trilho" role="tablist" className="tarefa-trilho">
          <button
            type="button"
            role="tab"
            id="aba-arquitetura"
            aria-controls="painel-tarefa"
            aria-selected={aba === "arquitetura"}
            aria-disabled={desligada || undefined}
            title={desligada ? traducao("A arquitetura aparece quando o SUPERVISOR for chamado.") : undefined}
            tabIndex={aba === "arquitetura" ? 0 : -1}
            onClick={() => trocaAba("arquitetura")}
            onKeyDown={setas}
          >
            {traducao("Arquitetura")}
          </button>
          {/* sem spec, a falta aparece no rótulo, com o círculo tracejado */}
          <button
            type="button"
            role="tab"
            id="aba-spec"
            data-falta={semSpec || undefined}
            aria-controls="painel-tarefa"
            aria-selected={aba === "spec"}
            tabIndex={aba === "spec" ? 0 : -1}
            onClick={() => trocaAba("spec")}
            onKeyDown={setas}
          >
            {traducao("Spec")}
          </button>
          <button
            type="button"
            role="tab"
            id="aba-conversa"
            aria-controls="painel-tarefa"
            aria-selected={aba === "conversa"}
            aria-label={comentarios === undefined ? undefined : traducao("Conversa, {comentarios}", { comentarios: contagem(comentarios, "1 comentário", "{n} comentários") })}
            tabIndex={aba === "conversa" ? 0 : -1}
            onClick={() => trocaAba("conversa")}
            onKeyDown={setas}
          >
            {traducao("Conversa")}
            {comentarios !== undefined && <span className="aba-numero">{int(comentarios)}</span>}
          </button>
        </div>
      </div>
      {/* com passo gravado, o passo vale; sem ele, quem está com a tarefa (F-quem); fora de Em andamento, nada */}
      {t.estado === "in_progress" && (carga.dados.agora?.length ? <Frase passos={carga.dados.agora} /> : carga.dados.quem && <FraseQuem quem={carga.dados.quem} />)}
      {revisao !== null && (
        <div data-testid="pagina-revisao" className="tarefa-faixa-linha" style={{ alignItems: "center" }}>
          <span>{traducao("Fora do quadro desde {quando}.", { quando: dataCurta(revisao) })}</span>
          <button type="button" style={{ minHeight: largo ? 28 : 44 }} onClick={() => void voltaAoQuadro(revisao)}>
            {traducao("Voltar para o quadro")}
          </button>
        </div>
      )}
      {naoVoltou === numero && revisao !== null && <Estado tipo="erro" acao={{ rotulo: traducao("Tentar de novo"), onClick: /** Tenta de novo devolver a tarefa ao quadro. */ () => void voltaAoQuadro(revisao) }} />}
      <div className={detalhe ? "tarefa-corpo com-detalhe" : "tarefa-corpo"}>
        <div className="tarefa-centro">
          <div className="tarefa-faixa-linha">
            <ul data-testid="tarefa-faixa" className="tarefa-faixa">
              <li>{t.bot}</li>
              {t.criadaEm !== null && <li>{datas(dia(t.criadaEm))}</li>}
              {calls > 0 && t.total.durationMs !== null && (
                <li title={traducao("Do primeiro início ao último fim dos agentes desta tarefa")}>{traducao("Do início ao fim: {tempo}", { tempo: duration(t.total.durationMs) })}</li>
              )}
              {calls > 0 && t.total.durationMs !== null && (
                <li className="tarefa-tempo">
                  {/* 6 meses: a tarefa de antes do mês também tem linha no Desempenho */}
                  <a href={`/desempenho?tarefa=${encodeURIComponent(numero)}&periodo=6meses`}>{traducao("Para onde foi o tempo ›")}</a>
                </li>
              )}
              {calls > 0 && (
                <li title={traducao("Equivalente em API, inclusive os despachos parados")}>
                  {t.total.nanoUsd === null ? traducao("custo não calculado: falta o preço deste modelo") : usd(t.total.nanoUsd, t.total.missing)}
                </li>
              )}
              {calls > 0 && tokens !== null && <li className="tarefa-tokens" title={int(tokens)}>{traducao("{n} tokens", { n: compacto(tokens) })}</li>}
              {/* sem despacho não há janela de tempo onde pôr o botão: fica na faixa (a planejada ainda não tem o que compor) */}
              {despachos.length === 0 && t.estado !== "planned" && <li><BotaoComposicao tarefa={t.numero} /></li>}
            </ul>
            {varios && atual && aba === "arquitetura" && (
              <SeletorSupervisor
                itens={ordem.map(item)}
                atual={item(atual)}
                todos={todos}
                /** Mostra o supervisor escolhido; se muda, fecha o painel do agente. */
                escolhe={(ref) => {
                  setEscolhido(ref);
                  if (ref !== atual.d.ref) setDetalhe(null);
                }}
                /** Abre todos os despachos, recolhendo os que passam do limite, e guarda o atual para a volta. */
                verTodos={() => {
                  // o que estava à vista é para onde o seletor volta
                  setEscolhido(atual.d.ref);
                  setFechados(new Set(ordem.slice(ABERTOS).map(({ d }) => d.ref)));
                  setTodos(true);
                }}
                /** Volta a mostrar um despacho só; fecha o painel se ele era de outro. */
                umPorVez={() => {
                  setTodos(false);
                  if (detalhe && detalhe.ref !== atual.d.ref) setDetalhe(null);
                }}
              />
            )}
          </div>
          {aba === "arquitetura" && (todos ? ordem.map(({ d, n }) => <TempoDaArquitetura key={d.ref} tempo={d.tempo} grupo={traducao("grupo {n} de {total}", { n, total: despachos.length })} />) : atual && <TempoDaArquitetura tempo={atual.d.tempo} />)}
          <div role="tabpanel" id="painel-tarefa" aria-labelledby={`aba-${aba}`} className="tarefa-aba">
            {aba === "arquitetura" ? (
              sem ? (
                <section data-testid="tarefa-espera" data-cor={estado.cor} className="tarefa-espera">
                  <p>{traduz(sem[0])}</p>
                  {sem[1] && <p>{sem[1]}</p>}
                  {comResumo && (
                    <div className="tarefa-resumo-bloco">
                      <h2>{traducao("Resumo")}</h2>
                      <TextoDoItem texto={resumo} aberto />
                    </div>
                  )}
                </section>
              ) : (
                // o quadro sem dado desce para depois do grafo e fica dentro da lista. Em volta da aba, ele desmontaria a
                // Conversa (irmã da lista no mesmo painel) a cada troca de aba, e o comentário digitado nela se perderia
                <ComparacaoDoGrupo tarefa={t.numero} trabalhoMs={todos ? null : atual?.d.tempo?.trabalhoMs ?? null}>
                  {visiveis.map(({ n, d }) => (
                    <Despacho
                      key={d.ref}
                      d={d}
                      encerrada={encerrada}
                      sozinho={despachos.length === 1 || (varios && !todos)}
                      n={n}
                      total={despachos.length}
                      agora={agora}
                      tarefa={t.titulo}
                      aberto={!fechados.has(d.ref)}
                      alterna={alternaDe(d.ref)}
                      abrir={abrirDe(d.ref)}
                      detalhe={detalhe}
                      foto={fotoDoDespacho(t, d, n, despachos.length, agora, { passos: caminho?.passos, pronta: caminho !== null || falhou })}
                    />
                  ))}
                </ComparacaoDoGrupo>
              )
            ) : aba === "spec" ? (
              <>
                {desligada && sem && (
                  <section data-testid="tarefa-espera" data-cor={estado.cor} className="tarefa-espera na-spec">
                    <p>{traduz(sem[0])}</p>
                  </section>
                )}
                <Spec
                  busca={spec}
                  alvo={alvo}
                  tarefa={t.titulo}
                  resumo={
                    comResumo && (
                      <section data-testid="tarefa-resumo">
                        <h2>{traducao("Resumo")}</h2>
                        {/* na tarefa que ainda não começou o resumo é o que há para ler: nasce aberto */}
                        <TextoDoItem texto={resumo} aberto={desligada} />
                      </section>
                    )
                  }
                />
              </>
            ) : null}
            {abriuConversa && (
              <div hidden={aba !== "conversa"}>
                <Conversa busca={conversa} />
              </div>
            )}
          </div>
        </div>
        {detalhe && (
          // o painel começa na linha dos números e termina com a caixa (tarefa.css)
          <div data-testid="painel-agente" className="tarefa-painel">
            <Detail
              run={detalhe.run}
              agente={detalhe.agente}
              vez={detalhe.vez}
              /** Devolve o foco ao que abriu o painel e o fecha. */
              onClose={() => {
                detalhe.voltar.focus();
                setDetalhe(null);
              }}
            />
          </div>
        )}
      </div>
    </main>
  );
}
