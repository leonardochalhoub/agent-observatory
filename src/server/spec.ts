// A spec de uma tarefa: o registro em FACTORY_SPECS_DIR e, sem ele, as partes em `cvg/tasks`. Só lê.
// Erro de leitura vira "ilegivel", sem mensagem: ela citaria o caminho.
import { readdirSync, readFileSync, realpathSync, statSync, type Stats } from "node:fs";
import { homedir } from "node:os";
import { join, sep } from "node:path";
import { blocosComCodigo, lerSpec, type BlocoSpec, type Ficha, type LeituraSpec } from "../lib/spec";
import type { OrcaState } from "./adapters/orca";
import type { Db } from "./db";
import { etapasPorTarefa, type Etapa } from "./etapas";
import { lePainel } from "./painel-arquivo";

export interface Versao {
  n: number;
  data: string;
}
export interface Parte {
  folha: string;
  titulo: string;
  assinadaEm: string | null;
  por: string | null;
  blocos: BlocoSpec[];
}
/** A leitura que a resposta leva: sem o valor do dono, `ficha.pontos` é `null` (D8). O tipo de `src/lib/spec.ts` segue com número. */
export type LeituraNaResposta =
  | (Omit<Extract<LeituraSpec, { tipo: "spec" }>, "ficha"> & { ficha: Omit<Ficha, "pontos"> & { pontos: number | null } })
  | Extract<LeituraSpec, { tipo: "livre" }>;
export type Resposta =
  | (LeituraNaResposta & { versao: number; versoes: Versao[] })
  | { tipo: "partes"; partes: Parte[] }
  | { tipo: "nenhuma" };

const LIMITE = 512 * 1024;

/** A pasta das versões registradas da spec da tarefa. */
const pastaDoRegistro = (numero: number) => join(process.env.FACTORY_SPECS_DIR ?? join(homedir(), ".local/share/factory/specs"), String(numero));

/** Diz se o erro é de arquivo ou pasta inexistente. */
const falta = (erro: unknown): boolean => ["ENOENT", "ENOTDIR"].includes((erro as NodeJS.ErrnoException).code ?? "");

/** O arquivo de verdade, só se ele fica dentro de `pasta` (atalho que sai dela não vale). `null` = não há. */
function dentroDe(pasta: string, arquivo: string): { caminho: string; dados: Stats } | null {
  try {
    const caminho = realpathSync(arquivo);
    if (!caminho.startsWith(pasta + sep)) return null;
    return { caminho, dados: statSync(caminho) };
  } catch (erro) {
    if (falta(erro)) return null;
    throw erro;
  }
}

/** O texto inteiro, ou lança: grande demais, cortado, fora de UTF-8 ou sem permissão. */
function textoDe({ caminho, dados }: { caminho: string; dados: Stats }): string {
  if (!dados.isFile() || dados.size > LIMITE) throw new Error("ilegivel");
  const bytes = readFileSync(caminho);
  if (bytes.length > LIMITE || bytes.at(-1) !== 0x0a) throw new Error("ilegivel");
  return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
}

/** As versões registradas, em ordem crescente, cada uma com a data do arquivo. */
function versoesDe(numero: number): { n: number; dados: Stats; caminho: string }[] {
  let pasta: string;
  let nomes: string[];
  try {
    pasta = realpathSync(pastaDoRegistro(numero));
    nomes = readdirSync(pasta);
  } catch (erro) {
    if (falta(erro)) return [];
    throw erro;
  }
  return nomes
    .flatMap((nome) => {
      const n = /^v([1-9]\d{0,8})\.md$/.exec(nome)?.[1];
      if (!n) return [];
      const arquivo = dentroDe(pasta, join(pasta, nome));
      // está na lista e não é um arquivo da pasta: não dá para fingir que a versão não existe
      if (!arquivo) throw new Error("ilegivel");
      return [{ n: Number(n), ...arquivo }];
    })
    .sort((a, b) => a.n - b.n);
}

/** Guardado por arquivo: só relê quando a data ou o tamanho mudam. */
const FICHAS = new Map<string, { marca: string; ficha: Ficha | null }>();

/** A ficha da última versão, para o quadro. Sem registro, fora do formato ou ilegível: `null`. */
export function fichaDaSpec(numero: number): Ficha | null {
  try {
    const ultima = versoesDe(numero).at(-1);
    if (!ultima) return null;
    const marca = `${ultima.dados.mtimeMs}|${ultima.dados.size}`;
    const guardada = FICHAS.get(ultima.caminho);
    if (guardada?.marca === marca) return guardada.ficha;
    const lida = lerSpec(textoDe(ultima));
    const ficha = lida.tipo === "spec" ? lida.ficha : null;
    FICHAS.set(ultima.caminho, { marca, ficha });
    return ficha;
  } catch {
    return null; // a rota da spec é quem diz que não conseguiu ler
  }
}

