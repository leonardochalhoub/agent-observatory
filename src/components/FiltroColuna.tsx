// F63 filtro-na-coluna: o filtro de uma coluna do quadro. Parado, é o campo vazio desenhado como dica; o campo é sempre o mesmo elemento.
import { t } from "@/lib/idioma";
import { int } from "./format";

/** Campo de filtro de uma coluna do quadro; com texto, mostra quantos cartões ficam de quantos e o botão de limpar. Esc limpa e, já vazio, deixa a coluna recolher. */
export function FiltroColuna({ coluna, texto, ficam, total, muda, emUso }: { coluna: string; texto: string; ficam: number; total: number; muda: (texto: string) => void; emUso: (v: boolean) => void }) {
  // o × sai da tela junto com o texto: o foco passa antes para o campo
  /** Leva o foco ao campo antes de apagar o texto, porque o × some junto com ele. */
  const limpa = (caixa: Element) => {
    caixa.querySelector("input")?.focus();
    muda("");
  };
  return (
    <div
      className="quadro-filtro"
      data-texto={texto ? "" : undefined}
      onFocus={() => emUso(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) emUso(false);
      }}
      onKeyDown={(e) => {
        if (e.key !== "Escape") return;
        // o campo de busca apagaria sozinho, sem avisar o estado
        e.preventDefault();
        // sem texto, o Esc segue para a coluna, que recolhe
        if (!texto) return;
        e.stopPropagation();
        limpa(e.currentTarget);
      }}
    >
      <span className="quadro-filtro-caixa">
        <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
          <circle cx="5" cy="5" r="3.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
          <path d="M7.5 7.5 11 11" stroke="currentColor" strokeWidth="1.5" />
        </svg>
        <input type="search" data-testid="coluna-filtro" aria-label={t("Filtrar {coluna}", { coluna })} placeholder={t("Filtrar")} enterKeyHint="search" autoComplete="off" value={texto} onChange={(e) => muda(e.target.value)} />
      </span>
      {texto && (
        <span className="quadro-filtro-fim">
          <span className="quadro-filtro-contagem" data-testid="filtro-contagem">
            {t("{n} de {total}", { n: int(ficam), total: int(total) })}
          </span>
          <button type="button" data-testid="filtro-limpar" aria-label={t("Limpar filtro")} onClick={(e) => limpa(e.currentTarget.closest(".quadro-filtro")!)}>
            ×
          </button>
        </span>
      )}
    </div>
  );
}
