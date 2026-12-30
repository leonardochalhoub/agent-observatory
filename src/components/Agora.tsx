"use client";
// F62 agora-na-tela: a frase da página da tarefa e o conteúdo do nó "Na fila" do grafo.
import { useEffect, useState } from "react";
import { fraseDoPasso, fraseDoQuem, linhaDaFila, partesDoTexto, type PassoDaTela } from "@/lib/agora-texto";
import { t } from "@/lib/idioma";
import type { QuemEsta } from "@/server/quem-esta";
import { leituraDaPilula } from "./data";
import { useIdioma } from "./Idioma";
import "./agora.css";

/** A hora dos minutos: anda a cada 60 s e quando o dado muda; com a atualização pausada, fica onde está. */
function useRelogio(dado: unknown, inicial?: number): number {
  const [agora, setAgora] = useState(() => inicial ?? Date.now());
  useEffect(() => {
    /** Atualiza o relógio, menos quando a atualização da tela está pausada. */
    const anda = () => {
      if (!leituraDaPilula().pausada) setAgora(Date.now());
    };
    anda();
    const id = setInterval(anda, 60_000);
    return () => clearInterval(id);
  }, [dado]);
  return agora;
}

/** Um desenho por passo (ampulheta, lápis, frasco, folhas com ✓, seta): o passo se vê pela forma, não só pela cor. */
const CAMINHO: Record<PassoDaTela["etapa"], string> = {
  fila: "M4 2h8M4 14h8M5 2c0 3 3 4 3 6s-3 3-3 6M11 2c0 3-3 4-3 6s3 3 3 6",
  // sem "z" antes de outro "M": duas letras seguidas o teste de idioma lê como texto solto
  escrevendo: "M3 13l1-3 7-7 2 2-7 7-3 1M9.5 4.5l2 2",
  testando: "M6 2h4M7 2v4l-4 7a.7.7 0 0 0 .6 1h8.8a.7.7 0 0 0 .6-1L9 6V2M5 10h6",
  conferindo: "M6 4V2h8v9h-3M2 5h9v9H2V5M4.5 9.5 6 11l3-3",
  entregando: "M4 12l8-8M6 4h6v6",
};

/** Ícone do passo, com um desenho diferente para cada etapa; é decorativo para o leitor de tela. */
export function PassoIcone({ etapa, tamanho }: { etapa: PassoDaTela["etapa"]; tamanho: number }) {
  return (
    <svg className="passo-icone" data-passo={etapa} width={tamanho} height={tamanho} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={CAMINHO[etapa]} />
    </svg>
  );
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
      <PassoIcone etapa={primeiro.etapa} tamanho={16} />
      <span>
        {partesDoTexto(fraseDoPasso(primeiro, agora, t)).map((parte, i) => (parte.forte ? <strong key={i}>{parte.texto}</strong> : <span key={i}>{parte.texto}</span>))}
      </span>
    </p>
  );
}

/** Sem passo gravado: quem está com a tarefa e desde quando (a conta do quadro). Sem ícone, porque não há passo; o texto diz quem. */
export function FraseQuem({ quem }: { quem: QuemEsta }) {
  useIdioma();
  const agora = useRelogio(quem);
  return (
    <p className="agora-frase" data-testid="agora-frase" aria-live="polite">
      <span>
        {partesDoTexto(fraseDoQuem(quem, agora, t)).map((parte, i) => (parte.forte ? <strong key={i}>{parte.texto}</strong> : <span key={i}>{parte.texto}</span>))}
      </span>
    </p>
  );
}

/** A linha do nó na lista em árvore (tela estreita). */
export function LinhaDaFila({ passo, agoraMs }: { passo: PassoDaTela; agoraMs: number }) {
  useIdioma();
  const agora = useRelogio(passo, agoraMs);
  return [t("Na fila"), passo.worker && `${t("WORKER")} ${passo.worker}`, linhaDaFila(passo, agora, t)].filter(Boolean).join(" · ");
}

/** Conteúdo do nó que espera na fila: WORKER e especialista, quando há, a linha da fila e o aviso de que ainda não há custo. */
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
