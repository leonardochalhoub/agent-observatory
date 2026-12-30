"use client";
// O campo "Seu comentário", embaixo da conversa da tarefa: guarda o comentário no painel e, com "Avisar o bot" marcada, avisa o bot dono pelo Orca.
// A resposta é uma chave da tabela de textos (troca de idioma sem perder a mensagem); o texto que o servidor mandar não entra na tela.
import "./comentario-dono.css";
import { useId, useRef, useState, type FormEvent } from "react";
import { useIdioma } from "./Idioma";
import { t, type Chave } from "@/lib/idioma";

const PRAZO_MS = 30_000;

/** Motivos que o servidor dá quando não avisa o bot (`nao-pedido` vira "Guardado."). */
type Motivo = "nao-pedido" | "desligado" | "limite" | "sem-orca" | "sem-item" | "sem-bot" | "orca-falhou";
const MOTIVO: Record<Exclude<Motivo, "nao-pedido">, Chave> = {
  "orca-falhou": "o Orca não aceitou o aviso",
  "sem-item": "o item não está no Orca",
  "sem-bot": "o bot dono não está no Orca",
  "sem-orca": "o Orca não está configurado",
  desligado: "o aviso está desligado na configuração",
  limite: "passou de 10 avisos nesta hora",
};

/** Recusa do servidor por código; qualquer outro código, ou falha de rede, cai em "não foi possível gravar". */
const RECUSA: Record<number, Chave> = {
  400: "Não guardado: o texto vai de 1 a 2.000 letras.",
  413: "Não guardado: passou de 16 KB.",
  403: "Não guardado: o painel recusou o pedido.",
};
const FALHA: Chave = "Não guardado: não foi possível gravar.";

type Tom = "ok" | "aviso" | "erro";
interface Resposta { tom: Tom; texto: Chave; motivo?: Chave }

/** Resposta de 200 do servidor (`{versao, avisado, motivo}`) na mensagem da tela. */
function deGravado(avisado: boolean, motivo: Motivo | null): Resposta {
  if (avisado) return { tom: "ok", texto: "Guardado e avisado ao bot." };
  if (!motivo || motivo === "nao-pedido") return { tom: "ok", texto: "Guardado." };
  return { tom: "aviso", texto: "Guardado, não avisado: {motivo}.", motivo: MOTIVO[motivo] };
}

/** Formulário de comentário numa tarefa, com a opção de avisar o bot; mostra o resultado do envio ou o motivo de o aviso não ter saído. */
export function ComentarioDono({ numero, recarrega }: { numero: number; recarrega: () => void }) {
  useIdioma();
  const id = useId();
  const [texto, setTexto] = useState("");
  const [avisar, setAvisar] = useState(true);
  const [enviando, setEnviando] = useState(false);
  const [resposta, setResposta] = useState<Resposta | null>(null);
  // a trava vale antes do próximo render: duas tentativas seguidas são um envio só
  const voando = useRef(false);

  /** Envia o comentário uma vez só, mesmo com dois cliques seguidos, e limpa apenas o texto que foi enviado. */
  const envia = async (ev: FormEvent) => {
    ev.preventDefault();
    if (voando.current) return;
    voando.current = true;
    const enviado = texto; // o que sai no pedido; o que for digitado até a resposta não é dele
    setEnviando(true);
    setResposta(null);
    try {
      const r = await fetch(`/api/tarefas/${numero}/comentarios`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ texto: enviado, avisar }),
        signal: AbortSignal.timeout(PRAZO_MS),
      });
      if (r.ok) {
        const { avisado, motivo } = (await r.json()) as { avisado: boolean; motivo: Motivo | null };
        // limpa só o que foi enviado: se o dono editou durante o envio, o rascunho novo fica
        setTexto((atual) => (atual === enviado ? "" : atual));
        setResposta(deGravado(avisado, motivo));
        recarrega();
      } else {
        setResposta({ tom: "erro", texto: RECUSA[r.status] ?? FALHA }); // o texto fica no campo; não tenta de novo sozinho
      }
    } catch {
      setResposta({ tom: "erro", texto: FALHA });
    } finally {
      voando.current = false;
      setEnviando(false);
    }
  };

  return (
    <form className="comentario-dono" onSubmit={envia}>
      <label className="comentario-rotulo" htmlFor={`${id}-texto`}>{t("Seu comentário")}</label>
      <textarea id={`${id}-texto`} rows={3} value={texto} onChange={(e) => setTexto(e.target.value)} />
      <div className="comentario-linha">
        <label className="comentario-caixa">
          <input type="checkbox" checked={avisar} onChange={(e) => setAvisar(e.target.checked)} />
          <span>{t("Avisar o bot")}</span>
        </label>
        <button type="submit" className="comentario-enviar" disabled={enviando || texto.trim() === ""}>{t("Comentar")}</button>
      </div>
      <div className="comentario-resposta" role="status" data-tom={resposta?.tom}>
        {resposta && t(resposta.texto, resposta.motivo ? { motivo: t(resposta.motivo) } : {})}
      </div>
    </form>
  );
}
