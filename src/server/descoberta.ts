// Factories achadas no disco: a varredura das raízes (`OBS_FACTORY_ROOTS`) e a leitura de cada projeto. Só lê; quem junta
// as achadas à lista central é `factories.ts`.
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, realpathSync, statSync, type Dirent } from "node:fs";
import { homedir } from "node:os";
import { basename, join, resolve, sep } from "node:path";
import { isMainThread, Worker } from "node:worker_threads";
import { parse } from "yaml";
import { principalDe } from "./ingest";

/** Quantos níveis abaixo da raiz a varredura desce: `raiz/a/b/c`. */
const PROFUNDIDADE = 3;
/** Um `factory.yaml` maior que isso não se lê. */
const LIMITE_YAML = 64 * 1024;
/** Por quanto tempo uma varredura vale, para o mesmo valor de raízes: o disco não é relido a cada pedido. */
const VALE_MS = 30_000;
/** Prazo da linha à parte: passou disso sem resposta, ela é encerrada e a leitura seguinte tenta de novo. */
const PRAZO_MS = 60_000;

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
  /** commits do git (`rev-list --count HEAD`), só na cópia sem `factory.yaml` que tem commit: o desempate lê daqui na linha principal */
  commits?: number;
}

/** O resultado de uma varredura. `assinatura` muda quando o que foi achado muda. */
export interface Varredura {
  assinatura: string;
  lista: Achado[];
}

/** Diz se o valor é um mapa (objeto que não é lista nem nulo). */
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

/** Quantos commits a pasta tem (`git rev-list --count HEAD`); 0 se não se sabe. */
function commitsGit(pasta: string): number {
  if (!existsSync(join(pasta, ".git"))) return 0;
  try {
    const n = Number.parseInt(git(pasta, ["rev-list", "--count", "HEAD"]), 10);
    return Number.isNaN(n) ? 0 : n;
  } catch {
    return 0;
  }
}

/** Quantos commits a pasta tem: a contagem que a última varredura guardou para ela, se houver; senão, o git. Só desempata cópias sem `factory.yaml`. */
export function commitsDo(pasta: string): number {
  for (const g of guardas().values()) {
    const achado = g.resultado?.lista.find((a) => a.caminho === pasta);
    if (achado?.commits !== undefined) return achado.commits;
  }
  return commitsGit(pasta);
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

/** Os projetos achados nas raízes, sem repetir um mesmo projeto (pelo caminho real) e sem worktree: quem vale é o principal. Roda na linha à parte. */
export function varre(raizes: string[]): Achado[] {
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
      const achado: Achado = { pasta: basename(caminho), caminho, temYaml, yaml: temYaml ? lerYaml(caminho) : null, raiz: raizDoGit(caminho) };
      // a cópia sem `factory.yaml` que tem commit leva a contagem: o desempate não roda o git na linha principal
      if (!temYaml && achado.raiz !== "") achado.commits = commitsGit(caminho);
      achados.push(achado);
    }
  }
  return achados;
}

/** A guarda de um valor de raízes: a última varredura boa, a hora em que a última tentativa acabou, e a varredura em curso. */
interface Guarda {
  resultado: Varredura | null;
  em: number;
  curso: Promise<void> | null;
}

// Em globalThis: o instrumentation e cada rota são empacotados à parte, cada um com a sua cópia deste módulo.
const store = globalThis as typeof globalThis & { descobertas?: Map<string, Guarda> };
/** Uma guarda por valor de raízes (`JSON.stringify(raizes)`). */
const guardas = (): Map<string, Guarda> => (store.descobertas ??= new Map<string, Guarda>());

/** A guarda deste valor de raízes; sem uma ainda, cria a vazia (sem resultado). */
function guardaDe(raizes: string[]): Guarda {
  const tabela = guardas();
  const chave = JSON.stringify(raizes);
  let g = tabela.get(chave);
  if (g === undefined) {
    g = { resultado: null, em: 0, curso: null };
    tabela.set(chave, g);
  }
  return g;
}

