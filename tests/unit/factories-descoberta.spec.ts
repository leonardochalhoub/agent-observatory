// Descoberta de factories pela varredura das raízes (OBS_FACTORY_ROOTS ou o 2º parâmetro de lerDeclaracao).
// Fixtures com git de verdade; nomes inventados.
import { execFileSync } from "node:child_process";
import { mkdirSync, realpathSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { afterEach, expect, test, vi } from "vitest";
import { lerDeclaracao } from "../../src/server/factories";
import { tmp } from "./helpers";

afterEach(() => {
  vi.unstubAllEnvs();
});

const RUNS = '{"task_id":"T-20261231-fake","state":"DONE"}\n';
const yaml = (id: string, nome: string, resumo = "Um resumo.") => `id: ${id}\nnome: ${nome}\nresumo: ${resumo}\n`;

const git = (cwd: string, ...args: string[]): string =>
  execFileSync("git", ["-c", "user.email=t@t", "-c", "user.name=t", "-c", "commit.gpgsign=false", ...args], { cwd, encoding: "utf8", stdio: "pipe" });

/** Grava arquivos (caminho relativo → texto) dentro de `raiz`, criando as pastas. */
function escreve(raiz: string, arquivos: Record<string, string>): void {
  for (const [rel, texto] of Object.entries(arquivos)) {
    mkdirSync(dirname(join(raiz, rel)), { recursive: true });
    writeFileSync(join(raiz, rel), texto);
  }
}

/** Pasta git sem remoto, com um commit que traz `arquivos`. */
function repo(pasta: string, arquivos: Record<string, string>): string {
  escreve(pasta, arquivos);
  git(pasta, "init", "-q");
  git(pasta, "add", "-A");
  git(pasta, "commit", "-qm", "i");
  return pasta;
}

/** Mais um commit na pasta git, com `arquivos` gravados antes. */
function commitMais(pasta: string, arquivos: Record<string, string>): void {
  escreve(pasta, arquivos);
  git(pasta, "add", "-A");
  git(pasta, "commit", "-qm", "mais");
}

/** A lista central (`factories.yaml`) em `dir`; vazia por padrão, para o teste ver só a varredura. */
function arquivoCentral(dir: string, texto = "[]\n"): string {
  const caminho = join(dir, "factories.yaml");
  writeFileSync(caminho, texto);
  return caminho;
}

test("DESC-1 a varredura alcança 3 níveis abaixo da raiz; pasta oculta e node_modules ficam de fora", () => {
  const dir = realpathSync(tmp());
  const raiz = join(dir, "raiz");
  escreve(raiz, {
    "nivel-um/factory/factory.yaml": yaml("nivel-um", "Nivel Um"),
    "a/b/c/factory/factory.yaml": yaml("nivel-tres", "Nivel Tres"), // 3 níveis: entra
    "p/q/r/s/factory/factory.yaml": yaml("nivel-quatro", "Nivel Quatro"), // 4 níveis: fica de fora
    ".oculta/factory/factory.yaml": yaml("oculta", "Oculta"),
    "node_modules/pacote/factory/factory.yaml": yaml("pacote", "Pacote"),
  });
  const { declaradas, avisos } = lerDeclaracao(arquivoCentral(dir), [raiz]);
  expect(avisos).toEqual([]);
  expect(declaradas.map((d) => d.id)).toEqual(["nivel-tres", "nivel-um"]);
});

test("DESC-2 factory/factory.yaml declara a factory (id, nome, resumo); git sem remoto conta, e repos leva o nome da pasta", () => {
  const dir = realpathSync(tmp());
  const raiz = join(dir, "raiz");
  repo(join(raiz, "loja-aurora"), { "factory/factory.yaml": yaml("loja-aurora", "Loja Aurora", "A loja."), "factory/runs.jsonl": RUNS });
  const { declaradas, avisos } = lerDeclaracao(arquivoCentral(dir), [raiz]);
  expect(avisos).toEqual([]);
  expect(declaradas).toEqual([{ id: "loja-aurora", nome: "Loja Aurora", resumo: "A loja.", repos: ["loja-aurora"] }]);
});

test("DESC-3 sem factory.yaml, a factory é o slug da pasta; pasta sem git ou git sem commit só conta com factory.yaml", () => {
  const dir = realpathSync(tmp());
  const raiz = join(dir, "raiz");
  repo(join(raiz, "Padaria Sol"), { "factory/runs.jsonl": RUNS });
  escreve(raiz, {
    "sem-git/factory/runs.jsonl": RUNS, // fora: sem git e sem factory.yaml
    "cafe-antigo/factory/factory.yaml": yaml("cafe-antigo", "Cafe Antigo"), // entra: sem git, com factory.yaml
    "git-vazio/factory/runs.jsonl": RUNS, // fora: git sem commit e sem factory.yaml
    "bolos-novos/factory/factory.yaml": yaml("bolos-novos", "Bolos Novos"), // entra: git sem commit, com factory.yaml
  });
  git(join(raiz, "git-vazio"), "init", "-q");
  git(join(raiz, "bolos-novos"), "init", "-q");
  const { declaradas } = lerDeclaracao(arquivoCentral(dir), [raiz]);
  expect(declaradas.map((d) => d.id)).toEqual(["bolos-novos", "cafe-antigo", "padaria-sol"]);
  expect(declaradas.find((d) => d.id === "padaria-sol")).toEqual({ id: "padaria-sol", nome: "Padaria Sol", resumo: "", repos: ["Padaria Sol"] });
});

test("DESC-4 worktree não vira factory nem entra em repos; clone do mesmo repositório entra em repos da factory, sem virar outra", () => {
  const dir = realpathSync(tmp());
  const raiz = join(dir, "raiz");
  const rep = repo(join(raiz, "bolos-vila"), { "factory/runs.jsonl": RUNS });
  git(raiz, "clone", "-q", rep, join(raiz, "bolos-vila-copia-de-seguranca")); // clone com 1 commit e nome mais longo
  commitMais(rep, { "factory/factory.yaml": yaml("bolos-vila", "Bolos da Vila", "Os bolos.") }); // o original passa a ter 2
  git(rep, "worktree", "add", "-q", join(raiz, "bolos-vila-trabalho"), "-b", "trabalho");
  const { declaradas, avisos } = lerDeclaracao(arquivoCentral(dir), [raiz]);
  expect(avisos).toEqual([]);
  expect(declaradas.map((d) => d.id)).toEqual(["bolos-vila"]);
  const f = declaradas.find((d) => d.id === "bolos-vila");
  expect(f).toMatchObject({ nome: "Bolos da Vila", resumo: "Os bolos." });
  expect([...(f?.repos ?? [])].sort()).toEqual(["bolos-vila", "bolos-vila-copia-de-seguranca"]);
});

test("DESC-5 a lista central vence: repo declarado, id central e clone de repo central não duplicam; central sem pasta continua; descobertas vêm depois, por id", () => {
  const dir = realpathSync(tmp());
  const raiz = join(dir, "raiz");
  const aurora = repo(join(raiz, "aurora-site"), { "factory/runs.jsonl": RUNS });
  git(raiz, "clone", "-q", aurora, join(raiz, "aurora-site-copia")); // clone de repo central, sem factory.yaml
  escreve(raiz, {
    "loja-nova/factory/factory.yaml": yaml("loja-aurora", "Nome Errado"), // id da central: entra nela
    "zz-bolos/factory/factory.yaml": yaml("bolos-vila", "Bolos da Vila"), // descoberta: a ordem é pelo id, não pela pasta
    "aa-cafe/factory/factory.yaml": yaml("cafe-sol", "Cafe Sol"),
  });
  const central = arquivoCentral(
    dir,
    `- id: padaria
  nome: Padaria da Esquina
  resumo: A padaria.
  repos: [padaria-antiga]
- id: loja-aurora
  nome: Loja Aurora
  resumo: A loja.
  repos: [aurora-site]
`,
  );
  const { declaradas, avisos } = lerDeclaracao(central, [raiz]);
  expect(avisos).toEqual([]);
  expect(declaradas.map((d) => d.id)).toEqual(["padaria", "loja-aurora", "bolos-vila", "cafe-sol"]);
  expect(declaradas.find((d) => d.id === "padaria")).toEqual({ id: "padaria", nome: "Padaria da Esquina", resumo: "A padaria.", repos: ["padaria-antiga"] });
  const loja = declaradas.find((d) => d.id === "loja-aurora");
  expect(loja).toMatchObject({ nome: "Loja Aurora" });
  expect([...(loja?.repos ?? [])].sort()).toEqual(["aurora-site", "aurora-site-copia", "loja-nova"]);
});

test("DESC-6 factory.yaml com id inválido ou ilegível: aviso com o nome da pasta, e o projeto segue com id e nome da pasta", () => {
  const dir = realpathSync(tmp());
  const raiz = join(dir, "raiz");
  escreve(raiz, {
    "bolo-torto/factory/factory.yaml": "id: Bolo Torto\nnome: Nome do yaml\nresumo: x\n", // id com espaço e maiúscula
    "bolo-quebrado/factory/factory.yaml": "id: [aberto\n", // YAML que não lê
  });
  const { declaradas, avisos } = lerDeclaracao(arquivoCentral(dir), [raiz]);
  expect([...avisos].sort()).toEqual([
    "factory.yaml: a pasta bolo-quebrado está sem um id válido.",
    "factory.yaml: a pasta bolo-torto está sem um id válido.",
  ]);
  expect(declaradas.map((d) => [d.id, d.nome, d.repos])).toEqual([
    ["bolo-quebrado", "bolo-quebrado", ["bolo-quebrado"]],
    ["bolo-torto", "bolo-torto", ["bolo-torto"]],
  ]);
});

test("DESC-7 OBS_FACTORY_ROOTS: as raízes separadas por ':' são varridas; vazia, ou raizes [] por parâmetro, não varre", () => {
  const dir = realpathSync(tmp());
  const a = join(dir, "a");
  const b = join(dir, "b");
  escreve(a, { "loja-a/factory/factory.yaml": yaml("loja-a", "Loja A") });
  escreve(b, { "loja-b/factory/factory.yaml": yaml("loja-b", "Loja B") });
  const central = arquivoCentral(dir);
  vi.stubEnv("OBS_FACTORY_ROOTS", `${a}:${b}`);
  expect(lerDeclaracao(central).declaradas.map((d) => d.id)).toEqual(["loja-a", "loja-b"]);
  vi.stubEnv("OBS_FACTORY_ROOTS", "");
  expect(lerDeclaracao(central).declaradas).toEqual([]);
  expect(lerDeclaracao(central, []).declaradas).toEqual([]);
});
