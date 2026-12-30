"use client";
// F13a quadro-tela: o quadro ao vivo das tarefas, na página principal. Cinco colunas; o que muda de coluna desliza e ganha contorno.
import { Fragment, useCallback, useEffect, useId, useLayoutEffect, useReducer, useRef, useState } from "react";
import { trechoDoArraste, trechoDoBotao, type Acao } from "./arrasto";
import { PassoIcone } from "./Agora";
import { useSearchParams } from "next/navigation";
import { comFactory, qsDoPeriodo, usePeriodo } from "./FactoryNoTopo";
import { BotaoPosicao, FaixaFalha, SeloOrdem, useArrasto, Vao, type NaMao } from "./MoverCartao";
import type { quadro } from "@/server/quadro";
import type { UsoMaquina } from "@/server/uso-maquina";
import { cartaoDoPasso } from "@/lib/agora-texto";
import { ICONE_ESTADO } from "@/lib/estado";
import { chaveDoFiltro, guardaTexto, leTexto, procura, type Achado, type Campo, type CampoId, type Faixa } from "@/lib/filtro-quadro";
import { curto, ha } from "@/lib/indicadores";
import { aplicaOrdem } from "@/lib/ordem";
import { formatDateTime } from "@/lib/period";
import { t, traduz, type Chave, type Idioma } from "@/lib/idioma";
import { livreDaColuna, quantosCabem } from "@/lib/quadro-cabe";
import { AoVivo } from "./AoVivo";
import { FiltroColuna } from "./FiltroColuna";
import { contagem, dataCurta, diaDoMarco, dicaDoMarco, int, ROTULO_DO_MARCO, usd } from "./format";
import { useIdioma } from "./Idioma";
import { usePausa } from "./giro";
import { gravaNoQuadro, mostraVazia, TAG, textoDoPe } from "./revisao";
import { Sigla, useSiglas, type Chaves } from "./Sigla";
import { BotaoTirar, ConfirmaTirar, FalhaTirar } from "./TirarCartao";
import { Vigia } from "./Vigia";
import "./quadro.css";

type Dados = ReturnType<typeof quadro> & { maquina?: UsoMaquina };
type Periodo = Dados["periodo"]["chave"];
type Coluna = Dados["colunas"][number];
type Item = Coluna["cartoes"][number];
type IdColuna = Coluna["id"];
type Passo = NonNullable<Item["agora"]>[number];

/** Até 900 px, os cartões que cada coluna fechada mostra; acima disso, quantos couberem na janela. */
const LIMITE: Record<IdColuna, number> = { planejada: 3, andamento: 3, esperando: 2, erro: 3, concluida: 3 };
const VAZIA: Record<IdColuna, Chave> = {
  planejada: "Nada na fila.",
  andamento: "Ninguém trabalhando agora.",
  esperando: "Nada esperando.",
  erro: "Nenhum erro agora.",
  concluida: "Nenhuma tarefa concluída no período.",
};
const CONCLUIDAS_NO_PERIODO: Record<Periodo | "intervalo", Chave> = { "24h": "nas últimas 24 horas", dia: "hoje", ontem: "ontem", semana: "nesta semana", mes: "neste mês", "6meses": "em 6 meses", "12meses": "em 12 meses", geral: "desde o começo", intervalo: "no período" };
/** Os motivos que escreve o próprio painel: só estes são traduzidos. Qualquer outro foi escrito por alguém e segue como veio. */
const MOTIVOS_DO_PAINEL = [
  "O Orca não informou a situação",
  "A última tentativa falhou",
  "A última tentativa foi parada antes de terminar",
  "Uma etapa terminou. A próxima está na fila.",
  "O agente parou sem avisar.",
] satisfies Chave[];
const motivoDoPainel = (motivo: string): string => {
  const achado = MOTIVOS_DO_PAINEL.find((k) => k === motivo);
  return achado === undefined ? motivo : t(achado);
};
/** Entre duas frases de movimento, cinco segundos; a de erro não espera. */
const INTERVALO_FALA = 5_000;
/** No máximo três cartões deslizam ao mesmo tempo; os outros que mudaram só ganham o contorno. */
const DESLIZAM = 3;

interface Lugar {
  x: number;
  y: number;
  largura: number;
}

/** Em andamento e Com erro têm o anel que gira (ou fica parado, sem nada dentro). As outras colunas não têm anel. */
const temAnel = (c: Coluna): boolean => c.id === "andamento" || c.id === "erro";
/** O anel gira só com algo dentro: alguém trabalhando (em andamento) ou algum erro (com erro). */
const gira = (c: Coluna): boolean => (c.id === "andamento" ? c.cartoes.some((i) => i.estado.codigo === "andamento") : c.id === "erro" && c.cartoes.length > 0);

/** Texto do resumo: só as partes que existem; zero não se escreve. */
export function resumo(c: Coluna, periodo: Periodo): string {
  const cs = c.cartoes;
  switch (c.id) {
    case "planejada":
      return t("na fila");
    case "andamento": {
      // só as partes que existem: zero não se escreve
      const comAlguem = cs.filter((i) => i.estado.codigo === "andamento").length;
      const entre = cs.filter((i) => i.estado.codigo === "ocioso").length;
      const semNinguem = cs.filter((i) => i.estado.codigo === "sem-sinal").length;
      return [
        comAlguem > 0 && t("{n} com alguém", { n: int(comAlguem) }),
        entre > 0 && t("{n} entre etapas", { n: int(entre) }),
        semNinguem > 0 && t("{n} sem ninguém", { n: int(semNinguem) }),
      ]
        .filter(Boolean)
        .join(" · ");
    }
    case "esperando": {
      // só as partes que existem: zero não se escreve
      const voce = cs.filter((i) => i.esperaVoce).length;
      const outra = cs.length - voce;
      // ninguém espera o dono: o número já está em cima, então a linha só diz o que espera
      if (voce === 0 && outra > 0) return outra === 1 ? t("espera outra coisa") : t("esperam outra coisa");
      return [voce === 1 && t("1 espera você"), voce > 1 && t("{n} esperam você", { n: int(voce) }), outra > 0 && t("{n} outra coisa", { n: int(outra) })]
        .filter(Boolean)
        .join(" · ");
    }
    case "erro":
      return t("parou com falha, ninguém refaz");
    case "concluida":
      return t(CONCLUIDAS_NO_PERIODO[periodo]);
  }
}

/** Aba inicial: quem espera o dono; senão, erro com ninguém em andamento; senão, em andamento. Só vale na primeira vez. */
export function padrao(d: Dados): IdColuna {
  const coluna = (id: IdColuna) => d.colunas.find((c) => c.id === id);
  if (coluna("esperando")?.cartoes.some((i) => i.esperaVoce)) return "esperando";
  if ((coluna("erro")?.total ?? 0) > 0 && !coluna("andamento")?.cartoes.some((i) => i.estado.codigo === "andamento")) return "erro";
  return "andamento";
}

/** A situação só é escrita no cartão quando o desenho dele não a diz sozinho. */
const escreveSituacao = (c: Item): boolean => c.estado.codigo === "ocioso" || c.estado.codigo === "sem-sinal" || c.estado.texto === "Esperando o teste do GitHub";
// motivo e relato juntos, com o texto inteiro no title; o CSS corta em três linhas
const textoDoMotivo = (c: Item): string | null => [c.motivo && motivoDoPainel(c.motivo), c.relato].filter(Boolean).join(": ") || null;
// em pedaços: sem marca, "parcial" fica num texto só dele, que o teste de idioma reconhece na tabela
const partesDoCusto = ({ total }: Item): string[] => (total.nanoUsd === null ? [] : [usd(total.nanoUsd), total.missing > 0 ? ` ${t("parcial")}` : ""]);
const textoDoCusto = (c: Item): string | null => partesDoCusto(c).join("") || null;
const textoDoTempo = ({ total }: Item): string | null => (total.durationMs === null ? null : curto(total.durationMs));
const textoDosWorkers = (c: Item): string | null => (c.workers > 0 ? contagem(c.workers, "1 WORKER", "{n} WORKERS") : null);

/** Os dados em que o filtro procura, escritos como o cartão os escreve; o que falta não entra. */
function camposDe(c: Item): Campo[] {
  const campo = (id: CampoId, texto: string | null, visivel: boolean): Campo[] => (texto ? [{ id, texto, visivel }] : []);
  return [
    ...campo("numero", t("tarefa {n}", { n: c.numero }), false),
    ...campo("titulo", c.titulo, true),
    ...campo("bot", c.bot, true),
    ...campo("situacao", traduz(c.estado.texto), escreveSituacao(c)),
    ...campo("motivo", textoDoMotivo(c), true),
    ...campo("factory", c.factory ? t("factory {nome}", { nome: c.factory }) : null, false),
    ...campo("pontos", typeof c.pontos === "number" ? t(c.pontos === 1 ? "{n} ponto" : "{n} pontos", { n: int(c.pontos) }) : null, false),
    ...campo("custo", textoDoCusto(c), true),
    ...campo("tempo", textoDoTempo(c), true),
    ...campo("workers", textoDosWorkers(c), true),
  ];
}

/** O texto com os trechos achados em <mark>. */
export function Marcado({ texto, faixas }: { texto: string; faixas?: Faixa[] }) {
  if (!faixas) return texto;
  return (
    <>
      {faixas.map(([ini, fim], i) => (
        <span key={ini}>
          {texto.slice(faixas[i - 1]?.[1] ?? 0, ini)}
          <mark>{texto.slice(ini, fim)}</mark>
        </span>
      ))}
      {texto.slice(faixas.at(-1)![1])}
    </>
  );
}

