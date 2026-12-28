// Aba Agile, folha agile-muda-servidor, item B: as linhas de pontos, épico da tarefa e épico novo no `painel.jsonl` (leitura).
// Números e nomes inventados (tarefas 101 a 282, loja "Aurora", épicos EP-n). Cada teste cria a sua pasta; nada toca a pasta real.
// A gravação em várias linhas de uma vez é provada pela rota (agile-rotas.spec.ts), que é a única que escreve.
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { lePainel } from "../../src/server/painel-arquivo";

// 14:30 de São Paulo (UTC-3) = 17:30Z do dia 24/12/2026
const EM = "2026-12-24T17:30:00.000Z";
const EM_DEPOIS = "2026-12-24T18:05:00.000Z"; // 15:05 de São Paulo

let dir = "";
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "obs-painel-agile-"));
  vi.stubEnv("OBS_AGILE", dir);
});
afterEach(() => {
  vi.unstubAllEnvs();
  rmSync(dir, { recursive: true, force: true });
});

const arquivo = () => join(dir, "painel.jsonl");
let seq = 0;
/** Uma linha do painel com o cabeçalho de todo tipo (`v`, `id`, `em`, `quem`); `em` padrão é 14:30 de São Paulo. */
const linha = (o: object, em = EM): string => JSON.stringify({ v: 1, id: `00000000-0000-4000-8000-${String(++seq).padStart(12, "0")}`, em, quem: "dono", ...o }) + "\n";
const pontos = (tarefa: number, valor: number | null, antes: number | null, depois: number | null, em = EM) => linha({ tipo: "pontos", tarefa, valor, antes, depois }, em);
const epicoDaTarefa = (tarefa: number, valor: string | null, antes: string | null, depois: string | null) => linha({ tipo: "epico-da-tarefa", tarefa, valor, antes, depois });
const epico = (chave: string, factory: string, nome: string, objetivo: string, cor: string) => linha({ tipo: "epico", chave, factory, nome, objetivo, cor });

function escreve(...linhas: string[]): void {
  writeFileSync(arquivo(), linhas.join(""));
}

test("PA-1 (B) linha de pontos: a tarefa tem o valor do dono e a hora da linha; a linha entra nas mudanças", () => {
  escreve(pontos(276, 5, 3, 5));
  const p = lePainel() as any;
  expect(p.pontos, "Painel tem o mapa pontos").toBeInstanceOf(Map);
  // linha sem escala (legado) vale como a escala atual, "fib" (R-10; ver painel-escala.spec.ts)
  expect(p.pontos.get(276)).toEqual({ valor: 5, escala: "fib", em: EM });
  expect(p.mudancas).toEqual([expect.objectContaining({ tipo: "pontos", tarefa: 276, valor: 5, escala: "fib", antes: 3, depois: 5 })]);
  expect(p.versao).toBe(1);
});

test("PA-2 (B) valor nulo é 'voltar ao da Factory': tira o valor do mapa e a linha fica nas mudanças, na ordem", () => {
  escreve(pontos(276, 5, 3, 5), pontos(276, null, 5, 3));
  const p = lePainel() as any;
  // 2 linhas boas: 5 pôs o valor, null tirou; as duas ficam em mudancas
  expect(p.pontos.has(276)).toBe(false);
  expect(p.mudancas).toEqual([expect.objectContaining({ valor: 5 }), expect.objectContaining({ valor: null, antes: 5, depois: 3 })]);
  expect(p.versao).toBe(2);
});

test("PA-3 (B) épico da tarefa: o valor é a chave do épico; nulo tira do mapa e fica nas mudanças", () => {
  escreve(epicoDaTarefa(276, "EP-29", "EP-33", "EP-29"), epicoDaTarefa(276, null, "EP-29", "EP-33"));
  const p = lePainel() as any;
  expect(p.epicoDaTarefa, "Painel tem o mapa epicoDaTarefa").toBeInstanceOf(Map);
  expect(p.epicoDaTarefa.has(276)).toBe(false);
  expect(p.mudancas).toEqual([expect.objectContaining({ tipo: "epico-da-tarefa", valor: "EP-29" }), expect.objectContaining({ tipo: "epico-da-tarefa", valor: null })]);
  expect(p.versao).toBe(2);
});

