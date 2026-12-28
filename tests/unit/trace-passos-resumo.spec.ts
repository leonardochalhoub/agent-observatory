// Tarefa 328: cada passo de /passos diz o trecho literal (`resumo`), o que existe para abrir (`tem`) e, na resposta, o custo. Banco inventado (Loja Aurora).
import { describe, expect, test } from "vitest";
import { runSpans } from "../../src/server/spans";
import { chama, em, ev, novoBanco, ROTA_PASSOS, run, use } from "./trace-passos-banco";

function cena() {
  const db = novoBanco();
  run(db, 1, "Supervisor Aurora", "claude-code", em(0), em(100));
  ev(db, 1, 1, em(1), "message", "user", null, "Pedido sintetico da Loja Aurora");
  use(db, 1, 1, em(10));
  // com o cache zerado a conta tem todos os campos e o custo sai calculado
  db.raw.prepare("UPDATE usage SET cache_read = 0, cache_write_short = 0, cache_write_long = 0").run();
  ev(db, 2, 1, em(11), "message", "assistant", null, "## Plano\n\nVou **ler** o catálogo.");
  ev(db, 3, 1, em(12), "tool_call", "Read", "r1", '{"file_path":"/home/fake/loja-aurora/a.ts"}');
  ev(db, 4, 1, em(13), "tool_result", null, "r1", "export const preco = 10;\n" + "x".repeat(500));
  ev(db, 5, 1, em(14), "tool_call", "Bash", "r2", '{"command":"echo"}');
  ev(db, 6, 1, em(15), "tool_result", null, "r2", "sk-ant-sintetico0000000000");
  ev(db, 7, 1, em(16), "tool_call", "Bash", "r3", '{"command":"sleep 1"}');
  return db;
}
const passos = async (db: any) => {
  const corpo = (await (await chama(db, ROTA_PASSOS, "1")).json()) as any;
  return new Map<string, any>(corpo.passos.flatMap((p: any) => [p, ...(p.filhos ?? [])]).map((p: any) => [p.id, p]));
};

describe("trace-passos: resumo, tem e custo", () => {
  test("RS-1 o trecho é o começo literal do que voltou, numa linha, com até 200 letras e o segredo redigido", async () => {
    const p = await passos(cena());
    expect(p.get("m1").resumo).toBe("Plano Vou ler o catálogo.");
    expect(p.get("f3").resumo).toMatch(/^export const preco = 10; x+$/);
    expect(Array.from(p.get("f3").resumo as string)).toHaveLength(200);
    expect(p.get("f5").resumo).toBe("[REDIGIDO:anthropic]");
    expect(p.get("f7").resumo).toBeNull();
  });
  test("RS-2 tem diz o que há para abrir", async () => {
    const p = await passos(cena());
    expect(p.get("m1").tem).toEqual({ entrada: true, saida: true });
    expect(p.get("f3").tem).toEqual({ entrada: true, saida: true });
    expect(p.get("f7").tem).toEqual({ entrada: true, saida: false });
  });
  test("RS-3 o custo da resposta é o mesmo dos spans; ferramenta não tem custo", async () => {
    const db = cena();
    const p = await passos(db);
    expect(p.get("m1").nanoUsd).toBeGreaterThan(0);
    expect(p.get("m1").nanoUsd).toBe(runSpans(db, 1).find((s) => s.id === "m1")!.nanoUsd);
    expect(p.get("f3").nanoUsd ?? null).toBeNull();
  });
});
