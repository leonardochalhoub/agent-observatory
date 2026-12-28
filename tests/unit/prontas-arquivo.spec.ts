// Tarefa 354, folha respostas-atravessam-a-troca (SPEC_354 R-3 e R-4; prova A-2): o arquivo das respostas prontas, ao lado do banco.
// Lido só se for da mesma versão do build e tiver até 30 min; o resto é ignorado sem erro e sem log. Pasta temporária, dados inventados
// ("Loja Aurora"), nenhum servidor. Nenhum teste mede tempo: a hora entra como número.
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { caminhoDoArquivo, gravaArquivo, type Guardada, leArquivo, VALE_ARQUIVO_MS, versaoDoBuild } from "../../src/server/respostas-arquivo";

const AGORA = 1_800_000_000_000;
const VERSAO = "build-inventado-a";
const MINUTO = 60_000;

const nova = (url: string, em: number, corpo = `{"de":"${url}"}`): Guardada => ({ url, status: 200, corpo, em });

let dir: string;
let arquivo: string;
let saidas: ReturnType<typeof vi.spyOn>[];

/** Nenhuma gravação, leitura ou falha pode escrever no console: o arquivo não vai para log. */
const semLog = () => saidas.forEach((s) => expect(s).not.toHaveBeenCalled());

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "obs-respostas-arq-"));
  arquivo = join(dir, "respostas-prontas.json");
  saidas = (["log", "info", "warn", "error", "debug"] as const).map((m) => vi.spyOn(console, m).mockImplementation(() => {}));
});
afterEach(() => {
  vi.restoreAllMocks();
  rmSync(dir, { recursive: true, force: true });
});

describe("arquivo das respostas prontas (respostas-arquivo.ts)", () => {
  it("PA-1: gravado e lido na mesma versão, devolve cada resposta com endereço, corpo e hora", () => {
    const guardadas = [nova("http://painel/api/a", AGORA - MINUTO), nova("http://painel/api/b", AGORA - 2 * MINUTO, '{"b":1}')];
    expect(gravaArquivo(arquivo, VERSAO, guardadas)).toBe(true);
    expect(leArquivo(arquivo, VERSAO, AGORA)).toEqual(guardadas);
    semLog();
  });

  it("PA-2: outra versão, arquivo inexistente, estragado ou de forma errada: nada entra, sem lançar e sem log", () => {
    expect(leArquivo(arquivo, VERSAO, AGORA), "sem arquivo").toEqual([]);

    gravaArquivo(arquivo, VERSAO, [nova("http://painel/api/a", AGORA)]);
    expect(leArquivo(arquivo, "build-inventado-b", AGORA), "outra versão").toEqual([]);

    writeFileSync(arquivo, "{ isto não é json");
    expect(leArquivo(arquivo, VERSAO, AGORA), "estragado").toEqual([]);

    writeFileSync(arquivo, JSON.stringify({ versao: VERSAO, guardadas: "não é uma lista" }));
    expect(leArquivo(arquivo, VERSAO, AGORA), "lista errada").toEqual([]);

    writeFileSync(arquivo, JSON.stringify({ guardadas: [nova("http://painel/api/a", AGORA)] }));
    expect(leArquivo(arquivo, VERSAO, AGORA), "sem versão").toEqual([]);

    gravaArquivo(arquivo, VERSAO, [nova("http://painel/api/a", AGORA)]);
    expect(leArquivo(arquivo, "", AGORA), "versão vazia não lê").toEqual([]);
    semLog();
  });

  it("PA-3: só entra o que é da versão, tem status 200, corpo texto e hora de até 30 min atrás; uma entrada estragada não derruba as outras", () => {
    expect(VALE_ARQUIVO_MS).toBe(30 * MINUTO);
    const boas = [nova("http://painel/api/no-limite", AGORA - VALE_ARQUIVO_MS), nova("http://painel/api/recente", AGORA - MINUTO)];
    const ruins = [
      nova("http://painel/api/velha", AGORA - VALE_ARQUIVO_MS - 1),
      nova("http://painel/api/do-futuro", AGORA + MINUTO),
      { ...nova("http://painel/api/erro", AGORA), status: 500 },
      { ...nova("http://painel/api/sem-corpo", AGORA), corpo: 42 as unknown as string },
    ];
    writeFileSync(arquivo, JSON.stringify({ versao: VERSAO, guardadas: [ruins[0], boas[0], null, ruins[1], ruins[2], { url: 7 }, ruins[3], boas[1]] }));
    expect(leArquivo(arquivo, VERSAO, AGORA)).toEqual(boas);
    semLog();
  });

  it("PA-4: a gravação sai em modo 600, sem `.novo` sobrando, troca o conteúdo de uma vez e falha sem lançar", () => {
    expect(gravaArquivo(arquivo, VERSAO, [nova("http://painel/api/a", AGORA)])).toBe(true);
    expect(statSync(arquivo).mode & 0o777, "modo do arquivo").toBe(0o600);
    expect(existsSync(`${arquivo}.novo`), "`.novo` sobrando").toBe(false);

    expect(gravaArquivo(arquivo, VERSAO, [nova("http://painel/api/b", AGORA, '{"b":2}')])).toBe(true);
    expect(leArquivo(arquivo, VERSAO, AGORA).map((g) => g.url)).toEqual(["http://painel/api/b"]);
    expect(existsSync(`${arquivo}.novo`)).toBe(false);

    writeFileSync(`${arquivo}.novo`, "sobra de uma queda");
    expect(gravaArquivo(arquivo, VERSAO, [nova("http://painel/api/c", AGORA)]), "com `.novo` de uma queda").toBe(true);
    expect(leArquivo(arquivo, VERSAO, AGORA).map((g) => g.url)).toEqual(["http://painel/api/c"]);

    const sem = join(dir, "pasta-que-nao-existe", "respostas-prontas.json");
    expect(() => gravaArquivo(sem, VERSAO, [nova("http://painel/api/a", AGORA)]), "sem pasta").not.toThrow();
    expect(gravaArquivo(sem, VERSAO, [nova("http://painel/api/a", AGORA)])).toBe(false);
    expect(existsSync(sem)).toBe(false);
    semLog();
  });

  it("PA-5: o arquivo fica na pasta do banco, com nome fixo, e a pasta `data/` (onde o banco padrão fica) está fora do git", () => {
    expect(caminhoDoArquivo(join(dir, "data", "obs.db"))).toBe(join(dir, "data", "respostas-prontas.json"));
    expect(dirname(caminhoDoArquivo(join("/pasta-inventada", "outro.db")))).toBe("/pasta-inventada");
    const ignorados = readFileSync(fileURLToPath(new URL("../../.gitignore", import.meta.url)), "utf8").split("\n");
    expect(ignorados, "`data/` no .gitignore").toContain("data/");
  });


  it("PA-P0: duas bases no mesmo diretório têm escopos de cache separados", () => {
    const bancoA = join(dir, "aurora-a.db");
    const bancoB = join(dir, "aurora-b.db");
    expect(caminhoDoArquivo(bancoA)).not.toBe(caminhoDoArquivo(bancoB));
  });

  it("PA-6: a versão é o conteúdo de `.next/BUILD_ID`; sem o arquivo, vazia", () => {
    mkdirSync(join(dir, ".next"), { recursive: true });
    writeFileSync(join(dir, ".next", "BUILD_ID"), "  abc123\n");
    expect(versaoDoBuild(dir)).toBe("abc123");
    expect(versaoDoBuild(join(dir, "nada-aqui"))).toBe("");
    semLog();
  });
});
