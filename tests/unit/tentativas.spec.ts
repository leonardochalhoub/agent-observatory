// F71 tentativas juntas: a regra que junta as tentativas do mesmo trabalho num cartão só (src/lib/tentativas.ts).
// Dados inventados (Loja Aurora). Horas em UTC: São Paulo é UTC-3, então 17:55Z é 14:55 e 18:10Z é 15:10.
import { describe, expect, it } from "vitest";
import { layoutGraph, openView } from "../../src/lib/graph-layout";
import { juntaTentativas } from "../../src/lib/tentativas";

const UTC = (hora: string) => `2026-12-22T${hora}Z`;
const TOK = (total: number) => ({ input: total, output: 0, cacheWriteShort: 0, cacheWriteLong: 0, cacheRead: 0, reasoning: 0, total });
const conta = (over: Record<string, unknown> = {}): any => ({ tokens: TOK(0), nanoUsd: null, missing: 0, calls: 0, startedAt: null, endedAt: null, durationMs: null, agents: 1, ...over });
const estado = (codigo: string): any => ({ codigo, texto: codigo, motivo: null, prova: "teste" });
const status = (codigo: string) => (codigo === "andamento" ? "running" : codigo === "falhou" ? "failed" : "done");

function no(id: number, over: Record<string, unknown> = {}): any {
  return {
    id, externalId: `e${id}`, source: "claude", kind: "subagent", name: "Pedido Aurora", role: null, papel: "worker",
    project: "loja-aurora", cwd: null, branch: null, taskId: null, model: "modelo-a", models: ["modelo-a"],
    status: "done", statusInferred: false, billing: null, startedAt: null, endedAt: null, originRemoved: false, child: true,
    judgment: null, especialista: null, catalogo: null, abertura: null, semEspecialista: "", maxContext: null, effort: null,
    hasChildren: false, subtreeRuns: [id], own: conta(), subtree: conta(), estado: estado("concluido"), ...over,
  };
}

// uma tentativa: começa em `de` e acaba em `ate` (null = ainda rodando). As contas dela valem também para a subárvore.
function tent(id: number, de: string, ate: string | null, codigo: string, own: Record<string, unknown> = {}, extra: Record<string, unknown> = {}): any {
  const contas = conta({ startedAt: UTC(de), endedAt: ate === null ? null : UTC(ate), ...own });
  return no(id, { status: status(codigo), estado: estado(codigo), own: contas, subtree: { ...contas }, ...extra });
}

const sup = no(1, { papel: "supervisor", name: "Supervisor Aurora", estado: estado("andamento") });
const spawn = (from: number, ...to: number[]) => to.map((t) => ({ from, to: t, kind: "spawn", evidence: "", inferred: false, originRemoved: false }));
// árvore com o supervisor (id 1) e os filhos; o total é o da árvore que chegou, e a função não deve mexer nele
const arvore = (filhos: any[], edges: any[], total = conta({ tokens: TOK(1000), nanoUsd: 5000, missing: 0, calls: 99 })): any => ({
  root: 1, nodes: [sup, ...filhos], edges, groups: [], total, totalRuns: [1, ...filhos.map((n) => n.id)], judges: conta(),
});
const junta = (t: any): any => juntaTentativas(t);
const ordenados = (xs: number[]) => [...xs].sort((a, b) => a - b);

