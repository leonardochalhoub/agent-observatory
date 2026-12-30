// A foto com crédito (autor, licença e origem na legenda). Usada no bloco das 24 horas (horas24.tsx).
import type { TokenomicsConfig } from "@/lib/tokenomics";
import { tk, type ChaveTk } from "../format";

/** Foto `nome` com legenda, autor, licença e link de origem; não mostra nada se a configuração não a tem. */
export function Foto({ nome, fotos, alt, legenda, classe = "faixaf" }: { nome: "ceu" | "via"; fotos: TokenomicsConfig["fotos"]; alt: ChaveTk; legenda: ChaveTk; classe?: "faixaf" | "grande" }) {
  const f = fotos?.[nome];
  if (!f) return null;
  return (
    <figure className={`fig col ${classe}`}>
      <img src={`/tokenomics/${nome}.webp`} alt={tk(alt)} />
      <figcaption>
        {tk(legenda)} {tk("Foto: {autor}, {licenca},", { autor: f.autor, licenca: f.licenca })} <a href={f.pagina} rel="noreferrer">{tk("Wikimedia Commons")}</a>.
      </figcaption>
    </figure>
  );
}
