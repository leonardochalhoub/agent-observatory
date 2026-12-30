"use client";
// F63 aviso-no-canto: os avisos do painel num cartão no canto, com x. Fechado fica fechado (no navegador, se houver).
import { useEffect, useLayoutEffect, useState, type RefObject } from "react";
import { t } from "@/lib/idioma";
import { int } from "./format";
import { lugarDoAviso, podaFechadas, visiveis } from "./avisos";
import "./avisos.css";

export type AvisoCanto = { chave: string; texto: string; segunda: string; href: string };

const GUARDA = "obs-avisos-fechados";

/** Avisos fechados guardados no navegador; sem armazenamento, lista vazia. */
function lerFechadas(): string[] {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(GUARDA) ?? "[]");
    return Array.isArray(v) ? v.filter((c): c is string => typeof c === "string") : [];
  } catch {
    return []; // sem localStorage (bloqueado ou cheio) o x vale só nesta página
  }
}

/** Guarda os avisos fechados; sem armazenamento, valem só nesta página. */
function gravaFechadas(lista: string[]) {
  try {
    localStorage.setItem(GUARDA, JSON.stringify(lista));
  } catch {
    // sem localStorage: o x continua valendo na memória
  }
}

type LugarNaJanela = { top?: number; left?: number; right?: number; bottom?: string; width: number; compacto: boolean };

/** Acima de 900 px: canto de baixo à direita, acima do rodapé (o alto da página tem a faixa e os indicadores). Até 900: abaixo da barra do topo. */
function lugarNaPagina(): LugarNaJanela {
  const barra = document.querySelector("header.top")?.getBoundingClientRect().bottom ?? 0;
  const lugar = lugarDoAviso({ largura: window.innerWidth, barra, cabBase: 0, botoesEsq: 0, botoesDir: 0, fimDoTexto: 0 });
  if (lugar.compacto) return lugar;
  // --rodape-alto é a altura do rodapé ([data-testid=rodape]): 8 px acima dele, com a página no fim ou não
  return { right: 24, bottom: "calc(var(--rodape-alto) + 8px)", width: 360, compacto: false };
}

/** Diz se dois lugares do aviso são o mesmo. */
const iguais = (a: LugarNaJanela | null, b: LugarNaJanela) => a !== null && a.top === b.top && a.left === b.left && a.width === b.width && a.compacto === b.compacto;

/** `avisos` é null sem dados (carregando): então o x guardado não é podado. `cabRef` é a linha do título: o lugar é medido de novo quando ela muda. */
export function Avisos({ avisos, cabRef }: { avisos: AvisoCanto[] | null; cabRef: RefObject<HTMLDivElement | null> }) {
  const [fechadas, setFechadas] = useState<string[]>(lerFechadas);
  const [aberta, setAberta] = useState(false);
  const [lugar, setLugar] = useState<LugarNaJanela | null>(null);

  // mede a cada desenho; e de novo quando a janela muda ou a fonte entra. Só troca o estado se o lugar mudou
  useLayoutEffect(() => {
    const cab = cabRef.current;
    if (!cab) return;
    /** Mede o lugar do aviso e só troca se mudou. */
    const mede = () => {
      const novo = lugarNaPagina();
      setLugar((atual) => (iguais(atual, novo) ? atual : novo));
    };
    mede();
    const observa = new ResizeObserver(mede);
    observa.observe(cab);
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

  /** Fecha os avisos à vista. */
  const fecha = () => setFechadas((f) => [...f, ...vistos.filter((c) => !f.includes(c))]);
  const { compacto, ...estilo } = lugar;

  return (
    <div className="aviso-canto" data-testid="aviso-canto" role="status" data-compacto={compacto || undefined} style={estilo}>
      <div className="aviso-canto-corpo">
        {mostra.length === 1 ? (
          <>
            <p className="aviso-canto-frase" data-testid="aviso-frase">
              <span aria-hidden="true">⚠ </span>
              {mostra[0].texto}
            </p>
            <p className="aviso-canto-segunda">
              {mostra[0].segunda} <a href={mostra[0].href}>{t("Ver detalhes")}</a>
            </p>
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
