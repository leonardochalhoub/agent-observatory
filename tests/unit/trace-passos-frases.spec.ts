// Folha 1 do trace-em-passos: as frases do anexo B em forma de dado (tipo e campos), caminho curto, limites, marcação e casos de borda. Banco inventado (Loja Aurora).
import { homedir } from "node:os";
import { describe, expect, test } from "vitest";
import { CWD, chama, em, ev, judgment, novoBanco, ROTA_PASSOS, run, use } from "./trace-passos-banco";

const passosDe = async (db: any, id: number) => {
  const r = await chama(db, ROTA_PASSOS, String(id));
  return { status: r.status, body: (await r.json()) as any };
};

/** Uma resposta (m1, sem texto) com uma ferramenta por item, na ordem dada; `erro` marca o resultado com erro. */
function ferramentas(itens: { name: string; body: string; erro?: boolean }[]) {
  const db = novoBanco();
  run(db, 1, "Frases Aurora", "claude-code", em(0), em(120));
  use(db, 1, 1, em(10));
  itens.forEach((it, i) => {
    ev(db, 100 + i, 1, em(11 + i), "tool_call", it.name, `t${i}`, it.body);
    ev(db, 200 + i, 1, em(11.5 + i), "tool_result", null, `t${i}`, "ok", it.erro ? 1 : 0);
  });
  return db;
}

