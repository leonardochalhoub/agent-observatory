"use client";
import { Fragment, useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { t, type Chave } from "@/lib/idioma";
import type { CartaoDaTarefa, Etapa, IdEtapa, RespostaFluxo } from "@/lib/fluxo";
import { deveRecarregar, LEVE_MS, PASSO_MS, planejaFila, type RespostaLeve } from "@/lib/fluxo-ao-vivo";
import { estadoNaEtapa, ETAPAS_DO_PERCURSO, horaDeSaoPaulo, ligacaoProvada, trajeto, trajetoDoBalao, type CaixaDoMapa, type EstadoNaEtapa, type PassoDaPergunta, type PercursoDoMapa } from "@/lib/percurso";
import { useBusca, useLiveCalmo } from "./data";
import { Estado } from "./Estado";
import { usePausa } from "./giro";
import { dataCurta, duration, int, usd } from "./format";
import { pedidoDoPeriodo, usePeriodo } from "./FactoryNoTopo";
import { Sigla, useSiglas, type Chaves } from "./Sigla";
import "./fluxo.css";

const AO_VIVO_MS = 15_000;
const CHAVE_RECOLHIDO = "obs-fluxo-recolhido";
const PARTE = 10;
// o balão e as faíscas: 1,4 s de trajeto; a ordem de cada peça é 5 vezes a posição da ficha (no celular, em pé)
const DURACAO_MS = 1400;
const ATRASO_FAISCA_MS = 120;
const UNIDADE = 1239; // a largura do desenho em unidades (53 a 1292), a mesma de horizontal()
const ORDEM = 5;

// sem DOM (teste em node) não há o que ler
const useAntesDePintar = typeof window === "undefined" ? useEffect : useLayoutEffect;

type Cor = "humano" | "agente" | "gate" | "harness";
const cor = (c: Cor) => ({ "--c": `var(--fluxo-${c})` }) as CSSProperties;

// ícones de traço, 24x24; todo caminho começa por "m" minúsculo
const ICONES = {
  pessoa: "m12 4a4 4 0 1 0 .1 0zm-7 16c1-8 13-8 14 0",
  agente: "m5 8h14v11h-14zm7-4v4m-3 4v2m6-2v2",
  escudo: "m12 3 8 3v6c-1 5-4 7-8 9-4-2-7-4-8-9v-6z",
  engrenagem: "m12 8a4 4 0 1 0 .1 0zm0-5v3m0 12v3m-9-9h3m12 0h3",
  folha: "m6 3h9l4 4v14h-13zm3 9h7m-7 4h7",
  lista: "m8 6h12m-12 6h12m-12 6h12m-16-12h.1m-.1 6h.1m-.1 6h.1",
  codigo: "m9 7-5 5 5 5m6-10 5 5-5 5",
  visto: "m4 12 5 5 11-11",
  foguete: "m12 3c5 3 5 9 3 13h-6c-2-4-2-10 3-13zm-3 13-3 4m9-4 3 4",
};

function Icone({ nome }: { nome: keyof typeof ICONES }) {
  return (
    <svg className="fluxo-ico" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d={ICONES[nome]} />
    </svg>
  );
}

const RAIAS: { cor: Cor; y: number; icone: keyof typeof ICONES; nome: Chave; sub: Chave }[] = [
  { cor: "humano", y: 0, icone: "pessoa", nome: "Humano", sub: "nas pontas" },
  { cor: "agente", y: 104, icone: "agente", nome: "Agentes", sub: "no meio" },
  { cor: "gate", y: 208, icone: "escudo", nome: "Gates", sub: "antes do merge" },
  { cor: "harness", y: 312, icone: "engrenagem", nome: "Harness", sub: "setup compartilhado" },
];

interface Ficha {
  id: Exclude<IdEtapa, "retorno">;
  cor: Cor;
  x0: number;
  x1: number;
  y: number;
  cheia?: boolean;
  icone: keyof typeof ICONES;
  nome: Chave;
  sub: Chave;
  // o texto da ficha no giro completo, em que não há aprovação humana; sem ele, vale o da pergunta
  subGiro?: Chave;
  unidade?: [Chave, Chave];
}

// x nas unidades da imagem original (53 a 1292); y em px
const FICHAS: Ficha[] = [
  { id: "pedido", cor: "humano", x0: 247, x1: 391, y: 13, cheia: true, icone: "pessoa", nome: "Pedido", sub: "o quê e por quê", unidade: ["planejada", "planejadas"] },
  { id: "spec", cor: "agente", x0: 351, x1: 509, y: 116, icone: "folha", nome: "Spec", sub: "rascunha e pergunta", unidade: ["spec em análise", "specs em análise"] },
  { id: "aprova", cor: "humano", x0: 479, x1: 640, y: 13, icone: "visto", nome: "Aprova a spec", sub: "humano decide", subGiro: "automática neste giro", unidade: ["esperando", "esperando"] },
  { id: "plano", cor: "agente", x0: 630, x1: 748, y: 116, icone: "lista", nome: "Plano", sub: "em passos" },
  { id: "implementa", cor: "agente", x0: 770, x1: 920, y: 116, icone: "codigo", nome: "Implementa", sub: "com o acesso dado", unidade: ["tarefa no laço", "tarefas no laço"] },
  { id: "verifica", cor: "agente", x0: 941, x1: 1067, y: 116, icone: "visto", nome: "Verifica", sub: "ponta a ponta", unidade: ["conferindo", "conferindo"] },
  { id: "evidencia", cor: "gate", x0: 905, x1: 1103, y: 220, icone: "escudo", nome: "Evidência", sub: "testes · juiz · risco do PR", unidade: ["tarefa em teste", "tarefas em teste"] },
  { id: "pr", cor: "humano", x0: 1120, x1: 1292, y: 13, icone: "pessoa", nome: "Pull request", sub: "decide com a evidência", subGiro: "simulado, aprovação automática", unidade: ["entregando", "entregando"] },
  { id: "release", cor: "gate", x0: 1139, x1: 1292, y: 324, cheia: true, icone: "foguete", nome: "Release", sub: "fim do cycle time", subGiro: "simulado", unidade: ["no período", "no período"] },
];

/** Um trecho: a cor, os pontos "x,y", tracejada (e sem seta), e a etapa de origem e a de destino (sem destino: vai para a roda). */
interface Trecho {
  cor: Cor;
  pontos: string;
  tracejada?: boolean;
  de: IdEtapa;
  ate?: IdEtapa | "resposta";
}

const LINHAS: Trecho[] = [
  { cor: "humano", pontos: "391,54 430,54 430,116", de: "pedido", ate: "spec" },
  { cor: "agente", pontos: "509,157 560,157 560,96", de: "spec", ate: "aprova" },
  { cor: "humano", pontos: "640,54 689,54 689,116", de: "aprova", ate: "plano" },
  { cor: "agente", pontos: "748,157 768,157", de: "plano", ate: "implementa" },
  { cor: "agente", pontos: "920,157 939,157", de: "implementa", ate: "verifica" },
  { cor: "gate", pontos: "1004,198 1004,220", de: "verifica", ate: "evidencia" },
  { cor: "gate", pontos: "1103,261 1175,261 1175,96", de: "evidencia", ate: "pr" },
  { cor: "humano", pontos: "1251,94 1251,322", de: "pr", ate: "release" },
  { cor: "harness", pontos: "430,198 430,329", tracejada: true, de: "spec" },
  { cor: "harness", pontos: "689,198 689,329", tracejada: true, de: "plano" },
  { cor: "harness", pontos: "845,198 845,329", tracejada: true, de: "implementa" },
  { cor: "humano", pontos: "1216,406 1216,428 313,428 313,96", de: "retorno", ate: "pedido" },
];

// a resposta: a caixa na raia Humano, acima de Implementa, e o trecho que sobe até ela (só quando a pergunta foi respondida)
const RESPOSTA = { x0: 770, x1: 920, y: 13 };
const TRECHO_RESPOSTA: Trecho = { cor: "gate", pontos: "845,116 845,96", de: "implementa", ate: "resposta" };
// o desvio pedido → plano: a ligação que o registro prova sem passar por Spec nem por Aprova a spec (sem registro delas); passa no vão entre as duas linhas de caixas
const desvio: Trecho = { cor: "humano", pontos: "319,95 319,106 689,106 689,116", de: "pedido", ate: "plano" };
const IMPLEMENTA = FICHAS.findIndex((f) => f.id === "implementa");

// onde o balão para em cada etapa: o canto de cima à direita da ficha, e a ordem no celular
const PARADAS: { id: string; x1: number; y: number; ordem: number }[] = [
  ...FICHAS.map((f, i) => ({ id: f.id, x1: f.x1, y: f.y, ordem: ORDEM * i - 1 })),
  { id: "resposta", x1: RESPOSTA.x1, y: RESPOSTA.y, ordem: ORDEM * IMPLEMENTA + 3 },
];
// as caixas do desenho: o balão anda pela borda delas (a altura é a do .fluxo-no)
const CAIXAS: (CaixaDoMapa & { id: string })[] = [
  ...FICHAS.map((f) => ({ id: f.id, x0: f.x0, x1: f.x1, y: f.y })),
  { id: "resposta", ...RESPOSTA },
];

const RODA: [Chave, Chave][] = [
  ["Ambiente", "nuvem ou compute próprio"],
  ["Acesso", "secrets · MCPs · skills"],
  ["Pipeline", "as etapas, em código"],
  ["Medidores", "custo e nota"],
];

const horizontal = (x: number) => `${((x - 53) * 100) / 1239}%`;
const largura = (de: number, ate: number) => `${((ate - de) * 100) / 1239}%`;

/** Uma tarefa viva, no formato de `vivas` de /api/factories/fluxo (só o que o desenho usa). */
interface VivaDoFluxo {
  tarefa: number;
  lugar: { tipo: "etapa"; etapa: string } | { tipo: "seta"; de: string; ate: string };
}

/** A cor (0 a 11) de cada tarefa viva, sorteada pelo número dela; não repete enquanto houver combinação livre. */
function coresDasVivas(vivas: VivaDoFluxo[]) {
  const usadas = new Set<number>();
  return [...vivas]
    .filter((v) => Number.isInteger(v?.tarefa) && v.lugar)
    .sort((a, b) => a.tarefa - b.tarefa)
    .map((v) => {
      if (usadas.size === 12) usadas.clear(); // mais de 12 vivas: as combinações recomeçam
      let slot = ((Math.imul(v.tarefa, 2654435761) >>> 0) >>> 8) % 12;
      while (usadas.has(slot)) slot = (slot + 1) % 12;
      usadas.add(slot);
      return { lugar: v.lugar, slot };
    });
}
type Acesa = ReturnType<typeof coresDasVivas>[number];

const naSeta = (a?: string, b?: string) => ({ lugar }: { lugar: VivaDoFluxo["lugar"] }) => lugar.tipo === "seta" && lugar.de === a && lugar.ate === b;

/** As cores de um lugar, cada uma uma vez, na ordem do número da tarefa. */
const unicas = (acesas: Acesa[]) => [...new Set(acesas.map((a) => a.slot))];

/** A mistura das cores de um lugar: um degradê cônico com as duas cores de cada combinação, e a primeira de novo no fim. */
const mistura = (acesas: Acesa[]) => {
  const cores = unicas(acesas);
  return `conic-gradient(${[...cores.flatMap((k) => [`var(--brilho-${k}-a)`, `var(--brilho-${k}-b)`]), `var(--brilho-${cores[0]}-a)`].join(", ")})`;
};

/** A espessura da faixa: 2,5 px com uma tarefa e 0,36 px a mais a cada tarefa. Para em oito, como o brilho: com dezenas, a faixa tomaria a caixa. */
const espessura = (acesas: Acesa[]) => `${(2.5 + 0.36 * (Math.min(acesas.length, 8) - 1)).toFixed(2)}px`;

/** O brilho e o papel de uma caixa com tarefa viva; a força sai do CSS pelo --ganho, e a faixa pelo --anel do papel. */
function Brilho({ acesas, cheia }: { acesas: Acesa[]; cheia?: boolean }) {
  const estilo = { "--ganho": 1 + 0.15 * (Math.min(acesas.length, 8) - 1), "--mix": mistura(acesas) } as CSSProperties;
  const papel = { "--anel": espessura(acesas), ...(cheia ? { background: "var(--c)" } : {}) } as CSSProperties;
  return (
    <>
      <span className="fluxo-brilho" data-testid="fluxo-brilho" aria-hidden="true" style={estilo} />
      {/* na ficha cheia o papel repete a cor dela: o texto claro não pode ficar sobre fundo claro */}
      <span className="fluxo-papel" aria-hidden="true" style={papel} />
    </>
  );
}

/** As setas com tarefa viva: o trecho desenhado em LINHAS, na ida (mesmo par) ou na volta (par invertido). A volta das lições não acende aqui. */
function SetasVivas({ base, vivas }: { base: string; vivas: Acesa[] }) {
  return LINHAS.filter((l) => !l.tracejada && l.de !== "retorno").map(({ pontos, de, ate }) => {
    const acesas = vivas.filter((v) => naSeta(de, ate)(v) || naSeta(ate, de)(v));
    if (acesas.length === 0) return null;
    const cores = unicas(acesas);
    // com tarefas nos dois sentidos no mesmo trecho, vale a ida
    const sentido = acesas.some(naSeta(de, ate)) ? "ida" : "volta";
    const p = pontos.split(" ").map((s) => s.split(",").map(Number) as [number, number]);
    const id = `${base}-mistura-${de}-${ate}`;
    return (
      // a marca é da seta, não do trecho: cada tarefa viva conta uma vez
      <g key={id} data-testid="fluxo-seta" data-de={de} data-ate={ate} data-sentido={sentido} data-cores={cores.join(",")}>
        {cores.length > 1 && (
          // nas unidades do desenho: a caixa de uma linha reta não tem área, e o degradê sumiria
          <linearGradient id={id} gradientUnits="userSpaceOnUse" x1={horizontal(p[0]![0])} y1={p[0]![1]} x2={horizontal(p.at(-1)![0])} y2={p.at(-1)![1]}>
            {cores.map((k, i) => (
              <stop key={k} offset={i / (cores.length - 1)} style={{ stopColor: `var(--brilho-${k}-a)` }} />
            ))}
          </linearGradient>
        )}
        {p.slice(1).map(([x, y], i) => (
          <line
            key={i}
            className="fluxo-seta-brilho"
            data-sentido={sentido}
            x1={horizontal(p[i]![0])}
            y1={p[i]![1]}
            x2={horizontal(x)}
            y2={y}
            style={{ stroke: cores.length > 1 ? `url("#${id}")` : `var(--brilho-${cores[0]}-a)` }}
          />
        ))}
      </g>
    );
  });
}

/** A lição em trânsito: o trecho de retorno aceso, do Release ao Pedido. Pausa e movimento reduzido saem do CSS. */
function SetaDaLicao() {
  const p = LINHAS.find((l) => l.de === "retorno")!.pontos.split(" ").map((s) => s.split(",").map(Number) as [number, number]);
  return (
    <g data-testid="fluxo-seta" data-de="retorno" data-ate="pedido" data-correndo="sim">
      {p.slice(1).map(([x, y], i) => (
        <line key={i} className="fluxo-seta-brilho" x1={horizontal(p[i]![0])} y1={p[i]![1]} x2={horizontal(x)} y2={y} style={{ stroke: "var(--fluxo-humano)" }} />
      ))}
    </g>
  );
}

/** Trechos retos em % (x) e px (y): a seta não se deforma quando a largura muda. Com `passos`, cada trecho diz se o percurso o prova (`data-provado`). */
function Linhas({ base, linhas, passos, respondida, vivas, licao }: { base: string; linhas: Trecho[]; passos?: PassoDaPergunta[]; respondida: boolean; vivas: Acesa[]; licao: boolean }) {
  return (
    <svg className="fluxo-linhas" width="100%" height="100%" aria-hidden="true" focusable="false">
      <defs>
        {(["humano", "agente", "gate"] as const).map((c) => (
          <marker key={c} id={`${base}-${c}`} markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto" markerUnits="userSpaceOnUse">
            <path d="m0 0 8 4-8 4z" style={{ fill: `var(--fluxo-${c})` }} />
          </marker>
        ))}
      </defs>
      {linhas.map(({ cor: c, pontos, tracejada, de, ate }) => {
        const p = pontos.split(" ").map((s) => s.split(",").map(Number) as [number, number]);
        const provado = passos && (ligacaoProvada(passos, de, ate, respondida) ? "sim" : "nao");
        return p.slice(1).map(([x, y], i) => (
          <line
            key={`${pontos}-${i}`}
            x1={horizontal(p[i]![0])}
            y1={p[i]![1]}
            x2={horizontal(x)}
            y2={y}
            style={{ stroke: `var(--fluxo-${c})` }}
            strokeWidth="1.5"
            strokeDasharray={tracejada ? "4 4" : undefined}
            markerEnd={!tracejada && i === p.length - 2 ? `url(#${base}-${c})` : undefined}
            data-provado={provado}
          />
        ));
      })}
      <SetasVivas base={base} vivas={vivas} />
      {licao && <SetaDaLicao />}
    </svg>
  );
}

/** O número da etapa e a unidade; sem fonte, só "sem dado"; leitura incompleta, "parcial". */
function Numero({ etapa, unidade }: { etapa: Etapa; unidade?: [Chave, Chave] }) {
  if (etapa.n === null) {
    return (
      <span className="fluxo-num fluxo-sem">
        <span data-testid="fluxo-numero">{t("sem dado")}</span>
      </span>
    );
  }
  return (
    <span className="fluxo-num">
      <b data-testid="fluxo-numero">{int(etapa.n)}</b>
      {unidade && ` ${t(unidade[etapa.n === 1 ? 0 : 1])}`}
      {etapa.parcial && ` · ${t("parcial")}`}
    </span>
  );
}

/** A marca do percurso na ficha: o número da passagem onde a pergunta (ou o giro) passou (sem ✓, que lê como aprovação), "Pergunta aqui" ("Giro aqui" no giro) no último marco, "sem registro" na etapa pulada. */
function Marca({ estado, passagem, giro }: { estado: EstadoNaEtapa; passagem: number; giro: boolean }) {
  if (estado === "pulada") return <span className="fluxo-percurso-marca fluxo-sem">{t("pulada: sem registro")}</span>;
  return (
    <span className="fluxo-percurso-marca">
      <span className="fluxo-passagem" data-passagem={passagem}>
        {passagem}
      </span>
      {estado === "aqui" && ` ${t(giro ? "Giro aqui" : "Pergunta aqui")}`}
    </span>
  );
}

/** A lista de uma etapa, em partes de dez. No percurso, a hora em que a pergunta passou por ela; em "Só este teste", só isso. */
function Lista({ id, nome, etapa, fechar, siglas, percurso }: { siglas: Chaves; id: IdEtapa; nome: string; etapa: Etapa; fechar: () => void; percurso?: { passo: PassoDaPergunta | null; soTeste: boolean; etapas: readonly string[]; giro: boolean } }) {
  const [quantos, setQuantos] = useState(PARTE);
  return (
    <>
      <h3>
        {nome}
        <button type="button" onClick={fechar}>
          {t("Fechar")}
        </button>
      </h3>
      {/* só as etapas com fonte no percurso dizem "sem registro"; as outras não têm como provar */}
      {percurso && (percurso.passo || percurso.etapas.includes(id)) && (
        <p>{percurso.passo ? t("Passou às {hora}", { hora: horaDeSaoPaulo(percurso.passo.hora) }) : t(percurso.giro ? "sem registro neste giro" : "sem registro nesta pergunta")}</p>
      )}
      {!percurso?.soTeste && (etapa.n === null ? (
        <p>{t(id === "spec" || id === "aprova" || id === "plano" ? "sem dado: o painel não tem fonte para esta etapa" : "sem dado: a fonte desta etapa não foi lida")}</p>
      ) : (
        <>
          {etapa.parcial && <p>{t("parcial: há registro que não se lê, pode faltar item")}</p>}
          {etapa.itens.length === 0 ? (
            <p>{t("Nenhum item agora.")}</p>
          ) : (
            <ul>
              {etapa.itens.slice(0, quantos).map((item, i) => {
                // a lição não é o nome de uma tarefa: fica sem sigla
                const numero = id === "retorno" ? undefined : item.href?.match(/^\/tarefas\/(\d+)/)?.[1];
                return (
                  <li key={i}>
                    {numero && <Sigla numero={Number(numero)} chave={siglas[numero]} />}
                    {item.href ? <a href={item.href}>{item.texto}</a> : item.texto}
                    {[item.worker, item.especialista, item.desde && t("desde {data}", { data: dataCurta(item.desde) })].filter(Boolean).map((parte) => ` · ${parte}`)}
                  </li>
                );
              })}
            </ul>
          )}
          {etapa.itens.length > quantos && (
            <button type="button" onClick={() => setQuantos(quantos + PARTE)}>
              {t("Mostrar mais {n}", { n: int(Math.min(PARTE, etapa.itens.length - quantos)) })}
            </button>
          )}
        </>
      ))}
    </>
  );
}

const ALVO: CSSProperties = { display: "inline-flex", alignItems: "center", minHeight: 44 };

/** O cartão de uma tarefa viva: o que há sobre ela e, no lugar do que falta, o motivo por escrito. */
export function FluxoCartao({ cartao }: { cartao: CartaoDaTarefa }) {
  const { sigla, titulo, lugar, desde, supervisor, workers, custo, tempo, links } = cartao;
  const texto = (m: CartaoDaTarefa["supervisor"]) => m.valor ?? t(m.motivo as Chave);
  const etapa = FICHAS.find((f) => f.id === lugar)?.nome;
  return (
    <div className="fluxo-cartao" data-testid="fluxo-cartao" style={{ display: "flex", flexDirection: "column", gap: 4, padding: "8px 12px", fontSize: 12, overflowWrap: "anywhere" }}>
      <strong className="fluxo-cartao-titulo">
        {sigla} · {titulo}
      </strong>
      <span className="fluxo-cartao-linha">
        {t("Lugar")}: {etapa ? t(etapa) : lugar} · {desde ? t("desde {data}", { data: dataCurta(desde) }) : t("sem dado")}
      </span>
      <span className="fluxo-cartao-linha">
        {t("SUPERVISOR")}: {texto(supervisor)}
      </span>
      {workers.map((w, i) => (
        <span key={i} className="fluxo-cartao-linha">
          {t("WORKER")}: {w.nome} · {texto(w.especialidade)} · {texto(w.modelo)}
        </span>
      ))}
      <span className="fluxo-cartao-linha">{custo.valor === null ? t(custo.motivo as Chave) : usd(custo.valor)}</span>
      <span className="fluxo-cartao-linha">
        {t("Tempo até agora")}: {tempo.valor === null ? t(tempo.motivo as Chave) : duration(tempo.valor)}
      </span>
      <span className="fluxo-cartao-links" style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "0 12px" }}>
        <a href={links.tarefa} style={ALVO}>{t("Abrir tarefa")}</a> <a href={links.spec} style={ALVO}>{t("Abrir spec")}</a>{" "}
        {links.pr ? <a href={links.pr} style={ALVO}>{t("Abrir PR")}</a> : t("sem PR")}
      </span>
    </div>
  );
}