/** A hora de um instante em Brasília, no formato do idioma: "13h14" (pt), "13:14" (es), "1:14 PM" (en). Com `comSegundos`, entram os segundos. */
export function horaDaConclusao(iso: string, comSegundos: boolean, idioma: Idioma): string {
  const completa = formatDateTime(new Date(iso)); // "dd/mm/aaaa hh:mm:ss", no relógio de São Paulo
  const hora = completa.slice(11, 13);
  const minuto = completa.slice(14, 16);
  const segundos = comSegundos ? `:${completa.slice(17, 19)}` : "";
  if (idioma === "pt") return `${hora}h${minuto}${segundos}`;
  if (idioma === "es") return `${hora}:${minuto}${segundos}`;
  // inglês: o próprio Intl escreve o relógio de 12 horas e o AM/PM, no fuso de São Paulo
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Sao_Paulo",
    hour: "numeric",
    minute: "2-digit",
    ...(comSegundos && { second: "2-digit" }),
    hour12: true,
  }).format(new Date(iso));
}

/** Quem da coluna cai no mesmo minuto de Brasília que outro dela: só esses mostram os segundos (B-3). Sem data, fica de fora. */
export function comSegundosNaColuna(itens: { numero: number; em: string | null }[]): Set<number> {
  const minuto = (em: string): string => formatDateTime(new Date(em)).slice(0, 16);
  const quantos = new Map<string, number>();
  for (const { em } of itens) if (em) quantos.set(minuto(em), (quantos.get(minuto(em)) ?? 0) + 1);
  return new Set(itens.filter(({ em }) => em && (quantos.get(minuto(em)) ?? 0) > 1).map(({ numero }) => numero));
}

/** A linha da Concluída: a data e a hora do fechamento (`marco`, de `closedAt`). Sem ela, o aviso; nunca a data de `desde`. */
function marcoDaConclusao(marco: Item["marco"], agora: number, comSegundos: boolean, idioma: Idioma): { texto: string; dica: string } {
  if (marco === null) return { texto: t("sem data de conclusão"), dica: t("sem data de conclusão") };
  return { texto: `${diaDoMarco(marco.em, agora)} ${horaDaConclusao(marco.em, comSegundos, idioma)}`, dica: dicaDoMarco("concluida", marco.em) };
}

function Meta({ c, agora, marcas, passo, comSegundos }: { c: Item; agora: number; marcas: Achado["marcas"]; passo: Passo | undefined; comSegundos: boolean }) {
  // cada frase inteira na tabela: "Começou em {quando}" não é montada com pedaços
  const quando: Chave = c.estado.codigo === "andamento" ? "Começou em {quando}" : c.estado.codigo === "concluido" ? "Terminou em {quando}" : c.estado.codigo === "falhou" ? "Parou em {quando}" : "Última mudança em {quando}";
  const partes = [
    ["bot", c.bot],
    ["custo", textoDoCusto(c)],
    ["tempo", textoDoTempo(c)],
    ["workers", textoDosWorkers(c)],
  ] as const;
  const linha = useRef<HTMLSpanElement>(null);
  const { idioma } = useIdioma();
  const concluida = c.estado.codigo === "concluido";
  // na Concluída, o "há" vem da hora do fechamento (`marco`); sem ela, nada: `desde` é a última mudança, não a conclusão
  const semPasso = concluida ? (c.marco === null ? null : ha(c.marco.em, agora)) : c.desde === null ? null : ha(c.desde, agora);
  // o passo com o dia de Brasília ("Começou 22/12"); a hora e o fuso ficam na dica (folha datas-dos-passos, B-9). A Concluída põe a hora na linha (B-2)
  const marco = concluida ? marcoDaConclusao(c.marco, agora, comSegundos, idioma) : c.marco === null ? null : { texto: `${t(ROTULO_DO_MARCO[c.marco.passo])} ${diaDoMarco(c.marco.em, agora)}`, dica: dicaDoMarco(c.marco.passo, c.marco.em) };
  const depois = passo ? cartaoDoPasso(passo, agora, t) : semPasso;
  // com o passo, a linha não passa da altura que teria sem ele: saem workers, duração e custo, nesta ordem, e por último a data (B-9), para a dica do cartão.
  // Sem lista de dependências: o texto muda com o dado e com o minuto.
  useLayoutEffect(() => {
    const meta = linha.current;
    const cartao = meta?.closest<HTMLElement>(".quadro-cartao");
    if (!meta || !cartao) return;
    const parte = (id: string) => meta.querySelector<HTMLElement>(`[data-parte="${id}"]`);
    const ajusta = () => {
      // a reserva de altura (abaixo) sai antes de medir: a linha é medida só com o que tem; o piso é o do CSS (42 px no celular)
      meta.style.minHeight = "";
      const piso = parseFloat(getComputedStyle(meta).minHeight) || 0;
      const todas = [...meta.querySelectorAll<HTMLElement>("[data-parte]")];
      for (const el of todas) el.hidden = false;
      const separador = meta.querySelector<HTMLElement>("[data-sep]");
      if (separador) separador.hidden = false;
      const desde = meta.querySelector<HTMLElement>(".quadro-desde")!;
      const icone = desde.querySelector<SVGElement>(".passo-icone");
      const marcoEl = parte("marco");
      // o molde: a própria linha escrita como sem o passo e sem a data, medida e desfeita antes de pintar
      const textoDoRelativo = parte("relativo")?.firstChild ?? null;
      const texto = textoDoRelativo instanceof Text ? textoDoRelativo : null;
      const comPasso = texto?.data ?? "";
      if (marcoEl) marcoEl.hidden = true;
      if (texto) texto.data = semPasso ?? "";
      if (icone) icone.style.display = "none";
      desde.hidden = semPasso === null;
      const teto = meta.offsetHeight;
      if (texto) texto.data = comPasso;
      if (icone) icone.style.display = "";
      desde.hidden = false;
      if (marcoEl) marcoEl.hidden = false;
      // na Concluída sai primeiro o tempo relativo, com o seu separador (B-5); depois, workers, duração e custo, e por último a data
      const ordem = concluida ? ["relativo", "workers", "tempo", "custo", "marco"] : ["workers", "tempo", "custo", "marco"];
      for (const id of ordem) {
        if (meta.offsetHeight <= teto) break;
        const el = parte(id);
        if (el) el.hidden = true;
        if (id === "relativo" && separador) separador.hidden = true;
      }
      // a linha nunca fica mais baixa que o molde: com ou sem passo, o cartão tem a mesma altura (B-1; a 984 px, a sem passo ficava 2 px abaixo)
      meta.style.minHeight = `${Math.max(teto, piso)}px`;
      // o que sai da linha vai para a dica do cartão; a da data é a dica do próprio marco
      const fora = todas.filter((el) => el.hidden).map((el) => (el.dataset.parte === "marco" ? (el.querySelector<HTMLElement>('[data-testid="quadro-marco"]')?.title ?? "") : el.textContent));
      if (fora.length > 0) cartao.title = fora.join(" · ");
      else cartao.removeAttribute("title");
    };
    if (!passo && !marco) return;
    ajusta();
    // a largura do cartão muda com a janela, e a linha escondida (outra aba, até 900 px) só mede quando aparece
    const observa = new ResizeObserver(ajusta);
    observa.observe(meta);
    return () => {
      observa.disconnect();
      for (const el of meta.querySelectorAll<HTMLElement>("[data-parte], [data-sep]")) el.hidden = false;
      meta.style.minHeight = "";
      cartao.removeAttribute("title");
    };
  });
  return (
    <span ref={linha} className="quadro-meta" data-testid="quadro-meta" data-passo={passo ? "" : undefined}>
      {partes.map(
        ([id, texto]) =>
          texto !== null && (
            <span key={id} data-parte={id} data-testid={id === "bot" ? "quadro-bot" : undefined}>
              {id === "custo" && !marcas.custo ? partesDoCusto(c) : <Marcado texto={texto} faixas={marcas[id]} />}
            </span>
          ),
      )}
      {(passo || semPasso !== null || marco !== null) && (
        <span className="quadro-desde" title={marco === null && c.desde !== null ? t(quando, { quando: dataCurta(c.desde) }) : undefined}>
          {passo && <PassoIcone etapa={passo.etapa} tamanho={12} />}
          {marco && (
            <span data-parte="marco">
              <span data-testid="quadro-marco" title={marco.dica}>
                {marco.texto}
              </span>
              {depois && <span data-sep="">{" · "}</span>}
            </span>
          )}
          {depois && <span data-parte="relativo">{depois}</span>}
        </span>
      )}
    </span>
  );
}

