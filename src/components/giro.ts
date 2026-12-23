"use client";
// F18a giro: a escolha de pausar o movimento do grafo. Vale para todos os grafos da página e fica no navegador.
import { useSyncExternalStore } from "react";

type Escolha = "parado" | "girando";
const CHAVE = "giro";
const REDUZIDO = "(prefers-reduced-motion: reduce)";

// a escolha desta página; sem armazenamento no navegador ela vale até recarregar
let memoria: Escolha | null = null;
const ouvintes = new Set<() => void>();

function escolha(): Escolha | null {
  if (memoria) return memoria;
  try {
    const guardada = localStorage.getItem(CHAVE);
    // valor de outra versão conta como "girando"
    if (guardada !== null) return guardada === "parado" ? "parado" : "girando";
  } catch {
    // sem armazenamento: não há escolha guardada
  }
  return null;
}

// sem escolha, segue o "reduzir movimento" do sistema: com ele ligado, começa parado
const pausado = () => (escolha() ?? (window.matchMedia(REDUZIDO).matches ? "parado" : "girando")) === "parado";

function alterna() {
  memoria = pausado() ? "girando" : "parado";
  try {
    localStorage.setItem(CHAVE, memoria);
  } catch {
    // sem armazenamento: vale até recarregar
  }
  ouvintes.forEach((avisa) => avisa());
}

function inscreve(avisa: () => void) {
  ouvintes.add(avisa);
  const reduzido = window.matchMedia(REDUZIDO);
  reduzido.addEventListener("change", avisa);
  return () => {
    ouvintes.delete(avisa);
    reduzido.removeEventListener("change", avisa);
  };
}

/** `[pausado, alterna]`: se o movimento dos anéis está pausado e o que o botão faz. No servidor é `false`. */
export function usePausa(): [boolean, () => void] {
  const pausa = useSyncExternalStore(inscreve, pausado, () => false);
  return [pausa, alterna];
}
