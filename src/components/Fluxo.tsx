"use client";
import { useEffect, useId, useLayoutEffect, useRef, useState, type ComponentProps, type CSSProperties } from "react";
import { t, type Chave } from "@/lib/idioma";
import type { Etapa, IdEtapa, RespostaFluxo } from "@/lib/fluxo";
import { balaoAnda, estadoNaEtapa, ETAPAS_DO_PERCURSO, horaDeSaoPaulo, ligacaoProvada, type EstadoNaEtapa, type PassoDaPergunta } from "@/lib/percurso";
import { useBusca, useLiveCalmo } from "./data";
import { Estado } from "./Estado";
import { dataCurta, int } from "./format";
import { pedidoDoPeriodo, usePeriodo } from "./FactoryNoTopo";
import { Sigla, useSiglas, type Chaves } from "./Sigla";
import "./fluxo.css";

const AO_VIVO_MS = 15_000;
const CHAVE_RECOLHIDO = "obs-fluxo-recolhido";
const PARTE = 10;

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
  unidade?: [Chave, Chave];
}

// x nas unidades da imagem original (53 a 1292); y em px
const FICHAS: Ficha[] = [
  { id: "pedido", cor: "humano", x0: 247, x1: 391, y: 13, cheia: true, icone: "pessoa", nome: "Pedido", sub: "o quê e por quê", unidade: ["planejada", "planejadas"] },
  { id: "spec", cor: "agente", x0: 351, x1: 509, y: 116, icone: "folha", nome: "Spec", sub: "rascunha e pergunta", unidade: ["spec em análise", "specs em análise"] },
  { id: "aprova", cor: "humano", x0: 479, x1: 640, y: 13, icone: "visto", nome: "Aprova a spec", sub: "humano decide", unidade: ["esperando", "esperando"] },
  { id: "plano", cor: "agente", x0: 630, x1: 748, y: 116, icone: "lista", nome: "Plano", sub: "em passos" },
  { id: "implementa", cor: "agente", x0: 770, x1: 920, y: 116, icone: "codigo", nome: "Implementa", sub: "com o acesso dado", unidade: ["tarefa no laço", "tarefas no laço"] },
  { id: "verifica", cor: "agente", x0: 941, x1: 1067, y: 116, icone: "visto", nome: "Verifica", sub: "ponta a ponta", unidade: ["conferindo", "conferindo"] },
  { id: "evidencia", cor: "gate", x0: 905, x1: 1103, y: 220, icone: "escudo", nome: "Evidência", sub: "testes · juiz · risco do PR", unidade: ["tarefa em teste", "tarefas em teste"] },
  { id: "pr", cor: "humano", x0: 1120, x1: 1292, y: 13, icone: "pessoa", nome: "Pull request", sub: "decide com a evidência", unidade: ["entregando", "entregando"] },
  { id: "release", cor: "gate", x0: 1139, x1: 1292, y: 324, cheia: true, icone: "foguete", nome: "Release", sub: "fim do cycle time", unidade: ["no período", "no período"] },
];

