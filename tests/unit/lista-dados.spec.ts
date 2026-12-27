// Folha listas-dados (tarefa 243, especialista-dados-ts): GET /api/lista, a lista que cada cartão abre.
// Cada total é o número que o cartão mostra (dashboard() e quadro() são o gabarito). Dados inventados (cena da factory-nas-contas).
// Na base a falha esperada é "Cannot find module" de src/app/api/lista/route.ts e de src/server/lista.ts.
import { afterEach, expect, test, vi } from "vitest";
import { GET } from "../../src/app/api/lista/route";
import { dashboard } from "../../src/server/dashboard";
import { quadro } from "../../src/server/quadro";
import { AGORA, cenaAceite, cenaBase, min, prepara, SEM } from "./factory-nas-contas-cena";

// as tarefas do Orca vêm desta lista: a leitura do Orca não entra no teste
const orca = vi.hoisted(() => ({ tarefas: [] as any[] }));
vi.mock("../../src/server/tarefas", async (importOriginal) => ({ ...(await importOriginal<any>()), tarefasDoOrca: () => orca.tarefas }));

// a rota lê o banco de OBS_DB, com uma conexão por banco (como no servidor) e o relógio fixo
vi.mock("../../src/server/runtime", async (importOriginal) => {
  const real: any = await importOriginal();
  const { openDb: abre } = await import("../../src/server/db");
  const conexoes = new Map<string, any>();
  const db = (p: string) => conexoes.get(p) ?? conexoes.set(p, abre(p)).get(p);
  return { ...real, now: () => AGORA, reply: (make: any) => Response.json(make(db(process.env.OBS_DB!))) };
});
afterEach(() => vi.unstubAllEnvs());

const pede = async (q: string, status = 200) => {
  const r = GET(new Request(`http://localhost/api/lista?${q}`)) as Response;
  expect(r.status, q).toBe(status);
  return (await r.json()) as any;
};
/** Tarefa do Orca inventada: concluída no `fim` (ISO), com o título dado. */
const tarefa = (numero: number, titulo: string, fim: string | null, estado = "done") => ({
  numero, titulo, resumo: null, estado, bot: "bot-a", criadaEm: fim, atualizadaEm: fim, terminadaEm: fim, pergunta: null, espera: null, revisao: null,
  despachos: [], execucoes: [],
  marcos: { pedida: fim, comecou: fim, esperandoVoce: null, esperando: null, ultimoSinal: null, concluida: estado === "done" ? fim : null, cancelada: null },
});

// B-1 (custo): cada linha é uma sessão com custo; o total é o do cartão Equivalente em API, sem factory e com cada factory
test("B-1 /api/lista?tipo=custo: uma linha por sessão; total = o cartão do Dashboard, sem factory e por factory", async () => {
  const db = prepara();
  cenaBase(db);
  for (const periodo of ["dia", "semana"] as const) {
    const painel = dashboard(db, periodo, AGORA);
    const d = await pede(`tipo=custo&periodo=${periodo}`);
    expect(d.linhas, periodo).toHaveLength(painel.execucoes.total);
    expect(d.total, periodo).toEqual({ n: painel.execucoes.total, nanoUsd: painel.custo.nanoUsd });
    for (const id of ["aurora", "horta", "padaria", SEM]) {
      const porFactory = await pede(`tipo=custo&periodo=${periodo}&factory=${id}`);
      expect([id, porFactory.total.nanoUsd], periodo).toEqual([id, painel.porFactory[id].custo.nanoUsd]);
      expect(porFactory.linhas.every((l: any) => l.factoryId === id), periodo).toBe(true);
    }
  }
  db.close();
});

// B-2 (agentes): o mesmo conjunto de sessões do cartão Agentes; total = execucoes.total, por factory também
test("B-2 /api/lista?tipo=agentes: total = o cartão Agentes, sem factory e com cada factory", async () => {
  const db = prepara();
  cenaBase(db);
  const painel = dashboard(db, "dia", AGORA);
  expect((await pede("tipo=agentes&periodo=dia")).total.n).toBe(painel.execucoes.total);
  for (const id of ["aurora", "horta", "padaria", SEM]) {
    const d = await pede(`tipo=agentes&periodo=dia&factory=${id}`);
    expect([id, d.total.n], id).toEqual([id, painel.porFactory[id].execucoes.total]);
  }
  db.close();
});

// B-3 (tarefas): as concluídas do período, com o término de cada uma; o total é o da coluna Concluída do quadro
test("B-3 /api/lista?tipo=tarefas: cada linha tem o término da tarefa; total = a coluna Concluída do quadro no mesmo período", async () => {
  const db = prepara();
  cenaBase(db);
  orca.tarefas = [
    tarefa(101, "Tela de cadastro", min(60)),
    tarefa(102, "Relatório de estoque", min(30)),
    tarefa(103, "Filtro por loja", min(60 * 24 * 10)), // fora da semana
    tarefa(104, "Exportar planilha", null, "working"), // em andamento: não é concluída
  ];
  const coluna = quadro(db, "semana", AGORA).colunas.find((c) => c.id === "concluida")!;
  const d = await pede("tipo=tarefas&periodo=semana");
  expect(d.total).toEqual({ n: coluna.total });
  expect(d.linhas.map((l: any) => [l.numero, l.fim])).toEqual([
    [101, orca.tarefas[0].terminadaEm],
    [102, orca.tarefas[1].terminadaEm],
  ]);
  db.close();
});

