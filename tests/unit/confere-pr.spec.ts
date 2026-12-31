// Conferência do PR (scripts/confere-pr.ts), rodada pela linha de comando num repositório git temporário.
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, describe, expect, test, vi } from "vitest";

// cada teste sobe um tsx e roda o git: passa do limite de 5 s padrão
vi.setConfig({ testTimeout: 60_000, hookTimeout: 60_000 });

const REPO = fileURLToPath(new URL("../../", import.meta.url));
const TSX = join(REPO, "node_modules/.bin/tsx");
const SCRIPT = join(REPO, "scripts/confere-pr.ts");

const temps: string[] = [];
afterAll(() => {
  for (const d of temps.splice(0)) rmSync(d, { recursive: true, force: true });
});

// Valores falsos e montados por concatenação: este arquivo não pode ser acusado pela própria conferência.
const CASA = ["", "home", "lojaaurora", "projeto"].join("/");
const MAC = ["", "Users", "lojaaurora", "projeto"].join("/");
const WINDOWS = ["C:", "Users", "lojaaurora", "projeto"].join("\\");
const EMAIL_PESSOAL = ["pessoa", "gmail.com"].join("@");
const CHAVE = "API" + "_" + "KEY" + "=" + "valorfalso1234567";
const CHAVE_SK = "sk" + "-" + "a1b2c3d4e5f6g7h8i9j0";
const CARTAO = ["4111", "1111", "1111", "1111"].join(" ");
const CPF = ["529", "982", "247-25"].join(".");

type Arquivos = Record<string, string>;

function lock(raiz: string, pacote: string): string {
  return JSON.stringify({ name: "loja-aurora", version: raiz, lockfileVersion: 3, packages: { "": { name: "loja-aurora", version: pacote } } }, null, 2) + "\n";
}

function versoes(v: string): Arquivos {
  return {
    "package.json": JSON.stringify({ name: "loja-aurora", version: v }, null, 2) + "\n",
    "package-lock.json": lock(v, v),
    "CHANGELOG.md": `# Histórico de versões\n\n## ${v} — Teste\n\n- entrada\n`,
  };
}

// estado do base: versão 0.1.0 e um arquivo de notas que os testes alteram
const BASE: Arquivos = { ...versoes("0.1.0"), "notas.md": "# Notas\n" };
const PR = ["--base", "base", "--ramo", "feature/confere-pr"];

function escreve(dir: string, arquivos: Arquivos): void {
  for (const [caminho, texto] of Object.entries(arquivos)) {
    mkdirSync(dirname(join(dir, caminho)), { recursive: true });
    writeFileSync(join(dir, caminho), texto);
  }
}

function git(dir: string, args: string[]): void {
  execFileSync("git", ["-c", "user.name=Teste", "-c", "user.email=teste@example.com", "-c", "commit.gpgsign=false", ...args], { cwd: dir, stdio: "pipe" });
}

/** Repositório novo: o primeiro commit vira a ref `base`, e o HEAD recebe os arquivos do PR. */
function repo(base: Arquivos, pr: Arquivos): string {
  const dir = mkdtempSync(join(tmpdir(), "confere-pr-"));
  temps.push(dir);
  git(dir, ["init", "-q"]);
  escreve(dir, base);
  git(dir, ["add", "-A"]);
  git(dir, ["commit", "-q", "-m", "base"]);
  git(dir, ["branch", "base"]);
  escreve(dir, pr);
  git(dir, ["add", "-A"]);
  git(dir, ["commit", "-q", "--allow-empty", "-m", "pr"]);
  return dir;
}

/** Roda a conferência do jeito que o PR a roda: pelo tsx, dentro do repositório. */
function confere(dir: string, args: string[]) {
  const r = spawnSync(TSX, [SCRIPT, ...args], { cwd: dir, encoding: "utf8" });
  return { status: r.status, out: r.stdout, err: r.stderr };
}

const CASOS_DE_VERSAO: [string, Arquivos][] = [
  ["package-lock.json (campo raiz)", { ...versoes("0.1.1"), "package-lock.json": lock("0.1.0", "0.1.1") }],
  ['package-lock.json (packages[""])', { ...versoes("0.1.1"), "package-lock.json": lock("0.1.1", "0.1.0") }],
  ["CHANGELOG.md (primeiro título de versão)", { ...versoes("0.1.1"), "CHANGELOG.md": "# Histórico\n\n## 0.1.0 — Teste\n" }],
];

// B-3: o que o redact trocaria, pasta pessoal e e-mail fora dos exemplos
const CASOS_DE_CONTEUDO: [string, string][] = [
  ["segredo de chave", CHAVE],
  ["chave no formato sk", CHAVE_SK],
  ["número de cartão", CARTAO],
  ["CPF", CPF],
  ["pasta pessoal do Linux", CASA],
  ["pasta pessoal do macOS", MAC],
  ["pasta pessoal do Windows", WINDOWS],
  ["e-mail de pessoa", EMAIL_PESSOAL],
];

const ARGS_ERRADOS: string[][] = [
  [],
  ["--base", "base"],
  ["--ramo", "feature/confere-pr"],
  ["--base", "--output=saida.txt", "--ramo", "feature/confere-pr"],
];