const SAIDA_MS = 650;

/** O quadro que flutua junto de quem o abriu: `fixed` para a rolagem do desenho não cortar; abaixo ou acima, e com rolagem própria se não couber. */
function CartaoSuspenso({ ancora, aoEntrar, aoSair, children }: { ancora: HTMLElement; aoEntrar: () => void; aoSair: () => void; children: ReactNode }) {
  const caixa = useRef<HTMLDivElement>(null);
  useAntesDePintar(() => {
    const poe = () => {
      const el = caixa.current;
      if (!el) return;
      const a = ancora.getBoundingClientRect();
      const { offsetWidth: w, offsetHeight: h } = el;
      const abaixo = a.bottom + 4;
      el.style.top = `${abaixo + h <= window.innerHeight - 8 ? abaixo : Math.max(8, a.top - 4 - h)}px`;
      el.style.left = `${Math.max(8, Math.min(a.left, document.documentElement.clientWidth - w - 8))}px`;
    };
    poe();
    window.addEventListener("scroll", poe, true);
    window.addEventListener("resize", poe);
    return () => {
      window.removeEventListener("scroll", poe, true);
      window.removeEventListener("resize", poe);
    };
  });
  return (
    <div
      ref={caixa}
      data-cartao-suspenso
      onPointerEnter={aoEntrar}
      onPointerLeave={aoSair}
      onFocus={aoEntrar}
      onBlur={aoSair}
      style={{ position: "fixed", zIndex: 30, display: "flex", flexDirection: "column", gap: 4, width: "min(320px, calc(100vw - 16px))", maxHeight: "calc(100vh - 16px)", overflowY: "auto" }}
    >
      {children}
    </div>
  );
}

