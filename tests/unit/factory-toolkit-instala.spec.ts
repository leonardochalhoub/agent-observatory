import { execFileSync, spawnSync } from "node:child_process";
import { chmodSync, copyFileSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, readlinkSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join, relative } from "node:path";
import { afterEach, describe, expect, test, vi } from "vitest";
import { REPO } from "./helpers";

// Os instala.sh rodam com HOME temporário e ambiente montado do zero. A única leitura fora disso é o B-6:
// `git show origin/main:VERSION` no clone da Factory (FACTORY_ORIGEM ou ~/fabrica), sem fetch.
const KIT_REAL = join(REPO, "factory-toolkit");
const temporarios: string[] = [];

afterEach(() => {
  for (const pasta of temporarios.splice(0)) rmSync(pasta, { recursive: true, force: true });
});

function temporario(): string {
  const pasta = mkdtempSync(join(tmpdir(), "factory-instala-"));
  temporarios.push(pasta);
  return pasta;
}

/** Kit mínimo: o instala.sh de verdade, VERSION (se não for null), um confere.sh que anota como foi chamado, um servicos.py falso e uma skill inventada. */
function kit(raiz: string, versao: string | null, marca: string): string {
  const pasta = join(raiz, "kit");
  mkdirSync(join(pasta, "bin"), { recursive: true });
  mkdirSync(join(pasta, "skills", "skill-inventada"), { recursive: true });
  copyFileSync(join(KIT_REAL, "instala.sh"), join(pasta, "instala.sh"));
  chmodSync(join(pasta, "instala.sh"), 0o755);
  if (versao !== null) writeFileSync(join(pasta, "VERSION"), `${versao}\n`);
  writeFileSync(join(pasta, "confere.sh"), `printf '%s|%s\\n' "$0" "$FACTORY_DIR" > '${marca}'\n`);
  writeFileSync(join(pasta, "bin", "servicos.py"), "# falso: não toca no systemd\n");
  writeFileSync(join(pasta, "skills", "skill-inventada", "SKILL.md"), "---\nname: skill-inventada\n---\n");
  return pasta;
}

/** Skill inventada numa pasta do kit, em `nivel` (ex.: ["skills", "especialistas"]): pasta com SKILL.md. */
function skillNova(pasta: string, nivel: string[], nome: string): void {
  const dir = join(pasta, ...nivel, nome);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "SKILL.md"), `---\nname: ${nome}\n---\n`);
}

/** Ambiente montado do zero: só PATH, o HOME temporário e o que o teste pede. */
function ambiente(casa: string, extra: Record<string, string> = {}): Record<string, string> {
  return { PATH: process.env.PATH ?? "", HOME: casa, FACTORY_SEM_TRAVAS: "1", ...extra };
}

function instala(pasta: string, env: Record<string, string>) {
  // O tipo do Next exige NODE_ENV; o instala.sh recebe este env sem ele, de propósito. Se o tipo deixar de exigir, tire o cast.
  const r = spawnSync("bash", [join(pasta, "instala.sh")], { encoding: "utf8", env: env as unknown as NodeJS.ProcessEnv, timeout: 60_000 });
  return { codigo: r.status, saida: r.stdout, erro: r.stderr, tudo: `${r.stdout}${r.stderr}` };
}

/** Retrato de tudo sob a raiz: caminho, tipo e conteúdo (ou alvo do link). Igual antes e depois = nada mudou. */
function retrato(raiz: string): string[] {
  const linhas: string[] = [];
  const anda = (pasta: string) => {
    for (const nome of readdirSync(pasta).sort()) {
      const caminho = join(pasta, nome);
      const rel = relative(raiz, caminho);
      const info = lstatSync(caminho);
      if (info.isSymbolicLink()) {
        linhas.push(`${rel} -> ${readlinkSync(caminho)}`);
      } else if (info.isDirectory()) {
        linhas.push(`${rel}/`);
        anda(caminho);
      } else {
        linhas.push(`${rel} = ${readFileSync(caminho, "utf8")}`);
      }
    }
  };
  anda(raiz);
  return linhas;
}

