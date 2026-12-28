// Folha 1 do trace-em-passos: /api/traces/<id>/passos responde a história pronta numa resposta só, lendo só a própria execução. Banco inventado (Loja Aurora).
import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, test, vi } from "vitest";
import * as metrics from "../../src/server/metrics";
import { CWD, chama, edge, em, ev, judgment, novoBanco, ROTA_PASSOS, run, use } from "./trace-passos-banco";

// a prova de que não se chama runTree: o módulo novo tem que passar sem ele
vi.mock("../../src/server/metrics", async (importOriginal) => {
  const real = await importOriginal<any>();
  return { ...real, runTree: vi.fn(real.runTree) };
});

const ids = (passos: any[]) => passos.map((p) => p.id);
const passosDe = async (db: any, id: number) => {
  const r = await chama(db, ROTA_PASSOS, String(id));
  return { status: r.status, body: (await r.json()) as any };
};

/** Execução 1 (Supervisor Aurora), com a ordem da hora trocada na gravação; filhos: 2 (worker), 3 (juiz), 4 (outra execução). */
function cena() {
  const db = novoBanco();
  run(db, 1, "Supervisor Aurora", "claude-code", em(0), em(100));
  run(db, 2, "Worker Aurora", "claude-code", em(22), em(60), { tool: "ag1" });
  run(db, 3, "Juiz Aurora", "claude-code", em(90), em(99), { role: "judge" });
  run(db, 4, "Outra Aurora", "claude-code", em(0), em(50), { cwd: "/home/fake/outra" });
  edge(db, 1, 2, "spawn");
  edge(db, 1, 3, "participated");
  judgment(db, 3, "UPHELD");
  // run 1: o Bash (id 7) foi gravado antes do Read (id 9), embora aconteça depois
  ev(db, 1, 1, em(0), "context", "system", null, "regras da Loja Aurora");
  ev(db, 2, 1, em(1), "message", "user", null, "Pedido sintetico da Loja Aurora <img src=x onerror=alert(1)></script>");
  ev(db, 3, 1, em(5), "tool_call", "Glob", "g0", '{"pattern":"*.ts"}');
  ev(db, 4, 1, em(6), "tool_result", null, "g0", "a.ts");
  use(db, 1, 1, em(10));
  ev(db, 5, 1, em(11), "message", "assistant", null, "## Plano\n\nVou **ler** o catálogo.");
  ev(db, 7, 1, em(14), "tool_call", "Bash", "r2", '{"command":"npm test","description":"Roda os testes"}');
  ev(db, 8, 1, em(15), "tool_result", null, "r2", "ok");
  ev(db, 9, 1, em(12), "tool_call", "Read", "r1", '{"file_path":"/home/fake/loja-aurora/src/catalogo.ts"}');
  ev(db, 10, 1, em(13), "tool_result", null, "r1", "export const preco = 10;");
  ev(db, 11, 1, em(16), "tool_call", "Grep", "r3", '{"pattern":"preco","path":"/home/fake/loja-aurora/src"}');
  ev(db, 12, 1, em(17), "tool_result", null, "r3", "sem achados", 1);
  use(db, 2, 1, em(20));
  ev(db, 13, 1, em(22), "tool_call", "Agent", "ag1", '{"description":"Contrato e testes","subagent_type":"worker"}');
  ev(db, 14, 1, em(23), "tool_result", null, "ag1", "feito");
  ev(db, 15, 1, em(24), "tool_call", "Write", "w1", '{"file_path":"/home/fake/loja-aurora/docs/novo.md"}');
  ev(db, 16, 1, em(25), "tool_result", null, "w1", "criado");
  use(db, 3, 1, em(30));
  ev(db, 17, 1, em(31), "message", "assistant", null, "Entrega final da Loja Aurora.");
  ev(db, 18, 1, null, "tool_call", "Bash", "nh", '{"command":"echo sk-ant-sintetico0000000000"}');
  // outras execuções: não podem aparecer nos passos da 1
  ev(db, 30, 2, em(23), "message", "user", null, "Contrato e testes da Loja Aurora");
  ev(db, 40, 3, em(91), "message", "user", null, "avalie o trabalho sintetico");
  use(db, 9, 4, em(10));
  ev(db, 900, 4, em(15), "tool_call", "Bash", "x", '{"command":"echo outra"}');
  return db;
}

