"use client";
import { t, type Chave } from "@/lib/idioma";
import { LiveStatus } from "./data";
import { useIdioma } from "./Idioma";
import "./tarefas.css";

/** Título da lista e, na mesma linha, à direita, o aviso ao vivo com a hora dos números. `dados` vem da busca (`certo`). */
export function CabecaDaLista({ titulo, dados }: { titulo: Chave; dados?: number | null }) {
  useIdioma();
  return (
    <div className="cab-lista">
      <h1>{t(titulo)}</h1>
      <LiveStatus dados={dados} />
    </div>
  );
}
