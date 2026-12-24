"use client";
import { Fraunces } from "next/font/google";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { calc, dia, type Cambio, type ContasJson, type TokenomicsConfig } from "@/lib/tokenomics";
import { COOKIE_TEMA, type Tema } from "@/lib/tema";
import { AoVivo } from "@/components/AoVivo";
import { useBatida, useBusca } from "@/components/data";
import { diaCurto, tk } from "@/components/format";
import { useIdioma } from "@/components/Idioma";
import { avisaTema, estaEscuro } from "@/components/ThemeButton";
import { Autonomia } from "@/components/tokenomics/autonomia";
import { Cena } from "@/components/tokenomics/cena";
import { Como } from "@/components/tokenomics/como";
import { Dia } from "@/components/tokenomics/dia";
import { Engenheiro } from "@/components/tokenomics/engenheiro";
import { Equipe, type Terceira } from "@/components/tokenomics/equipe";
import { chaveDaTarefa, comDado, datasDe, doEndereco, INICIO, paraEndereco, type Escolha, type Periodo } from "@/components/tokenomics/filtro";
import { Onde } from "@/components/tokenomics/onde";
import { ConteudoDaJanela, fontesDaPagina, Saiu, tituloDaJanela, type Janela } from "@/components/tokenomics/saiu";
import config from "../../../config/tokenomics.json";
import "@/components/tokenomics.css";

const fraunces = Fraunces({ subsets: ["latin"], weight: "600", variable: "--font-fraunces" });

/** A resposta pode trazer equipes, câmbio e fontes; sem eles, vale o config público. */
type Resposta = ContasJson & { times?: TokenomicsConfig["times"]; cambio?: Cambio; fontes?: TokenomicsConfig["fontes"]; terceira?: Terceira };
const CONFIG = config as unknown as TokenomicsConfig;

function BotaoTema() {
  const escuro = useSyncExternalStore(avisaTema, estaEscuro, () => false);
  return (
    <button
      type="button"
      onClick={() => {
        const tema: Tema = estaEscuro() ? "light" : "dark";
        document.documentElement.dataset.theme = tema;
        document.cookie = `${COOKIE_TEMA}=${tema}; path=/; max-age=31536000; samesite=lax`;
      }}
    >
      {escuro ? tk("Tema claro") : tk("Tema escuro")}
    </button>
  );
}