/** Abre e fecha o cartão: a saída espera 650 ms e não vale com o mouse ou o foco no cartão; Esc fecha e devolve o foco. */
function useCartaoAberto() {
  const [aberto, setAberto] = useState<{ chave: string; ancora: HTMLElement } | null>(null);
  const relogio = useRef<ReturnType<typeof setTimeout>>(undefined);
  const devolvendo = useRef(false);
  const fica = () => clearTimeout(relogio.current);
  const abre = (chave: string, ancora: HTMLElement) => {
    if (devolvendo.current) return;
    fica();
    setAberto({ chave, ancora });
  };
  const sai = () => {
    fica();
    relogio.current = setTimeout(() => {
      const quadro = document.querySelector("[data-cartao-suspenso]");
      setAberto((a) => (a && (quadro?.matches(":hover") || quadro?.contains(document.activeElement) || a.ancora.matches(":hover, :focus-visible")) ? a : null));
    }, SAIDA_MS);
  };
  useEffect(() => () => clearTimeout(relogio.current), []);
  useEffect(() => {
    if (!aberto) return;
    const tecla = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault(); // este Esc é do cartão: a lista aberta fica
      clearTimeout(relogio.current);
      if (document.querySelector("[data-cartao-suspenso]")?.contains(document.activeElement)) {
        devolvendo.current = true;
        aberto.ancora.focus();
        devolvendo.current = false;
      }
      setAberto(null);
    };
    // na captura: vem antes do Esc da lista
    document.addEventListener("keydown", tecla, true);
    return () => document.removeEventListener("keydown", tecla, true);
  }, [aberto]);
  return { aberto, abre, fica, sai };
}

