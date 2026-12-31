import { execFileSync, spawnSync } from "node:child_process";
import { chmodSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, describe, expect, test } from "vitest";
import { REPO } from "./helpers";

const ORDEM = [
  "AGENTS.md",
  ".claude/rules/limites.md",
  "CLAUDE.md",
  "factory-toolkit/skills/factory/SKILL.md",
  "factory-toolkit/skills/factory/references/fluxo-completo.md",
  "factory-toolkit/skills/factory-licoes/SKILL.md",
  "docs/hierarquia-e-cartoes.md",
];
/** Skill privada inventada: o catálogo mínimo a usa, e a pasta dela em ~/.claude/skills existe no cenário. */
const SKILL_FACTORY = {
  nome: "factory",
  descricao: "Supervisor inventado.",
  origem: "privada",
  como: "o kit traz só a versão pública; a completa vem do repositório privado da Factory",
};
/** Catálogo inventado mínimo: os casos verdes do confere precisam de um, com só uma skill que existe no cenário. */
const CATALOGO_MINIMO = {
  versao: 1,
  papeis: [{ papel: "coordenador", descricao: "Abre a tarefa.", skills: ["factory"] }],
  skills: [SKILL_FACTORY],
};
const temporarios: string[] = [];

afterEach(() => {
  for (const pasta of temporarios.splice(0)) rmSync(pasta, { recursive: true, force: true });
});

const achar = (programa: string) => execFileSync("bash", ["-c", `command -v ${programa}`], { encoding: "utf8" }).trim();
const pythonReal = execFileSync("python3", ["-c", "import sys; print(sys.executable)"], { encoding: "utf8" }).trim();

function escreve(arquivo: string, texto: string, executavel = false) {
  mkdirSync(dirname(arquivo), { recursive: true });
  writeFileSync(arquivo, texto);
  if (executavel) chmodSync(arquivo, 0o755);
}
const falso = (arquivo: string, corpo: string) => escreve(arquivo, `#!/usr/bin/env bash\n${corpo}\n`, true);

