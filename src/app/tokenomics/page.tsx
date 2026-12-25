"use client";
import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { calc, dia, type Cambio, type ContasJson, type TokenomicsConfig } from "@/lib/tokenomics";
import { IDIOMAS } from "@/lib/idioma";
import { periodRange } from "@/lib/period";
import type { Gastos } from "@/lib/gastos";
import type { quadro } from "@/server/quadro";
import { AoVivo } from "@/components/AoVivo";
import { useBatida, useBusca, useLiveCalmo } from "@/components/data";
import { useFactory } from "@/components/FactoryNoTopo";
import { diaCurto, tk, type ChaveTk } from "@/components/format";
import { useIdioma } from "@/components/Idioma";
import { Quadro } from "@/components/Quadro";
import { Autonomia } from "@/components/tokenomics/autonomia";
import { Cena, RECORTE } from "@/components/tokenomics/cena";
import { Centavo } from "@/components/tokenomics/centavo";
import { Como } from "@/components/tokenomics/como";
import { Engenheiro } from "@/components/tokenomics/engenheiro";
import { Equipe, type Terceira } from "@/components/tokenomics/equipe";
import { cenaDe, chaveDaTarefa, doEndereco, factoryDoAlto, INICIO, paraEndereco, type CenaFactory, type Escolha, type Periodo } from "@/components/tokenomics/filtro";
import { Horas24 } from "@/components/tokenomics/horas24";
import { inicioDaSemana } from "@/components/tokenomics/horas24-conta";
import { Onde } from "@/components/tokenomics/onde";
import { ConteudoDaJanela, fontesDaPagina, Saiu, tituloDaJanela, type Janela } from "@/components/tokenomics/saiu";
import config from "../../../config/tokenomics.json";
import "@/components/tokenomics.css";

/** A resposta pode trazer equipes, câmbio e fontes; sem eles, vale o config público. */
type Resposta = ContasJson & { times?: TokenomicsConfig["times"]; cambio?: Cambio; fontes?: TokenomicsConfig["fontes"]; terceira?: Terceira; gastos?: Gastos };
/** `/api/factories`: as factories com trabalho no período e "Sem factory" à parte. */
type Fabricas = { periodo: { chave: string; rotulo: string }; avisos: string[]; factories: CenaFactory[]; sem: CenaFactory };
/** `/api/quadro`: a mesma resposta que o Dashboard recebe. */
type RespostaQuadro = ReturnType<typeof quadro>;
const CONFIG = config as unknown as TokenomicsConfig;
const PERIODOS: [Periodo, ChaveTk][] = [["dia", "Hoje"], ["semana", "Semana"], ["mes", "Mês"], ["6meses", "6 meses"]];

