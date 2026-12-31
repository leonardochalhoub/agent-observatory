import { spawnSync } from "node:child_process";
import { chmodSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

// Clone inventado com peças falsas: nada aqui roda o instalador, o confere ou o npm de verdade.
const SCRIPT = resolve(__dirname, "../../factory-toolkit/preparar.sh");
// Repositórios e conta inventados. O gh falso responde pelo argumento: lista com GH_REPOS e devolve o catálogo
// que estiver em gh/<conta>/<repo>.json; sem arquivo, o pedido falha como um 404.
const LISTA = "gh repo list --visibility private --limit 200 --json nameWithOwner --jq .[].nameWithOwner";

let base: string;
let clone: string;
let casa: string;
let fora: string;
let registro: string;

function grava(caminho: string, texto: string) {
  mkdirSync(dirname(caminho), { recursive: true });
  writeFileSync(caminho, texto);
}

function programa(nome: string, corpo: string) {
  const caminho = join(base, "bin", nome);
  grava(caminho, `#!/usr/bin/env bash\n${corpo}\n`);
  chmodSync(caminho, 0o755);
}

function catalogoPrivado(pasta: string, ...nomes: string[]) {
  grava(join(pasta, "catalogo/skills-privadas.json"), JSON.stringify({ skills: nomes.map((nome) => ({ nome })) }));
}

function catalogoNoGithub(repo: string, ...nomes: string[]) {
  grava(join(base, "gh", `${repo}.json`), JSON.stringify({ skills: nomes.map((nome) => ({ nome })) }));
}

beforeEach(() => {
  base = realpathSync(mkdtempSync(join(tmpdir(), "preparar-")));
  clone = join(base, "clone");
  casa = join(base, "casa");
  fora = join(base, "fora");
  registro = join(base, "chamadas.log");
  mkdirSync(casa);
  mkdirSync(fora);
  writeFileSync(registro, "");

  mkdirSync(join(clone, "factory-toolkit"), { recursive: true });
  copyFileSync(SCRIPT, join(clone, "factory-toolkit/preparar.sh"));
  grava(join(clone, "node_modules/.package-lock.json"), "{}");
  grava(
    join(clone, "factory-toolkit/instala.sh"),
    'echo "instala SEM_CONFERE=${FACTORY_SEM_CONFERE-ausente} FACTORY_DIR=${FACTORY_DIR-ausente} pasta=$PWD" >>"$REGISTRO"\nexit "${INSTALA_CODIGO:-0}"\n',
  );
  grava(
    join(clone, "factory-toolkit/confere.sh"),
    [
      'echo "confere ${1:-tudo} FACTORY_DIR=${FACTORY_DIR-ausente} pasta=$PWD" >>"$REGISTRO"',
      '[[ "${1:-}" == --leitura ]] && { echo "ordem de leitura falsa"; exit 0; }',
      '[[ "${CONFERE_CODIGO:-0}" == 0 ]] && echo PRONTO',
      'exit "${CONFERE_CODIGO:-0}"',
      "",
    ].join("\n"),
  );
  grava(
    join(clone, "factory-toolkit/config/skills-por-papel.json"),
    JSON.stringify({
      papeis: [{ papel: "coordenador", skills: ["skill-do-kit", "skill-de-fora"] }],
      skills: [
        { nome: "skill-do-kit", origem: "kit" },
        { nome: "skill-de-fora", origem: "terceiro" },
      ],
      bots: [{ nome: "atendente", proposito: "recebe o pedido", papeis: ["coordenador"] }],
    }),
  );

  programa("npm", 'echo "npm $*" >>"$REGISTRO"\nexit "${NPM_CODIGO:-0}"');
  programa(
    "gh",
    [
      'echo "gh $*" >>"$REGISTRO"',
      '[[ -z "${GH_SEM_LOGIN:-}" ]] || { echo "gh: sem login" >&2; exit 1; }',
      '[[ "$1 $2" == "repo list" ]] && { printf "%s" "${GH_REPOS:-}"; exit 0; }',
      '[[ "$1" == api ]] || exit 1',
      'repo="${2#repos/}"; repo="${repo%%/contents/*}"',
      `arq="${join(base, "gh")}/$repo.json"`,
      '[[ -f "$arq" ]] || exit 1',
      'cat "$arq"',
    ].join("\n"),
  );
  programa("orca", 'echo "orca $*" >>"$REGISTRO"');
});

afterEach(() => rmSync(base, { recursive: true, force: true }));

function roda(env: Record<string, string> = {}) {
  const r = spawnSync("bash", [join(clone, "factory-toolkit/preparar.sh")], {
    cwd: fora,
    encoding: "utf8",
    env: { PATH: `${join(base, "bin")}:/usr/bin:/bin`, HOME: casa, REGISTRO: registro, ...env } as unknown as NodeJS.ProcessEnv,
  });
  return {
    codigo: r.status,
    saida: `${r.stdout}${r.stderr}`,
    chamadas: readFileSync(registro, "utf8").split("\n").filter(Boolean),
  };
}

const semGh = (chamadas: string[]) => chamadas.filter((c) => !c.startsWith("gh "));
// Um pedido de catálogo por repositório tentado.
const pedidosGh = (chamadas: string[]) => chamadas.filter((c) => c.startsWith("gh api "));
const pedido = (repo: string) => `gh api repos/${repo}/contents/catalogo/skills-privadas.json -H Accept: application/vnd.github.raw`;

describe("factory-toolkit/preparar.sh", () => {
  it("chama instala, confere e leitura na raiz do clone, sem passar FACTORY_DIR ao confere", () => {
    const r = roda();
    expect(r.codigo).toBe(0);
    expect(semGh(r.chamadas)).toEqual([
      `instala SEM_CONFERE=1 FACTORY_DIR=${casa}/fabrica pasta=${clone}`,
      `confere tudo FACTORY_DIR=ausente pasta=${clone}`,
      `confere --leitura FACTORY_DIR=ausente pasta=${clone}`,
    ]);
    expect(r.saida).toContain("PRONTO");
  });

  it("repassa o FACTORY_DIR definido", () => {
    const destino = join(base, "destino");
    const r = roda({ FACTORY_DIR: destino });
    expect(semGh(r.chamadas)).toEqual([
      `instala SEM_CONFERE=1 FACTORY_DIR=${destino} pasta=${clone}`,
      `confere tudo FACTORY_DIR=${destino} pasta=${clone}`,
      `confere --leitura FACTORY_DIR=${destino} pasta=${clone}`,
    ]);
  });

  it("roda npm ci antes quando faltam as dependências", () => {
    rmSync(join(clone, "node_modules"), { recursive: true });
    const r = roda();
    expect(r.chamadas[0]).toBe("npm ci --no-audit --no-fund");
    expect(r.chamadas[1]).toMatch(/^instala /);
  });

  it.each([
    ["no padrão", "casa/fabrica", false],
    ["no FACTORY_DIR", "outro", true],
  ])("destino que é clone Git (%s): só confere e diz por quê", (_, relativo, definido) => {
    const destino = join(base, relativo);
    mkdirSync(join(destino, ".git"), { recursive: true });
    const r = roda(definido ? { FACTORY_DIR: destino } : {});
    expect(r.codigo).toBe(0);
    expect(r.chamadas.some((c) => c.startsWith("instala"))).toBe(false);
    expect(r.chamadas[0]).toMatch(/^confere tudo /);
    expect(r.saida).toContain("é clone Git");
  });

  it("npm ci falhando: sai com o código dele e não segue", () => {
    rmSync(join(clone, "node_modules"), { recursive: true });
    const r = roda({ NPM_CODIGO: "7" });
    expect(r.codigo).toBe(7);
    expect(r.chamadas).toEqual(["npm ci --no-audit --no-fund"]);
    expect(r.saida).not.toContain("PRONTO");
  });

  it("instala.sh falhando: sai com o código dele e não confere", () => {
    const r = roda({ INSTALA_CODIGO: "5" });
    expect(r.codigo).toBe(5);
    expect(r.chamadas.some((c) => c.startsWith("confere"))).toBe(false);
    expect(r.saida).not.toContain("PRONTO");
  });

  it("confere.sh falhando: sai com o código dele, sem PRONTO, leitura ou bots", () => {
    const r = roda({ CONFERE_CODIGO: "3" });
    expect(r.codigo).toBe(3);
    expect(r.chamadas.some((c) => c.startsWith("confere --leitura"))).toBe(false);
    expect(r.saida).not.toContain("PRONTO");
    expect(r.saida).not.toContain("orca bot create");
  });

  it("sugere os bots do catálogo sem rodar o orca", () => {
    const r = roda();
    expect(r.saida).toContain("- atendente: recebe o pedido");
    expect(r.saida).toContain("papéis: coordenador");
    expect(r.saida).toContain("skills do kit desses papéis: skill-do-kit\n");
    expect(r.saida).toContain('orca bot create --offer --name atendente --purpose "recebe o pedido"');
    expect(r.chamadas.some((c) => c.startsWith("orca"))).toBe(false);
  });

  it("nomeia as skills privadas que faltam, lidas de FACTORY_ORIGEM", () => {
    const origem = join(base, "origem");
    catalogoPrivado(origem, "privada-presente", "privada-ausente");
    mkdirSync(join(casa, ".claude/skills/privada-presente"), { recursive: true });
    const r = roda({ FACTORY_ORIGEM: origem });
    expect(r.saida).toContain("não estão em ~/.claude/skills: privada-ausente\n");
    expect(r.chamadas.some((c) => c.startsWith("gh"))).toBe(false);
  });

  it("lê o catálogo privado do clone em ~/fabrica", () => {
    catalogoPrivado(join(casa, "fabrica"), "privada-ausente");
    expect(roda().saida).toContain("não estão em ~/.claude/skills: privada-ausente");
    expect(existsSync(join(casa, ".claude"))).toBe(false);
  });

  it("sem clone, com FACTORY_PRIVADA_REPO, lê pelo gh api nesse repositório", () => {
    catalogoNoGithub("conta-inventada/factory", "privada-remota");
    const r = roda({ FACTORY_PRIVADA_REPO: "conta-inventada/factory" });
    expect(r.chamadas).toContain(pedido("conta-inventada/factory"));
    expect(r.saida).toContain("não estão em ~/.claude/skills: privada-remota");
  });

  it("PRIV-AUTO sem variável e sem clone, lista os privados e pede primeiro os de nome factory ou fabrica", () => {
    catalogoNoGithub("conta-inventada/projeto-aurora", "privada-do-projeto");
    const r = roda({ GH_REPOS: "conta-inventada/projeto-aurora\nconta-inventada/factory-aurora" });
    expect(r.codigo).toBe(0);
    expect(r.chamadas).toContain(LISTA);
    expect(pedidosGh(r.chamadas)).toEqual([pedido("conta-inventada/factory-aurora"), pedido("conta-inventada/projeto-aurora")]);
    expect(r.saida).toContain("não estão em ~/.claude/skills: privada-do-projeto");
    expect(r.saida).not.toMatch(/conta-inventada|projeto-aurora|factory-aurora/);
  });

  it("PRIV-AUTO o primeiro com catálogo vence: não pede aos que vêm depois", () => {
    catalogoNoGithub("conta-inventada/factory-a", "privada-a");
    catalogoNoGithub("conta-inventada/fabrica-b", "privada-b");
    const r = roda({ GH_REPOS: "conta-inventada/factory-a\nconta-inventada/fabrica-b" });
    expect(pedidosGh(r.chamadas)).toEqual([pedido("conta-inventada/factory-a")]);
    expect(r.saida).toContain("privada-a");
    expect(r.saida).not.toContain("privada-b");
  });

  it("PRIV-AUTO um arquivo que não é catálogo não conta: segue para o repositório seguinte", () => {
    grava(join(base, "gh", "conta-inventada/factory-torto.json"), '{"outra": []}');
    catalogoNoGithub("conta-inventada/projeto-bom", "privada-boa");
    const r = roda({ GH_REPOS: "conta-inventada/factory-torto\nconta-inventada/projeto-bom" });
    expect(pedidosGh(r.chamadas)).toEqual([pedido("conta-inventada/factory-torto"), pedido("conta-inventada/projeto-bom")]);
    expect(r.saida).toContain("privada-boa");
  });

  it.each(["0", "3"])("PRIV-AUTO sem catálogo em nenhum repositório, avisa, aponta a variável e mantém o código %s do confere", (codigo) => {
    const r = roda({ CONFERE_CODIGO: codigo, GH_REPOS: "conta-inventada/projeto-aurora\nconta-inventada/factory-aurora" });
    expect(r.codigo).toBe(Number(codigo));
    expect(pedidosGh(r.chamadas)).toHaveLength(2);
    expect(r.saida).toContain("o catálogo privado não está disponível");
    expect(r.saida).toContain("FACTORY_PRIVADA_REPO=<conta>/<repositorio>");
    expect(r.saida).not.toMatch(/conta-inventada|projeto-aurora|factory-aurora/);
  });

  it("PRIV-AUTO no máximo 30 pedidos ao gh api, mesmo com mais repositórios", () => {
    const repos = Array.from({ length: 35 }, (_, i) => `conta-inventada/projeto-${String(i).padStart(2, "0")}`);
    const r = roda({ GH_REPOS: repos.join("\n") });
    expect(pedidosGh(r.chamadas)).toHaveLength(30);
    expect(r.saida).toContain("o catálogo privado não está disponível");
  });

  it("PRIV-AUTO gh sem login: avisa que o catálogo não está disponível e não muda o código do confere", () => {
    const r = roda({ GH_SEM_LOGIN: "1", GH_REPOS: "conta-inventada/factory-aurora", CONFERE_CODIGO: "3" });
    expect(r.codigo).toBe(3);
    expect(r.chamadas).toContain(LISTA);
    expect(pedidosGh(r.chamadas)).toEqual([]);
    expect(r.saida).toContain("o catálogo privado não está disponível");
  });

  it("PRIV-AUTO com FACTORY_PRIVADA_REPO, não lista os repositórios da conta", () => {
    catalogoNoGithub("conta-inventada/factory", "privada-fixa");
    catalogoNoGithub("conta-inventada/factory-outro", "privada-outra");
    const r = roda({ FACTORY_PRIVADA_REPO: "conta-inventada/factory", GH_REPOS: "conta-inventada/factory-outro" });
    expect(r.chamadas.some((c) => c.startsWith("gh repo"))).toBe(false);
    expect(pedidosGh(r.chamadas)).toEqual([pedido("conta-inventada/factory")]);
    expect(r.saida).toContain("privada-fixa");
    expect(r.saida).not.toContain("privada-outra");
  });

  it("PRIV-AUTO com clone local em ~/fabrica, não chama o gh", () => {
    catalogoPrivado(join(casa, "fabrica"), "privada-local");
    catalogoNoGithub("conta-inventada/factory-aurora", "privada-remota");
    const r = roda({ GH_REPOS: "conta-inventada/factory-aurora" });
    expect(r.saida).toContain("privada-local");
    expect(r.chamadas.some((c) => c.startsWith("gh"))).toBe(false);
  });

  it("PRIV-AUTO variável vazia vale como ausente: lista os repositórios da conta", () => {
    catalogoNoGithub("conta-inventada/factory-x", "privada-vazia");
    const r = roda({ FACTORY_PRIVADA_REPO: "", GH_REPOS: "conta-inventada/factory-x" });
    expect(r.chamadas).toContain(LISTA);
    expect(r.saida).toContain("privada-vazia");
  });

  it("o script não traz conta nem repositório como padrão da variável", () => {
    const texto = readFileSync(SCRIPT, "utf8");
    // ${FACTORY_PRIVADA_REPO:-} (padrão vazio) é só a guarda; o que não pode existir é um padrão com texto.
    expect(texto).not.toMatch(/FACTORY_PRIVADA_REPO:-[^}]/);
    // o caminho do gh api vem só da variável: nenhuma conta ou repositório escrito depois de "repos/".
    expect(texto).not.toMatch(/repos\/[A-Za-z0-9]/);
  });

  it.each(["0", "3"])("sem acesso ao catálogo, avisa e mantém o código %s do confere", (codigo) => {
    const r = roda({ CONFERE_CODIGO: codigo });
    expect(r.saida).toContain("o catálogo privado não está disponível");
    expect(r.codigo).toBe(Number(codigo));
  });
});
