// Aba de épicos, folha agile-registro-factory: a factory de uma tarefa pelo épico dela (A-9), e a situação que `colunaDe` exporta (R-8).
// Registro, declaração de factories e tarefas inventados ("Loja Aurora", "Horta"). Nenhum arquivo real é lido.
import { writeFileSync, appendFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, expect, test, vi } from "vitest";
import { factoryDaTarefa, SEM_FACTORY } from "../../src/server/factories";
import { colunaDe } from "../../src/server/quadro";
import type { Tarefa } from "../../src/server/tarefas";
import { tmp } from "./helpers";

afterEach(() => vi.unstubAllEnvs());

/** Registro inventado com estas linhas; a declaração com duas factories, cada uma com o seu repositório. */
function cenario(linhas: string[]): void {
  const dir = tmp();
  writeFileSync(join(dir, "factory.jsonl"), linhas.map((l) => l + "\n").join(""));
  vi.stubEnv("OBS_AGILE", dir);
  const yaml = join(dir, "factories.yaml");
  writeFileSync(yaml, "- id: loja-aurora\n  nome: Loja Aurora\n  resumo: Vitrines inventadas\n  repos:\n    - repo-aurora\n- id: horta\n  nome: Horta\n  resumo: ''\n  repos:\n    - repo-horta\n");
  vi.stubEnv("OBS_FACTORIES", yaml);
}
const epico = (chave: string, factory: string) => JSON.stringify({ tipo: "epico", chave, factory, nome: `Épico ${chave}`, objetivo: "o", pronto_quando: "p", cor: "ocre" });
const historia = (numero: number, epicoChave: string | null) => JSON.stringify({ tipo: "historia", numero, epico: epicoChave });

/** Tarefa do Orca inventada, com o SUPERVISOR na execução 7 (o despacho da regra de hoje). */
const tarefa = (numero: number, over: Record<string, unknown> = {}): Tarefa =>
  ({ numero, titulo: `Cartão ${numero}`, estado: "in_progress", bot: "bot-a", criadaEm: null, atualizadaEm: null, terminadaEm: null, pergunta: null, espera: null, despachos: [{ execucoes: [7], estado: "done" }], execucoes: [7], ...over }) as unknown as Tarefa;
/** A execução 7 é da factory Horta (regra de hoje). */
const dona = new Map<number, string>([[7, "horta"]]);

test("F-1 A-9: tarefa com épico de Loja Aurora e supervisor da Horta conta na Loja Aurora", () => {
  cenario([epico("EP-1", "loja-aurora"), historia(101, "EP-1")]);
  expect(factoryDaTarefa(tarefa(101), dona)).toBe("loja-aurora");
});

test("F-2 épico de sem-factory vence o supervisor: a tarefa conta em Sem factory", () => {
  cenario([epico("EP-2", SEM_FACTORY), historia(101, "EP-2")]);
  expect(factoryDaTarefa(tarefa(101), dona)).toBe(SEM_FACTORY);
});

test("F-3 sem épico, vale a regra de hoje: o supervisor diz a Horta; sem supervisor, Sem factory", () => {
  cenario([epico("EP-1", "loja-aurora"), historia(101, null)]);
  expect(factoryDaTarefa(tarefa(101), dona)).toBe("horta");
  expect(factoryDaTarefa(tarefa(102, { despachos: [], execucoes: [] }), dona)).toBe(SEM_FACTORY);
});

test("F-4 épico cuja factory não está declarada não decide: vale a regra de hoje", () => {
  cenario([epico("EP-3", "fantasma"), historia(101, "EP-3")]);
  expect(factoryDaTarefa(tarefa(101), dona)).toBe("horta");
});

test("F-5 sem registro (pasta vazia): a regra de hoje, como nas abas que não mudam", () => {
  vi.stubEnv("OBS_AGILE", tmp());
  vi.stubEnv("OBS_FACTORIES", join(tmp(), "nao-existe.yaml"));
  expect(factoryDaTarefa(tarefa(101), dona)).toBe("horta");
});

test("F-6 o registro muda com a tarefa aberta: a próxima chamada vê a linha nova (sem reiniciar)", () => {
  cenario([epico("EP-1", "loja-aurora")]);
  expect(factoryDaTarefa(tarefa(101), dona)).toBe("horta");
  const dir = process.env.OBS_AGILE!;
  appendFileSync(join(dir, "factory.jsonl"), historia(101, "EP-1") + "\n");
  expect(factoryDaTarefa(tarefa(101), dona)).toBe("loja-aurora");
});

test("R-8 colunaDe (exportada): cancelada não tem coluna; as seis situações saem como no quadro", () => {
  expect(colunaDe(tarefa(1, { estado: "canceled" }))).toBeNull();
  expect(colunaDe(tarefa(2, { estado: "done" }))).toMatchObject({ coluna: "concluida", esperaVoce: false });
  expect(colunaDe(tarefa(3, { estado: "needs_you" }))).toMatchObject({ coluna: "esperando", esperaVoce: true });
  expect(colunaDe(tarefa(4, { estado: "waiting", espera: { text: "Aguarda o dono", instante: null } }))).toMatchObject({ coluna: "esperando", esperaVoce: false });
  expect(colunaDe(tarefa(5, { despachos: [{ estado: "working", execucoes: [] }] }))).toMatchObject({ coluna: "andamento" });
  expect(colunaDe(tarefa(6, { despachos: [{ estado: "failed", execucoes: [] }] }))).toMatchObject({ coluna: "erro" });
  expect(colunaDe(tarefa(7, { estado: "planned", despachos: [] }))).toMatchObject({ coluna: "planejada" });
});
