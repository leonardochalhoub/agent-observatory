// F55 idioma-do-pais: o idioma esperado do país do usuário, lido do fuso do computador. Só o servidor usa.
import type { Idioma } from "../lib/idioma";

/** Países (ISO 3166) de língua portuguesa e de língua espanhola; os outros ficam em inglês. */
const PORTUGUES = ["BR", "PT", "AO", "MZ", "CV", "GW", "ST", "TL"];
const ESPANHOL = ["ES", "MX", "CO", "AR", "PE", "VE", "CL", "EC", "GT", "CU", "BO", "DO", "HN", "PY", "SV", "NI", "CR", "PA", "UY", "PR", "GQ"];

/** Só a cidade: `America/Buenos_Aires` e `America/Argentina/Buenos_Aires` são o mesmo lugar. */
const cidade = (fuso: string) => fuso.slice(fuso.lastIndexOf("/") + 1);
// o TypeScript 5.9 ainda não conhece getTimeZones nem timeZones; o Node 22 só tem `timeZones`, a lista de fusos
/** As cidades dos fusos dos países dados. */
const cidadesDe = (paises: string[]) =>
  new Set(paises.flatMap((pais) => {
    const local = new Intl.Locale(`und-${pais}`) as Intl.Locale & { getTimeZones?(): string[]; timeZones?: string[] };
    return (local.getTimeZones?.() ?? local.timeZones ?? []).map(cidade);
  }));

const EM_PORTUGUES = cidadesDe(PORTUGUES);
const EM_ESPANHOL = cidadesDe(ESPANHOL);

/** Fuso sem país (`UTC`, `Etc/...`) fica em português, a língua em que o painel é escrito. */
export function idiomaDoFuso(fuso: string): Idioma {
  if (EM_PORTUGUES.has(cidade(fuso)) || !fuso.includes("/") || fuso.startsWith("Etc/")) return "pt";
  return EM_ESPANHOL.has(cidade(fuso)) ? "es" : "en";
}
