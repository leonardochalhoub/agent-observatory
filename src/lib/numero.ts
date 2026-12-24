// F79 parte 1: a escrita dos números no idioma da bandeira. A conta não muda, só a escrita. Funções puras.
import { localAtual } from "./idioma";

/** Forma curta com até 3 algarismos: "1,25 mil", "13,2 M", "1.25K". */
export const curto = (n: number) => n.toLocaleString(localAtual(), { notation: "compact", maximumSignificantDigits: 3, useGrouping: "always" });

/** `p` de 0 a 100, com até uma casa: "98,1%", "98,1 %", "98.1%". */
export const porcento = (p: number) => (p / 100).toLocaleString(localAtual(), { style: "percent", maximumFractionDigits: 1 });
