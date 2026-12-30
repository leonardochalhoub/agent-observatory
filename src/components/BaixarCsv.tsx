"use client";
import { useState } from "react";
import { nomeDoCsv } from "@/lib/csv";
import { t } from "@/lib/idioma";
import { int } from "./format";
import "./baixar.css";

type Props = { base: "finops-operacoes" | "traces"; linhas: number; gera: () => string | Promise<string>; desligado?: boolean };

/** "Baixar CSV · n": gera o texto e o entrega ao navegador como arquivo. Desligado é por `aria-disabled` (o foco não se perde). */
export function BaixarCsv({ base, linhas, gera, desligado }: Props) {
  const [ocupado, setOcupado] = useState(false);
  const [falhou, setFalhou] = useState(false);
  /** Gera o texto e o baixa como arquivo CSV; se falhar, marca o erro na tela. Ignora o clique quando ocupado ou desligado. */
  const baixa = async () => {
    if (ocupado || desligado) return;
    setFalhou(false);
    setOcupado(true);
    try {
      const url = URL.createObjectURL(new Blob([await gera()], { type: "text/csv;charset=utf-8" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = nomeDoCsv(base, new Date());
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      setFalhou(true);
    } finally {
      setOcupado(false);
    }
  };
  return (
    <span className="baixar">
      <span className="baixar-erro" role="alert">{falhou ? t("Não foi possível gerar o CSV. Tente de novo.") : ""}</span>
      <button type="button" className="baixar-botao" data-testid="baixar-csv" aria-disabled={ocupado || desligado || undefined} onClick={baixa}>
        <svg aria-hidden="true" viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M8 2v8M4.5 7 8 10.5 11.5 7M3 13.5h10" />
        </svg>
        <span>{ocupado ? t("Baixando…") : t("Baixar CSV")}</span>
        {!ocupado && <span className="baixar-n">· {int(linhas)}</span>}
      </button>
      <span className="sr-only" role="status">{ocupado ? t("Baixando…") : ""}</span>
    </span>
  );
}
