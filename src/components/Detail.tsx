"use client";
import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { marcaContexto, semParte } from "@/lib/detalhe";
import type { AgentDetail, Corpo } from "@/server/detail";
import type { runTree } from "@/server/metrics";
import { useJson } from "./data";

/** Abre o detalhe de um agente; `voltar` é o elemento que recebe o foco quando o painel fecha. */
export type Abrir = (agente: string, voltar: HTMLElement) => void;

const ABAS = [
  { id: "contexto", label: "Contexto" },
  { id: "io", label: "Entrada e saída" },
] as const;
type Aba = (typeof ABAS)[number]["id"];

// texto longo quebra linha dentro do painel; sem isso uma mensagem de 32 KiB estoura a tela
const TEXTO: CSSProperties = { whiteSpace: "pre-wrap", overflowWrap: "anywhere" };

function Trecho({ titulo, corpo, vazio }: { titulo: string; corpo: Corpo | null; vazio: string }) {
  return (
    <section>
      <h3>{titulo}</h3>
      {corpo ? (
        <>
          <pre style={TEXTO}>{corpo.text}</pre>
          {corpo.truncated && <p className="muted">cortado no limite de 32 KiB</p>}
        </>
      ) : (
        <p>{vazio}</p>
      )}
    </section>
  );
}

/** Painel de um agente: contexto (com o máximo) e entrada/saída. Só o banco local; nada sai da máquina. */
export function Detail({ run, agente, onClose }: { run: string; agente: string; onClose: () => void }) {
  const [aba, setAba] = useState<Aba>("contexto");
  const detail = useJson<AgentDetail>(`/api/runs/${run}/agentes/${agente}`);
  const tree = useJson<ReturnType<typeof runTree>>(`/api/runs/${run}/tree`);
  const emAndamento = tree?.nodes.find((n) => String(n.id) === agente)?.status === "running";
  const vazio = semParte(emAndamento);

  // Esc fecha com o foco em qualquer lugar da página; quem fecha devolve o foco
  useEffect(() => {
    const esc = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [onClose]);

  const panel = (id: Aba, children: ReactNode) => (
    <div role="tabpanel" id={`detail-painel-${id}`} aria-labelledby={`detail-tab-${id}`} hidden={aba !== id}>
      {children}
    </div>
  );

  return (
    <section data-testid="detail" aria-label="Detalhe do agente">
      <div>
        <div role="tablist" aria-label="Abas do detalhe">
          {ABAS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              id={`detail-tab-${t.id}`}
              data-testid={`detail-tab-${t.id}`}
              aria-selected={aba === t.id}
              aria-controls={`detail-painel-${t.id}`}
              tabIndex={aba === t.id ? 0 : -1}
              onClick={() => setAba(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>
        <button type="button" onClick={onClose}>
          Fechar
        </button>
      </div>
      {!detail ? (
        <p>Carregando…</p>
      ) : (
        <>
          {panel(
            "contexto",
            <>
              {detail.contexto.length ? (
                detail.contexto.map((p, i) => <Trecho key={i} titulo={p.nome} corpo={{ text: p.texto, truncated: p.cortada }} vazio={vazio} />)
              ) : (
                <p>{vazio}</p>
              )}
              <p>
                Contexto máximo: {detail.maximo === null ? vazio : detail.maximo.toLocaleString("pt-BR")}
                {marcaContexto(detail.maximo) && <strong> {marcaContexto(detail.maximo)}</strong>}
              </p>
            </>,
          )}
          {panel(
            "io",
            <>
              <Trecho titulo="Entrada" corpo={detail.entrada} vazio={vazio} />
              <Trecho titulo="Saída" corpo={detail.saida} vazio={vazio} />
            </>,
          )}
        </>
      )}
    </section>
  );
}