/** Clone, Factory e HOME inventados, com tudo no lugar. */
function cena() {
  const base = mkdtempSync(join(tmpdir(), "confere-"));
  temporarios.push(base);
  const clone = join(base, "clone");
  const factory = join(base, "factory");
  const casa = join(base, "casa");
  const bin = join(base, "bin");

  for (const arquivo of ORDEM) escreve(join(clone, arquivo), `${arquivo} inventado\n`);
  const confere = join(clone, "factory-toolkit", "confere.sh");
  copyFileSync(join(REPO, "factory-toolkit", "confere.sh"), confere);
  escreve(join(clone, "factory-toolkit", "VERSION"), "2.10.0\n");
  escreve(join(clone, "factory-toolkit", "config", "skills-por-papel.json"), JSON.stringify(CATALOGO_MINIMO));
  escreve(join(clone, "node_modules", ".package-lock.json"), "{}\n");
  escreve(join(clone, "config", "observatory.json"), "{}\n");
  const ganchoDoClone = { hooks: { SessionStart: [{ hooks: [{ type: "command", command: "bash factory-toolkit/confere.sh --leitura" }] }] } };
  escreve(join(clone, ".claude", "settings.json"), JSON.stringify(ganchoDoClone));

  escreve(join(factory, "VERSION"), "2.10.0\n");
  escreve(join(factory, "skills", "factory", "SKILL.md"), "skill\n");
  escreve(join(factory, "bin", "so_especialista.py"), "\n");
  escreve(join(factory, "bin", "trava_worker_comando.py"), "\n");
  escreve(join(factory, "bin", "servicos.py"), 'import os, sys\nsys.exit(int(os.environ.get("SERVICOS_SAIDA", "0")))\n');

  mkdirSync(join(casa, ".claude", "skills"), { recursive: true });
  symlinkSync(join(factory, "skills", "factory"), join(casa, ".claude", "skills", "factory"));
  falso(join(casa, ".local", "bin", "cvg"), 'exit "${CVG_SAIDA:-0}"');
  falso(join(casa, ".local", "bin", "taskspec"), 'if [ "$1" = demo ]; then exit "${DEMO_SAIDA:-0}"; fi\nexit "${TASKSPEC_SAIDA:-0}"');

  mkdirSync(bin);
  for (const programa of ["bash", "env", "git", "sha256sum", "sort", "head", "tail", "mktemp", "mkdir", "rm", "dirname"]) {
    symlinkSync(achar(programa), join(bin, programa));
  }
  falso(join(bin, "node"), 'echo "${NODE_VERSAO:-v22.13.0}"');
  falso(join(bin, "claude"), "exit 0");
  falso(join(bin, "orca"), "exit 0");
  falso(join(bin, "gh"), 'exit "${GH_SAIDA:-0}"');
  falso(join(bin, "systemctl"), 'exit "${SYSTEMCTL_SAIDA:-0}"');
  falso(join(bin, "python"), `if [[ "$*" == *"import yaml"* ]]; then exit "\${YAML_SAIDA:-0}"; fi\nexec "${pythonReal}" "$@"`);

  const ganchos = (dirBin = join(factory, "bin"), matchers = ["Agent|Task", "Bash"]) => {
    const PreToolUse = ["so_especialista.py", "trava_worker_comando.py"].map((script, i) => ({
      matcher: matchers[i],
      hooks: [{ type: "command", command: `python3 -I '${join(dirBin, script)}' 2>/dev/null || true` }],
    }));
    escreve(join(casa, ".claude", "settings.json"), JSON.stringify({ hooks: { PreToolUse } }));
  };
  ganchos();

  const roda = (args: string[] = [], env: Record<string, string> = {}, script = confere) => {
    const r = spawnSync(join(bin, "bash"), [script, ...args], {
      cwd: base,
      encoding: "utf8",
      env: { HOME: casa, PATH: bin, FACTORY_DIR: factory, FABRICA_PY: join(bin, "python"), ...env } as unknown as NodeJS.ProcessEnv,
    });
    return { codigo: r.status, saida: r.stdout, tudo: r.stdout + r.stderr };
  };
  expect(roda(["--grava-leitura"]).codigo).toBe(0);
  return { base, clone, factory, casa, bin, confere, ganchos, roda, manifesto: join(clone, "factory-toolkit", "leitura.manifesto") };
}

type Cena = ReturnType<typeof cena>;

/** Clone da Factory inventado; com `versao`, origin/main aponta para um commit com essa VERSION (sem rede). */
function cloneComOrigem(pasta: string, versao: string | null, home: string): string {
  mkdirSync(pasta, { recursive: true });
  // O tipo do Next exige NODE_ENV; o git recebe este env sem ele, de propósito. Se o tipo deixar de exigir, tire o cast.
  const git = (...args: string[]) =>
    execFileSync("git", args, { cwd: pasta, encoding: "utf8", stdio: "pipe", env: { PATH: process.env.PATH ?? "", HOME: home } as unknown as NodeJS.ProcessEnv });
  git("init", "-q");
  if (versao !== null) {
    escreve(join(pasta, "VERSION"), `${versao}\n`);
    git("add", "VERSION");
    git("-c", "user.email=fixture@example.invalid", "-c", "user.name=Fixture", "-c", "commit.gpgsign=false", "commit", "-qm", "fabrica inventada");
    git("update-ref", "refs/remotes/origin/main", "HEAD");
  }
  return pasta;
}

/** Muda a Factory de pasta: a instalação vai para `destino`; a skill, os ganchos e o caminho passam a apontar para ela. */
function instalaEm(c: Cena, destino: string): void {
  renameSync(c.factory, destino);
  rmSync(join(c.casa, ".claude", "skills", "factory"));
  symlinkSync(join(destino, "skills", "factory"), join(c.casa, ".claude", "skills", "factory"));
  c.ganchos(join(destino, "bin"));
}

function reprova(r: ReturnType<Cena["roda"]>) {
  expect(r.tudo).toMatch(/^falta: /m);
  expect(r.tudo).not.toMatch(/^PRONTO$/m);
  expect(r.codigo).toBe(1);
}

