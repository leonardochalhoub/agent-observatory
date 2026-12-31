import { execFileSync, spawn, spawnSync } from "node:child_process";
import {
  chmodSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readlinkSync, realpathSync, rmSync, symlinkSync, writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

// Git de verdade com origem inventada; preparar, confere, Codex, npm, systemctl e crontab são falsos.
const SCRIPT = resolve(__dirname, "../../factory-toolkit/atualiza.sh");

let base: string;
let casa: string;
let origem: string;
let clone: string;
let destino: string;
let registro: string;

function grava(caminho: string, texto: string) {
  mkdirSync(dirname(caminho), { recursive: true });
  writeFileSync(caminho, texto);
}

function programa(nome: string, corpo: string) {
  const caminho = join(base, "bin", nome);
  grava(caminho, `#!/usr/bin/env bash\necho "${nome} $*" >>"$REGISTRO"\n${corpo}\n`);
  chmodSync(caminho, 0o755);
}

function ambiente(extra: Record<string, string> = {}) {
  return {
    PATH: `${join(base, "bin")}:/usr/bin:/bin`,
    HOME: casa,
    REGISTRO: registro,
    BASE: base,
    GIT_CONFIG_NOSYSTEM: "1",
    GIT_AUTHOR_NAME: "Loja Aurora",
    GIT_AUTHOR_EMAIL: "loja@example.com",
    GIT_COMMITTER_NAME: "Loja Aurora",
    GIT_COMMITTER_EMAIL: "loja@example.com",
    ...extra,
  } as unknown as NodeJS.ProcessEnv;
}

const git = (pasta: string, ...args: string[]) =>
  execFileSync("git", ["-C", pasta, ...args], { encoding: "utf8", env: ambiente() }).trim();

function commit(pasta: string, arquivo: string, texto: string) {
  grava(join(pasta, arquivo), texto);
  git(pasta, "add", "-A");
  git(pasta, "commit", "-qm", arquivo);
}

function repositorio(pasta: string) {
  mkdirSync(pasta, { recursive: true });
  git(pasta, "init", "-q", "-b", "main");
}

const copia = (de: string, para: string) => execFileSync("git", ["clone", "-q", de, para], { env: ambiente() });
const cabeca = (pasta: string) => git(pasta, "rev-parse", "HEAD");

beforeEach(() => {
  base = realpathSync(mkdtempSync(join(tmpdir(), "atualiza-")));
  casa = join(base, "casa");
  origem = join(base, "origem");
  clone = join(base, "clone");
  destino = join(casa, "fabrica");
  registro = join(base, "chamadas.log");
  mkdirSync(casa);
  writeFileSync(registro, "");

  repositorio(origem);
  grava(join(origem, "package.json"), '{\n  "version": "1.2.3"\n}\n');
  grava(join(origem, "package-lock.json"), "{}\n");
  grava(join(origem, ".gitignore"), "node_modules\n");
  grava(join(origem, "factory-toolkit/preparar.sh"), 'echo "preparar FACTORY_DIR=$FACTORY_DIR" >>"$REGISTRO"\nexit "${PREPARAR_CODIGO:-0}"\n');
  grava(join(origem, "factory-toolkit/confere.sh"), 'echo confere >>"$REGISTRO"\n');
  grava(
    join(origem, "factory-toolkit/bin/instala_codex.py"),
    'import os, sys\nopen(os.environ["REGISTRO"], "a").write("codex " + " ".join(sys.argv[1:]) + "\\n")\nif "--ensaio" in sys.argv:\n    print(os.environ.get("ENSAIO", ""))\n',
  );
  mkdirSync(join(origem, "factory-toolkit"), { recursive: true });
  copyFileSync(SCRIPT, join(origem, "factory-toolkit/atualiza.sh"));
  git(origem, "add", "-A");
  git(origem, "commit", "-qm", "base");
  copia(origem, clone);
  grava(join(clone, "node_modules/.package-lock.json"), "{}");

  programa("npm", 'mkdir -p node_modules && : >node_modules/.package-lock.json\nexit "${NPM_CODIGO:-0}"');
  programa(
    "systemctl",
    [
      '[[ "${SEM_SYSTEMD:-}" == 1 ]] && exit 1',
      'if [[ "$2" == show && "$3" == -p ]]; then',
      '  arq="$HOME/.config/systemd/user/${!#}"; [[ -f "$arq" ]] && echo "$arq"',
      "fi",
      "exit 0",
    ].join("\n"),
  );
  programa(
    "crontab",
    [
      'if [[ "$1" == -l ]]; then',
      '  [[ -f "$BASE/cron" ]] || { echo "no crontab for loja" >&2; exit 1; }',
      '  cat "$BASE/cron"',
      "else",
      '  cat >"$BASE/cron"',
      "fi",
    ].join("\n"),
  );
});

afterEach(() => rmSync(base, { recursive: true, force: true }));

function atualiza(comando: string, env: Record<string, string> = {}) {
  const r = spawnSync("bash", [join(clone, "factory-toolkit/atualiza.sh"), comando], { cwd: base, encoding: "utf8", env: ambiente(env) });
  return { codigo: r.status, saida: `${r.stdout}${r.stderr}` };
}

const chamadas = () => readFileSync(registro, "utf8").split("\n").filter(Boolean);
const log = () => join(casa, ".local/state/agent-observatory/atualiza.log");
const linhas = () => readFileSync(log(), "utf8").split("\n").filter(Boolean);
const unidade = (tipo: string) => join(casa, `.config/systemd/user/factory-atualiza.${tipo}`);

function destinoClone() {
  const fonte = join(base, "fonte-destino");
  repositorio(fonte);
  commit(fonte, "skills/factory/SKILL.md", "factory");
  commit(fonte, "skills/atalho-fabrica/SKILL.md", "fabrica");
  copia(fonte, destino);
  return fonte;
}

describe("factory-toolkit/atualiza.sh liga e desliga", () => {
  it("liga duas vezes e desliga: timer diário persistente com PATH", () => {
    expect(atualiza("liga").codigo).toBe(0);
    const servico = readFileSync(unidade("service"), "utf8");
    expect(atualiza("liga").codigo).toBe(0);
    expect(readFileSync(unidade("service"), "utf8")).toBe(servico);
    expect(servico).toContain(`PATH=${join(base, "bin")}`);
    expect(servico).toContain("atualiza.sh");
    expect(readFileSync(unidade("timer"), "utf8")).toContain("OnCalendar=daily");
    expect(readFileSync(unidade("timer"), "utf8")).toContain("Persistent=true");
    expect(chamadas()).toContain("systemctl --user enable --now factory-atualiza.timer");
    expect(atualiza("desliga").codigo).toBe(0);
    expect(chamadas()).toContain("systemctl --user disable --now factory-atualiza.timer");
    expect(existsSync(unidade("timer"))).toBe(false);
    expect(existsSync(unidade("service"))).toBe(false);
  });

  it("sem systemd: uma linha marcada no crontab, sem perder as outras", () => {
    const outra = "0 1 * * * echo outra\n";
    writeFileSync(join(base, "cron"), outra);
    const env = { SEM_SYSTEMD: "1" };
    expect(atualiza("liga", env).codigo).toBe(0);
    expect(atualiza("liga", env).codigo).toBe(0);
    const cron = readFileSync(join(base, "cron"), "utf8");
    expect(cron.startsWith(outra)).toBe(true);
    expect(cron.match(/# factory-atualiza$/gm)).toHaveLength(1);
    expect(atualiza("desliga", env).codigo).toBe(0);
    expect(readFileSync(join(base, "cron"), "utf8")).toBe(outra);
  });

  it("subcomando desconhecido sai 2 sem escrever", () => {
    expect(atualiza("apaga").codigo).toBe(2);
    expect(existsSync(join(casa, ".local"))).toBe(false);
    expect(existsSync(join(casa, ".config"))).toBe(false);
  });
});

describe("factory-toolkit/atualiza.sh roda", () => {
  it("avança o repositório e prepara o destino sem .git; npm ci só quando o lock muda", () => {
    commit(origem, "novo.txt", "1");
    mkdirSync(join(casa, ".codex"));
    expect(atualiza("roda").codigo).toBe(0);
    expect(cabeca(clone)).toBe(cabeca(origem));
    expect(chamadas().filter((c) => c.startsWith("npm"))).toEqual([]);
    expect(chamadas()).toEqual([`preparar FACTORY_DIR=${destino}`, "codex "]);
    commit(origem, "package-lock.json", '{"a":1}\n');
    atualiza("roda");
    expect(chamadas().filter((c) => c.startsWith("npm"))).toHaveLength(1);
  });

  it("sem Codex na máquina, o passo do Codex não roda", () => {
    expect(atualiza("roda").codigo).toBe(0);
    expect(chamadas()).toEqual([`preparar FACTORY_DIR=${destino}`]);
  });

  it.each<[string, () => void]>([
    ["repo-sujo", () => grava(join(clone, "solto.txt"), "x")],
    ["repo-outro-ramo", () => git(clone, "switch", "-qc", "outro")],
    ["repo-divergente", () => commit(clone, "local.txt", "x")],
    ["repo-sem-rede", () => git(clone, "remote", "set-url", "origin", join(base, "sumiu"))],
  ])("%s: nada muda, nada roda e o registro diz o motivo", (motivo, estraga) => {
    commit(origem, "novo.txt", "1");
    estraga();
    const antes = cabeca(clone);
    expect(atualiza("roda").codigo).toBe(1);
    expect(cabeca(clone)).toBe(antes);
    expect(chamadas()).toEqual([]);
    expect(linhas()[0]).toContain(`motivos=${motivo}`);
  });

  it("arquivo ignorado que a origem passou a ter não é sobrescrito", () => {
    grava(join(clone, "node_modules/dado"), "meu");
    grava(join(origem, "node_modules/dado"), "deles");
    git(origem, "add", "-f", "node_modules/dado");
    git(origem, "commit", "-qm", "dado");
    expect(atualiza("roda").codigo).toBe(1);
    expect(readFileSync(join(clone, "node_modules/dado"), "utf8")).toBe("meu");
  });

  it("destino clone: fast-forward, só os links que faltam, Codex e confere, sem preparar", () => {
    const fonte = destinoClone();
    commit(fonte, "novo.txt", "1");
    mkdirSync(join(casa, ".codex"));
    expect(atualiza("roda").codigo).toBe(0);
    expect(cabeca(destino)).toBe(cabeca(fonte));
    expect(readlinkSync(join(casa, ".claude/skills/factory"))).toBe(join(destino, "skills/factory"));
    expect(readlinkSync(join(casa, ".claude/skills/fabrica"))).toBe(join(destino, "skills/atalho-fabrica"));
    expect(chamadas()).toEqual(["codex --ensaio", "codex ", "confere"]);
  });

  it("destino clone: link alheio fica igual e o Codex não roda se o ensaio mover link", () => {
    destinoClone();
    mkdirSync(join(casa, ".codex"));
    const alheia = join(base, "alheia");
    mkdirSync(alheia);
    mkdirSync(join(casa, ".claude/skills"), { recursive: true });
    symlinkSync(alheia, join(casa, ".claude/skills/factory"));
    expect(atualiza("roda", { ENSAIO: "faria: mover a -> b" }).codigo).toBe(1);
    expect(readlinkSync(join(casa, ".claude/skills/factory"))).toBe(alheia);
    expect(chamadas()).toEqual(["codex --ensaio", "confere"]);
    expect(linhas()[0]).toContain("motivos=skills-de-outra-pasta,codex-link-alheio");
  });

  it.each<[string, () => void]>([
    ["destino-sujo", () => grava(join(destino, "solto.txt"), "x")],
    ["destino-outro-ramo", () => git(destino, "switch", "-qc", "outro")],
    ["destino-divergente", () => commit(destino, "local.txt", "x")],
    ["destino-sem-rede", () => git(destino, "remote", "set-url", "origin", join(base, "sumiu"))],
  ])("%s: o destino não muda e o registro diz o motivo", (motivo, estraga) => {
    const fonte = destinoClone();
    commit(fonte, "novo.txt", "1");
    estraga();
    const antes = cabeca(destino);
    expect(atualiza("roda").codigo).toBe(1);
    expect(cabeca(destino)).toBe(antes);
    expect(chamadas()).toEqual([]);
    expect(existsSync(join(casa, ".claude"))).toBe(false);
    expect(linhas()[0]).toContain(`motivos=${motivo}`);
  });

  it("rodando de um worktree do repositório em main: não avança e registra repo-worktree", () => {
    git(clone, "switch", "-qc", "outro");
    const worktree = join(base, "worktree");
    git(clone, "worktree", "add", "-q", worktree, "main");
    commit(origem, "novo.txt", "1");
    const antes = cabeca(worktree);
    const r = spawnSync("bash", [join(worktree, "factory-toolkit/atualiza.sh"), "roda"], { cwd: base, env: ambiente() });
    expect(r.status).toBe(1);
    expect(cabeca(worktree)).toBe(antes);
    expect(chamadas()).toEqual([]);
    expect(linhas()[0]).toContain("motivos=repo-worktree");
  });

  it("destino worktree fica de fora", () => {
    grava(join(destino, ".git"), "gitdir: /nenhum\n");
    expect(atualiza("roda").codigo).toBe(1);
    expect(chamadas()).toEqual([]);
    expect(linhas()[0]).toContain("motivos=destino-worktree");
  });

  it("registro: uma linha por execução, com versão e sem a pasta pessoal; falha do preparo vira motivo", () => {
    expect(atualiza("roda").codigo).toBe(0);
    expect(atualiza("roda", { PREPARAR_CODIGO: "2" }).codigo).toBe(1);
    expect(linhas()).toHaveLength(2);
    expect(linhas()[0]).toMatch(/^\d{4}-\d\d-\d\dT\S+ versao=1\.2\.3 resultado=ok motivos=-$/);
    expect(linhas()[1]).toContain("resultado=parou motivos=destino-recusado");
    expect(readFileSync(log(), "utf8")).not.toContain(base);
  });

  it("com outra execução segurando a trava, só registra", async () => {
    const trava = join(casa, ".local/state/agent-observatory/atualiza.lock");
    grava(trava, "");
    const dona = spawn("flock", [trava, "bash", "-c", "echo ok; exec sleep 20"], { env: ambiente() });
    try {
      await new Promise((ok) => dona.stdout.once("data", ok));
      expect(atualiza("roda").codigo).toBe(0);
    } finally {
      dona.kill();
    }
    expect(chamadas()).toEqual([]);
    expect(linhas()[0]).toContain("motivos=ja-rodando");
  });
});