function CartaoQuadro({ c, agora, achado, confirmando, emAndamento, factory, chave, comSegundos }: { chave: string | undefined; c: Item; agora: number; achado?: Achado; confirmando: boolean; emAndamento: boolean; factory: string | null; comSegundos: boolean }) {
  // o passo vivo mais antigo, só em Em andamento; a dica do cartão é escrita pela Meta (sem `title` aqui)
  const passo = emAndamento ? c.agora?.[0] : undefined;
  const motivo = textoDoMotivo(c);
  const marcas = achado?.marcas ?? {};
  const porque = achado?.linha.length ? camposDe(c).filter((campo) => achado.linha.includes(campo.id)) : [];
  // enquanto confirma, o cartão não é link e a faixa ocupa o lugar da linha de baixo
  const Caixa = confirmando ? "div" : "a";
  const link = confirmando ? {} : { href: comFactory(`/tarefas/${c.numero}`, factory), draggable: false, onDragStart: (e: React.DragEvent) => e.preventDefault() };
  return (
    <Caixa {...link} className="quadro-cartao" data-testid="quadro-cartao" data-numero={c.numero} data-estado={c.estado.codigo} data-espera={c.esperaVoce ? "" : undefined}>
      {porque.length > 0 && (
        <span className="quadro-filtro-linha" data-testid="cartao-filtro-linha">
          {porque.map((campo, i) => (
            <span key={campo.id}>
              {i > 0 && " · "}
              <Marcado texto={campo.texto} faixas={marcas[campo.id]} />
            </span>
          ))}
        </span>
      )}
      <Sigla numero={c.numero} chave={chave} />
      <span className="quadro-cabeca">
        <span aria-hidden="true" className="quadro-icone">
          {ICONE_ESTADO[c.estado.codigo]}
        </span>
        <span className="quadro-titulo" data-testid="quadro-titulo">
          {/* o lugar do botão de tirar: um float, só na primeira linha */}
          <span className="quadro-tirar-vao" data-testid="cartao-controle" aria-hidden="true" />
          <Marcado texto={c.titulo} faixas={marcas.titulo} />
        </span>
      </span>
      <span className="sr-only">. {traduz(c.estado.texto)}. </span>
      {escreveSituacao(c) && (
        <span className="quadro-agora" aria-hidden="true">
          <Marcado texto={traduz(c.estado.texto)} faixas={marcas.situacao} />
        </span>
      )}
      {motivo && (
        <span className="quadro-motivo" data-testid="quadro-motivo" title={motivo}>
          <Marcado texto={motivo} faixas={marcas.motivo} />
        </span>
      )}
      {!confirmando && <Meta c={c} agora={agora} marcas={marcas} passo={passo} comSegundos={comSegundos} />}
    </Caixa>
  );
}

/** O que a lista precisa para o cartão ser movido. `avista` são os cartões do grupo que o filtro deixa. */
interface Mover<I> {
  mao: NaMao | null;
  aperta: (e: React.PointerEvent<HTMLElement>, numero: number) => void;
  arrastado: { current: boolean };
  grupoDe: (c: I) => string | undefined;
  /** já é o primeiro do grupo, contando os que o filtro esconde */
  noTopo: (c: I) => boolean;
  avista: (c: I) => number[];
  pelaPosicao: (numero: number, acao: Acao) => void;
  /** onde o vão cai, contando a coluna inteira */
  posicaoDoVao: number;
  total: number;
}

/** O que a lista precisa para o cartão ser tirado do quadro. */
interface Tirar {
  confirma: number | null;
  gravando: boolean;
  pede: (numero: number) => void;
  cancela: () => void;
  tira: (numero: number) => void;
}

export function Lista<I extends { numero: number; titulo: string; esperaVoce: boolean }>({ itens, achados, mover, tirar, face, cortar }: { itens: I[]; achados: Map<number, Achado>; mover: Mover<I>; tirar?: Tirar; face: (item: I, achado: Achado | undefined, confirmando: boolean) => React.ReactNode; cortar?: number | null }) {
  const { mao } = mover;
  const vao = mao && <Vao key="vao" altura={mao.altura} n={mover.posicaoDoVao} total={mover.total} />;
  const pego = itens.find((i) => i.numero === mao?.numero);
  // o vão vai diante de `abaixoDe`; sem ele na lista, depois do último cartão do grupo
  let antes = -1;
  if (mao && pego) {
    antes = itens.findIndex((i) => i.numero === mao.abaixoDe);
    if (antes < 0) antes = itens.reduce((fim, i, k) => (mover.grupoDe(i) === mover.grupoDe(pego) ? k + 1 : fim), 0);
  }
  return (
    <ul className="quadro-lista" style={cortar ? { maxHeight: cortar, overflowY: "auto" } : undefined}>
      {itens.map((i, k) => {
        const naMao = mao?.numero === i.numero ? mao : null;
        const avista = mover.avista(i);
        const confirmando = tirar?.confirma === i.numero;
        return (
          <Fragment key={i.numero}>
            {k === antes && vao}
            <li
              className="quadro-item"
              data-testid="quadro-item"
              data-item={i.numero}
              data-grupo={mover.grupoDe(i)}
              data-arrastando={naMao ? "" : undefined}
              style={naMao ? { position: "fixed", left: naMao.left, top: naMao.top, width: naMao.largura, transform: `translate3d(0, ${naMao.dy}px, 0)` } : undefined}
              data-confirma={confirmando ? "" : undefined}
              onPointerDown={confirmando ? undefined : (e) => mover.aperta(e, i.numero)}
              onKeyDown={(e) => {
                if (e.key !== "Escape" || !confirmando) return;
                e.stopPropagation();
                tirar?.cancela();
              }}
              onClickCapture={(e) => {
                // detail 0 é o Enter do teclado, que continua abrindo
                if (mover.arrastado.current && e.detail > 0) e.preventDefault();
              }}
            >
              {face(i, achados.get(i.numero), confirmando)}
              {tirar && confirmando ? (
                <ConfirmaTirar gravando={tirar.gravando} tira={() => tirar.tira(i.numero)} cancela={tirar.cancela} />
              ) : (
                <>
                  {tirar && <BotaoTirar titulo={i.titulo} onClick={() => tirar.pede(i.numero)} />}
                  <BotaoPosicao titulo={i.titulo} noTopo={mover.noTopo(i)} primeiro={avista[0] === i.numero} ultimo={avista.at(-1) === i.numero} move={(acao) => mover.pelaPosicao(i.numero, acao)} />
                </>
              )}
            </li>
          </Fragment>
        );
      })}
      {antes === itens.length && vao}
    </ul>
  );
}

/**
 * Quantos cartões a coluna fechada mostra. Mede os que estão na tela e, se todos couberem, desenha mais um para medir;
 * tudo antes de pintar. A altura guardada vale para o mesmo dado e a mesma largura.
 */
function useCabem<I extends object>(secao: { current: HTMLElement | null }, cs: I[], limite: number, parado: boolean, texto: string, pe: boolean, altura?: number): { quantos: number; cortar: number | null } {
  const [quantos, setQuantos] = useState(limite);
  // o primeiro cartão pode ser mais alto que a janela: aí a lista fechada rola por dentro, com a altura que sobra (B-2)
  const [cortar, setCortar] = useState<number | null>(null);
  const [, refaz] = useReducer((n: number) => n + 1, 0);
  // só o observador, a janela e o filtro esvaziam: conferir a largura na conta entraria em laço quando o cartão a mais traz a barra de rolagem
  const guardadas = useRef(new WeakMap<I, number>());
  const medido = useRef(texto);

  useEffect(() => {
    const denovo = () => {
      guardadas.current = new WeakMap();
      refaz();
    };
    // a coluna muda de tamanho quando a fonte chega ou a largura muda; a janela, quando a pessoa a redimensiona
    const observa = new ResizeObserver(denovo);
    if (secao.current) observa.observe(secao.current);
    window.addEventListener("resize", denovo);
    return () => {
      observa.disconnect();
      window.removeEventListener("resize", denovo);
    };
  }, [secao]);

  // sem lista de dependências: o que está acima (avisos, indicadores) também muda onde a lista começa
  useLayoutEffect(() => {
    // o texto mudou: o cartão pode ter ganhado ou perdido a linha do porquê
    if (medido.current !== texto) {
      medido.current = texto;
      guardadas.current = new WeakMap();
    }
    // coluna aberta, ou um cartão confirmando: a faixa que cresce não pode tirar cartão da lista
    if (parado) return;
    if (window.matchMedia("(max-width: 900px)").matches) {
      setQuantos(limite);
      setCortar(null);
      return;
    }
    const lista = secao.current?.querySelector(".quadro-lista");
    if (!lista || lista.clientWidth === 0) return;
    const alturas = guardadas.current;
    lista.querySelectorAll('[data-testid="quadro-cartao"]').forEach((el, i) => alturas.set(cs[i]!, (el.closest("li") ?? el).getBoundingClientRect().height));
    const conhecidas: number[] = [];
    for (const c of cs) {
      const altura = alturas.get(c);
      if (altura === undefined) break;
      conhecidas.push(altura);
    }
    // com `altura` (a página que põe o quadro num cartão), a conta usa essa altura e mede o topo a partir do quadro
    const livre = livreDaColuna(
      altura === undefined
        ? {
            janela: window.innerHeight,
            rodape: document.querySelector('[data-testid="rodape"]')?.getBoundingClientRect().height ?? 0,
            topo: lista.getBoundingClientRect().top + window.scrollY,
            pe,
          }
        : {
            janela: altura,
            rodape: 0,
            topo: lista.getBoundingClientRect().top - (lista.closest<HTMLElement>('[data-testid="quadro"]')?.getBoundingClientRect().top ?? 0),
            pe,
          },
    );
    const k = quantosCabem(livre, conhecidas);
    setQuantos(k === conhecidas.length && k < cs.length ? k + 1 : Math.max(k, 1));
    // a conta acima mostra um cartão mesmo que ele não caiba: se ele passa da janela, a lista rola (nunca menos de 120 px)
    setCortar(altura === undefined && conhecidas.length > 0 && conhecidas[0]! > livre ? Math.max(livre, 120) : null);
  });

  return { quantos, cortar };
}

type Passa = (item: Item) => boolean;

