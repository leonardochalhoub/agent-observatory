"use client";
import type { Metric, Node, runTree } from "@/server/metrics";
import { CARD_FIELDS, CODEX_ASSUMPTION, Fields } from "./Fields";
import { classeDaAbertura, especialistaRotulo } from "@/lib/papel";
import { esforcoTexto } from "@/lib/esforco";
import { temperature } from "@/lib/temperature";
import { dateTime, duration, firstLine } from "./format";
import { Num } from "./Provenance";

const NONE = "não registrado";

type Props = { node: ReturnType<typeof runTree>["nodes"][number]; subtreeRunning: boolean; inferida: boolean };

/** Especialista: com valor, o número abre a fonte; sem valor, o que a sessão é (`semEspecialista`) e nenhum botão. Usado no nó e no cartão. */
export function EspecialistaLinha({ node }: { node: Pick<Node, "id" | "especialista" | "catalogo" | "semEspecialista" | "abertura"> }) {
  return (
    <div>
      especialista:{" "}
      {node.especialista ? (
        <Num text={especialistaRotulo(node)} src={{ field: "especialista", runs: String(node.id) }} field="especialista" />
      ) : (
        <span className={classeDaAbertura(node.abertura)}>{especialistaRotulo(node)}</span>
      )}
    </div>
  );
}

/** Juiz avalia, não tem filhos: a mesma regra vale para o nó e para o cartão. */
export const withSubtree = (n: { hasChildren: boolean; role: string | null }) => n.hasChildren && n.role !== "judge";

/** Aviso do equivalente em API: a mesma frase do FinOps, usada na Arquitetura e no cartão. */
export const ESTIMATIVA = "Equivalente em API (estimativa): tokens × preço de tabela. É ≈, não é cobrança.";

export function AgentCard({ node, subtreeRunning, inferida }: Props) {
  const withChildren = withSubtree(node);
  const temp = temperature(node.model, node.source);
  // nó do ledger da fábrica sem chamada nem início: a sessão ainda não rodou (não é zero, nem falta de dado)
  const naoRodou = (m: Metric) => node.source === "fabrica" && m.calls === 0 && m.startedAt === null;
  return (
    <div data-testid="agent-card" className="agent-card" role="group" aria-label={`Cartão do agente ${firstLine(node.name)}`}>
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
            {(node.maxContext ?? 0) > 200_000 && <strong className="selo-warn"> &gt;200k</strong>}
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