/** Clone da Factory visível: FACTORY_ORIGEM, ou ~/fabrica com .git. Sem ele, null. */
function cloneVisivel(): string | null {
  const candidato = process.env.FACTORY_ORIGEM || join(homedir(), "fabrica");
  return existsSync(join(candidato, ".git")) ? candidato : null;
}

/** VERSION de origin/main do clone, só leitura; null se o clone não tem origin/main. */
function versaoPublicada(clone: string): string | null {
  try {
    return execFileSync("git", ["show", "origin/main:VERSION"], { cwd: clone, encoding: "utf8", stdio: "pipe" }).trim();
  } catch {
    return null;
  }
}

/** Negativo se a < b, zero se igual, positivo se a > b; compara número a número (2.10.0 > 2.9.0). */
function comparaVersoes(a: string, b: string): number {
  const pa = a.split(".").map(Number);
  const pb = b.split(".").map(Number);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d !== 0) return d;
  }
  return 0;
}

/** Avisa, não reprova, se o kit estiver atrás da VERSION de origin/main do clone: quem reprova é o confere.sh. */
function avisaSeAtras(versaoKit: string, clone: string): boolean {
  const publicada = versaoPublicada(clone);
  if (publicada === null || comparaVersoes(versaoKit, publicada) >= 0) return false;
  console.warn(`aviso: o kit está na versão ${versaoKit}; origin/main do clone da Factory tem ${publicada} (atualize o kit; o confere.sh reprova)`);
  return true;
}

/** Clone inventado: um commit com VERSION, e origin/main apontando para ele (sem rede). */
function fabricaInventada(versao: string): string {
  const clone = join(temporario(), "fabrica");
  mkdirSync(clone, { recursive: true });
  writeFileSync(join(clone, "VERSION"), `${versao}\n`);
  const git = (...args: string[]) => execFileSync("git", args, { cwd: clone, encoding: "utf8", stdio: "pipe" });
  git("init", "-q");
  git("add", "VERSION");
  git("-c", "user.email=fixture@example.invalid", "-c", "user.name=Fixture", "-c", "commit.gpgsign=false", "commit", "-qm", "fabrica inventada");
  git("update-ref", "refs/remotes/origin/main", "HEAD");
  return clone;
}