describe("trace-passos: frases e casos de borda", () => {
  test("TPF-1 cada ferramenta do anexo B vira a frase do seu tipo (tipo e campos)", async () => {
    const itens = [
      { name: "Read", body: JSON.stringify({ file_path: `${CWD}/src/a.ts` }) },
      { name: "Edit", body: JSON.stringify({ file_path: `${CWD}/src/b.ts` }) },
      { name: "MultiEdit", body: JSON.stringify({ file_path: `${CWD}/src/c.ts` }) },
      { name: "NotebookEdit", body: JSON.stringify({ notebook_path: `${CWD}/notas/d.ipynb` }) },
      { name: "Write", body: JSON.stringify({ file_path: `${CWD}/docs/e.md` }) },
      { name: "Bash", body: JSON.stringify({ command: "npm test", description: "List files" }) },
      { name: "Bash", body: JSON.stringify({ command: "npm test" }) },
      { name: "exec", body: JSON.stringify({ command: "ls -la" }) },
      { name: "bash", body: JSON.stringify({ command: "pwd" }) },
      { name: "shell", body: JSON.stringify({ command: "date" }) },
      { name: "Grep", body: JSON.stringify({ pattern: "x", path: `${CWD}/src` }) },
      { name: "Glob", body: JSON.stringify({ pattern: "*.ts" }) },
      { name: "Agent", body: JSON.stringify({ description: "Contrato e testes" }) },
      { name: "Task", body: JSON.stringify({ description: "Revisão" }) },
      { name: "Skill", body: JSON.stringify({ skill: "factory" }) },
      { name: "WebSearch", body: JSON.stringify({ query: "x" }) },
      { name: "WebFetch", body: JSON.stringify({ url: "https://example.org" }) },
      { name: "mcp__servidor__acao", body: "{}" },
      { name: "ToolQualquer", body: "{}" },
    ];
    const { body } = await passosDe(ferramentas(itens), 1);
    const filhos = body.passos[0].filhos;
    const f = (i: number) => filhos[i].frase;
    expect(f(0)).toEqual({ tipo: "leu", arquivo: "a.ts", pasta: "src" });
    expect(f(1)).toEqual({ tipo: "editou", arquivo: "b.ts", pasta: "src" });
    expect(f(2)).toEqual({ tipo: "editou", arquivo: "c.ts", pasta: "src" });
    expect(f(3)).toEqual({ tipo: "editou", arquivo: "d.ipynb", pasta: "notas" });
    expect(f(4)).toEqual({ tipo: "criou", arquivo: "e.md", pasta: "docs" });
    expect(f(5)).toEqual({ tipo: "rodou", texto: "List files" });
    expect(f(6)).toEqual({ tipo: "rodouComando", texto: "npm test" });
    expect(f(7)).toEqual({ tipo: "rodouComando", texto: "ls -la" });
    expect(f(8)).toEqual({ tipo: "rodouComando", texto: "pwd" });
    expect(f(9)).toEqual({ tipo: "rodouComando", texto: "date" });
    expect(f(10)).toEqual({ tipo: "buscou", texto: "x", pasta: "src" });
    expect(f(11)).toEqual({ tipo: "procurou", texto: "*.ts" });
    expect(f(12)).toEqual({ tipo: "chamou", texto: "Contrato e testes" });
    expect(f(13)).toEqual({ tipo: "chamou", texto: "Revisão" });
    expect(f(14)).toEqual({ tipo: "skill", texto: "factory" });
    expect(f(15)).toEqual({ tipo: "pesquisou", texto: "x" });
    // o anexo mostra "example.org": o host, sem o protocolo
    expect(f(16).tipo).toBe("pagina");
    expect(f(16).texto).toContain("example.org");
    expect(f(17).tipo).toBe("usou");
    expect(f(17).texto).toContain("acao");
    expect(f(17).texto).toContain("servidor");
    expect(f(18)).toEqual({ tipo: "usou", texto: "ToolQualquer" });
  });

  test("TPF-2 caminho curto: sai a pasta da execução, a de /tmp/cvg-wt-*, e a pessoal vira ~; nome do arquivo e pasta vão separados", async () => {
    const pessoal = `${homedir()}/projetos/g.ts`;
    const itens = [
      { name: "Read", body: JSON.stringify({ file_path: "/tmp/cvg-wt-abc123/src/f.ts" }) },
      { name: "Read", body: JSON.stringify({ file_path: pessoal }) },
    ];
    const { body } = await passosDe(ferramentas(itens), 1);
    const [f, g] = body.passos[0].filhos.map((p: any) => p.frase);
    expect(f).toEqual({ tipo: "leu", arquivo: "f.ts", pasta: "src" });
    expect(g).toEqual({ tipo: "leu", arquivo: "g.ts", pasta: "~/projetos" });
    expect(JSON.stringify(body)).not.toContain(homedir());
    expect(JSON.stringify(body)).not.toContain("/tmp/cvg-wt-");
  });

  test("TPF-3 limites: texto do modelo até 200 letras; comando sem descrição até 80", async () => {
    const db = novoBanco();
    run(db, 1, "Limites Aurora", "claude-code", em(0), em(60));
    use(db, 1, 1, em(10));
    ev(db, 2, 1, em(11), "message", "assistant", null, "a".repeat(300));
    use(db, 3, 1, em(20));
    ev(db, 4, 1, em(21), "tool_call", "Bash", "c", JSON.stringify({ command: `npm run ${"b".repeat(120)}` }));
    const { body } = await passosDe(db, 1);
    const texto = body.passos[0].frase;
    expect(texto.tipo).toBe("texto");
    expect(texto.texto.length).toBeGreaterThan(0);
    expect(texto.texto.length).toBeLessThanOrEqual(200);
    const comando = body.passos[1].filhos[0].frase;
    expect(comando.tipo).toBe("rodouComando");
    expect(comando.texto.length).toBeLessThanOrEqual(80);
    expect(comando.texto.startsWith("npm run bbb")).toBe(true);
  });

  test("TPF-4 marcação do texto (negrito, título, crase) sai da frase; o texto da frase não traz * # nem crase", async () => {
    const db = novoBanco();
    run(db, 1, "Marcas Aurora", "claude-code", em(0), em(60));
    use(db, 1, 1, em(10));
    ev(db, 2, 1, em(11), "message", "assistant", null, "**Negrito** e `codigo` # Titulo");
    const { body } = await passosDe(db, 1);
    const texto = body.passos[0].frase.texto;
    expect(texto).not.toMatch(/[*#`]/);
    expect(texto).toContain("Negrito");
    expect(texto).toContain("codigo");
    expect(texto).toContain("Titulo");
  });

  test("TPF-5 nove ferramentas, a oitava com erro: todas saem sob a resposta, erros conta 1, e a resposta só com ferramentas diz o que pediu", async () => {
    const itens = Array.from({ length: 9 }, (_, i) => ({ name: "Bash", body: JSON.stringify({ command: `echo ${i + 1}`, description: `Passo ${i + 1}` }), erro: i === 7 }));
    const { body } = await passosDe(ferramentas(itens), 1);
    expect(body.passos[0].filhos).toHaveLength(9);
    expect(body.passos[0].filhos[7]).toMatchObject({ erro: true, frase: { tipo: "rodou", texto: "Passo 8" } });
    expect(body.passos[0].frase).toEqual({ tipo: "pediu", conta: [{ o: "comando", n: 9 }] });
    expect([body.total, body.ferramentas, body.erros]).toEqual([10, 9, 1]);
  });

  test("TPF-6 resposta sem texto e sem ferramenta é semTexto; juiz sem veredito tem veredito null", async () => {
    const db = novoBanco();
    run(db, 1, "Vazio Aurora", "claude-code", em(0), em(60));
    run(db, 2, "Juiz sem veredito Aurora", "claude-code", em(0), em(60), { role: "judge" });
    use(db, 1, 1, em(10));
    judgment(db, 2, null, 0);
    const vazio = await passosDe(db, 1);
    expect(vazio.body.passos).toEqual([expect.objectContaining({ id: "m1", kind: "modelo", frase: { tipo: "semTexto" } })]);
    const juiz = await passosDe(db, 2);
    expect(juiz.body.passos[0]).toMatchObject({ kind: "julgamento", frase: { tipo: "avaliou", veredito: null } });
  });

  test("TPF-7 colisão: dois passos no mesmo milissegundo ficam na ordem do id, mesmo gravados ao contrário", async () => {
    const db = novoBanco();
    run(db, 1, "Colisao Aurora", "claude-code", em(0), em(60));
    use(db, 1, 1, em(10));
    ev(db, 71, 1, em(11), "tool_call", "Read", "x2", JSON.stringify({ file_path: `${CWD}/src/b.ts` }));
    ev(db, 70, 1, em(11), "tool_call", "Read", "x1", JSON.stringify({ file_path: `${CWD}/src/a.ts` }));
    const { body } = await passosDe(db, 1);
    expect(body.passos[0].filhos.map((p: any) => p.id)).toEqual(["f70", "f71"]);
  });

  test("TPF-8 segredo numa resposta de texto sai como [REDIGIDO:anthropic]; o valor não aparece na frase", async () => {
    const db = novoBanco();
    run(db, 1, "Segredo Aurora", "claude-code", em(0), em(60));
    use(db, 1, 1, em(10));
    ev(db, 2, 1, em(11), "message", "assistant", null, "Use a chave sk-ant-sintetico0000000000 aqui.");
    const { body } = await passosDe(db, 1);
    expect(body.passos[0].frase.texto).toContain("[REDIGIDO:anthropic]");
    expect(JSON.stringify(body)).not.toContain("sk-ant-");
  });
});
