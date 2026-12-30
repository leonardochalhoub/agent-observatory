"use client";
import { useEffect } from "react";

/** Toda navegação aqui é de página inteira: o anunciador de rota do Next nunca fala e é um shadow root fora do alcance da varredura. */
export function Announcer() {
  useEffect(() => {
    /** Remove o anunciador de rota do Next sempre que ele aparece. */
    const drop = () => document.querySelector("next-route-announcer")?.remove();
    drop();
    const observer = new MutationObserver(drop);
    observer.observe(document.body, { childList: true });
    return () => observer.disconnect();
  }, []);
  return null;
}