describe("factory-toolkit/confere.sh", () => {
  test("o cvg recebe CVG_HOME do destino quando o ambiente não traz um; o definido é respeitado", () => {
    const c = cena();
    const registro = join(c.base, "cvg-home");
    falso(join(c.casa, ".local", "bin", "cvg"), `[ -n "$CVG_HOME" ] || exit 1\necho "$CVG_HOME" >'${registro}'`);
    for (const env of [{}, { CVG_HOME: "" }] as Record<string, string>[]) {
      expect(c.roda([], env).codigo).toBe(0);
      expect(readFileSync(registro, "utf8").trim()).toBe(join(c.factory, ".agents"));
    }
    expect(c.roda([], { CVG_HOME: "/srv/outro" }).codigo).toBe(0);
    expect(readFileSync(registro, "utf8").trim()).toBe("/srv/outro");
    falso(join(c.casa, ".local", "bin", "cvg"), "exit 1");
    reprova(c.roda());
  });

  test("B-1 tudo no lugar: linhas ok, PRONTO e saída 0", () => {
    const r = cena().roda();
    expect(r.tudo).not.toMatch(/falta:/);
    expect(r.saida.match(/^ok: /gm)?.length).toBeGreaterThanOrEqual(10);
    expect(r.saida.trimEnd().endsWith("\nPRONTO")).toBe(true);
    expect(r.codigo).toBe(0);
  });

  test("B-2 versão instalada mais nova que a pedida passa", () => {
    const c = cena();
    escreve(join(c.factory, "VERSION"), "2.11.0\n");
    expect(c.roda([], { NODE_VERSAO: "v24.0.0" }).codigo).toBe(0);
  });

  const tiradas: [string, (c: Cena) => void][] = [
    ["sem node_modules", (c) => rmSync(join(c.clone, "node_modules"), { recursive: true })],
    ["Factory sem VERSION", (c) => rmSync(join(c.factory, "VERSION"))],
    ["Factory velha", (c) => escreve(join(c.factory, "VERSION"), "2.9.9\n")],
    ["clone sem VERSION", (c) => rmSync(join(c.clone, "factory-toolkit", "VERSION"))],
    ["skill não ligada", (c) => rmSync(join(c.casa, ".claude", "skills", "factory"))],
    ["sem settings.json", (c) => rmSync(join(c.casa, ".claude", "settings.json"))],
    ["gancho de mesmo nome em outro caminho", (c) => c.ganchos(join(c.base, "antiga", "bin"))],
    ["matcher sem Agent", (c) => c.ganchos(undefined, ["Task", "Bash"])],
    ["matcher sem Bash", (c) => c.ganchos(undefined, ["Agent", "Read"])],
    ["script do gancho não existe", (c) => rmSync(join(c.factory, "bin", "so_especialista.py"))],
    ["clone sem gancho de sessão", (c) => escreve(join(c.clone, ".claude", "settings.json"), "{}")],
    ["sem claude", (c) => rmSync(join(c.bin, "claude"))],
    ["sem gh", (c) => rmSync(join(c.bin, "gh"))],
    ["sem git", (c) => rmSync(join(c.bin, "git"))],
    ["sem node", (c) => rmSync(join(c.bin, "node"))],
    ["sem config", (c) => rmSync(join(c.clone, "config", "observatory.json"))],
    ["config que não é JSON", (c) => escreve(join(c.clone, "config", "observatory.json"), "{")],
  ];
  test.each(tiradas)("B-2 a B-5 reprova: %s", (_nome, tira) => {
    const c = cena();
    tira(c);
    reprova(c.roda());
  });

  test.each<Record<string, string>>([
    { NODE_VERSAO: "v22.12.0" },
    { CVG_SAIDA: "1" },
    { TASKSPEC_SAIDA: "1" },
    { DEMO_SAIDA: "1" },
    { FACTORY_SEM_TRAVAS: "1" },
    { SERVICOS_SAIDA: "1" },
    { SERVICOS_SAIDA: "3" },
    { GH_SAIDA: "1" },
    { YAML_SAIDA: "1" },
  ])("B-2 a B-5 reprova com %o", (env) => {
    reprova(cena().roda([], env));
  });

  test("cópia fora do clone manda rodar de dentro dele", () => {
    const c = cena();
    const copia = join(c.factory, "confere.sh");
    copyFileSync(c.confere, copia);
    const r = c.roda([], {}, copia);
    expect(r.tudo).toMatch(/de dentro do clone/);
    expect(r.codigo).toBe(1);
  });

  test("B-6 grava as somas na ordem fixa; arquivo ausente não grava", () => {
    const c = cena();
    const linhas = readFileSync(c.manifesto, "utf8").trimEnd().split("\n");
    expect(linhas.map((l) => l.replace(/^[0-9a-f]{64} {2}/, ""))).toEqual(ORDEM);
    rmSync(c.manifesto);
    rmSync(join(c.clone, ORDEM[6]));
    expect(c.roda(["--grava-leitura"]).codigo).toBe(1);
    expect(existsSync(c.manifesto)).toBe(false);
  });

  const linhasDe = (c: Cena) => readFileSync(c.manifesto, "utf8").trimEnd().split("\n");
  test.each<[string, (c: Cena) => void, RegExp]>([
    ["arquivo mudou", (c) => escreve(join(c.clone, "CLAUDE.md"), "outro\n"), /CLAUDE\.md mudou/],
    ["arquivo sumiu", (c) => rmSync(join(c.clone, ORDEM[6])), /hierarquia-e-cartoes\.md sumiu/],
    ["sem manifesto", (c) => rmSync(c.manifesto), /manifesto/],
    ["outra ordem", (c) => writeFileSync(c.manifesto, `${linhasDe(c).reverse().join("\n")}\n`), /outra ordem ou outra lista/],
    ["outra lista", (c) => writeFileSync(c.manifesto, `${linhasDe(c).slice(1).join("\n")}\n`), /outra ordem ou outra lista/],
  ])("B-7 reprova e diz qual: %s", (_nome, muda, diz) => {
    const c = cena();
    muda(c);
    const r = c.roda();
    reprova(r);
    expect(r.tudo).toMatch(diz);
  });

  test("B-8 --leitura lista a ordem e sempre sai 0", () => {
    const c = cena();
    const bom = c.roda(["--leitura"]);
    ORDEM.forEach((arquivo, i) => expect(bom.saida).toContain(`${i + 1}. ${arquivo} [ok]`));
    expect(bom.saida).toContain("8. a spec da tarefa");
    expect(bom.saida).toMatch(/só as da tarefa/);
    expect(bom.saida).not.toContain("ATENÇÃO");
    expect(bom.codigo).toBe(0);

    escreve(join(c.clone, "CLAUDE.md"), "outro\n");
    rmSync(join(c.clone, "AGENTS.md"));
    const ruim = c.roda(["--leitura"]);
    expect(ruim.saida).toContain("AGENTS.md [FALTA]");
    expect(ruim.saida).toContain("CLAUDE.md [MUDOU]");
    expect(ruim.saida).toContain("ATENÇÃO");
    expect(ruim.codigo).toBe(0);
  });

  test("B-1 sem FACTORY_DIR, com a skill dentro de ~/fabrica-uso: confere essa cópia", () => {
    const c = cena();
    instalaEm(c, join(c.casa, "fabrica-uso"));
    const r = c.roda([], { FACTORY_DIR: "" });
    expect(r.tudo).not.toMatch(/falta:/);
    expect(r.saida).toContain("ok: Factory na versão 2.10.0");
    expect(r.codigo).toBe(0);
  });

  test("B-1 sem FACTORY_DIR, com ~/fabrica-uso ali mas a skill em ~/fabrica: confere ~/fabrica", () => {
    const c = cena();
    instalaEm(c, join(c.casa, "fabrica"));
    escreve(join(c.casa, "fabrica-uso", "VERSION"), "2.9.0\n");
    const r = c.roda([], { FACTORY_DIR: "" });
    expect(r.tudo).not.toMatch(/falta:/);
    expect(r.saida).toContain("ok: Factory na versão 2.10.0");
    expect(r.codigo).toBe(0);
  });

  test("B-1 com FACTORY_DIR, a skill em ~/fabrica-uso não manda: vale a pasta dada", () => {
    const c = cena();
    instalaEm(c, join(c.casa, "fabrica-uso"));
    const r = c.roda([], { FACTORY_DIR: join(c.casa, "outra") });
    expect(r.tudo).toContain(join(c.casa, "outra", "VERSION"));
    expect(r.codigo).toBe(1);
  });

  test("B-2 sem orca: aviso com o que não funciona, PRONTO e saída 0", () => {
    const c = cena();
    rmSync(join(c.bin, "orca"));
    const r = c.roda();
    expect(r.tudo).not.toMatch(/falta:/);
    expect(r.tudo).toMatch(/^aviso: .*quadro de tarefas.*WORKERS.*bots/m);
    expect(r.saida.trimEnd().endsWith("\nPRONTO")).toBe(true);
    expect(r.codigo).toBe(0);
  });

  test.each<Record<string, string>>([
    { SYSTEMCTL_SAIDA: "1" },
    { SYSTEMCTL_SAIDA: "1", SERVICOS_SAIDA: "1" },
  ])("B-3 sem systemd de usuário: aviso dos dois serviços e saída 0 (%o)", (env) => {
    const r = cena().roda([], env);
    expect(r.tudo).not.toMatch(/falta:/);
    expect(r.tudo).toMatch(/^aviso: .*factory-vigia.*factory-para-worker/m);
    expect(r.saida.trimEnd().endsWith("\nPRONTO")).toBe(true);
    expect(r.codigo).toBe(0);
  });

  test("B-3 sem o programa systemctl: também aviso e saída 0", () => {
    const c = cena();
    rmSync(join(c.bin, "systemctl"));
    const r = c.roda();
    expect(r.tudo).toMatch(/^aviso: .*factory-vigia.*factory-para-worker/m);
    expect(r.codigo).toBe(0);
  });

  test("B-4 --leitura com gancho de trava para arquivo sumido: ATENÇÃO com o caminho e saída 0", () => {
    const c = cena();
    const sumido = join(c.base, "sumido", "bin");
    c.ganchos(sumido);
    const r = c.roda(["--leitura"]);
    expect(r.saida).toContain("ATENÇÃO");
    expect(r.saida).toContain(join(sumido, "so_especialista.py"));
    expect(r.codigo).toBe(0);
  });

  test("B-4 --leitura sem settings.json: mostra a ordem, sem ATENÇÃO, e sai 0", () => {
    const c = cena();
    rmSync(join(c.casa, ".claude", "settings.json"));
    const r = c.roda(["--leitura"]);
    expect(r.saida).toContain("1. AGENTS.md [ok]");
    expect(r.saida).not.toContain("ATENÇÃO");
    expect(r.codigo).toBe(0);
  });

  test("B-5 clone da Factory com origin/main mais nova que o kit: falta com as duas versões e saída 1", () => {
    const c = cena();
    const visivel = cloneComOrigem(join(c.base, "visivel"), "2.11.0", c.base);
    const r = c.roda([], { FACTORY_ORIGEM: visivel });
    expect(r.tudo).toMatch(/^falta: .*2\.10\.0.*2\.11\.0/m);
    expect(r.codigo).toBe(1);
  });

  test("B-5 o clone em ~/fabrica com .git também conta, sem FACTORY_ORIGEM", () => {
    const c = cena();
    cloneComOrigem(join(c.casa, "fabrica"), "2.11.0", c.base);
    const r = c.roda();
    expect(r.tudo).toMatch(/^falta: .*2\.11\.0/m);
    expect(r.codigo).toBe(1);
  });

  test.each<[string, (base: string) => string]>([
    ["sem origin/main", (base) => cloneComOrigem(join(base, "sem-origem"), null, base)],
    ["origin/main igual ao kit", (base) => cloneComOrigem(join(base, "igual"), "2.10.0", base)],
    ["pasta sem .git", (base) => {
      escreve(join(base, "solta", "VERSION"), "2.11.0\n");
      return join(base, "solta");
    }],
  ])("B-5 não reclama: %s", (_nome, faz) => {
    const c = cena();
    const r = c.roda([], { FACTORY_ORIGEM: faz(c.base) });
    expect(r.tudo).not.toMatch(/falta:/);
    expect(r.codigo).toBe(0);
  });
});

