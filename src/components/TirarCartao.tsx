"use client";
// F61 tira-do-quadro: o botão de tirar, a confirmação no próprio cartão e o aviso de falha.
import { useEffect, useId, useRef } from "react";
import { t } from "@/lib/idioma";

/** O botão de tirar o cartão do quadro. */
export function BotaoTirar({ titulo, onClick }: { titulo: string; onClick: () => void }) {
  return (
    <div className="quadro-tirar" data-testid="cartao-controle">
      <button type="button" data-testid="cartao-tirar" aria-label={t("Tirar “{titulo}” do quadro", { titulo })} onClick={onClick}>
        <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
          <path d="M1.5 8C3 5 5.3 3.5 8 3.5S13 5 14.5 8C13 11 10.7 12.5 8 12.5S3 11 1.5 8ZM2.5 2.5l11 11" />
          <circle cx="8" cy="8" r="2" />
        </svg>
      </button>
    </div>
  );
}

/** A faixa de confirmação: o foco nasce em "Cancelar"; enquanto grava, os botões não fazem nada. */
export function ConfirmaTirar({ gravando, tira, cancela }: { gravando: boolean; tira: () => void; cancela: () => void }) {
  const id = useId();
  const cancelar = useRef<HTMLButtonElement>(null);
  useEffect(() => cancelar.current?.focus(), []);
  return (
    <div className="quadro-confirma" data-testid="cartao-confirma" role="group" aria-labelledby={`${id}-pergunta`} aria-describedby={`${id}-efeito`}>
      <p id={`${id}-pergunta`} className="quadro-confirma-pergunta">
        {t("Tirar do quadro?")}
      </p>
      <p id={`${id}-efeito`}>{t("Ganha a tag Revisão e continua em Tarefas.")}</p>
      <div className="quadro-confirma-botoes">
        <button ref={cancelar} type="button" aria-disabled={gravando || undefined} onClick={cancela}>
          {t("Cancelar")}
        </button>
        <button type="button" aria-disabled={gravando || undefined} onClick={tira}>
          {t("Tirar")}
        </button>
      </div>
    </div>
  );
}

/** Aviso de que não deu para tirar, com o botão de tentar de novo. */
export function FalhaTirar({ titulo, tentar }: { titulo: string; tentar: () => void }) {
  return (
    <div className="quadro-falha" data-testid="quadro-falha" role="alert">
      <span>{t("Não consegui tirar “{titulo}” do quadro.", { titulo })}</span>
      <button type="button" onClick={tentar}>
        {t("Tentar de novo")}
      </button>
    </div>
  );
}
