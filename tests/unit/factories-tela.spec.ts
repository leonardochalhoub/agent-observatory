// F17 aba-factories: o que a tela diz com a resposta de /api/factories. Funções puras.
import { expect, test } from "vitest";

const AGORA = Date.parse("2026-12-22T22:00:00.000Z");
const antes = (min: number) => new Date(AGORA - min * 60_000).toISOString();
const modulo = async (): Promise<any> => {
  const mod: any = await import("../../src/lib/factories").catch(() => ({}));
  expect(typeof mod.seloDaFactory, "src/lib/factories.ts exporta seloDaFactory").toBe("function");
  return mod;
};
const tarefa = (numero: number, estado: string | null, atualizadaEm: string | null, agora = false) => ({ numero, titulo: `T${numero}`, estado, atualizadaEm, execucoes: 1, agora });

test("FL-1 há quanto tempo, em palavras: minutos, horas e, a partir de 48 h, dias", async () => {
  const { haQuanto } = await modulo();
  const casos: [number, string][] = [[0, "há pouco"], [0.9, "há pouco"], [1, "há 1 min"], [59, "há 59 min"], [60, "há 1 h"], [47 * 60 + 59, "há 47 h"], [48 * 60, "há 2 dias"], [10 * 24 * 60, "há 10 dias"]];
  for (const [min, quer] of casos) expect(haQuanto(antes(min), AGORA), `${min} min`).toBe(quer);
});

test("FL-2 o selo diz o estado em palavras e usa a cor do mesmo estado na arquitetura", async () => {
  const { seloDaFactory, seloDaTarefa } = await modulo();
  const selo = (estado: string, ultimaAtividade: string | null = null) => seloDaFactory({ estado, ultimaAtividade }, AGORA);
  expect(selo("trabalhando", antes(1))).toEqual({ simbolo: "●", texto: "Trabalhando agora", cor: "andamento" });
  expect(selo("esperando-voce", antes(90))).toEqual({ simbolo: "◐", texto: "Esperando você", cor: "esperando" });
  expect(selo("parada", antes(180))).toEqual({ simbolo: "○", texto: "Parada há 3 h", cor: "ocioso" });
  expect(selo("sem-registro")).toEqual({ simbolo: "–", texto: "Ainda sem registro", cor: "sem-resultado" });
  expect(["needs_you", "in_progress", "waiting", "planned", "done", "canceled"].map((e) => seloDaTarefa(e).texto)).toEqual(["Esperando você", "Em andamento", "Esperando", "Planejada", "Concluída", "Cancelada"]);
  for (const e of [null, "coisa_nova"]) expect(seloDaTarefa(e)).toEqual({ simbolo: "–", texto: "Estado desconhecido", cor: "sem-resultado" });
});

test("FL-3 as tarefas saem na ordem: alguém trabalhando, espera o dono, a mexida por último; e a contagem por situação", async () => {
  const { contagem, emOrdem } = await modulo();
  const lista = [tarefa(1, "done", antes(5)), tarefa(2, "needs_you", antes(900)), tarefa(3, "in_progress", antes(60), true), tarefa(4, "in_progress", antes(10)), tarefa(5, "planned", null), tarefa(6, "done", antes(5))];
  const copia = structuredClone(lista);
  expect(emOrdem(lista).map((t: any) => t.numero)).toEqual([3, 2, 6, 1, 4, 5]);
  expect(lista, "a lista recebida não muda").toEqual(copia);
  expect(contagem(lista)).toEqual({ andamento: 2, esperando: 1, concluidas: 2 });
  expect(contagem([])).toEqual({ andamento: 0, esperando: 0, concluidas: 0 });
});
