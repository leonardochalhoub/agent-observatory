"use client";
import { t, type Chave } from "@/lib/idioma";
import { useIdioma } from "./Idioma";
import "./tarefas.css";
// depois de tarefas.css: a regra da pílula para `.cab-lista` tem de vencer
import { AoVivo } from "./AoVivo";

/**
 * Título da lista e, na mesma linha, à direita, a pílula ao vivo com a hora dos números. `dados` vem da busca (`certo`).
 * Com `naFaixa`, o título é o da faixa (o `h1` é de lá, para o leitor de tela): aqui fica só a pílula.
 */
export function CabecaDaLista({ titulo, dados, naFaixa = false }: { titulo: Chave; dados?: number | null; naFaixa?: boolean }) {
  useIdioma();
  return (
    <div className="cab-lista">
      {!naFaixa && <h1>{t(titulo)}</h1>}
      <AoVivo dados={dados} />
    </div>
  );
}
