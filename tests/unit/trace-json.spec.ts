// Folha 1 do trace-em-passos: /api/traces/<id>/json (o trace inteiro, em arquivo) e os erros das duas rotas. Banco inventado (Loja Aurora).
import { describe, expect, test } from "vitest";
import { chama, em, ev, novoBanco, ROTA_JSON, ROTA_PASSOS, run, use } from "./trace-passos-banco";

const KIB32 = 32768;

/** Execução 1: pedido com HTML, `</script>` e um segredo de mentira; resposta com `</script>`; uma ferramenta cujo resultado já entrou cortado no banco; uma resposta de 32 KiB e 1 KiB+. */
function cena() {
  const db = novoBanco();
  run(db, 1, "Supervisor Aurora", "claude-code", em(0), em(100));
  ev(db, 1, 1, em(1), "message", "user", null, "Pedido sintetico <img src=x onerror=alert(1)></script> sk-ant-sintetico0000000000");
  use(db, 1, 1, em(10));
  ev(db, 2, 1, em(11), "message", "assistant", null, "Entrega com </script> dentro.");
  ev(db, 3, 1, em(12), "tool_call", "Bash", "r1", '{"command":"echo ok","description":"Eco"}');
  ev(db, 4, 1, em(13), "tool_result", null, "r1", "saida sintetica", 0, 1);
  use(db, 5, 1, em(20));
  ev(db, 6, 1, em(21), "message", "assistant", null, "y".repeat(KIB32 + 1024));
  return db;
}

const todasAsMensagens = (trace: any) => trace.passos.flatMap((p: any) => [...(p.recebeu ?? []), ...(p.respondeu ?? [])]);

describe("trace-json e erros de /passos", () => {
  test("TJ-1 /json é um anexo com o nome do trace, e traz o trace, o contexto e os passos com recebeu e respondeu", async () => {
    const r = await chama(cena(), ROTA_JSON, "1");
    expect(r.status).toBe(200);
    expect(r.headers.get("content-disposition")).toBe('attachment; filename="trace-1.json"');
    const j = (await r.json()) as any;
    expect(j.trace.trace.id).toBe(1);
    expect(Array.isArray(j.contexto)).toBe(true);
    expect(Array.isArray(j.passos)).toBe(true);
    expect(j.passos.length).toBeGreaterThan(0);
    for (const p of j.passos) {
      expect(Array.isArray(p.recebeu), `recebeu de ${p.id}`).toBe(true);
      expect(Array.isArray(p.respondeu), `respondeu de ${p.id}`).toBe(true);
    }
  });

  test("TJ-2 texto de cada passo sai literal no JSON, com </script> e <img onerror> como texto e o segredo tirado", async () => {
    const r = await chama(cena(), ROTA_JSON, "1");
    const texto = await r.text();
    const j = JSON.parse(texto) as any;
    const pedido = todasAsMensagens(j).find((m: any) => m.text.includes("onerror"));
    expect(pedido.text).toBe("Pedido sintetico <img src=x onerror=alert(1)></script> [segredo removido]");
    expect(todasAsMensagens(j).some((m: any) => m.text === "Entrega com </script> dentro.")).toBe(true);
    expect(texto).not.toContain("sk-ant-");
    // no JSON nenhum marcador do painel aparece: todo segredo vira "[segredo removido]"
    expect(texto).not.toContain("[REDIGIDO:");
  });

  test("TJ-3 cada texto diz se entrou cortado (cortado) e de que arquivo e linha veio (fonte); corte de 32 KiB e corte que já vinha do banco", async () => {
    const j = (await (await chama(cena(), ROTA_JSON, "1")).json()) as any;
    const msgs = todasAsMensagens(j);
    for (const m of msgs) {
      expect(typeof m.cortado, `cortado de ${m.text.slice(0, 20)}`).toBe("boolean");
      expect(typeof m.fonte, "fonte").toBe("string");
    }
    const grande = msgs.find((m: any) => m.text.length === KIB32)!;
    expect(grande.cortado).toBe(true);
    expect(grande.fonte).toMatch(/t\.jsonl:/);
    const doBanco = msgs.find((m: any) => m.text === "saida sintetica")!;
    expect(doBanco.cortado).toBe(true);
    const curta = msgs.find((m: any) => m.text === "Entrega com </script> dentro.")!;
    expect(curta.cortado).toBe(false);
  });

  test("TJ-4 id inválido ou inexistente: 404 com o mesmo corpo do trace, nas duas rotas", async () => {
    const db = cena();
    for (const rota of [ROTA_PASSOS, ROTA_JSON]) {
      for (const id of ["0", "999999", "abc"]) {
        const r = await chama(db, rota, id);
        expect(r.status, `${rota} id ${id}`).toBe(404);
        expect(await r.json()).toEqual({ error: "nao_encontrado" });
      }
    }
  });

  test("TJ-5 falha de leitura: 500 com 'falha interna', sem a mensagem do banco, nas duas rotas", async () => {
    const db = cena();
    db.raw.exec("DROP TABLE event");
    for (const rota of [ROTA_PASSOS, ROTA_JSON]) {
      const r = await chama(db, rota, "1");
      expect(r.status, rota).toBe(500);
      const corpo = await r.text();
      expect(JSON.parse(corpo)).toEqual({ erro: "falha interna" });
      expect(corpo).not.toContain("no such table");
    }
  });

  test("TJ-6 legado: execução sem esforço nem temperatura gravados sai no JSON com null, sem erro", async () => {
    const db = novoBanco();
    run(db, 2, "Legado Aurora", "claude-code", em(0), em(60));
    use(db, 7, 2, em(10));
    ev(db, 8, 2, em(11), "message", "assistant", null, "Pronto.");
    const r = await chama(db, ROTA_JSON, "2");
    expect(r.status).toBe(200);
    const j = (await r.json()) as any;
    expect(j.trace.trace.effort ?? null).toBeNull();
  });
});
