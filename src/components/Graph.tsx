"use client";
import { ComparacaoDoGrupo } from "./ComparacaoDoGrupo";
import "@xyflow/react/dist/style.css";
import { BaseEdge, getSmoothStepPath, MarkerType, Position, ReactFlow, useViewportStore, type Edge, type EdgeProps, type ReactFlowInstance } from "@xyflow/react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { alturaEstreita, cantoLivre, CARD_W, foraDaVista, LARGURA_ESTREITA, layoutGraph, openView, porFileiraDaJanela, reenquadra, sobrepoe } from "@/lib/graph-layout";
import { caixaDaTarefa, type LugarLegenda } from "@/lib/tarefa-cabe";
import { esforcoTexto } from "@/lib/esforco";
import { catalogoNaTela, classeDaAbertura, especialistaRotulo, rotuloPapel, tipoDoJuiz, tiposDoGrupo } from "@/lib/papel";
import { rotuloNaTela } from "@/lib/nome-da-execucao";
import { comHora, tituloDoNo } from "@/lib/titulo";
import { estadoDaCaixa, giram, vereditoTexto } from "@/lib/caixa";
import { ICONE_ESTADO } from "@/lib/estado";
import { t, traduz, type Chave } from "@/lib/idioma";
import { juntaTentativas, passoDaAba, pilha, type Juntada, type Trabalho } from "@/lib/tentativas";
import type { PassoDaTela } from "@/lib/agora-texto";
import { ConteudoFila, LinhaDaFila } from "./Agora";
import { useIdioma } from "./Idioma";
import { AlternarContexto, Anteriores, Desaninhar, Faixa, ListaContexto, ListaTentativas, motivoCurto, useLista } from "./Tentativas";
import type { ListedRun, runTree } from "@/server/metrics";
import { withSubtree } from "./AgentCard";
import { Balao } from "./Balao";
import type { Abrir } from "./Detail";
import { Estado } from "./Estado";
import { useBusca } from "./data";
import { contagem, firstLine, int, modeloCurto, usd } from "./format";
import { Num } from "./Provenance";
import { abre } from "./openable";
import { Spans } from "./Spans";
import { usePausa } from "./giro";
import { useCaminho } from "./Caminho";
import { BaixarImagem } from "./BaixarImagem";
import { dadosDaJanela, dadosDoTempo, janelaDoGrupo, linhaAcima, type Foto, type Rotulo } from "./foto";

// o nome de cada tipo é o aria-label da aresta e o texto da legenda; o traço é o mesmo na aresta e na legenda
const NOME = { spawn: "delegou", retorno: "retorno", evaluation: "avaliação", handoff: "passou a tarefa", participated: "participou" } satisfies Record<string, Chave>;
const TRACO = { spawn: "none", retorno: "6 4", evaluation: "2 3", handoff: "10 3 2 3", participated: "1 4" };
type Tipo = keyof typeof NOME;
export const STATE = { done: "concluído", failed: "falhou", running: "em andamento", idle: "ocioso", "sem-sinal": "Sem sinal", unknown: "desconhecido" } satisfies Record<string, Chave>;
// a face mostra o estado com ícone e texto: a cor não é o único canal
export const ICONE = { done: "✓", failed: "✕", running: "▶", idle: "○", "sem-sinal": "?", unknown: "?" };
// o motivo aparece embaixo da caixa só nestes estados (os que não afirmam sucesso nem andamento)
const MOTIVO_NA_CAIXA = new Set(["falhou", "sem-resultado", "sem-sinal"]);
/** O custo com a marca do que falta preço; sem custo, "equivalente não registrado". */
const cost = (m: { nanoUsd: number | null; missing: number }) => (m.nanoUsd === null ? t("equivalente não registrado") : usd(m.nanoUsd, m.missing));
// ponta em px fixos: não cresce com o traço grosso da aresta ativa
const SETA = { type: MarkerType.ArrowClosed, width: 32, height: 32, color: "var(--muted)", markerUnits: "userSpaceOnUse" };
// retornos que chegam ao mesmo pai, cada um num ponto próprio
const RETORNOS = [40, -40, 64, -64, 88, -88, 104, -104];
const NENHUM: ReadonlySet<number> = new Set();

// delegação: ida cheia (com o rótulo) e retorno tracejado, do topo do filho à base do pai, ao lado da ida
/** A ligação de delegação: ida cheia do criador ao criado e retorno tracejado ao lado. */
function Criacao({ sourceX, sourceY, targetX, targetY, markerEnd, style, data }: EdgeProps) {
  const dx = data!.dx as number;
  const [ida] = getSmoothStepPath({ sourceX, sourceY, targetX, targetY, sourcePosition: Position.Bottom, targetPosition: Position.Top });
  const [volta] = getSmoothStepPath({ sourceX: targetX + dx, sourceY: targetY, targetX: sourceX + dx, targetY: sourceY + 2, sourcePosition: Position.Top, targetPosition: Position.Bottom });
  return (
    <>
      <BaseEdge path={ida} markerEnd={markerEnd} style={style} />
      {data!.atual ? (
        <path className="tent-volta" d={volta} markerEnd={markerEnd} style={{ strokeDasharray: TRACO.retorno }} />
      ) : (
        <BaseEdge path={volta} markerEnd={markerEnd} style={{ strokeDasharray: TRACO.retorno }} />
      )}
    </>
  );
}
const EDGE_TYPES = { criacao: Criacao };

const AVISO = { w: 232, h: 24 };
// filho do <ReactFlow>: o seletor devolve texto ("10|alto-dir"), então só desenha de novo quando a conta ou o canto mudam
/** Avisa quantos cartões estão fora da área visível, no canto livre; sem cartão fora ou sem medida, nada aparece. */
function ForaDaVista({ cartoes }: { cartoes: { x: number; y: number; w: number; h: number }[] }) {
  useIdioma();
  const [n, canto] = useViewportStore((s) => {
    // sem medida ainda não há o que afirmar
    if (cartoes.some((c) => !c.h)) return "0|alto-dir";
    const [x, y, zoom] = s.transform;
    const vista = { x, y, zoom, width: s.width, height: s.height };
    return `${foraDaVista(cartoes, vista)}|${cantoLivre(cartoes, vista, AVISO)}`;
  }).split("|");
  if (n === "0") return null;
  return (
    <p className="graph-fora" data-canto={canto}>
      {n === "1" ? t("Mais 1 cartão: arraste o desenho") : t("Mais {n} cartões: arraste o desenho", { n: Number(n) })}
    </p>
  );
}

type Posicoes = Map<number, { x: number; y: number }>;
type Linha = { id: number; externalId: string; titulo: string; estado: string; nivel: number; trabalho: Trabalho };
/** Diz se todos os nós já têm altura medida. */
const medido = (nodes: { id: number }[], heights: Map<number, number>) => nodes.every((n) => heights.get(n.id));
// depois da primeira medição completa, o mesmo conjunto de nós fica onde está, salvo se passar a se sobrepor
/** Mantém as posições anteriores quando os nós são os mesmos e nada passa a se sobrepor. */
function manter<N extends { id: number; x: number; y: number }>(nodes: N[], fixas: Posicoes | null, heights: Map<number, number>): N[] {
  if (!fixas || fixas.size !== nodes.length || !nodes.every((n) => fixas.has(n.id))) return nodes;
  const mantidos = nodes.map((n) => ({ ...n, ...fixas.get(n.id)! }));
  return sobrepoe(mantidos, heights) ? nodes : mantidos;
}
/** Diz se as alturas medidas não mudaram. */
const mesmasAlturas = (a: Map<number, number>, b: Map<number, number>) => a.size === b.size && [...b].every(([id, h]) => a.get(id) === h);

export type Arv = ReturnType<typeof runTree>;
export type No = Arv["nodes"][number];
type Item<N extends No> = N & { grupo: N[] | null; chave: string; fila?: PassoDaTela };