/** Um trecho: a cor, os pontos "x,y", tracejada (e sem seta), e a etapa de origem e a de destino (sem destino: vai para a roda). */
interface Trecho {
  cor: Cor;
  pontos: string;
  tracejada?: boolean;
  de: IdEtapa;
  ate?: IdEtapa;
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

const RODA: [Chave, Chave][] = [
  ["Ambiente", "nuvem ou compute próprio"],
  ["Acesso", "secrets · MCPs · skills"],
  ["Pipeline", "as etapas, em código"],
  ["Medidores", "custo e nota"],
];

const horizontal = (x: number) => `${((x - 53) * 100) / 1239}%`;
const largura = (de: number, ate: number) => `${((ate - de) * 100) / 1239}%`;

/** Trechos retos em % (x) e px (y): a seta não se deforma quando a largura muda. Com `passos`, cada trecho diz se o percurso o prova (`data-provado`). */
function Linhas({ base, passos }: { base: string; passos?: PassoDaPergunta[] }) {
  return (
    <svg className="fluxo-linhas" width="100%" height="100%" aria-hidden="true" focusable="false">
      <defs>
        {(["humano", "agente", "gate"] as const).map((c) => (
          <marker key={c} id={`${base}-${c}`} markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto" markerUnits="userSpaceOnUse">
            <path d="m0 0 8 4-8 4z" style={{ fill: `var(--fluxo-${c})` }} />
          </marker>
        ))}
      </defs>
      {LINHAS.map(({ cor: c, pontos, tracejada, de, ate }) => {
        const p = pontos.split(" ").map((s) => s.split(",").map(Number) as [number, number]);
        const provado = passos && (ligacaoProvada(passos, de, ate) ? "sim" : "nao");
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

/** A marca do percurso na ficha: o número da passagem onde a pergunta passou (sem ✓, que lê como aprovação), "Pergunta aqui" no último marco, "sem registro" na etapa pulada. */
function Marca({ estado, passagem }: { estado: EstadoNaEtapa; passagem: number }) {
  if (estado === "pulada") return <span className="fluxo-percurso-marca fluxo-sem">{t("pulada: sem registro")}</span>;
  return (
    <span className="fluxo-percurso-marca">
      <span className="fluxo-passagem" data-passagem={passagem}>
        {passagem}
      </span>
      {estado === "aqui" && ` ${t("Pergunta aqui")}`}
    </span>
  );
}

/** A lista de uma etapa, em partes de dez. No percurso, a hora em que a pergunta passou por ela; em "Só este teste", só isso. */
function Lista({ id, nome, etapa, fechar, siglas, percurso }: { siglas: Chaves; id: IdEtapa; nome: string; etapa: Etapa; fechar: () => void; percurso?: { passo: PassoDaPergunta | null; soTeste: boolean } }) {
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
      {percurso && (percurso.passo || (ETAPAS_DO_PERCURSO as readonly string[]).includes(id)) && (
        <p>{percurso.passo ? t("Passou às {hora}", { hora: horaDeSaoPaulo(percurso.passo.hora) }) : t("sem registro nesta pergunta")}</p>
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

/** A faixa do SUPERVISOR: o botão que abre a lista e, ao lado, cada tarefa que está com ele, como link para a página dela. Os links ficam fora do botão. */
export function FaixaSupervisor({ etapa, siglas, botao }: { etapa: Etapa; siglas: Chaves; botao: ComponentProps<"button"> }) {
  return (
    <div className="fluxo-supervisor">
      <button {...botao} className="fluxo-supervisor-abre">
        <strong>{t("Com o SUPERVISOR")}</strong>
        <span className="fluxo-sub">{t("em andamento, sem passo gravado que diga a fase")}</span>
        <Numero etapa={etapa} unidade={["tarefa", "tarefas"]} />
      </button>
      {etapa.itens.map((item, i) => {
        if (!item.href) return null;
        const numero = item.href.match(/^\/tarefas\/(\d+)/)?.[1];
        const texto = numero ? (siglas[numero] ?? numero) : item.texto;
        const rotulo = `${texto}: ${item.texto}`;
        return (
          <a key={i} className="fluxo-supervisor-tarefa" href={item.href} aria-label={rotulo} title={rotulo}>
            {texto}
          </a>
        );
      })}
    </div>
  );
}

/** O fluxo da Factory ao vivo: as raias, as etapas com o que há em cada uma e a lista da etapa escolhida. Com `percurso`, mostra por onde a pergunta passou. */
export function Fluxo({ factory, percurso }: { factory?: string; percurso?: { passos: PassoDaPergunta[]; soTeste: boolean } }) {
  const passos = percurso?.passos ?? [];
  const soTeste = percurso?.soTeste ?? false;
  const { escolha } = usePeriodo();
  const aoVivo = useLiveCalmo(AO_VIVO_MS);
  const { data, falhou, tentar } = useBusca<RespostaFluxo>(`/api/factories/fluxo?${pedidoDoPeriodo(escolha)}${factory ? `&factory=${encodeURIComponent(factory)}` : ""}`, aoVivo);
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
  // o balão fica na ficha do último marco
  const ultimo = passos.at(-1);
  const balao = ultimo && FICHAS.find((f) => f.id === ultimo.etapa);
  const botao = (id: IdEtapa) => ({
    type: "button" as const,
    "data-testid": `fluxo-etapa-${id}`,
    "aria-expanded": aberta === id,
    "aria-controls": idLista,
    onClick: () => setAberta(aberta === id ? null : id),
  });
  const nomeDaEtapa = (id: IdEtapa) => t(id === "supervisor" ? "Com o SUPERVISOR" : (FICHAS.find((f) => f.id === id)?.nome ?? "Lições"));
  // no celular o percurso fica em pé: a ordem põe cada ligação e o balão logo depois da sua caixa (só no percurso)
  const ordem = (n: number): CSSProperties => (percurso ? { order: n } : {});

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
        {/* a tarefa em andamento sem passo que diga a fase: fica fora do mapa, entre o cabeçalho e ele */}
        {!percurso && (
          <FaixaSupervisor etapa={etapas.supervisor} siglas={siglas} botao={botao("supervisor")} />
        )}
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
            <Linhas base={base} passos={percurso && passos} />
            {FICHAS.map((f, i) => {
              const estado = estadoNaEtapa(passos, f.id);
              return (
                <button
                  key={f.id}
                  {...botao(f.id)}
                  data-percurso={estado === "aqui" || estado === "passou" ? estado : undefined}
                  className={f.cheia ? "fluxo-no fluxo-cheio" : "fluxo-no"}
                  style={{ ...cor(f.cor), left: horizontal(f.x0), width: largura(f.x0, f.x1), top: f.y, ...ordem(3 * i) }}
                >
                  <strong>
                    <Icone nome={f.icone} />
                    {t(f.nome)}
                  </strong>
                  <span className="fluxo-sub">{t(f.sub)}</span>
                  {!soTeste && <Numero etapa={etapas[f.id]} unidade={f.unidade} />}
                  {estado && <Marca estado={estado} passagem={passos.findIndex((p) => p.etapa === f.id) + 1} />}
                </button>
              );
            })}
            {/* o traço entre caixas vizinhas, que no celular liga as fichas em pé; a ordem de cada um sai da ficha de cima */}
            {percurso &&
              FICHAS.slice(0, -1).map((f, i) => (
                <span
                  key={`ligacao-${f.id}`}
                  data-testid="percurso-ligacao"
                  data-provado={ligacaoProvada(passos, f.id, FICHAS[i + 1]!.id) ? "sim" : "nao"}
                  aria-hidden="true"
                  className="fluxo-ligacao"
                  style={ordem(3 * i + 2)}
                />
              ))}
            <span className="fluxo-portao" style={{ left: horizontal(490) }}>
              {t("Gate humano 1")}
            </span>
            {/* encostado à direita: o texto traduzido não passa da borda */}
            <span className="fluxo-portao" style={{ right: 0 }}>
              {t("Gate humano 2")}
            </span>
            <span className="fluxo-selo" style={{ left: horizontal(985), top: 294 }}>
              {t("risco: sem dado")}
            </span>
            <div data-testid="fluxo-roda" className="fluxo-roda" style={{ left: horizontal(351), width: largura(351, 1103), top: 330 }}>
              <i>{t("Roda em")}</i>
              {RODA.map(([nome, texto]) => (
                <div key={nome}>
                  <strong>{t(nome)}</strong>
                  <span>{t(texto)}</span>
                </div>
              ))}
            </div>
            <button {...botao("retorno")} className="fluxo-volta" style={{ left: horizontal(674), top: 401, ...ordem(3 * FICHAS.length) }}>
              {t("O que falhou e o que custou volta como ajuste de skill e de pipeline")}
              {!soTeste && <Numero etapa={etapas.retorno} unidade={["lição nova", "lições novas"]} />}
            </button>
            {balao && (
              // encostado no canto de cima à direita da própria ficha: não sobe para o título nem sai do mapa
              <span
                data-testid="percurso-balao"
                data-etapa={balao.id}
                data-anda={balaoAnda(passos) ? "sim" : "nao"}
                aria-hidden="true"
                className="fluxo-balao"
                style={{ left: horizontal(balao.x1), top: balao.y, ...ordem(3 * FICHAS.indexOf(balao) + 1) }}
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
    <section ref={secao} data-testid="fluxo" className={percurso ? `fluxo fluxo-percurso${soTeste ? " fluxo-so-teste" : ""}` : "fluxo"} aria-label={t("Fluxo da Factory")}>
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
            percurso={percurso && { passo: passos.find((p) => p.etapa === aberta) ?? null, soTeste }}
          />
        )}
      </div>
    </section>
  );
}
