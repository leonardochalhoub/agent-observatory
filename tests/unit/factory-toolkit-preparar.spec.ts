import { spawnSync } from "node:child_process";
import { chmodSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

// Clone inventado com peças falsas: nada aqui roda o instalador, o confere ou o npm de verdade.
const SCRIPT = resolve(__dirname, "../../factory-toolkit/preparar.sh");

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
  programa("gh", 'echo "gh $*" >>"$REGISTRO"\n[[ -n "${GH_JSON:-}" ]] || exit 1\nprintf "%s" "$GH_JSON"');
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
    const r = roda({ FACTORY_PRIVADA_REPO: "conta-inventada/factory", GH_JSON: JSON.stringify({ skills: [{ nome: "privada-remota" }] }) });
    expect(r.chamadas).toContain("gh api repos/conta-inventada/factory/contents/catalogo/skills-privadas.json -H Accept: application/vnd.github.raw");
    expect(r.saida).toContain("não estão em ~/.claude/skills: privada-remota");
  });

  it("sem clone e sem FACTORY_PRIVADA_REPO, não chama o gh e diz como apontar o catálogo", () => {
    const r = roda({ GH_JSON: JSON.stringify({ skills: [{ nome: "privada-remota" }] }) });
    expect(r.codigo).toBe(0);
    expect(r.chamadas.some((c) => c.startsWith("gh"))).toBe(false);
    expect(r.saida).toContain("o catálogo privado não está disponível");
    expect(r.saida).toContain("FACTORY_PRIVADA_REPO=<conta>/<repositorio>");
    expect(r.saida).not.toContain("privada-remota");
  });

  it("FACTORY_PRIVADA_REPO vazia vale como ausente: não chama o gh", () => {
    const r = roda({ FACTORY_PRIVADA_REPO: "", GH_JSON: JSON.stringify({ skills: [{ nome: "privada-remota" }] }) });
    expect(r.chamadas.some((c) => c.startsWith("gh"))).toBe(false);
    expect(r.saida).toContain("o catálogo privado não está disponível");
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
