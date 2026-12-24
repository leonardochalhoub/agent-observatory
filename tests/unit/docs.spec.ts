import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, statSync } from "node:fs";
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

  test("E-DOC-PASTA nenhum README traz caminho de pasta pessoal", () => {
    for (const nome of NOMES) expect(ler(nome), nome).not.toMatch(/\/(home|Users)\/[A-Za-z0-9_]/);
  });
});