// mais de 4 irmãos do mesmo papel (workers: mesmo criador; juízes: a fileira deles) viram um nó só, que nunca expande no grafo:
// o clique abre a lista dele no painel de detalhe. O id do grupo é negativo, para não colidir com o de um agente.
/** Junta num nó só os grupos de mais de 4 irmãos do mesmo papel (com `recolhidos`, só os de juízes e os recolhidos) e esconde o que eles delegaram; devolve também os contêineres recolhíveis. */
export function agrupar<N extends No>(tree: { root: number; nodes: N[]; edges: Arv["edges"] }, recolhidos?: ReadonlySet<string>) {
  const spawns = tree.edges.filter((e) => e.kind === "spawn");
  const criador = new Map<number, number>();
  for (const e of spawns) if (!criador.has(e.to)) criador.set(e.to, e.from);
  const irmaos = new Map<string, N[]>();
  for (const n of tree.nodes) {
    // tentativa desaninhada não entra em grupo: recolher os WORKERS não a esconde
    if ("ordem" in n) continue;
    const pai = n.role === "judge" ? "juizes" : criador.get(n.id);
    if (pai === undefined || n.id === tree.root) continue;
    const chave = `${pai}:${n.papel}`;
    irmaos.set(chave, [...(irmaos.get(chave) ?? []), n]);
  }
  const grandes = [...irmaos].filter(([, m]) => m.length > 4);
  // com `recolhidos`, só juízes e workers recolhidos viram grupo; os outros workers ficam soltos num contêiner
  const fechados = recolhidos ? grandes.filter(([chave, m]) => m[0]!.role === "judge" || recolhidos.has(chave)) : grandes;
  const contêineres = recolhidos ? grandes.filter(([, m]) => m[0]!.role !== "judge").map(([chave, m]) => ({ chave, n: m.length, aberto: !recolhidos.has(chave) })) : [];
  const grupoDe = new Map(fechados.flatMap(([, m]) => m.map((n) => [n.id, -m[0]!.id] as const)));
  // some quem está num grupo e tudo o que ele delegou (um Set cresce enquanto é percorrido)
  const ocultos = new Set(grupoDe.keys());
  for (const id of ocultos) for (const e of spawns) if (e.from === id && e.to !== tree.root) ocultos.add(e.to);
  const grupos: Item<N>[] = fechados
    .filter(([, m]) => m[0]!.role === "judge" || !ocultos.has(criador.get(m[0]!.id)!))
    .map(([chave, m]): Item<N> => ({ ...m[0]!, id: -m[0]!.id, externalId: `grupo-${m[0]!.externalId}`, status: m.some((n) => n.status === "running") ? "running" : m[0]!.status, grupo: m, chave }));
  const items: Item<N>[] = [...tree.nodes.filter((n) => !ocultos.has(n.id)).map((n) => ({ ...n, grupo: null, chave: "" })), ...grupos];
  const presentes = new Set(items.map((n) => n.id));
  const edges = new Map<string, Arv["edges"][number]>();
  for (const e of tree.edges) {
    const [from, to] = [grupoDe.get(e.from) ?? e.from, grupoDe.get(e.to) ?? e.to];
    if (from !== to && presentes.has(from) && presentes.has(to)) edges.set(`${from}>${to}:${e.kind}`, { ...e, from, to });
  }
  return { items, edges: [...edges.values()], contêineres };
}

/** Título e custo de um grupo; juízes levam os vereditos, e membro sem preço conta como sem dado, nunca zero. */
function resumo(membros: No[]) {
  const comPreco = membros.filter((n) => n.own.nanoUsd !== null);
  // membro sem preço conta como "sem dado", nunca como zero
  const semDado = membros.reduce((s, n) => s + (n.own.nanoUsd === null ? Math.max(1, n.own.missing) : n.own.missing), 0);
  const custo = usd(comPreco.length ? comPreco.reduce((s, n) => s + n.own.nanoUsd!, 0) : null, semDado);
  if (membros[0]!.role !== "judge") {
    // membro de grupo nunca é a raiz: além de sub-worker e executor, o que sobra é worker
    const { papel } = membros[0]!;
    // executor conta como WORKER
    return { titulo: t(papel === "sub-worker" ? "{n} SUB-WORKERS" : "{n} WORKERS", { n: membros.length }), custo };
  }
  const vereditos = new Map<ReturnType<typeof vereditoTexto>, number>();
  for (const n of membros) {
    const v = vereditoTexto(n.judgment?.verdict);
    vereditos.set(v, (vereditos.get(v) ?? 0) + 1);
  }
  // cada contagem é uma frase inteira da tabela: "6 aceitos · 2 refutados"
  const CONTA: Record<ReturnType<typeof vereditoTexto>, [um: Chave, varios: Chave]> = {
    aceito: ["1 aceito", "{n} aceitos"],
    refutado: ["1 refutado", "{n} refutados"],
    "sem veredito": ["{n} sem veredito", "{n} sem veredito"],
  };
  const contados = [...vereditos].sort((a, b) => b[1] - a[1]).map(([v, q]) => contagem(q, ...CONTA[v]));
  return { titulo: [t("{n} JUÍZES", { n: membros.length }), ...tiposDoGrupo(membros), ...contados].join(" · "), custo };
}

// F62: um nó sintético por passo na fila, só com a raiz rodando. Id negativo e fora de `trabalhos`: não entra em conta nenhuma.
// O id de grupo é o negativo de um agente; FILA_BASE fica bem abaixo deles
const FILA_BASE = -1_000_000_000;
/** Um nó sintético por passo na fila, só com a raiz rodando; não entra em conta nenhuma. */
function noDaFila(tree: Juntada) {
  const raiz = tree.nodes.find((n) => n.id === tree.root);
  const passos = raiz?.status === "running" ? (tree.agora ?? []).filter((p) => p.etapa === "fila") : [];
  const nos = passos.map((passo, i): Item<Trabalho> => ({
    ...raiz!,
    id: FILA_BASE - i,
    externalId: `agora-fila-${i}`,
    status: "idle",
    role: null,
    papel: "worker",
    abre: raiz!.id,
    tentativa: null,
    antes: [],
    grupo: null,
    chave: "",
    fila: passo,
  }));
  const arestas: Arv["edges"] = nos.map((n) => ({ from: tree.root, to: n.id, kind: "spawn", evidence: "", inferred: false }));
  return { nos, arestas };
}

