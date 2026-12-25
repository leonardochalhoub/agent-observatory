"use client";
// Os campos Pontos e Épico da página da tarefa: a lista (`popover` nativo), a gravação na hora e o diálogo do épico novo. Vai dentro de `.agile`.
import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { dataCurta, int } from "./format";
import { NovoEpico } from "./NovoEpico";
import { textoDosPontos } from "@/lib/conversa";
import { t } from "@/lib/idioma";
import type { Agile, Historia } from "@/server/agile/arvore";

const ESCALA = [1, 2, 3, 5, 8, 13, 21];
const PRAZO_MS = 30_000;
const LAPIS = "M10.8 2.7l2.5 2.5-7.8 7.8-3.2.7.7-3.2z";
const MAIS = "M8 3.5v9M3.5 8h9";
const XIS = "M4 4l8 8M12 4l-8 8";
const VISTO = "M3.5 8.5l3 3 6-7";

const Desenho = ({ d }: { d: string }) => (
  <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={d} />
  </svg>
);

interface Pedido<V> { valor: V; corpo: Record<string, unknown>; versao: number | null; falhou: boolean }

/** O escolhido vale na hora; só dá lugar ao do servidor quando a árvore lida já alcançou a versão gravada. Com falha, volta o de antes. */
function useEscolha<V>(numero: number, lida: number, reler: () => void) {
  const [pedido, setPedido] = useState<Pedido<V> | null>(null);
  const vez = useRef(0);
  const grava = async (valor: V, corpo: Record<string, unknown>) => {
    const minha = ++vez.current;
    setPedido({ valor, corpo, versao: null, falhou: false });
    try {
      const r = await fetch(`/api/agile/historias/${numero}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(corpo),
        signal: AbortSignal.timeout(PRAZO_MS),
      });
      if (!r.ok) throw new Error(String(r.status));
      const { versao } = (await r.json()) as { versao: number };
      // vale a última escolha
      if (minha !== vez.current) return;
      setPedido({ valor, corpo, versao, falhou: false });
      reler();
    } catch {
      if (minha === vez.current) setPedido({ valor, corpo, versao: null, falhou: true });
    }
  };
  const vale = pedido && !pedido.falhou && (pedido.versao === null || lida < pedido.versao) ? pedido : null;
  return {
    vale,
    enviando: vale !== null && vale.versao === null,
    falhou: pedido?.falhou === true,
    guardado: pedido !== null && pedido.versao !== null ? pedido : null,
    grava,
    repete: () => pedido && grava(pedido.valor, pedido.corpo),
  };
}

const Falha = ({ texto, repete }: { texto: string; repete: () => void }) => (
  <div className="campo-falha" role="alert">
    <span>{texto}</span>
    <button type="button" onClick={repete}>{t("Tentar de novo")}</button>
  </div>
);

/** O botão do campo e a lista dele. */
function Campo({ nome, cab, cor, valor, children }: { nome: string; cab: string; cor?: string; valor: ReactNode; children: (fecha: () => void) => ReactNode }) {
  const id = useId();
  const [aberta, setAberta] = useState(false);
  const botao = useRef<HTMLButtonElement>(null);
  const lista = useRef<HTMLDivElement>(null);
  const fecha = () => {
    lista.current?.hidePopover();
    botao.current?.focus();
  };
  /** A partir de 900 px, à esquerda do campo; abaixo disso, embaixo ou em cima dele, a 16 px das bordas. */
  const posiciona = () => {
    const el = lista.current!;
    const r = botao.current!.getBoundingClientRect();
    const largura = document.documentElement.clientWidth;
    const altura = window.innerHeight;
    let [esquerda, alto, pe, largo, teto] = [16, "auto", "auto", largura - 32, altura - 32];
    if (largura >= 900) {
      largo = Math.min(340, largura - 32);
      esquerda = Math.max(16, r.left - 8 - largo);
      const y = Math.max(16, Math.min(r.top, altura - 456));
      [alto, teto] = [`${y}px`, altura - y - 16];
    } else {
      const abaixo = altura - r.bottom - 24;
      const acima = r.top - 24;
      // sem lugar de um lado nem do outro, a lista toma a janela
      if (Math.max(abaixo, acima) < 200) alto = "16px";
      else if (abaixo >= acima) [alto, teto] = [`${r.bottom + 8}px`, abaixo];
      else [pe, teto] = [`${altura - r.top + 8}px`, acima];
    }
    Object.assign(el.style, { left: `${esquerda}px`, top: alto, bottom: pe, width: `${largo}px`, maxHeight: `${teto}px` });
  };
  const setas = (e: KeyboardEvent<HTMLDivElement>) => {
    const botoes = [...e.currentTarget.querySelectorAll<HTMLButtonElement>("button:not(.fecha):not(:disabled)")];
    const i = botoes.indexOf(document.activeElement as HTMLButtonElement);
    let proximo: number;
    if (e.key === "ArrowDown") proximo = Math.min(botoes.length - 1, i + 1);
    else if (e.key === "ArrowUp") proximo = Math.max(0, i - 1);
    else if (e.key === "Home") proximo = 0;
    else if (e.key === "End") proximo = botoes.length - 1;
    else return;
    e.preventDefault();
    botoes[proximo]?.focus();
  };
  return (
    <>
      <button ref={botao} type="button" className="campo" popoverTarget={id} aria-expanded={aberta} data-cor-epico={cor}>
        {valor}
        <Desenho d={LAPIS} />
        <span className="sr-only">{t("mudar")}</span>
      </button>
      <div
        ref={lista}
        id={id}
        popover="auto"
        className="agile-lista"
        role="group"
        aria-label={nome}
        onKeyDown={setas}
        onBeforeToggle={(e) => {
          if (e.newState === "open") posiciona();
        }}
        onToggle={(e) => {
          const abriu = e.newState === "open";
          setAberta(abriu);
          if (abriu) {
            const atual = e.currentTarget.querySelector<HTMLButtonElement>('[aria-current="true"]') ?? e.currentTarget.querySelector<HTMLButtonElement>("button:not(.fecha)");
            atual?.focus();
            atual?.scrollIntoView({ block: "nearest" });
            return;
          }
          const foco = document.activeElement;
          if (foco === null || foco === document.body || e.currentTarget.contains(foco)) botao.current?.focus();
        }}
      >
        <div className="cab">
          <span>{cab}</span>
          <button type="button" className="fecha" aria-label={t("Fechar")} onClick={fecha}>
            <Desenho d={XIS} />
          </button>
        </div>
        {children(fecha)}
      </div>
    </>
  );
}

interface Comum {
  numero: number;
  dados: Agile;
  item: Historia | undefined;
  reler: () => void;
}

export function CampoPontos({ numero, dados, item, reler }: Comum) {
  const escolha = useEscolha<number | null>(numero, dados.ordem.versao, reler);
  const p = item?.pontos ?? null;
  const atual = escolha.vale ? escolha.vale.valor : (p?.valor ?? null);
  const mudado = escolha.vale ? undefined : p?.mudado;
  const porque = !escolha.vale && p ? textoDosPontos(p) : null;
  const daFactory = p?.mudado ? p.mudado.factory : (p?.valor ?? null);
  const podeVoltar = p?.mudado !== undefined || (escolha.enviando && escolha.vale!.valor !== null);
  /** A última concluída daquele tamanho na mesma factory; sem nenhuma nela, a de qualquer outra. */
  const comparada = (valor: number) => {
    const prontas = dados.historias
      .filter((h) => h.coluna === "concluida" && h.pontos?.valor === valor && h.numero !== numero)
      .sort((a, b) => (Date.parse(b.terminadaEm ?? "") || 0) - (Date.parse(a.terminadaEm ?? "") || 0));
    return prontas.find((h) => h.factory === item?.factory) ?? prontas[0];
  };
  const numeroOuTraco = (v: number | null) => (v === null ? "–" : int(v));
  return (
    <>
      <Campo
        nome={t("Pontos")}
        cab={t("Compare com uma tarefa pronta")}
        valor={
          <>
            <span className="agile-pontos" data-origem={escolha.vale ? "estimado" : p?.origem}>{numeroOuTraco(atual)}</span>
            <span>{atual === null ? textoDosPontos(null) : t(atual === 1 ? "1 ponto" : "{n} pontos", { n: int(atual) }).replace(/^\S+\s/, "")}</span>
          </>
        }
      >
        {(fecha) => (
          <>
            {ESCALA.map((v) => {
              const outra = comparada(v);
              return (
                <button
                  key={v}
                  type="button"
                  aria-current={v === atual ? "true" : "false"}
                  onClick={() => {
                    fecha();
                    if (v !== atual) escolha.grava(v, { pontos: v, antes: atual, depois: v });
                  }}
                >
                  <span className="agile-pontos">{int(v)}</span>
                  <span className="refere">{outra ? outra.titulo : t("nenhuma pronta ainda")}</span>
                  {outra && <span className="agile-chave">{outra.chave}</span>}
                </button>
              );
            })}
            {podeVoltar && (
              <div className="fim">
                <button
                  type="button"
                  className="acao"
                  disabled={escolha.enviando}
                  onClick={() => {
                    fecha();
                    escolha.grava(daFactory, { pontos: null, antes: atual, depois: daFactory });
                  }}
                >
                  <span>{t("Voltar ao da Factory: {n}", { n: numeroOuTraco(daFactory) })}</span>
                </button>
              </div>
            )}
          </>
        )}
      </Campo>
      {porque && !mudado && <small>{porque}</small>}
      {mudado && <small>{t("mudado por você, {quando}", { quando: dataCurta(mudado.em) })}</small>}
      {escolha.falhou && <Falha texto={t("Não consegui guardar os pontos.")} repete={escolha.repete} />}
      <span className="sr-only" role="status">{escolha.guardado && t("Pontos guardados: {n}", { n: numeroOuTraco(atual) })}</span>
    </>
  );
}

/** O Tab não sai do diálogo: do último volta ao primeiro, e ao contrário. */
function prende(e: KeyboardEvent<HTMLDivElement>) {
  if (e.key !== "Tab") return;
  const alvo = e.target as HTMLElement;
  const campos = [...(alvo.closest("dialog")?.querySelectorAll<HTMLElement>('input:not([type="radio"]), input:checked, textarea, button:not(:disabled)') ?? [])];
  const [de, para] = e.shiftKey ? [campos[0], campos.at(-1)] : [campos.at(-1), campos[0]];
  if (alvo !== de) return;
  e.preventDefault();
  para?.focus();
}

export function CampoEpico({ numero, dados, item, reler }: Comum) {
  const escolha = useEscolha<string | null>(numero, dados.ordem.versao, reler);
  const [criando, setCriando] = useState(false);
  const caixa = useRef<HTMLDivElement>(null);
  const atual = escolha.vale ? escolha.vale.valor : (item?.epico ?? null);
  const epico = dados.epicos.find((e) => e.chave === atual);
  const factory = dados.factories.find((f) => f.id === item?.factory);
  // sem a factory não há lista de onde escolher
  if (!factory) return <>{t("Ainda sem épico")}</>;
  const nomeDaFactory = factory.id === "sem-factory" ? t("Sem factory") : factory.nome;
  const titulo = t("Épicos de {factory}", { factory: nomeDaFactory.replace(/^Factory /, "") });
  const mudado = escolha.vale ? undefined : item?.epicoMudado;
  const voltaAoCampo = () => caixa.current?.querySelector<HTMLButtonElement>("button.campo")?.focus();
  return (
    <div ref={caixa}>
      <Campo
        nome={titulo}
        cab={titulo}
        cor={epico?.cor ?? ""}
        valor={
          <>
            {epico && <span className="agile-marca" aria-hidden="true" />}
            <span>{epico ? epico.nome : t("Ainda sem épico")}</span>
          </>
        }
      >
        {(fecha) => (
          <>
            {dados.epicos
              .filter((e) => e.factory === factory.id)
              .map((e) => (
                <button
                  key={e.chave}
                  type="button"
                  data-cor-epico={e.cor}
                  aria-current={e.chave === atual ? "true" : "false"}
                  onClick={() => {
                    fecha();
                    if (e.chave !== atual) escolha.grava(e.chave, { epico: e.chave, antes: atual, depois: e.chave });
                  }}
                >
                  <span className="agile-marca" aria-hidden="true" />
                  <span>{e.nome}</span>
                  {e.chave === atual && <Desenho d={VISTO} />}
                </button>
              ))}
            <div className="fim">
              <button
                type="button"
                className="acao"
                onClick={() => {
                  fecha();
                  setCriando(true);
                }}
              >
                <Desenho d={MAIS} />
                <span>{t("Novo épico")}</span>
              </button>
            </div>
          </>
        )}
      </Campo>
      {mudado && <small>{t("mudado por você, {quando}", { quando: dataCurta(mudado.em) })}</small>}
      {escolha.falhou && <Falha texto={t("Não consegui guardar o épico.")} repete={escolha.repete} />}
      <span className="sr-only" role="status">{escolha.guardado && epico && t("Épico guardado: {nome}", { nome: epico.nome })}</span>
      {criando && (
        <div onKeyDown={prende}>
          <NovoEpico
            aberto
            factory={{ id: factory.id, nome: nomeDaFactory }}
            tarefa={{ numero, antes: atual }}
            aoFechar={(novo) => {
              setCriando(false);
              voltaAoCampo();
              if (novo) reler();
            }}
          />
        </div>
      )}
    </div>
  );
}
