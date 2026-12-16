"use client";
import { useEffect, useLayoutEffect, useRef, useState, type FocusEvent, type KeyboardEvent } from "react";
import { flushSync } from "react-dom";
import type { Metric, Node, runTree } from "@/server/metrics";
import { CARD_FIELDS, CODEX_ASSUMPTION, Fields } from "./Fields";
import { especialistaRotulo } from "@/lib/papel";
import { esforcoTexto } from "@/lib/esforco";
import { temperature } from "@/lib/temperature";
import { dateTime, duration, firstLine } from "./format";
import { Num } from "./Provenance";

const CARD = "agent-card";
const NONE = "não registrado";
const NODE = ".react-flow__node";
// a janela da fonte faz parte do cartão: usá-la não o fecha
const KEEP = `[data-testid="${CARD}"], [data-testid="provenance"]`;
const within = (target: EventTarget | null, selector: string) => target instanceof Element && !!target.closest(selector);
const nodeElement = (id: string) => document.querySelector<HTMLElement>(`${NODE}[data-id="${id}"]`);

/** O cartão é do último nó ativado; só Esc, ponteiro fora ou foco fora o fecham. */
export function useAgentCard(allowed: (id: string) => boolean) {
  const [id, setId] = useState<string | null>(null);
  const card = useRef<HTMLDivElement>(null);
  const refocusing = useRef(false);

  const show = (next: string) => setId(allowed(next) ? next : null);

  /** Posição ao lado do nó, sempre dentro da tela. */
  const place = () => {
    const el = card.current;
    const from = id ? nodeElement(id)?.getBoundingClientRect() : undefined;
    if (!el || !from) return;
    const gap = 4;
    const maxX = document.documentElement.clientWidth - el.offsetWidth - 8;
    const maxY = window.innerHeight - el.offsetHeight - 8;
    let x = from.right + gap;
    let y = from.top;
    if (x > maxX) x = from.left - el.offsetWidth - gap;
    if (x < 8) {
      x = from.left;
      y = from.bottom + gap <= maxY ? from.bottom + gap : from.top - el.offsetHeight - gap;
    }
    el.style.left = `${Math.max(8, Math.min(x, maxX))}px`;
    el.style.top = `${Math.max(8, Math.min(y, maxY))}px`;
  };
  useLayoutEffect(place);

  useEffect(() => {
    if (!id) return;
    const node = nodeElement(id);
    const before = node?.getAttribute("aria-describedby");
    node?.setAttribute("aria-describedby", CARD);
    // bolha no document: com a fonte aberta, o Esc dela (captura no window) vem antes e não chega aqui
    const esc = (e: globalThis.KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setId(null);
      // o foco vai sempre ao dono do cartão, também quando quem o abriu foi o hover
      refocusing.current = true;
      nodeElement(id)?.focus();
      refocusing.current = false;
    };
    // ponteiro ou foco fora de nó, cartão e fonte
    const outside = (e: Event) => {
      if (!within(e.target, `${KEEP}, ${NODE}`)) setId(null);
    };
    // o foco saiu do documento (outra janela ou o navegador): não há focusin
    const away = () => setId(null);
    window.addEventListener("blur", away);
    document.addEventListener("keydown", esc);
    document.addEventListener("pointerdown", outside, true);
    document.addEventListener("focusin", outside);
    window.addEventListener("scroll", place, true);
    window.addEventListener("resize", place);
    return () => {
      if (before) node?.setAttribute("aria-describedby", before);
      else node?.removeAttribute("aria-describedby");
      window.removeEventListener("blur", away);
      document.removeEventListener("keydown", esc);
      document.removeEventListener("pointerdown", outside, true);
      document.removeEventListener("focusin", outside);
      window.removeEventListener("scroll", place, true);
      window.removeEventListener("resize", place);
    };
  }, [id]);

  return {
    id,
    card,
    place,
    show,
    focus: (e: FocusEvent) => {
      // o nó ou um número dentro dele
      const node = (e.target as HTMLElement).closest<HTMLElement>(NODE);
      if (node && !refocusing.current) show(node.dataset.id!);
    },
    /** Enter ou espaço no nó: abre e leva o foco ao primeiro número */
    key: (e: KeyboardEvent) => {
      const node = e.target as HTMLElement;
      if ((e.key !== "Enter" && e.key !== " ") || !node.matches(NODE)) return;
      e.preventDefault();
      flushSync(() => show(node.dataset.id!));
      card.current?.querySelector("button")?.focus();
    },
  };
}

