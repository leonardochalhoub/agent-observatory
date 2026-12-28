// Leitura da spec (folha spec-lida): separa o texto no formato, lê o registro em FACTORY_SPECS_DIR e as partes em cvg/tasks,
// e recusa o que não é seguro. Tarefas, specs e partes INVENTADAS. Módulos carregados por caminho, para a falta aparecer como teste vermelho.
import { execFileSync } from "node:child_process";
import { appendFileSync, chmodSync, mkdirSync, symlinkSync, utimesSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { openDb } from "../../src/server/db";
import { REPO, tmp } from "./helpers";
import { gravaSpec, specTexto } from "./spec-fixture";

// as partes vêm de etapasPorTarefa: aqui, um mapa inventado
const etapas = vi.hoisted(() => ({ mapa: new Map<number, any[]>() }));
vi.mock("../../src/server/etapas", async (real) => ({ ...(await real<object>()), etapasPorTarefa: () => etapas.mapa }));

const LEITURA = "../../src/lib/spec";
const SERVIDOR = "../../src/server/spec";
const carrega = async (caminho: string): Promise<any> => {
  const mod: any = await import(caminho).catch(() => ({}));
  return mod;
};

let registro = "";
beforeEach(() => {
  registro = tmp();
  vi.stubEnv("FACTORY_SPECS_DIR", registro);
  etapas.mapa.clear();
});
afterEach(() => {
  vi.unstubAllEnvs();
});

const abreBanco = () => openDb(join(tmp(), "obs.db"));
/** a rota chama specDaTarefa(db, n, { versao, repos }); sem `repos`, nenhuma pasta de projeto é conhecida */
async function leitura(numero: number, opcoes: { versao?: number; repos?: string[] } = {}): Promise<any> {
  const { specDaTarefa } = await carrega(SERVIDOR);
  expect(typeof specDaTarefa, "src/server/spec.ts exporta specDaTarefa").toBe("function");
  return specDaTarefa(abreBanco(), numero, { repos: [], ...opcoes });
}
const etapa = (folha: string, ciclo = 1) => ({
  folha, titulo: `Folha ${folha}`, tamanho: "XS", minutos: 10, aceita: true,
  inicio: "2026-12-22T09:00:00.000Z", fim: "2026-12-22T09:10:00.000Z", ciclo, recusa: null,
});
/** uma parte em <repo>/cvg/tasks/<folha>.md, no mesmo cabeçalho que as folhas assinadas usam */
function parte(repo: string, folha: string, assinada: boolean): void {
  const pasta = join(repo, "cvg", "tasks");
  mkdirSync(pasta, { recursive: true });
  const assinatura = assinada ? ["signed_off: true", "signed_off_by: supervisor:Inventado", "signed_off_at: 2026-12-22T10:00:00Z"] : ["signed_off: false"];
  writeFileSync(join(pasta, `${folha}.md`), ["---", `id: T-20261222-${folha}`, "status: done", ...assinatura, "---", "Papel: worker Inventado.", "", `# Folha ${folha}`, "Texto inventado da folha.", ""].join("\n"));
}

describe("lerSpec: o texto no formato vira spec; o resto vira livre", () => {
  test("SL-1 spec no formato: ficha, nove seções na ordem, requisito com citações e provas, e anexo", async () => {
    const { lerSpec } = await carrega(LEITURA);
    expect(typeof lerSpec, "src/lib/spec.ts exporta lerSpec").toBe("function");
    const r = lerSpec(specTexto());
    expect(r.tipo).toBe("spec");
    expect(r.ficha).toMatchObject({ titulo: "Pedido inventado para o teste", tarefa: 9101, versao: 1, data: "23/12/2026 23:27", autor: "Autor inventado", factory: "Loja Aurora", pontos: 2, risco: "nenhum" });
    expect(r.secoes.map((s: any) => [s.numero, s.nome])).toEqual([
      [1, "Pedido"], [2, "Objetivo"], [3, "Escopo"], [4, "Requisitos"], [5, "Critérios de aceite"], [6, "Partes e prazo"], [7, "Decisões"], [8, "Referências"], [9, "Versões"],
    ]);
    const req = r.secoes[3].itens.find((i: any) => i.tipo === "requisito");
    expect(req).toMatchObject({ id: "R-1", citacoes: [{ tipo: "P", numero: 1 }, { tipo: "D", numero: 1 }], provas: ["A-1"] });
    expect(JSON.stringify(r.secoes[0])).toContain("Quero ver a spec");
    expect(r.anexo.length).toBeGreaterThan(0);
    expect(JSON.stringify(r.abertura), "o texto depois da ficha vai para a tela").toContain("Como ler");
  });

  const FORA: [string, string][] = [
    ["sem a seção 4", specTexto().replace("## 4. Requisitos", "## Requisitos")],
    ["seção fora de ordem", specTexto().replace("## 2. Objetivo", "## 3. Objetivo")],
    ["citação P9 que não existe", specTexto().replace("[P1, D1]", "[P9, D1]")],
    ["citação D7 que não existe na seção 7", specTexto().replace("[P1, D1]", "[P1, D7]")],
    ["requisito sem DEVE", specTexto().replace("**DEVE**", "deve")],
    ["requisito sem citação", specTexto().replace(" [P1, D1]", "")],
    ["prova A-7 que não existe na seção 5", specTexto().replace("Prova: A-1.", "Prova: A-7.")],
    ["ficha com uma linha faltando", specTexto().replace("- **Risco:** nenhum\n", "")],
    ["linha solta no meio da ficha", specTexto().replace("- **Pontos:** 2", "solta\n- **Pontos:** 2")],
    ["campo a mais na ficha", specTexto().replace("- **Risco:** nenhum\n", "- **Risco:** nenhum\n- **Outro:** inventado\n")],
  ];
  test.each(FORA)("SL-2 fora do formato (%s) vira livre, sem erro", async (_, texto) => {
    const { lerSpec } = await carrega(LEITURA);
    expect(typeof lerSpec, "src/lib/spec.ts exporta lerSpec").toBe("function");
    expect(lerSpec(texto).tipo).toBe("livre");
  });

  // a spec inventada sem nenhuma das quatro causas; cada caso de SL-2c põe uma só de volta
  const limpa = specTexto()
    .replace(/\nComo ler:.*\n/, "")
    .replace(/\n- \*\*R-2\..*/, "")
    .replace("## Anexo técnico, para os agentes", "## Anexo")
    .replace("\n```\n## 4. Requisitos\n```", "");
  const risco = "- **Risco:** nenhum\n";
  const REAIS: [string, string][] = [
    ["a linha Como ler depois da ficha", limpa.replace(risco, `${risco}\nComo ler: **P** é palavra sua.\n`)],
    ["o anexo com o nome por extenso", limpa.replace("## Anexo", "## Anexo técnico, para os agentes")],
    ["o requisito com DEVEM", limpa.replace("O sistema **DEVE** mostrar", "Os números **DEVEM** aparecer com")],
    ["o requisito com NÃO DEVEM", limpa.replace("O sistema **DEVE** mostrar", "Os números **NÃO DEVEM** sumir de")],
    ["um título dentro de bloco de código no anexo", limpa.replace("Texto do anexo, para os agentes.", "```\n## 4. Requisitos\n- **R-9.** exemplo\n```")],
  ];
  test.each(REAIS)("SL-2c como as specs de verdade (%s) é spec", async (_, texto) => {
    const { lerSpec } = await carrega(LEITURA);
    expect(texto, "o caso muda o texto").not.toBe(limpa);
    const r = lerSpec(texto);
    expect(r.tipo).toBe("spec");
    expect(r.secoes).toHaveLength(9);
    expect(r.anexo.length).toBeGreaterThan(0);
  });

  test("SL-2b a spec de 1 ponto, com as cinco seções de D2, é spec", async () => {
    const { lerSpec } = await carrega(LEITURA);
    const texto = [
      "# Tarefa pequena inventada", "", "- **Tarefa:** 9103", "- **Versão:** 1", "- **Data:** 23/12/2026 23:27", "- **Autor:** Autor inventado",
      "- **Factory:** Loja Aurora", "- **Pontos:** 1", "- **Prazo:** 30 min", "- **Risco:** nenhum", "",
      "## 1. Pedido", '- **P1** · você, 23/12/2026 22:27, chat de teste: "Uma coisa pequena."', "",
      "## 2. Objetivo", "Pouco.", "", "## 4. Requisitos", "- **R-1.** O sistema **DEVE** responder. [P1] Prova: A-1.", "",
      "## 5. Critérios de aceite", "- **A-1.** Responde.", "", "## 6. Partes e prazo", "Sem partes.", "",
    ].join("\n");
    expect(lerSpec(texto).tipo).toBe("spec");
  });

  test("SL-3 cabeçalho de formato livre: vira livre, e o cabeçalho não aparece nos blocos", async () => {
    const { lerSpec } = await carrega(LEITURA);
    const r = lerSpec("<!-- formato: livre -->\n# Antiga inventada\n\nTexto antigo.\n");
    expect(r.tipo).toBe("livre");
    expect(JSON.stringify(r.blocos)).toContain("Texto antigo");
    expect(JSON.stringify(r.blocos)).not.toContain("formato: livre");
  });

  test("SL-4 <script>, javascript: num link e 200 mil letras saem como texto, sem link e sem HTML", async () => {
    const { lerSpec } = await carrega(LEITURA);
    const texto = specTexto()
      .replace("Dentro: a leitura do registro. Fora: a tela.", `<script>alert(1)</script> ${"a".repeat(200_000)}`)
      .replace("O sistema **DEVE** mostrar a spec inventada.", "O sistema **DEVE** abrir [isto](javascript:alert(1)).");
    const inicio = Date.now();
    const r = lerSpec(texto);
    expect(Date.now() - inicio, "a leitura não trava").toBeLessThan(5000);
    expect(r.tipo).toBe("spec");
    const json = JSON.stringify(r);
    expect(json).toContain("<script>alert(1)</script>");
    expect(json).toContain("javascript:alert(1)");
    expect(json.length).toBeGreaterThan(200_000);
    expect(json).not.toMatch(/"href"|"tipo":"link"/);
  });
});

describe("specDaTarefa: o registro, as partes e as falhas", () => {
  test("SL-12 o que está entre três crases vira um bloco de código, como foi escrito; sem a cerca do fim, nada some", async () => {
    const { lerSpec } = await carrega(LEITURA);
    const codigo = "- a\n    b   c\n## x";
    const r = lerSpec(`<!-- formato: livre -->\nantes\n\`\`\`ts\n${codigo}\n\`\`\`\ndepois`);
    expect(r.blocos.map((b: any) => (b.tipo === "codigo" ? b.texto : b.tipo))).toEqual(["paragrafo", codigo, "paragrafo"]);
    expect(lerSpec("<!-- formato: livre -->\nantes\n```\nx").blocos.at(-1)).toEqual({ tipo: "codigo", texto: "x" });
    expect(lerSpec(specTexto()).anexo.at(-1), "no anexo da spec no formato").toEqual({ tipo: "codigo", texto: "## 4. Requisitos" });
  });

  test("SL-5 nenhuma spec real está no repositório público (R-15)", () => {
    const arquivos = execFileSync("git", ["ls-files"], { cwd: REPO, encoding: "utf8" }).split("\n");
    expect(arquivos.filter((f) => /(^|\/)specs\/|(^|\/)v\d+\.md$/.test(f))).toEqual([]);
  });

  test("SL-6 tarefa que existe sem registro nem parte assinada: nenhuma; tarefa desconhecida: inexistente", async () => {
    etapas.mapa.set(9105, [etapa("folha-sem-arquivo")]);
    expect(await leitura(9105, { repos: [tmp()] })).toEqual({ tipo: "nenhuma" });
    expect(await leitura(9199)).toBe("inexistente");
  });

  test("SL-7 tarefa sem spec única: lista as partes lidas, com assinatura quando houver, e some a parte sem arquivo", async () => {
    const repo = tmp();
    parte(repo, "folha-assinada", true);
    parte(repo, "folha-sem-assinatura", false);
    etapas.mapa.set(9102, [etapa("folha-assinada"), etapa("folha-sem-assinatura"), etapa("folha-sem-arquivo")]);
    const r = await leitura(9102, { repos: [repo] });
    expect(r.tipo).toBe("partes");
    expect(r.partes.map((p: any) => [p.folha, p.assinadaEm, p.por])).toEqual([
      ["folha-assinada", "2026-12-22T10:00:00Z", "supervisor:Inventado"],
      ["folha-sem-assinatura", null, null],
    ]);
    expect(r.partes[0].blocos.length).toBeGreaterThan(0);
    expect(JSON.stringify(r)).not.toContain("signed_off");
  });

  test("SL-13 a parte com bloco de código entrega o bloco inteiro", async () => {
    const repo = tmp();
    parte(repo, "com-codigo", true);
    appendFileSync(join(repo, "cvg", "tasks", "com-codigo.md"), "\n```bash\nnpm  test\n```\n");
    etapas.mapa.set(9103, [etapa("com-codigo")]);
    const r = await leitura(9103, { repos: [repo] });
    expect(r.partes[0].blocos.at(-1)).toEqual({ tipo: "codigo", texto: "npm  test" });
  });

  test("SL-8 partes fora de uma pasta conhecida não são lidas: folha com .., barra, ou atalho para fora", async () => {
    const repo = tmp();
    const fora = tmp();
    const segredo = "---\nsigned_off: true\nsigned_off_by: Segredo inventado\nsigned_off_at: 2026-12-22T10:00:00Z\n---\nSegredo inventado.\n";
    mkdirSync(join(repo, "cvg", "tasks"), { recursive: true });
    writeFileSync(join(repo, "cvg", "segredo.md"), segredo);
    writeFileSync(join(fora, "segredo.md"), segredo);
    symlinkSync(join(fora, "segredo.md"), join(repo, "cvg", "tasks", "atalho.md"));
    etapas.mapa.set(9106, [etapa("../segredo"), etapa("atalho"), etapa("a/../../segredo")]);
    const r = await leitura(9106, { repos: [repo] });
    expect(r.tipo).toBe("nenhuma");
    expect(JSON.stringify(r)).not.toContain("Segredo inventado");
    expect((await leitura(9106, { repos: [] })).tipo, "pasta que não é conhecida não conta").toBe("nenhuma");
  });

  const CORTADA = specTexto().trimEnd();
  const ILEGIVEIS: [string, string | Buffer][] = [
    ["fora de UTF-8", Buffer.from([0xff, 0xfe, 0x41, 0x0a])],
    ["cortada, sem a quebra de linha final", CORTADA],
    ["acima de 512 KB", specTexto() + "x".repeat(512 * 1024) + "\n"],
  ];
  test.each(ILEGIVEIS)("SL-9 %s: ilegível, a leitura devolve o motivo e não a spec pela metade", async (_, conteudo) => {
    gravaSpec(registro, 9121, 1, conteudo);
    expect(await leitura(9121)).toBe("ilegivel");
  });

  test("SL-9d arquivo sem permissão: ilegível", async () => {
    expect(process.getuid?.(), "o teste precisa de usuário sem root, que lê qualquer arquivo").not.toBe(0);
    const arquivo = gravaSpec(registro, 9122, 1, specTexto({ tarefa: 9122 }));
    chmodSync(arquivo, 0o000);
    try {
      expect(await leitura(9122)).toBe("ilegivel");
    } finally {
      chmodSync(arquivo, 0o600);
    }
  });

  test("SL-10 versões em ordem; a última por padrão; a data é a do arquivo; regravar aparece na leitura seguinte", async () => {
    const a = gravaSpec(registro, 9123, 1, specTexto({ tarefa: 9123, versao: 1, titulo: "Primeira inventada" }));
    const b = gravaSpec(registro, 9123, 2, specTexto({ tarefa: 9123, versao: 2, titulo: "Segunda inventada" }));
    utimesSync(a, new Date("2026-12-23T10:00:00Z"), new Date("2026-12-23T10:00:00Z"));
    utimesSync(b, new Date("2026-12-24T10:00:00Z"), new Date("2026-12-24T10:00:00Z"));
    const ultima = await leitura(9123);
    expect(ultima).toMatchObject({ tipo: "spec", versao: 2, ficha: { titulo: "Segunda inventada" } });
    expect(ultima.versoes).toEqual([{ n: 1, data: "2026-12-23T10:00:00.000Z" }, { n: 2, data: "2026-12-24T10:00:00.000Z" }]);
    expect((await leitura(9123, { versao: 1 })).ficha.titulo).toBe("Primeira inventada");
    expect(await leitura(9123, { versao: 5 }), "versão que não existe").toBe("inexistente");
    writeFileSync(b, specTexto({ tarefa: 9123, versao: 2, titulo: "Segunda regravada" }));
    utimesSync(b, new Date("2026-12-24T11:00:00Z"), new Date("2026-12-24T11:00:00Z"));
    expect((await leitura(9123)).ficha.titulo, "a leitura segue o arquivo, não um cache antigo").toBe("Segunda regravada");
  });

  test("SL-11 spec antiga no registro vira livre, com as versões", async () => {
    gravaSpec(registro, 9124, 1, "<!-- formato: livre -->\n# Antiga inventada\n\nTexto antigo.\n");
    const r = await leitura(9124);
    expect(r).toMatchObject({ tipo: "livre", versao: 1, versoes: [{ n: 1 }] });
    expect(JSON.stringify(r)).not.toContain("formato: livre");
  });
});
