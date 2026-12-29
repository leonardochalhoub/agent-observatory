// Factories achadas no disco: a varredura das raízes (`OBS_FACTORY_ROOTS`) e a leitura de cada projeto. Só lê; quem junta
// as achadas à lista central é `factories.ts`.
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, realpathSync, statSync, type Dirent } from "node:fs";
import { homedir } from "node:os";
import { basename, join, resolve, sep } from "node:path";
import { parse } from "yaml";
import { principalDe } from "./ingest";

/** Quantos níveis abaixo da raiz a varredura desce: `raiz/a/b/c`. */
const PROFUNDIDADE = 3;
/** Um `factory.yaml` maior que isso não se lê. */
const LIMITE_YAML = 64 * 1024;
/** Por quanto tempo uma varredura vale, para o mesmo valor de raízes: o disco não é relido a cada pedido. */
const VALE_MS = 30_000;

/** Um projeto achado no disco, com o que a leitura prova. */
export interface Achado {
  /** nome da pasta: é ele que liga as execuções à factory (`repos`) */
  pasta: string;
  /** caminho da pasta: só para ler o git */
  caminho: string;
  /** `factory/factory.yaml` existe como arquivo */
  temYaml: boolean;
  /** o mapa do `factory.yaml`, se ele se lê dentro do projeto e tem até 64 KiB; senão `null` */
  yaml: Record<string, unknown> | null;
  /** commits raiz do git, juntos e ordenados (`git rev-list --max-parents=0 HEAD`); vazio sem git ou sem commit */
  raiz: string;
}

/** O resultado de uma varredura. `assinatura` muda quando o que foi achado muda. */
export interface Varredura {
  assinatura: string;
  lista: Achado[];
}

const eMapa = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/** Um arquivo que existe e não é pasta. Sem permissão, conta como ausente. */
function eArquivo(caminho: string): boolean {
  try {
    return statSync(caminho).isFile();
  } catch {
    return false;
  }
}

/** Pasta de projeto: `factory/factory.yaml` ou `factory/runs.jsonl` existe como arquivo. */
const ehProjeto = (pasta: string): boolean => eArquivo(join(pasta, "factory", "factory.yaml")) || eArquivo(join(pasta, "factory", "runs.jsonl"));

/** O mapa do `factory.yaml` do projeto, se ele fica dentro da pasta, tem até 64 KiB e lê. Senão `null`: quem junta mostra o aviso. */
function lerYaml(pasta: string): Record<string, unknown> | null {
  try {
    const arquivo = realpathSync(join(pasta, "factory", "factory.yaml"));
    if (!arquivo.startsWith(realpathSync(pasta) + sep)) return null; // um link para fora do projeto não conta
    if (statSync(arquivo).size > LIMITE_YAML) return null;
    const lido: unknown = parse(readFileSync(arquivo, "utf8"));
    return eMapa(lido) ? lido : null;
  } catch {
    return null; // sem a mensagem do erro: ela pode citar um trecho do arquivo
  }
}

/** Lê o git da pasta, sem terminal e com o erro escondido (sem commit é caso normal). */
const git = (pasta: string, args: string[]): string => execFileSync("git", args, { cwd: pasta, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });

/** A última raiz lida de cada pasta, com o HEAD dela: a história de um HEAD não muda, e o `rev-list` anda por toda ela. */
const raizPorPasta = new Map<string, { head: string; raiz: string }>();

/** Os commits raiz do git da pasta, juntos e ordenados. Só a pasta com `.git` é repositório: sem ele, o git pegaria um de fora. */
function raizDoGit(pasta: string): string {
  if (!existsSync(join(pasta, ".git"))) return "";
  try {
    const head = git(pasta, ["rev-parse", "--verify", "-q", "HEAD"]).trim();
    const lida = raizPorPasta.get(pasta);
    if (lida?.head === head) return lida.raiz;
    const raiz = git(pasta, ["rev-list", "--max-parents=0", "HEAD"])
      .split("\n")
      .map((l) => l.trim())
      .filter((l) => l !== "")
      .sort()
      .join(",");
    raizPorPasta.set(pasta, { head, raiz });
    return raiz;
  } catch {
    return ""; // sem commit: a pasta só conta com o factory.yaml
  }
}

/** Quantos commits a pasta tem (`git rev-list --count HEAD`); 0 se não se sabe. Só desempata cópias sem `factory.yaml`. */
export function commitsDo(pasta: string): number {
  if (!existsSync(join(pasta, ".git"))) return 0;
  try {
    const n = Number.parseInt(git(pasta, ["rev-list", "--count", "HEAD"]), 10);
    return Number.isNaN(n) ? 0 : n;
  } catch {
    return 0;
  }
}

/** As pastas de projeto dentro de `dir`, até `nivel` níveis abaixo da raiz. Ignora `.oculta` e `node_modules`, não segue link e não desce dentro de um projeto. */
function projetosEm(dir: string, nivel: number): string[] {
  let entradas: Dirent[];
  try {
    entradas = readdirSync(dir, { withFileTypes: true });
  } catch {
    return []; // raiz que não existe ou não se lê: nada a achar ali
  }
  return entradas
    .filter((e) => e.isDirectory() && !e.name.startsWith(".") && e.name !== "node_modules")
    .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))
    .flatMap((e) => {
      const caminho = join(dir, e.name);
      if (ehProjeto(caminho)) return [caminho];
      return nivel < PROFUNDIDADE ? projetosEm(caminho, nivel + 1) : [];
    });
}

/** O caminho real da pasta, ou `null` se ela sumiu no meio da varredura. */
function caminhoReal(caminho: string): string | null {
  try {
    return realpathSync(caminho);
  } catch {
    return null;
  }
}

/** Os projetos achados nas raízes, sem repetir um mesmo projeto (pelo caminho real) e sem worktree: quem vale é o principal. */
function varre(raizes: string[]): Achado[] {
  const vistos = new Set<string>();
  const achados: Achado[] = [];
  for (const raiz of new Set(raizes.map((r) => resolve(r)))) {
    for (const caminho of projetosEm(raiz, 1)) {
      const real = caminhoReal(caminho);
      if (real === null || vistos.has(real)) continue;
      vistos.add(real);
      const principal = principalDe(caminho);
      if (principal !== null && principal !== caminho) continue; // worktree: não é factory, vale pelo repositório principal
      const temYaml = eArquivo(join(caminho, "factory", "factory.yaml"));
      achados.push({ pasta: basename(caminho), caminho, temYaml, yaml: temYaml ? lerYaml(caminho) : null, raiz: raizDoGit(caminho) });
    }
  }
  return achados;
}

let guardada: { chave: string; em: number; resultado: Varredura } | null = null;

/** A varredura de `raizes`, guardada por 30 s para o mesmo valor de raízes: dentro desse tempo, não relê o disco. */
export function varredura(raizes: string[]): Varredura {
  const chave = JSON.stringify(raizes);
  const agora = Date.now();
  if (guardada !== null && guardada.chave === chave && agora - guardada.em < VALE_MS) return guardada.resultado;
  const lista = varre(raizes);
  const resultado: Varredura = { assinatura: JSON.stringify(lista), lista };
  guardada = { chave, em: agora, resultado };
  return resultado;
}

/** As raízes da varredura: `OBS_FACTORY_ROOTS` separado por `:` (vazio, nenhuma; ausente, a pasta pessoal). */
export function raizesDeFactory(): string[] {
  const valor = process.env.OBS_FACTORY_ROOTS;
  return valor === undefined ? [homedir()] : valor.split(":").filter((r) => r !== "");
}