// fora do componente e memorizado por árvore e alturas medidas: nó recriado é remedido pelo React Flow, que o esconde por um instante e dispara mouseleave
/** Monta, da árvore e das alturas medidas, os nós, as ligações, a legenda e a lista em árvore do grafo. */
function build(tree: Arv, heights: Map<number, number>, fixas: Posicoes | null, estreito: boolean, recolhidos: ReadonlySet<string>, vao: number, porFileira: number, abertos: ReadonlySet<number>) {
  // um cartão por trabalho (ou por tentativa, no desaninhado): o desenho parte de `juntada`; a lista em árvore, sempre de `base`
  const base = juntaTentativas(tree);
  const juntada = abertos.size ? juntaTentativas(tree, abertos) : base;
  const visiveis = agrupar(juntada, recolhidos);
  const fila = noDaFila(juntada);
  const agoraMs = Date.now();
  // altura das abas de cada cartão empilhado
  const pilhas = new Map(juntada.nodes.filter((n) => n.antes.length > 0).map((n) => [n.id, n.antes.length * passoDaAba(n.antes.length)[1]]));
  const sobra = Math.max(0, ...pilhas.values());
  const layout = layoutGraph(tree.root, [...visiveis.items, ...fila.nos], [...visiveis.edges, ...fila.arestas], heights, estreito ? 2 : porFileira, vao, pilhas);
  const { edges } = layout;
  const nodes = manter(layout.nodes, fixas, heights);
  // estado de cada caixa; modo denso com 20 ou mais concluídas na tela
  const estados = new Map(nodes.map((n) => [n.id, estadoDaCaixa(n)] as const));
  const denso = nodes.filter((n) => !n.grupo && !n.fila && estados.get(n.id)!.codigo === "concluido").length >= 20;
  // as caixas em andamento desenhadas (sem grupo): quem pode girar, e se o botão de pausa está ativo
  const andando = nodes.filter((n) => !n.grupo && !n.fila && estados.get(n.id)!.codigo === "andamento");
  // juiz sem papel legível: o rótulo cru vira português, com o modelo; nomes repetidos na árvore ganham a hora de início
  const titulos = comHora(base.nodes.map((n) => ({ id: n.id, texto: tituloDoNo({ name: n.name, model: n.model, juiz: n.role === "judge" }), inicio: n.own.startedAt })));
  // trabalho com várias tentativas sai sem a hora: ela está na lista
  /** O nome do cartão; trabalho sem tentativas leva o título com a hora quando o nome se repete. */
  const fullName = (n: Trabalho) => (n.tentativa === null && n.ordem === undefined ? titulos.get(n.id)! : n.name);
  // quantas tentativas tem cada trabalho desaninhado: a última é a "atual"
  const totais = new Map<number, number>();
  for (const n of juntada.nodes) if (n.pilha !== undefined) totais.set(n.pilha, Math.max(totais.get(n.pilha) ?? 0, n.ordem!));
  /** Diz se o cartão desaninhado é a última tentativa. */
  const atual = (n: Trabalho) => n.pilha !== undefined && n.ordem === totais.get(n.pilha);
  /** O número da tentativa do cartão; `null` se não há. */
  const vez = (n: Trabalho) => n.ordem ?? n.tentativa;
  /** Diz se o trabalho, ou uma tentativa anterior dele, delegou a alguém. */
  const comFilhos = (n: Trabalho) => withSubtree(n) || n.antes.some((a) => withSubtree(a.no));
  /** O estado em texto, com a tentativa quando há. */
  const situacao = (n: Trabalho, estado: { texto: string }) =>
    `${traduz(estado.texto)}${vez(n) === null ? "" : ` · ${t("{n}ª tentativa", { n: vez(n)! })}`}`;
  /** O nome lido pelo leitor de tela: nome, situação e custo. */
  const nomeAcessivel = (n: Trabalho) => {
    const conta = comFilhos(n) ? n.subtree : n.own;
    const custo = usd(conta.nanoUsd, conta.missing);
    const resto = n.ordem === undefined ? [t("{n} anteriores", { n: n.antes.length }), `${custo} ${t("no total")}`] : [...(atual(n) ? [t("Atual")] : []), custo];
    return [firstLine(n.name), situacao(n, estadoDaCaixa(n)), ...resto].join(", ");
  };
  // quem trabalhou sem equipe: só a raiz que não delegou a ninguém
  const delegou = tree.edges.some((e) => e.kind === "spawn" && e.from === tree.root);
  /** Aviso da raiz que não delegou: sem WORKER, ou sem SUPERVISOR registrado; nos demais, `null`. */
  const equipe = (n: Trabalho) => {
    if (n.id !== tree.root || delegou) return null;
    if (n.papel === "supervisor") return ["andamento", "esperando", "ocioso", "criado"].includes(estadoDaCaixa(n).codigo) ? t("ainda sem WORKER") : t("fez tudo sozinho, sem WORKER");
    return /cvg-wt-/.test(n.cwd ?? "") ? t("sem SUPERVISOR registrado") : null;
  };
  // o valor próprio é métrica com fonte no cartão
  /** O custo próprio do cartão, com a fonte de onde veio. */
  const own = (n: (typeof nodes)[number], label = "", noTotal = false) => (
    <div data-testid="node-own-usd">
      {label}
      {/* a soma das tentativas tem como fonte todas elas */}
      <Num text={usd(n.own.nanoUsd, n.own.missing)} src={{ field: "usd", runs: [...n.antes.map((a) => a.no.id), n.abre].join(",") }} field="usd" />
      {/* sem preço o número é "sem dado" (o cartão do agente segue assim); o rótulo do equivalente vai junto */}
      {n.own.nanoUsd === null && ` · ${cost(n.own)}`}
      {noTotal && ` ${t("no total")}`}
    </div>
  );
  /** O conteúdo de um cartão: papel, nome, especialista, modelo, tentativa, estado e custo; modelo ausente aparece como "não registrado". */
  const card = (n: (typeof nodes)[number], estado = estados.get(n.id)!) => (
    <>
      <div>
        {/* o papel sai pela tabela, já em maiúsculas */}
        <strong className={n.id === tree.root && n.papel === "supervisor" ? "rotulo-supervisor" : undefined}>
          {n.layer === 0 ? tipoDoJuiz(n.judgment?.judgeType) : rotuloPapel(n)}
        </strong>
      </div>
      <div>{firstLine(fullName(n))}</div>
      {n.titulo && <div data-testid="node-titulo" className="titulo-agente">{n.titulo}</div>}
      {n.layer !== 0 && (
        <div data-testid="node-especialista">{n.especialista ? `${n.especialista.split(":").pop()!.trim()}${n.catalogo ? ` · ${catalogoNaTela(n.catalogo)}` : ""}` : <span className={classeDaAbertura(n.abertura)}>{especialistaRotulo(n)}</span>}</div>
      )}
      <div>
        {n.model ? (
          <strong title={n.model} style={{ fontWeight: 600 }}>
            {modeloCurto(n.model)}
          </strong>
        ) : (
          t("não registrado")
        )}
        {" · "}
        {esforcoTexto(n.effort)}
      </div>
      {vez(n) !== null && (
        <div data-testid="node-vez" className="tentativa">
          {t("{n}ª tentativa", { n: vez(n)! })}
          {atual(n) && <span className="tent-atual">{t("Atual")}</span>}
        </div>
      )}
      {/* uma linha: ícone, espaço e texto, na cor do estado (CSS); o title traz o motivo ou, sem ele, de onde veio a leitura */}
      <div data-testid="node-estado" title={traduz(estado.motivo ?? estado.prova)}>
        <span aria-hidden="true">{n.continuou ? "↪" : ICONE_ESTADO[estado.codigo]}</span> {traduz(estado.texto)}
      </div>
      {equipe(n) && <div data-testid="node-equipe" className="selo-warn">{equipe(n)}</div>}
      {estado.motivo && MOTIVO_NA_CAIXA.has(estado.codigo) && <div data-testid="node-motivo">{motivoCurto(estado.motivo)}</div>}
      {comFilhos(n) ? (
        <>
          {own(n, `${t("próprio:")} `)}
          <div data-testid="node-subtree-usd">
            {t("com os filhos:")} <Num text={usd(n.subtree.nanoUsd, n.subtree.missing)} src={{ field: "usd", runs: n.subtreeRuns.join(",") }} field="usd" />
            {n.subtree.nanoUsd === null && ` · ${cost(n.subtree)}`}
            {n.tentativa !== null && ` ${t("no total")}`}
          </div>
        </>
      ) : (
        own(n, "", n.tentativa !== null)
      )}
      {n.tentativa !== null && (
        <>
          <Faixa cartao={n.id} anteriores={n.antes.length} />
          <Desaninhar cartao={n.id} nome={firstLine(n.name)} total={n.tentativa} aberto={false} />
        </>
      )}
      {atual(n) && <Desaninhar cartao={n.pilha!} nome={firstLine(n.name)} total={n.ordem!} aberto />}
    </>
  );
  // grupo recolhido: contagem, vereditos e custo somado; clique, Enter ou toque abrem a lista dele no painel de detalhe
  /** O que o nó desenha: passo na fila, cartão de agente (com anel se anda) ou grupo recolhido. */
  const face = (n: (typeof nodes)[number]) => {
    if (n.fila)
      return (
        <div data-testid="agora-fila" className="grafo-no agora-fila" data-external-id={n.externalId}>
          <ConteudoFila passo={n.fila} agoraMs={agoraMs} />
        </div>
      );
    if (!n.grupo)
      return (
        <>
          {/* F18a: só a caixa em andamento tem anel; ele é do contorno, sem clique, e gira só se o JS marcar data-gira */}
          {estados.get(n.id)!.codigo === "andamento" && (
            <span className="anel" data-testid="anel" aria-hidden="true">
              <span />
            </span>
          )}
          <div
            data-testid="node"
            className={n.tentativa !== null ? "grafo-no tent-cartao" : n.ordem === undefined ? "grafo-no" : atual(n) ? "grafo-no tent-aberta" : "grafo-no tent-antes"}
            {...(vez(n) !== null && { role: "group", "aria-label": nomeAcessivel(n) })}
            data-abas={n.antes.length || undefined}
            data-tentativa={n.ordem}
            data-external-id={n.externalId}
            data-status={n.status}
            data-estado={estados.get(n.id)!.codigo}
            title={fullName(n)}
          >
            {card(n)}
          </div>
        </>
      );
    const { titulo, custo } = resumo(n.grupo);
    // o custo é texto simples (sem Num): o clique no nó nunca cai num número
    return (
      <div data-testid="node-group" className="grafo-no" data-external-id={n.externalId}>
        <strong data-testid="grupo-resumo">{titulo}</strong>
        <div data-testid="grupo-resumo">{custo}</div>
        <div className="muted" data-testid="grupo-resumo">{t("Ver os {n}", { n: n.grupo.length })}</div>
      </div>
    );
  };
  // fileira = nós com o mesmo y: a altura mínima de cada um é a maior natural da fileira (o layout segue com as naturais)
  const fileira = new Map<number, number>();
  for (const n of nodes) fileira.set(n.y, Math.max(fileira.get(n.y) ?? 0, heights.get(n.id) ?? 0));
  // largura fixa, altura do conteúdo. A borda é a do estado (classe caixa-<estado>, no CSS); o supervisor se distingue pelo rótulo
  // grupo não é uma caixa de estado: fica com a borda normal
  const flowNodes = nodes.map((n) => ({
    id: String(n.id),
    position: { x: n.x, y: n.y },
    data: { label: face(n) },
    ...(!n.grupo && !n.fila && { className: `caixa-${estados.get(n.id)!.codigo}` }),
    ...(n.fila && { focusable: false }),
    style: { width: CARD_W, minHeight: fileira.get(n.y), padding: 4, lineHeight: 1.2, ...(pilhas.has(n.id) && { "--tent-pilha": pilha(n.antes.length) }) },
  }));
  // o tipo de ligação vai escrito e no traço: não depende de cor
  const external = new Map(nodes.map((n) => [n.id, n.externalId]));
  const running = new Set(nodes.filter((n) => n.status === "running").map((n) => n.id));
  const atuais = new Set(nodes.filter((n) => !n.fila && atual(n)).map((n) => n.id));
  const retornos = new Map<number, number>();
  /** O afastamento do próximo retorno que chega ao mesmo criador. */
  const retorno = (pai: number) => {
    const i = retornos.get(pai) ?? 0;
    retornos.set(pai, i + 1);
    return RETORNOS[i % RETORNOS.length]!;
  };
  // legenda: só os tipos desenhados, nesta ordem; delegação traz ida e retorno juntos
  const desenhados = new Set(edges.map((e) => e.kind));
  const legenda = (["spawn", "retorno", "evaluation", "handoff", "participated"] as const).filter((t) => desenhados.has(t === "retorno" ? "spawn" : t));
  const flowEdges = edges.map((e, i) => ({
    id: String(i),
    source: String(e.from),
    target: String(e.to),
    ...(e.kind === "spawn" && { type: "criacao", data: { dx: retorno(e.from), atual: atuais.has(e.to) } }),
    // sem texto na aresta: o tipo vai no aria-label; a ativa diz "em andamento" nele
    ariaLabel: t(NOME[e.kind as Tipo]) + (running.has(e.to) ? ` · ${t("em andamento")}` : ""),
    // aresta ativa: traço mais grosso, sem animação
    style: {
      ...(e.kind !== "spawn" && { strokeDasharray: TRACO[e.kind as Tipo] }),
      ...((running.has(e.to) || atuais.has(e.to)) && { strokeWidth: 3 }),
    },
    markerEnd: SETA,
    domAttributes: { "data-testid": "edge", "data-from": external.get(e.from), "data-to": external.get(e.to), "data-kind": e.kind } as Edge["domAttributes"], // data-* não está no tipo do React Flow
  }));
  // lista em árvore (tela estreita): o supervisor primeiro, fora de grupo; depois juízes e workers, cada um em grupo.
  // workers = tudo que não é juiz, em pré-ordem a partir do supervisor (sub-worker no nível seguinte); nó que ninguém delegou entra no nível 1
  // a lista tem todos os agentes, sem grupos: calculada sobre a árvore inteira
  const todos = layoutGraph(tree.root, base.nodes, base.edges);
  const porId = new Map(todos.nodes.map((n) => [n.id, n]));
  const vistos = new Set<number>();
  /** Uma linha da lista em árvore. */
  const linha = (n: (typeof todos.nodes)[number], nivel: number): Linha => ({ id: n.id, externalId: n.externalId, titulo: firstLine(fullName(n)), estado: [situacao(n, estadoDaCaixa(n)), equipe(n)].filter(Boolean).join(" · "), nivel, trabalho: n });
  // juiz não leva os filhos: o que ele criou (se criou) cai nos workers
  const juizes: Linha[] = [];
  for (const n of todos.nodes) if (n.layer === 0) { vistos.add(n.id); juizes.push(linha(n, 0)); }
  const supervisor: Linha[] = [];
  const raiz = porId.get(tree.root);
  if (raiz) { vistos.add(raiz.id); supervisor.push(linha(raiz, 0)); }
  const trabalhadores: Linha[] = [];
  /** Percorre as delegações em pré-ordem, sem repetir ninguém. */
  const visitar = (id: number, nivel: number) => {
    const n = porId.get(id);
    if (!n || vistos.has(id)) return;
    vistos.add(id);
    trabalhadores.push(linha(n, nivel));
    for (const e of todos.edges) if (e.kind === "spawn" && e.from === id) visitar(e.to, nivel + 1);
  };
  for (const e of todos.edges) if (e.kind === "spawn" && e.from === tree.root) visitar(e.to, 1);
  for (const n of todos.nodes) visitar(n.id, 1);
  return { sobra, equipeNos: base.nodes, trabalhos: juntada.nodes, dono: juntada.dono, comFilhos, conteineres: visiveis.contêineres, nodes, flowNodes, flowEdges, legenda, denso, andando, arvore: { supervisor, juizes, trabalhadores, fila: fila.nos.map((n) => ({ id: n.externalId, passo: n.fila! })), agoraMs } };
}