/** Quem os filtros da página deixam à vista: a factory escolhida e o `passa`; sem nenhum, todos. */
const visivel = (factory: string | null, passa?: Passa): Passa => (i) => (factory === null || i.factoryId === factory) && (passa?.(i) ?? true);
/** A coluna como a tela a mostra e conta. A ordem e o movimento continuam sendo os da coluna inteira. */
function vistaDe(c: Coluna, factory: string | null, passa?: Passa): Coluna {
  if (factory === null && !passa) return c;
  const cartoes = c.cartoes.filter(visivel(factory, passa));
  return { ...c, cartoes, total: cartoes.length, revisao: factory === null ? c.revisao : (c.revisaoDe?.[factory] ?? 0) };
}

/** O que a tela usa da autoria: a última ação com coluna de cada coluna, e os IDs que vêm de linha antiga sem ação com coluna. */
export interface AutoriaDaTela {
  acoes: Partial<Record<string, "topo" | "automatica">>;
  antigos: number[];
}
/** A ordem que a tela recebe: a versão, a lista e, quando o servidor manda, a autoria. Resposta antiga, sem `autoria`, vale a presença na lista. */
export interface OrdemDaTela {
  versao: number;
  lista: number[];
  autoria?: AutoriaDaTela;
}
/** O selo de uma coluna: os bots (`automatica`) ou a pessoa; `retorno` é o cartão de Desfazer depois de a pessoa voltar aos bots. */
export interface Selo {
  automatica: boolean;
  retorno: boolean;
}

/** Os cartões na ordem da lista guardada: os que ela nomeia vêm primeiro, na ordem dela; o resto segue como estava. */
function porLista<T extends { numero: number }>(cartoes: T[], lista: number[]): T[] {
  const posicao = new Map(aplicaOrdem(cartoes.map((c) => c.numero), lista).map((n, i): [number, number] => [n, i]));
  return [...cartoes].sort((a, b) => posicao.get(a.numero)! - posicao.get(b.numero)!);
}

/** A ordem da coluna: a que a pessoa pediu, a gravação, o "Desfazer" e a falha. */
export function useOrdem({ colunas, ordem, tentar, anuncia }: { colunas: Coluna[]; ordem: OrdemDaTela | undefined; tentar: () => void; anuncia: (texto: string, urgente: boolean) => void }) {
  // F61: a ordem que a tela mostra enquanto o servidor não a devolve. `versao` null = ainda sem resposta.
  const [ordens, setOrdens] = useState<Partial<Record<IdColuna, { numeros: number[]; versao: number | null }>>>({});
  const [confirmada, setConfirmada] = useState<{ lista: number[]; versao: number } | null>(null);
  // a autoria que a pessoa acabou de dar a cada coluna: vale até o servidor devolver uma versão que já a traga
  const [autoria, setAutoria] = useState<Partial<Record<IdColuna, { pessoa: boolean; versao: number }>>>({});
  const [desfazer, setDesfazer] = useState<Partial<Record<IdColuna, number[]>>>({});
  const [falha, setFalha] = useState<Falha | null>(null);
  const versaoLida = ordem?.versao ?? -1;
  const lista = confirmada && versaoLida < confirmada.versao ? confirmada.lista : (ordem?.lista ?? []);

  /** Manda o pedido da coluna; `muda` diz como a lista guardada fica quando o servidor aceita. */
  const guarda = async (coluna: IdColuna, corpo: { topo: number[] } | { automatica: number[] }, muda: (l: number[]) => number[]): Promise<number | null> => {
    try {
      const r = await fetch("/api/quadro/ordem", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...corpo, coluna }), signal: AbortSignal.timeout(30_000) });
      if (!r.ok) return null;
      const { versao } = (await r.json()) as { versao: number };
      setConfirmada((antes) => ({ lista: muda(antes && antes.versao > versaoLida ? antes.lista : lista), versao }));
      setAutoria((a) => ({ ...a, [coluna]: { pessoa: "topo" in corpo, versao } }));
      tentar();
      return versao;
    } catch {
      return null;
    }
  };

  const sobeAoTopo = (coluna: IdColuna, titulo: string, trecho: number[], numeros: number[]) => {
    const pedida = { numeros, versao: null };
    setFalha(null);
    setOrdens((o) => ({ ...o, [coluna]: pedida }));
    void guarda(coluna, { topo: trecho }, (l) => [...trecho, ...l.filter((n) => !trecho.includes(n))]).then((versao) => {
      // um movimento mais novo na mesma coluna vence este
      setOrdens((o) => (o[coluna] === pedida ? { ...o, [coluna]: versao === null ? undefined : { numeros, versao } } : o));
      if (versao === null) setFalha({ titulo, tentar: () => sobeAoTopo(coluna, titulo, trecho, numeros) });
      // junto com a lista nova, para o selo trocar de texto sem sumir (o foco fica nele)
      else setDesfazer((d) => ({ ...d, [coluna]: undefined }));
    });
  };

  /**
   * Quem manda na ordem da coluna, com os cartões que a tela tem: com ação com coluna nela, a última (`topo` = a pessoa);
   * sem, só os IDs de linha antiga, e Concluída não usa esses (B-2). Resposta antiga, sem `autoria`, vale a presença de qualquer cartão na lista.
   */
  const pessoaDe = (c: Coluna): boolean => {
    const dada = autoria[c.id];
    if (dada && versaoLida < dada.versao) return dada.pessoa;
    const na = c.cartoes.filter((i) => lista.includes(i.numero)).map((i) => i.numero);
    const a = ordem?.autoria;
    if (!a) return na.length > 0;
    const acao = a.acoes[c.id];
    return acao !== undefined ? acao === "topo" && na.length > 0 : c.id !== "concluida" && na.some((n) => a.antigos.includes(n));
  };

  /** A coluna na ordem que a tela mostra: a da pessoa (a lista guardada), e por cima o pedido que ainda não voltou. */
  const naOrdem = (c: Coluna): Coluna => {
    const dela = pessoaDe(c) ? { ...c, cartoes: porLista(c.cartoes, lista) } : c;
    const o = ordens[c.id];
    if (!o || (o.versao !== null && versaoLida >= o.versao)) return dela;
    const lugar = (n: number) => (o.numeros.includes(n) ? o.numeros.indexOf(n) : o.numeros.length);
    return { ...dela, cartoes: [...dela.cartoes].sort((a, b) => lugar(a.numero) - lugar(b.numero)) };
  };
  const daTela = (id: IdColuna): Coluna => naOrdem(colunas.find((c) => c.id === id)!);

  const aoMover = (id: IdColuna, m: Mudanca) => {
    // um movimento novo na coluna encerra o "Desfazer"
    setDesfazer((d) => ({ ...d, [id]: undefined }));
    sobeAoTopo(id, m.titulo, m.trecho, m.ordem);
    anuncia(t("“{titulo}”: posição {n} de {total} em {coluna}.", { titulo: m.titulo, n: m.ordem.indexOf(m.numero) + 1, total: m.ordem.length, coluna: traduz(daTela(id).nome) }), true);
  };

  const volta = (id: IdColuna) => {
    const coluna = daTela(id);
    const daColuna = new Set(coluna.cartoes.map((i) => i.numero));
    const fora = lista.filter((n) => daColuna.has(n));
    if (fora.length === 0) return;
    setFalha(null);
    setOrdens((o) => ({ ...o, [id]: undefined }));
    void guarda(id, { automatica: fora }, (l) => l.filter((n) => !fora.includes(n))).then((versao) => {
      if (versao !== null) setDesfazer((d) => ({ ...d, [id]: fora }));
      else setFalha({ titulo: coluna.cartoes.find((i) => i.numero === fora[0])?.titulo ?? "", tentar: () => volta(id) });
    });
  };

  const desfaz = (id: IdColuna) => {
    const coluna = daTela(id);
    const trecho = desfazer[id]!;
    const numeros = [...trecho, ...coluna.cartoes.map((i) => i.numero).filter((n) => !trecho.includes(n))];
    sobeAoTopo(id, coluna.cartoes.find((i) => i.numero === trecho[0])?.titulo ?? "", trecho, numeros);
  };

  /** O selo da coluna: a pessoa ou os bots, e o cartão de retorno depois de a pessoa voltar aos bots. Sem cartão na coluna, não há selo. */
  const selo = (c: Coluna): Selo | null => (c.cartoes.length === 0 ? null : { automatica: !pessoaDe(c), retorno: !pessoaDe(c) && desfazer[c.id] !== undefined });

  return { naOrdem, aoMover, volta, desfaz, selo, falha, setFalha };
}

/** A frase para o leitor de tela. */
export function useFala() {
  const [fala, setFala] = useState("");
  const ultimaFala = useRef(-Infinity);
  const falaPendente = useRef<string | null>(null);
  const timerFala = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const dizAgora = (texto: string) => {
    ultimaFala.current = Date.now();
    setFala(texto);
  };
  // erro fala na hora (e cancela a frase que esperava); as outras esperam 5 s desde a última
  const anuncia = (texto: string, urgente: boolean) => {
    if (urgente) {
      clearTimeout(timerFala.current);
      timerFala.current = undefined;
      falaPendente.current = null;
      dizAgora(texto);
      return;
    }
    const espera = ultimaFala.current + INTERVALO_FALA - Date.now();
    if (timerFala.current === undefined && espera <= 0) {
      dizAgora(texto);
      return;
    }
    falaPendente.current = texto;
    if (timerFala.current === undefined) {
      timerFala.current = setTimeout(() => {
        timerFala.current = undefined;
        const t = falaPendente.current;
        falaPendente.current = null;
        if (t !== null) dizAgora(t);
      }, Math.max(espera, 0));
    }
  };

  useEffect(() => () => clearTimeout(timerFala.current), []);
  return { fala, anuncia };
}