export default function Page() {
  useIdioma();
  const { data: dados, falhou, tentar, certo } = useBusca<Resposta>("/api/tokenomics", useBatida(10_000));
  const [escolha, setEscolha] = useState<Escolha | null>(null);
  const [texto, setTexto] = useState<string | null>(null);
  const [filtrosAbertos, setFiltros] = useState(false);
  const [indiceAberto, setIndice] = useState(false);
  const [janela, setJanela] = useState<Janela | null>(null);
  const [time, setTime] = useState<number | null>(null);
  const dlg = useRef<HTMLDialogElement>(null);
  const volta = useRef<HTMLElement | null>(null);
  const botaoIr = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (dados && !escolha) setEscolha(doEndereco(window.location.search, dados));
  }, [dados, escolha]);

  useEffect(() => {
    if (janela && !dlg.current?.open) dlg.current?.showModal();
  }, [janela]);

  const classe = `tk ${fraunces.variable}`;
  if (!dados || !escolha)
    return (
      <div className={classe}>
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
    window.history.replaceState(null, "", `${window.location.pathname}${paraEndereco(nova, dados.janela)}`);
  };
  const cfg: TokenomicsConfig = { ...CONFIG, times: dados.times ?? CONFIG.times };
  const { de, ate } = datasDe(escolha, dados.janela);
  // a tarefa escolhida pode sair da resposta com a página aberta: volta a tudo
  const escolhida = escolha.t !== null && dados.tarefas.some((x) => chaveDaTarefa(x) === escolha.t) ? escolha.t : null;
  const pessoas = [...cfg.times].sort((a, b) => a.pessoas - b.pessoas);
  const equipe = time ?? Math.max(0, pessoas.findIndex((x) => x.pessoas === 8));
  const c = calc(dados, cfg, { de, ate, f: escolha.f, t: escolhida, time: equipe });
  const fontes = fontesDaPagina(dados.fontes ?? cfg.fontes);
  const tudo = !escolha.f && escolhida === null && de === dados.janela.de && ate === dados.janela.ate;
  const factories = comDado(dados);
  const nomeF = (id: string) => dados.factories.find((f) => f.id === id)?.nome ?? id;
  const rotulos = new Map(dados.tarefas.map((x) => [`${x.titulo} · ${nomeF(x.factory)} #${x.n}`, chaveDaTarefa(x)]));
  const rotuloEscolhido = [...rotulos].find(([, k]) => k === escolhida)?.[0] ?? "";
  const quem = escolhida
    ? tk("a tarefa “{titulo}”", { titulo: c.lista[0]!.titulo })
    : escolha.f
      ? tk("{factory}, de {de} a {ate}", { factory: nomeF(escolha.f), de: diaCurto(de), ate: diaCurto(ate) })
      : tk("todas as factories, de {de} a {ate}", { de: diaCurto(de), ate: diaCurto(ate) });
  const periodos: [Periodo, string][] = [
    ["tudo", tk("Tudo ({de} a {ate})", { de: diaCurto(dados.janela.de), ate: diaCurto(dados.janela.ate) })],
    ["7", tk("Últimos 7 dias")],
    ["3", tk("Últimos 3 dias")],
    ["outro", tk("Escolher datas")],
  ];
  const mudaData = (qual: "de" | "ate", valor: string) => {
    if (!valor) return;
    const nova = { ...escolha, p: "outro" as const, de, ate, [qual]: valor };
    if (nova.de > nova.ate) nova[qual === "de" ? "ate" : "de"] = valor;
    muda(nova);
  };
  const limpa = () => muda(INICIO);
  const abre = (j: Janela) => {
    if (!janela) volta.current = document.activeElement as HTMLElement | null;
    setJanela(j);
  };
  const fecha = () => {
    setJanela(null);
    volta.current?.focus({ preventScroll: true });
  };
  const gerado = dia(dados.janela.geradoEm);

  return (
    <div
      className={classe}
      onKeyDown={(e) => {
        if (e.key !== "Escape" || !indiceAberto) return;
        setIndice(false);
        botaoIr.current?.focus();
      }}
    >
      <div className="barra">
        <div>
          <button type="button" className="abre-filtros" aria-expanded={filtrosAbertos} aria-controls="campos" onClick={() => { setFiltros(!filtrosAbertos); setIndice(false); }}>
            {tk("Filtros")}
          </button>
          <button type="button" ref={botaoIr} className="abre-indice" aria-expanded={indiceAberto} aria-controls="indice" onClick={() => setIndice(!indiceAberto)}>
            {tk("Ir para")}
          </button>
          <div id="campos" className={filtrosAbertos ? "on" : undefined}>
            <label>
              {tk("Período")}
              <select
                id="f-p"
                value={escolha.p}
                onChange={(e) => muda({ ...escolha, p: e.target.value as Periodo, de, ate })}
              >
                {periodos.map(([v, nome]) => <option key={v} value={v}>{nome}</option>)}
              </select>
            </label>
            {escolha.p === "outro" && (
              <>
                <label>
                  {tk("De")}
                  <input type="date" id="f-de" min={dados.janela.de} max={dados.janela.ate} value={de} onChange={(e) => mudaData("de", e.target.value)} />
                </label>
                <label>
                  {tk("Até")}
                  <input type="date" id="f-ate" min={dados.janela.de} max={dados.janela.ate} value={ate} onChange={(e) => mudaData("ate", e.target.value)} />
                </label>
              </>
            )}
            <label>
              {tk("Factory")}
              <select id="f-f" value={escolha.f} onChange={(e) => muda({ ...escolha, f: e.target.value, t: null })}>
                <option value="">{tk("Todas as factories")}</option>
                {factories.map((f) => <option key={f.id} value={f.id}>{f.nome}</option>)}
              </select>
            </label>
            <label>
              {tk("Tarefa")}
              <input
                id="f-t"
                list="lt"
                placeholder={tk("Buscar tarefa")}
                value={texto ?? rotuloEscolhido}
                onChange={(e) => {
                  const k = rotulos.get(e.target.value);
                  if (k) muda({ ...escolha, f: "", t: k });
                  else setTexto(e.target.value);
                }}
                onBlur={(e) => {
                  e.target.scrollLeft = 0;
                  // texto que não é tarefa nenhuma: sai, e o recorte volta a não ter tarefa
                  if (texto !== null) muda({ ...escolha, t: null });
                }}
              />
              <datalist id="lt">
                {[...rotulos.keys()].map((r) => <option key={r} value={r} />)}
              </datalist>
            </label>
            <button type="button" id="limpa" onClick={limpa}>{tk("Limpar")}</button>
          </div>
          <BotaoTema />
        </div>
      </div>
      <nav className={indiceAberto ? "indice on" : "indice"} id="indice" aria-label={tk("Blocos da página")} onClick={() => setIndice(false)}>
        <a href="#b6">{tk("N vezes")}</a>
        <a href="#b2">{tk("O dia")}</a>
        <a href="#b3">{tk("O que saiu")}</a>
        <a href="#b4">{tk("Autonomia")}</a>
        <a href="#b5">{tk("Equipe")}</a>
        <a href="#b7">{tk("Onde você entra")}</a>
        <a href="#b8">{tk("Como contamos")}</a>
      </nav>
      <main>
        <div className="vivo">
          <p className="leg" role="status">{tk("Mostrando {quem}.", { quem })}</p>
          <AoVivo dados={certo} />
        </div>
        <section id="b1" aria-labelledby="h1">
          <div className="topo">
            <h1 id="h1">{tk("Uma pessoa. Uma factory.")}</h1>
            <p>{tk("Você pede. Vários agentes fazem ao mesmo tempo. Você decide o que é arriscado.")}</p>
          </div>
          <Cena c={c} escolhida={escolhida !== null} />
        </section>
        <section id="b6">
          <Engenheiro c={c} verTudo={() => { limpa(); document.getElementById("b6")?.scrollIntoView(); }} />
        </section>
        <section id="b2">
          <Dia c={c} fotos={cfg.fotos} geradoEm={dados.janela.geradoEm} escolhida={escolhida !== null} />
        </section>
        <section id="b3">
          <Saiu c={c} factories={dados.factories} fotos={cfg.fotos} abre={abre} />
        </section>
        <section id="b4">
          <Autonomia c={c} abre={abre} />
        </section>
        <section id="b5">
          <Equipe c={c} times={pessoas} time={equipe} escolheTime={setTime} cambio={dados.cambio ?? cfg.cambio} terceira={dados.terceira} tudo={tudo} fontes={fontes} abre={abre} />
        </section>
        <section id="b7">
          <Onde c={c} dados={dados} abre={abre} />
        </section>
        <section id="b8">
          <Como c={c} dados={dados} fontes={fontes} abre={abre} />
        </section>
      </main>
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
                muda({ ...escolha, f: "", t: k });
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
  );
}