test("PA-4 (B) épico novo: entra no mapa epicos com chave, factory, nome, objetivo e cor; não mexe nos pontos", () => {
  escreve(epico("EP-40", "aurora", "Boreal pronto", "", "ardosia"));
  const p = lePainel() as any;
  expect(p.epicos, "Painel tem o mapa epicos").toBeInstanceOf(Map);
  expect(p.epicos.get("EP-40")).toMatchObject({ chave: "EP-40", factory: "aurora", nome: "Boreal pronto", objetivo: "", cor: "ardosia" });
  expect(p.pontos.size).toBe(0);
  expect(p.versao).toBe(1);
});

test("PA-5 (B) a última linha de cada tarefa vale: duas abas, o último pontos é o que a tela mostra", () => {
  // 3 e depois 8: a de 8 é a última no arquivo, e o histórico guarda as duas
  escreve(pontos(276, 3, null, 3), pontos(276, 8, 3, 8));
  const p = lePainel() as any;
  expect(p.pontos.get(276)).toEqual({ valor: 8, escala: "fib", em: EM });
  expect(p.mudancas).toHaveLength(2);
});

test("PA-6 (B) antes velho não muda o valor: o valor gravado é o que vale, mesmo que o 'antes' não bata com o atual", () => {
  // o atual é 5, mas esta linha diz antes 1: a conta usa só o valor 8
  escreve(pontos(276, 5, null, 5), pontos(276, 8, 1, 8, EM_DEPOIS));
  const p = lePainel() as any;
  expect(p.pontos.get(276)).toEqual({ valor: 8, escala: "fib", em: EM_DEPOIS });
});

test("PA-7 (B) linha que não vale é pulada e não soma em versao: 13 ruins e 1 boa dão versao 1", () => {
  const ruins = [
    pontos(276, 4, null, 4), // fora da escala 1, 2, 3, 5, 8, 13, 21
    pontos(276, 0, null, 0), // zero não é escala
    pontos(276, 34, null, 34), // acima da escala
    linha({ tipo: "pontos", tarefa: 276, valor: "5", antes: null, depois: 5 }), // texto em vez de número
    linha({ tipo: "pontos", tarefa: 276, valor: 5.5, antes: null, depois: 5.5 }), // fora da escala (não é inteiro da escala)
    linha({ tipo: "pontos", tarefa: 0, valor: 5, antes: null, depois: 5 }), // tarefa 0 não existe
    epicoDaTarefa(276, "EP-x", null, "EP-x"), // chave fora de EP-n
    epicoDaTarefa(276, "XX-1", null, "XX-1"),
    epico("XX-1", "aurora", "Boreal", "", "ardosia"), // chave fora de EP-n
    epico("EP-41", "aurora", "Boreal", "", "azul"), // cor fora das oito
    epico("EP-42", "aurora", "", "", "ardosia"), // nome vazio
    epico("EP-43", "aurora", "a".repeat(71), "", "ardosia"), // nome com 71 letras
    epico("EP-44", "aurora", "Boreal", "b".repeat(301), "ardosia"), // objetivo com 301 letras
  ];
  // 13 ruins + 1 boa (pontos da tarefa 276 com 3)
  escreve(...ruins, pontos(276, 3, null, 3));
  const p = lePainel() as any;
  expect(p.versao).toBe(1);
  expect(p.pontos.get(276)).toEqual({ valor: 3, escala: "fib", em: EM });
  expect(p.epicoDaTarefa.size).toBe(0);
  expect(p.epicos.size).toBe(0);
  expect(p.mudancas).toHaveLength(1);
});