/** A pausa da pílula ao vivo, lida só no navegador: no servidor a seção nunca está pausada. */
function LePausa({ aoMudar }: { aoMudar: (pausado: boolean) => void }) {
  const [pausado] = usePausa();
  useEffect(() => aoMudar(pausado), [pausado, aoMudar]);
  return null;
}

type PassagemLeve = RespostaLeve["novas"][number] & { passagem?: string; evento?: string; etapa?: string; tarefa?: number | null; supervisor?: string | null; licao?: unknown };

/** O id de uma lição, como vem na saída do Release; "nenhuma" é a resposta de que não houve. */
const ehIdDeLicao = (x: unknown): x is string => typeof x === "string" && x !== "nenhuma" && /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/.test(x);

/**
 * O ao vivo leve: pede a cada 5 s só o que o registro ganhou e aplica as passagens uma a uma, na ordem do arquivo.
 * `recarrega` muda quando o servidor manda recomeçar. Erro ou resposta estranha mantém a tela e tenta no pedido seguinte.
 */
function usePassagens(ligado: boolean) {
  const [fila, setFila] = useState<PassagemLeve[]>([]);
  const [aplicadas, setAplicadas] = useState<{ n?: number; porEtapa: Record<string, number> }>({ porEtapa: {} });
  const [recarrega, setRecarrega] = useState(0);
  // a última saída de Release aplicada
  const [release, setRelease] = useState<{ n: number; licao: unknown }>();
  const depois = useRef<number | null>(null);
  // a identidade, além do número: se o registro encolhe, o servidor renumera a mesma linha
  const vistas = useRef(new Set<string>());
  const aplicadaEm = useRef(0);

  useEffect(() => {
    if (!ligado) return;
    let pedido: AbortController | undefined;
    const pede = async () => {
      pedido?.abort();
      const meu = (pedido = new AbortController());
      const tinha = depois.current;
      try {
        const r = await fetch(`/api/factories/fluxo/leve${tinha === null ? "" : `?depois=${tinha}`}`, { signal: meu.signal });
        if (!r.ok) return;
        const resposta = (await r.json()) as RespostaLeve;
        if (meu.signal.aborted || !Number.isInteger(resposta?.n)) return;
        depois.current = resposta.n;
        if (deveRecarregar(resposta, tinha ?? 0)) {
          vistas.current.clear();
          setFila([]);
          setRelease(undefined);
          setRecarrega((c) => c + 1);
          return;
        }
        const novas = planejaFila<PassagemLeve>(resposta.novas, tinha ?? 0).filter((p) => {
          const chave = JSON.stringify([p.tarefa, p.supervisor, p.passagem, p.evento]);
          if (vistas.current.has(chave)) return false;
          vistas.current.add(chave);
          return true;
        });
        if (novas.length) setFila((f) => [...f, ...novas]);
      } catch {
        // rede ou corpo que não é JSON: o pedido seguinte tenta de novo
      }
    };
    pede();
    const relogio = setInterval(pede, LEVE_MS);
    return () => {
      clearInterval(relogio);
      pedido?.abort();
    };
  }, [ligado]);

  useEffect(() => {
    const proxima = fila[0];
    if (!ligado || !proxima) return;
    const espera = setTimeout(() => {
      aplicadaEm.current = Date.now();
      setAplicadas((a) => ({ n: proxima.n, porEtapa: proxima.etapa ? { ...a.porEtapa, [proxima.etapa]: proxima.n } : a.porEtapa }));
      if (proxima.etapa === "release" && proxima.evento === "saida") setRelease({ n: proxima.n, licao: proxima.licao });
      setFila((f) => f.slice(1));
    }, Math.max(0, aplicadaEm.current + PASSO_MS - Date.now()));
    return () => clearTimeout(espera);
  }, [ligado, fila]);

  return { ...aplicadas, recarrega, release };
}