/** A coluna por dentro: filtro, grupos, quantos cabem, mover e tirar do quadro. */
export function useColuna<I extends { numero: number; titulo: string; esperaVoce: boolean }>({
  coluna: c,
  viva,
  setParada,
  passa,
  refiltro,
  grupoDe,
  campos,
  chave,
  limite,
  parado,
  pe,
  raiz: secao,
  botao,
  aoFiltrar,
  aoMover,
  aoFalhar,
  atualiza,
  altura,
  semGuardado,
}: {
  coluna: { id: IdColuna; cartoes: I[] };
  /** a coluna com o dado de agora, e onde guardar a de quando o cartão foi pego */
  viva: Coluna;
  setParada: (parada: Coluna | null) => void;
  /** quem os filtros da página deixam à vista; sem ele, todos */
  passa?: (item: I) => boolean;
  /** muda quando o `passa` muda */
  refiltro: unknown;
  grupoDe: (item: I) => string | undefined;
  campos: (item: I) => Campo[];
  chave: string;
  limite: number;
  parado: boolean;
  pe: boolean;
  raiz: { current: HTMLElement | null };
  botao: { current: HTMLButtonElement | null };
  aoFiltrar: () => void;
  aoMover: (mudanca: Mudanca) => void;
  aoFalhar: (falha: Falha | null) => void;
  atualiza: () => void;
  /** altura (px) da página que põe o quadro; sem ela, a da janela */
  altura?: number;
  /** o link para um cartão desta coluna ignora o filtro guardado (sem apagá-lo) */
  semGuardado?: boolean;
}) {
  // `cs` é a coluna inteira (ordem e movimento); `daqui` é o que os filtros da página deixam ver
  const cs = c.cartoes;
  const daqui = passa ? cs.filter(passa) : cs;
  // o quadro só tem colunas no navegador (o dado chega por pedido): o texto guardado já vale no primeiro desenho
  const [texto, setTexto] = useState(() => (semGuardado ? "" : leTexto(chave)));
  const [emUso, setEmUso] = useState(false);
  const muda = (novo: string) => {
    setTexto(novo);
    guardaTexto(chave, novo);
  };
  // ordem, filtro, grupos, cartões que cabem
  const achados = new Map<number, Achado>();
  const filtrados = texto
    ? daqui.filter((i) => {
        const achado = procura(campos(i), texto);
        if (achado) achados.set(i.numero, achado);
        return achado !== null;
      })
    : daqui;
  const [confirma, setConfirma] = useState<number | null>(null);
  const confirmando = cs.some((i) => i.numero === confirma);
  const { quantos, cortar } = useCabem(secao, filtrados, limite, parado || confirmando, texto, pe, altura);
  // depois de a tela assentar: o próximo dado novo compara com os lugares filtrados ou reordenados, e nenhum cartão voa
  const chaveDaOrdem = cs.map((i) => i.numero).join();
  useEffect(() => aoFiltrar(), [texto, chaveDaOrdem, refiltro, aoFiltrar]);

  const emOrdem = c.id === "esperando" ? [...cs.filter((i) => i.esperaVoce), ...cs.filter((i) => !i.esperaVoce)] : cs;
  const numeros = emOrdem.map((i) => i.numero);
  const item = (n: number) => cs.find((i) => i.numero === n)!;
  const avista = (i: I) => emOrdem.filter((o) => grupoDe(o) === grupoDe(i) && filtrados.includes(o)).map((o) => o.numero);

  // o botão do cartão movido recebe o foco depois que a lista muda de ordem
  const focar = useRef<number | null>(null);
  useLayoutEffect(() => {
    if (focar.current === null) return;
    const alvo = secao.current?.querySelector<HTMLElement>(`[data-item="${focar.current}"] [data-testid="cartao-posicao"]`);
    focar.current = null;
    (alvo ?? botao.current)?.focus({ preventScroll: true });
  });

  const move = (numero: number, trecho: number[] | null) => {
    if (!trecho) return false;
    aoMover({ numero, titulo: item(numero).titulo, trecho, ordem: [...trecho, ...numeros.filter((n) => !trecho.includes(n))] });
    return true;
  };

  /** O primeiro cartão do grupo, à vista, abaixo do ponteiro; abaixo de todos, o que vem depois do último à vista. */
  const alvo = (numero: number, y: number): number | null => {
    const grupo = grupoDe(item(numero));
    const outros = [...(secao.current?.querySelectorAll<HTMLElement>('[data-testid="quadro-item"]') ?? [])].filter((li) => li.dataset.item !== String(numero) && li.dataset.grupo === grupo);
    const abaixo = outros.find((li) => {
      const r = li.getBoundingClientRect();
      return r.top + r.height / 2 > y;
    });
    if (abaixo) return Number(abaixo.dataset.item);
    const resto = numeros.filter((n) => n !== numero);
    const ultimo = outros.at(-1);
    return ultimo ? (resto[resto.indexOf(Number(ultimo.dataset.item)) + 1] ?? null) : (numeros[numeros.indexOf(numero) + 1] ?? null);
  };
  const { mao, aperta, arrastado } = useArrasto(
    alvo,
    (numero, abaixoDe) => {
      if (move(numero, trechoDoArraste(numeros, numero, abaixoDe))) focar.current = numero;
    },
    (numero) => setParada(numero === null ? null : viva),
  );

  const resto = mao ? numeros.filter((n) => n !== mao.numero) : [];
  const mover: Mover<I> = {
    mao,
    aperta,
    arrastado,
    grupoDe,
    noTopo: (i) => emOrdem.find((o) => grupoDe(o) === grupoDe(i))?.numero === i.numero,
    avista,
    total: cs.length,
    posicaoDoVao: mao ? (mao.abaixoDe === null ? resto.length : resto.indexOf(mao.abaixoDe)) + 1 : 0,
    pelaPosicao: (numero, acao) => {
      focar.current = numero;
      const i = item(numero);
      // o topo de "Esperam outra coisa" é o do grupo, não o da coluna
      const topo = emOrdem.find((o) => grupoDe(o) === grupoDe(i))!.numero;
      move(numero, acao === "topo" && grupoDe(i) === "outra" ? trechoDoArraste(numeros, numero, topo) : trechoDoBotao(numeros, avista(i), numero, acao));
    },
  };

  // tirar do quadro: a faixa fica (sem gravar de novo) até o cartão sair da resposta
  const gravando = useRef(new Set<number>());
  const saindo = useRef<{ numero: number; depois: number[] } | null>(null);
  const devolveAoBotao = useRef<number | null>(null);
  const [, redesenha] = useReducer((n: number) => n + 1, 0);
  const tira = async (numero: number, titulo: string, depois: number[]) => {
    if (gravando.current.has(numero)) return;
    gravando.current.add(numero);
    redesenha();
    aoFalhar(null);
    if (await gravaNoQuadro(numero, true)) {
      saindo.current = { numero, depois };
      atualiza();
    } else {
      gravando.current.delete(numero);
      setConfirma((n) => (n === numero ? null : n));
      devolveAoBotao.current = numero;
      aoFalhar({ titulo, tirar: true, tentar: () => void tira(numero, titulo, depois) });
    }
  };
  useLayoutEffect(() => {
    // o cartão que já saiu pode voltar e ser tirado de novo
    for (const n of gravando.current) if (!cs.some((i) => i.numero === n)) gravando.current.delete(n);
    const doItem = (n: number, controle: string) => secao.current?.querySelector<HTMLElement>(`[data-item="${n}"] [data-testid="${controle}"]`);
    // só quando o foco ficou sem dono: quem já foi para outro lugar não é puxado de volta
    const solto = document.activeElement === null || document.activeElement === document.body;
    if (devolveAoBotao.current !== null) {
      if (solto) doItem(devolveAoBotao.current, "cartao-tirar")?.focus({ preventScroll: true });
      devolveAoBotao.current = null;
    }
    const s = saindo.current;
    if (!s || cs.some((i) => i.numero === s.numero)) return;
    saindo.current = null;
    setConfirma((n) => (n === s.numero ? null : n));
    if (!solto) return;
    const proximo = s.depois.map((n) => doItem(n, "quadro-cartao")).find(Boolean);
    (proximo ?? secao.current?.querySelector<HTMLElement>('[data-testid="coluna-revisao"]') ?? botao.current)?.focus({ preventScroll: true });
  });
  const tirar: Tirar = {
    confirma,
    gravando: confirma !== null && gravando.current.has(confirma),
    pede: (numero) => {
      aoFalhar(null);
      setConfirma(numero);
    },
    cancela: () => {
      if (confirma === null || gravando.current.has(confirma)) return;
      devolveAoBotao.current = confirma;
      setConfirma(null);
    },
    tira: (numero) => {
      const ordemNaTela = emOrdem.filter((i) => filtrados.includes(i)).map((i) => i.numero);
      void tira(numero, item(numero).titulo, ordemNaTela.slice(ordemNaTela.indexOf(numero) + 1));
    },
  };

  return { texto, muda, emUso, setEmUso, achados, filtrados, quantos, cortar, mover, tirar };
}

