"use client";
import { useLayoutEffect, useRef } from "react";
import { especialistaRotulo } from "@/lib/papel";
import { temperature } from "@/lib/temperature";
import type { runTree } from "@/server/metrics";
import { dateTime, firstLine, LABELS, value } from "./format";

type No = ReturnType<typeof runTree>["nodes"][number];
const NONE = "não registrado";
const MARGEM = 8;
const FOLGA = 4;

/** Balão do mouse ou do foco: só texto, sem controles. Os números são os do cartão (mesma `value`). */
export function Balao({ node, de }: { node: No; de: HTMLElement }) {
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
  return (
    <div ref={ref} id="node-balloon" data-testid="node-balloon" role="tooltip" className="balao">
      <div>
        <strong>{node.papel}</strong> · {firstLine(node.name)}
      </div>
      <div data-testid="balloon-usd">{LABELS.usd}: {value(node.own, "usd", running, naoRodou)}</div>
      <div data-testid="balloon-tokens">{LABELS.total}: {value(node.own, "total", running, naoRodou)}</div>
      <div data-testid="balloon-tempo">{LABELS.duracao}: {value(node.own, "duracao", running, naoRodou)}</div>
      <div>contexto máximo: {node.maxContext !== null ? node.maxContext.toLocaleString("pt-BR") : NONE}</div>
      <div>temperatura: {temperature(node.model, node.source).text}</div>
      <div>especialista: {node.especialista ? especialistaRotulo(node) : "não declarado"}</div>
      {node.role === "judge" && (
        <>
          <div>veredito: {node.judgment?.verdict ?? NONE}</div>
          <div>passes: {node.judgment?.passes ?? NONE}</div>
          <div>tipo: {node.judgment?.judgeType ?? NONE}</div>
          <div>início: {dateTime(node.own.startedAt)}</div>
        </>
      )}
    </div>
  );
}