/** O fluxo da Factory ao vivo: as raias, as etapas com o que há em cada uma e a lista da etapa escolhida. Com `percurso`, mostra por onde a pergunta passou. */
export function Fluxo({ factory, percurso }: { factory?: string; percurso?: PercursoDoMapa }) {
  const passos = percurso?.passos ?? [];
  const soTeste = percurso?.soTeste ?? false;
  // respondida: a caixa da resposta é o "aqui" e o trecho até ela; só brilha a pergunta em andamento
  const respostaEm = percurso?.situacao === "respondida" ? percurso.respostaEm : null;
  const respondida = respostaEm !== null;
  const brilha = percurso?.situacao === "andando";
  // o desvio só existe no percurso e quando o registro prova pedido → plano; a resposta, quando a pergunta foi respondida
  const comDesvio = percurso && ligacaoProvada(passos, "pedido", "plano") ? [desvio] : [];
  const linhas = [...LINHAS, ...comDesvio, ...(respondida ? [TRECHO_RESPOSTA] : [])];
  const ultimo = passos.at(-1);
  const destino = respondida ? PARADAS.find((p) => p.id === "resposta") : PARADAS.find((p) => p.id === ultimo?.etapa);
  // com a ordem das etapas no percurso, é o giro: as nove etapas e os textos de giro
  const ordemDasEtapas = percurso?.etapas ?? ETAPAS_DO_PERCURSO;
  const doGiro = percurso?.etapas !== undefined;
  const estadoDe = (id: IdEtapa): EstadoNaEtapa | null => {
    const estado = estadoNaEtapa(passos, id, ordemDasEtapas);
    return respondida && estado === "aqui" ? "passou" : estado; // com resposta, a última etapa marcada já passou
  };
  const { escolha } = usePeriodo();
  const aoVivo = useLiveCalmo(AO_VIVO_MS);
  const [pausado, setPausado] = useState(false);
  // o percurso e o giro não têm ao vivo
  const passagens = usePassagens(!percurso && !pausado);
  const { data, falhou, tentar } = useBusca<RespostaFluxo>(`/api/factories/fluxo?${pedidoDoPeriodo(escolha)}${factory ? `&factory=${encodeURIComponent(factory)}` : ""}`, aoVivo + passagens.recarrega);
  const [recolhido, setRecolhido] = useState(false);
  const siglas = useSiglas();
  const [aberta, setAberta] = useState<IdEtapa | null>(null);
  const secao = useRef<HTMLElement>(null);
  const base = useId();
  const idLista = `${base}-lista`;

  useAntesDePintar(() => {
    if (percurso) return; // no percurso o mapa não recolhe: a escolha guardada não vale
    try {
      setRecolhido(localStorage.getItem(CHAVE_RECOLHIDO) === "1");
    } catch {
      // sem armazenamento: a escolha vale só na página
    }
  }, []);
  const recolhe = () => {
    setRecolhido(!recolhido);
    setAberta(null);
    try {
      localStorage.setItem(CHAVE_RECOLHIDO, recolhido ? "0" : "1");
    } catch {
      // sem armazenamento: a escolha vale só na página
    }
  };

  const ficha = (id: IdEtapa) => secao.current?.querySelector<HTMLButtonElement>(`[data-testid="fluxo-etapa-${id}"]`);
  const fechar = () => {
    if (aberta) ficha(aberta)?.focus();
    setAberta(null);
  };
  useEffect(() => {
    if (!aberta) return;
    const tecla = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      ficha(aberta)?.focus();
      setAberta(null);
    };
    document.addEventListener("keydown", tecla);
    return () => document.removeEventListener("keydown", tecla);
  }, [aberta]);

  const etapas = data?.etapas;
  // a lição sai do Release, corre pela seta e o número sobe na chegada. O `piso` vale até a conta (do mesmo pedido) confirmar
  const consulta = `${pedidoDoPeriodo(escolha)}&${factory ?? ""}&${passagens.recarrega}`;
  const [piso, setPiso] = useState<{ consulta: string; n: number }>();
  const [emTransito, setEmTransito] = useState(0);
  const chegada = useRef<(licao: string) => void>(() => {});
  chegada.current = (licao) => {
    const conta = etapas?.retorno;
    // sem número não há o que somar; a lição que a conta já lista não soma de novo
    if (!conta || conta.n === null || conta.itens.some((item) => item.texto === licao)) return;
    const n = conta.n;
    setPiso((p) => ({ consulta, n: Math.max(n, p?.consulta === consulta ? p.n : 0) + 1 }));
  };
  const transitos = useRef(new Set<ReturnType<typeof setTimeout>>());
  useEffect(() => {
    const licao = passagens.release?.licao;
    if (!ehIdDeLicao(licao)) return;
    setEmTransito((q) => q + 1);
    // sem limpeza aqui: a saída seguinte não pode cancelar a lição que ainda corre
    const relogio = setTimeout(() => {
      transitos.current.delete(relogio);
      setEmTransito((q) => q - 1);
      chegada.current(licao);
    }, DURACAO_MS);
    transitos.current.add(relogio);
  }, [passagens.release]);
  useEffect(() => () => transitos.current.forEach(clearTimeout), []);
  const retorno = etapas && piso?.consulta === consulta && etapas.retorno.n !== null ? { ...etapas.retorno, n: Math.max(etapas.retorno.n, piso.n) } : etapas?.retorno;
  // o que a última saída de Release disse, quando não foi uma lição
  const semLicao = !passagens.release || ehIdDeLicao(passagens.release.licao) ? null : passagens.release.licao === "nenhuma" ? "sem lição nova" : "sem dado";
  const [montado, setMontado] = useState(false);
  useEffect(() => setMontado(true), []);
  // o percurso e o giro não mostram tarefa viva; resposta sem `vivas` não acende nada
  const vivas = percurso ? [] : coresDasVivas((data as { vivas?: VivaDoFluxo[] } | undefined)?.vivas ?? []);
  const suspenso = useCartaoAberto();
  const cartoes = percurso ? [] : ((data as { cartoes?: CartaoDaTarefa[] } | undefined)?.cartoes ?? []);
  const cartoesDe = (daqui: { tarefa: number }[]) => cartoes.filter((c) => daqui.some((v) => v.tarefa === c.numero));
  const vivasDaTela = percurso ? [] : ((data as { vivas?: VivaDoFluxo[] } | undefined)?.vivas ?? []).filter((v) => v?.lugar);
  const quadro = (chave: string, lista: CartaoDaTarefa[]) =>
    suspenso.aberto?.chave === chave && lista.length > 0 && (
      <CartaoSuspenso ancora={suspenso.aberto.ancora} aoEntrar={suspenso.fica} aoSair={suspenso.sai}>
        {lista.map((c) => (
          <FluxoCartao key={c.numero} cartao={c} />
        ))}
      </CartaoSuspenso>
    );
  // a área de toque de cada seta que sai desta etapa: no canto da seta ou, na reta, no meio. Vem antes das caixas no DOM, que ficam por cima
  const toques = (de: IdEtapa) =>
    LINHAS.filter((l) => !l.tracejada && l.de === de && l.de !== "retorno").map((l) => {
      const lista = cartoesDe(vivasDaTela.filter((v) => naSeta(l.de, l.ate)(v) || naSeta(l.ate, l.de)(v)));
      if (lista.length === 0) return null;
      const p = l.pontos.split(" ").map((s) => s.split(",").map(Number) as [number, number]);
      const [x, y] = p.length > 2 ? p[1]! : [(p[0]![0] + p[1]![0]) / 2, (p[0]![1] + p[1]![1]) / 2];
      const chaveDaSeta = `seta:${l.de}-${l.ate}`;
      return (
        <Fragment key={chaveDaSeta}>
          <button
            type="button"
            tabIndex={0}
            data-testid="fluxo-seta-toque"
            data-de={l.de}
            data-ate={l.ate}
            aria-label={`${nomeDaEtapa(l.de)} → ${nomeDaEtapa(l.ate as IdEtapa)}`}
            aria-expanded={suspenso.aberto?.chave === chaveDaSeta}
            onClick={(e) => suspenso.abre(chaveDaSeta, e.currentTarget)}
            onPointerEnter={(e) => suspenso.abre(chaveDaSeta, e.currentTarget)}
            onPointerLeave={suspenso.sai}
            onFocus={(e) => suspenso.abre(chaveDaSeta, e.currentTarget)}
            onBlur={suspenso.sai}
            style={{ position: "absolute", left: horizontal(x), top: y, width: 24, height: 24, transform: "translate(-50%, -50%)", padding: 0, border: 0, borderRadius: 99, background: "transparent", cursor: "pointer" }}
          />
          {quadro(chaveDaSeta, lista)}
        </Fragment>
      );
    });
  // o balão anda só quando o MESMO registro muda de passo; na primeira pintura, ou com outro registro, ele só aparece
  const chave = percurso?.chave;
  const alvo = destino?.id;
  const antes = useRef<{ chave?: string; id: string; x: number; y: number } | null>(null);
  const voo = useRef<Animation[]>([]);
  useAntesDePintar(() => {
    const anterior = antes.current;
    voo.current.forEach((animacao) => animacao.cancel());
    voo.current = [];
    const balaoNaTela = secao.current?.querySelector<HTMLElement>('[data-testid="percurso-balao"]');
    if (!balaoNaTela || !destino) {
      antes.current = null;
      return;
    }
    const r = balaoNaTela.getBoundingClientRect();
    const agora = { x: r.left + window.scrollX, y: r.top + window.scrollY };
    antes.current = { chave, id: destino.id, ...agora };
    const reduzido = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;
    if (!anterior || anterior.chave !== chave || anterior.id === destino.id || reduzido) return;
    // o balão anima só por um trecho direto de/para (uma seta ou o desvio); sem ele, só muda de lugar. No celular o desvio não conta: a coluna passaria sobre as caixas
    const celular = getComputedStyle(balaoNaTela).position !== "absolute";
    const direto = linhas.filter((l) => l.de === anterior.id && l.ate === destino.id && !(celular && l === desvio));
    if (direto.length === 0) return;
    if (celular) {
      // no celular o balão está em pé, na ordem da lista: só anima o transform do lugar anterior ao novo
      const dx = anterior.x - agora.x;
      const dy = anterior.y - agora.y;
      voo.current = [balaoNaTela.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "none" }], { duration: DURACAO_MS, easing: "ease-in-out" })];
      return;
    }
    // no desenho, o balão percorre o trecho direto; as faíscas seguem o mesmo trajeto com atraso
    const de = PARADAS.find((p) => p.id === anterior.id);
    const ate = destino;
    const caminho = de ? trajeto(direto, de.id, ate.id) : [];
    const caixaDe = CAIXAS.find((c) => c.id === anterior.id);
    const caixaAte = CAIXAS.find((c) => c.id === ate.id);
    if (!de || !caixaDe || !caixaAte || caminho.length === 0) return;
    const largura = balaoNaTela.parentElement?.clientWidth ?? 0;
    // o balão sai do canto da caixa de origem, anda pela borda até a seta, segue a seta e anda pela borda do destino até o canto
    const pontos = trajetoDoBalao(caixaDe, caixaAte, caminho);
    // a posição de cada ponto, em px a partir do lugar de agora; o tempo de cada trecho segue o comprimento dele
    const rel = pontos.map(([x, y]) => [((x - ate.x1) * largura) / UNIDADE, y - ate.y]);
    const acumulado = [0];
    for (let i = 1; i < rel.length; i++) acumulado.push(acumulado[i - 1]! + Math.hypot(rel[i]![0]! - rel[i - 1]![0]!, rel[i]![1]! - rel[i - 1]![1]!));
    const total = acumulado.at(-1)!;
    if (total === 0) return;
    const quadros = rel.map(([dx, dy], i) => ({ translate: `${dx}px ${dy}px`, offset: acumulado[i]! / total }));
    const faiscas = [...(secao.current?.querySelectorAll<HTMLElement>(".fluxo-faisca") ?? [])];
    voo.current = [
      balaoNaTela.animate(quadros, { duration: DURACAO_MS, easing: "linear" }),
      ...faiscas.map((faisca, k) =>
        faisca.animate(
          quadros.map((q, i) => ({ ...q, opacity: i === 0 || i === quadros.length - 1 ? 0 : 1 })),
          { duration: DURACAO_MS, delay: ATRASO_FAISCA_MS * (k + 1), fill: "both", easing: "linear" },
        ),
      ),
    ];
  }, [chave, alvo, !!etapas]); // com o desenho chegando, o efeito roda de novo e guarda onde o balão está
  useEffect(() => () => voo.current.forEach((animacao) => animacao.cancel()), []);

  const botao = (id: IdEtapa) => ({
    type: "button" as const,
    "data-testid": `fluxo-etapa-${id}`,
    "aria-expanded": aberta === id,
    "aria-controls": idLista,
    onClick: () => setAberta(aberta === id ? null : id),
  });
  const nomeDaEtapa = (id: IdEtapa) => t(FICHAS.find((f) => f.id === id)?.nome ?? "Lições");
  // no celular o percurso fica em pé: a ordem põe cada ligação e o balão logo depois da sua caixa (só no percurso)
  /** A posição da peça na coluna do mapa em pé. */
  const ordem = (n: number): CSSProperties => ({ order: n }); // só vale com o mapa em pé (celular); no desenho as peças são absolutas

  let desenho;
  if (!etapas) {
    desenho = falhou ? (
      <Estado tipo="erro" acao={{ rotulo: t("Tentar de novo"), onClick: tentar }} />
    ) : (
      <p role="status" className="fluxo-carregando">
        {t("Carregando")}
      </p>
    );
  } else {
    desenho = (
      <>
        <div className="fluxo-rola">
          <div className="fluxo-palco">
            {RAIAS.map((r) => (
              <div key={r.cor} className="fluxo-faixa" style={{ ...cor(r.cor), top: r.y }}>
                <b>
                  <Icone nome={r.icone} />
                  {t(r.nome)}
                </b>
                <small>{t(r.sub)}</small>
              </div>
            ))}
            <Linhas base={base} linhas={linhas} passos={percurso && passos} respondida={respondida} vivas={vivas} licao={emTransito > 0} />
            {FICHAS.map((f, i) => {
              const estado = estadoDe(f.id);
              // o brilho é da ficha em que a pergunta está, e só enquanto anda
              const brilho = brilha && estado === "aqui";
              const acesas = vivas.filter((v) => v.lugar.tipo === "etapa" && v.lugar.etapa === f.id);
              // a faixa da caixa com tarefa viva é o fundo dela: o miolo (.fluxo-papel) cobre o meio
              const fundoDaFaixa = acesas.length ? { backgroundImage: mistura(acesas) } : {};
              const lista = cartoesDe(vivasDaTela.filter((v) => v.lugar.tipo === "etapa" && v.lugar.etapa === f.id));
              const chaveDaEtapa = `etapa:${f.id}`;
              return (
                <Fragment key={f.id}>
                {toques(f.id)}
                <button
                  {...botao(f.id)}
                  // no toque o clique abre a lista, como antes; o cartão é do mouse e do foco pelo teclado
                  onPointerEnter={(e) => lista.length > 0 && e.pointerType !== "touch" && suspenso.abre(chaveDaEtapa, e.currentTarget)}
                  onPointerLeave={suspenso.sai}
                  onFocus={(e) => lista.length > 0 && e.currentTarget.matches(":focus-visible") && suspenso.abre(chaveDaEtapa, e.currentTarget)}
                  onBlur={suspenso.sai}
                  data-percurso={estado === "aqui" || estado === "passou" ? estado : undefined}
                  data-brilha={brilho ? "sim" : undefined}
                  data-viva={acesas.length || undefined}
                  data-ultima={passagens.porEtapa[f.id]}
                  data-cores={acesas.length ? unicas(acesas).join(",") : undefined}
                  className={f.cheia ? "fluxo-no fluxo-cheio" : "fluxo-no"}
                  style={{ ...cor(f.cor), left: horizontal(f.x0), width: largura(f.x0, f.x1), top: f.y, ...ordem(ORDEM * i), ...fundoDaFaixa }}
                >
                  {brilho && <span className="anel" data-gira aria-hidden="true"><span /></span>}
                  {acesas.length > 0 && <Brilho acesas={acesas} cheia={f.cheia} />}
                  <strong>
                    <Icone nome={f.icone} />
                    {t(f.nome)}
                  </strong>
                  <span className="fluxo-sub">{t(doGiro && f.subGiro ? f.subGiro : f.sub)}</span>
                  {!soTeste && <Numero etapa={etapas[f.id]} unidade={f.unidade} />}
                  {estado && <Marca estado={estado} passagem={passos.findIndex((p) => p.etapa === f.id) + 1} giro={doGiro} />}
                </button>
                {quadro(chaveDaEtapa, lista)}
                </Fragment>
              );
            })}
            {/* a resposta: a caixa na raia Humano, acima de Implementa; no celular, logo abaixo dela */}
            {respostaEm && (
              <div
                data-testid="percurso-respondida"
                data-percurso="aqui"
                className="percurso-respondida"
                style={{ left: horizontal(RESPOSTA.x0), width: largura(RESPOSTA.x0, RESPOSTA.x1), top: RESPOSTA.y, ...ordem(ORDEM * IMPLEMENTA + 4) }}
              >
                <strong>{t("Respondida")}</strong>
                <span>{horaDeSaoPaulo(respostaEm)}</span>
              </div>
            )}
            {/* o traço entre caixas vizinhas, que no celular liga as fichas em pé; a ordem de cada um sai da ficha de cima */}
            {percurso &&
              FICHAS.slice(0, -1).map((f, i) => {
                // com a resposta, o traço de Implementa para Verifica não aparece: fica um só, de Implementa até a caixa da resposta
                if (respondida && f.id === "implementa") return null;
                return (
                  <span
                    key={`ligacao-${f.id}`}
                    data-testid="percurso-ligacao"
                    data-provado={ligacaoProvada(passos, f.id, FICHAS[i + 1]!.id) ? "sim" : "nao"}
                    aria-hidden="true"
                    className="fluxo-ligacao"
                    style={ordem(ORDEM * i + 2)}
                  />
                );
              })}
            {respondida && (
              <span
                data-testid="percurso-ligacao"
                data-provado={ligacaoProvada(passos, "implementa", "resposta", true) ? "sim" : "nao"}
                aria-hidden="true"
                className="fluxo-ligacao"
                style={ordem(ORDEM * IMPLEMENTA + 3)}
              />
            )}
            <span className="fluxo-portao" style={{ left: horizontal(490), ...ordem(ORDEM * 2 - 1) }}>
              {t(doGiro ? "Gate 1 automático" : "Gate humano 1")}
            </span>
            {/* encostado à direita: o texto traduzido não passa da borda */}
            <span className="fluxo-portao" style={{ right: 0, ...ordem(ORDEM * 7 - 1) }}>
              {t(doGiro ? "Gate 2 automático" : "Gate humano 2")}
            </span>
            <span className="fluxo-selo" style={{ left: horizontal(985), top: 294, ...ordem(ORDEM * 6 + 1) }}>
              {t("risco: sem dado")}
            </span>
            <div data-testid="fluxo-roda" className="fluxo-roda" style={{ left: horizontal(351), width: largura(351, 1103), top: 330, ...ordem(ORDEM * FICHAS.length + 1) }}>
              <i>{t("Roda em")}</i>
              {RODA.map(([nome, texto]) => (
                <div key={nome}>
                  <strong>{t(nome)}</strong>
                  <span>{t(texto)}</span>
                </div>
              ))}
            </div>
            <button {...botao("retorno")} data-ultima={passagens.porEtapa.retorno} className="fluxo-volta" style={{ left: horizontal(674), top: 401, ...ordem(ORDEM * FICHAS.length) }}>
              {t("O que falhou e o que custou volta como ajuste de skill e de pipeline")}
              {!soTeste &&
                (!percurso && retorno!.n === 0 ? (
                  <span className="fluxo-num">
                    <span data-testid="fluxo-numero">{t("sem lição nova")}</span>
                  </span>
                ) : (
                  <Numero etapa={retorno!} unidade={["lição nova", "lições novas"]} />
                ))}
              {/* com zero, o "sem lição nova" já está escrito */}
              {!percurso && semLicao && !(semLicao === "sem lição nova" && retorno!.n === 0) && ` · ${t(semLicao)}`}
            </button>
            {/* as faíscas vêm antes do balão: o balão fica por cima delas; ficam invisíveis fora do trajeto */}
            {destino && [1, 2, 3].map((k) => <span key={k} className={`fluxo-faisca fluxo-faisca-${k}`} aria-hidden="true" style={{ left: horizontal(destino.x1), top: destino.y }} />)}
            {destino && (
              // encostado no canto de cima à direita da própria ficha: não sobe para o título nem sai do mapa
              <span
                data-testid="percurso-balao"
                data-etapa={destino.id}
                aria-hidden="true"
                className="fluxo-balao"
                style={{ left: horizontal(destino.x1), top: destino.y, ...ordem(destino.ordem) }}
              >
                ?
              </span>
            )}
          </div>
        </div>
        <div className="fluxo-pe">
          <p data-testid="fluxo-frase" className="fluxo-frase">
            <s>{t("Sem o retorno, é só um pipeline.")}</s> <em>{t("Com ele, é uma fábrica.")}</em>
          </p>
          <div data-testid="fluxo-resumo">
            <small>{t("O fluxo · spec → plano → execução → gate → evidência")}</small>
            <span>
              {t("Vários pedidos rodam em paralelo.")} {t("Nenhum chega no merge sem evidência.")}
            </span>
          </div>
        </div>
      </>
    );
  }

  return (
    <section ref={secao} data-testid="fluxo" data-pausado={pausado ? "sim" : undefined} data-passagem={passagens.n} className={percurso ? `fluxo fluxo-percurso${soTeste ? " fluxo-so-teste" : ""}` : "fluxo"} aria-label={t("Fluxo da Factory")}>
      <p data-testid="fluxo-olho" className="fluxo-olho">
        {t("A fábrica · o fluxo, em alto nível")}
      </p>
      <div className="fluxo-cab">
        <h2>
          {t("Humano")} <span>{t("nas pontas")}</span>. {t("Agentes")} <span>{t("no meio")}</span>.
        </h2>
        {!percurso && (
          <button type="button" className="fluxo-recolhe" aria-expanded={!recolhido} onClick={recolhe}>
            {t(recolhido ? "Mostrar fluxo" : "Recolher fluxo")}
          </button>
        )}
      </div>
      {montado && <LePausa aoMudar={setPausado} />}
      {!recolhido && desenho}
      <div id={idLista} data-testid="fluxo-lista" className="fluxo-lista" hidden={!aberta || !etapas || recolhido}>
        {aberta && etapas && (
          <Lista
            key={aberta}
            id={aberta}
            nome={nomeDaEtapa(aberta)}
            etapa={etapas[aberta]}
            fechar={fechar}
            siglas={siglas}
            percurso={percurso && { passo: passos.find((p) => p.etapa === aberta) ?? null, soTeste, etapas: ordemDasEtapas, giro: doGiro }}
          />
        )}
      </div>
    </section>
  );
}