/** O alto da coluna: nome, total, filtro, resumo, selo da ordem e a setinha. */
export function CabecaColuna({ c, periodo, id, texto, muda, filtrados, emUso, setEmUso, selo, volta, desfaz, aberta, quantos, botao, alterna }: {
  c: Coluna;
  periodo: Periodo;
  id: string;
  texto: string;
  muda: (novo: string) => void;
  filtrados: unknown[];
  emUso: boolean;
  setEmUso: (emUso: boolean) => void;
  selo: Selo | null;
  volta: () => void;
  desfaz: () => void;
  aberta: boolean;
  quantos: number;
  botao: React.RefObject<HTMLButtonElement | null>;
  alterna: () => void;
}) {
  return (
    <div className="quadro-coluna-cab">
      <h3 id={`${id}-nome`}>{traduz(c.nome)}</h3>
      <p className="quadro-total" data-testid="coluna-total">
        {c.total}
        <span className="sr-only">{` ${c.total === 1 ? t("tarefa") : t("tarefas")}`}</span>
      </p>
      {(c.cartoes.length > 0 || emUso) && <FiltroColuna coluna={traduz(c.nome)} texto={texto} ficam={filtrados.length} total={c.cartoes.length} muda={muda} emUso={setEmUso} />}
      <p className="quadro-resumo" data-testid="coluna-resumo">
        {resumo(c, periodo)}
      </p>
      {selo !== null && <SeloOrdem automatica={selo.automatica} retorno={selo.retorno} volta={volta} desfaz={desfaz} />}
      {(aberta || quantos < filtrados.length) && (
        <button type="button" className="quadro-mais" data-testid="coluna-mais" aria-expanded={aberta} aria-label={aberta ? t("Recolher") : t("Ver todas ({n})", { n: texto ? filtrados.length : c.total })} ref={botao} onClick={alterna}>
          <span className="quadro-mais-texto">{aberta ? t("Recolher") : t("Ver todas")}</span>
          <span className="quadro-mais-seta">
            <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
              <path d="M2 4.5 6 8.5 10 4.5" fill="none" stroke="currentColor" strokeWidth="2" />
            </svg>
          </span>
        </button>
      )}
    </div>
  );
}

/** O sinal de cada situação: a forma também diz qual é, além da cor. */
export const SINAL: Record<IdColuna, React.ReactNode> = {
  planejada: <circle cx="6" cy="6" r="4.5" strokeDasharray="2.4 2.3" />,
  andamento: <circle cx="6" cy="6" r="4" fill="currentColor" />,
  esperando: (
    <>
      <circle cx="6" cy="6" r="4.5" />
      <path d="M6 1.5a4.5 4.5 0 0 1 0 9z" fill="currentColor" />
    </>
  ),
  erro: <path d="M2.5 2.5l7 7M9.5 2.5l-7 7" />,
  concluida: <path d="M1.5 6.5l3 3 6-7" />,
};

/**
 * Até 900 px as colunas ficam numa faixa que passa com o dedo: a opção marcada e a faixa andam juntas.
 * Na Agile são várias faixas (cabeçalho e células), e todas vão para a mesma coluna.
 */
export function useFaixa(raiz: { current: HTMLElement | null }, aba: IdColuna, setEscolhida: (id: IdColuna) => void) {
  const atual = useRef(aba);
  atual.current = aba;
  // a coluna em que cada faixa já está: faixa nova ou opção nova alinha; dado novo não puxa a faixa de volta
  const postas = useRef(new WeakMap<Element, IdColuna>());

  const colunasDe = (faixa: Element) => {
    const inicio = faixa.getBoundingClientRect().left + parseFloat(getComputedStyle(faixa).paddingLeft);
    return [...faixa.children].flatMap((el) => {
      const dados = (el as HTMLElement).dataset;
      const id = (dados.coluna ?? dados.situacao) as IdColuna | undefined;
      return id ? [{ id, falta: el.getBoundingClientRect().left - inicio }] : [];
    });
  };
  const alinha = () => {
    for (const faixa of raiz.current?.querySelectorAll(".quadro-grade") ?? []) {
      const id = atual.current;
      if (faixa.scrollWidth <= faixa.clientWidth || postas.current.get(faixa) === id) continue;
      const coluna = colunasDe(faixa).find((c) => c.id === id);
      if (!coluna) continue;
      faixa.scrollLeft += coluna.falta;
      postas.current.set(faixa, id);
    }
  };

  useLayoutEffect(alinha);
  useEffect(() => {
    const caixa = raiz.current;
    // o scroll não sobe pela árvore: ouve na descida
    const passou = (e: Event) => {
      const faixa = e.target as Element;
      if (!faixa.classList.contains("quadro-grade") || faixa.scrollWidth <= faixa.clientWidth) return;
      const perto = colunasDe(faixa).sort((a, b) => Math.abs(a.falta) - Math.abs(b.falta))[0];
      if (!perto) return;
      postas.current.set(faixa, perto.id);
      if (perto.id === atual.current) return;
      atual.current = perto.id;
      alinha();
      setEscolhida(perto.id);
    };
    const redimensionou = () => {
      postas.current = new WeakMap();
      alinha();
    };
    caixa?.addEventListener("scroll", passou, true);
    window.addEventListener("resize", redimensionou);
    return () => {
      caixa?.removeEventListener("scroll", passou, true);
      window.removeEventListener("resize", redimensionou);
    };
  }, []);
}

/** Os botões que escolhem a coluna à vista. */
export function AbasDoQuadro({ dados, aba, setEscolhida }: { dados: { colunas: Pick<Coluna, "id" | "nome" | "total">[] }; aba: IdColuna; setEscolhida: (id: IdColuna) => void }) {
  return (
    <div role="group" aria-label={t("Escolher coluna")} className="quadro-abas">
      {dados.colunas.map((c) => (
        <button key={c.id} type="button" data-testid={`aba-${c.id}`} data-coluna={c.id} aria-pressed={aba === c.id} onClick={() => setEscolhida(c.id)}>
          <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.5">
            {SINAL[c.id]}
          </svg>
          {traduz(c.nome)} {c.total}
        </button>
      ))}
    </div>
  );
}

interface PropsColuna {
  c: Coluna;
  factory: string | null;
  passa?: Passa;
  /** a factory escolhida não tem tarefa nem execução */
  semNada: boolean;
  periodo: Periodo;
  agora: number;
  escolhida: boolean;
  pausa: boolean;
  aoFiltrar: () => void;
  /** a pessoa ou os bots nesta coluna, e o cartão de retorno; `null` sem cartão na coluna */
  selo: Selo | null;
  aoMover: (mudanca: Mudanca) => void;
  volta: () => void;
  desfaz: () => void;
  /** pede o quadro de novo */
  atualiza: () => void;
  aoFalhar: (falha: Falha | null) => void;
  altura?: number;
  siglas: Chaves;
  /** a tarefa de `historia=`, se está nesta coluna: a coluna abre já na chegada */
  pedida: number | null;
}

/** O link para o outro quadro leva a factory e o período do endereço. */
export const linkDoQuadro = (href: string, periodo: string, factory: string | null): string => comFactory(periodo ? `${href}${href.includes("?") ? "&" : "?"}${periodo.slice(1)}` : href, factory);

interface Falha {
  titulo: string;
  tentar: () => void;
  /** a falha foi ao tirar do quadro (senão, ao guardar a ordem) */
  tirar?: boolean;
}

/** Um movimento: o trecho a mandar e a ordem da coluna como fica. */
interface Mudanca {
  numero: number;
  titulo: string;
  trecho: number[];
  ordem: number[];
}

