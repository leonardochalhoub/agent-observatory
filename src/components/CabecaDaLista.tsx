"use client";
import { t, type Chave } from "@/lib/idioma";
import { useIdioma } from "./Idioma";
import "./tarefas.css";
// depois de tarefas.css: a regra da pílula para `.cab-lista` tem de vencer
import { AoVivo } from "./AoVivo";

/** Título da lista e, na mesma linha, à direita, a pílula ao vivo com a hora dos números. `dados` vem da busca (`certo`). */
export function CabecaDaLista({ titulo, dados }: { titulo: Chave; dados?: number | null }) {
  useIdioma();
  return (
    <div className="cab-lista">
      <h1>{t(titulo)}</h1>
      <AoVivo dados={dados} />
    </div>
  );
}