describe("juntaTentativas: a regra das tentativas", () => {
  it("TJ-1 (B-1, B-2, B-3): cinco tentativas viram um cartão, com a situação da última e as contas das cinco", () => {
    // quatro trocadas e a quinta rodando (14:55 a 15:10 em São Paulo)
    const tree = arvore(
      [
        tent(2, "17:55:41", "17:56:32", "falhou", { nanoUsd: 100, calls: 1, tokens: TOK(10) }),
        tent(3, "17:57:27", "17:57:31", "falhou", { nanoUsd: 200, calls: 2, tokens: TOK(20) }),
        tent(4, "18:00:50", "18:01:22", "falhou", { nanoUsd: 300, calls: 3, tokens: TOK(30) }),
        tent(5, "18:05:00", "18:07:00", "falhou", { nanoUsd: 400, calls: 4, tokens: TOK(40) }),
        tent(6, "18:10:00", null, "andamento", { nanoUsd: 500, calls: 5, tokens: TOK(50) }),
      ],
      spawn(1, 2, 3, 4, 5, 6),
    );
    const r = junta(tree);
    const cartao = r.nodes.find((n: any) => n.id === 2);
    expect(r.nodes).toHaveLength(2); // o supervisor e um cartão só
    // a identidade é a da primeira; a situação é a da última (andamento, e não "falhou")
    expect(cartao).toMatchObject({ externalId: "e2", abre: 6, tentativa: 5, status: "running", estado: { codigo: "andamento" } });
    // da mais nova para a mais antiga
    expect(cartao.antes.map((x: any) => x.n)).toEqual([4, 3, 2, 1]);
    expect(cartao.antes.map((x: any) => x.no.id)).toEqual([5, 4, 3, 2]);
    // nanoUsd 100+200+300+400+500 = 1500; calls 1+2+3+4+5 = 15; tokens 10+20+30+40+50 = 150
    // início da primeira (17:55:41 UTC, 14:55 em São Paulo); fim null, porque a última ainda roda
    expect(cartao.own).toMatchObject({ nanoUsd: 1500, calls: 15, tokens: { total: 150 }, startedAt: UTC("17:55:41"), endedAt: null });
    // todas apontam para o cartão, que é a primeira
    expect([2, 3, 4, 5, 6].map((id) => r.dono.get(id))).toEqual([2, 2, 2, 2, 2]);
  });

  it("TJ-2 (B-4): uma ligação por cartão; a que sai dele para ele mesmo some; filho da última segue ligado ao cartão", () => {
    const tree = arvore(
      [tent(2, "17:55:41", "17:56:32", "falhou"), tent(3, "17:58:00", "17:59:00", "concluido"), no(7, { name: "Filho Aurora", papel: "sub-worker" })],
      [...spawn(1, 2, 3, 2), { from: 2, to: 3, kind: "spawn" }, { from: 3, to: 7, kind: "spawn" }],
    );
    const r = junta(tree);
    // o filho 7 continua; a tentativa 3 vira o cartão 2
    expect(r.nodes.map((n: any) => n.id).sort((a: number, b: number) => a - b)).toEqual([1, 2, 7]);
    // 1>2 aparece uma vez (a repetição sai), 2>2 sai, e 3>7 vira 2>7
    expect(r.edges.map((e: any) => `${e.from}>${e.to}:${e.kind}`).sort()).toEqual(["1>2:spawn", "2>7:spawn"]);
  });

  it("TJ-3 (A-2, R-5): uma tentativa só fica como estava, sem pilha: tentativa null e antes vazio", () => {
    const solo = tent(2, "17:55:41", "17:56:32", "concluido", { nanoUsd: 100 });
    const r = junta(arvore([solo], spawn(1, 2)));
    expect(r.nodes.find((n: any) => n.id === 2)).toEqual({ ...solo, abre: 2, tentativa: null, antes: [] });
  });

  it("TJ-4 (R-3): a última recusada e sem recomeço deixa o cartão com a situação dela, e não com a de uma anterior", () => {
    const r = junta(arvore([tent(2, "17:55:41", "17:56:32", "falhou"), tent(3, "17:58:00", "17:59:00", "falhou")], spawn(1, 2, 3)));
    expect(r.nodes.find((n: any) => n.id === 2)).toMatchObject({ abre: 3, tentativa: 2, status: "failed", estado: { codigo: "falhou" } });
  });

  it("TJ-5 (B-6, D1): recusada e depois aceita, sem outra por cima, vira um cartão só com a situação de aceita", () => {
    const r = junta(arvore([tent(2, "17:55:41", "17:56:32", "falhou"), tent(3, "17:58:00", "17:59:00", "concluido")], spawn(1, 2, 3)));
    expect(r.nodes).toHaveLength(2);
    expect(r.nodes.find((n: any) => n.id === 2)).toMatchObject({ abre: 3, tentativa: 2, status: "done", estado: { codigo: "concluido" } });
  });

  it("TJ-6 (A-3, B-6): dois de mesmo nome que andaram ao mesmo tempo ficam em dois cartões", () => {
    // 17:55 a 18:10 e 17:56 a 18:05: a segunda começa antes de a primeira acabar
    const r = junta(arvore([tent(2, "17:55:00", "18:10:00", "concluido"), tent(3, "17:56:00", "18:05:00", "concluido")], spawn(1, 2, 3)));
    expect(r.nodes).toHaveLength(3);
    expect(r.nodes.every((n: any) => n.tentativa === null)).toBe(true);
  });

  it("TJ-7 (A-3, B-6, D1): dois de mesmo nome, um depois do outro, e o primeiro terminou com sucesso, ficam em dois cartões", () => {
    const r = junta(arvore([tent(2, "17:55:00", "17:56:00", "concluido"), tent(3, "17:58:00", "17:59:00", "concluido")], spawn(1, 2, 3)));
    expect(r.nodes).toHaveLength(3);
    expect(r.nodes.every((n: any) => n.tentativa === null)).toBe(true);
  });

  it("TJ-16 (B-6, D1): três em sequência e a do meio concluída: o grupo inteiro fica separado", () => {
    const r = junta(arvore([tent(2, "17:55:00", "17:56:00", "falhou"), tent(3, "17:58:00", "17:59:00", "concluido"), tent(4, "18:00:00", "18:01:00", "falhou")], spawn(1, 2, 3, 4)));
    expect(r.nodes).toHaveLength(4); // o supervisor e três cartões
    expect(r.nodes.every((n: any) => n.tentativa === null)).toBe(true);
  });

  it.each([
    ["outro papel", () => [tent(2, "17:55:41", "17:56:32", "falhou"), tent(3, "17:58:00", "17:59:00", "concluido", {}, { papel: "sub-worker" })], spawn(1, 2, 3)],
    ["outro nome", () => [tent(2, "17:55:41", "17:56:32", "falhou"), tent(3, "17:58:00", "17:59:00", "concluido", {}, { name: "Outra etapa" })], spawn(1, 2, 3)],
    ["juiz", () => [tent(2, "17:55:41", "17:56:32", "falhou"), tent(3, "17:58:00", "17:59:00", "concluido", {}, { role: "judge", papel: "juiz" })], spawn(1, 2, 3)],
    ["sem hora de início", () => [tent(2, "17:55:41", "17:56:32", "falhou"), tent(3, "17:58:00", "17:59:00", "concluido", { startedAt: null })], spawn(1, 2, 3)],
    [
      "outro criador",
      () => [tent(2, "17:55:41", "17:56:32", "falhou"), tent(3, "17:58:00", "17:59:00", "concluido"), no(4, { name: "Outra etapa" })],
      [...spawn(1, 2, 4), { from: 4, to: 3, kind: "spawn", evidence: "", inferred: false, originRemoved: false }],
    ],
  ])("TJ-8 (B-5): %s não é tentativa do mesmo trabalho", (_, filhos, edges) => {
    const nos = filhos();
    const r = junta(arvore(nos, edges));
    expect(r.nodes).toHaveLength(nos.length + 1); // nada se junta: o supervisor mais os filhos
    expect(r.nodes.every((n: any) => n.tentativa === null)).toBe(true);
  });

  it("TJ-9 (B-1, A-1 da ordem): a ordem é a de início, e não a do id; a última é a que começou por último", () => {
    // o id 3 começa às 18:00 (15:00 em São Paulo) e o 4 às 17:57: o 4 vem antes
    const r = junta(arvore([tent(2, "17:55:41", "17:56:32", "falhou"), tent(4, "17:57:27", "17:57:31", "falhou"), tent(3, "18:00:50", "18:01:22", "concluido")], spawn(1, 2, 3, 4)));
    const cartao = r.nodes.find((n: any) => n.id === 2);
    expect(cartao).toMatchObject({ abre: 3, tentativa: 3 });
    expect(cartao.antes.map((x: any) => x.no.id)).toEqual([4, 2]);
    expect(cartao.antes.map((x: any) => x.n)).toEqual([2, 1]);
  });

  it("TJ-10 (B-1, D1): a última ainda rodando conta como tentativa, e a segunda começa depois de a primeira acabar", () => {
    const r = junta(arvore([tent(2, "17:55:41", "17:56:32", "falhou"), tent(3, "17:58:00", null, "andamento")], spawn(1, 2, 3)));
    expect(r.nodes.find((n: any) => n.id === 2)).toMatchObject({ abre: 3, tentativa: 2, estado: { codigo: "andamento" } });
  });

  it("TJ-11 (B-2): identidade da primeira (id, externalId); nome, modelo, especialista, status e estado da última", () => {
    const r = junta(
      arvore(
        [tent(2, "17:55:41", "17:56:32", "falhou", {}, { model: "modelo-a", especialista: "especialista-a" }), tent(3, "17:58:00", "17:59:00", "concluido", {}, { model: "modelo-b", especialista: "especialista-b" })],
        spawn(1, 2, 3),
      ),
    );
    expect(r.nodes.find((n: any) => n.id === 2)).toMatchObject({
      id: 2, externalId: "e2", name: "Pedido Aurora", papel: "worker", model: "modelo-b", especialista: "especialista-b", status: "done", estado: { codigo: "concluido" },
    });
  });

  it("TJ-12 (B-3): duração e início e fim somam certo; a subárvore soma as tentativas e junta os ids sem repetir", () => {
    // 1000 + 2000 + 3000 = 6000 ms; 100 × 3 = 300 nano; início da 1ª 17:55:41, fim da última 18:01:22
    const r = junta(
      arvore(
        [
          tent(2, "17:55:41", "17:56:32", "falhou", { nanoUsd: 100, durationMs: 1000 }),
          tent(3, "17:57:27", "17:57:31", "falhou", { nanoUsd: 100, durationMs: 2000 }),
          tent(4, "18:00:50", "18:01:22", "concluido", { nanoUsd: 100, durationMs: 3000 }),
        ],
        spawn(1, 2, 3, 4),
      ),
    );
    const cartao = r.nodes.find((n: any) => n.id === 2);
    expect(cartao.own).toMatchObject({ durationMs: 6000, nanoUsd: 300, startedAt: UTC("17:55:41"), endedAt: UTC("18:01:22") });
    expect(cartao.subtree.nanoUsd).toBe(300);
    expect(ordenados(cartao.subtreeRuns)).toEqual([2, 3, 4]);
  });

  it("TJ-13 (B-3, falha): tentativa sem preço entra em missing e nunca vira zero; sem preço nenhum, o custo fica null", () => {
    // 100 + 50 = 150 com uma sem preço que conta 2 em missing
    const r = junta(
      arvore(
        [tent(2, "17:55:41", "17:56:32", "falhou", { nanoUsd: 100 }), tent(3, "17:57:27", "17:57:31", "falhou", { nanoUsd: null, missing: 2 }), tent(4, "18:00:50", "18:01:22", "concluido", { nanoUsd: 50 })],
        spawn(1, 2, 3, 4),
      ),
    );
    expect(r.nodes.find((n: any) => n.id === 2).own).toMatchObject({ nanoUsd: 150, missing: 2 });
    // nenhuma com preço: 1 + 1 em missing, e o custo continua null (não é 0)
    const sem = junta(arvore([tent(2, "17:55:41", "17:56:32", "falhou", { nanoUsd: null, missing: 1 }), tent(3, "17:58:00", "17:59:00", "concluido", { nanoUsd: null, missing: 1 })], spawn(1, 2, 3)));
    expect(sem.nodes.find((n: any) => n.id === 2).own).toMatchObject({ nanoUsd: null, missing: 2 });
    // sem preço e sem contagem de falta ainda vale 1 falta: 0 + 1 = 1, e o custo é só o da outra (100)
    const zero = junta(arvore([tent(2, "17:55:41", "17:56:32", "falhou", { nanoUsd: null, missing: 0 }), tent(3, "17:58:00", "17:59:00", "concluido", { nanoUsd: 100 })], spawn(1, 2, 3)));
    expect(zero.nodes.find((n: any) => n.id === 2).own).toMatchObject({ nanoUsd: 100, missing: 1 });
  });

  it("TJ-14 (B-7): total, totalRuns, root, judges e groups são os da árvore que chegou; a árvore recebida não muda", () => {
    const tree = arvore(
      [tent(2, "17:55:41", "17:56:32", "falhou"), tent(3, "17:57:27", "17:57:31", "falhou"), tent(4, "18:00:50", "18:01:22", "concluido")],
      spawn(1, 2, 3, 4),
    );
    const antes = structuredClone(tree);
    const r = junta(tree);
    expect(tree).toEqual(antes);
    expect({ root: r.root, total: r.total, totalRuns: r.totalRuns, judges: r.judges, groups: r.groups }).toEqual({
      root: tree.root, total: tree.total, totalRuns: tree.totalRuns, judges: tree.judges, groups: tree.groups,
    });
  });

  it("TJ-15 (B-8, R-12, A-6): doze agentes, cinco deles tentativas anteriores: sete cartões, seis workers, e a soma é o total", () => {
    // 12 agentes = 1 supervisor + 11 workers em 6 trabalhos (3, 2, 2, 2, 1 e 1 tentativas): 11 − 5 anteriores = 6 cartões de worker
    // preço: supervisor 500; cada tentativa 100, menos a 3ª do trabalho Aurora, que não tem preço (missing 1)
    // soma dos cartões: 500 + 200 (Aurora) + 200 + 200 + 200 + 100 + 100 = 1500, igual ao total da árvore
    const total = conta({ tokens: TOK(0), nanoUsd: 1500, missing: 1, calls: 11 });
    const filhos = [
      tent(2, "17:55:41", "17:56:32", "falhou", { nanoUsd: 100 }),
      tent(3, "17:57:27", "17:57:31", "falhou", { nanoUsd: null, missing: 1 }),
      tent(4, "18:00:50", "18:01:22", "concluido", { nanoUsd: 100 }),
      tent(5, "18:05:00", "18:06:00", "falhou", { nanoUsd: 100 }, { name: "Pedido Brisa" }),
      tent(6, "18:07:00", "18:08:00", "concluido", { nanoUsd: 100 }, { name: "Pedido Brisa" }),
      tent(7, "18:10:00", "18:11:00", "falhou", { nanoUsd: 100 }, { name: "Pedido Cedro" }),
      tent(8, "18:12:00", "18:13:00", "concluido", { nanoUsd: 100 }, { name: "Pedido Cedro" }),
      tent(9, "18:15:00", "18:16:00", "falhou", { nanoUsd: 100 }, { name: "Pedido Dunas" }),
      tent(10, "18:17:00", "18:18:00", "concluido", { nanoUsd: 100 }, { name: "Pedido Dunas" }),
      tent(11, "18:20:00", "18:21:00", "concluido", { nanoUsd: 100 }, { name: "Pedido Eco" }),
      tent(12, "18:25:00", "18:26:00", "concluido", { nanoUsd: 100 }, { name: "Pedido Fox" }),
    ];
    const tree = arvore(filhos, spawn(1, ...filhos.map((n) => n.id)), total);
    tree.nodes[0] = { ...sup, own: conta({ nanoUsd: 500 }), subtree: conta({ nanoUsd: 500 }) };
    const r = junta(tree);
    expect(r.nodes).toHaveLength(7); // 7 cartões = 12 agentes − 5 anteriores
    expect(r.nodes.filter((n: any) => n.papel === "worker")).toHaveLength(6);
    expect(r.nodes.reduce((s: number, n: any) => s + n.antes.length, 0)).toBe(5);
    expect(r.nodes.reduce((s: number, n: any) => s + 1 + n.antes.length, 0)).toBe(12);
    expect(r.nodes.reduce((s: number, n: any) => s + (n.own.nanoUsd ?? 0), 0)).toBe(tree.total.nanoUsd);
    expect(r.nodes.reduce((s: number, n: any) => s + n.own.missing, 0)).toBe(tree.total.missing);
  });
});

