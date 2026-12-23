"use client";
import { useEffect, useMemo, useState } from "react";
import { comHora } from "@/lib/titulo";
import { lanesOf } from "@/lib/timeline";
import type { ListedRun, runTree } from "@/server/metrics";
import { Capped } from "./Capped";
import { useBusca } from "./data";
import { Estado } from "./Estado";
import { Fields } from "./Fields";
import { dateTime, firstLine, NO_DATA, STATUS } from "./format";
import { Num } from "./Provenance";
import { abre } from "./openable";

const LANE_FIELDS = ["duracao", "usd", "total"];
const at = (ms: number | null) => dateTime(ms === null ? null : new Date(ms).toISOString());

/**
 * Nome do juiz a mostrar depois do papel "juiz" (em negrito). Nome vazio ou igual ao papel
 * ("juiz" / "judge", qualquer caixa, com espaços) não repete: devolve null.
 */
export function nomeDoJuiz(name: string | null | undefined): string | null {
  const first = firstLine(name ?? "").trim();
  return first === "" || ["juiz", "judge"].includes(first.toLowerCase()) ? null : first;
}

type Faixa = { judge: boolean; name: string; tipo: string | null };
/** Parte do rótulo da faixa em negrito: "juiz", ou o nome do agente. */
const negrito = (l: Faixa) => (l.judge ? "juiz" : firstLine(l.name));
/** O que vem depois do negrito: nome e tipo do juiz. Agente que não é juiz não tem nada aqui. */
const depois = (l: Faixa) => (l.judge ? `${nomeDoJuiz(l.name) ? ` ${nomeDoJuiz(l.name)}` : ""} · tipo: ${l.tipo ?? "não registrado"}` : "");

export function Timeline({ run }: { run: string }) {
  // mesma regra do grafo: só busca a árvore de um id que a lista mostra
  const lista = useBusca<{ runs: ListedRun[] }>(`/api/runs?id=${encodeURIComponent(run)}&limit=1`);
  const list = lista.data;
  const known = list?.runs.some((r) => String(r.id) === run && abre(r));
  const arvore = useBusca<ReturnType<typeof runTree>>(known ? `/api/runs/${run}/tree` : null);
  const tree = arvore.data;
  // "agora" da linha: árvore nova lê o relógio na própria renderização; com agente rodando, avança a cada segundo
  const [now, setNow] = useState(() => Date.now());
  const [visto, setVisto] = useState(tree);
  if (visto !== tree) {
    setVisto(tree);
    setNow(Date.now());
  }
  const rodando = tree?.nodes.some((n) => n.status === "running") ?? false;
  useEffect(() => {
    if (!rodando) return;
    const tique = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(tique);
  }, [rodando]);
  const line = useMemo(() => (tree ? { now, ...lanesOf(tree.nodes, now) } : null), [tree, now]);
  if (list && !known) return <Estado tipo="vazio" texto="Execução não encontrada." acao={{ rotulo: "Voltar às execuções", href: "/execucoes" }} />;
  if (!tree || !line) {
    const tentar = () => {
      lista.tentar();
      arvore.tentar();
    };
    return lista.falhou || arvore.falhou ? <Estado tipo="erro" acao={{ rotulo: "Tentar de novo", onClick: tentar }} /> : <Estado tipo="carregando" />;
  }

  const nodes = new Map(tree.nodes.map((n) => [n.id, n]));
  // rótulo repetido na execução ganha a hora de início da faixa, como no grafo e na Tabela
  const rotulos = comHora(line.lanes.map((l) => ({ id: l.id, texto: negrito(l) + depois(l), inicio: l.startMs === null ? null : new Date(l.startMs).toISOString() })));
  // a fonte do eixo são só as execuções cujo horário gravado é o mostrado
  const sane = line.lanes.filter((l) => !l.reversed);
  const source = (field: "inicio" | "fim", t: number) => ({
    field,
    runs: sane.filter((l) => (field === "inicio" ? l.startMs : l.endMs) === t).map((l) => l.id).join(","),
  });
  const { fromMs, toMs } = line;
  // ninguém começa na borda esquerda: ela é o fim de quem não tem início
  const before = !sane.some((l) => l.startMs === fromMs);
  // "agora" só quando a borda direita é mesmo o relógio; horário gravado à frente dele aparece com a própria fonte
  const agora = toMs === line.now && line.lanes.some((l) => l.running);
  const endField = sane.some((l) => l.endMs === toMs) ? "fim" : "inicio";
  const startField = before ? "fim" : "inicio";

  return (
    <>
      <p className="axis">
        <span>
          Início:{" "}
          <span data-testid="axis-start">
            {fromMs === null ? NO_DATA : (
              <>
                {before && "antes de "}
                <Num text={at(fromMs)} src={source(startField, fromMs)} field={startField} />
              </>
            )}
          </span>
        </span>
        <span>
          Fim:{" "}
          <span data-testid="axis-end">
            {agora ? `agora, ${at(toMs)}` : toMs === null ? NO_DATA : <Num text={at(toMs)} src={source(endField, toMs)} field={endField} />}
          </span>
        </span>
      </p>
      <Capped
        items={line.lanes}
        render={(shown) => (
          <ul className="timeline">
            {shown.map((l) => (
              <li key={l.id} data-testid="lane" data-external-id={l.externalId}>
                <div className="one-line">
                  <strong>{negrito(l)}</strong>
                  {rotulos.get(l.id)!.slice(negrito(l).length)}
                  {` · ${STATUS[nodes.get(l.id)!.status]}`}
                  {l.inferred && " (inferido)"}
                  {l.noStart && " · sem início registrado"}
                  {!l.noStart && !l.running && l.endMs === null && " · sem fim registrado"}
                  {l.reversed && " · horários inconsistentes: fim antes do início"}
                </div>
                <div className="lane" aria-hidden="true">
                  {l.bar && (
                    <>
                      <div data-testid="lane-bar" data-nostart={l.noStart} data-inferred={l.inferred} style={{ left: `${l.left}%`, width: `${l.width}%` }} />
                      {/* a barra é a duração exata; o traço marca o instante conhecido (início; sem ele, o fim), para um agente curto não sumir */}
                      <div data-testid="lane-start" style={{ left: `min(${l.noStart ? l.width : l.left}%, calc(100% - 2px))` }} />
                    </>
                  )}
                </div>
                <Fields metric={nodes.get(l.id)!.own} runs={[l.id]} fields={LANE_FIELDS} running={l.running} />
              </li>
            ))}
          </ul>
        )}
      />
    </>
  );
}
