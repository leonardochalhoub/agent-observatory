// lugar-de-cada-tarefa (tarefa 442, parte 3): o registro de passagens lido do arquivo e o lugar único de cada tarefa viva.
// Tudo inventado (Loja Aurora); o registro é um arquivo temporário, nunca o da Factory. Relógio fixo: as horas vêm nas linhas.
import { appendFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { tmp } from "./helpers";
import { agruparPorTarefa, caminhoDasPassagens, lerPassagens, lugaresDasTarefas, type TarefaParaLugar } from "../../src/server/registro-passagens";

const HORA = (min: number) => `2026-12-28T13:${String(min).padStart(2, "0")}:00Z`;

/** Uma linha do registro, como a Factory grava (campos com o nome do arquivo). */
const ev = (tarefa: number, passagem: string, evento: "entrada" | "saida", etapa: string, min: number, extra: Record<string, unknown> = {}) => ({
  v: 1,
  evento,
  passagem,
  etapa,
  hora: HORA(min),
  modo: "trabalho",
  folha: "T-20261228-carrinho",
  supervisor: `sessao-${tarefa}`,
  tarefa,
  ...extra,
});

/** Escreve as linhas (texto ou objeto) num arquivo novo e lê. Sem `fim`, a última linha não tem quebra. */
const le = (linhas: (object | string)[], fim = true) => {
  const caminho = join(tmp(), "passagens.jsonl");
  writeFileSync(caminho, linhas.map((l) => (typeof l === "string" ? l : JSON.stringify(l))).join("\n") + (fim ? "\n" : ""));
  return lerPassagens(caminho);
};

/** Uma tarefa do Orca como a conta a recebe: situação, datas e os fatos que a posição deduzida usa. */
const viva = (numero: number, estado: string | null, over: Partial<TarefaParaLugar> = {}): TarefaParaLugar => ({
  numero,
  estado,
  criadaEm: "2026-12-20T09:00:00Z",
  atualizadaEm: "2026-12-28T12:00:00Z",
  prAberto: false,
  passo: null,
  spec: null,
  ...over,
});

/** O lugar de cada tarefa, com as linhas do registro ligadas pelo número (sem sessão de SUPERVISOR). */
const lugares = (tarefas: TarefaParaLugar[], linhas: (object | string)[]) => lugaresDasTarefas(tarefas, agruparPorTarefa(le(linhas).passagens, () => null));

describe("registro de passagens (leitura)", () => {
  test("B-1 arquivo ausente é sem dado; arquivo vazio é lido e sem passagens", () => {
    const dir = tmp();
    expect(lerPassagens(join(dir, "nao-existe.jsonl"))).toMatchObject({ estado: "ausente", passagens: [], novas: [], avisos: 0 });
    writeFileSync(join(dir, "vazio.jsonl"), "");
    expect(lerPassagens(join(dir, "vazio.jsonl"))).toMatchObject({ estado: "lido", passagens: [], avisos: 0 });
  });

  test("B-1 o registro fica na pasta vizinha da pasta dos passos, e na pasta padrão sem a variável", () => {
    const dir = tmp();
    expect(caminhoDasPassagens({ FABRICA_AGORA_DIR: join(dir, "agora") })).toBe(join(dir, "passagens.jsonl"));
    expect(caminhoDasPassagens({})).toMatch(/[\\/]\.local[\\/]state[\\/]fabrica[\\/]passagens\.jsonl$/);
  });

  test("B-1 cada passagem é um par de entrada e saída, na ordem do arquivo e não na ordem da hora; saída sem entrada é aviso", () => {
    const l = le([
      ev(901, "p1", "entrada", "pedido", 30),
      ev(901, "p1", "saida", "pedido", 31),
      ev(901, "p2", "entrada", "spec", 5),
      ev(901, "p3", "saida", "plano", 6),
    ]);
    expect(l.passagens.map((p) => p.passagem + ":" + p.evento)).toEqual(["p1:entrada", "p1:saida", "p2:entrada"]);
    expect(l.avisos).toBe(1);
    expect(l.estado).toBe("parcial");
  });

  test("B-1 linha repetida (mesma passagem e evento) vale uma: a hora é a da primeira e o resto é o da última", () => {
    const l = le([
      ev(901, "p1", "entrada", "spec", 4, { modo: "humano" }),
      ev(901, "p1", "entrada", "spec", 9, { modo: "automática", folha: "T-20261228-vitrine" }),
    ]);
    expect(l.passagens).toHaveLength(1);
    expect(l.passagens[0]).toMatchObject({ hora: HORA(4), modo: "automática", folha: "T-20261228-vitrine" });
  });

  test("B-8 linha quebrada, de outra versão, com etapa fora da lista, sem Z, sem modo válido ou sem tarefa nem SUPERVISOR fica de fora e vira aviso; as boas seguem", () => {
    const l = le([
      "{",
      { ...ev(901, "p1", "entrada", "pedido", 1), v: 2 },
      ev(901, "p2", "entrada", "deploy", 2),
      { ...ev(901, "p3", "entrada", "spec", 3), hora: "2026-12-28T13:03:00-03:00" },
      { ...ev(901, "p4", "entrada", "spec", 4), tarefa: null, supervisor: null },
      ev(901, "p5", "entrada", "plano", 5, { modo: "x" }),
      ev(901, "p6", "entrada", "plano", 6),
    ]);
    expect(l.avisos).toBe(6);
    expect(l.passagens.map((p) => p.passagem)).toEqual(["p6"]);
    expect(l.estado).toBe("parcial");
  });

  test("B-8 a última linha sem quebra de linha espera: não conta, não é aviso e o cursor não passa dela", () => {
    const primeira = ev(901, "p1", "entrada", "pedido", 1);
    const l = le([primeira, JSON.stringify(ev(901, "p1", "saida", "pedido", 2)).slice(0, 40)], false);
    expect(l.passagens).toHaveLength(1);
    expect(l.avisos).toBe(0);
    expect(l.estado).toBe("lido");
    expect(l.cursor.bytes).toBe(Buffer.byteLength(JSON.stringify(primeira) + "\n"));
  });

  test("falha: caminho que não se lê vira parcial com aviso, sem derrubar a leitura", () => {
    expect(lerPassagens(tmp())).toMatchObject({ estado: "parcial", passagens: [], avisos: 1 });
  });

  test("B-1 o modo da passagem vem na linha: gate humano e gate automático ficam distintos", () => {
    const linhas = [ev(902, "p2", "entrada", "aprova", 11, { modo: "humano" }), ev(903, "p3", "entrada", "aprova", 12, { modo: "automática" })];
    const l = le(linhas);
    expect(l.passagens.map((p) => p.modo)).toEqual(["humano", "automática"]);
  });

  test("B-7 com cursor devolve só as linhas novas, na ordem, espera a linha sem quebra e recomeça se o arquivo encolheu", () => {
    const caminho = join(tmp(), "passagens.jsonl");
    const primeira = [ev(961, "p1", "entrada", "pedido", 1), ev(961, "p1", "saida", "pedido", 2), ev(961, "p2", "entrada", "spec", 3), ev(961, "p2", "saida", "spec", 4)];
    writeFileSync(caminho, primeira.map((l) => JSON.stringify(l) + "\n").join(""));
    const l1 = lerPassagens(caminho);
    const nova = [ev(961, "p3", "entrada", "aprova", 5, { modo: "humano" }), ev(961, "p3", "saida", "aprova", 6, { modo: "humano" }), ev(961, "p4", "entrada", "plano", 7)];
    appendFileSync(caminho, nova.map((l) => JSON.stringify(l) + "\n").join(""));
    const meia = JSON.stringify(ev(961, "p5", "entrada", "plano", 8));
    appendFileSync(caminho, meia.slice(0, 30));
    const l2 = lerPassagens(caminho, l1.cursor);
    expect(l2.recomeca).toBe(false);
    expect(l2.novas.map((p) => p.passagem + ":" + p.evento)).toEqual(["p3:entrada", "p3:saida", "p4:entrada"]);
    appendFileSync(caminho, meia.slice(30) + "\n");
    const l3 = lerPassagens(caminho, l2.cursor);
    expect(l3.novas.map((p) => p.passagem + ":" + p.evento)).toEqual(["p5:entrada"]);
    writeFileSync(caminho, JSON.stringify(ev(961, "p6", "entrada", "pedido", 9)) + "\n");
    const l4 = lerPassagens(caminho, l3.cursor);
    expect(l4.recomeca).toBe(true);
    expect(l4.novas.map((p) => p.passagem)).toEqual(["p6"]);
  });

  test("B-2 a tarefa liga pelo número; sem número, pela sessão do SUPERVISOR; sem as duas, fica de fora", () => {
    const l = le([
      ev(951, "a", "entrada", "spec", 1),
      { ...ev(0, "b", "entrada", "spec", 2), tarefa: null, supervisor: "sessao-952" },
      { ...ev(0, "c", "entrada", "spec", 3), tarefa: null, supervisor: "sessao-sem-dono" },
    ]);
    const grupos = agruparPorTarefa(l.passagens, (sessao) => (sessao === "sessao-952" ? 952 : null));
    expect([...grupos.keys()].sort((a, b) => a - b)).toEqual([951, 952]);
    expect(grupos.get(952)?.map((p) => p.passagem)).toEqual(["b"]);
  });
});

describe("lugar de cada tarefa viva", () => {
  test("B-2 e B-3 cada tarefa viva tem um lugar só: a etapa aberta, ou a seta entre duas etapas, com o instante de entrada", () => {
    const r = lugares(
      [viva(901, "in_progress"), viva(902, "in_progress"), viva(903, "in_progress")],
      [
        ev(901, "p901", "entrada", "implementa", 10),
        ev(902, "p902", "entrada", "spec", 11),
        ev(902, "p902", "saida", "spec", 12),
        ev(903, "p903", "entrada", "verifica", 13),
        ev(903, "p903", "saida", "verifica", 14, { para: "implementa" }),
      ],
    );
    expect(r.vivas).toEqual([
      { tarefa: 901, lugar: { tipo: "etapa", etapa: "implementa" }, desde: HORA(10), deduzida: false, modo: "trabalho" },
      { tarefa: 902, lugar: { tipo: "seta", de: "spec", ate: "aprova" }, desde: HORA(12), deduzida: false, modo: null },
      { tarefa: 903, lugar: { tipo: "seta", de: "verifica", ate: "implementa" }, desde: HORA(14), deduzida: false, modo: null },
    ]);
    expect(r.semLugar).toEqual([]);
  });

  test("B-2 duas entradas abertas da mesma tarefa valem a mais nova do arquivo, e o caso conta como colisão", () => {
    const r = lugares([viva(931, "in_progress")], [ev(931, "p1", "entrada", "plano", 10), ev(931, "p2", "entrada", "spec", 11)]);
    expect(r.vivas).toEqual([{ tarefa: 931, lugar: { tipo: "etapa", etapa: "spec" }, desde: HORA(11), deduzida: false, modo: "trabalho" }]);
    expect(r.colisoes).toBe(1);
  });

  test("B-4 planejada fica de fora, mesmo com gate humano aberto; espera fora de gate fica de fora; em andamento e espera em gate humano entram", () => {
    const r = lugares(
      [viva(904, "planned"), viva(905, "waiting"), viva(906, "needs_you"), viva(907, "planned"), viva(908, "in_progress")],
      [
        ev(904, "p4", "entrada", "pedido", 1),
        ev(905, "p5", "entrada", "plano", 2),
        ev(906, "p6", "entrada", "aprova", 3, { modo: "humano" }),
        ev(907, "p7", "entrada", "aprova", 4, { modo: "humano" }),
        ev(908, "p8", "entrada", "implementa", 5),
      ],
    );
    expect(r.vivas.map((v) => v.tarefa)).toEqual([906, 908]);
  });

  test("B-9 gate humano aberto em espera de autorização traz modo humano; gate automático em andamento traz modo automática", () => {
    const r = lugares(
      [viva(902, "needs_you"), viva(903, "in_progress")],
      [ev(902, "p2", "entrada", "aprova", 11, { modo: "humano" }), ev(903, "p3", "entrada", "aprova", 12, { modo: "automática" })],
    );
    expect(r.vivas.map((v) => [v.tarefa, v.lugar, v.modo])).toEqual([
      [902, { tipo: "etapa", etapa: "aprova" }, "humano"],
      [903, { tipo: "etapa", etapa: "aprova" }, "automática"],
    ]);
  });

  test("B-5 duas ou mais tarefas no mesmo lugar ficam todas, uma linha por tarefa", () => {
    const r = lugares(
      [viva(911, "in_progress"), viva(912, "in_progress"), viva(913, "in_progress")],
      [ev(911, "a", "entrada", "pr", 1), ev(912, "b", "entrada", "pr", 2), ev(913, "c", "entrada", "pr", 3)],
    );
    expect(r.vivas.map((v) => [v.tarefa, v.lugar])).toEqual([
      [911, { tipo: "etapa", etapa: "pr" }],
      [912, { tipo: "etapa", etapa: "pr" }],
      [913, { tipo: "etapa", etapa: "pr" }],
    ]);
  });

  test("B-6 tarefa aberta antes do registro vai ao último fato comprovado e sai deduzida; sem fato nenhum, fica sem lugar", () => {
    const r = lugares(
      [
        viva(921, "in_progress", { prAberto: true, atualizadaEm: "2026-12-28T12:00:00Z" }),
        viva(922, "in_progress", { passo: { etapa: "verifica", desde: "2026-12-28T12:30:00Z" } }),
        viva(923, "in_progress", { spec: { desde: "2026-12-28T11:00:00Z" } }),
        viva(924, "in_progress", { criadaEm: "2026-12-20T09:00:00Z" }),
        viva(925, "in_progress", { criadaEm: null }),
        viva(926, "in_progress", { prAberto: true, passo: { etapa: "implementa", desde: "2026-12-28T10:00:00Z" } }),
      ],
      [ev(926, "p926", "entrada", "implementa", 5)],
    );
    expect(r.vivas.map((v) => [v.tarefa, v.lugar, v.desde, v.deduzida])).toEqual([
      [921, { tipo: "etapa", etapa: "pr" }, "2026-12-28T12:00:00Z", true],
      [922, { tipo: "etapa", etapa: "verifica" }, "2026-12-28T12:30:00Z", true],
      [923, { tipo: "seta", de: "spec", ate: "aprova" }, "2026-12-28T11:00:00Z", true],
      [924, { tipo: "seta", de: "pedido", ate: "spec" }, "2026-12-20T09:00:00Z", true],
      [926, { tipo: "etapa", etapa: "implementa" }, HORA(5), false],
    ]);
    expect(r.semLugar).toEqual([925]);
  });

  test("B-1 a ordem é a do arquivo, e a virada de ano não muda o lugar da seta nem da etapa aberta", () => {
    const linhas = [
      { ...ev(941, "p1", "entrada", "spec", 0), hora: "2026-12-31T23:59:50Z" },
      { ...ev(941, "p1", "saida", "spec", 0), hora: "2027-01-01T00:00:10Z" },
      { ...ev(941, "p2", "entrada", "aprova", 0, { modo: "humano" }), hora: "2027-01-01T00:00:11Z" },
    ];
    const l = le(linhas);
    expect(l.passagens.map((p) => p.passagem + p.evento)).toEqual(["p1entrada", "p1saida", "p2entrada"]);
    const r = lugaresDasTarefas([viva(941, "needs_you")], agruparPorTarefa(l.passagens, () => null));
    expect(r.vivas).toEqual([{ tarefa: 941, lugar: { tipo: "etapa", etapa: "aprova" }, desde: "2027-01-01T00:00:11Z", deduzida: false, modo: "humano" }]);
  });
});
