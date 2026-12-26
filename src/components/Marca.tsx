"use client";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useState } from "react";
import { abaDe } from "./ThemeButton";
import { comFactory, useFactory } from "./FactoryNoTopo";
import { COOKIE_LOGO } from "@/lib/tema";
import { canonico } from "@/lib/endereco";
import "./marca.css";

/** O ícone do painel (o mesmo desenho de `app/icon.svg`) e o nome, que levam ao começo. Os desenhos são enfeite: o nome já diz o que é. O mouse em cima acende o logo, e ele fica aceso, também nas outras páginas (o cookie), até um clique. O `Link` troca de página sem recarregar: recarregada com o mouse ainda em cima, a página acenderia de novo o logo que o clique apagou. */
export function Marca({ inicial }: { inicial: boolean }) {
  const [acesa, setAcesa] = useState(inicial);
  const noDashboard = abaDe(canonico(usePathname()), useSearchParams().has("run")) === "Dashboard";
  const inicio = comFactory("/", useFactory());
  const muda = (agora: boolean) => {
    document.cookie = `${COOKIE_LOGO}=1; path=/; max-age=${agora ? 31536000 : 0}; samesite=lax`;
    setAcesa(agora);
  };
  return (
    <strong>
      <Link
        className="marca"
        href={inicio}
        prefetch={false}
        data-acesa={acesa || undefined}
        onPointerEnter={(e) => {
          // o toque não acende: não há mouse para passar
          if (e.pointerType === "mouse") muda(true);
        }}
        onClick={(e) => {
          muda(false);
          // o clique do mouse larga o foco: com ele preso aqui, a próxima tecla acenderia a estrela
          if (e.detail > 0) e.currentTarget.blur();
          // já no Dashboard o clique só apaga: o período escolhido continua
          if (noDashboard) e.preventDefault();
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
        <span className="marca-nome">Agent Observatory</span>
        <svg className="marca-ceu" viewBox="0 -12 160 24" aria-hidden="true" focusable="false">
          <path className="mira" d="M24.6 1.4 34.5-7.3" />
          <path className="v2" d="M36-8.3 46-3.3" /><path className="v3" d="M46-3.3 57-5.8" /><path className="v4" d="M57-5.8 64 .5" /><path className="v5" d="M64 .5 75-4.3" />
          <circle className="v1" cx="36" cy="-8.3" r="1.1" /><circle className="v2" cx="46" cy="-3.3" r="1.4" /><circle className="v3" cx="57" cy="-5.8" r="1.7" /><circle className="v4" cx="64" cy=".5" r="1.9" /><circle className="v5" cx="75" cy="-4.3" r="1.8" />
        </svg>
      </Link>
    </strong>
  );
}
