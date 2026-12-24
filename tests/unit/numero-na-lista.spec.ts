// Tarefa 243, folha numero-na-lista: os textos novos nas tabelas de src/i18n (três idiomas, mesmos lugares) e as duas
// funções puras da faixa que esta folha muda (o link da aba Factories e a ordem da lista).
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { comFactory } from "../../src/components/FactoryNoTopo";

const RAIZ = join(__dirname, "..", "..");
const IDIOMA = join(RAIZ, "src", "i18n");
const tabelas = readdirSync(IDIOMA)
  .filter((f) => f.endsWith(".json"))
  .map((f) => JSON.parse(readFileSync(join(IDIOMA, f), "utf8")) as Record<string, string[]>);
const tudo = Object.assign({}, ...tabelas) as Record<string, string[]>;
const lugares = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort();

// as linhas de E que esta folha usa (português, espanhol, inglês); as que já existem nas tabelas também são conferidas
const TEXTOS: [string, string, string][] = [
  ["A factory «{nome}» ainda não tem tarefas.", "La factory «{nome}» todavía no tiene tareas.", "The “{nome}” factory has no tasks yet."],
  ["As provas valem para todas as factories.", "Las pruebas valen para todas las factories.", "The evidence covers all factories."],
  ["Todas as factories", "Todas las factories", "All factories"],
  ["{n} tarefas", "{n} tareas", "{n} tasks"],
  ["{n} tarefa", "{n} tarea", "{n} task"],
  ["Nenhuma tarefa neste filtro", "Ninguna tarea con este filtro", "No tasks match this filter"],
  ["Limpar filtros", "Quitar filtros", "Clear filters"],
  ["Tudo ({n})", "Todo ({n})", "All ({n})"],
];

describe("NU-1 (E, R-14): os textos da folha estão nas tabelas, nos três idiomas e com os mesmos lugares", () => {
  // NU-1 (B-3, B-7 e E): cada texto existe em alguma tabela, com o espanhol e o inglês de E, e os mesmos lugares.
  // Chave só pode estar em um arquivo (idioma.spec.ts): o novo fica em listas.json (tarefas) ou casca.json (provas).
  test("NU-1: cada texto de E está nas tabelas, com o espanhol e o inglês dele e os mesmos lugares", () => {
    for (const [pt, es, en] of TEXTOS) {
      expect(tudo[pt], `chave ausente: ${pt}`).toBeDefined();
      expect(tudo[pt], pt).toEqual([es, en]);
      for (const texto of [es, en]) expect(lugares(texto), `${pt}: lugares`).toEqual(lugares(pt));
    }
  });
});

describe("NU-2 (B-8, R-17): o nome do estado é 'Esperando', como no quadro", () => {
  // NU-2: "Aguardando" não aparece na aba Tarefas nem nas tabelas (guarda: já vale hoje, e protege a volta).
  test("NU-2: a palavra Aguardando não aparece em Tarefas.tsx nem nas tabelas", () => {
    expect(readFileSync(join(RAIZ, "src", "components", "Tarefas.tsx"), "utf8")).not.toContain("Aguardando");
    for (const f of readdirSync(IDIOMA).filter((x) => x.endsWith(".json"))) {
      expect(readFileSync(join(IDIOMA, f), "utf8"), f).not.toContain("Aguardando");
    }
  });
});

describe("NU-3 (B-8): o link de cada aba leva a factory escolhida para a página dela", () => {
  // NU-3: /factories com factory vira /factories/<id>; as outras abas seguem com ?factory=; sem factory, o link fica como veio.
  test("NU-3: comFactory leva /factories à página da factory e mantém ?factory= nas outras", () => {
    expect(comFactory("/factories", "padaria")).toBe("/factories/padaria");
    expect(comFactory("/tarefas", "padaria")).toBe("/tarefas?factory=padaria");
    expect(comFactory("/factories", null)).toBe("/factories");
  });
});