describe("factory-toolkit/instala.sh", () => {
  test("B-1 destino com .git (pasta ou arquivo): sai 2, diz que é clone Git e nada muda", () => {
    const cenas: [string, (destino: string) => void][] = [
      ["pasta", (destino) => execFileSync("git", ["init", "-q"], { cwd: destino, stdio: "pipe" })],
      ["arquivo", (destino) => writeFileSync(join(destino, ".git"), "gitdir: /inventado/worktree\n")],
    ];
    for (const [nome, cria] of cenas) {
      const raiz = temporario();
      const pasta = kit(raiz, "2.9.0", join(raiz, "marca"));
      const casa = join(raiz, "home");
      const destino = join(raiz, "destino");
      mkdirSync(casa);
      mkdirSync(destino);
      cria(destino);
      const antes = retrato(raiz);
      const r = instala(pasta, ambiente(casa, { FACTORY_DIR: destino }));
      expect(r.codigo, `${nome}: ${r.tudo}`).toBe(2);
      expect(r.erro, nome).toMatch(/clone Git/);
      expect(retrato(raiz), nome).toEqual(antes);
    }
  });

  test("B-1 sem FACTORY_DIR o destino é $HOME/fabrica: clone lá também recusa", () => {
    const raiz = temporario();
    const pasta = kit(raiz, "2.9.0", join(raiz, "marca"));
    const casa = join(raiz, "home");
    mkdirSync(join(casa, "fabrica", ".git"), { recursive: true });
    const antes = retrato(raiz);
    const r = instala(pasta, ambiente(casa));
    expect(r.codigo, r.tudo).toBe(2);
    expect(r.erro).toMatch(/clone Git/);
    expect(retrato(raiz)).toEqual(antes);
  });

  test("B-2 destino com VERSION maior (2.10.0 > 2.9.0): sai 2, diz as duas versões e nada muda", () => {
    const raiz = temporario();
    const pasta = kit(raiz, "2.9.0", join(raiz, "marca"));
    const casa = join(raiz, "home");
    const destino = join(raiz, "destino");
    mkdirSync(casa);
    mkdirSync(destino);
    writeFileSync(join(destino, "VERSION"), "2.10.0\n");
    const antes = retrato(raiz);
    const r = instala(pasta, ambiente(casa, { FACTORY_DIR: destino }));
    expect(r.codigo, r.tudo).toBe(2);
    expect(r.erro).toContain("2.10.0");
    expect(r.erro).toContain("2.9.0");
    expect(retrato(raiz)).toEqual(antes);
  });

  test.each<[string, (destino: string) => void]>([
    ["ausente", () => {}],
    ["vazio", (destino) => mkdirSync(destino)],
    ["sem VERSION (instalação antiga)", (destino) => {
      mkdirSync(destino);
      writeFileSync(join(destino, "antigo.txt"), "antiga\n");
    }],
    ["igual (2.10.0)", (destino) => {
      mkdirSync(destino);
      writeFileSync(join(destino, "VERSION"), "2.10.0\n");
    }],
  ])("B-3 destino %s: instala como hoje", (nome, prepara) => {
    const raiz = temporario();
    const pasta = kit(raiz, "2.10.0", join(raiz, "marca"));
    const casa = join(raiz, "home");
    const destino = join(raiz, "destino");
    mkdirSync(casa);
    prepara(destino);
    const r = instala(pasta, ambiente(casa, { FACTORY_DIR: destino }));
    expect(r.codigo, `${nome}: ${r.tudo}`).toBe(0);
    expect(readFileSync(join(destino, "VERSION"), "utf8"), nome).toBe("2.10.0\n");
    expect(readFileSync(join(destino, "instala.sh"), "utf8"), nome).toBe(readFileSync(join(pasta, "instala.sh"), "utf8"));
    expect(existsSync(join(casa, ".claude", "skills", "skill-inventada", "SKILL.md")), nome).toBe(true);
    expect(r.saida, nome).toContain("Factory instalada em");
  });

  test("B-3 destino com versão menor (2.9.0 < 2.10.0): a VERSION antiga vai para a cópia com data antes; o que só existe no destino fica", () => {
    const raiz = temporario();
    const pasta = kit(raiz, "2.10.0", join(raiz, "marca"));
    const casa = join(raiz, "home");
    const destino = join(raiz, "destino");
    mkdirSync(casa);
    mkdirSync(destino);
    writeFileSync(join(destino, "VERSION"), "2.9.0\n");
    writeFileSync(join(destino, "antigo.txt"), "fica\n");
    const r = instala(pasta, ambiente(casa, { FACTORY_DIR: destino }));
    expect(r.codigo, r.tudo).toBe(0);
    expect(readFileSync(join(destino, "VERSION"), "utf8")).toBe("2.10.0\n");
    expect(readFileSync(join(destino, "antigo.txt"), "utf8")).toBe("fica\n");
    const real = realpathSync(raiz);
    const copia = readdirSync(real).find((nome) => nome.startsWith("destino.antes-"));
    expect(copia, "cópia com data antes").toBeDefined();
    expect(readFileSync(join(real, copia ?? "", "kit", "VERSION"), "utf8")).toBe("2.9.0\n");
  });

  test.each<[string, string | null]>([
    ["sem VERSION", null],
    ["VERSION sem x.y.z", "versão dois"],
  ])("B-4 kit %s: sai 1 e nada muda", (nome, versao) => {
    const raiz = temporario();
    const pasta = kit(raiz, versao, join(raiz, "marca"));
    const casa = join(raiz, "home");
    const destino = join(raiz, "destino");
    mkdirSync(casa);
    mkdirSync(destino);
    writeFileSync(join(destino, "antigo.txt"), "fica\n");
    const antes = retrato(raiz);
    const r = instala(pasta, ambiente(casa, { FACTORY_DIR: destino }));
    expect(r.codigo, nome).toBe(1);
    expect(r.erro, nome).toMatch(/VERSION/);
    expect(retrato(raiz), nome).toEqual(antes);
  });

  test("B-5 sem FACTORY_SEM_CONFERE roda o confere do kit com FACTORY_DIR no destino; com a variável, não roda", () => {
    const raiz = temporario();
    const marca = join(raiz, "marca");
    const pasta = kit(raiz, "2.10.0", marca);
    const casa = join(raiz, "home");
    const destino = join(raiz, "destino");
    mkdirSync(casa);
    const roda = instala(pasta, ambiente(casa, { FACTORY_DIR: destino }));
    expect(roda.codigo, roda.tudo).toBe(0);
    expect(readFileSync(marca, "utf8")).toBe(`${realpathSync(pasta)}/confere.sh|${realpathSync(destino)}\n`);

    rmSync(marca);
    const pula = instala(pasta, ambiente(casa, { FACTORY_DIR: destino, FACTORY_SEM_CONFERE: "1" }));
    expect(pula.codigo, pula.tudo).toBe(0);
    expect(existsSync(marca)).toBe(false);
  });

  test("SK-LIGA B-1 skills de skills/especialistas e de .agents/skills ficam ligadas em ~/.claude/skills; pasta sem SKILL.md não vira link", () => {
    const raiz = temporario();
    const pasta = kit(raiz, "2.10.0", join(raiz, "marca"));
    skillNova(pasta, ["skills", "especialistas"], "vigia");
    skillNova(pasta, [".agents", "skills"], "idea-to-brd");
    mkdirSync(join(pasta, "skills", "especialistas", "sem-skill-md"), { recursive: true });
    writeFileSync(join(pasta, "skills", "especialistas", "sem-skill-md", "notas.md"), "sem SKILL.md\n");
    const casa = join(raiz, "home");
    const destino = join(raiz, "destino");
    mkdirSync(casa);
    const r = instala(pasta, ambiente(casa, { FACTORY_DIR: destino }));
    expect(r.codigo, r.tudo).toBe(0);
    const real = realpathSync(destino);
    const skills = join(casa, ".claude", "skills");
    expect(readlinkSync(join(skills, "vigia"))).toBe(join(real, "skills", "especialistas", "vigia"));
    expect(readlinkSync(join(skills, "idea-to-brd"))).toBe(join(real, ".agents", "skills", "idea-to-brd"));
    expect(existsSync(join(skills, "vigia", "SKILL.md"))).toBe(true);
    expect(existsSync(join(skills, "sem-skill-md"))).toBe(false);
  });

  test("SK-LIGA B-2 pasta própria e link de fora do kit, com nome de skill nova, não são trocados; o aviso diz o nome", () => {
    const raiz = temporario();
    const pasta = kit(raiz, "2.10.0", join(raiz, "marca"));
    skillNova(pasta, ["skills", "especialistas"], "vigia");
    skillNova(pasta, [".agents", "skills"], "idea-to-brd");
    const casa = join(raiz, "home");
    const skills = join(casa, ".claude", "skills");
    const destino = join(raiz, "destino");
    mkdirSync(join(skills, "vigia"), { recursive: true });
    writeFileSync(join(skills, "vigia", "SKILL.md"), "---\nname: vigia-minha\n---\n");
    const outra = join(raiz, "minhas", "idea-to-brd");
    mkdirSync(outra, { recursive: true });
    symlinkSync(outra, join(skills, "idea-to-brd"));
    const r = instala(pasta, ambiente(casa, { FACTORY_DIR: destino }));
    expect(r.codigo, r.tudo).toBe(0);
    expect(lstatSync(join(skills, "vigia")).isDirectory(), "pasta própria").toBe(true);
    expect(readFileSync(join(skills, "vigia", "SKILL.md"), "utf8")).toBe("---\nname: vigia-minha\n---\n");
    expect(readlinkSync(join(skills, "idea-to-brd")), "link de fora").toBe(outra);
    expect(r.erro).toMatch(/aviso[^\n]*\bvigia\b/);
    expect(r.erro).toMatch(/aviso[^\n]*\bidea-to-brd\b/);
  });

  test("SK-LIGA B-3 rodar de novo com as skills novas já ligadas não muda nada", () => {
    const raiz = temporario();
    const pasta = kit(raiz, "2.10.0", join(raiz, "marca"));
    skillNova(pasta, ["skills", "especialistas"], "vigia");
    skillNova(pasta, [".agents", "skills"], "idea-to-brd");
    const casa = join(raiz, "home");
    const destino = join(raiz, "destino");
    mkdirSync(casa);
    const env = ambiente(casa, { FACTORY_DIR: destino });
    const primeira = instala(pasta, env);
    expect(primeira.codigo, primeira.tudo).toBe(0);
    const antes = retrato(raiz);
    const segunda = instala(pasta, env);
    expect(segunda.codigo, segunda.tudo).toBe(0);
    expect(retrato(raiz)).toEqual(antes);
  });

  test("SK-LIGA legado: instalação antiga, com .agents como link e as de primeiro nível já ligadas, ganha os links das skills novas", () => {
    const raiz = temporario();
    const pasta = kit(raiz, "2.10.0", join(raiz, "marca"));
    skillNova(pasta, ["skills", "especialistas"], "vigia");
    skillNova(pasta, [".agents", "skills"], "idea-to-brd");
    const casa = join(raiz, "home");
    const skills = join(casa, ".claude", "skills");
    const destino = join(raiz, "destino");
    mkdirSync(casa);
    mkdirSync(join(destino, "skills", "skill-inventada"), { recursive: true });
    writeFileSync(join(destino, "skills", "skill-inventada", "SKILL.md"), "---\nname: skill-inventada\n---\n");
    writeFileSync(join(destino, "VERSION"), "2.9.0\n");
    symlinkSync(join(destino, "ferramentas", "cvg"), join(destino, ".agents"));
    mkdirSync(skills, { recursive: true });
    symlinkSync(join(destino, "skills", "skill-inventada"), join(skills, "skill-inventada"));
    const r = instala(pasta, ambiente(casa, { FACTORY_DIR: destino }));
    expect(r.codigo, r.tudo).toBe(0);
    const real = realpathSync(destino);
    expect(readlinkSync(join(skills, "vigia"))).toBe(join(real, "skills", "especialistas", "vigia"));
    expect(readlinkSync(join(skills, "idea-to-brd"))).toBe(join(real, ".agents", "skills", "idea-to-brd"));
    expect(existsSync(join(skills, "skill-inventada", "SKILL.md"))).toBe(true);
  });

  test("B-6 ORIGEM.md diz a mesma versão que VERSION", () => {
    const versao = readFileSync(join(KIT_REAL, "VERSION"), "utf8").trim();
    const origem = readFileSync(join(KIT_REAL, "ORIGEM.md"), "utf8");
    expect(origem.match(/Kit completo \(Factory (\d+(?:\.\d+)*)\)/)?.[1]).toBe(versao);
  });

  test("B-6 com Factory inventada: kit atrasado avisa com as duas versões; kit igual ou mais novo não avisa; sem origin/main não avisa", () => {
    const publicada = fabricaInventada("2.10.0");
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      expect(avisaSeAtras("2.9.0", publicada)).toBe(true);
      expect(warn).toHaveBeenCalledWith(expect.stringMatching(/2\.9\.0.*2\.10\.0/));
      warn.mockClear();
      expect(avisaSeAtras("2.10.0", publicada)).toBe(false);
      expect(avisaSeAtras("2.11.0", publicada)).toBe(false);
      expect(avisaSeAtras("2.9.0", temporario())).toBe(false);
      expect(warn).not.toHaveBeenCalled();
    } finally {
      warn.mockRestore();
    }
  });

  const clone = cloneVisivel();
  test.skipIf(clone === null)(
    clone === null
      ? "B-6 kit em relação a origin/main do clone da Factory (pulado: sem clone da Factory visível, em FACTORY_ORIGEM ou em ~/fabrica com .git)"
      : "B-6 kit em relação a origin/main do clone da Factory: avisa se estiver atrás e nunca reprova",
    () => {
      const versao = readFileSync(join(KIT_REAL, "VERSION"), "utf8").trim();
      const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
      try {
        const atras = avisaSeAtras(versao, clone as string);
        expect(warn).toHaveBeenCalledTimes(atras ? 1 : 0);
      } finally {
        warn.mockRestore();
      }
    },
  );
});
