// F65 trace-casos-raros (R-25, A-13): "Recebeu a tarefa" começa no pedido de verdade; o texto automático vai para o contexto.
// Banco inventado (Loja Aurora). O botão do contexto lê cada item por spanIo, como a página faz.
import { describe, expect, test } from "vitest";
import { spanIo } from "../../src/server/spans";
import { chama, em, ev, judgment, novoBanco, ROTA_JSON, ROTA_PASSOS, run, use } from "./trace-passos-banco";

const PEDIDO = "Monte a vitrine da Loja Aurora.\n\nUse o catálogo novo.";
const orca = (abertura = "You are working inside Orca. You are a dispatched worker.") => `${abertura}\nYour coordinator's Orca session ID is: orca_session_id:loja-aurora\n--task-id task_1 --dispatch-id ctx_a1\n`;
const comTarefa = (pedido: string, abertura?: string) => `${orca(abertura)}=== TASK ===\n${pedido}`;
const AGENTS = "# AGENTS.md instructions for /home/fake/loja-aurora\n\n<INSTRUCTIONS>\nRegras da Loja Aurora.\n</INSTRUCTIONS>";
const AMBIENTE = "<environment_context>\n  <cwd>/home/fake/loja-aurora</cwd>\n</environment_context>";
const INSTRUCOES = "<user_instructions>\nResponda em português.\n</user_instructions>";

/** Uma execução (id 1) com as mensagens de usuário dadas, na ordem, e uma resposta depois delas. */
function cena(source: "claude-code" | "codex", mensagens: (string | [string, "cortada"])[]) {
  const db = novoBanco();
  run(db, 1, "Worker Aurora", source, em(0), em(100));
  mensagens.forEach((m, i) => {
    const cortada = Array.isArray(m);
    ev(db, i + 1, 1, em(i + 1), "message", "user", null, cortada ? m[0] : m, 0, cortada ? 1 : 0);
  });
  use(db, 1, 1, em(50), source);
  ev(db, 40, 1, em(source === "codex" ? 49 : 51), "message", "assistant", null, "Vitrine pronta.");
  return db;
}

const passos = async (db: any) => (await (await chama(db, ROTA_PASSOS, "1")).json()) as any;
const arquivo = async (db: any) => (await (await chama(db, ROTA_JSON, "1")).json()) as any;
/** O que o botão do contexto mostra: a entrada e a saída de cada item. */
const noBotao = (db: any, contexto: { id: string }[]) =>
  contexto.map((c) => {
    const io = spanIo(db, 1, c.id);
    return [...(io?.input ?? []), ...(io?.output ?? [])].map((m) => m.text).join("\n");
  });
const PAPEIS = ["user", "assistant", "tool", "tool_call", "thinking"];

