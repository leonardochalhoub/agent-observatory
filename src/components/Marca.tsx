"use client";
import { useState } from "react";
import { COOKIE_LOGO } from "@/lib/tema";
import { t } from "@/lib/idioma";
import { useIdioma } from "./Idioma";
import "./marca.css";

/** O nome identifica o produto; o botão do telescópio apaga o brilho até o próximo hover do mouse. */
export function Marca({ inicial }: { inicial: boolean }) {
  useIdioma();
  const [acesa, setAcesa] = useState(inicial);
  /** Acende ou apaga o brilho da marca e guarda a escolha num cookie. */
  const muda = (agora: boolean) => {
    document.cookie = `${COOKIE_LOGO}=1; path=/; max-age=${agora ? 31536000 : 0}; samesite=lax`;
    setAcesa(agora);
  };
  return (
    <div
      className="marca"
      data-acesa={acesa || undefined}
      onPointerEnter={(e) => {
        if (e.pointerType === "mouse") muda(true);
      }}
    >
      <button
        type="button"
        className="marca-botao"
        data-testid="marca-telescopio"
        aria-label={t("Telescópio")}
        aria-pressed={acesa}
        onClick={(e) => {
          muda(false);
          if (e.detail > 0) e.currentTarget.blur();
        }}
      >
        <svg className="marca-icone" viewBox="0 0 32 32" aria-hidden="true" focusable="false">
          <defs>
            <radialGradient id="marca-miolo"><stop className="miolo-1" offset="0" /><stop className="miolo-2" offset=".55" /><stop className="miolo-3" offset="1" /></radialGradient>
            <radialGradient id="marca-noite"><stop className="noite-1" offset="0" /><stop className="noite-2" offset=".28" /><stop className="noite-3" offset=".6" /><stop className="noite-4" offset="1" /></radialGradient>
            <radialGradient id="marca-dia"><stop className="dia-1" offset="0" /><stop className="dia-2" offset=".45" /><stop className="dia-3" offset="1" /></radialGradient>
          </defs>
          <g className="halo"><circle cx="27" cy="6" r="13" fill="url(#marca-noite)" /><circle cx="27" cy="6" r="16.25" fill="url(#marca-dia)" /></g>
          <g className="luneta"><rect x="4" y="11" width="20" height="8" rx="2" /><path d="M19 11V19" /></g>
          <path d="M15 19V23.5M15 23.5 8.5 29.5M15 23.5 21.5 29.5" />
          <g className="estrela"><path d="M27 2.3 28.2 5 31 6 28.2 7 27 9.7 25.8 7 23 6 25.8 5Z" /><path className="acesa" d="M27 2.3 28.2 5 31 6 28.2 7 27 9.7 25.8 7 23 6 25.8 5Z" /></g>
        </svg>
      </button>
      <span className="marca-nome">Agent Observatory</span>
      <svg className="marca-ceu" viewBox="0 -12 160 24" aria-hidden="true" focusable="false">
        <path className="mira" d="M24.6 1.4 34.5-7.3" />
        <path className="v2" d="M36-8.3 46-3.3" /><path className="v3" d="M46-3.3 57-5.8" /><path className="v4" d="M57-5.8 64 .5" /><path className="v5" d="M64 .5 75-4.3" />
        <circle className="v1" cx="36" cy="-8.3" r="1.1" /><circle className="v2" cx="46" cy="-3.3" r="1.4" /><circle className="v3" cx="57" cy="-5.8" r="1.7" /><circle className="v4" cx="64" cy=".5" r="1.9" /><circle className="v5" cx="75" cy="-4.3" r="1.8" />
      </svg>
    </div>
  );
}