describe("factory-toolkit/confere.sh: catálogo de skills por papel (B-4 a B-6)", () => {
  const catalogo = (c: Cena, obj: unknown) => escreve(join(c.clone, "factory-toolkit", "config", "skills-por-papel.json"), JSON.stringify(obj));
  const kitX = { nome: "kit-x", descricao: "Skill do kit inventada.", origem: "kit", como: "factory-toolkit/skills/kit-x/SKILL.md" };
  const comKitX = (c: Cena) => {
    catalogo(c, { versao: 1, papeis: [{ papel: "worker", descricao: "Executa.", skills: ["kit-x"] }], skills: [kitX] });
    escreve(join(c.clone, "factory-toolkit", "skills", "kit-x", "SKILL.md"), "kit-x inventado\n");
  };

  test("B-4 skill do kit fora do destino, que não é clone Git: falta com o nome e saída 1", () => {
    const c = cena();
    comKitX(c);
    const r = c.roda();
    reprova(r);
    expect(r.tudo).toMatch(/^falta: skills do kit que não estão em .* \(rode o instala\.sh\): kit-x$/m);
  });

  test("B-4 com o destino sendo clone Git: aviso com o nome e saída 0", () => {
    const c = cena();
    comKitX(c);
    mkdirSync(join(c.factory, ".git"));
    const r = c.roda();
    expect(r.tudo).toMatch(/^aviso: skills do kit que não estão em .*, que é um clone Git \(rode o instala\.sh\): kit-x$/m);
    expect(r.tudo).not.toMatch(/^falta: /m);
    expect(r.codigo).toBe(0);
  });

  test("B-5 skills de outra origem sem SKILL.md: um aviso por instrução, com os nomes, saída 0", () => {
    const c = cena();
    catalogo(c, {
      versao: 1,
      papeis: [{ papel: "coordenador", descricao: "Abre a tarefa.", skills: ["factory", "sa", "sb", "sc"] }],
      skills: [
        SKILL_FACTORY,
        { nome: "sa", descricao: "Skill inventada.", origem: "terceiro", como: "instale X" },
        { nome: "sb", descricao: "Skill inventada.", origem: "terceiro", como: "instale X" },
        { nome: "sc", descricao: "Skill inventada.", origem: "terceiro", como: "instale Y" },
      ],
    });
    const r = c.roda();
    expect(r.tudo).toMatch(/^aviso: sem SKILL\.md em ~\/\.claude\/skills \(instalar com instale X\): sa, sb$/m);
    expect(r.tudo).toMatch(/^aviso: sem SKILL\.md em ~\/\.claude\/skills \(instalar com instale Y\): sc$/m);
    expect(r.tudo.match(/instalar com instale X/g)).toHaveLength(1);
    expect(r.codigo).toBe(0);
  });

  test("B-6 pasta com SKILL.md fora do catálogo: aviso com o nome, saída 0", () => {
    const c = cena();
    escreve(join(c.casa, ".claude", "skills", "esquecida", "SKILL.md"), "inventado\n");
    const r = c.roda();
    expect(r.tudo).toMatch(/^aviso: a pasta esquecida em ~\/\.claude\/skills tem SKILL\.md e não está no catálogo$/m);
    expect(r.codigo).toBe(0);
  });

  test("B-6 a pasta do atalho (fabrica) conta como a skill atalho-fabrica do kit", () => {
    const c = cena();
    catalogo(c, {
      versao: 1,
      papeis: [{ papel: "coordenador", descricao: "Abre a tarefa.", skills: ["atalho-fabrica", "factory"] }],
      skills: [{ nome: "atalho-fabrica", descricao: "Atalho inventado.", origem: "kit", como: "factory-toolkit/skills/atalho-fabrica/SKILL.md" }, SKILL_FACTORY],
    });
    escreve(join(c.clone, "factory-toolkit", "skills", "atalho-fabrica", "SKILL.md"), "atalho inventado\n");
    escreve(join(c.factory, "skills", "atalho-fabrica", "SKILL.md"), "atalho inventado\n");
    symlinkSync(join(c.factory, "skills", "atalho-fabrica"), join(c.casa, ".claude", "skills", "fabrica"));
    const r = c.roda();
    expect(r.tudo).not.toMatch(/a pasta fabrica/);
    expect(r.codigo).toBe(0);
  });
});

