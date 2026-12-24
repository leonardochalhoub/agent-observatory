"use client";
// F62 agora-na-tela: a frase da página da tarefa e o conteúdo do nó "Na fila" do grafo.
import { useEffect, useState } from "react";
import { fraseDoPasso, linhaDaFila, partesDoTexto, type PassoDaTela } from "@/lib/agora-texto";
import { t } from "@/lib/idioma";
import { leituraDaPilula } from "./data";
import { useIdioma } from "./Idioma";
import "./agora.css";

/** A hora dos minutos: anda a cada 60 s e quando o dado muda; com a atualização pausada, fica onde está. */
function useRelogio(dado: unknown, inicial?: number): number {
  const [agora, setAgora] = useState(() => inicial ?? Date.now());
  useEffect(() => {
    const anda = () => {
      if (!leituraDaPilula().pausada) setAgora(Date.now());
    };
    anda();
    const id = setInterval(anda, 60_000);
    return () => clearInterval(id);
  }, [dado]);
  return agora;
}

/** O passo mais antigo em uma frase; os outros vão para a dica. Sem passo, nada. */
export function Frase({ passos }: { passos: PassoDaTela[] | null | undefined }) {
  useIdioma();
  const agora = useRelogio(passos);
  const [primeiro, ...outros] = [...(passos ?? [])].sort((a, b) => Date.parse(a.desde) - Date.parse(b.desde));
  if (!primeiro) return null;
  const dica = outros.map((p) => fraseDoPasso(p, agora, t).replaceAll("**", "")).join("\n");
  return (
    <p className="agora-frase" data-testid="agora-frase" aria-live="polite" title={dica || undefined}>
      {partesDoTexto(fraseDoPasso(primeiro, agora, t)).map((parte, i) => (parte.forte ? <strong key={i}>{parte.texto}</strong> : <span key={i}>{parte.texto}</span>))}
    </p>
  );
}

/** A linha do nó na lista em árvore (tela estreita). */
export function LinhaDaFila({ passo, agoraMs }: { passo: PassoDaTela; agoraMs: number }) {
  useIdioma();
  const agora = useRelogio(passo, agoraMs);
  return [t("Na fila"), passo.worker && `${t("WORKER")} ${passo.worker}`, linhaDaFila(passo, agora, t)].filter(Boolean).join(" · ");
}

export function ConteudoFila({ passo, agoraMs }: { passo: PassoDaTela; agoraMs: number }) {
  useIdioma();
  const agora = useRelogio(passo, agoraMs);
  return (
    <>
      <strong className="agora-fila-estado">
        <span aria-hidden="true">⏳ </span>
        {t("Na fila")}
      </strong>
      {passo.worker && (
        <div>
          {t("WORKER")} {passo.worker}
        </div>
      )}
      {passo.especialista && <div>{passo.especialista}</div>}
      <div>{linhaDaFila(passo, agora, t)}</div>
      <div>{t("ainda sem custo")}</div>
    </>
  );
}