describe("confere-pr: o PR passa ou reprova com o motivo", () => {
  test("PR limpo passa e sai 0 (B-4)", () => {
    const r = confere(repo(BASE, versoes("0.1.1")), PR);
    expect(r.status, r.out + r.err).toBe(0);
    expect(r.out).toContain("ok");
  });

  test("ramo com ponto e hífen passa (B-1)", () => {
    const r = confere(repo(BASE, versoes("0.1.1")), ["--base", "base", "--ramo", "feature/confere-pr.v2"]);
    expect(r.status, r.out + r.err).toBe(0);
  });

  test.each(["main", "feature/", "feature/Caixa", "feature/a_b", "feature/a/b", "fix/x"])("ramo %s reprova e diz o ramo (B-1)", (ramo) => {
    const r = confere(repo(BASE, versoes("0.1.1")), ["--base", "base", "--ramo", ramo]);
    expect(r.status).toBe(1);
    expect(r.out).toContain(`[ramo] "${ramo}"`);
  });

  test.each(CASOS_DE_VERSAO)("versão diferente em %s reprova e diz qual (B-2)", (onde, pr) => {
    const r = confere(repo(BASE, pr), PR);
    expect(r.status).toBe(1);
    expect(r.out).toContain(onde);
  });

  test.each(["0.1.0", "0.0.9"])("versão %s, que não é maior que a do base, reprova (B-2)", (v) => {
    const r = confere(repo(BASE, versoes(v)), PR);
    expect(r.status).toBe(1);
    expect(r.out).toContain("não é maior que 0.1.0");
  });

  test("compara por número: 0.10.0 é maior que 0.9.0 (B-2)", () => {
    const r = confere(repo(versoes("0.9.0"), versoes("0.10.0")), PR);
    expect(r.status, r.out + r.err).toBe(0);
  });

  test("versão fora de X.Y.Z reprova (B-2)", () => {
    const r = confere(repo(BASE, versoes("0.1.1-beta")), PR);
    expect(r.status).toBe(1);
    expect(r.out).toContain("X.Y.Z");
  });

  test.each(CASOS_DE_CONTEUDO)("%s na linha acrescentada reprova, com arquivo e linha, sem mostrar o valor (B-3)", (_nome, linha) => {
    const r = confere(repo(BASE, { ...versoes("0.1.1"), "notas.md": `primeira\n${linha}\n` }), PR);
    expect(r.status).toBe(1);
    expect(r.out).toContain("notas.md:2");
    expect(r.out).not.toContain(linha);
  });

  test("e-mails de exemplo e de robô passam (B-3)", () => {
    const linhas = [
      "contato: teste@example.com",
      "exemplo: teste@example.org",
      "invalido: teste@loja.invalid",
      "Co-Authored-By: Claude <noreply@anthropic.com>",
      "conta: 12345+loja@users.noreply.github.com",
    ];
    const r = confere(repo(BASE, { ...versoes("0.1.1"), "notas.md": `${linhas.join("\n")}\n` }), PR);
    expect(r.status, r.out + r.err).toBe(0);
  });

  test("linha removida com segredo não conta (B-3, B-4)", () => {
    const r = confere(repo({ ...BASE, "notas.md": `${CHAVE}\n` }, { ...versoes("0.1.1"), "notas.md": "" }), PR);
    expect(r.status, r.out + r.err).toBe(0);
  });

  test("sha em texto comum não é acusado (redact)", () => {
    const notas = "# Notas\n- conferido no commit e37b54ea e no 3f9c1a0d7b2e4f6a8c0d1e2f3a4b5c6d7e8f9a0b\n";
    const r = confere(repo(BASE, { ...versoes("0.1.1"), "notas.md": notas }), PR);
    expect(r.status, r.out + r.err).toBe(0);
  });

  test("várias faltas saem todas de uma vez (B-4)", () => {
    const pr = { ...versoes("0.1.1"), "package-lock.json": lock("0.1.0", "0.1.1"), "notas.md": `${CHAVE}\n${EMAIL_PESSOAL}\n` };
    const r = confere(repo(BASE, pr), ["--base", "base", "--ramo", "main"]);
    expect(r.status).toBe(1);
    for (const falha of ["[ramo]", "[versão]", "[segredo] notas.md:1", "[e-mail] notas.md:2"]) expect(r.out).toContain(falha);
  });

  test("CHANGELOG com entradas antigas: vale o primeiro título de versão (B-2)", () => {
    const changelog = "# Histórico de versões\n\n## 0.1.1 — Teste\n\n- nova\n\n## 0.1.0 — Teste\n\n- antiga\n\n## 0.0.9 — antiga\n";
    const r = confere(repo(BASE, { ...versoes("0.1.1"), "CHANGELOG.md": changelog }), PR);
    expect(r.status, r.out + r.err).toBe(0);
  });

  test.each(ARGS_ERRADOS)("argumento errado sai 2 e não cria arquivo (entrada)", (...args) => {
    const dir = repo(BASE, versoes("0.1.1"));
    const r = confere(dir, args);
    expect(r.status).toBe(2);
    expect(existsSync(join(dir, "saida.txt"))).toBe(false);
  });

  test("ref inexistente sai 2 com uma linha, sem pilha (falha)", () => {
    const r = confere(repo(BASE, versoes("0.1.1")), ["--base", "nao-existe", "--ramo", "feature/confere-pr"]);
    expect(r.status).toBe(2);
    expect(r.err).toContain("ref inexistente: nao-existe");
    expect(r.err).not.toMatch(/\n\s+at /);
  });
});
