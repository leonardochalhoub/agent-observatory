import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { REPO } from "./helpers";

const ler = (f: string) => readFileSync(join(REPO, f), "utf8");
const READMES = { "README.md": "en", "README.pt-BR.md": "pt", "README.es.md": "es" } as const;
const NOMES = Object.keys(READMES) as (keyof typeof READMES)[];
/** Os blocos ```bash, só com os comandos: o comentário muda de idioma. O miolo de um heredoc é conteúdo de arquivo e vale inteiro. */
function comandos(texto: string): string[] {
  return [...texto.matchAll(/^```bash\r?\n([\s\S]*?)^```/gm)].flatMap((bloco) => {
    let fim: string | undefined; // a palavra que fecha o heredoc aberto
    return bloco[1]!.split(/\r?\n/).flatMap((linha) => {
      if (fim !== undefined) {
        if (linha.trim() === fim) fim = undefined;
        return [linha];
      }
      const comando = linha.replace(/(^|\s)#.*$/, "").trim();
      fim = /(?<!<)<<(?!<)-?\s*(["']?)(\w+)\1/.exec(comando)?.[2];
      return comando ? [comando] : [];
    });
  });
}

/** Rotas de src/app com page.tsx (as dinâmicas, com `[`, ficam de fora). A raiz é "/". */
function rotasDe(dir: string, rota = ""): string[] {
  const subpastas = readdirSync(join(REPO, dir), { withFileTypes: true })
    .filter((e) => e.isDirectory() && !e.name.includes("["))
    .flatMap((e) => rotasDe(join(dir, e.name), `${rota}/${e.name}`));
  return existsSync(join(REPO, dir, "page.tsx")) ? [rota || "/", ...subpastas] : subpastas;
}
const ROTAS = rotasDe("src/app");
/** As telas de hoje: primeiro as abas da barra (na ordem dela), depois as do menu de três pontos. Nome em português, pela chave. */
const TELAS = (() => {
  const barra = [...ler("src/components/ThemeButton.tsx").match(/const ABAS[^\n]*/)![0].matchAll(/\["([^"]+)"(?: as Chave)?, "(\/[^"]*)"\]/g)].map((m) => ({ nome: m[1]!, rota: m[2]!, barra: true }));
  const menu = [...ler("src/components/MaisPaginas.tsx").matchAll(/nome: "([^"]+)", href: "(\/[^"]*)"/g)].map((m) => ({ nome: m[1]!, rota: m[2]!, barra: false }));
  const nav = [...barra, ...menu];
  const sem = ROTAS.filter((r) => !nav.some((t) => t.rota === r));
  if (sem.length) throw new Error(`rotas de src/app sem aba na barra nem no menu: ${sem.join(", ")}`);
  return nav.filter((t) => ROTAS.includes(t.rota));
})();
/** Os nomes por idioma: src/i18n tem `"Português": ["Espanhol", "Inglês"]`, em qualquer arquivo da pasta. */
const TRADUCOES: Record<string, [string, string]> = Object.assign({}, ...readdirSync(join(REPO, "src/i18n")).filter((f) => f.endsWith(".json")).map((f) => JSON.parse(ler(`src/i18n/${f}`))));
const nomeEm = (pt: string, lingua: string): string => {
  if (lingua === "pt") return pt;
  const par = TRADUCOES[pt];
  if (!par) throw new Error(`${pt}: sem tradução em src/i18n`);
  return lingua === "es" ? par[0] : par[1];
};
/** A seção das telas: do título que fala de telas (ou screens, pantallas) até o próximo título de nível 2. */
function secaoDasTelas(texto: string): string | undefined {
  const m = /^## [^\n]*(telas|screens|pantallas)[^\n]*$/im.exec(texto);
  if (!m) return undefined;
  const resto = texto.slice(m.index + m[0].length);
  const fim = resto.search(/^## /m);
  return fim < 0 ? resto : resto.slice(0, fim);
}

/** Imagens de um README: as de markdown e as de `<img>` e `<source>`, com os atributos em qualquer linha. */
function imagens(texto: string): string[] {
  const markdown = [...texto.matchAll(/!\[[^\]]*\]\(\s*<?([^)\s>]+)/g)].map((m) => m[1]!);
  const html = [...texto.matchAll(/<(?:img|source)\b(?:[^>"']|"[^"]*"|'[^']*')*>/g)].flatMap((tag) =>
    [...tag[0].matchAll(/\s(src|srcset)\s*=\s*(["'])([\s\S]*?)\2/g)].flatMap((m) =>
      (m[1] === "srcset" ? m[3]!.split(",") : [m[3]!]).map((c) => c.trim().split(/\s+/)[0]!)));
  return [...markdown, ...html];
}

describe("documentação", () => {
  test("E-DOC README em português com como rodar e pré-deploy; dados, bancos e screenshots ignorados", () => {
    const readme = ler("README.pt-BR.md");
    expect(readme).toMatch(/^#{1,4} .*Como rodar/m);
    expect(readme).toMatch(/^#{1,4} .*Antes de qualquer deploy/m);
    // título sem conteúdo não conta
    const section = (title: string) => readme.split(new RegExp(`^#{1,4} .*${title}.*$`, "m"))[1];
    expect(section("Como rodar")).toMatch(/npm (ci|install|run|start)/);
    expect(section("Antes de qualquer deploy")).toMatch(/autentica/i);
    for (const path of ["data/obs.db", "data/reconcile.json", "data/tela-claro.png", "x.db", "x.db-wal", "x.db-shm", "test-results/tela.png"]) {
      const r = spawnSync("git", ["check-ignore", "--no-index", "-q", path], { cwd: REPO });
      expect(r.status, path).toBe(0);
    }
  });

  test("E-DOC-3 os três README apontam um para o outro e trazem os mesmos comandos", () => {
    for (const nome of NOMES) {
      expect(existsSync(join(REPO, nome)), nome).toBe(true);
      for (const outro of NOMES.filter((n) => n !== nome)) expect([`](${outro})`, `href="${outro}"`].some((link) => ler(nome).includes(link)), `${nome} aponta para ${outro}`).toBe(true);
    }
    const base = comandos(ler("README.md"));
    expect(base.length).toBeGreaterThan(0);
    for (const nome of NOMES) expect(comandos(ler(nome)), nome).toEqual(base);
  });

  test("E-DOC-IMG as imagens citadas existem em docs/img e têm até 300 KB", () => {
    for (const nome of NOMES) {
      const citadas = imagens(ler(nome));
      expect(citadas.length, nome).toBeGreaterThan(0);
      for (const img of citadas.filter((c) => !/^https?:/.test(c))) {
        const caminho = img.replace(/^\.\//, "");
        expect(caminho, `${nome}: ${img}`).toMatch(/^docs\/img\/(?!.*\.\.)/);
        expect(existsSync(join(REPO, caminho)), `${nome}: ${img}`).toBe(true);
        expect(statSync(join(REPO, caminho)).size, `${nome}: ${img}`).toBeLessThanOrEqual(300 * 1024);
      }
    }
  });

  test("E-DOC-IDIOMAS a linha de idiomas vem depois do logo e antes do primeiro título de nível 2, nos três README", () => {
    for (const nome of NOMES) {
      const texto = ler(nome);
      const idiomas = [...texto.matchAll(/<p align="center">\n[\s\S]*?<\/p>\n/g)].filter((m) => m[0].includes("docs/img/bandeira-en.svg"));
      expect(idiomas, `${nome}: uma linha de idiomas`).toHaveLength(1);
      const logo = texto.indexOf("docs/img/logo-claro.svg");
      const primeiroTitulo = texto.search(/^## /m);
      expect(logo, `${nome}: sem o logo`).toBeGreaterThanOrEqual(0);
      expect(idiomas[0]!.index, `${nome}: a linha de idiomas não vem depois do logo`).toBeGreaterThan(logo);
      expect(idiomas[0]!.index, `${nome}: a linha de idiomas não vem antes do primeiro título de nível 2`).toBeLessThan(primeiroTitulo);
    }
  });

  test("E-DOC-HORAS horas, versão e data uma vez em cada README, iguais ao docs/horas.json", () => {
    const { horas, versao, data } = JSON.parse(ler("docs/horas.json")) as { horas: number; versao: string; data: string };
    for (const nome of NOMES) {
      const ingles = READMES[nome] === "en";
      const numero = horas.toLocaleString(ingles ? "en-US" : "pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: "always" });
      const dia = ingles ? data : data.split("-").reverse().join("/");
      for (const [marca, valor] of [["horas", numero], ["versao", versao], ["data", dia]] as const) {
        const texto = ler(nome);
        expect(texto.split(`<!-- ${marca} -->`), `${nome}: ${marca} uma vez`).toHaveLength(2);
        expect(texto.split(`<!-- /${marca} -->`), `${nome}: /${marca} uma vez`).toHaveLength(2);
        expect(texto.split(`<!-- ${marca} -->`)[1]!.split(`<!-- /${marca} -->`)[0], `${nome}: ${marca}`).toBe(valor);
      }
    }
  });

  test("E-DOC-VERSAO rodapé, README, CHANGELOG, lock e horas na versão do package.json", () => {
    const versao = (JSON.parse(ler("package.json")) as { version: string }).version;
    for (const nome of NOMES) expect(ler(nome).split("<!-- versao -->")[1]?.split("<!-- /versao -->")[0], nome).toBe(versao);
    // o rodapé não tem número próprio: recebe o do package.json
    const layout = ler("src/app/layout.tsx");
    expect(layout).toMatch(/import pkg from "\.\.\/\.\.\/package\.json"/);
    expect(layout).toContain("<Rodape versao={pkg.version}");
    const lock = JSON.parse(ler("package-lock.json")) as { version: string; packages: Record<string, { version?: string }> };
    expect([lock.version, lock.packages[""]?.version], "package-lock.json").toEqual([versao, versao]);
    expect((JSON.parse(ler("docs/horas.json")) as { versao: string }).versao, "docs/horas.json").toBe(versao);
    expect(/^## (\S+)/m.exec(ler("CHANGELOG.md"))?.[1], "CHANGELOG.md").toBe(versao);
  });

  test("E-DOC-PASTA nenhum README traz caminho de pasta pessoal", () => {
    for (const nome of NOMES) expect(ler(nome), nome).not.toMatch(/\/(home|Users)\/[A-Za-z0-9_]/);
  });

  test("E-DOC-ABAS cada README traz todas as telas em negrito, na seção das telas, e as abas da barra na ordem dela", () => {
    for (const nome of NOMES) {
      const secao = secaoDasTelas(ler(nome));
      expect(secao, `${nome}: sem seção das telas (título com "telas", "screens" ou "pantallas")`).toBeDefined();
      const posicoes: number[] = [];
      for (const tela of TELAS) {
        const negrito = `**${nomeEm(tela.nome, READMES[nome])}**`;
        const i = (secao ?? "").indexOf(negrito);
        expect(i, `${nome}: falta a tela ${negrito} na seção das telas`).toBeGreaterThanOrEqual(0);
        if (tela.barra) posicoes.push(i);
      }
      expect(posicoes, `${nome}: abas da barra fora da ordem da barra`).toEqual([...posicoes].sort((a, b) => a - b));
    }
  });

  test("E-DOC-ABAS o CLAUDE.md cita a pasta de cada página de src/app", () => {
    const texto = ler("CLAUDE.md");
    for (const rota of ROTAS) {
      const pasta = rota === "/" ? "src/app" : rota.slice(1);
      const citada = rota === "/" ? texto.includes("`src/app`") : texto.includes(`\`${pasta}\``) || texto.includes(`src/app/${pasta}`);
      expect(citada, `CLAUDE.md: falta a página ${rota} (src/app/${pasta})`).toBe(true);
    }
  });

  test("E-DOC-ONBOARDING o passo npm run onboarding vem depois de npm ci e antes de npm run ingest, com SQLite e Node 22.13; a falta de banco aparece na tabela de erros; o CLAUDE.md traz o comando", () => {
    for (const nome of NOMES) {
      const texto = ler(nome);
      const passo = /^### 3\. [\s\S]*?(?=^### 4\. )/m.exec(texto)?.[0] ?? "";
      for (const marca of ["npm run onboarding", "SQLite", "22.13"]) expect(passo, `${nome}: passo 3 sem ${marca}`).toContain(marca);
      expect(texto.indexOf("npm ci"), `${nome}: npm ci antes de npm run onboarding`).toBeLessThan(texto.indexOf("npm run onboarding"));
      expect(texto.indexOf("npm run onboarding"), `${nome}: npm run onboarding antes de npm run ingest`).toBeLessThan(texto.indexOf("npm run ingest"));
      expect(texto, `${nome}: sem a linha da falta de banco`).toContain("`Falta escolher onde gravar os registros`");
    }
    expect(ler("CLAUDE.md"), "CLAUDE.md: sem a linha do comando de onboarding").toMatch(/^\| escolher onde gravar .*\| `npm run onboarding` \|$/m);
  });
});
