// T5 nomes-repetidos: nomes iguais na mesma execução levam a hora (regra 2.4); nunca UUID.
// Casos: N1 nome único fica igual; N2 oito juízes iguais viram oito nomes com a hora; N3 mesma hora no segundo ganha (n);
// N4 sem hora registrada diz "hora não registrada"; N5 só os repetidos mudam; N6 a hora é de America/Sao_Paulo;
// N7 a Tabela usa o nome que já tem a hora, inteiro no title e cortado só na parte do nome; N8 sem entrada, mapa vazio.
import { expect, test } from "vitest";
import { celulas } from "../../src/components/Tabela";
import { comHora } from "../../src/lib/titulo";

const item = (id: number, texto: string, inicio: string | null) => ({ id, texto, inicio });
const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;

test("N1 nome único fica como está", () => {
  expect(comHora([item(1, "supervisor", "2026-12-14T12:00:00Z"), item(2, "worker", "2026-12-14T12:00:00Z")])).toEqual(new Map([[1, "supervisor"], [2, "worker"]]));
});

test("N2 oito juízes com o mesmo nome viram oito nomes diferentes, cada um com a hora do início", () => {
  const juizes = Array.from({ length: 8 }, (_, i) => item(10 + i, "avaliador gpt-6.3-astra", `2026-12-14T12:0${i}:07Z`));
  const nomes = [...comHora(juizes).values()];
  expect(new Set(nomes).size).toBe(8);
  expect(nomes[0]).toBe("avaliador gpt-6.3-astra · 09:00:07");
  expect(nomes[7]).toBe("avaliador gpt-6.3-astra · 09:07:07");
});

test("N3 repetidos que começam no mesmo segundo ganham (1), (2), na ordem do id", () => {
  const m = comHora([item(5, "juiz", "2026-12-14T12:00:00Z"), item(3, "juiz", "2026-12-14T12:00:00Z"), item(9, "juiz", "2026-12-14T12:00:01Z")]);
  expect(m.get(3)).toBe("juiz · 09:00:00 (1)");
  expect(m.get(5)).toBe("juiz · 09:00:00 (2)");
  expect(m.get(9)).toBe("juiz · 09:00:01");
});

test("N4 repetidos sem hora de início dizem hora não registrada, e diferem entre si", () => {
  const m = comHora([item(1, "juiz", null), item(2, "juiz", "isto não é uma data")]);
  expect(m.get(1)).toBe("juiz · hora não registrada (1)");
  expect(m.get(2)).toBe("juiz · hora não registrada (2)");
});

test("N5 só os repetidos levam a hora; os outros ficam iguais", () => {
  const m = comHora([item(1, "a", "2026-12-14T12:00:00Z"), item(2, "b", "2026-12-14T12:00:00Z"), item(3, "b", "2026-12-14T12:01:00Z")]);
  expect(m.get(1)).toBe("a");
  expect(m.get(2)).toBe("b · 09:00:00");
  expect(m.get(3)).toBe("b · 09:01:00");
});

test("N6 a hora é a de America/Sao_Paulo, com 24 horas", () => {
  const m = comHora([item(1, "x", "2026-12-14T02:03:04Z"), item(2, "x", "2026-12-14T23:59:59Z")]);
  expect(m.get(1)).toBe("x · 23:03:04"); // 14/12 02:03Z = 13/12 23:03 em São Paulo
  expect(m.get(2)).toBe("x · 20:59:59");
});

test("N7 a Tabela mostra o nome que recebe, sem UUID, com o nome inteiro no title", () => {
  const no = { id: 1, externalId: "a1", name: "judge", role: "judge", papel: "juiz", especialista: null, catalogo: null, status: "done", statusInferred: false, model: "gpt-6.3-astra", source: "codex", maxContext: null, judgment: null, effort: null,
    own: { tokens: { input: 1, output: 1, cacheWriteShort: 0, cacheWriteLong: 0, cacheRead: 0, reasoning: null, total: 2 }, nanoUsd: 1, missing: 0, calls: 1, agents: 1, startedAt: "2026-12-14T12:00:00Z", endedAt: "2026-12-14T12:01:00Z", durationMs: 60000 } } as any;
  const c = celulas(no, 0, "avaliador gpt-6.3-astra · 09:00:00");
  expect(c.nome.texto).toBe("avaliador gpt-6.3-astra · 09:00:00");
  expect(c.nome.completo).toBe("avaliador gpt-6.3-astra · 09:00:00");
  expect(c.nome.texto).not.toMatch(UUID);
  expect(celulas(no, 0).nome.texto).toBe("avaliador gpt-6.3-astra"); // sem o 3º argumento, como antes
});

test("N8 sem itens, mapa vazio", () => {
  expect(comHora([])).toEqual(new Map());
});