const VISIVEIS = 30;
/** O grafo em lista: supervisor, juízes, workers e fila, 30 à vista e o resto em "Mais"; sem delegação, diz isso. */
function Arvore({ arvore, abrir, comFilhos, estreito }: { arvore: ReturnType<typeof build>["arvore"]; abrir: Abrir; comFilhos: (n: Trabalho) => boolean; estreito: boolean }) {
  const { supervisor, juizes, trabalhadores, fila, agoraMs } = arvore;
  const todas = [...supervisor, ...juizes, ...trabalhadores];
  // os 30 primeiros da ordem da lista (supervisor incluído) ficam visíveis; o resto vai para "Mais N itens"
  const visiveis = new Set(todas.slice(0, VISIVEIS).map((l) => l.id));
  /** Um agente na lista, que abre o painel dele. */
  const item = (l: Linha) => (
    <li key={l.id} data-testid="tree-item" data-tree-id={l.externalId}>
      <div data-testid="tree-nome" style={{ marginLeft: l.nivel * 16 }}>
        <button type="button" className="tree-abrir" onClick={(e) => abrir(String(l.trabalho.abre), e.currentTarget)}>
          {l.titulo} <span className="muted">· {l.estado}</span>
        </button>
        {/* na tela larga a árvore fica escondida no CSS: sem isto haveria linhas de tentativa invisíveis além das da lista */}
        {estreito && l.trabalho.tentativa !== null && <Anteriores trabalho={l.trabalho} comFilhos={comFilhos(l.trabalho)} abre={(id, linha) => abrir(String(id), linha)} />}
      </div>
    </li>
  );
  /** A lista das linhas que estão entre as visíveis. */
  const lista = (parte: Linha[]) => <ul>{parte.filter((l) => visiveis.has(l.id)).map(item)}</ul>;
  // grupo recolhível, aberto por padrão; sem integrantes não aparece
  /** Grupo recolhível, aberto por padrão; vazio não aparece. */
  const grupo = (rotulo: string, parte: Linha[]) =>
    parte.length > 0 && (
      <details open>
        <summary>
          {rotulo} ({parte.length})
        </summary>
        {lista(parte)}
      </details>
    );
  const ocultas = todas.slice(VISIVEIS);
  return (
    <div className="graph-tree" data-testid="graph-tree">
      {todas.length === 1 && fila.length === 0 && <p>{t("Esta execução não delegou a ninguém")}</p>}
      {lista(supervisor)}
      {grupo(t("JUÍZES"), juizes)}
      {grupo(t("WORKERS"), trabalhadores)}
      {/* F62: fora dos grupos, para não entrar nas contagens; sem botão, porque não há o que abrir */}
      {fila.length > 0 && (
        <ul>
          {fila.map((f) => (
            <li key={f.id} data-testid="tree-item" data-tree-id={f.id}>
              <div data-testid="tree-nome" style={{ marginLeft: 16 }}>
                <LinhaDaFila passo={f.passo} agoraMs={agoraMs} />
              </div>
            </li>
          ))}
        </ul>
      )}
      {ocultas.length > 0 && (
        <details>
          <summary>{t("Mais {n} itens", { n: ocultas.length })}</summary>
          <ul>{ocultas.map(item)}</ul>
        </details>
      )}
    </div>
  );
}

