// Tarefa 312 (dashboard-tres-tempos), B-2, B-3, B-4, B-7, B-12: a conta dos três tempos da faixa "Tempo dos agentes".
// Dados inventados (fa-alfa, fa-vazia, Sem factory). Cada número esperado tem a conta ao lado (hora = 3.600.000 ms; minuto = 60.000 ms).
// Funções novas: `tresTempos` (src/lib/tempos.ts) e `trabalhoDeAgente` (src/server/tokenomics.ts).
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { custosEmCentavos, tresTempos } from "../../src/lib/tempos";
import { dashboard } from "../../src/server/dashboard";
import { donasDe, SEM_FACTORY, type Declaracao } from "../../src/server/factories";
import { finops } from "../../src/server/metrics";
import { trabalhoDeAgente } from "../../src/server/tokenomics";
import { asstRow, config, ingest, tmp, userRow, writeLines } from "./helpers";

const MIN = 60_000;
const H = 3_600_000;
const MODELO = "claude-sonnet-5-5";
// 15/12/2026 10:00 em São Paulo (UTC-3); quarta-feira 16/12 12:00 é o "agora" dos números de semana (semana de 14/12 a 20/12)
const T = (min: number) => new Date(Date.parse("2026-12-15T10:00:00-03:00") + min * MIN).toISOString();
const AGORA = new Date("2026-12-16T12:00:00-03:00");
const JANELA = { from: new Date("2026-12-14T03:00:00Z"), to: new Date("2026-12-21T03:00:00Z") };

/** Uma chamada de ferramenta (tool_use) com uso, no instante `ts`. */
const chamada = (sessao: string, ts: string, ref: string, nome: string): any => ({
  ...asstRow(sessao, ts, `${ref}-msg`, MODELO, 1, 1),
  message: {
    id: `${ref}-msg`, type: "message", role: "assistant", model: MODELO, content: [{ type: "tool_use", id: ref, name: nome, input: {} }],
    usage: { input_tokens: 1, output_tokens: 1, cache_creation_input_tokens: 0, cache_creation: { ephemeral_5m_input_tokens: 0, ephemeral_1h_input_tokens: 0 }, cache_read_input_tokens: 0 },
  },
});
/** O resultado (tool_result) da chamada `ref`, no instante `ts`. */
const resultado = (sessao: string, ts: string, ref: string): any => ({
  type: "user", uuid: `${sessao}-${ref}-r`, sessionId: sessao, cwd: "/fake/p", gitBranch: "main", timestamp: ts,
  message: { role: "user", content: [{ type: "tool_result", tool_use_id: ref, content: "ok" }] },
});

/** Uma sessão: a pergunta do dono às 10h, uma chamada `nome` na mesma hora e o resultado `fimMin` depois. */
function sessao(nome: string, ferramenta: string, fimMin: number) {
  return [userRow(nome, T(0), "vai", 0), chamada(nome, T(0), `${nome}-t`, ferramenta), resultado(nome, T(fimMin), `${nome}-t`)];
}

async function banco(sessoes: [string, string, number][]) {
  const dir = tmp();
  for (const [nome, ferramenta, fimMin] of sessoes) writeLines(join(dir, "claude", "p", `${nome}.jsonl`), sessao(nome, ferramenta, fimMin));
  return (await ingest(config(dir))).db;
}

/** Quantas vezes o banco é preparado (`db.raw.prepare`) enquanto `rodar` roda. */
function consultas(db: any, rodar: () => void): number {
  const raw = db.raw;
  const original = raw.prepare.bind(raw);
  let n = 0;
  raw.prepare = (...args: any[]) => {
    n++;
    return (original as any)(...args);
  };
  try {
    rodar();
  } finally {
    raw.prepare = original;
  }
  return n;
}

