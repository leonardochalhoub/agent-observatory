// Aba de épicos, folha agile-registro-leitura: o registro dos épicos lido de uma pasta inventada (sem banco, sem o registro real).
// Dados 100% inventados ("Loja Aurora"). Cada caso cria a sua pasta com `tmp()`.
import { appendFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, test, vi } from "vitest";
import { lerRegistro } from "../../src/server/agile/registro";
import { tmp } from "./helpers";

afterEach(() => vi.unstubAllEnvs());

const j = (o: object) => JSON.stringify(o);
const FABRICA = { tipo: "factory", id: "loja-aurora", sigla: "LAU" };
const EPICO = { tipo: "epico", chave: "EP-1", factory: "loja-aurora", nome: "Vitrine", objetivo: "Expor os produtos", pronto_quando: "Vitrine no ar", cor: "terracota" };
const HIST = { tipo: "historia", numero: 101, epico: "EP-1", pontos: 3, origem: "estimado", porque: "parecida com a 99" };

/** Uma pasta inventada com `factory.jsonl` escrito com estas linhas; `fim` sem quebra deixa a última linha meia. */
function registro(linhas: string[], fim = "\n"): string {
  const dir = tmp();
  writeFileSync(join(dir, "factory.jsonl"), linhas.join("\n") + fim);
  vi.stubEnv("OBS_AGILE", dir);
  return dir;
}

test("R-1 a última linha de cada campo vale, e campo que não veio fica como estava", () => {
  // pontos: 3 (estimado), depois 5 (medido, porque "x"): a última linha vence
  registro([j(FABRICA), j(EPICO), j(HIST), j({ ...HIST, pontos: 5, origem: "medido", porque: "x" }), j({ ...EPICO, nome: "Vitrine nova" })]);
  const r = lerRegistro();
  expect(r.historias.get(101)).toEqual({ numero: 101, epico: "EP-1", pontos: { valor: 5, origem: "medido", porque: "x" } });
  // o épico mudou de nome; objetivo e pronto_quando vieram na primeira linha e não somem
  expect(r.epicos.get("EP-1")).toEqual({ chave: "EP-1", factory: "loja-aurora", nome: "Vitrine nova", objetivo: "Expor os produtos", prontoQuando: "Vitrine no ar", cor: "terracota" });
  expect(r.avisos).toEqual([]);
});

test("R-2 linha estragada conta em avisos e não para o resto; pontos fora da escala e chave inválida também contam", () => {
  // linhas com problema: 1 não é JSON + 1 pontos=4 (fora de 1,2,3,5,8,13,21) + 1 chave "XX" + 1 numero 0 = 4 contadas
  registro([j(FABRICA), "{não é json", j(EPICO), j({ ...HIST, pontos: 4 }), j({ ...EPICO, chave: "XX" }), j({ ...HIST, numero: 0 }), j(HIST)]);
  const r = lerRegistro();
  expect(r.avisos).toEqual([{ tipo: "linha-ilegivel", n: 4 }]);
  expect(r.historias.get(101)?.pontos?.valor).toBe(3);
});

test("R-3 última linha sem quebra e ilegível ainda está sendo escrita: espera, não conta", () => {
  registro([j(FABRICA), j(EPICO), j(HIST), '{"tipo":"historia","numero":10'], "");
  const r = lerRegistro();
  expect(r.avisos).toEqual([]);
  expect(r.historias.has(10)).toBe(false);
  expect(r.historias.get(101)?.pontos?.valor).toBe(3);
});

test("R-3b a mesma linha ilegível com quebra no fim já é linha estragada: conta 1", () => {
  registro([j(FABRICA), j(EPICO), '{"tipo":"historia","numero":10']);
  expect(lerRegistro().avisos).toEqual([{ tipo: "linha-ilegivel", n: 1 }]);
});

test("R-4 tipo desconhecido é de uma Factory mais nova: pula sem contar", () => {
  registro([j({ tipo: "nova-coisa", x: 1 }), j(EPICO), j(HIST)]);
  const r = lerRegistro();
  expect(r.avisos).toEqual([]);
  expect(r.historias.get(101)?.epico).toBe("EP-1");
});

test("R-5 história que aponta para épico que não existe fica sem épico; desfazer o épico também", () => {
  registro([j(FABRICA), j(HIST), j({ tipo: "historia", numero: 102, epico: "EP-9" }), j({ tipo: "historia", numero: 103, epico: "EP-1" }), j({ tipo: "historia", numero: 103, epico: null })]);
  const r = lerRegistro();
  expect(r.historias.get(101)?.epico, "EP-1 não foi escrito").toBeNull();
  expect(r.historias.get(102)?.epico, "EP-9 não existe").toBeNull();
  expect(r.historias.get(103)?.epico, "desfeito com null").toBeNull();
});

test("R-6 sem o arquivo: sem-registro, nenhum épico, nenhuma história", () => {
  vi.stubEnv("OBS_AGILE", tmp());
  const r = lerRegistro();
  expect(r.avisos).toEqual([{ tipo: "sem-registro" }]);
  expect(r.epicos.size).toBe(0);
  expect(r.historias.size).toBe(0);
});

test("R-7 duas leituras não duplicam; a Factory escreve no meio da leitura: a meia linha espera e a seguinte entra", () => {
  const dir = registro([j(FABRICA), j(EPICO), j(HIST)]);
  const a = lerRegistro();
  const b = lerRegistro();
  expect(b).toEqual(a);
  expect(b.historias.size).toBe(1);
  // a Factory acrescenta uma linha pela metade (sem quebra): o painel espera; completa a linha e a próxima leitura a vê
  appendFileSync(join(dir, "factory.jsonl"), '{"tipo":"historia","numero":102,"epico":"EP-1"');
  expect(lerRegistro().historias.has(102)).toBe(false);
  appendFileSync(join(dir, "factory.jsonl"), ',"pontos":5,"origem":"medido","porque":null}\n');
  const depois = lerRegistro();
  expect(depois.historias.get(102)?.pontos).toEqual({ valor: 5, origem: "medido", porque: null });
  expect(depois.avisos).toEqual([]);
});

test("R-8 sigla: a do registro; sem ela, as três primeiras letras do id em maiúsculas", () => {
  registro([j(FABRICA), j({ tipo: "factory", id: "padaria-azul" })]);
  const r = lerRegistro();
  expect(r.factories.get("loja-aurora")?.sigla).toBe("LAU");
  expect(r.factories.get("padaria-azul")?.sigla).toBe("PAD");
});

test("R-9 os testes leem uma pasta inventada: OBS_AGILE vem do vitest e não é a pasta do registro real", () => {
  const dir = process.env.OBS_AGILE;
  expect(dir, "vitest.config.ts define OBS_AGILE para todo teste").toBeTruthy();
  // o checkout fica dentro da pasta pessoal, então a proibida é só a do registro real (e o que estiver dentro dela)
  const real = join(homedir(), ".local", "share", "factory");
  expect(dir!.startsWith(real), "a pasta do teste não é a do registro real").toBe(false);
});