/** A linha `- **Pontos:** n` do texto livre e das partes: é o nosso ponto (D8). A da ficha não sai antes da leitura. */
const LINHA_PONTOS = /^- \*\*Pontos:\*\*.*\r?\n?/gm;
/** O texto sem a linha de pontos. */
const semPontos = (texto: string): string => texto.replace(LINHA_PONTOS, "");

/**
 * Sem o valor do dono, o nosso ponto sai da resposta. A spec é lida inteira antes (a validação e a seção obrigatória
 * usam a ficha de verdade); só depois `ficha.pontos` vira `null`, e o livre é lido de novo sem a linha.
 */
function semNosso(texto: string, lida: LeituraSpec): LeituraNaResposta {
  const sem = lida.tipo === "spec" ? lida : lerSpec(semPontos(texto));
  return sem.tipo === "spec" ? { ...sem, ficha: { ...sem.ficha, pontos: null } } : sem;
}

/** A parte de uma folha na primeira pasta conhecida que a tem. */
function parteDe(etapa: Etapa, repos: string[], comPontos: boolean): (Parte & { assinada: boolean }) | null {
  const { folha } = etapa;
  if (/[/\\\0]|\.\./.test(folha)) return null;
  for (const repo of repos) {
    let pasta: string;
    try {
      pasta = join(realpathSync(repo), "cvg", "tasks");
    } catch (erro) {
      if (falta(erro)) continue;
      throw erro;
    }
    const arquivo = dentroDe(pasta, join(pasta, `${folha}.md`));
    if (!arquivo) continue;
    const texto = textoDe(arquivo).replace(/\r\n?/g, "\n");
    const [, cabecalho = "", corpo = texto] = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(texto) ?? [];
    /** O campo do cabeçalho; `null` se vazio ou `(none)`. */
    const campo = (nome: string): string | null => {
      const valor = new RegExp(`^${nome}:[ \\t]*(.*)$`, "m").exec(cabecalho)?.[1]?.trim().replace(/^"(.*)"$/, "$1");
      return valor && valor !== "(none)" ? valor : null;
    };
    const assinada = campo("signed_off") === "true";
    return {
      folha,
      titulo: campo("titulo") ?? /^# (.+)$/m.exec(corpo)?.[1]?.trim() ?? etapa.titulo,
      assinadaEm: assinada ? campo("signed_off_at") : null,
      por: assinada ? campo("signed_off_by") : null,
      blocos: blocosComCodigo(comPontos ? corpo : semPontos(corpo)),
      assinada,
    };
  }
  return null;
}

/** Diz se o Orca mostra uma tarefa com esse número. */
function noOrca(db: Db, numero: number): boolean {
  const meta = db.raw.prepare("SELECT value FROM meta WHERE key = 'orca'").get() as { value: string } | undefined;
  return meta ? ((JSON.parse(meta.value) as OrcaState).items ?? []).some((item) => item.number === numero) : false;
}

/** A spec da tarefa na versão pedida ou na última; `inexistente` ou `ilegivel` quando não dá para mostrar. */
export function specDaTarefa(db: Db, numero: number, { versao, repos }: { versao?: number; repos: string[] }): Resposta | "inexistente" | "ilegivel" {
  let registradas: ReturnType<typeof versoesDe>;
  try {
    registradas = versoesDe(numero);
  } catch {
    return "ilegivel";
  }
  const escolhida = versao === undefined ? registradas.at(-1) : registradas.find((v) => v.n === versao);
  // o nosso ponto só sai com o valor do dono (D8)
  const comPontos = lePainel().pontos.has(numero);
  if (escolhida) {
    try {
      const texto = textoDe(escolhida);
      const lida = lerSpec(texto);
      const versoes = registradas.map((v) => ({ n: v.n, data: v.dados.mtime.toISOString() }));
      return { ...(comPontos ? lida : semNosso(texto, lida)), versao: escolhida.n, versoes };
    } catch {
      return "ilegivel";
    }
  }
  if (versao !== undefined) return "inexistente";

  const etapas = etapasPorTarefa(db).get(numero) ?? [];
  // a mesma folha roda em vários ciclos: uma parte só
  const folhas = new Map(etapas.map((e) => [e.folha, e]));
  let lidas: (Parte & { assinada: boolean })[];
  try {
    lidas = [...folhas.values()].flatMap((e) => parteDe(e, repos, comPontos) ?? []);
  } catch {
    return "ilegivel";
  }
  if (lidas.some((p) => p.assinada)) return { tipo: "partes", partes: lidas.map(({ assinada: _, ...parte }) => parte) };
  return etapas.length > 0 || noOrca(db, numero) ? { tipo: "nenhuma" } : "inexistente";
}