// a folha do laço: o taskId sem o número do processo e sem o ciclo (-c2, -d); fora do laço a chave é o nome (TJ-17 em diante)
const CWD_LACO = "/tmp/cvg-wt-aurora";
const laco = (id: number, de: string, ate: string | null, codigo: string, taskId: string, name: string, own: Record<string, unknown> = {}, extra: Record<string, unknown> = {}) =>
  tent(id, de, ate, codigo, own, { kind: "main", cwd: CWD_LACO, taskId, name, ...extra });
const substituida = (codigo: string, prova: string) => ({ codigo, texto: codigo, motivo: "a tentativa foi substituída por outra", prova });

describe("juntaTentativas: a folha do laço", () => {
  it("TJ-17 (B-9): ciclo com outro nome na mesma folha vira um cartão com o nome da última", () => {
    // folha T-x: taskIds T-x-111, T-x-c2-222 e T-x-d-333; nomes Etapa Um, Etapa Dois e Etapa Tres; 17:55, 17:57 e 18:00 UTC
    // nanoUsd 100 + 200 + 300 = 600
    const r = junta(
      arvore(
        [
          laco(2, "17:55:00", "17:56:00", "falhou", "T-x-111", "Etapa Um", { nanoUsd: 100 }),
          laco(3, "17:57:00", "17:58:00", "falhou", "T-x-c2-222", "Etapa Dois", { nanoUsd: 200 }),
          laco(4, "18:00:00", "18:01:00", "concluido", "T-x-d-333", "Etapa Tres", { nanoUsd: 300 }),
        ],
        spawn(1, 2, 3, 4),
      ),
    );
    expect(r.nodes).toHaveLength(2); // o supervisor e um cartão só
    const cartao = r.nodes.find((n: any) => n.id === 2);
    expect(cartao).toMatchObject({ externalId: "e2", name: "Etapa Tres", abre: 4, tentativa: 3, own: { nanoUsd: 600 } });
    // da mais nova para a mais antiga: as anteriores são as ids 3 (n 2) e 2 (n 1)
    expect(cartao.antes.map((x: any) => x.no.id)).toEqual([3, 2]);
    expect(cartao.antes.map((x: any) => x.n)).toEqual([2, 1]);
  });

  it("TJ-18 (B-10): mesma folha com a do meio concluída vira dois cartões; o primeiro fecha na concluída", () => {
    // 17:55 a 17:56 falhou; 17:57 a 17:58 concluido; 18:00 a 18:01 falhou; mesmo nome e folha T-x
    // o primeiro cartão são as ids 2 e 3 (a 3 é a concluída, e o corte vem depois dela); a 4 fica sozinha
    const r = junta(
      arvore(
        [
          laco(2, "17:55:00", "17:56:00", "falhou", "T-x-111", "Pedido Aurora"),
          laco(3, "17:57:00", "17:58:00", "concluido", "T-x-c2-222", "Pedido Aurora"),
          laco(4, "18:00:00", "18:01:00", "falhou", "T-x-d-333", "Pedido Aurora"),
        ],
        spawn(1, 2, 3, 4),
      ),
    );
    expect(r.nodes).toHaveLength(3); // o supervisor e dois cartões
    expect(r.nodes.find((n: any) => n.id === 2)).toMatchObject({ abre: 3, tentativa: 2, estado: { codigo: "concluido" } });
    expect(r.nodes.find((n: any) => n.id === 4)).toMatchObject({ abre: 4, tentativa: null, antes: [] });
    expect([2, 3, 4].map((id) => r.dono.get(id))).toEqual([2, 2, 4]);
  });

  it.each([
    [1, "17:55:59"],
    [20, "17:55:40"],
    [42, "17:55:18"],
  ])("TJ-19 (B-11): a seguinte começa %i s antes de a anterior acabar e fica no mesmo cartão", (_, inicio) => {
    // a anterior acaba às 17:56:00 (falhou); a seguinte começa antes disso e acaba às 17:56:30 (concluido)
    const r = junta(
      arvore(
        [
          laco(2, "17:55:00", "17:56:00", "falhou", "T-x-111", "Pedido Aurora"),
          laco(3, inicio, "17:56:30", "concluido", "T-x-c2-222", "Pedido Aurora"),
        ],
        spawn(1, 2, 3),
      ),
    );
    expect(r.nodes).toHaveLength(2);
    expect(r.nodes.find((n: any) => n.id === 2)).toMatchObject({ abre: 3, tentativa: 2, own: { startedAt: UTC("17:55:00"), endedAt: UTC("17:56:30") } });
  });

  it("TJ-20 (B-11): a anterior sem fim gravado e a seguinte concluída ficam no mesmo cartão", () => {
    // a anterior começou 17:55 e ainda não tem fim (andamento); a seguinte começa 17:55:18 e acaba 17:56:30
    const r = junta(
      arvore(
        [laco(2, "17:55:00", null, "andamento", "T-x-111", "Pedido Aurora"), laco(3, "17:55:18", "17:56:30", "concluido", "T-x-c2-222", "Pedido Aurora")],
        spawn(1, 2, 3),
      ),
    );
    expect(r.nodes).toHaveLength(2);
    expect(r.nodes.find((n: any) => n.id === 2)).toMatchObject({ abre: 3, tentativa: 2, own: { startedAt: UTC("17:55:00"), endedAt: UTC("17:56:30") } });
  });

  it("TJ-21 (B-12): duas folhas diferentes com o mesmo nome ficam em dois cartões", () => {
    // T-x-111 (17:55 a 17:56, falhou) e T-y-222 (17:58 a 17:59, concluido): mesmo nome e mesmo criador, folhas diferentes
    const r = junta(
      arvore(
        [laco(2, "17:55:00", "17:56:00", "falhou", "T-x-111", "Pedido Aurora"), laco(3, "17:58:00", "17:59:00", "concluido", "T-y-222", "Pedido Aurora")],
        spawn(1, 2, 3),
      ),
    );
    expect(r.nodes).toHaveLength(3);
    expect(r.nodes.every((n: any) => n.tentativa === null)).toBe(true);
  });

  it("TJ-22 (B-12): um do laço e um de fora com o mesmo nome ficam em dois cartões", () => {
    // o de fora não tem folha (kind subagent, taskId null): a chave dele é o nome; a do laço é a folha
    const r = junta(
      arvore([laco(2, "17:55:00", "17:56:00", "falhou", "T-x-111", "Pedido Aurora"), tent(3, "17:58:00", "17:59:00", "concluido")], spawn(1, 2, 3)),
    );
    expect(r.nodes).toHaveLength(3);
    expect(r.nodes.every((n: any) => n.tentativa === null)).toBe(true);
  });

  it("TJ-23 (B-13): uma tentativa só, substituída por outra, não é erro: o cartão diz que continuou", () => {
    // fora do laço, uma só; a última tem o motivo "a tentativa foi substituída por outra"; a prova é a de antes (registro da execução)
    const r = junta(
      arvore([tent(2, "17:55:41", "17:56:32", "falhou", {}, { estado: substituida("falhou", "registro da execução") })], spawn(1, 2)),
    );
    expect(r.nodes.find((n: any) => n.id === 2)).toMatchObject({
      abre: 2,
      tentativa: null,
      continuou: true,
      estado: { codigo: "sem-resultado", texto: "Continuou em outro SUPERVISOR", motivo: null, prova: "registro da execução" },
    });
  });

  it("TJ-24 (B-13): três na mesma folha e a última substituída: o cartão continua, com a prova da última", () => {
    // tentativas 2, 3 e 4 (T-x-111, T-x-c2-222, T-x-d-333); só a última tem o motivo; a prova é a dela (P3)
    const r = junta(
      arvore(
        [
          laco(2, "17:55:00", "17:56:00", "falhou", "T-x-111", "Pedido Aurora"),
          laco(3, "17:57:00", "17:58:00", "falhou", "T-x-c2-222", "Pedido Aurora"),
          laco(4, "18:00:00", "18:01:00", "falhou", "T-x-d-333", "Pedido Aurora", {}, { estado: substituida("falhou", "P3") }),
        ],
        spawn(1, 2, 3, 4),
      ),
    );
    expect(r.nodes).toHaveLength(2);
    expect(r.nodes.find((n: any) => n.id === 2)).toMatchObject({
      abre: 4,
      tentativa: 3,
      continuou: true,
      estado: { codigo: "sem-resultado", texto: "Continuou em outro SUPERVISOR", motivo: null, prova: "P3" },
    });
  });
});

