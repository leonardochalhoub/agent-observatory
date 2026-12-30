import { Fragment, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useIdioma } from "./Idioma";
import { t } from "@/lib/idioma";
import { blocos, type Bloco, type Pedaco } from "@/lib/tarefa";

/** Trechos de uma linha como elementos do React: texto, negrito e código. Nada entra por HTML. */
function Trechos({ l }: { l: Pedaco[] }) {
  return l.map((p, i) =>
    p.tipo === "forte" ? <strong key={i}>{p.texto}</strong> : p.tipo === "codigo" ? <code key={i}>{p.texto}</code> : <Fragment key={i}>{p.texto}</Fragment>,
  );
}

/** Um bloco do texto: lista, título ou parágrafo. */
function BlocoDeTexto({ b }: { b: Bloco }) {
  if ("itens" in b) {
    const itens = b.itens.map((it, i) => <li key={i}><Trechos l={it} /></li>);
    return b.tipo === "lista" ? <ul>{itens}</ul> : <ol>{itens}</ol>;
  }
  if (b.tipo === "titulo") return <div className="texto-titulo"><Trechos l={b.linhas[0]!} /></div>;
  return (
    <p>
      {b.linhas.map((l, i) => (
        <Fragment key={i}>
          {i > 0 && <br />}
          <Trechos l={l} />
        </Fragment>
      ))}
    </p>
  );
}

/**
 * Texto de tamanho livre: fechado, cabe em 2 linhas e o botão "Ler tudo" aparece só se passa da caixa.
 * `aberto` começa com tudo visível e sem botão (quem ainda não tem o que ler fechado não ganha o botão).
 */
export function TextoDoItem({ texto, aberto = false }: { texto: string; aberto?: boolean }) {
  useIdioma();
  const caixa = useRef<HTMLDivElement>(null);
  const id = useId();
  const partes = useMemo(() => blocos(texto), [texto]);
  const [expandido, setExpandido] = useState(aberto);
  // sobra medida com o texto fechado; enquanto aberto não se mede, então o botão fica como estava
  const [cortado, setCortado] = useState(false);
  useLayoutEffect(() => {
    const el = caixa.current;
    if (!el) return;
    /** Com o texto fechado, vê se ele passa da caixa. */
    const mede = () => {
      if (!expandido) setCortado(el.scrollHeight > el.clientHeight + 1);
    };
    mede();
    const observador = new ResizeObserver(mede);
    observador.observe(el);
    return () => observador.disconnect();
  }, [expandido, texto]);
  return (
    <>
      <div id={id} ref={caixa} data-testid="texto-item" className={expandido ? "texto-item aberto" : "texto-item"}>
        {partes.map((b, i) => (
          <BlocoDeTexto key={i} b={b} />
        ))}
      </div>
      {cortado && (
        <button type="button" className="texto-botao" aria-expanded={expandido} aria-controls={id} onClick={() => setExpandido((e) => !e)}>
          {expandido ? t("Ler menos") : t("Ler tudo")}
        </button>
      )}
    </>
  );
}
