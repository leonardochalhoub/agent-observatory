// Como trabalhamos (F81, parte 1): lê `como-trabalhamos.json`, escrito fora do repo. Só leitura; valida campo a campo.
// Arquivo ausente, ilegível ou de outra versão vira `sem-medida` com o motivo, nunca zero inventado.
import { readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { type Medida, type Numero, type RespostaComo } from "@/lib/como";
import { objeto, pasta } from "./registro";

const NOME = "como-trabalhamos.json";
const LIMITE_BYTES = 1024 * 1024; // acima de 1 MB é ilegível
const NUMEROS: readonly Numero[] = [
  "historias", "pararam", "semParar", "mudouNoMeio", "reabertas", "prontas", "comentarios", "perguntas", "respostas",
  "respostaMin", "medianaMin", "diasComODono", "etapas", "etapasAceitas", "etapasRecusadas", "entregas", "projetos",
  "diasComEntrega", "madrugadaPct", "ate400Pct", "linhasMediana", "checks", "checksVerdes", "comTime", "licoes", "agentes",
  "tarefasPorVez",
];

type Tres = { pt: string; es: string; en: string };

/** Diz se o valor é texto. */
const texto = (v: unknown): v is string => typeof v === "string";
/** Diz se o valor é um número finito. */
const finito = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
/** Número que não presta vira null (B-4): ausente, texto, negativo ou infinito. */
const numeroOuNulo = (v: unknown): number | null => (finito(v) && v >= 0 ? v : null);

/** Forma errada: lança, e quem chama devolve `ilegivel`. */
class Ilegivel extends Error {}
/** Lança `Ilegivel` se a condição é falsa. */
function exige(cond: unknown): asserts cond {
  if (!cond) throw new Ilegivel();
}

/** O texto nos três idiomas; `null` se falta algum. */
function tres(v: unknown): Tres | null {
  if (!objeto(v) || !texto(v.pt) || !texto(v.es) || !texto(v.en)) return null;
  return { pt: v.pt, es: v.es, en: v.en };
}

/** Bloco da história: sem um dos três idiomas do cabeçalho, ou sem cena completa, não aparece (null). */
function historia(v: unknown): Medida["historia"] {
  if (!objeto(v) || !finito(v.tarefa) || !Array.isArray(v.cenas)) return null;
  const abre = tres(v.abre);
  if (abre === null) return null;
  const cenas = v.cenas.flatMap((c: unknown) => {
    if (!objeto(c) || !texto(c.em)) return [];
    const titulo = tres(c.titulo);
    const corpo = tres(c.texto);
    return titulo && corpo ? [{ em: c.em, titulo, texto: corpo }] : [];
  });
  if (cenas.length === 0) return null;
  return { tarefa: v.tarefa, abre, cenas, nanoUsd: numeroOuNulo(v.nanoUsd) };
}

/** Valida a forma inteira. Lista com entrada malformada é ilegível: um projeto sumido faria "todo projeto" mentir. */
function medida(v: Record<string, unknown>): Medida {
  exige(v.versao === 1);
  exige(texto(v.medidoEm) && !Number.isNaN(Date.parse(v.medidoEm)));
  const p = v.periodo;
  exige(objeto(p) && texto(p.de) && texto(p.ate) && finito(p.dias) && Number.isInteger(p.dias) && p.dias >= 1);
  const nums = v.numeros;
  exige(objeto(nums));
  const d = v.dora;
  exige(objeto(d) && Array.isArray(d.mudanca) && Array.isArray(d.frequencia) && objeto(d.recuperacao));
  const r = d.recuperacao;
  exige(finito(r.casos) && r.casos >= 0);

  const numeros = Object.fromEntries(NUMEROS.map((n) => [n, numeroOuNulo(nums[n])])) as Medida["numeros"];
  const mudanca = d.mudanca.map((x: unknown) => {
    exige(objeto(x) && texto(x.projeto) && finito(x.min));
    return { projeto: x.projeto, min: x.min };
  });
  const frequencia = d.frequencia.map((x: unknown) => {
    exige(objeto(x) && texto(x.projeto) && finito(x.porDia));
    return { projeto: x.projeto, porDia: x.porDia };
  });
  return {
    versao: 1,
    medidoEm: v.medidoEm,
    githubEm: texto(v.githubEm) ? v.githubEm : null,
    periodo: { de: p.de, ate: p.ate, dias: p.dias },
    numeros,
    dora: { mudanca, frequencia, recuperacao: { casos: r.casos, horas: numeroOuNulo(r.horas) } },
    historia: historia(v.historia),
  };
}

/** Por caminho: a versão (tamanho e data de escrita) do que foi lido. Igual, devolve o guardado; muda, relê. */
const guardados = new Map<string, { versao: string; resposta: RespostaComo }>();

/** Lê e valida o arquivo da medida; devolve o motivo quando é ilegível ou de outra versão. */
function leMedida(caminho: string): RespostaComo {
  let bruto: unknown;
  try {
    bruto = JSON.parse(readFileSync(caminho, "utf8"));
  } catch {
    return { estado: "sem-medida", motivo: "ilegivel" };
  }
  if (objeto(bruto) && typeof bruto.versao === "number" && bruto.versao !== 1) return { estado: "sem-medida", motivo: "versao" };
  try {
    exige(objeto(bruto));
    return { estado: "ok", medida: medida(bruto) };
  } catch (e) {
    if (e instanceof Ilegivel) return { estado: "sem-medida", motivo: "ilegivel" };
    throw e;
  }
}

/** A medida da pasta de `pasta()`, lida a cada chamada. Nunca lança por causa do arquivo: o que falta vira `sem-medida` com motivo. */
export function lerComo(): RespostaComo {
  const caminho = join(pasta(), NOME);
  // a versão vem ANTES da leitura: se o arquivo mudar no meio, a próxima chamada vê outra versão e relê
  let s;
  try {
    s = statSync(caminho);
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return { estado: "sem-medida", motivo: "ausente" };
    return { estado: "sem-medida", motivo: "ilegivel" };
  }
  if (s.size > LIMITE_BYTES) return { estado: "sem-medida", motivo: "ilegivel" };
  const versao = `${s.size}:${s.mtimeMs}`;
  const guardado = guardados.get(caminho);
  if (guardado?.versao === versao) return guardado.resposta;
  const resposta = leMedida(caminho);
  guardados.set(caminho, { versao, resposta });
  return resposta;
}
