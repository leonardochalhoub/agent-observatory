"use client";
import { useEffect, useMemo, useState } from "react";
import { t } from "@/lib/idioma";
import { comHora } from "@/lib/titulo";
import { lanesOf } from "@/lib/timeline";
import type { ListedRun, runTree } from "@/server/metrics";
import { tipoNaTela } from "./AgentCard";
import { Capped } from "./Capped";
import { useBusca } from "./data";
import { Estado } from "./Estado";
import { Fields } from "./Fields";
import { dateTime, firstLine, NO_DATA, STATUS } from "./format";
import { useIdioma } from "./Idioma";
import { Num } from "./Provenance";
import { abre } from "./openable";

const LANE_FIELDS = ["duracao", "usd", "total"];
/** Instante em milissegundos escrito como data e hora na tela; sem instante, o texto de falta de dado. */
const at = (ms: number | null) => dateTime(ms === null ? null : new Date(ms).toISOString());

/**
 * Nome do juiz a mostrar depois do papel "JUIZ" (em negrito). Nome vazio ou igual ao papel
 * ("juiz" / "judge", qualquer caixa, com espaços) não repete: devolve null.
 */
export function nomeDoJuiz(name: string | null | undefined): string | null {
  const first = firstLine(name ?? "").trim();
  return first === "" || ["juiz", "judge"].includes(first.toLowerCase()) ? null : first;
}

type Faixa = { judge: boolean; name: string; tipo: string | null };
/** Parte do rótulo da faixa em negrito: "JUIZ", ou o nome do agente. */
const negrito = (l: Faixa) => (l.judge ? t("JUIZ") : firstLine(l.name));
/** O que vem depois do negrito: nome e tipo do juiz. Agente que não é juiz não tem nada aqui. */
const depois = (l: Faixa) => (l.judge ? `${nomeDoJuiz(l.name) ? ` ${nomeDoJuiz(l.name)}` : ""} · ${t("tipo: {tipo}", { tipo: tipoNaTela(l.tipo) })}` : "");

/** Linha do tempo de uma execução: uma faixa por agente sobre o mesmo eixo. Mostra carregando ou erro com "Tentar de novo"; execução fora da lista aparece como não encontrada. */
export function Timeline({ run }: { run: string }) {
  useIdioma();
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
  if (list && !known) return <Estado tipo="vazio" texto={t("Execução não encontrada.")} acao={{ rotulo: t("Voltar às execuções"), href: "/execucoes" }} />;
  if (!tree || !line) {
    /** Pede de novo a lista de execuções e a árvore. */
    const tentar = () => {
      lista.tentar();
      arvore.tentar();
    };
    return lista.falhou || arvore.falhou ? <Estado tipo="erro" acao={{ rotulo: t("Tentar de novo"), onClick: tentar }} /> : <Estado tipo="carregando" />;
  }

  const nodes = new Map(tree.nodes.map((n) => [n.id, n]));
  // rótulo repetido na execução ganha a hora de início da faixa, como no grafo e na Tabela
  const rotulos = comHora(line.lanes.map((l) => ({ id: l.id, texto: negrito(l) + depois(l), inicio: l.startMs === null ? null : new Date(l.startMs).toISOString() })));
  // a fonte do eixo são só as execuções cujo horário gravado é o mostrado
  const sane = line.lanes.filter((l) => !l.reversed);
  /** Fonte de um horário do eixo: o campo e os ids, separados por vírgula, das execuções que gravaram exatamente aquele instante; horários invertidos não contam. */
  const source = (field: "inicio" | "fim", instante: number) => ({
    field,
    runs: sane.filter((l) => (field === "inicio" ? l.startMs : l.endMs) === instante).map((l) => l.id).join(","),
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
          {t("Início:")}{" "}
          <span data-testid="axis-start">
            {fromMs === null ? t(NO_DATA) : (
              <>
                {before && `${t("antes de")} `}
                <Num text={at(fromMs)} src={source(startField, fromMs)} field={startField} />
              </>
            )}
          </span>
        </span>
        <span>
          {t("Fim:")}{" "}
          <span data-testid="axis-end">
            {agora ? t("agora, {quando}", { quando: at(toMs) }) : toMs === null ? t(NO_DATA) : <Num text={at(toMs)} src={source(endField, toMs)} field={endField} />}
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
                  <strong data-operacao={l.judge ? undefined : true}>{negrito(l)}</strong>
                  {rotulos.get(l.id)!.slice(negrito(l).length)}
                  {` · ${t(STATUS[nodes.get(l.id)!.status]!)}`}
                  {l.inferred && ` ${t("(inferido)")}`}
                  {l.noStart && ` · ${t("sem início registrado")}`}
                  {!l.noStart && !l.running && l.endMs === null && ` · ${t("sem fim registrado")}`}
                  {l.reversed && ` · ${t("horários inconsistentes: fim antes do início")}`}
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
