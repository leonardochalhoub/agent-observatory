"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { calc, contaDaEquipe, dia, foraDe, type Cambio, type ContasJson, type TokenomicsConfig } from "@/lib/tokenomics";
import { contaDoCodigo } from "@/lib/codigo";
import { equipeDoConfig, type Equipe as Quantos } from "@/lib/equipe";
import { IDIOMAS } from "@/lib/idioma";
import { periodRange } from "@/lib/period";
import type { Camadas } from "@/server/camadas";
import type { dashboard } from "@/server/dashboard";
import type { Gastos } from "@/lib/gastos";
import type { quadro } from "@/server/quadro";
import { AoVivo } from "@/components/AoVivo";
import { useBatida, useBusca, useLiveCalmo } from "@/components/data";
import { useFactory, usePeriodo } from "@/components/FactoryNoTopo";
import { diaCurto, tk } from "@/components/format";
import { useIdioma } from "@/components/Idioma";
import { Quadro } from "@/components/Quadro";
import { Autonomia } from "@/components/tokenomics/autonomia";
import { Beaba } from "@/components/tokenomics/beaba";
import { ApresentacaoBotao } from "@/components/tokenomics/apresentacao";
import { Cena, RECORTE } from "@/components/tokenomics/cena";
import { CamadasEntraSai } from "@/components/tokenomics/camadas";
import { Centavo } from "@/components/tokenomics/centavo";
import { Como } from "@/components/tokenomics/como";
import { Corrida, montadaSeMudou } from "@/components/tokenomics/corrida";
import { Engenheiro } from "@/components/tokenomics/engenheiro";
import { Equipe, type Terceira } from "@/components/tokenomics/equipe";
import { cenaDe, chaveDaTarefa, doEndereco, factoryDoAlto, INICIO, paraEndereco, type CenaFactory, type Escolha } from "@/components/tokenomics/filtro";
import { Horas24 } from "@/components/tokenomics/horas24";
import { Onde } from "@/components/tokenomics/onde";
import { PdfBotao, PdfCabecalho } from "@/components/tokenomics/pdf";
import { Risco } from "@/components/tokenomics/risco";
import { ConteudoDaJanela, fontesDaPagina, Saiu, tituloDaJanela, type Janela } from "@/components/tokenomics/saiu";
import { Topo, tresTempos } from "@/components/tokenomics/topo";
import config from "../../../config/tokenomics.json";
import "@/components/tokenomics.css";

/** A resposta pode trazer câmbio e fontes; sem eles, vale o config público. */
type Resposta = ContasJson & { cambio?: Cambio; fontes?: TokenomicsConfig["fontes"]; terceira?: Terceira; gastos?: Gastos; leitura: { de: string; ate: string; em: string; topo: ReturnType<typeof dashboard> | null; camadasRaiz: Camadas | null; camadas: Camadas | null } };
/** `/api/factories`: as factories com trabalho no período e "Sem factory" à parte. */
type Fabricas = { periodo: { chave: string; rotulo: string }; avisos: string[]; factories: CenaFactory[]; sem: CenaFactory };
/** `/api/quadro`: a mesma resposta que o Dashboard recebe. */
type RespostaQuadro = ReturnType<typeof quadro>;
const CONFIG = config as unknown as TokenomicsConfig;
/** A equipe que a aba abre: a de 8 pessoas da config. "Voltar à equipe de {n}" volta à escolhida. */
const PADRAO = 8;
const HORAS_UTEIS = CONFIG.equipe.horasUteisDia;

