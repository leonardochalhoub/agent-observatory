"use client";
import type { ReactNode } from "react";
import { type Chave, t, traduz } from "@/lib/idioma";
import type { Metric, Node, runTree } from "@/server/metrics";
import { CARD_FIELDS, CODEX_ASSUMPTION, Fields } from "./Fields";
import { classeDaAbertura, especialistaRotulo, papelNaTela, TIPO_JUIZ, tipoDoJuiz } from "@/lib/papel";
import { temperature } from "@/lib/temperature";
import { dateTime, duration, firstLine, int } from "./format";
import { useIdioma } from "./Idioma";
import { Num } from "./Provenance";

const NONE: Chave = "não registrado";

type Props = { node: ReturnType<typeof runTree>["nodes"][number]; subtreeRunning: boolean; inferida: boolean; antes?: ReactNode };

/** Especialista: com valor, o número abre a fonte; sem valor, o que a sessão é (`semEspecialista`) e nenhum botão. Usado no nó e no cartão. */
export function EspecialistaLinha({ node }: { node: Pick<Node, "id" | "especialista" | "catalogo" | "semEspecialista" | "abertura"> }) {
  return (
    <div>
      {t("especialista:")}{" "}
      {node.especialista ? (
        <Num text={especialistaRotulo(node)} src={{ field: "especialista", runs: String(node.id) }} field="especialista" />
      ) : (
        <span className={classeDaAbertura(node.abertura)}>{especialistaRotulo(node)}</span>
      )}
    </div>
  );
}

/** Tipo de juiz conhecido sai no idioma; o que o painel não conhece sai como veio. */
export const tipoNaTela = (tipo: string | null | undefined): string =>
  !tipo ? t(NONE) : Object.values(TIPO_JUIZ).includes(tipo) ? tipoDoJuiz(tipo) : tipo;

/** Juiz avalia, não tem filhos: a mesma regra vale para o nó e para o cartão. */
export const withSubtree = (n: { hasChildren: boolean; role: string | null }) => n.hasChildren && n.role !== "judge";

/** Aviso do equivalente em API: a mesma frase do FinOps, usada na Arquitetura e no cartão. */
export const ESTIMATIVA: Chave = "Equivalente em API (estimativa): tokens × preço de tabela. É ≈, não é cobrança.";

/** Cartão de um agente no grafo, com papel, modelo, esforço, temperatura e os números dele e da subárvore; número que falta aparece como sem dado, e texto que falta, como não registrado. */
export function AgentCard({ node, subtreeRunning, inferida, antes }: Props) {
  useIdioma();
  const withChildren = withSubtree(node);
  // nó do ledger da fábrica sem chamada nem início: a sessão ainda não rodou (não é zero, nem falta de dado)
  /** Verdadeiro para agente do registro da Factory que ainda não rodou: sem chamada nem início, o que não é zero nem falta de dado. */
  const naoRodou = (m: Metric) => node.source === "fabrica" && m.calls === 0 && m.startedAt === null;
  const titulado = !!node.titulo;
  const fatos = node.fatosAgente;
  const papel = fatos?.papel === "executor" ? "worker" : fatos?.papel;
  const rotulo = papel === "supervisora" ? t("SUPERVISORA") : papel === "juíza" ? t("JUÍZA") : papel ? papelNaTela(papel) : t(NONE);
  const modelos = fatos?.modelos ?? [];
  const esforcos = fatos?.esforcos ?? (node.effort ? [node.effort] : []);
  const temp = temperature(node.model, node.source);
  const temperaturaLinhas = (
    <>
      <p>{t("temperatura: {t}", { t: traduz(temp.text) })}</p>
      {temp.source && <p className="muted fonte-temperatura">{t("fonte da temperatura: {fonte}", { fonte: traduz(temp.source) })}</p>}
    </>
  );
  const precos = (
    <>
      <p className="muted">{t(ESTIMATIVA)}</p>
      {node.source === "codex" && <p className="muted">{t(CODEX_ASSUMPTION)}</p>}
    </>
  );
  return (
    <div data-testid="agent-card" className="agent-card" role="group" aria-label={t("Cartão do agente {nome}", { nome: firstLine(node.name) })}>
      {antes}
      <p><strong>{rotulo}</strong></p>
      {/* dado: igual nos três idiomas */}
      <p className="agente-nome" data-testid="agente-nome" data-operacao>{fatos?.nome ?? t(NONE)}</p>
      {titulado && <p className="titulo-agente" data-testid="agente-titulo">{node.titulo}</p>}
      <p>{t("Especialidade")} {fatos?.especialidade ?? t(NONE)}</p>
      <p>{t("Modelo")} {modelos.length ? modelos.map((modelo, i) => <strong key={modelo}>{i ? " · " : ""}{modelo}</strong>) : t(NONE)}</p>
      <p>{t("Esforço")} {esforcos.length ? esforcos.join(" · ") : t(NONE)}</p>
      {!titulado && temperaturaLinhas}
      {/* lado a lado: empilhadas, o cartão dobra de altura e cobre os nós vizinhos */}
      <div className="columns">
        <section data-testid="card-own" aria-labelledby="card-own-title">
          <h3 id="card-own-title">{t("Só este agente")}</h3>
          <Fields metric={node.own} runs={[node.id]} fields={CARD_FIELDS} running={node.status === "running"} naoRodou={naoRodou(node.own)} />
          <p>
            {t("contexto máximo:")}{" "}
            {/* sem contexto não há chamada a apontar: texto puro, sem botão */}
            {node.maxContext !== null ? (
              <Num text={int(node.maxContext)} src={{ field: "contexto", runs: String(node.id) }} field="contexto" />
            ) : (
              t(NONE)
            )}
            {(node.maxContext ?? 0) > 200_000 && <strong className="selo-warn"> &gt;200k</strong>}
          </p>
        </section>
        {withChildren && (
          <section data-testid="card-subtree" aria-labelledby="card-subtree-title">
            <h3 id="card-subtree-title">{t("Com os filhos")}</h3>
            <Fields metric={node.subtree} runs={node.subtreeRuns} fields={CARD_FIELDS} running={subtreeRunning} naoRodou={naoRodou(node.subtree)} />
          </section>
        )}
      </div>
      {node.role === "judge" && (
        <>
          <p>{t("veredito: {v}", { v: node.judgment?.verdict ?? t(NONE) })}</p>
          <p>{t("passes: {n}", { n: node.judgment?.passes ?? t(NONE) })}</p>
          <p>{t("tipo: {tipo}", { tipo: tipoNaTela(node.judgment?.judgeType) })}</p>
          <p>{t("início: {quando}", { quando: node.startedAt ? dateTime(node.startedAt) : t(NONE) })}</p>
          <p>{t("duração: {tempo}", { tempo: node.startedAt && node.endedAt ? duration(Date.parse(node.endedAt) - Date.parse(node.startedAt)) : t(NONE) })}</p>
          {inferida && <p>{t("ligação: inferida")}</p>}
        </>
      )}
      {titulado ? (
        <details className="card-detalhes" data-testid="card-detalhes">
          <summary>{t("Ver detalhes")}</summary>
          {temperaturaLinhas}
          {precos}
        </details>
      ) : (
        precos
      )}
    </div>
  );
}
