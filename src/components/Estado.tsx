import { t } from "@/lib/idioma";

type Acao = { rotulo: string; testid?: string } & ({ onClick: () => void } | { href: string });
type Props = { tipo: "vazio" | "carregando" | "erro"; texto?: string; acao?: Acao; linhas?: number };

/** Estado de uma tela no lugar de texto solto: vazio (frase e ação), carregando (esqueleto sólido) ou erro (Tentar de novo). Sem animação. */
export function Estado({ tipo, texto, acao, linhas = 3 }: Props) {
  if (tipo === "carregando") {
    return (
      <div data-testid="estado" data-tipo={tipo} role="status" aria-busy="true">
        {Array.from({ length: linhas }, (_, i) => (
          <div key={i} data-testid="esqueleto" className="esqueleto" />
        ))}
        <span className="sr-only">{t("Carregando")}</span>
      </div>
    );
  }
  const botao = acao && ("href" in acao ? <a href={acao.href}>{acao.rotulo}</a> : <button type="button" data-testid={acao.testid} onClick={acao.onClick}>{acao.rotulo}</button>);
  if (tipo === "erro") {
    return (
      <div data-testid="estado" data-tipo={tipo} role="alert">
        <p>{t("Não foi possível carregar os dados.")}</p>
        {botao}
      </div>
    );
  }
  return (
    <div data-testid="estado" data-tipo={tipo}>
      <p>{texto}</p>
      {botao}
    </div>
  );
}
