// Confere um PR antes de juntar: nome do ramo, versão, segredo, pasta pessoal e e-mail.
// Uso: npx tsx scripts/confere-pr.ts --base <ref> --ramo feature/<nome>
// Lê o que está commitado no HEAD (não a árvore de trabalho) e só lê: não grava nada.
// Sai 0 se passou; 1 se reprovou (todas as faltas de uma vez); 2 se não deu para conferir (uso, ref inexistente).

import { execFileSync } from "node:child_process";
import { redact } from "../src/server/redact";

const USO = "uso: npx tsx scripts/confere-pr.ts --base <ref> --ramo feature/<nome>";
const RAMO = /^feature\/[a-z0-9.-]+$/;
const VERSAO = /^\d+\.\d+\.\d+$/;
// primeiro título de versão do CHANGELOG, por exemplo "## 0.7.239 — Nome da edição"
const TITULO = /^## (\d+\.\d+\.\d+)\b/m;
// pasta pessoal do Linux, do macOS e do Windows, com a barra invertida simples ou dobrada (como em JSON)
const PASTA = /\/home\/[^\/\s]+\/|\/Users\/[^\/\s]+\/|C:\\+Users\\+/;
const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
const DOMINIOS_DE_EXEMPLO = ["example.com", "example.org"];

type Argumentos = { base: string; ramo: string };
type Json = { version?: string; packages?: Record<string, { version?: string }> };
type Linha = { arquivo: string; numero: number; texto: string };

/** Lê --base e --ramo. Valor que começa com "-" é recusado: o git o leria como opção. */
function lerArgs(argv: string[]): Argumentos | null {
  const valores = new Map<string, string>();
  for (let i = 0; i < argv.length; i += 2) {
    const flag = argv[i];
    const valor = argv[i + 1];
    if ((flag !== "--base" && flag !== "--ramo") || !valor || valor.startsWith("-")) return null;
    valores.set(flag, valor);
  }
  const base = valores.get("--base");
  const ramo = valores.get("--ramo");
  return base && ramo ? { base, ramo } : null;
}

function git(args: string[]): string {
  return execFileSync("git", args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], maxBuffer: 512 * 1024 * 1024 });
}

/** Arquivo como está no HEAD; null se ele não existe. */
function noHead(caminho: string): string | null {
  try {
    return git(["show", `HEAD:${caminho}`]);
  } catch {
    return null;
  }
}

function lerJson(texto: string | null): Json | undefined {
  if (texto === null) return undefined;
  try {
    return JSON.parse(texto) as Json;
  } catch {
    return undefined;
  }
}

const ehVersao = (v: unknown): v is string => typeof v === "string" && VERSAO.test(v);

function cmpVersao(a: string, b: string): number {
  const x = a.split(".").map(Number);
  const y = b.split(".").map(Number);
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] - y[i];
  return 0;
}

/** B-2: package.json, os dois campos do package-lock.json e o primeiro título do CHANGELOG têm a mesma versão, e ela é maior que a do base. */
function conferirVersao(base: string, falhas: string[]): void {
  const pacote = lerJson(noHead("package.json"))?.version;
  const lock = lerJson(noHead("package-lock.json"));
  const titulo = noHead("CHANGELOG.md")?.match(TITULO)?.[1];
  if (!ehVersao(pacote)) {
    falhas.push("[versão] package.json sem versão no formato X.Y.Z");
    return;
  }
  const fontes: [string, string | undefined][] = [
    ["package-lock.json (campo raiz)", lock?.version],
    ['package-lock.json (packages[""])', lock?.packages?.[""]?.version],
    ["CHANGELOG.md (primeiro título de versão)", titulo],
  ];
  for (const [onde, versao] of fontes) {
    if (versao !== pacote) falhas.push(`[versão] ${onde} diz ${versao ?? "nada"}; package.json diz ${pacote}`);
  }
  // o base vem do próprio pedido: sem versão legível nele, não há o que comparar, e isso é erro de uso (saída 2)
  const anterior = lerJson(git(["show", `${base}:package.json`]))?.version;
  if (!ehVersao(anterior)) throw new Error(`o package.json de ${base} não tem versão no formato X.Y.Z`);
  if (cmpVersao(pacote, anterior) <= 0) falhas.push(`[versão] ${pacote} não é maior que ${anterior}, a versão de ${base}`);
}

