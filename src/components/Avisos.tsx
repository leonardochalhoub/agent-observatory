"use client";
// F63 aviso-no-canto: os avisos do painel num cartão no canto, com x. Fechado fica fechado (no navegador, se houver).
import { useEffect, useLayoutEffect, useState, type RefObject } from "react";
import { t } from "@/lib/idioma";
import { int } from "./format";
import { lugarDoAviso, podaFechadas, visiveis, type Lugar, type Medidas } from "./avisos";
import "./avisos.css";

export type AvisoCanto = { chave: string; texto: string; segunda: string; href: string };

const GUARDA = "obs-avisos-fechados";

function lerFechadas(): string[] {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(GUARDA) ?? "[]");
    return Array.isArray(v) ? v.filter((c): c is string => typeof c === "string") : [];
  } catch {
    return []; // sem localStorage (bloqueado ou cheio) o x vale só nesta página
  }
}

function gravaFechadas(lista: string[]) {
  try {
    localStorage.setItem(GUARDA, JSON.stringify(lista));
  } catch {
    // sem localStorage: o x continua valendo na memória
  }
}

/** Texto de um elemento até o fim da última palavra (a folga entre o título e os botões). */
function fimDoTexto(el: Element | null): number {
  if (!el) return 0;
  const r = document.createRange();
  r.selectNodeContents(el);
  return r.getBoundingClientRect().right;
}

function medidas(cab: HTMLElement): Medidas {
  const periodos = cab.querySelector(".dashboard-periodos")!.getBoundingClientRect();
  return {
    largura: window.innerWidth,
    barra: document.querySelector("header.top")?.getBoundingClientRect().bottom ?? 0,
    cabBase: cab.getBoundingClientRect().bottom,
    botoesEsq: periodos.left,
    botoesDir: periodos.right,
    fimDoTexto: Math.max(fimDoTexto(cab.querySelector("h1")), fimDoTexto(cab.querySelector(".dashboard-periodo-texto"))),
  };
}

const iguais = (a: Lugar | null, b: Lugar) => a !== null && a.top === b.top && a.left === b.left && a.width === b.width && a.compacto === b.compacto;

/** `avisos` é null sem dados (carregando): então o x guardado não é podado. `cabRef` é a linha do título, de onde sai o lugar. */
export function Avisos({ avisos, cabRef }: { avisos: AvisoCanto[] | null; cabRef: RefObject<HTMLDivElement | null> }) {
  const [fechadas, setFechadas] = useState<string[]>(lerFechadas);
  const [aberta, setAberta] = useState(false);
  const [lugar, setLugar] = useState<Lugar | null>(null);

  // mede a cada desenho; e de novo quando a janela muda, a fonte entra ou o grupo de período muda de largura (ancorado à direita, ele desloca a esquerda). Só troca o estado se o lugar mudou
  useLayoutEffect(() => {
    const cab = cabRef.current;
    if (!cab) return;
    const mede = () => {
      const novo = lugarDoAviso(medidas(cab));
      setLugar((atual) => (iguais(atual, novo) ? atual : novo));
    };
    mede();
    const observa = new ResizeObserver(mede);
    observa.observe(cab);
    const grupo = cab.querySelector(".dashboard-periodos");
    if (grupo) observa.observe(grupo);
    window.addEventListener("resize", mede);
    void document.fonts?.ready.then(mede);
    return () => {
      observa.disconnect();
      window.removeEventListener("resize", mede);
    };
  });

  // problema que saiu da resposta sai dos fechados; se voltar, aparece de novo
  useEffect(() => {
    if (!avisos) return;
    const chaves = avisos.map((a) => a.chave);
    setFechadas((f) => {
      const n = podaFechadas(f, chaves);
      return n.length === f.length ? f : n;
    });
  });

  useEffect(() => gravaFechadas(fechadas), [fechadas]);

  const vistos = avisos ? visiveis(avisos.map((a) => a.chave), fechadas) : [];
  const mostra = avisos?.filter((a) => vistos.includes(a.chave)) ?? [];
  if (!lugar || mostra.length === 0) return null;

  const fecha = () => setFechadas((f) => [...f, ...vistos.filter((c) => !f.includes(c))]);
  const estilo = { top: lugar.top, left: lugar.left, width: lugar.width };

  return (
    <div className="aviso-canto" data-testid="aviso-canto" role="status" data-compacto={lugar.compacto || undefined} style={estilo}>
      <div className="aviso-canto-corpo">
        {mostra.length === 1 ? (
          <>
            <div className="aviso-canto-linha">
              <p className="aviso-canto-frase" data-testid="aviso-frase">
                <span aria-hidden="true">⚠ </span>
                {mostra[0].texto}
              </p>
              <a href={mostra[0].href}>{t("Ver detalhes")}</a>
            </div>
            <p className="aviso-canto-segunda">{mostra[0].segunda}</p>
          </>
        ) : (
          <>
            <p className="aviso-canto-frase">{t("{n} avisos do painel", { n: int(mostra.length) })}</p>
            <button type="button" aria-expanded={aberta} aria-controls="aviso-canto-lista" onClick={() => setAberta((v) => !v)}>
              {t("Ver detalhes")}
            </button>
            {aberta && (
              <ul id="aviso-canto-lista" data-testid="aviso-canto-lista" className="aviso-canto-lista">
                {mostra.map((a) => (
                  <li key={a.chave}>
                    <span data-testid="aviso-frase">
                      <span aria-hidden="true">⚠ </span>
                      {a.texto}
                    </span>{" "}
                    <a href={a.href}>{t("Ver detalhes")}</a>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </div>
      <button type="button" className="aviso-canto-x" aria-label={t("Fechar aviso")} onClick={fecha}>
        ×
      </button>
    </div>
  );
}