describe("juntaTentativas: desaninhado", () => {
  // o segundo argumento são os cartões abertos, pelo id do cartão (o da primeira tentativa)
  const separa = (t: any, abertos = [2]): any => (juntaTentativas as any)(t, new Set(abertos));
  const trocada = { estado: { codigo: "falhou", texto: "Com erro", motivo: "a tentativa foi substituída por outra", prova: "P" } };
  const recusada = { estado: { codigo: "falhou", texto: "Com erro", motivo: "a tentativa não foi aceita", prova: "P" } };

  it("PU-1 (B-5, B-6): cada tentativa é um nó, da 1ª à última, ligado ao mesmo criador, com o número dela e só as contas dela", () => {
    // 100 + 200 + 300 = 600 nanoUsd
    // a árvore chega fora da ordem do início; a saída é a do início
    const tree = arvore(
      [
        tent(2, "17:55:00", "17:56:00", "falhou", { nanoUsd: 100 }, trocada),
        tent(4, "18:00:00", null, "andamento", { nanoUsd: 300 }),
        tent(3, "17:57:00", "17:58:00", "falhou", { nanoUsd: 200 }, trocada),
      ],
      spawn(1, 2, 3, 4),
    );
    const r = separa(tree);
    const filhos = r.nodes.filter((n: any) => n.id !== 1);
    expect(filhos.map((n: any) => [n.id, n.abre, n.pilha, n.ordem, n.tentativa, n.antes.length, n.own.nanoUsd])).toEqual([
      [2, 2, 2, 1, null, 0, 100],
      [3, 3, 2, 2, null, 0, 200],
      [4, 4, 2, 3, null, 0, 300],
    ]);
    expect(r.edges.map((e: any) => [e.from, e.to, e.kind])).toEqual([[1, 2, "spawn"], [1, 3, "spawn"], [1, 4, "spawn"]]);
    expect([2, 3, 4].map((id) => r.dono.get(id))).toEqual([2, 3, 4]);
    // aninhar de novo é chamar sem o segundo argumento: um cartão, como antes
    expect(junta(tree).nodes).toHaveLength(2);
  });

  it("PU-2 (B-7): cada anterior fica com o próprio estado, sem 'outro SUPERVISOR'; a última segue a regra de hoje", () => {
    const r = separa(
      arvore(
        [
          tent(2, "17:55:00", "17:56:00", "falhou", {}, trocada),
          tent(3, "17:57:00", "17:58:00", "falhou", {}, recusada),
          tent(4, "18:00:00", "18:01:00", "falhou", {}, trocada),
        ],
        spawn(1, 2, 3, 4),
      ),
    );
    const de = (id: number) => r.nodes.find((n: any) => n.id === id);
    expect(de(2).estado).toEqual(trocada.estado);
    expect(de(2).continuou).toBeUndefined();
    expect(de(3).estado).toEqual(recusada.estado);
    expect(de(4)).toMatchObject({ continuou: true, estado: { texto: "Continuou em outro SUPERVISOR" } });
  });

  it("PU-3 (B-5): só o cartão aberto se separa; o outro segue empilhado e o de uma tentativa só não ganha número", () => {
    const nome = (n: string) => ({ name: n });
    const tree = arvore(
      [
        tent(2, "17:55:00", "17:56:00", "falhou", {}, nome("A")),
        tent(3, "17:57:00", "17:58:00", "concluido", {}, nome("A")),
        tent(4, "17:55:00", "17:56:00", "falhou", {}, nome("B")),
        tent(5, "17:57:00", "17:58:00", "concluido", {}, nome("B")),
        tent(6, "17:55:00", "17:56:00", "concluido", {}, nome("C")),
      ],
      spawn(1, 2, 3, 4, 5, 6),
    );
    const r = separa(tree, [2]);
    expect(r.nodes.map((n: any) => n.id)).toEqual([1, 2, 3, 4, 6]);
    expect(r.nodes.find((n: any) => n.id === 4)).toMatchObject({ tentativa: 2, abre: 5 });
    expect(r.nodes.find((n: any) => n.id === 6).ordem).toBeUndefined();
  });
});