test("PA-8 (B) bordas que valem: escala nas pontas (1 e 21), nome com 70 letras, objetivo com 300 e cor 'pedra': 4 linhas dão versao 4", () => {
  escreve(
    pontos(1, 1, null, 1), // 1 é o menor da escala
    pontos(2, 21, null, 21), // 21 é o maior
    epico("EP-41", "aurora", "a".repeat(70), "b".repeat(300), "pedra"), // 70 e 300 letras são o limite
    epicoDaTarefa(2, "EP-41", null, "EP-41"),
  );
  const p = lePainel() as any;
  // 4 linhas boas: pontos 1, pontos 21, épico, épico da tarefa
  expect(p.versao).toBe(4);
  expect(p.pontos.get(1)?.valor).toBe(1);
  expect(p.pontos.get(2)?.valor).toBe(21);
  expect(p.epicos.get("EP-41")?.nome).toHaveLength(70);
  expect(p.epicos.get("EP-41")?.objetivo).toHaveLength(300);
});

test("PA-9 (B) nome com marcação e aspas é guardado como veio: a tela é que escapa", () => {
  escreve(epico("EP-42", "aurora", '<b>"Boreal"</b>', "", "rosa"));
  const p = lePainel() as any;
  expect(p.epicos.get("EP-42")?.nome).toBe('<b>"Boreal"</b>');
  expect(p.versao).toBe(1);
});

test("PA-10 (B) legado: um painel só com ordem e Revisão lê a mesma lista e a mesma Revisão, com os mapas novos vazios", () => {
  // 23/12 22:27 de São Paulo = 01:27Z do dia 24; a lista é a de antes do item B
  escreve(
    linha({ tipo: "ordem", moveu: 101, lista: [101, 102] }),
    linha({ tipo: "tag", tarefa: 102, tag: "revisao", posta: true, em: "2026-12-24T01:27:00.000Z" }),
  );
  const p = lePainel() as any;
  expect(p.lista).toEqual([101, 102]);
  expect(p.revisao.get(102)).toBe("2026-12-24T01:27:00.000Z");
  expect(p.versao).toBe(2);
  expect(p.pontos.size).toBe(0);
  expect(p.epicoDaTarefa.size).toBe(0);
  expect(p.epicos.size).toBe(0);
  expect(p.mudancas).toEqual([]);
});

test("PA-11 (B) sem arquivo: versão 0 e todos os mapas e a lista de mudanças vazios", () => {
  const p = lePainel() as any;
  expect(p.versao).toBe(0);
  expect(p.pontos.size).toBe(0);
  expect(p.epicoDaTarefa.size).toBe(0);
  expect(p.epicos.size).toBe(0);
  expect(p.mudancas).toEqual([]);
});

test("PA-12 (B) meia linha de pontos no fim não conta e não muda o valor de antes", () => {
  // 3 linhas: a 1ª boa (valor 5); a 2ª pela metade, sem quebra no fim, como quem está escrevendo agora
  const meia = '{"v":1,"id":"99999999-9999-4999-8999-999999999999","tipo":"pontos","tarefa":276,"valor":8';
  escreve(pontos(276, 5, null, 5), meia);
  const p = lePainel() as any;
  expect(p.pontos.get(276)).toEqual({ valor: 5, escala: "fib", em: EM });
  expect(p.versao).toBe(1);
});

test("PA-13 (B) mudanças na ordem do arquivo, de tipos misturados: pontos, épico da tarefa e de novo pontos", () => {
  escreve(pontos(276, 5, null, 5), epicoDaTarefa(276, "EP-29", "EP-33", "EP-29"), pontos(277, 3, null, 3), pontos(276, null, 5, 3));
  const p = lePainel() as any;
  // 4 linhas boas, na ordem: 276 valor 5; 276 épico EP-29; 277 valor 3; 276 volta (null)
  expect(p.mudancas.map((m: any) => [m.tipo, m.tarefa, m.valor])).toEqual([
    ["pontos", 276, 5],
    ["epico-da-tarefa", 276, "EP-29"],
    ["pontos", 277, 3],
    ["pontos", 276, null],
  ]);
  expect(p.versao).toBe(4);
  expect(p.pontos.get(277)?.valor).toBe(3);
  expect(p.pontos.has(276)).toBe(false);
});
