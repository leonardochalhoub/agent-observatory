"use client";
import { useState } from "react";
import { GiroCompleto } from "@/components/GiroCompleto";
import { TesteSimples } from "@/components/TesteSimples";
import { useIdioma } from "@/components/Idioma";
import { t } from "@/lib/idioma";

// "Pergunta" é o padrão e mostra a tela de sempre; "Giro completo" mostra o giro da esteira
export default function Page() {
  // o idioma de agora: ao trocar, a página redesenha
  useIdioma();
  const [modo, setModo] = useState<"pergunta" | "giro">("pergunta");
  return (
    <>
      <div className="giro-modos">
        <button type="button" aria-pressed={modo === "pergunta"} onClick={() => setModo("pergunta")}>{t("Pergunta")}</button>
        <button type="button" aria-pressed={modo === "giro"} onClick={() => setModo("giro")}>{t("Giro completo")}</button>
      </div>
      {modo === "pergunta" ? <TesteSimples /> : <GiroCompleto />}
    </>
  );
}