describe("openView: a sobra das abas", () => {
  it("PU-5 (B-9): o vão abaixo de uma fileira com pilha é a pilha + 35; sem pilha, o de sempre", () => {
    const nos = [{ id: 1, role: null }, { id: 2, role: null }, { id: 3, role: null }];
    const arestas = [{ from: 1, to: 2, kind: "spawn" }, { from: 2, to: 3, kind: "spawn" }];
    const alturas = new Map([[1, 100], [2, 100], [3, 100]]);
    const r = (layoutGraph as any)(1, nos, arestas, alturas, undefined, 40, new Map([[2, 60]]));
    // 100 + 40 = 140; 140 + 100 + (60 + 35) = 335
    expect(r.nodes.map((n: any) => n.y)).toEqual([0, 140, 335]);
  });

  it("PU-4 (B-9): 25 px a mais na altura do enquadre encolhem o zoom", () => {
    // fundo = 259 + 288 = 547; (500 - 32) / 547 sem sobra e / (547 + 25) com ela
    const nos = [{ id: 1, layer: 1, x: 0, y: 0 }, { id: 2, layer: 2, x: 0, y: 259 }];
    const alturas = new Map([[1, 199], [2, 288]]);
    const zoom = (sobra?: number) => (openView as any)(nos, 1200, 500, alturas, false, sobra).zoom;
    expect(zoom()).toBeCloseTo(468 / 547, 4);
    expect(zoom(25)).toBeCloseTo(468 / 572, 4);
  });
});