type Props = { node: ReturnType<typeof runTree>["nodes"][number]; subtreeRunning: boolean; inferida: boolean; state: ReturnType<typeof useAgentCard> };

/** Especialista: com valor, o número abre a fonte; sem valor, "não declarado" e nenhum botão. Usado no nó e no cartão. */
export function EspecialistaLinha({ node }: { node: Pick<Node, "id" | "especialista" | "catalogo"> }) {
  return (
    <div>
      especialista:{" "}
      {node.especialista ? (
        <Num text={especialistaRotulo(node)} src={{ field: "especialista", runs: String(node.id) }} field="especialista" />
      ) : (
        "não declarado"
      )}
    </div>
  );
}

/** Juiz avalia, não tem filhos: a mesma regra vale para o nó e para o cartão. */
export const withSubtree = (n: { hasChildren: boolean; role: string | null }) => n.hasChildren && n.role !== "judge";

/** Aviso do equivalente em API: a mesma frase do FinOps, usada na Arquitetura e no cartão. */
export const ESTIMATIVA = "Equivalente em API (estimativa): tokens × preço de tabela. É ≈, não é cobrança.";

export function AgentCard({ node, subtreeRunning, inferida, state }: Props) {
  const withChildren = withSubtree(node);
  const temp = temperature(node.model, node.source);
  // nó do ledger da fábrica sem chamada nem início: a sessão ainda não rodou (não é zero, nem falta de dado)
  const naoRodou = (m: Metric) => node.source === "fabrica" && m.calls === 0 && m.startedAt === null;
  return (
    <div
      ref={state.card}
      id={CARD}
      data-testid={CARD}
      className="agent-card"
      style={withChildren ? { width: "min(400px, calc(100vw - 16px))" } : undefined}
      role="group"
      aria-label={`Cartão do agente ${firstLine(node.name)}`}
    >
      <p><strong>{node.papel}</strong></p>
      <p className="one-line">{firstLine(node.name)}</p>
      <EspecialistaLinha node={node} />
      <p>temperatura: {temp.text}</p>
      {temp.source && <p className="muted">fonte da temperatura: {temp.source}</p>}
      <p>esforço: {esforcoTexto(node.effort)}</p>
      {/* lado a lado: empilhadas, o cartão dobra de altura e cobre os nós vizinhos */}
      <div className="columns">
        <section data-testid="card-own" aria-labelledby="card-own-title">
          <h3 id="card-own-title">Só este agente</h3>
          <Fields metric={node.own} runs={[node.id]} fields={CARD_FIELDS} running={node.status === "running"} naoRodou={naoRodou(node.own)} />
          <p>
            contexto máximo:{" "}
            {/* sem contexto não há chamada a apontar: texto puro, sem botão */}
            {node.maxContext !== null ? (
              <Num text={node.maxContext.toLocaleString("pt-BR")} src={{ field: "contexto", runs: String(node.id) }} field="contexto" />
            ) : (
              NONE
            )}
            {(node.maxContext ?? 0) > 200_000 && <strong> &gt;200k</strong>}
          </p>
        </section>
        {withChildren && (
          <section data-testid="card-subtree" aria-labelledby="card-subtree-title">
            <h3 id="card-subtree-title">Com os filhos</h3>
            <Fields metric={node.subtree} runs={node.subtreeRuns} fields={CARD_FIELDS} running={subtreeRunning} naoRodou={naoRodou(node.subtree)} />
          </section>
        )}
      </div>
      {node.role === "judge" && (
        <>
          <p>veredito: {node.judgment?.verdict ?? NONE}</p>
          <p>passes: {node.judgment?.passes ?? NONE}</p>
          <p>tipo: {node.judgment?.judgeType ?? NONE}</p>
          <p>início: {node.startedAt ? dateTime(node.startedAt) : NONE}</p>
          <p>duração: {node.startedAt && node.endedAt ? duration(Date.parse(node.endedAt) - Date.parse(node.startedAt)) : NONE}</p>
          {inferida && <p>ligação: inferida</p>}
        </>
      )}
      <p className="muted">{ESTIMATIVA}</p>
      {node.source === "codex" && <p className="muted">{CODEX_ASSUMPTION}</p>}
    </div>
  );
}