/** Largura que a legenda ocupa com os itens lado a lado (o `gap` e o padding do CSS entram). Zero quando não está desenhada. */
function larguraDaLegenda(legenda: HTMLElement | null | undefined): number {
  if (!legenda) return 0;
  const itens = [...legenda.children] as HTMLElement[];
  if (itens.length === 0 || legenda.getClientRects().length === 0) return 0;
  const estilo = getComputedStyle(legenda);
  const gap = parseFloat(estilo.columnGap) || 0;
  const padding = parseFloat(estilo.paddingLeft) + parseFloat(estilo.paddingRight);
  return itens.reduce((s, li) => s + li.getBoundingClientRect().width, 0) + gap * (itens.length - 1) + padding;
}

/**
 * O grafo de uma execução, com legenda, lista, balão e imagem para baixar; enquanto carrega, falha ou não acha, mostra o estado.
 * `parado` diz que a tarefa está encerrada: a lista da execução não é pedida de novo a cada aviso.
 */
export function Graph({ run, abrir, agente = null, passos = true, foto, cabe = false, compararTempo = false, parado = false }: { run: string; abrir: Abrir; agente?: string | null; passos?: boolean; foto?: Foto; cabe?: boolean; compararTempo?: boolean; parado?: boolean }) {
  // lista de grupo (grupo:...) e nada aberto: sem agente escolhido
  const escolhido = agente !== null && /^\d+$/.test(agente) ? Number(agente) : null;
  const box = useRef<HTMLDivElement>(null);
  // o enquadramento usa a área do React Flow (a caixa menos a legenda), não a caixa inteira
  /** A área do desenho, sem a barra e a legenda. */
  const area = () => box.current!.querySelector<HTMLElement>(".grafo-area")!;
  const flow = useRef<ReactFlowInstance | null>(null);
  // instância do React Flow em estado: o onInit chega depois da montagem, então o enquadramento espera por ela
  const [instancia, setInstancia] = useState<ReactFlowInstance | null>(null);
  // a instância que já foi enquadrada: cada uma enquadra uma vez, com as alturas medidas; a atualização ao vivo não reenquadra
  const enquadradaEm = useRef<ReactFlowInstance | null>(null);
  const [height, setHeight] = useState<number | null>(null);
  // com `cabe` (página da tarefa): o lugar da legenda. "Fora" some no CSS e mede zero, então a largura guarda a última medida
  const [lugar, setLugar] = useState<LugarLegenda | null>(null);
  const larguraLegendaMedida = useRef(0);
  const [heights, setHeights] = useState<Map<number, number>>(() => new Map());
  // a lista decide se o id pode ser aberto: assim um id inexistente não vira "dados desatualizados"
  // com `parado` (tarefa encerrada) a lista é pedida uma vez: aviso ao vivo não a repete
  const lista = useBusca<{ runs: ListedRun[] }>(`/api/runs?id=${encodeURIComponent(run)}&limit=1`, 0, { parado });
  const list = lista.data;
  const known = list?.runs.find((r) => String(r.id) === run && abre(r));
  // o caminho (Factory e tarefa) e se ele falhou: o cabeçalho da imagem
  const { caminho, falhou } = useCaminho();
  const arvore = useBusca<ReturnType<typeof runTree>>(known ? `/api/runs/${run}/tree` : null);
  const tree = arvore.data;
  const fixas = useRef<Posicoes | null>(null);
  // tela estreita (2 cartões por fileira, zoom fixo): muda com a largura; as posições fixas são do outro layout, então somem
  const [estreito, setEstreito] = useState(() => typeof window !== "undefined" && window.innerWidth < LARGURA_ESTREITA);
  const ultimoEstreito = useRef(estreito);
  // vão entre fileiras: 40 px abaixo de 1200 (a primeira fileira cabe a 984 × 662), 60 daí para cima
  const [vao, setVao] = useState(() => (typeof window !== "undefined" && window.innerWidth < 1200 ? 40 : 60));
  const ultimoVao = useRef(vao);
  // cartões inteiros por fileira: pela janela, nunca pela caixa (abrir o painel não muda os cartões de lugar)
  const [porFileira, setPorFileira] = useState(() => (typeof window !== "undefined" ? porFileiraDaJanela(window.innerWidth) : 6));
  const ultimoPorFileira = useRef(porFileira);
  useEffect(() => {
    /** Quando a largura muda o arranjo, solta as posições fixas e refaz. */
    const ajustaEstreito = () => {
      const agora = window.innerWidth < LARGURA_ESTREITA;
      const novoVao = window.innerWidth < 1200 ? 40 : 60;
      const novoPorFileira = porFileiraDaJanela(window.innerWidth);
      if (agora === ultimoEstreito.current && novoVao === ultimoVao.current && novoPorFileira === ultimoPorFileira.current) return;
      ultimoPorFileira.current = novoPorFileira;
      ultimoEstreito.current = agora;
      ultimoVao.current = novoVao;
      fixas.current = null;
      setEstreito(agora);
      setVao(novoVao);
      setPorFileira(novoPorFileira);
    };
    window.addEventListener("resize", ajustaEstreito);
    return () => window.removeEventListener("resize", ajustaEstreito);
  }, []);
  const [recolhidos, setRecolhidos] = useState<ReadonlySet<string>>(() => new Set());
  const { idioma } = useIdioma();
  // os trabalhos desaninhados, pelo id do cartão
  const [abertos, setAbertos] = useState(NENHUM);
  const [aviso, setAviso] = useState("");
  // o cartão cujo controle recebe o foco de volta depois da troca (o nó muda de id e o botão é outro)
  const focar = useRef<number | null>(null);
  const graph = useMemo(() => (tree ? build(tree, heights, fixas.current, estreito, recolhidos, vao, porFileira, abertos) : null), [tree, heights, estreito, recolhidos, vao, porFileira, abertos, idioma]);
  const anteriores = useLista();
  // outra execução: a lista não vem junto e tudo abre empilhado
  useEffect(() => {
    anteriores.setAberta(null);
    setAbertos(NENHUM);
    setAviso("");
    focar.current = null;
  }, [run]);
  /** Abre ou empilha as tentativas de um cartão, mede tudo de novo e avisa o leitor de tela. */
  const alternar = (cartao: number, total: number) => {
    const next = new Set(abertos);
    const abrindo = !next.delete(cartao);
    if (abrindo) next.add(cartao);
    // outro desenho: posições e alturas são medidas de novo
    fixas.current = null;
    focar.current = cartao;
    setHeights(new Map());
    setAbertos(next);
    anteriores.setAberta(null);
    setSobre(null);
    setAviso(abrindo ? t("{n} tentativas lado a lado", { n: total }) : t("Tentativas empilhadas"));
  };
  useEffect(() => {
    if (graph && medido(graph.nodes, heights)) fixas.current = new Map(graph.nodes.map((n) => [n.id, { x: n.x, y: n.y }]));
  }, [graph]);
  // só vale na tela estreita (CSS): a execução em que o botão abriu o grafo
  const [abertoEm, setAbertoEm] = useState<string | null>(null);
  const aberto = abertoEm === run;
  // celular: o "Mais" da barra mostra o resto dos botões
  const [mais, setMais] = useState(false);
  // nó sob o mouse ou o foco: destaca o nó e as ligações dele, e abre o balão (grupo, id negativo, não tem balão)
  const [sobre, setSobre] = useState<string | null>(null);
  // marca no DOM sem recriar nós (nó recriado é remedido pelo React Flow e some por um instante)
  useEffect(() => {
    const ext = tree?.nodes.find((n) => String(n.id) === sobre)?.externalId;
    if (!ext || !box.current) return;
    box.current.querySelector<HTMLElement>(`[data-external-id="${ext}"]`)?.closest<HTMLElement>(".react-flow__node")?.setAttribute("data-destacado", "true");
    box.current.querySelectorAll<HTMLElement>('[data-testid="edge"]').forEach((e) => {
      if (e.dataset.from === ext || e.dataset.to === ext) e.setAttribute("data-destacada", "true");
    });
    return () => {
      box.current?.querySelectorAll("[data-destacado]").forEach((el) => el.removeAttribute("data-destacado"));
      box.current?.querySelectorAll("[data-destacada]").forEach((el) => el.removeAttribute("data-destacada"));
    };
  }, [sobre, tree]);

  // altura da caixa = a janela menos o que está acima dela, mínimo de 440 px, a partir de 900 px de largura; abaixo disso a altura é do CSS (sem valor medido)
  useLayoutEffect(() => {
    if (!box.current) return;
    /** Calcula a altura da caixa (e o lugar da legenda) pelo espaço que sobra na janela; abaixo de 900 px deixa o CSS mandar. */
    const ajusta = () => {
      if (window.innerWidth < 900) return setHeight(null);
      const topo = box.current!.getBoundingClientRect().top + window.scrollY;
      if (!cabe) return setHeight(Math.max(440, window.innerHeight - topo));
      // a conta da folha: a janela menos o topo, o rodapé e as margens; a legenda vai para a barra, o pé ou fora
      const barra = box.current!.querySelector<HTMLElement>(".graph-bar")!;
      const estilo = getComputedStyle(barra);
      // só os filhos desenhados: a dica, escondida no computador, não soma largura nem vão
      const filhos = [...barra.children].filter((el) => el.getClientRects().length > 0);
      const usado = filhos.reduce((s, el) => s + (el as HTMLElement).getBoundingClientRect().width, 0);
      const gaps = (parseFloat(estilo.columnGap) || 0) * Math.max(0, filhos.length - 1);
      const livreNaBarra = barra.clientWidth - parseFloat(estilo.paddingLeft) - parseFloat(estilo.paddingRight) - usado - gaps;
      larguraLegendaMedida.current = larguraDaLegenda(box.current!.querySelector<HTMLElement>('[data-testid="graph-legend"]')) || larguraLegendaMedida.current;
      const rodape = document.querySelector<HTMLElement>('[data-testid="rodape"]')?.offsetHeight ?? 0;
      const linha = document.querySelector<HTMLElement>(".agora-frase");
      const frase = linha ? linha.offsetHeight + parseFloat(getComputedStyle(linha).marginTop) : 0;
      // o título em duas linhas empurra a caixa do mesmo jeito que a frase
      const titulo = document.querySelector<HTMLElement>(".tarefa-topo h1");
      const dobra = titulo ? Math.max(0, titulo.offsetHeight - parseFloat(getComputedStyle(titulo).lineHeight)) : 0;
      // a nota sem dado da comparação fica embaixo do grafo: a caixa cede a altura dela com a margem de cima; sem nota, zero
      const nota = document.querySelector<HTMLElement>(".comparacao-grupo.sem-dado");
      const abaixo = nota ? nota.offsetHeight + parseFloat(getComputedStyle(nota).marginTop) : 0;
      const conta = caixaDaTarefa({ janela: window.innerHeight, topo, rodape, livreNaBarra, larguraLegenda: larguraLegendaMedida.current, frase: frase + dobra, abaixo });
      setHeight(conta.caixa);
      setLugar(conta.legenda);
    };
    ajusta();
    window.addEventListener("resize", ajusta);
    // o que fica acima da caixa muda de altura depois da montagem (dados que chegam, aviso que aparece): a caixa acompanha
    const observa = new ResizeObserver(ajusta);
    observa.observe(document.body);
    // abrir o painel só estreita a caixa; com a mesma largura a conta dá o mesmo, então não há volta sem fim
    observa.observe(box.current);
    // com `cabe` o rodapé e o topo da tarefa também entram na conta; o body tem altura mínima de 100svh, então esconder o rodapé
    // ou mudar o padding do topo não muda o body. O topo vê a borda (border-box), porque o padding não muda a área de conteúdo
    if (cabe) {
      const rodape = document.querySelector<HTMLElement>('[data-testid="rodape"]');
      if (rodape) observa.observe(rodape);
      const topo = document.querySelector<HTMLElement>(".tarefa-topo");
      if (topo) observa.observe(topo, { box: "border-box" });
      // a nota embaixo do grafo muda de altura e de lugar: a caixa acompanha
      const tarefaCorpo = document.querySelector<HTMLElement>(".tarefa-corpo");
      if (tarefaCorpo) observa.observe(tarefaCorpo);
    }
    return () => {
      window.removeEventListener("resize", ajusta);
      observa.disconnect();
    };
  }, [graph, aberto, cabe]);
  // altura natural de cada cartão (offsetHeight não sofre o zoom): o conteúdo mais a moldura do invólucro. A altura mínima
  // da fileira fica no invólucro, então medir o invólucro faria a fileira só crescer. O layout depende disso e só muda quando isso muda
  /** Mede a altura natural de cada cartão desenhado. */
  const medir = () => {
    const next = new Map<number, number>();
    box.current?.querySelectorAll<HTMLElement>(".react-flow__node").forEach((el) => {
      const s = getComputedStyle(el);
      const moldura = ["padding-top", "padding-bottom", "border-top-width", "border-bottom-width"].reduce((t, p) => t + parseFloat(s.getPropertyValue(p)), 0);
      next.set(Number(el.dataset.id), el.querySelector<HTMLElement>(".grafo-no")!.offsetHeight + moldura);
    });
    setHeights((prev) => (mesmasAlturas(prev, next) ? prev : next));
  };
  // árvore nova: mede de novo depois de desenhar (nó que entra não avisa por onNodesChange sem remedir)
  useEffect(() => {
    const frame = requestAnimationFrame(medir);
    return () => cancelAnimationFrame(frame);
  }, [graph, aberto]);
  // a pausa é a da pílula ao vivo: o desenho para junto com os dados e o quadro
  const [pausado] = usePausa();
  // marca data-gira nos anéis das caixas em andamento à vista (até MAX_GIRO). Só muda o atributo de quem mudou, e a limpeza não o tira:
  // tirar recomeçaria a volta de quem continua na atualização ao vivo. Espera um quadro, porque o React Flow desenha a árvore nova depois do efeito
  useEffect(() => {
    if (!graph || !tree || !box.current) return;
    const caixa = box.current;
    let observa: IntersectionObserver | undefined;
    const frame = requestAnimationFrame(() => {
      const porId = new Map<number, HTMLElement>();
      caixa.querySelectorAll<HTMLElement>(".anel").forEach((el) => porId.set(Number(el.closest<HTMLElement>(".react-flow__node")!.dataset.id), el));
      const avista = new Set<number>();
      const o = new IntersectionObserver(
        (entradas) => {
          for (const e of entradas) {
            const id = Number((e.target as HTMLElement).closest<HTMLElement>(".react-flow__node")!.dataset.id);
            if (e.isIntersecting) avista.add(id);
            else avista.delete(id);
          }
          const gira = giram(graph.andando, tree.root, avista);
          for (const [id, el] of porId) {
            if (gira.has(id) === el.hasAttribute("data-gira")) continue;
            if (gira.has(id)) el.setAttribute("data-gira", "");
            else el.removeAttribute("data-gira");
          }
        },
        { root: caixa.querySelector(".grafo-area") },
      );
      observa = o;
      porId.forEach((el) => o.observe(el));
    });
    return () => {
      cancelAnimationFrame(frame);
      observa?.disconnect();
    };
  }, [graph, tree]);
  // estreita: a caixa cresce até caber o grafo inteiro no zoom fixo, pela propriedade CSS --grafo-h (nunca style.height);
  // a moldura (barra e legenda) é o que a caixa tem além da área do grafo. Fechado, a barra some e a moldura muda: abrir remede
  useLayoutEffect(() => {
    const caixa = box.current;
    if (!caixa) return;
    if (!estreito || !graph || !medido(graph.nodes, heights)) {
      caixa.style.removeProperty("--grafo-h");
      return;
    }
    const moldura = caixa.offsetHeight - area().clientHeight;
    caixa.style.setProperty("--grafo-h", alturaEstreita(graph.nodes, heights) + graph.sobra + moldura + "px");
  }, [graph, heights, estreito, aberto, mais]);
  // o enquadramento de abertura acontece uma vez, com as alturas medidas; depois disso nada chama setViewport
  useEffect(() => {
    // abaixo de 900 px a caixa não tem altura medida (height fica null): o enquadramento não espera por ela
    if (!instancia || enquadradaEm.current === instancia || !graph || !box.current || (height === null && window.innerWidth >= 900) || !medido(graph.nodes, heights)) return;
    enquadradaEm.current = instancia;
    const a = area();
    void instancia.setViewport(openView(graph.nodes, a.clientWidth, a.clientHeight, heights, estreito, graph.sobra));
  }, [instancia, graph, height, heights, estreito]);
  // reenquadra quando o agente aberto muda e quando a janela muda; a altura da caixa assenta depois da largura, então um
  // ResizeObserver reenquadra enquanto o gatilho está armado (500 ms depois de cada gatilho, e sempre com um agente aberto)
  const ultimo = useRef({ graph, heights, escolhido, estreito });
  // painel de uma tentativa anterior: o cartão em foco é o do trabalho dela
  ultimo.current = { graph, heights, escolhido: escolhido === null ? null : (graph?.dono.get(escolhido) ?? escolhido), estreito };
  const anterior = useRef<number | null>(null);
  useEffect(() => {
    if (!instancia || !box.current) return;
    const alvo = area();
    let ate = 0;
    /** Deixa o reenquadramento ligado por 500 ms. */
    const arma = () => { ate = Date.now() + 500; };
    /** Reenquadra o desenho com os dados de agora. */
    const refaz = () => {
      const { graph: g, heights: hs, escolhido: e, estreito: es } = ultimo.current;
      if (g && enquadradaEm.current === instancia) void instancia.setViewport(reenquadra(g.nodes, alvo.clientWidth, alvo.clientHeight, hs, e, es, g.sobra));
    };
    const observa = new ResizeObserver(() => {
      if (ultimo.current.escolhido === null && Date.now() > ate) return;
      refaz();
      arma();
    });
    observa.observe(alvo);
    /** Janela mudou: arma e reenquadra. */
    const onResize = () => { arma(); refaz(); };
    window.addEventListener("resize", onResize);
    // só arma e reenquadra quando o agente aberto muda depois da abertura enquadrada, nunca na montagem
    const muda = anterior.current !== escolhido && enquadradaEm.current === instancia;
    anterior.current = escolhido;
    if (muda) arma();
    const frame = muda ? requestAnimationFrame(refaz) : 0;
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", onResize);
      observa.disconnect();
    };
  }, [instancia, escolhido]);
  // depois da troca, com tudo medido: o foco volta ao controle, e o cartão dele fica à vista
  useEffect(() => {
    const cartao = focar.current;
    if (cartao === null || !graph || !medido(graph.nodes, heights)) return;
    const alvo = graph.nodes.filter((n) => !n.fila && (n.pilha === cartao || (n.pilha === undefined && n.id === cartao))).at(-1);
    let frame = 0;
    let quadros = 0;
    // o React Flow mostra o nó novo alguns quadros depois: antes disso o botão não recebe foco
    /** Tenta, quadro a quadro, devolver o foco ao controle que abriu as tentativas. */
    const tenta = () => {
      const botao = box.current?.querySelector<HTMLElement>(`.react-flow__node[data-id="${alvo?.id}"] .tent-desaninhar`);
      botao?.focus({ preventScroll: true });
      if (botao && document.activeElement === botao) {
        focar.current = null;
        const a = area();
        void instancia?.setViewport(reenquadra(graph.nodes, a.clientWidth, a.clientHeight, heights, alvo!.id, estreito, graph.sobra));
      } else if (++quadros < 60) frame = requestAnimationFrame(tenta);
    };
    frame = requestAnimationFrame(tenta);
    return () => cancelAnimationFrame(frame);
  }, [graph, heights]);
  if (list && !known) return <Estado tipo="vazio" texto={t("Execução não encontrada.")} acao={{ rotulo: t("Voltar às execuções"), href: "/execucoes" }} />;
  if (!tree || !graph || !known) {
    /** Pede de novo a lista e a árvore. */
    const tentar = () => {
      lista.tentar();
      arvore.tentar();
    };
    return lista.falhou || arvore.falhou ? <Estado tipo="erro" acao={{ rotulo: t("Tentar de novo"), onClick: tentar }} /> : <Estado tipo="carregando" />;
  }

  const { nodes, flowNodes, flowEdges, legenda, denso, arvore: grupos, conteineres } = graph;
  // a equipe da imagem e dos atributos do grafo: quantos agentes de cada papel a árvore tem, recolhidos ou não
  const { trabalhos, equipeNos } = graph;
  // desaninhar não muda a equipe: conta um por trabalho
  const equipe = {
    supervisores: equipeNos.filter((n) => n.papel === "supervisor").length,
    agentes: equipeNos.filter((n) => n.papel === "agente").length,
    workers: equipeNos.filter((n) => n.papel === "worker" || n.papel === "sub-worker" || n.papel === "executor").length,
    juizes: equipeNos.filter((n) => n.role === "judge" || n.papel === "juiz").length,
  };
  // a foto da execução: a barra dela; a da tarefa vem por `foto`
  /** A foto da execução: título, situação, projeto, tempo, custo e tokens; o que não há vai vazio. */
  const fotoDaExecucao = (): Foto => {
    const passosDoCaminho = caminho?.passos;
    const tarefa = passosDoCaminho?.find((p) => p.tipo === "tarefa" && p.href);
    const raiz = tree.nodes.find((n) => n.id === tree.root) ?? tree.nodes[0]!;
    const estado = estadoDaCaixa(raiz);
    // o tempo do grupo como no cabeçalho: o resumo do servidor, ou os nós somados só sem resumo
    const somados = tree.nodes.filter((n) => tree.totalRuns.includes(n.id));
    const janela = janelaDoGrupo(tree.tempo, somados);
    const { tokens, nanoUsd, missing } = tree.total;
    return {
      acima: linhaAcima(passosDoCaminho, ...(tarefa ? [["Tarefa {n}", { n: tarefa.nome }] as Rotulo] : []), ["Execução"]),
      titulo: rotuloNaTela(known.label),
      situacao: { icone: ICONE_ESTADO[estado.codigo], texto: estado.texto, cor: estado.codigo },
      dados: [
        ["Projeto", known.repo || null],
        ...dadosDaJanela(janela, Boolean(tree.tempo), false),
        ["Equivalente em API", usd(nanoUsd, missing)],
        ["Total de tokens", tokens.total === null ? null : int(tokens.total)],
        ...dadosDoTempo(tree.tempo),
      ],
      paineis: [{ run, notas: estado.motivo ? [estado.motivo] : [] }],
      pronta: caminho !== null || falhou,
    };
  };
  /** A foto que o botão baixa: a da tarefa, se veio; senão, a da execução. */
  const fotoDaTela = foto ? () => foto : fotoDaExecucao;
  // balão só para agente (id positivo) que existe na árvore e está desenhado; o de grupo não tem
  const sobreNo = sobre && Number(sobre) > 0 ? trabalhos.find((n) => String(n.id) === sobre) : undefined;
  const aberta = trabalhos.find((n) => n.id === anteriores.aberta);
  const sobreDe = sobreNo ? box.current?.querySelector<HTMLElement>(`.react-flow__node[data-id="${sobre}"]`) : null;
  /** Volta ao enquadramento de abertura. */
  const open = () => {
    const a = area();
    void flow.current?.setViewport(openView(nodes, a.clientWidth, a.clientHeight, heights, estreito, graph.sobra));
  };
  // agente abre o painel dele; grupo abre a lista do grupo (chave), sem mexer no grafo
  /** Abre o painel do agente ou a lista do grupo; passo na fila não abre. */
  const abrirNo = (id: string, voltar: HTMLElement) => {
    const no = nodes.find((n) => String(n.id) === id);
    if (no?.fila) return;
    abrir(no?.chave ? `grupo:${no.chave}` : String(no?.abre ?? id), voltar);
  };
  const corpo = (
    <>
      <button type="button" className="abrir-grafo" aria-expanded={aberto} onClick={() => setAbertoEm(aberto ? null : run)}>
        {t("Abrir o grafo")}
      </button>
      {/* fechado, o grafo continua montado e medido (só invisível); a lista vem depois para não empurrar a caixa */}
      <div className={aberto ? "grafo-caixa" : "grafo-caixa fechado"}>
      <div
        ref={box}
        className="graph"
        data-testid="graph"
        data-run={run}
        // o que a imagem confere: as caixas (só com tudo medido), as ligações e a equipe
        data-caixas={medido(nodes, heights) ? flowNodes.length : undefined}
        data-linhas={flowEdges.length}
        data-supervisores={equipe.supervisores}
        data-agentes={equipe.agentes}
        data-workers={equipe.workers}
        data-juizes={equipe.juizes}
        data-denso={denso ? "true" : undefined}
        data-pausado={pausado ? "true" : undefined}
        style={height === null ? undefined : { height }}
        // a faixa e o botão são controles à parte: o foco neles (também ao fechar a lista) não abre o balão
        onFocus={(e) => setSobre((e.target as HTMLElement).matches(".tent-faixa, .tent-desaninhar") ? null : ((e.target as HTMLElement).closest<HTMLElement>(".react-flow__node")?.dataset.id ?? null))}
        onBlur={() => setSobre(null)}
        onKeyDown={(e) => {
          // Enter ou espaço no próprio nó; um número dentro do nó é outro gesto
          const no = e.target as HTMLElement;
          if ((e.key !== "Enter" && e.key !== " ") || !no.matches(".react-flow__node")) return;
          e.preventDefault();
          abrirNo(no.dataset.id!, no);
        }}
      >
        {/* tira no topo, dentro da caixa, à esquerda: os botões ficam fora da área do grafo, então nunca cobrem um nó */}
        <div className="graph-bar" data-mais={mais ? "" : undefined}>
          <div data-testid="graph-controls">
            <button type="button" className="barra-zoom" aria-label={t("Aproximar")} onClick={() => void flow.current?.zoomIn()}>+</button>{" "}
            <button type="button" className="barra-zoom" aria-label={t("Afastar")} onClick={() => void flow.current?.zoomOut()}>−</button>{" "}
            <button type="button" className="barra-mais" aria-expanded={mais} onClick={() => setMais(!mais)}>{t("Mais")}</button>{" "}
            <button type="button" onClick={() => void flow.current?.fitView()}>{t("Centralizar tudo")}</button>{" "}
            <button type="button" className="barra-resto" onClick={open}>{t("Ir ao SUPERVISOR")}</button>
          </div>
          {conteineres.map((c) => (
            <button
              key={c.chave}
              type="button"
              className="workers-toggle"
              data-testid="workers-toggle"
              aria-expanded={c.aberto}
              onClick={() => {
                fixas.current = null;
                setRecolhidos((prev) => {
                  const next = new Set(prev);
                  if (!next.delete(c.chave)) next.add(c.chave);
                  return next;
                });
              }}
            >
              {t(c.aberto ? "Recolher os {n} WORKERS" : "Abrir os {n} WORKERS", { n: c.n })}
            </button>
          ))}
          <BaixarImagem foto={fotoDaTela} de={foto?.de} />
          <p className="graph-dica">{t("Arraste o desenho para ver o resto.")}</p>
        </div>
        <div className="grafo-area">
          <ListaContexto.Provider value={anteriores}>
          <AlternarContexto.Provider value={alternar}>
          <ReactFlow
            key={run}
            // o selo não pode cobrir a faixa do cartão
            attributionPosition="top-left"
            onInit={(instance) => {
              flow.current = instance as unknown as ReactFlowInstance;
              setInstancia(flow.current);
            }}
            // nó novo ou remedido: as alturas acompanham
            onNodesChange={medir}
            onNodeClick={(_, node) => abrirNo(node.id, box.current!.querySelector<HTMLElement>(`.react-flow__node[data-id="${node.id}"]`)!)}
            onNodeMouseEnter={(_, node) => setSobre(node.id)}
            onNodeMouseLeave={() => setSobre(null)}
            onMove={() => setSobre(null)}
            // sem seleção: o React Flow tiraria o foco do nó no Esc
            elementsSelectable={false}
            minZoom={0.05}
            panOnScroll
            nodesDraggable={false}
            nodesConnectable={false}
            edgeTypes={EDGE_TYPES}
            nodes={flowNodes}
            edges={flowEdges}
          >
            <ForaDaVista cartoes={flowNodes.map((n) => ({ ...n.position, w: CARD_W, h: n.style.minHeight ?? 0 }))} />
          </ReactFlow>
          </AlternarContexto.Provider>
          </ListaContexto.Provider>
        </div>
        <p className="sr-only" role="status">{aviso}</p>
        {/* legenda dentro da caixa, abaixo da área do grafo: nunca cobre um nó; só os tipos desenhados */}
        {legenda.length > 0 && (
          <ul className="legenda" data-testid="graph-legend" data-lugar={cabe ? (lugar ?? undefined) : undefined}>
            {legenda.map((k) => (
              <li key={k} data-testid="legenda-item" data-kind={k}>
                <svg width={32} height={8} aria-hidden="true">
                  <line x1={0} x2={32} y1={4} y2={4} stroke="var(--muted)" strokeWidth={2} strokeDasharray={TRACO[k]} />
                </svg>
                {t(NOME[k])}
              </li>
            ))}
          </ul>
        )}
      </div>
      </div>
      {!aberto && <Arvore arvore={grupos} abrir={abrir} comFilhos={graph.comFilhos} estreito={estreito} />}
      {sobreNo && sobreDe && anteriores.aberta === null && <Balao node={sobreNo} de={sobreDe} />}
      <ListaTentativas lista={anteriores} trabalho={aberta} comFilhos={!!aberta && graph.comFilhos(aberta)} desenho={() => box.current} abrir={abrir} />
      {passos && <Spans run={run} />}
    </>
  );
  return compararTempo ? (
    <ComparacaoDoGrupo tarefa={tree.tarefaComparacao ?? null} trabalhoMs={tree.tempo?.trabalhoMs ?? null} desenhado={medido(nodes, heights)}>
      {corpo}
    </ComparacaoDoGrupo>
  ) : (
    corpo
  );
}
