"use client";
// A pausa é a da pílula ao vivo (data.ts): dados, quadro e desenho param e voltam juntos. Não guarda escolha no navegador.
import { useSyncExternalStore } from "react";
import { ouveAPausa, pausaAoVivo, pausadaAgora } from "./data";

/** `[pausado, alterna]`: se o movimento está pausado e o que trocar isso faz. No servidor é `false`. */
export function usePausa(): [boolean, () => void] {
  const pausa = useSyncExternalStore(ouveAPausa, pausadaAgora, () => false);
  return [pausa, () => pausaAoVivo(!pausadaAgora())];
}