describe("dashboard-tres-tempos: a conta dos três tempos (B-2, B-3, B-4, B-7, B-12)", () => {
  test("TD-U0 arredonda custos por parcela e fecha no total em centavos, sem tirar uma parte do total", () => {
    const total = 1_234_567_890;
    const agentes = 987_654_321;
    const bots = total - agentes;
    const partes = custosEmCentavos(total, agentes, bots);
    expect(partes).toEqual({ agentes: 990_000_000, bots: 240_000_000 });
    expect(partes!.agentes + partes!.bots).toBe(Math.round(total / 10_000_000) * 10_000_000);
    expect(custosEmCentavos(total, null, bots)).toBeNull();
  });
  test("TD-U1 soma em horas inteiras: as três colunas somam o total arredondado; sem dado e negativo não viram número", () => {
    // 120,4 h de total, 40,2 h de agentes, 10,4 h de bots. Arredondados: 120, 40, 10. Só aberto = 120 − 40 − 10 = 70. Soma: 40 + 10 + 70 = 120. Trabalho = 40 + 10 = 50.
    expect(tresTempos(120.4 * H, 40.2 * H, 10.4 * H)).toEqual({ agentes: 40, bots: 10, aberto: 70, trabalho: 50 });
    // 100,5 h arredonda para 101 (Math.round). Agentes 50,4 → 50; bots 50,4 → 50. Só aberto = 101 − 50 − 50 = 1. Trabalho = 50 + 50 = 100.
    expect(tresTempos(100.5 * H, 50.4 * H, 50.4 * H)).toEqual({ agentes: 50, bots: 50, aberto: 1, trabalho: 100 });
    // dentro de uma factory a conta é a mesma sem os bots: 120,4 − 40,2 = 80,2 → 80. Bots fica `null` (a coluna mostra "–"); trabalho = 40.
    expect(tresTempos(120.4 * H, 40.2 * H, null)).toEqual({ agentes: 40, bots: null, aberto: 80, trabalho: 40 });
    // sem total: nada a mostrar, nem zero (B-7)
    expect(tresTempos(null, 1 * H, 1 * H)).toBeNull();
    // sem a conta de agentes (resposta antiga): agentes, trabalho e só aberto ficam `null`; o bots de 10,4 h ainda sai (10 h)
    expect(tresTempos(120.4 * H, null, 10.4 * H)).toEqual({ agentes: null, bots: 10, aberto: null, trabalho: null });
    // agentes 5,6 → 6 e bots 4,6 → 5; total 10,4 → 10. Só aberto = 10 − 6 − 5 = −1: "sem dado" (`null`), nunca negativo. Trabalho = 6 + 5 = 11.
    expect(tresTempos(10.4 * H, 5.6 * H, 4.6 * H)).toEqual({ agentes: 6, bots: 5, aberto: null, trabalho: 11 });
  });

  test("TD-U5 o título é só o trabalho: agentes das factories mais os bots; o parado de 1.340 h fica de fora; sem agentes, o título não tem número (A-1, R-1, R-2)", () => {
    // 2.019 h de total = 546 h de agentes + 133 h de bots + 1.340 h paradas. Trabalho = 546 + 133 = 679. O parado não entra.
    expect(tresTempos(2019 * H, 546 * H, 133 * H)).toEqual({ agentes: 546, bots: 133, aberto: 1340, trabalho: 679 });
    // dentro de uma factory: total 600 h, agentes 546 h, bots `null`. Trabalho = 546; só aberto = 600 − 546 = 54.
    expect(tresTempos(600 * H, 546 * H, null)).toEqual({ agentes: 546, bots: null, aberto: 54, trabalho: 546 });
    // sem a conta de agentes, o título não cai para os bots: trabalho `null` (nunca 133 nem zero)
    expect(tresTempos(2019 * H, null, 133 * H)).toEqual({ agentes: null, bots: 133, aberto: null, trabalho: null });
  });

  test("TD-U2 agentes: um comando de 25 min conta 25; uma pergunta que esperou você por 3 h conta zero (B-3)", async () => {
    const db = await banco([
      ["comando", "Bash", 25], // pergunta às 10h, comando de 25 min: a espera de 25 min cabe na janela do Bash, conta
      ["pergunta", "AskUserQuestion", 180], // pergunta de 3 h: a espera é da pessoa, não conta
    ]);
    // 25 min do comando + 0 da pergunta = 25 min = 1.500.000 ms (todas as execuções caem em SEM_FACTORY, sem declaração)
    const porFactory = trabalhoDeAgente(db, JANELA, donasDe(db).dona);
    expect(Object.values(porFactory).reduce((s, v) => s + v, 0)).toBe(25 * MIN);
    db.close();
  });

  test("TD-U3 por factory: as horas de agente saem da execução da factory; Sem factory tem os bots e o custo do FinOps do mesmo recorte (B-3, B-4, entrada)", async () => {
    const db = await banco([
      ["alfa", "Bash", 25], // 25 min na factory fa-alfa
      ["bots", "Bash", 40], // 40 min em Sem factory (conversa com os bots)
    ]);
    const runs = db.raw.prepare("SELECT id, external_id FROM run").all() as { id: number; external_id: string }[];
    const dona = new Map(runs.map((r) => [r.id, r.external_id.startsWith("alfa") ? "fa-alfa" : SEM_FACTORY]));
    // a declaração inventada: uma factory com trabalho (fa-alfa) e uma sem execução (fa-vazia, a entrada)
    const declaracao = { declaradas: [{ id: "fa-alfa", nome: "Factory Alfa", resumo: "inventada", repos: [] }, { id: "fa-vazia", nome: "Factory Vazia", resumo: "inventada", repos: [] }], avisos: [] } as unknown as Declaracao;
    const d = dashboard(db, "semana", AGORA, declaracao, dona);
    // conta: 25 min de fa-alfa, 40 min de Sem factory, 65 min no total
    expect(d.porFactory["fa-alfa"].trabalho.ms).toBe(25 * MIN);
    expect(d.porFactory[SEM_FACTORY].trabalho.ms).toBe(40 * MIN);
    expect(d.trabalho.ms).toBe(65 * MIN); // 25 + 40
    // factory sem execução no período: zero verdadeiro (não há execução), não "sem dado"
    expect(d.porFactory["fa-vazia"].trabalho.ms).toBe(0);
    // o custo dos bots é o do FinOps de "Sem factory" no mesmo período (a mesma conta, sem conta nova)
    const finopsSem = finops(db, { period: "semana", now: AGORA, factory: SEM_FACTORY } as never, () => dona, new Map());
    expect(d.porFactory[SEM_FACTORY].custo.nanoUsd).toBe(finopsSem.total.nanoUsd);
    db.close();
  });

  test("TD-U4 consulta fixa: `dashboard()` faz o mesmo número de consultas com 2 execuções e com 40 (nada de consulta por execução) (B-12)", async () => {
    const pequeno = await banco([["a1", "Bash", 25], ["a2", "Bash", 20]]);
    const grande = await banco(Array.from({ length: 40 }, (_, i) => [`e${i}`, "Bash", 15 + (i % 7)] as [string, string, number]));
    const SEM_DECLARACAO = { declaradas: [], avisos: [] } as unknown as Declaracao;
    const n = (db: any) => {
      const dona = donasDe(db).dona; // fora da conta: só a rota de `dashboard()` entra na contagem
      return consultas(db, () => dashboard(db, "semana", AGORA, SEM_DECLARACAO, dona));
    };
    // mesma forma de consulta: 40 execuções não somam consultas (uma por execução seria 40 a mais)
    const [a, b] = [n(pequeno), n(grande)];
    expect(a, "a contagem pegou as consultas (não é zero)").toBeGreaterThan(0);
    expect(b, `consultas com 2 execuções: ${a}; com 40: ${b}`).toBe(a);
    pequeno.close();
    grande.close();
  });
});