describe("factory-toolkit/confere.sh: skills de especialista e de .agents/skills (SK-CONF)", () => {
  const casaSkills = (c: Cena) => join(c.casa, ".claude", "skills");
  /** Skill inventada numa pasta da Factory de destino: `pasta` é "skills/especialistas" ou ".agents/skills". */
  const naFactory = (c: Cena, pasta: string, nome: string) => escreve(join(c.factory, pasta, nome, "SKILL.md"), `${nome} inventado\n`);
  const linhas = (r: ReturnType<Cena["roda"]>) => r.tudo.split("\n");

  test("SK-CONF B-1 especialista sem link em ~/.claude/skills reprova e diz o nome", () => {
    const c = cena();
    naFactory(c, "skills/especialistas", "dev-x");
    const r = c.roda();
    reprova(r);
    expect(linhas(r)).toContain(`falta: skill dev-x em ${casaSkills(c)}`);
  });

  test("SK-CONF B-1 skill de .agents/skills sem link reprova e diz o nome", () => {
    const c = cena();
    naFactory(c, ".agents/skills", "dev-y");
    const r = c.roda();
    reprova(r);
    expect(linhas(r)).toContain(`falta: skill dev-y em ${casaSkills(c)}`);
  });

  test("SK-CONF legado: instalação antiga, sem especialista ligado, diz cada skill que falta", () => {
    const c = cena();
    naFactory(c, "skills/especialistas", "dev-x");
    naFactory(c, "skills/especialistas", "dev-z");
    naFactory(c, ".agents/skills", "dev-y");
    const r = c.roda();
    reprova(r);
    expect(linhas(r)).toEqual(
      expect.arrayContaining([`falta: skill dev-x em ${casaSkills(c)}`, `falta: skill dev-y em ${casaSkills(c)}`, `falta: skill dev-z em ${casaSkills(c)}`]),
    );
  });

  test("SK-CONF B-1 pasta sem SKILL.md em skills/especialistas não é skill e não reprova", () => {
    const c = cena();
    escreve(join(c.factory, "skills", "especialistas", "notas", "notas.md"), "sem SKILL.md\n");
    const r = c.roda();
    expect(r.tudo).not.toMatch(/^falta: /m);
    expect(r.codigo).toBe(0);
  });

  test("SK-CONF real: com as skills do kit ligadas no destino, a conferência diz PRONTO", () => {
    const c = cena();
    naFactory(c, "skills/especialistas", "dev-x");
    naFactory(c, ".agents/skills", "dev-y");
    symlinkSync(join(c.factory, "skills", "especialistas", "dev-x"), join(casaSkills(c), "dev-x"));
    symlinkSync(join(c.factory, ".agents", "skills", "dev-y"), join(casaSkills(c), "dev-y"));
    const r = c.roda();
    expect(r.tudo).not.toMatch(/^falta: /m);
    expect(r.saida).toContain("ok: skills ligadas");
    expect(r.saida.trimEnd().endsWith("\nPRONTO")).toBe(true);
    expect(r.codigo).toBe(0);
  });

  test.each<[string, (c: Cena) => void]>([
    ["pasta própria com SKILL.md", (c) => escreve(join(casaSkills(c), "dev-x", "SKILL.md"), "dev-x, a minha\n")],
    [
      "link para outra skill com SKILL.md",
      (c) => {
        escreve(join(c.base, "minhas", "dev-x", "SKILL.md"), "dev-x, a minha\n");
        symlinkSync(join(c.base, "minhas", "dev-x"), join(casaSkills(c), "dev-x"));
      },
    ],
  ])("SK-CONF B-2 colisão com %s só avisa e sai 0", (_nome, faz) => {
    const c = cena();
    naFactory(c, "skills/especialistas", "dev-x");
    faz(c);
    const r = c.roda();
    expect(r.tudo).not.toMatch(/^falta: /m);
    expect(linhas(r).some((l) => l.startsWith(`aviso: skill dev-x em ${casaSkills(c)} é outra`))).toBe(true);
    expect(r.saida).toContain("ok: skills ligadas");
    expect(r.codigo).toBe(0);
  });
});