const diaSP = (at: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(at);
/** O instante em que a resposta foi gerada (sem ele, meio-dia do último dia que ela cobre). */
const geradoEm = (janela: ContasJson["janela"]): Date => new Date(janela.geradoEm ?? `${janela.ate}T12:00:00Z`);
/** Os dias do recorte pedido, pela mesma conta do servidor: valem já, antes de a leitura nova chegar. */
function diasDo(e: Escolha, janela: ContasJson["janela"]): { de: string; ate: string } {
  const r = periodRange(e.p, geradoEm(janela), e.de && e.ate ? { from: e.de, to: e.ate } : undefined);
  const de = diaSP(r.from);
  const ate = diaSP(new Date(r.to.getTime() - 1));
  return { de: de < janela.de ? janela.de : de, ate: ate > janela.ate ? janela.ate : ate };
}

/** Data em dia/mês/ano: o campo nativo segue o idioma do navegador, então é texto. Só data que existe muda o recorte. */
function CampoData({ id, valor, muda }: { id: string; valor: string; muda: (iso: string) => void }) {
  const [rascunho, setRascunho] = useState<string | null>(null);
  const [ruim, setRuim] = useState(false);
  const confirma = () => {
    if (rascunho === null) return;
    const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(rascunho.trim());
    const iso = m ? `${m[3]}-${m[2]}-${m[1]}` : "";
    const t = Date.parse(`${iso}T00:00:00Z`);
    // o ida e volta recusa 31/02
    if (Number.isNaN(t) || new Date(t).toISOString().slice(0, 10) !== iso) return setRuim(true);
    setRascunho(null);
    setRuim(false);
    muda(iso);
  };
  return (
    <input
      id={id}
      type="text"
      inputMode="numeric"
      size={10}
      placeholder={tk("dd/mm/aaaa")}
      aria-invalid={ruim}
      value={rascunho ?? valor.split("-").reverse().join("/")}
      onChange={(ev) => setRascunho(ev.target.value)}
      onBlur={confirma}
      onKeyDown={(ev) => { if (ev.key === "Enter") confirma(); }}
    />
  );
}

/** A hora da leitura, no relógio de Brasília. */
function leituraEm(iso: string): string {
  const quando = new Date(iso);
  const fuso = { timeZone: "America/Sao_Paulo" } as const;
  return tk("{data} às {hora} (Brasília)", {
    data: quando.toLocaleDateString("pt-BR", { ...fuso, day: "2-digit", month: "2-digit", year: "numeric" }),
    hora: quando.toLocaleTimeString("pt-BR", { ...fuso, hourCycle: "h23" }),
  });
}

const INDICE: [string, () => string][] = [
  ["b2", () => tk("24 horas")], ["b2q", () => tk("Quadro Kanban")], ["b3", () => tk("O que saiu disso")],
  ["camadas-h", () => tk("O que entra e o que sai")], ["centavo-h", () => tk("Cada centavo tem dono")], ["beaba-h", () => tk("Como os tokens viraram trabalho")],
  ["b5", () => tk("E se fosse uma equipe?")], ["b6", () => `${tk("Engenheiro")} ${tk("N vezes")}`], ["b6a", () => tk("Equipes ao lado da factory")],
  ["b6b", () => tk("Contratar tem risco; aqui o risco é medido")], ["b4", () => tk("Quanta autonomia")], ["b7", () => tk("Onde você entra")], ["b8", () => tk("Como contamos")],
];

export default function Page() {
  const { idioma } = useIdioma();
  const router = useRouter();
  // a factory é a do seletor do alto (a faixa do topo); a tarefa vem do endereço, não de estado
  const alto = useFactory();
  const tarefa = useSearchParams().get("tarefa");
  // o nível do bloco "O que entra e o que sai" (`tudo` ou `f<id>`); fica no endereço
  const camada = useSearchParams().get("camada");
  const [pagina, setPagina] = useState({ camada, n: 1 });
  const paginaPedida = pagina.camada === camada ? pagina.n : 1;
  // o recorte que a página pede antes de ter o endereço lido: o do endereço, ou Semana
  const [inicio] = useState<Escolha>(() => (typeof window === "undefined" ? INICIO : doEndereco(window.location.search, [])));
  const [escolha, setEscolha] = useState<Escolha | null>(null);
  const pedido = escolha ?? inicio;
  const consulta = pedido.p === "intervalo" ? `periodo=intervalo&from=${pedido.de}&to=${pedido.ate}` : `periodo=${pedido.p}`;
  const fabricasBusca = useBusca<Fabricas>(`/api/factories?${consulta}`, useBatida(10_000));
  // factory que a aba não conhece vira tudo
  const [fabricas, setFabricas] = useState<Fabricas | null>(null);
  const factory = fabricas ? factoryDoAlto(alto, [...fabricas.factories.map((x) => x.id), "sem-factory"]) : (alto ?? "");
  const params = new URLSearchParams(consulta);
  params.set("recorte", "1");
  if (factory) params.set("factory", factory);
  if (camada) params.set("camada", camada);
  if (paginaPedida > 1) params.set("pagina", String(paginaPedida));
  // trocar de recorte muda o endereço: a leitura anterior fica na tela (sem remontar a página) até a nova chegar
  const { data: dados, falhou, tentar, certo, trocando } = useBusca<Resposta>(`/api/tokenomics?${params}`, useBatida(10_000), { trocando: true });
  const quadroBusca = useBusca<RespostaQuadro>(`/api/quadro?${consulta}`, useLiveCalmo(2_000));
  // a última resposta boa fica na tela enquanto o período novo chega (B-11)
  const [quadroVisto, setQuadroVisto] = useState<RespostaQuadro | null>(null);
  const [texto, setTexto] = useState<string | null>(null);
  // a equipe montada é estado da página: + e − mudam, e a troca de recorte não a zera
  const [tamanho, setTamanho] = useState(PADRAO);
  const [quantos, setQuantos] = useState<Quantos>(equipeDoConfig(CONFIG.equipe, PADRAO));
  const [janela, setJanela] = useState<Janela | null>(null);
  const dlg = useRef<HTMLDialogElement>(null);
  const [grade, setGrade] = useState(false);
  const volta = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (fabricasBusca.data) setFabricas(fabricasBusca.data);
  }, [fabricasBusca.data]);

  useEffect(() => {
    if (quadroBusca.data) setQuadroVisto(quadroBusca.data);
  }, [quadroBusca.data]);

  // o endereço só vale depois de a lista de factories chegar: a factory do endereço precisa estar nela
  useEffect(() => {
    if (fabricas && !escolha) setEscolha(doEndereco(window.location.search, cenaDe(fabricas.factories).map((f) => f.id)));
  }, [fabricas, escolha]);

  // o período é o do endereço: a faixa do alto o troca sem passar por esta página, então a página segue o endereço
  const { escolha: periodoDoEnd } = usePeriodo();
  useEffect(() => {
    setEscolha((atual) =>
      atual === null || (atual.p === periodoDoEnd.p && atual.de === periodoDoEnd.de && atual.ate === periodoDoEnd.ate)
        ? atual
        : { ...atual, p: periodoDoEnd.p, de: periodoDoEnd.de, ate: periodoDoEnd.ate },
    );
  }, [periodoDoEnd.p, periodoDoEnd.de, periodoDoEnd.ate]);

  useEffect(() => {
    if (janela && !dlg.current?.open) dlg.current?.showModal();
  }, [janela]);

  if (!dados || !escolha || !fabricas)
    return (
      <div className="tk">
        <main>
          <div className="carregando">
            {falhou ? (
              <>
                <p role="alert">{tk("Não foi possível carregar os dados.")}</p>
                <button type="button" className="pausar" onClick={tentar}>{tk("Tentar de novo")}</button>
              </>
            ) : (
              <p role="status">{tk("Carregando")}</p>
            )}
          </div>
        </main>
      </div>
    );

  const muda = (nova: Escolha) => {
    setEscolha(nova);
    setTexto(null);
    const p = new URLSearchParams(paraEndereco(nova));
    const nivel = new URLSearchParams(window.location.search).get("camada");
    if (nivel && nova.f === e.f) p.set("camada", nivel);
    window.history.replaceState(null, "", `${window.location.pathname}${p.size ? `?${p}` : ""}`);
  };
  // A factory do seletor também é a da leitura do servidor.
  const e: Escolha = { p: escolha.p, f: factory, t: tarefa, de: escolha.de, ate: escolha.ate };
  // as datas são as da leitura do servidor; enquanto a nova não chega, as da escolha
  const { de, ate } = trocando ? diasDo(e, dados.janela) : dados.leitura;
  // a tarefa escolhida pode sair da resposta com a página aberta: volta a tudo
  const escolhida = e.t !== null && dados.tarefas.some((x) => chaveDaTarefa(x) === e.t) ? e.t : null;
  const c = calc(dados, CONFIG, { de, ate, f: e.f, t: escolhida });
  const semFactoryForaDoFiltro = !!e.f && escolhida === null && e.f !== "sem-factory"
    && calc(dados, CONFIG, { de, ate, f: "", t: null }).manut
      .some((x) => x.factory !== e.f && foraDe(x, dados.factories) === "sem-factory");
  const eq = contaDaEquipe(c, CONFIG, quantos);
  const padrao = equipeDoConfig(CONFIG.equipe, tamanho);
  // trocar de tamanho põe a equipe da config daquele tamanho (e "Voltar" volta a ele)
  const escolheTamanho = (n: number) => {
    setTamanho(n);
    setQuantos(equipeDoConfig(CONFIG.equipe, n));
  };
  const fontes = fontesDaPagina(dados.fontes ?? CONFIG.fontes);
  const tudo = !e.f && escolhida === null && de === dados.janela.de && ate === dados.janela.ate;
  const cena = cenaDe(fabricas.factories);
  const nomeF = (id: string) => fabricas.factories.find((f) => f.id === id)?.nome ?? dados.factories.find((f) => f.id === id)?.nome ?? id;
  const rotulos = new Map(dados.tarefas.map((x) => [`${x.titulo} · ${nomeF(x.factory)} #${x.n}`, chaveDaTarefa(x)]));
  const rotuloEscolhido = [...rotulos].find(([, k]) => k === escolhida)?.[0] ?? "";
  const recorte = e.p === "intervalo" ? tk("de {de} a {ate}", { de: diaCurto(de), ate: diaCurto(ate) }) : tk(RECORTE[e.p]);
  const quem = escolhida
    ? tk("a tarefa “{titulo}”", { titulo: dados.tarefas.find((x) => chaveDaTarefa(x) === escolhida)!.titulo })
    : e.f
      ? tk("{factory}, {recorte}", { factory: nomeF(e.f), recorte })
      : tk("todas as factories, {recorte}", { recorte });
  const escolheFactory = (id: string) => muda({ ...e, f: id, t: null });
  // De e Até: escolher uma data põe o intervalo; a outra data não fica antes (ou depois) da escolhida
  const escolheDatas = (ini: string, fim: string) => muda({ ...e, p: "intervalo", de: ini, ate: fim });
  const abre = (j: Janela) => {
    if (!janela) volta.current = document.activeElement as HTMLElement | null;
    setJanela(j);
  };
  const fecha = () => {
    setJanela(null);
    volta.current?.focus({ preventScroll: true });
  };
  // o nível vai no endereço como entrada nova do histórico (o voltar do navegador sobe um nível); tudo sem factory tira o parâmetro.
  // Pelo roteador, não por `history.pushState`: depois de recarregar e voltar, o pushState dado enquanto o Next ainda restaura a entrada
  // era perdido (o endereço mudava e a tela ficava no nível antigo).
  const mudaCamada = (nova: string) => {
    const p = new URLSearchParams(window.location.search);
    if (nova === "tudo" && !e.f) p.delete("camada");
    else p.set("camada", nova);
    const busca = p.toString();
    router.push(`${window.location.pathname}${busca ? `?${busca}` : ""}`, { scroll: false });
  };
  const gerado = dia(dados.janela.geradoEm);
  const pendente = fabricas.periodo.chave !== escolha.p;

  return (
    <main>
      <div className="tk">
        <div className="barra">
          <div>
            {e.p === "intervalo" && (
              <>
                <label>
                  {tk("De")} <CampoData key={de} id="f-de" valor={de} muda={(v) => muda({ ...e, p: "intervalo", de: v, ate: ate < v ? v : ate })} />
                </label>
                <label>
                  {tk("Até")} <CampoData key={ate} id="f-ate" valor={ate} muda={(v) => muda({ ...e, p: "intervalo", de: de > v ? v : de, ate: v })} />
                </label>
              </>
            )}
            <ApresentacaoBotao c={c} dados={dados} cena={cena} cfg={CONFIG} e={e} de={de} ate={ate} />
            <details className="exportar">
              <summary>{tk("Exportar")}</summary>
              <div>
                <PdfBotao />
              </div>
            </details>
          </div>
        </div>
        <PdfCabecalho de={de} ate={ate} factory={e.f ? nomeF(e.f) : null} />
        <div className="vivo">
          <p className="leg" role="status" data-testid="recorte">{tk("Mostrando {quem}.", { quem })}</p>
          <p className="leg">{tk("Dias civis de São Paulo de {de} a {ate}. Leitura em {em}.", { de: diaCurto(de), ate: diaCurto(ate), em: leituraEm(dados.leitura.em) })}</p>
          {escolhida && <p className="leg">{tk("O filtro de tarefa não se aplica aos totais do topo e do Centavo.")}</p>}
          <AoVivo dados={certo} />
        </div>
        <section id="b1" aria-labelledby="h1">
          <div className="dobra" id="factories" data-aberta={grade || undefined}>
            <Cena factories={fabricas.factories} sem={fabricas.sem} periodo={e.p} agora={geradoEm(dados.janela).getTime()} escolhida={e.f} escolhe={escolheFactory} pendente={pendente} />
            <p className="dobra-linha">
              <b data-testid="factory-escolhida">{e.f ? nomeF(e.f) : tk("Todas as factories")}</b>
              <button type="button" aria-expanded={grade} aria-controls="factories" onClick={() => setGrade(!grade)}>{tk(grade ? "Ocultar factories" : "Ver factories")}</button>
            </p>
          </div>
          {/* enquanto a leitura nova não chega, o topo não recebe a do recorte anterior: diz Carregando */}
          <Topo diasCivis24h={e.p === "24h"} f={e.f} c={calc(dados, CONFIG, { de, ate, f: e.f, t: null })} r={trocando ? null : dados.leitura.topo} tokensDoRecorte={trocando ? null : dados.leitura.camadasRaiz} carregando={trocando} tempos={tresTempos(dados.dias, dados.horasDoDia, e.f, de, ate)} indice={<>
          {/* depois dos indicadores: acima deles, o campo os empurrava para fora da primeira tela no celular */}
            <label className="busca-tarefa">
              {tk("Tarefa")}
              <input
                id="f-t"
                list="lt"
                placeholder={tk("Buscar tarefa")}
                value={texto ?? rotuloEscolhido}
                onChange={(ev) => {
                  const k = rotulos.get(ev.target.value);
                  if (k) muda({ ...e, f: "", t: k });
                  else setTexto(ev.target.value);
                }}
                onBlur={(ev) => {
                  ev.target.scrollLeft = 0;
                  // texto que não é tarefa nenhuma: sai, e o recorte volta a não ter tarefa
                  if (texto !== null) muda({ ...e, t: null });
                }}
              />
              <datalist id="lt">
                {[...rotulos.keys()].map((r) => <option key={r} value={r} />)}
              </datalist>
            </label>
            <nav className="indice" aria-label={tk("Índice da página")}>
              {INDICE.map(([alvo, nome]) => <a key={alvo} href={`#${alvo}`}>{nome()}</a>)}
            </nav>
          </>} />
        </section>
        <section id="b2">
          <Horas24 periodo={e.p} de={de} ate={ate} factory={e.f} horasDoDia={dados.horasDoDia} linhas={dados.dias} fabricas={dados.factories} agora={geradoEm(dados.janela).toISOString()} fotos={CONFIG.fotos} escolhe={escolheDatas} />
        </section>
      </div>
      <section id="b2q">
        <Quadro
          dados={quadroVisto}
          factory={e.f || null}
          semNada={e.f !== "" && !cena.some((f) => f.id === e.f)}
          pendente={!quadroBusca.falhou && quadroVisto?.periodo.chave !== escolha.p}
          falhou={quadroBusca.falhou}
          tentar={quadroBusca.tentar}
          altura={520}
        />
      </section>
      <div className="tk">
        <section id="b3">
          <Saiu c={c} factories={dados.factories} semFactoryForaDoFiltro={semFactoryForaDoFiltro} abre={abre} />
        </section>
        <CamadasEntraSai periodo={e.p} dados={trocando ? null : dados.leitura.camadas} carregando={trocando} factory={e.f || null} camada={camada} mudaCamada={mudaCamada} irPara={escolheDatas} paginaPedida={paginaPedida} irDePagina={(n) => setPagina({ camada, n })} />
        <Centavo diasCivis24h={e.p === "24h"} dados={dados} de={de} ate={ate} factory={e.f || null} />
        <Beaba periodo={e.p} de={de} ate={ate} factory={e.f || null} tarefa={escolhida !== null} c={c} />
        <section id="b5">
          <Equipe c={c} eq={eq} cfg={CONFIG.equipe} quantos={quantos} padrao={padrao} tamanho={tamanho} de={de} escolheTamanho={escolheTamanho} mudaQuantos={setQuantos} horasUteis={HORAS_UTEIS} terceira={dados.terceira} tudo={tudo} fontes={fontes} abre={abre} />
        </section>
        <section id="b6">
          <Engenheiro
            c={c}
            eq={eq}
            cfg={CONFIG.equipe}
            verTudo={() => { muda({ ...e, f: "" }); document.getElementById("b6")?.scrollIntoView(); }}
            codigo={contaDoCodigo(dados.codigo ?? null, CONFIG.codigo, { de, ate, f: e.f || null, dono: c.dono, horasPorMes: CONFIG.equipe.diasMes * CONFIG.equipe.horasUteisDia })}
            cfgCodigo={CONFIG.codigo}
          />
        </section>
        <section id="b6a">
          <Corrida c={c} cfg={CONFIG.equipe} cambio={dados.cambio?.brlPorUsd ?? CONFIG.cambio?.brlPorUsd ?? 0} de={de} ate={ate} montada={montadaSeMudou(quantos, padrao)} />
        </section>
        <section id="b6b">
          <Risco
            cfg={CONFIG.equipe}
            lado={config.lado}
            primeiro={(dados.risco?.primeiro ?? []).filter((x) => x.dia >= de && x.dia <= ate && (!e.f || x.factory === e.f)).map((x) => x.segundos)}
            recusadas={dados.risco?.recusadas == null ? null : dados.risco.recusadas.filter((x) => x.dia >= de && x.dia <= ate && (!e.f || x.factory === e.f))}
          />
        </section>
        <section id="b4">
          <Autonomia c={c} abre={abre} />
        </section>
        <section id="b7">
          <Onde c={c} dados={dados} abre={abre} />
        </section>
        <section id="b8">
          <Como c={c} dados={dados} fontes={fontes} horasUteis={HORAS_UTEIS} abre={abre} />
        </section>
        <div className="fim leg">
          <p>{tk("Dados gerados em {data}. Letras: Geist (© Vercel), licença SIL Open Font License 1.1. Desenhos próprios; fotos com crédito na legenda.", { data: gerado ? diaCurto(gerado) : tk("sem dado") })}</p>
        </div>
        <dialog ref={dlg} aria-labelledby="dlg-h" onClose={fecha}>
          {janela && (
            <>
              <h3 id="dlg-h">{tituloDaJanela(janela, dados)}</h3>
              <ConteudoDaJanela
                j={janela}
                c={c}
                dados={dados}
                fontes={fontes}
                escolhida={escolhida}
                abre={abre}
                escolhe={(k) => {
                  dlg.current?.close();
                  muda({ ...e, f: "", t: k });
                  window.scrollTo(0, 0);
                }}
              />
            </>
          )}
          <form method="dialog">
            <button>{tk("Fechar")}</button>
          </form>
        </dialog>
      </div>
    </main>
  );
}