// B-4 (aceite): uma linha por folha (a primeira tentativa no período); total = o cartão Aceitas na 1ª tentativa
test("B-4 /api/lista?tipo=aceite: uma linha por folha; total = o cartão, com a factory de cada folha", async () => {
  const db = prepara();
  cenaBase(db);
  cenaAceite(db);
  const painel = dashboard(db, "semana", AGORA);
  const d = await pede("tipo=aceite&periodo=semana");
  expect(d.total).toEqual({ aceitas: painel.aceite.aceitas, n: painel.aceite.total });
  expect(d.linhas).toHaveLength(painel.aceite.total);
  expect(d.linhas.filter((l: any) => l.aceita).length).toBe(painel.aceite.aceitas);
  expect(d.linhas.map((l: any) => [l.folha, l.factoryId]).sort()).toEqual([["T-1", "horta"], ["T-2", "aurora"]]);
  db.close();
});

// B-5 (horas): as listas usam as horas rateadas e os centavos exibidos no cartão.
test("B-5 A-5 /api/lista?tipo=horas: bots e conversas têm as mesmas linhas e somas do cartão, com e sem factory", async () => {
  const db = prepara();
  cenaBase(db);
  const painel = dashboard(db, "dia", AGORA);
  const query = "tipo=horas&periodo=dia";
  const msPorHora = 3_600_000;
  const total = { ms: painel.origens.total.horas * msPorHora, centavos: painel.origens.total.custoCentavos };
  const todas = await pede(`${query}&parte=todas`);
  expect(todas).toEqual(await pede(`${query}&parte=total`));
  expect(todas.total).toEqual(total);
  expect(todas.linhas.reduce((soma: number, linha: { ms: number }) => soma + linha.ms, 0)).toBe(total.ms);

  const { conversasVinculadas: ligadas, semVinculo } = painel.origens;
  const global = await pede(`${query}&parte=conversas`);
  expect(await pede(`${query}&parte=bots`)).toEqual(global);
  expect(global.total).toEqual({
    ms: (ligadas.horas + semVinculo.horas) * msPorHora,
    centavos: ligadas.custoCentavos === null || semVinculo.custoCentavos === null
      ? null
      : ligadas.custoCentavos + semVinculo.custoCentavos,
  });
  expect(global.linhas.filter((linha: { factoryId: string }) => linha.factoryId === SEM))
    .toEqual([{ factoryId: SEM, ms: semVinculo.horas * msPorHora }]);
  expect((await pede(`${query}&parte=semVinculo&factory=aurora`)).total)
    .toEqual({ ms: semVinculo.horas * msPorHora, centavos: semVinculo.custoCentavos });

  const naAurora = painel.porFactory.aurora.origens.conversasVinculadas;
  expect(naAurora.horas).toBe(0);
  const filtradas = await pede(`${query}&parte=conversas&factory=aurora`);
  expect(await pede(`${query}&parte=bots&factory=aurora`)).toEqual(filtradas);
  expect(filtradas.total).toEqual({ ms: 0, centavos: naAurora.custoCentavos });
  expect(filtradas.linhas.every((linha: { factoryId: string }) => linha.factoryId === "aurora")).toBe(true);
  db.close();
});

// B-6 (bordas, legado e falha): sem dado a lista diz zero de verdade (padaria não tem folha); tipo e período ruins dão 400
test("B-6 sem linha a lista diz zero, e tipo, período ou parte que não existem dão 400", async () => {
  const db = prepara();
  cenaBase(db);
  cenaAceite(db);
  const d = await pede("tipo=aceite&periodo=semana&factory=padaria");
  expect(d).toEqual({ linhas: [], total: { aceitas: 0, n: 0 } });
  await pede("tipo=nenhum&periodo=semana", 400);
  await pede("tipo=custo&periodo=trimestre", 400);
  await pede("tipo=horas&periodo=dia&parte=tudo", 400);
  db.close();
});

// B-7 (entrada): sem período, a lista é a semana, como /api/dashboard
test("B-7 sem periodo a lista é a semana, e o total bate com o cartão da semana", async () => {
  const db = prepara();
  cenaBase(db);
  const painel = dashboard(db, "semana", AGORA);
  const d = await pede("tipo=custo");
  expect(d.total).toEqual({ n: painel.execucoes.total, nanoUsd: painel.custo.nanoUsd });
  db.close();
});

// B-7 (nome): a lista mostra o nome do agente, o mesmo das outras telas, e não o código da sessão
test("B-7 /api/lista?tipo=custo: cada linha traz o nome do agente, nunca o código da sessão", async () => {
  const db = prepara();
  cenaBase(db);
  const { linhas } = await pede("tipo=custo&periodo=semana");
  expect(linhas.length).toBeGreaterThan(0);
  for (const l of linhas) {
    expect(l.titulo, String(l.id)).toEqual(expect.any(String));
    expect(l.titulo).not.toBe("");
    expect(l.titulo, String(l.id)).not.toBe(l.agente);
  }
  db.close();
});
