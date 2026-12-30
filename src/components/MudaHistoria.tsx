"use client";
// Os campos Pontos e Épico da página da tarefa: a lista (`popover` nativo), a gravação na hora, o diálogo do épico novo,
// e, com o valor do dono, o tempo medido e a comparação com a faixa de cada lado. Vai dentro de `.agile`.
import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { dataCurta, duration, int } from "./format";
import { NovoEpico } from "./NovoEpico";
import { Sigla } from "./Sigla";
import { textoDosPontos } from "@/lib/conversa";
import { ESCALAS, VALORES, type Classe, type Comparacao, type Escala, type Faixas } from "@/lib/escala-pontos";
import { t, type Chave } from "@/lib/idioma";
import type { Medida } from "@/lib/medidas";
import type { Agile, Historia } from "@/server/agile/arvore";

const PRAZO_MS = 30_000;
/** Avisa a aba Agile de que pontos ou épico foram gravados, para a árvore de trás pedir de novo. */
export const MUDOU_HISTORIA = "agile:mudou-historia";
const LAPIS = "M10.8 2.7l2.5 2.5-7.8 7.8-3.2.7.7-3.2z";
const MAIS = "M8 3.5v9M3.5 8h9";
const XIS = "M4 4l8 8M12 4l-8 8";
const VISTO = "M3.5 8.5l3 3 6-7";
export const SETA = "M4 6.5l4 4 4-4";

/** O nome de cada escala, como a lista a mostra. */
export const NOME: Record<Escala, Chave> = { fib: "Fibonacci até 21 (atual)", cinco: "1 a 5", fib5: "Fibonacci até 5" };
/** O tempo esperado de cada número da escala de 1 a 5 (R-3): 1, 2, 3, 4 e 5. */
export const PRAZO: Chave[] = ["até 30 min", "até 4 h", "até 2 dias úteis", "até 1 semana", "a sprint inteira"];
const VOCE: Record<Classe, Chave> = { acima: "Você subestimou", abaixo: "Você superestimou", dentro: "Você acertou a faixa" };
const NOS: Record<Classe, Chave> = { abaixo: "Nós superestimamos", acima: "Nós subestimamos", dentro: "Nós acertamos a faixa" };

/** Ícone de traço a partir do caminho dado. */
export const Desenho = ({ d }: { d: string }) => (
  <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={d} />
  </svg>
);

/** Minutos no formato da casa: "1 h 30 min"; abaixo de um minuto, "menos de 1 min". */
export const tempoDe = (min: number): string => (min < 1 ? t("menos de 1 min") : duration(min * 60_000).replace(/ \d{2} s$/, ""));

interface Pedido<V> { valor: V; corpo: Record<string, unknown>; versao: number | null; falhou: boolean }

/** O escolhido vale na hora; só dá lugar ao do servidor quando a árvore lida já alcançou a versão gravada. Com falha, volta o de antes. */
export function useEscolha<V>(numero: number, lida: number, reler: () => void) {
  const [pedido, setPedido] = useState<Pedido<V> | null>(null);
  const vez = useRef(0);
  /** Mostra a escolha na hora e a grava; só a última vale, e falha fica marcada. */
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
      window.dispatchEvent(new Event(MUDOU_HISTORIA));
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
    /** Tenta de novo a última gravação. */
    repete: () => pedido && grava(pedido.valor, pedido.corpo),
  };
}