describe("R-25: o pedido de verdade", () => {
  test.each([
    ["TPP-1 preâmbulo do Orca", undefined],
    ["TPP-2 a outra abertura do Orca", "Please carry out this task from my Orca coordinator."],
  ])("%s: recebeu é o texto depois de '=== TASK ===', e o preâmbulo fica inteiro no contexto e no JSON", async (_, abertura) => {
    const db = cena("claude-code", [comTarefa(PEDIDO, abertura)]);
    const p = await passos(db);
    expect(p.recebeu).toMatchObject({ role: "user", text: PEDIDO });
    expect(p.contexto).toHaveLength(1);
    // com nome de papel, o painel jogaria no contexto todas as mensagens desse papel
    expect(PAPEIS).not.toContain(p.contexto[0].nome);
    const preambulo = orca(abertura).trim();
    expect(p.contexto[0].caracteres).toBeGreaterThanOrEqual(preambulo.length);
    const [texto] = noBotao(db, p.contexto);
    expect(texto).toContain(preambulo);
    expect(texto).not.toContain("Monte a vitrine");
    const j = await arquivo(db);
    expect(j.contexto[0]).toMatchObject({ texto: expect.stringContaining(preambulo), cortado: false, fonte: "t.jsonl:101" });
    expect(j.contexto[0].texto).not.toContain("Monte a vitrine");
  });

  test("TPP-3 sem nada depois de '=== TASK ===', recebeu é null e o preâmbulo fica no contexto", async () => {
    const p = await passos(cena("claude-code", [comTarefa("  \n")]));
    expect(p.recebeu).toBeNull();
    expect(p.contexto).toHaveLength(1);
  });

  test("TPP-4 no Codex, AGENTS.md, ambiente e instruções vão para o contexto e vale a mensagem seguinte, também no veredito", async () => {
    const db = cena("codex", [AGENTS, AMBIENTE, INSTRUCOES, PEDIDO]);
    judgment(db, 1, "UPHELD");
    const p = await passos(db);
    expect(p.recebeu).toMatchObject({ text: PEDIDO });
    expect(p.contexto).toHaveLength(3);
    expect(noBotao(db, p.contexto)).toEqual([AGENTS, AMBIENTE, INSTRUCOES]);
    expect(spanIo(db, 1, "j1")!.input.map((m) => m.text)).toEqual([PEDIDO]);
    const j = await arquivo(db);
    expect(j.contexto.map((c: any) => c.texto)).toEqual([AGENTS, AMBIENTE, INSTRUCOES]);
    expect(j.passos.find((x: any) => x.id === "j1").recebeu.map((m: any) => m.text)).toEqual([PEDIDO]);
  });

  test("TPP-5 WORKER do Codex aberto pelo Orca: o ambiente e o preâmbulo vão para o contexto", async () => {
    const db = cena("codex", [AMBIENTE, comTarefa(PEDIDO)]);
    const p = await passos(db);
    expect(p.recebeu).toMatchObject({ text: PEDIDO });
    expect(p.contexto).toHaveLength(2);
    expect(noBotao(db, p.contexto).join("\n")).toContain("You are working inside Orca");
  });

  test("TPP-6 contexto do Codex que entrou cortado no banco (sem o fecho) continua sendo contexto", async () => {
    const p = await passos(cena("codex", [["# AGENTS.md instructions for /home/fake/loja-aurora\n\n<INSTRUCTIONS>\nRegras sem fim", "cortada"], PEDIDO]));
    expect(p.recebeu).toMatchObject({ text: PEDIDO });
    expect(p.contexto).toHaveLength(1);
  });

  test("TPP-7 só com texto automático, recebeu é null", async () => {
    const p = await passos(cena("codex", [AGENTS, AMBIENTE]));
    expect(p.recebeu).toBeNull();
    expect(p.contexto).toHaveLength(2);
  });

  test("TPP-8 (guarda) pedido de gente que só cita o preâmbulo, o marcador ou a marca do ambiente continua inteiro", async () => {
    for (const [source, texto] of [
      ["claude-code", "Explique a linha \"You are working inside Orca\" e o marcador\n=== TASK ===\nda Loja Aurora."],
      ["codex", "<environment_context> o que essa marca quer dizer na Loja Aurora?"],
    ] as const) {
      const p = await passos(cena(source, [texto]));
      expect(p.recebeu, source).toMatchObject({ text: texto });
      expect(p.contexto, source).toEqual([]);
    }
  });
});

test("TJ-INTEGRAL: o download integral inclui pedido e entrega de uma sessão sem passos", async () => {
  const db = novoBanco();
  run(db, 1, "Worker Aurora", "codex", em(0), em(100));
  const entrega = "Vitrine pronta.";
  ev(db, 1, 1, em(1), "message", "user", null, PEDIDO);
  ev(db, 2, 1, em(2), "message", "assistant", null, entrega);

  const tela = await passos(db);
  expect(tela.passos).toEqual([]);
  expect(tela.recebeu).toMatchObject({ role: "user", text: PEDIDO });
  expect(tela.entregou).toMatchObject({ role: "assistant", text: entrega });
  expect(await arquivo(db)).toMatchObject({
    passos: [],
    recebeu: tela.recebeu,
    entregou: tela.entregou,
  });
});
