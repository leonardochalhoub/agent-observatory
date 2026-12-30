"use client";
// Tokenomics em PDF (tarefa 325, folha tokenomics-pdf): o navegador imprime a própria página; nada é recalculado.
import { useState } from "react";
import { flushSync } from "react-dom";
import { diaCurto, tk } from "@/components/format";
import "./pdf.css";

type Folha = "portrait" | "landscape";

/** Botão da barra, orientação da folha e aviso. O `@page` segue o rádio escolhido. */
export function PdfBotao({ prepara }: { prepara?: (folha: Folha) => Promise<void> }) {
  const [folha, setFolha] = useState<Folha>("portrait");
  const [avisa, setAvisa] = useState(false);
  /** Espera o `prepara`, se houver, mostra o aviso e abre a janela de impressão do navegador. */
  const baixa = async () => {
    // sem `prepara`, nada espera: a impressão sai no mesmo clique
    if (prepara) await prepara(folha);
    // o aviso entra na tela antes de a janela de impressão travar a página
    flushSync(() => setAvisa(true));
    window.print();
  };
  return (
    <>
      <style>{`@page { size: A4 ${folha}; margin: 10mm; }`}</style>
      <button type="button" className="pdf-botao" onClick={baixa}>{tk("Baixar PDF")}</button>
      <fieldset className="pdf-folha">
        <legend className="sr-only">{tk("Orientação do PDF")}</legend>
        <label>
          <input type="radio" name="pdf-folha" checked={folha === "portrait"} onChange={() => setFolha("portrait")} />
          {tk("Retrato")}
        </label>
        <label>
          <input type="radio" name="pdf-folha" checked={folha === "landscape"} onChange={() => setFolha("landscape")} />
          {tk("Paisagem")}
        </label>
      </fieldset>
      <p className="pdf-aviso" data-testid="pdf-aviso" aria-live="polite">
        {avisa ? tk("Na janela de impressão, escolha salvar como PDF.") : ""}
      </p>
    </>
  );
}

/** Só no papel, no lugar dos filtros: período e factory. Nunca título de tarefa. */
export function PdfCabecalho({ de, ate, factory }: { de: string; ate: string; factory: string | null }) {
  return (
    <div className="pdf-cabecalho" data-testid="pdf-cabecalho">
      <p className="pdf-nome">{tk("Tokenomics")}</p>
      <p>{tk("de {de} a {ate}", { de: diaCurto(de), ate: diaCurto(ate) })}</p>
      <p>{factory ?? tk("todas as factories")}</p>
    </div>
  );
}