/** Linhas acrescentadas num diff sem contexto (-U0), com arquivo e número na versão nova. Cada bloco é contado pelo cabeçalho @@, então "+++" ou "---" dentro dele é conteúdo, não cabeçalho. */
function acrescentadas(diff: string): Linha[] {
  const achadas: Linha[] = [];
  let arquivo = "";
  let numero = 0;
  let aRemover = 0;
  let aAdicionar = 0;
  for (const linha of diff.split("\n")) {
    if (aRemover > 0 || aAdicionar > 0) {
      if (linha.startsWith("-")) aRemover--;
      else if (linha.startsWith("+")) {
        achadas.push({ arquivo, numero, texto: linha.slice(1) });
        numero++;
        aAdicionar--;
      }
      continue;
    }
    if (linha.startsWith("+++ ")) arquivo = linha.slice(4);
    const m = /^@@ -\d+(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/.exec(linha);
    if (m) {
      aRemover = Number(m[1] ?? 1);
      numero = Number(m[2]);
      aAdicionar = Number(m[3] ?? 1);
    }
  }
  return achadas;
}

/** Diz se o e-mail é de exemplo ou de robô, e não de pessoa. */
function dominioDeExemplo(email: string): boolean {
  const e = email.toLowerCase();
  const dominio = e.slice(e.indexOf("@") + 1);
  return (
    e === "noreply@anthropic.com" ||
    e.endsWith("@users.noreply.github.com") ||
    dominio.endsWith(".invalid") ||
    DOMINIOS_DE_EXEMPLO.some((d) => dominio === d || dominio.endsWith(`.${d}`))
  );
}

/** B-3: em cada linha acrescentada desde o merge-base, o que o redact trocaria, pasta pessoal e e-mail fora dos exemplos. Nunca mostra o valor. */
function conferirConteudo(base: string, falhas: string[]): number {
  const diff = git(["diff", "--no-prefix", "-U0", "--no-color", "--no-ext-diff", "--no-textconv", `${base}...HEAD`]);
  const linhas = acrescentadas(diff);
  for (const { arquivo, numero, texto } of linhas) {
    const onde = `${arquivo}:${numero}`;
    if (redact(texto) !== texto) falhas.push(`[segredo] ${onde} — trecho que o redact trocaria (valor oculto)`);
    if (PASTA.test(texto)) falhas.push(`[pasta pessoal] ${onde} — caminho de usuário (valor oculto)`);
    const emails: string[] = texto.match(EMAIL) ?? [];
    if (emails.some((e) => !dominioDeExemplo(e))) falhas.push(`[e-mail] ${onde} — e-mail fora dos domínios de exemplo (valor oculto)`);
  }
  return linhas.length;
}

/** Roda as três conferências e junta as faltas. Lança erro quando não dá para decidir (o base não tem versão legível, por exemplo). */
function conferir(base: string, ramo: string): { falhas: string[]; linhas: number } {
  const falhas: string[] = [];
  // B-1: o nome do ramo
  if (!RAMO.test(ramo)) falhas.push(`[ramo] "${ramo}" não segue feature/<nome> (minúsculas, números, ponto e hífen)`);
  // B-2: versão
  conferirVersao(base, falhas);
  // B-3: conteúdo das linhas acrescentadas
  const linhas = conferirConteudo(base, falhas);
  return { falhas, linhas };
}

function relatar(args: Argumentos, { falhas, linhas }: { falhas: string[]; linhas: number }): number {
  const intervalo = `${args.base}...HEAD`;
  if (falhas.length === 0) {
    console.log(`confere-pr: ok em ${intervalo} (${linhas} linhas acrescentadas conferidas)`);
    return 0;
  }
  console.log(`confere-pr: reprovado em ${intervalo}, ${falhas.length} falha(s):`);
  for (const falha of falhas) console.log(`  ${falha}`);
  return 1;
}

function main(argv: string[]): number {
  const args = lerArgs(argv);
  if (!args) {
    console.error(USO);
    return 2;
  }
  try {
    git(["rev-parse", "--verify", "--quiet", `${args.base}^{commit}`]);
  } catch {
    console.error(`confere-pr: ref inexistente: ${args.base}`);
    return 2;
  }
  try {
    return relatar(args, conferir(args.base, args.ramo));
  } catch (erro) {
    console.error(`confere-pr: ${erro instanceof Error ? erro.message : String(erro)}`);
    return 2;
  }
}

process.exitCode = main(process.argv.slice(2));