const diaSP = (at: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(at);
/** O instante em que a resposta foi gerada (sem ele, meio-dia do último dia que ela cobre). */
const geradoEm = (janela: ContasJson["janela"]): Date => new Date(janela.geradoEm ?? `${janela.ate}T12:00:00Z`);
/** Os dias do período pelo calendário de São Paulo (o das factories e do Dashboard), presos aos dias que a resposta cobre. O intervalo usa o De e o Até escolhidos. */
function diasDo(e: Escolha, janela: ContasJson["janela"]): { de: string; ate: string } {
  const r = periodRange(e.p, geradoEm(janela), e.de && e.ate ? { from: e.de, to: e.ate } : undefined);
  const de = diaSP(r.from);
  const ate = diaSP(new Date(r.to.getTime() - 1));
  return { de: de < janela.de ? janela.de : de, ate: ate > janela.ate ? janela.ate : ate };
}

export default function Page() {
  const { idioma } = useIdioma();
  // a factory é a do seletor do alto (a faixa do topo); a tarefa vem do endereço, não de estado
  const alto = useFactory();
  const tarefa = useSearchParams().get("tarefa");
  const { data: dados, falhou, tentar, certo } = useBusca<Resposta>("/api/tokenomics", useBatida(10_000));
  // o recorte que a página pede antes de ter o endereço lido: o do endereço, ou Semana
  const [inicio] = useState<Escolha>(() => (typeof window === "undefined" ? INICIO : doEndereco(window.location.search, [])));
  const [escolha, setEscolha] = useState<Escolha | null>(null);
  const pedido = escolha ?? inicio;
  const consulta = pedido.p === "intervalo" ? `periodo=intervalo&from=${pedido.de}&to=${pedido.ate}` : `periodo=${pedido.p}`;
  const fabricasBusca = useBusca<Fabricas>(`/api/factories?${consulta}`, useBatida(10_000));
  const quadroBusca = useBusca<RespostaQuadro>(`/api/quadro?${consulta}`, useLiveCalmo(2_000));
  // a última resposta boa fica na tela enquanto o período novo chega (B-11)
  const [fabricas, setFabricas] = useState<Fabricas | null>(null);
  const [quadroVisto, setQuadroVisto] = useState<RespostaQuadro | null>(null);
  const [texto, setTexto] = useState<string | null>(null);
  const [time, setTime] = useState<number | null>(null);
  const [janela, setJanela] = useState<Janela | null>(null);
  const dlg = useRef<HTMLDialogElement>(null);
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
    window.history.replaceState(null, "", `${window.location.pathname}${paraEndereco(nova)}`);
  };
  // a factory vem do seletor do alto a cada render: uma factory que a aba não conhece vira tudo
  const e: Escolha = { p: escolha.p, f: factoryDoAlto(alto, [...dados.factories, ...fabricas.factories].map((x) => x.id)), t: tarefa, de: escolha.de, ate: escolha.ate };
  const cfg: TokenomicsConfig = { ...CONFIG, times: dados.times ?? CONFIG.times };
  const { de, ate } = diasDo(e, dados.janela);
  // a tarefa escolhida pode sair da resposta com a página aberta: volta a tudo
  const escolhida = e.t !== null && dados.tarefas.some((x) => chaveDaTarefa(x) === e.t) ? e.t : null;
  const pessoas = [...cfg.times].sort((a, b) => a.pessoas - b.pessoas);
  const equipe = time ?? Math.max(0, pessoas.findIndex((x) => x.pessoas === 8));
  const c = calc(dados, cfg, { de, ate, f: e.f, t: escolhida, time: equipe });
  const fontes = fontesDaPagina(dados.fontes ?? cfg.fontes);
  const tudo = !e.f && escolhida === null && de === dados.janela.de && ate === dados.janela.ate;
  const cena = cenaDe(fabricas.factories);
  const nomeF = (id: string) => fabricas.factories.find((f) => f.id === id)?.nome ?? dados.factories.find((f) => f.id === id)?.nome ?? id;
  const rotulos = new Map(dados.tarefas.map((x) => [`${x.titulo} · ${nomeF(x.factory)} #${x.n}`, chaveDaTarefa(x)]));
  const rotuloEscolhido = [...rotulos].find(([, k]) => k === escolhida)?.[0] ?? "";
  const recorte = e.p === "intervalo" ? tk("de {de} a {ate}", { de: diaCurto(de), ate: diaCurto(ate) }) : tk(RECORTE[e.p]);
  const quem = escolhida
    ? tk("a tarefa “{titulo}”", { titulo: c.lista[0]!.titulo })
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
  const gerado = dia(dados.janela.geradoEm);
  const pendente = fabricas.periodo.chave !== escolha.p;

  return (
    <main>
      <div className="tk">
        <div className="barra">
          <div>
            <div role="group" aria-label={tk("Período")} className="periodos">
              {PERIODOS.map(([p, nome]) => (
                <button key={p} type="button" aria-pressed={e.p === p} onClick={() => muda({ ...e, p })}>
                  {tk(nome)}
                </button>
              ))}
            </div>
            <label>
              {tk("De")} <input id="f-de" type="date" lang={IDIOMAS[idioma].lang} value={de} onChange={(ev) => { if (ev.target.value) muda({ ...e, p: "intervalo", de: ev.target.value, ate: ate < ev.target.value ? ev.target.value : ate }); }} />
            </label>
            <label>
              {tk("Até")} <input id="f-ate" type="date" lang={IDIOMAS[idioma].lang} value={ate} onChange={(ev) => { if (ev.target.value) muda({ ...e, p: "intervalo", de: de > ev.target.value ? ev.target.value : de, ate: ev.target.value }); }} />
            </label>
          </div>
        </div>
        <div className="vivo">
          <p className="leg" role="status" data-testid="recorte">{tk("Mostrando {quem}.", { quem })}</p>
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
          <AoVivo dados={certo} />
        </div>
        <section id="b1" aria-labelledby="h1">
          <Cena factories={fabricas.factories} sem={fabricas.sem} periodo={e.p} agora={geradoEm(dados.janela).getTime()} escolhida={e.f} escolhe={escolheFactory} pendente={pendente} />
        </section>
        <section id="b2">
          <Horas24 periodo={e.p} de={e.p === "semana" ? inicioDaSemana(ate, dados.janela.de) : de} ate={ate} factory={e.f} horasDoDia={dados.horasDoDia} linhas={dados.dias} fabricas={dados.factories} agora={geradoEm(dados.janela).toISOString()} fotos={cfg.fotos} escolhe={escolheDatas} />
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
          <Saiu c={c} factories={dados.factories} abre={abre} />
        </section>
        <Centavo dados={dados} de={de} ate={ate} factory={e.f || null} />
        <section id="b5">
          <Equipe c={c} times={pessoas} time={equipe} escolheTime={setTime} cambio={dados.cambio ?? cfg.cambio} terceira={dados.terceira} tudo={tudo} fontes={fontes} abre={abre} />
        </section>
        <section id="b6">
          <Engenheiro c={c} verTudo={() => { muda({ ...e, f: "" }); document.getElementById("b6")?.scrollIntoView(); }} />
        </section>
        <section id="b4">
          <Autonomia c={c} abre={abre} />
        </section>
        <section id="b7">
          <Onde c={c} dados={dados} abre={abre} />
        </section>
        <section id="b8">
          <Como c={c} dados={dados} fontes={fontes} abre={abre} />
        </section>
        <div className="fim leg">
          <p>{tk("Dados gerados em {data}. Letras: Geist (© Vercel) e Fraunces (© The Fraunces Project Authors), licença SIL Open Font License 1.1. Desenhos próprios; fotos com crédito na legenda.", { data: gerado ? diaCurto(gerado) : tk("sem dado") })}</p>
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