/** Aviso de gravação que falhou, com botão para repetir. */
export const Falha = ({ texto, repete }: { texto: string; repete: () => void }) => (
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
  /** Fecha a lista do campo e devolve o foco ao botão. */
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
  // a setinha da escala (`data-escala`) não entra nas setas: só os valores andam
  /** Setas, Home e End andam pelos valores da lista. */
  const setas = (e: KeyboardEvent<HTMLDivElement>) => {
    const botoes = [...e.currentTarget.querySelectorAll<HTMLButtonElement>("button:not(.fecha):not(:disabled):not([data-escala])")];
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
            const atual = e.currentTarget.querySelector<HTMLButtonElement>('[aria-current="true"]') ?? e.currentTarget.querySelector<HTMLButtonElement>("button:not(.fecha):not([data-escala])");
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

export interface Comum {
  numero: number;
  dados: Agile;
  item: Historia | undefined;
  reler: () => void;
}

/** Quantas prontas formam a faixa de um tamanho, com a mediana e os percentis que existirem (B-7). */
const estatisticas = (tamanho: number, m: Medida): string =>
  [
    t("{casos} prontas do tamanho {n}: mediana {mediana}", { casos: int(m.casos), n: int(tamanho), mediana: tempoDe(m.mediana) }),
    m.casos < 10 && t("maior {p}", { p: tempoDe(m.maior) }),
    m.p90 !== null && t("p90 {p}", { p: tempoDe(m.p90) }),
    m.p99 !== null && t("p99 {p}", { p: tempoDe(m.p99) }),
  ]
    .filter(Boolean)
    .join(" · ");

/** Com o valor do dono, a faixa de cada lado e onde o tempo medido caiu nelas (B-5, B-7). O tempo medido em si está no quadro Medido do painel (B-6). */
export function Medicao({ medido, comparacao, dono, nosso, faixas }: { medido: number; comparacao: Comparacao | null; dono: { valor: number; escala: Escala }; nosso: number | null; faixas: Faixas }) {
  // a faixa da escala de 1 a 5 vem da tabela; as outras, da medida das prontas do mesmo tamanho
  const medidaDoDono = dono.escala === "cinco" ? undefined : faixas[String(dono.valor)];
  const medidaDoNosso = nosso === null ? undefined : faixas[String(nosso)];
  return (
    <div className="comparacao">
      <p>{comparacao?.voce ? t(VOCE[comparacao.voce]) : t("Sem faixa sua: falta uma pronta deste tamanho")}</p>
      {comparacao?.faixaVoce && <p>{t("Sua faixa: de {de} a {ate}", { de: tempoDe(comparacao.faixaVoce.desde), ate: tempoDe(comparacao.faixaVoce.ate) })}</p>}
      {medidaDoDono && <p>{estatisticas(dono.valor, medidaDoDono)}</p>}
      <p>{comparacao?.nos ? t(NOS[comparacao.nos]) : t("Sem faixa da Factory: falta o valor dela ou uma pronta deste tamanho")}</p>
      {comparacao?.faixaNos && <p>{t("Nossa faixa: de {de} a {ate}", { de: tempoDe(comparacao.faixaNos.desde), ate: tempoDe(comparacao.faixaNos.ate) })}</p>}
      {nosso !== null && medidaDoNosso && <p>{estatisticas(nosso, medidaDoNosso)}</p>}
    </div>
  );
}

/** O que a gravação leva: o valor e a escala em que foi dado. Cancelar é os dois nulos. */
export type Dono = { valor: number | null; escala: Escala | null };

/** Campo Pontos da tarefa: escolhe o valor por escala, comparando com uma pronta; sem valor mostra traço. */
export function CampoPontos({ numero, dados, item, reler }: Comum) {
  const escolha = useEscolha<Dono>(numero, dados.ordem.versao, reler);
  // a escala que a lista mostra: a que a pessoa escolheu, ou a do valor dado, ou a atual
  const [escolhida, setEscolhida] = useState<Escala | null>(null);
  const [escalas, setEscalas] = useState(false);
  const p = item?.pontos ?? null;
  const atual = escolha.vale ? escolha.vale.valor.valor : (p?.valor ?? null);
  const daValor = escolha.vale ? escolha.vale.valor.escala : (p?.escala ?? null);
  const esc: Escala = escolhida ?? daValor ?? "fib";
  const mudado = escolha.vale ? undefined : p?.mudado;
  const porque = !escolha.vale && p ? textoDosPontos(p) : null;
  // com valor do dono, a página recebe o nosso só como `mudado.factory` (D8)
  const comDono = escolha.vale ? escolha.vale.valor.valor !== null : p?.mudado !== undefined;
  const primeiro = comDono && atual !== null && p?.primeiro && p.primeiro.valor !== atual ? p.primeiro : null;
  /** A última concluída daquele tamanho na mesma factory; sem nenhuma nela, a de qualquer outra. A página só traz o valor do dono (Open Questions 1). */
  const comparada = (valor: number) => {
    const prontas = dados.historias
      .filter((h) => h.coluna === "concluida" && h.pontos?.valor === valor && h.numero !== numero)
      .sort((a, b) => (Date.parse(b.terminadaEm ?? "") || 0) - (Date.parse(a.terminadaEm ?? "") || 0));
    return prontas.find((h) => h.factory === item?.factory) ?? prontas[0];
  };
  /** O número formatado, ou traço sem valor. */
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
            {primeiro && <span>{t("(antes {n})", { n: int(primeiro.valor) })}</span>}
          </>
        }
      >
        {(fecha) => (
          <>
            <button type="button" className="escala" data-escala aria-haspopup="true" aria-expanded={escalas} onClick={() => setEscalas(!escalas)}>
              <span>{t("Escala: {nome}", { nome: t(NOME[esc]) })}</span>
              <Desenho d={SETA} />
            </button>
            {escalas && (
              <div className="escalas" role="group" aria-label={t("Escalas de pontos")}>
                {ESCALAS.map((e) => (
                  <button key={e} type="button" data-escala aria-pressed={e === esc} onClick={() => setEscolhida(e)}>
                    {t(NOME[e])}
                  </button>
                ))}
              </div>
            )}
            {VALORES[esc].map((v) => {
              const outra = esc === "cinco" ? undefined : comparada(v);
              const marcado = esc === daValor && v === atual;
              return (
                <button
                  key={v}
                  type="button"
                  aria-current={marcado ? "true" : "false"}
                  onClick={() => {
                    fecha();
                    if (!marcado) escolha.grava({ valor: v, escala: esc }, { pontos: v, escala: esc, antes: atual, depois: v });
                  }}
                >
                  <span className="agile-pontos">{int(v)}</span>
                  {esc === "cinco" ? (
                    <span className="refere">{t(PRAZO[v - 1]!)}</span>
                  ) : (
                    <>
                      <span className="sg-nome">
                        {outra && <Sigla numero={outra.numero} chave={outra.chave} />}
                        <span className="refere">{outra ? outra.titulo : t("nenhuma pronta ainda")}</span>
                      </span>
                    </>
                  )}
                </button>
              );
            })}
            {comDono && (
              <div className="fim">
                <button
                  type="button"
                  className="acao"
                  disabled={escolha.enviando}
                  onClick={() => {
                    fecha();
                    escolha.grava({ valor: null, escala: null }, { pontos: null, escala: null, antes: atual, depois: null });
                  }}
                >
                  <span>{t("Cancelar os meus pontos")}</span>
                </button>
              </div>
            )}
          </>
        )}
      </Campo>
      {!comDono && <small>{t("Dê os seus pontos para ver os nossos")}</small>}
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

/** Campo Épico da tarefa: escolhe o épico da factory ou cria um; sem a factory, diz "Ainda sem épico". */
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
  /** Devolve o foco ao botão do campo. */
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
            <span className="sg-nome">
              <Sigla chave={epico?.chave} />
              <span>{epico ? epico.nome : t("Ainda sem épico")}</span>
            </span>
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
                  <span className="sg-nome">
                    <Sigla chave={e.chave} />
                    <span>{e.nome}</span>
                  </span>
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
              if (!novo) return;
              reler();
              window.dispatchEvent(new Event(MUDOU_HISTORIA));
            }}
          />
        </div>
      )}
    </div>
  );
}