function ColunaQuadro({ c: viva, factory, passa, semNada, periodo, agora, escolhida, pausa, aoFiltrar, selo, aoMover, volta, desfaz, atualiza, aoFalhar, altura, siglas, pedida: historia }: PropsColuna) {
  const id = useId();
  const periodoDoLink = qsDoPeriodo(usePeriodo().escolha);
  const [pedida, setAberta] = useState(historia !== null);
  const secao = useRef<HTMLElement>(null);
  const botao = useRef<HTMLButtonElement>(null);
  // com o cartão na mão, a coluna fica com os dados de quando ele foi pego
  const [parada, setParada] = useState<Coluna | null>(null);
  const c = parada ?? viva;
  // `vista` é o que os filtros da página deixam ver e contar; a ordem e o movimento usam a coluna inteira
  const vista = vistaDe(c, factory, passa);
  const daqui = vista.cartoes;
  const aberta = pedida && daqui.length > 0;
  // a coluna que esvazia aberta volta ao normal
  if (pedida && !aberta) setAberta(false);
  const emRevisao = vista.revisao ?? 0;
  const pe = textoDoPe(emRevisao);
  const { texto, muda, emUso, setEmUso, achados, filtrados, quantos, cortar, mover, tirar } = useColuna<Item>({
    coluna: c,
    viva,
    setParada,
    passa: visivel(factory, passa),
    refiltro: factory,
    // em Esperando, "Esperam você" e o resto são grupos: o cartão não sai do seu
    grupoDe: (i) => (c.id === "esperando" ? (i.esperaVoce ? "voce" : "outra") : undefined),
    campos: camposDe,
    chave: chaveDoFiltro("dashboard", c.id),
    limite: LIMITE[c.id],
    parado: aberta,
    pe: pe !== null,
    raiz: secao,
    botao,
    aoFiltrar,
    aoMover,
    aoFalhar,
    atualiza,
    altura,
    semGuardado: historia !== null,
  });

  // até 900 px a faixa que rola de lado anula o `sticky`: com a coluna aberta, o cabeçalho desce junto com a página.
  // Sem lista de dependências: filtro e dado novo mudam a altura da coluna sem rolar a página.
  useLayoutEffect(() => {
    const coluna = secao.current;
    const cab = coluna?.querySelector<HTMLElement>(".quadro-coluna-cab");
    if (!aberta || !coluna || !cab) return;
    const acompanha = () => {
      cab.style.transform = "";
      if (!window.matchMedia("(max-width: 900px)").matches) return;
      const r = cab.getBoundingClientRect();
      const desce = Math.min(-r.top, coluna.getBoundingClientRect().bottom - r.bottom);
      if (desce > 0) cab.style.transform = `translateY(${desce}px)`;
    };
    acompanha();
    window.addEventListener("scroll", acompanha, { passive: true });
    window.addEventListener("resize", acompanha);
    // a página muda de altura sem rolar (filtro, dado novo, aviso): o cabeçalho acompanha (B-14)
    const observa = new ResizeObserver(acompanha);
    observa.observe(document.body);
    observa.observe(coluna);
    return () => {
      observa.disconnect();
      window.removeEventListener("scroll", acompanha);
      window.removeEventListener("resize", acompanha);
      cab.style.transform = "";
    };
  });

  // recolher volta ao alto da página e devolve o foco à setinha; o efeito roda depois que a lista encolhe
  const devolve = useRef(false);
  useEffect(() => {
    if (devolve.current) {
      devolve.current = false;
      window.scrollTo(0, 0);
      botao.current?.focus({ preventScroll: true });
    }
  }, [aberta]);
  const alterna = () => {
    devolve.current = aberta;
    // globals.css desliga animação e transição: o giro da setinha sai por animate
    if (!pausa && !window.matchMedia("(prefers-reduced-motion: reduce)").matches)
      botao.current?.querySelector("svg")?.animate([{ transform: `rotate(${aberta ? 180 : 0}deg)` }, { transform: `rotate(${aberta ? 0 : 180}deg)` }], { duration: 150, easing: "ease-out" });
    setAberta(!aberta);
  };

  const voce = filtrados.filter((i) => i.esperaVoce);
  const outra = filtrados.filter((i) => !i.esperaVoce);
  // esperando aberta separa "Esperam você" de "Esperam outra coisa", quando há dos dois
  const separa = c.id === "esperando" && aberta && voce.length > 0 && outra.length > 0;
  const anel = temAnel(c) ? (gira(vista) ? "gira" : "parado") : undefined;
  // na Concluída, quem cai no mesmo minuto de outro cartão da coluna mostra os segundos (B-3)
  const segundos = comSegundosNaColuna(c.id === "concluida" ? daqui.map((i) => ({ numero: i.numero, em: i.marco?.em ?? null })) : []);
  const face = (emAndamento: boolean) => (i: Item, achado: Achado | undefined, confirmando: boolean) => (
    <>
      <CartaoQuadro c={i} agora={agora} achado={achado} confirmando={confirmando} emAndamento={emAndamento} factory={factory} chave={siglas[i.numero]} comSegundos={segundos.has(i.numero)} />
      {!confirmando && siglas[i.numero] && (
        <a className="quadro-link" data-testid="link-projeto" data-na-sigla="" draggable={false} href={linkDoQuadro(`/agile?visao=quadro&historia=${i.numero}`, periodoDoLink, factory)} aria-label={`${t("Ver no projeto")}: ${siglas[i.numero]}`}>
          {t("Ver no projeto")}
        </a>
      )}
    </>
  );

  return (
    <section
      ref={secao}
      className="quadro-coluna"
      data-testid={`coluna-${c.id}`}
      data-coluna={c.id}
      data-vazia={daqui.length === 0 ? "" : undefined}
      data-aberta={aberta ? "" : undefined}
      data-escolhida={escolhida ? "true" : "false"}
      data-anel={anel}
      aria-labelledby={`${id}-nome`}
      onKeyDown={(e) => {
        if (e.key === "Escape" && aberta) alterna();
      }}
    >
      {anel && <span className="quadro-anel" aria-hidden="true" />}
      <CabecaColuna c={vista} periodo={periodo} id={id} texto={texto} muda={muda} filtrados={filtrados} emUso={emUso} setEmUso={setEmUso} selo={selo} volta={volta} desfaz={desfaz} aberta={aberta} quantos={quantos} botao={botao} alterna={alterna} />
      {mostraVazia(daqui.length, emRevisao) && <p className="quadro-vazia">{t(semNada ? "Nada aqui por enquanto" : VAZIA[c.id])}</p>}
      {daqui.length > 0 && filtrados.length === 0 && (
        <div className="quadro-filtro-nada" data-testid="filtro-nada">
          <p>{t("Nada em {coluna} com “{texto}”.", { coluna: traduz(c.nome), texto })}</p>
          <button
            type="button"
            onClick={() => {
              // o botão vai sair da tela: o foco passa para o campo
              secao.current?.querySelector("input")?.focus();
              muda("");
            }}
          >
            {t("Limpar filtro")}
          </button>
        </div>
      )}
      {separa ? (
        <>
          <p className="quadro-grupo">{t("Esperam você")}</p>
          <Lista itens={voce} achados={achados} mover={mover} tirar={tirar} face={face(false)} />
          <p className="quadro-grupo">{t("Esperam outra coisa")}</p>
          <Lista itens={outra} achados={achados} mover={mover} tirar={tirar} face={face(false)} />
        </>
      ) : (
        <Lista itens={aberta ? filtrados : filtrados.slice(0, quantos)} achados={achados} mover={mover} tirar={tirar} face={face(c.id === "andamento")} cortar={aberta ? null : cortar} />
      )}
      {pe && (
        <a className="quadro-revisao" data-testid="coluna-revisao" href={comFactory(`/tarefas?tag=${TAG}`, factory)}>
          {t(pe.chave, { n: int(pe.n) })}
        </a>
      )}
    </section>
  );
}

/** Onde está cada cartão agora, em relação à grade. */
function lugaresDe(caixa: HTMLElement | null): { els: Map<number, HTMLElement>; lugares: Map<number, Lugar> } {
  const base = caixa?.getBoundingClientRect();
  const lugares = new Map<number, Lugar>();
  const els = new Map<number, HTMLElement>();
  caixa?.querySelectorAll<HTMLElement>('[data-testid="quadro-cartao"]').forEach((el) => {
    const r = el.getBoundingClientRect();
    const n = Number(el.dataset.numero);
    els.set(n, el);
    lugares.set(n, { x: r.left - base!.left + caixa!.scrollLeft, y: r.top - base!.top, largura: r.width });
  });
  return { els, lugares };
}

