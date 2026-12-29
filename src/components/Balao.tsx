"use client";
import { useLayoutEffect, useRef } from "react";
import { t, traduz } from "@/lib/idioma";
import { especialistaRotulo, rotuloPapel, TIPO_JUIZ, tipoDoJuiz } from "@/lib/papel";
import { esforcoTexto } from "@/lib/esforco";
import { temperature } from "@/lib/temperature";
import type { runTree } from "@/server/metrics";
import { dateTime, firstLine, int, LABELS, modeloCurto, value } from "./format";
import { useIdioma } from "./Idioma";

type No = ReturnType<typeof runTree>["nodes"][number];
const MARGEM = 8;
const FOLGA = 4;

/** Balão do mouse ou do foco: só texto, sem controles. Os números são os do cartão (mesma `value`). */
export function Balao({ node, de }: { node: No; de: HTMLElement }) {
  useIdioma();
  const ref = useRef<HTMLDivElement>(null);
  const running = node.status === "running";
  // nó do ledger da fábrica sem chamada nem início: a sessão ainda não rodou (não é zero, nem falta de dado)
  const naoRodou = node.source === "fabrica" && node.own.calls === 0 && node.own.startedAt === null;
  // posição: à direita do nó; sem espaço, à esquerda; sempre a 8 px ou mais das bordas da janela
  useLayoutEffect(() => {
    const balao = ref.current;
    if (!balao) return;
    const alvo = de.getBoundingClientRect();
    const { offsetWidth: w, offsetHeight: h } = balao;
    const [janelaW, janelaH] = [window.innerWidth, window.innerHeight];
    const direita = alvo.right + FOLGA;
    const esquerda = alvo.left - FOLGA - w;
    const x = direita + w + MARGEM <= janelaW ? direita : esquerda;
    balao.style.left = `${Math.max(MARGEM, Math.min(x, janelaW - MARGEM - w))}px`;
    balao.style.top = `${Math.max(MARGEM, Math.min(alvo.top, janelaH - MARGEM - h))}px`;
  });
  const juiz = node.role === "judge";
  const tipo = node.judgment?.judgeType;
  const temp = temperature(node.model, node.source);
  return (
    <div ref={ref} id="node-balloon" data-testid="node-balloon" role="tooltip" className="balao">
      <div>
        <strong>{juiz ? tipoDoJuiz(tipo) : rotuloPapel(node)}</strong> · {firstLine(node.name)}
        {node.model && (
          <>
            {" · "}
            <strong title={node.model} style={{ fontWeight: 600 }}>
              {modeloCurto(node.model)}
            </strong>
          </>
        )}
      </div>
      <div data-testid="balloon-usd">{t(LABELS.usd!)}: {value(node.own, "usd", running, naoRodou)}</div>
      <div data-testid="balloon-tokens">{t(LABELS.total!)}: {value(node.own, "total", running, naoRodou)}</div>
      <div data-testid="balloon-tempo">{t(LABELS.duracao!)}: {value(node.own, "duracao", running, naoRodou)}</div>
      <div>{t("contexto máximo: {n}", { n: node.maxContext !== null ? int(node.maxContext) : t("não registrado") })}</div>
      <div>{t("temperatura: {t}", { t: traduz(temp.text) })}</div>
      {temp.source && <div>{t("fonte da temperatura: {fonte}", { fonte: traduz(temp.source) })}</div>}
      <div>{t("Esforço")} {esforcoTexto(node.effort)}</div>
      <div>{t("especialista: {nome}", { nome: especialistaRotulo(node) })}</div>
      {juiz && (
        <>
          <div>{t("veredito: {v}", { v: node.judgment?.verdict ?? t("não registrado") })}</div>
          <div>{t("passes: {n}", { n: node.judgment?.passes ?? t("não registrado") })}</div>
          {/* os dois tipos conhecidos saem no idioma; outro valor sai como veio */}
          <div>{t("tipo: {tipo}", { tipo: !tipo ? t("não registrado") : Object.values(TIPO_JUIZ).includes(tipo) ? tipoDoJuiz(tipo) : tipo })}</div>
          <div>{t("início: {quando}", { quando: dateTime(node.own.startedAt) })}</div>
        </>
      )}
    </div>
  );
}