describe("trace-passos (/passos)", () => {
  beforeEach(() => {
    (metrics.runTree as any).mockClear?.();
  });

  test("TPS-1 uma resposta com recebeu, entregou, contexto, passos, total, ferramentas e erros", async () => {
    const r = await passosDe(cena(), 1);
    expect(r.status).toBe(200);
    expect(Object.keys(r.body).sort()).toEqual(["contexto", "entregou", "erros", "ferramentas", "passos", "recebeu", "total"]);
    expect(r.body.recebeu).toMatchObject({ role: "user", text: "Pedido sintetico da Loja Aurora <img src=x onerror=alert(1)></script>", truncated: false, cutAtBytes: null, segredos: 0 });
    expect(r.body.entregou).toMatchObject({ text: "Entrega final da Loja Aurora." });
    expect(r.body.contexto).toEqual([{ id: "e1", nome: "system", caracteres: "regras da Loja Aurora".length }]);
    // respostas (m1, m2, m3) mais ferramentas (Glob, Bash, Read, Grep, Agent, Write, Bash sem hora)
    expect([r.body.total, r.body.ferramentas, r.body.erros]).toEqual([10, 7, 1]);
  });

  test("TPS-2 passos na ordem da hora, mesmo gravados fora de ordem; sem hora vai ao fim; sob cada resposta, na ordem", async () => {
    const { body } = await passosDe(cena(), 1);
    expect(ids(body.passos)).toEqual(["f3", "m1", "m2", "m3", "f18"]);
    const m1 = body.passos[1];
    expect(ids(m1.filhos)).toEqual(["f9", "f7", "f11"]);
    expect(m1.filhos[0]).toMatchObject({ inicioMs: 12_000, duracaoMs: 1000, erro: false });
    expect(body.passos[4]).toMatchObject({ inicioMs: null, duracaoMs: null });
  });

  test("TPS-3 cada ferramenta fica sob a resposta que a chamou; ferramenta sem resposta fica no nível 0", async () => {
    const { body } = await passosDe(cena(), 1);
    expect(ids(body.passos[2].filhos)).toEqual(["f13", "f15"]);
    expect(body.passos[0]).toMatchObject({ id: "f3", kind: "ferramenta" });
    expect(body.passos[0].filhos).toBeUndefined();
  });

  test("TPS-4 frases: a resposta com texto diz o começo dele; a só com ferramentas diz o que pediu, com a contagem por tipo", async () => {
    const { body } = await passosDe(cena(), 1);
    expect(body.passos[1]).toMatchObject({ kind: "modelo", frase: { tipo: "texto", texto: "Plano" } });
    expect(body.passos[3]).toMatchObject({ kind: "modelo", frase: { tipo: "texto", texto: "Entrega final da Loja Aurora." } });
    const conta = [...body.passos[2].frase.conta].sort((a: any, b: any) => a.o.localeCompare(b.o));
    expect(body.passos[2].frase).toMatchObject({ tipo: "pediu" });
    expect(conta).toEqual([
      { o: "arquivo", n: 1 },
      { o: "worker", n: 1 },
    ]);
  });

  test("TPS-5 cada ferramenta vira a frase do seu tipo, com o nome do arquivo antes da pasta e o segredo tirado", async () => {
    const { body } = await passosDe(cena(), 1);
    const todas = [...body.passos.filter((p: any) => p.kind === "ferramenta"), ...body.passos.flatMap((p: any) => p.filhos ?? [])];
    const frase = (id: string) => todas.find((p: any) => p.id === id)?.frase;
    expect(frase("f9")).toEqual({ tipo: "leu", arquivo: "catalogo.ts", pasta: "src" });
    expect(frase("f7")).toEqual({ tipo: "rodou", texto: "Roda os testes" });
    expect(frase("f11")).toEqual({ tipo: "buscou", texto: "preco", pasta: "src" });
    expect(frase("f13")).toEqual({ tipo: "chamou", texto: "Contrato e testes" });
    expect(frase("f15")).toEqual({ tipo: "criou", arquivo: "novo.md", pasta: "docs" });
    expect(frase("f3")).toEqual({ tipo: "procurou", texto: "*.ts" });
    expect(frase("f18")).toEqual({ tipo: "rodouComando", texto: "echo [REDIGIDO:anthropic]" });
  });

  test("TPS-6 chamada a outro agente leva o id do trace dele (o da execução chamada)", async () => {
    const { body } = await passosDe(cena(), 1);
    const chamada = body.passos[2].filhos[0];
    expect(chamada).toMatchObject({ id: "f13", trace: 2 });
    expect(body.passos[2].filhos[1].trace).toBeUndefined();
  });

  test("TPS-7 juiz: o passo é o veredito; sem resposta registrada, entregou é null e o pedido vem em recebeu", async () => {
    const r = await passosDe(cena(), 3);
    expect(r.status).toBe(200);
    expect(r.body.entregou).toBeNull();
    expect(r.body.recebeu).toMatchObject({ text: "avalie o trabalho sintetico" });
    expect(r.body.passos).toHaveLength(1);
    expect(r.body.passos[0]).toMatchObject({ kind: "julgamento", frase: { tipo: "avaliou", veredito: "UPHELD" }, inicioMs: null, duracaoMs: null, erro: false });
  });

  test("TPS-8 passo que falhou tem erro verdadeiro e conta em erros; o que deu certo não", async () => {
    const { body } = await passosDe(cena(), 1);
    const grep = body.passos[1].filhos[2];
    expect(grep).toMatchObject({ id: "f11", erro: true, frase: { tipo: "buscou" } });
    expect(body.passos[1].filhos[0]).toMatchObject({ id: "f9", erro: false });
    expect(body.erros).toBe(1);
  });

  test("TPS-9 lê só as linhas da própria execução e não chama runTree", async () => {
    const r = await passosDe(cena(), 1);
    expect(JSON.stringify(r.body)).not.toContain("echo outra");
    expect(ids(r.body.passos)).not.toContain("f900");
    expect((metrics.runTree as any).mock.calls.length).toBe(0);
    const fonte = readFileSync(new URL("../../src/server/trace-passos.ts", import.meta.url), "utf8");
    expect(fonte).not.toMatch(/runTree/);
  });

  test("TPS-10 legado de Codex: a ferramenta entra na resposta que vem depois dela (janela (anterior, instante]); no Claude, na que começa antes", async () => {
    const db = novoBanco();
    run(db, 5, "Codex Aurora", "codex", em(0), em(60));
    run(db, 6, "Claude Aurora", "claude-code", em(0), em(60));
    use(db, 20, 5, em(10), "codex");
    use(db, 21, 5, em(20), "codex");
    use(db, 22, 6, em(10));
    use(db, 23, 6, em(20));
    ev(db, 50, 5, em(15), "tool_call", "Bash", "c1", '{"command":"npm run build","description":"Compila"}');
    ev(db, 51, 5, em(16), "tool_result", null, "c1", "ok");
    ev(db, 53, 6, em(15), "tool_call", "Bash", "c2", '{"command":"npm run build","description":"Compila"}');
    ev(db, 54, 6, em(16), "tool_result", null, "c2", "ok");
    const codex = (await passosDe(db, 5)).body.passos;
    const claude = (await passosDe(db, 6)).body.passos;
    expect(ids(codex)).toEqual(["m20", "m21"]);
    expect(ids(codex[0].filhos ?? [])).toEqual([]);
    expect(ids(codex[1].filhos)).toEqual(["f50"]);
    expect(ids(claude[0].filhos)).toEqual(["f53"]);
  });

  test("TPS-11 texto de 32 KiB chega cortado em 32768 bytes, marcado, com a fonte", async () => {
    const db = novoBanco();
    run(db, 7, "Longo Aurora", "claude-code", em(0), em(60));
    ev(db, 60, 7, em(1), "message", "user", null, "x".repeat(32768 + 4096));
    use(db, 61, 7, em(10));
    ev(db, 62, 7, em(11), "message", "assistant", null, "Pronto.");
    const { body } = await passosDe(db, 7);
    expect(body.recebeu.text.length).toBe(32768);
    expect(body.recebeu).toMatchObject({ truncated: true, cutAtBytes: 32768, fonte: "t.jsonl:160" });
  });

  test("TPS-12 id que não é de execução alguma sai como 404 com o mesmo corpo do trace", async () => {
    const db = cena();
    for (const id of ["0", "999999", "abc"]) {
      const r = await chama(db, ROTA_PASSOS, id);
      expect(r.status, `id ${id}`).toBe(404);
      expect(await r.json()).toEqual({ error: "nao_encontrado" });
    }
  });
});