/** Vagas, CPU e RAM na linha do título; a medida sem valor leva `data-ausente`, para o CSS empilhar rótulo e texto. */
function MedidasDoVigia({ vagas, maquina, idioma }: Pick<Dados, "vagas" | "maquina"> & { idioma: Idioma }) {
  const ausente = t("não registrado");
  const numero = new Intl.NumberFormat(idioma, { maximumFractionDigits: 1 });
  const percentual = (valor?: number) => valor === undefined ? ausente : `${numero.format(valor)}%`;
  const capacidade = maquina?.ramTotalGb === undefined ? undefined : t("{n} GB", { n: numero.format(maquina.ramTotalGb) });
  const ram = maquina?.ramPct;
  const medidas = [
    {
      id: "vagas",
      ausente: !vagas,
      rotulo: t("Vagas"),
      valor: vagas ? t("{n} de {total}", { n: int(vagas.ocupadas), total: int(vagas.limite) }) : ausente,
      icone: <path d="M3 5h18v14H3Zm6 0v14m6-14v14" />,
    },
    {
      id: "cpu",
      ausente: maquina?.cpuPct === undefined,
      rotulo: t("CPU"),
      valor: percentual(maquina?.cpuPct),
      icone: <path d="M6 6h12v12H6Zm4 4h4v4h-4ZM9 2v4m6-4v4M9 18v4m6-4v4M2 9h4m-4 6h4m12-6h4m-4 6h4" />,
    },
    {
      id: "ram",
      ausente: ram === undefined,
      rotulo: ram === undefined && capacidade ? t("RAM · {n}", { n: capacidade }) : t("RAM"),
      valor: ram !== undefined && capacidade ? `${percentual(ram)} / ${capacidade}` : percentual(ram),
      icone: <path d="M2 7h20v10H2Zm4 3v4m4-4v4m4-4v4m4-4v4M6 17v3m6-3v3m6-3v3" />,
    },
  ];

  return (
    <dl className="vigia-medidas" data-testid="vigia-medidas">
      {medidas.map(({ id, rotulo, valor, icone, ausente: semValor }) => (
        <div key={id} data-ausente={semValor ? "" : undefined} data-testid={id === "vagas" ? "quadro-vagas" : undefined}>
          <dt>
            <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7">
              {icone}
            </svg>
            {rotulo}
          </dt>
          <dd data-testid={`vigia-${id}`}>
            <span data-testid={id === "vagas" ? "vagas-resumo" : undefined}>{valor}</span>
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** Quadro ao vivo. `dados` é a última resposta boa (fica na tela durante a troca de período); `pendente` marca a troca. */
export function Quadro({ dados, factory, passa, semNada, pendente, falhou, tentar, altura }: { dados: Dados | null; factory: string | null; passa?: Passa; semNada: boolean; pendente: boolean; falhou: boolean; tentar: () => void; altura?: number }) {
  const { idioma } = useIdioma();
  const [pausa] = usePausa();
  const siglas = useSiglas();
  const id = useId();
  const [escolhida, setEscolhida] = useState<IdColuna | null>(null);
  const { fala, anuncia } = useFala();
  const periodoDoLink = qsDoPeriodo(usePeriodo().escolha);
  // `historia=` no endereço (o "Ver nas tarefas" do projeto): a coluna dela abre, e o cartão leva o foco
  const historia = Number(useSearchParams().get("historia")) || null;
  const colunaPedida = dados?.colunas.find((c) => c.cartoes.some((i) => i.numero === historia))?.id ?? null;
  const agora = Date.now();
  // o que os filtros da página deixam ver: abas, aba inicial, anel e a coluna de erro vazia saem daqui
  const vistos = dados && { ...dados, colunas: dados.colunas.map((c) => vistaDe(c, factory, passa)) };

  const grade = useRef<HTMLDivElement>(null);
  // a última rodada: em qual coluna estava cada tarefa (todas) e onde estava cada cartão na tela
  const colunasAntes = useRef<Map<number, IdColuna> | null>(null);
  const lugaresAntes = useRef<Map<number, Lugar>>(new Map());
  const periodoAntes = useRef<Periodo | null>(null);
  // o cartão com o foco, para o foco ir com ele quando anda
  const foco = useRef<number | null>(null);

  useEffect(() => {
    if (vistos && escolhida === null) setEscolhida(colunaPedida ?? padrao(vistos));
  }, [dados, escolhida]);

  useLayoutEffect(() => {
    const caixa = grade.current;
    if (!dados) {
      colunasAntes.current = null;
      return;
    }
    // o foco segue o cartão que trocou de coluna: se a página ficou sem foco, vai para ele, sem rolar
    if (foco.current !== null && (document.activeElement === null || document.activeElement === document.body)) {
      const el = caixa?.querySelector<HTMLElement>(`[data-testid="quadro-cartao"][data-numero="${foco.current}"]`);
      if (el) el.focus({ preventScroll: true });
      else foco.current = null;
    }

    const colunasAgora = new Map<number, IdColuna>();
    const titulos = new Map<number, string>();
    // o cartão que a factory esconde não é anunciado
    for (const col of dados.colunas)
      for (const i of vistaDe(col, factory, passa).cartoes) {
        colunasAgora.set(i.numero, col.id);
        titulos.set(i.numero, i.titulo);
      }
    const { els, lugares: lugaresAgora } = lugaresDe(caixa);

    const colunasEra = colunasAntes.current;
    const mesmoPeriodo = periodoAntes.current === dados.periodo.chave;
    const lugaresEra = lugaresAntes.current;
    colunasAntes.current = colunasAgora;
    lugaresAntes.current = lugaresAgora;
    periodoAntes.current = dados.periodo.chave;
    // primeira resposta, ou outro período: não é mudança de coluna
    if (!colunasEra || !mesmoPeriodo) return;

    const movidos: { numero: number; para: IdColuna; titulo: string }[] = [];
    for (const [numero, para] of colunasAgora) {
      const de = colunasEra.get(numero);
      if (de !== undefined && de !== para) movidos.push({ numero, para, titulo: titulos.get(numero) ?? "" });
    }
    if (movidos.length === 0) return;

    let deslizaram = 0;
    for (const m of movidos) {
      const el = els.get(m.numero);
      const antes = lugaresEra.get(m.numero);
      const atual = lugaresAgora.get(m.numero);
      if (!el || !antes || !atual) continue;
      const cor = getComputedStyle(el).getPropertyValue("--cor").trim();
      el.animate([{ outlineColor: cor }, { outlineColor: "transparent" }], { duration: 2600, easing: "linear" });
      // com o movimento parado (pausa ou "reduzir movimento") só o contorno
      if (pausa || window.matchMedia("(prefers-reduced-motion: reduce)").matches || antes.largura === 0 || deslizaram >= DESLIZAM) continue;
      deslizaram++;
      // quem voa é o item inteiro, com o botão junto
      const li = el.parentElement!;
      li.style.zIndex = "2";
      const anima = li.animate(
        [{ transform: `translate(${antes.x - atual.x}px, ${antes.y - atual.y}px)` }, { transform: "translate(0px, 0px)" }],
        { duration: 450, easing: "ease-out" },
      );
      anima.onfinish = () => {
        li.style.zIndex = "";
      };
    }

    const nome = (id: IdColuna) => traduz(dados.colunas.find((c) => c.id === id)?.nome ?? id);
    const erros = movidos.filter((m) => m.para === "erro");
    if (erros.length === 1) anuncia(t("A tarefa “{titulo}” foi para {coluna}.", { titulo: erros[0]!.titulo, coluna: nome("erro") }), true);
    else if (erros.length > 1) anuncia(t("{n} tarefas foram para {coluna}.", { n: int(erros.length), coluna: nome("erro") }), true);
    else if (movidos.length === 1) anuncia(t("A tarefa “{titulo}” foi para {coluna}.", { titulo: movidos[0]!.titulo, coluna: nome(movidos[0]!.para) }), false);
    else anuncia(t("{n} tarefas mudaram de coluna.", { n: int(movidos.length) }), false);
  }, [dados, pausa, factory]);

  const medeDeNovo = useCallback(() => {
    lugaresAntes.current = lugaresDe(grade.current).lugares;
  }, []);

  const comOrdem = dados as (Dados & { ordem?: { versao: number; lista: number[] }; autoria?: AutoriaDaTela }) | null;
  const ordem = comOrdem?.ordem && { ...comOrdem.ordem, autoria: comOrdem.autoria };
  const { naOrdem, aoMover, volta, desfaz, selo, falha, setFalha } = useOrdem({ colunas: dados?.colunas ?? [], ordem, tentar, anuncia });

  const erroVazia = (vistos?.colunas.find((c) => c.id === "erro")?.cartoes.length ?? 0) === 0;
  // a aba inicial sai já na primeira resposta (sem piscar em outra coluna); o efeito acima a fixa para depois
  const aba = escolhida ?? colunaPedida ?? (vistos ? padrao(vistos) : "andamento");

  const raiz = useRef<HTMLElement>(null);
  useFaixa(raiz, aba, setEscolhida);

  // depois do alinhamento da faixa; as siglas mudam a altura dos cartões, então a volta se repete quando chegam
  const temSiglas = Object.keys(siglas).length > 0;
  useEffect(() => {
    if (colunaPedida === null) return;
    const alvo = raiz.current?.querySelector<HTMLElement>(`[data-testid="quadro-cartao"][data-numero="${historia}"]`);
    alvo?.scrollIntoView({ block: "center" });
    alvo?.focus({ preventScroll: true });
  }, [historia, colunaPedida !== null, temSiglas]);

  return (
    <section ref={raiz} data-testid="quadro" className="quadro quadro-inicial" aria-busy={pendente} aria-labelledby={`${id}-titulo`} data-pausado={pausa ? "" : undefined}>
      <div className="quadro-cab">
        <h2 id={`${id}-titulo`}>{t("Quadro Kanban")}</h2>
        <a className="quadro-link" data-testid="ver-projeto" href={linkDoQuadro("/agile?visao=quadro", periodoDoLink, factory)}>
          {t("Ver no projeto")}
        </a>
        <div className="vigia-faixa" data-testid="vigia-faixa">
          <div className="vigia-agente" data-testid="vigia-agente">
            <Vigia quadroFalhou={falhou} />
          </div>
          <MedidasDoVigia vagas={dados?.vagas ?? null} maquina={dados?.maquina} idioma={idioma} />
        </div>
      </div>
      <div hidden>
        <AoVivo />
      </div>
      {vistos && <AbasDoQuadro dados={vistos} aba={aba} setEscolhida={setEscolhida} />}
      {!dados && (
        <div className="quadro-grade" aria-hidden="true">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="quadro-coluna">
              <span className="esqueleto" />
              <span className="esqueleto" />
              <span className="esqueleto" />
            </div>
          ))}
        </div>
      )}
      {falha && (falha.tirar ? <FalhaTirar titulo={falha.titulo} tentar={falha.tentar} /> : <FaixaFalha titulo={falha.titulo} tentar={falha.tentar} />)}
      {dados && dados.total === 0 && <p className="quadro-vazia-geral">{t("Nenhuma tarefa registrada ainda.")}</p>}
      {dados && dados.total > 0 && (
        <div
          ref={grade}
          className="quadro-grade"
          data-erro={erroVazia ? "vazia" : "cheia"}
          onFocus={(e) => {
            const cartao = (e.target as HTMLElement).closest<HTMLElement>('[data-testid="quadro-cartao"]');
            if (cartao) foco.current = Number(cartao.dataset.numero);
          }}
          onBlur={(e) => {
            // o blur de quem saiu com o cartão ainda na tela; quando o cartão sai do DOM, o foco fica para o próximo quadro
            if ((e.target as Node).isConnected) foco.current = null;
          }}
        >
          {dados.colunas.map(naOrdem).map((c) => (
            <ColunaQuadro
              key={c.id}
              c={c}
              factory={factory}
              passa={passa}
              semNada={semNada}
              periodo={dados.periodo.chave}
              agora={agora}
              escolhida={c.id === aba}
              pausa={pausa}
              aoFiltrar={medeDeNovo}
              selo={selo(c)}
              aoMover={(m) => aoMover(c.id, m)}
              volta={() => volta(c.id)}
              desfaz={() => desfaz(c.id)}
              atualiza={tentar}
              aoFalhar={setFalha}
              altura={altura}
              siglas={siglas}
              pedida={c.id === colunaPedida ? historia : null}
            />
          ))}
        </div>
      )}
      <p data-testid="quadro-fala" role="status" className="sr-only">
        {fala}
      </p>
    </section>
  );
}