/** Fecha uma tentativa: com lista, ela vira a guardada; sem lista (falhou), a guardada fica e a próxima só depois de VALE_MS. */
function termina(g: Guarda, lista?: Achado[]): void {
  if (lista !== undefined) g.resultado = { assinatura: JSON.stringify(lista), lista };
  else console.error("varredura das factories falhou; segue a última boa, se houver"); // sem a mensagem do erro: pode citar caminho
  g.em = Date.now();
  g.curso = null;
}

/**
 * Roda a varredura na linha à parte, com prazo de `PRAZO_MS`. Nunca rejeita. Em segundo plano, o Worker não segura o processo.
 * Vencido o prazo, encerra a linha, mantém a última boa e deixa a leitura seguinte tentar de novo.
 */
function lanca(raizes: string[], g: Guarda, emSegundoPlano: boolean): Promise<void> {
  let linha: Worker;
  try {
    linha = new Worker(new URL("./descoberta-worker.ts", import.meta.url), { workerData: { raizes } });
  } catch {
    termina(g);
    return Promise.resolve();
  }
  if (emSegundoPlano) linha.unref();
  const curso = new Promise<void>((resolve) => {
    let feita = false;
    /** A lista na mensagem vale; sem lista (erro ou saída sem mensagem), é falha. Só a primeira chamada conta. */
    const acaba = (lista?: Achado[]) => {
      if (feita) return;
      feita = true;
      clearTimeout(prazo);
      termina(g, lista);
      resolve();
    };
    const prazo = setTimeout(() => {
      acaba();
      g.em = 0; // prazo vencido: a próxima leitura já tenta, sem esperar VALE_MS
      void linha.terminate(); // sem esperar: a linha presa num comando pode demorar a sair
    }, PRAZO_MS);
    prazo.unref();
    linha.on("message", (lista: Achado[]) => acaba(lista));
    linha.on("error", () => acaba());
    linha.on("exit", () => acaba());
  });
  g.curso = curso;
  return curso;
}

/**
 * A varredura de `raizes`, guardada por 30 s para o mesmo valor de raízes: dentro desse tempo, não relê o disco. Vencida, na linha
 * principal, devolve a guardada na hora e refaz numa linha à parte (uma só por vez). Sem guarda boa, ou fora da linha principal, varre ali mesmo.
 */
export function varredura(raizes: string[]): Varredura {
  const g = guardaDe(raizes);
  const agora = Date.now();
  if (g.resultado !== null && agora - g.em < VALE_MS) return g.resultado;
  if (g.resultado !== null && isMainThread) {
    if (g.curso === null) void lanca(raizes, g, true);
    return g.resultado;
  }
  const lista = varre(raizes);
  const resultado: Varredura = { assinatura: JSON.stringify(lista), lista };
  g.resultado = resultado;
  g.em = agora;
  return resultado;
}

/**
 * A primeira varredura, na subida: sem guarda, roda na linha à parte e espera; chamadas juntas dividem a mesma. Nunca rejeita. Se
 * falha, a leitura seguinte varre ali mesmo, e a nova tentativa só depois de VALE_MS. Sem resposta, termina no prazo de `lanca`.
 */
export function prepara(raizes: string[] = raizesDeFactory()): Promise<void> {
  const g = guardaDe(raizes);
  if (g.curso !== null) return g.curso;
  if (g.resultado !== null || Date.now() - g.em < VALE_MS) return Promise.resolve();
  return lanca(raizes, g, false);
}

/** As raízes da varredura: `OBS_FACTORY_ROOTS` separado por `:` (vazio, nenhuma; ausente, a pasta pessoal). */
export function raizesDeFactory(): string[] {
  const valor = process.env.OBS_FACTORY_ROOTS;
  return valor === undefined ? [homedir()] : valor.split(":").filter((r) => r !== "");
}
