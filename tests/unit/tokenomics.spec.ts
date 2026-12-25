import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { describe, expect, test } from "vitest";
import * as lib from "../../src/lib/tokenomics";

// Fonte da verdade: tests/fixtures/tokenomics-amostra.html (cópia de ~/.local/state/obs-240/amostra/modelo.html).
// Rodamos o <script> da amostra em node:vm, com stubs mínimos de DOM, e comparamos com src/lib/tokenomics.ts
// usando o MESMO dado inventado. Nada de contas.json: os nomes são "Loja Aurora", "Projeto Azul" etc.

const FIX = (nome: string) => fileURLToPath(new URL(`../fixtures/${nome}`, import.meta.url));
const AMOSTRA = readFileSync(FIX("tokenomics-amostra.html"), "utf8");
const CFG = JSON.parse(readFileSync(FIX("tokenomics-config.json"), "utf8")) as { times: any[]; cambio: any; fontes: any[] };

const JANELA = { de: "2026-12-12", ate: "2026-12-24", geradoEm: "2026-12-24T04:54:02-03:00" };
const FACTORIES = [
  { id: "loja-aurora", nome: "Loja Aurora", produto: true },
  { id: "projeto-azul", nome: "Projeto Azul", produto: true },
  { id: "fabrica-base", nome: "Manutenção da Factory", produto: false },
];
const dia2 = (d: number) => `2026-12-${String(d).padStart(2, "0")}`;

// Dado inventado e determinístico: 48 tarefas em 5 factories (incluindo manutenção e "sem-factory"),
// com estimativas, paradas, esperas, refazimentos e dias com e sem registro.
function dadosFicticios(): any {
  const tarefas: any[] = [];
  for (let n = 1; n <= 48; n++) {
    const factory = ["loja-aurora", "projeto-azul", "loja-aurora", "fabrica-base", "sem-factory"][n % 5];
    const situacao = n % 7 === 0 ? "andamento" : n % 11 === 0 ? "espera" : n % 13 === 0 ? "planejada" : "concluida";
    const ini = 12 + (n % 10);
    const fim = Math.min(24, ini + (n % 4));
    const b = 50 + ((n * 37) % 300), p = b + ((n * 11) % 200), a = p + ((n * 13) % 300);
    const fora = factory === "fabrica-base" || factory === "sem-factory";
    tarefas.push({
      n,
      titulo: `Entrega ${n}`,
      factory,
      situacao,
      pontos: [1, 2, 3, 5, 8, 13][n % 6],
      inicio: dia2(ini),
      fim: situacao === "concluida" ? dia2(fim) : null,
      relogioMin: 20 + n * 3,
      horasAgente: 1 + (n % 8) * 2,
      usd: Number((1.5 + (n % 5) * 0.7).toFixed(2)),
      paradas: n % 5,
      esperaMin: situacao === "espera" ? 30 + n : n % 4 === 0 ? 15 : 0,
      nivel: null,
      produto: fora ? false : null,
      pessoa: n % 6 === 0 ? null : { baixo: b, provavel: p, alto: a, a: [b, p, a], b: [b, p, a], porque: "Estimativa inventada" },
      refaz: n % 9 === 0,
      esperaDono: situacao === "espera" ? n % 2 === 0 : null,
      fora: null,
      agentes: 1 + (n % 4),
    });
  }
  const dias: any[] = [];
  for (const f of [...FACTORIES.map((x) => x.id), "sem-factory", "todas"]) {
    for (let d = 12; d <= 24; d++) {
      if (f === "projeto-azul" && d === 20) continue; // dia sem registro: a conta não inventa zero
      const h = 2 + ((d * 7 + f.length) % 9);
      dias.push({ dia: dia2(d), factory: f, horasAgente: h * 3.5, horasRelogio: h, media: 1 + (d % 3), pico: 1 + (d % 5), usd: Number((h * 0.8).toFixed(2)) });
    }
  }
  const porDia = [];
  for (let d = 12; d <= 24; d++) porDia.push({ dia: dia2(d), baixo: 3 + (d % 4), provavel: 5 + (d % 4), alto: 8 + (d % 4) });
  return { janela: JANELA, factories: FACTORIES, tarefas, dias, dono: { porDia, mensagens: 120, respostas: 40 }, times: CFG.times, cambio: CFG.cambio, fontes: CFG.fontes };
}
const DADOS = dadosFicticios();
const TIME8 = [...CFG.times].sort((a, b) => a.pessoas - b.pessoas).findIndex((t) => t.pessoas === 8);

// Contrato de uma "motor": a amostra e a lib expõem o mesmo conjunto.
type Motor = Record<string, (...a: any[]) => any>;
const norm = (x: unknown) => JSON.parse(JSON.stringify(x ?? null));

function elemento() {
  return { hidden: false, value: "", innerHTML: "", textContent: "", style: {}, open: false, scrollLeft: 0, clientWidth: 680, setSelectionRange() {}, addEventListener() {}, classList: { add() {}, remove() {}, toggle() {} } };
}

// A amostra, sem DOM: roda as declarações do <script> até a primeira linha que mexe na tela.
function motorAmostra(dados: any): Motor {
  const ini = AMOSTRA.indexOf("\n<script>\n") + "\n<script>\n".length;
  const fim = AMOSTRA.indexOf('$("f-p").innerHTML');
  const codigo = AMOSTRA.slice(ini, fim);
  const ctx: Record<string, any> = {
    console,
    matchMedia: () => ({ matches: false }),
    document: {
      documentElement: { dataset: {} },
      getElementById: (id: string) => (id === "dados" ? { textContent: JSON.stringify(dados) } : id === "fotos" ? { textContent: "{}" } : elemento()),
    },
  };
  vm.createContext(ctx);
  vm.runInContext(codigo, ctx, { filename: "tokenomics-amostra.html" });
  const roda = (s: string) => vm.runInContext(s, ctx);
  const comFiltro = (f: any) => {
    ctx.__f = f;
    roda("S.de=__f.de; S.ate=__f.ate; S.f=__f.f; S.t=__f.t; S.time=__f.time;");
  };
  const numeros = (html: string, re: RegExp) => {
    const m = html.match(re);
    return m ? Number((m[1] ?? m[2]).replace(/\./g, "").replace(",", ".")) : null;
  };
  return {
    calc(_d: unknown, _c: unknown, f: any) {
      comFiltro(f);
      return roda("calc()");
    },
    sugestoes(c: any) {
      ctx.__c = c;
      return roda("sugestoes(__c)");
    },
    custoFactory(c: any) {
      ctx.__c = c;
      const r = roda("custo(__c)");
      return { tot: r.tot, lig: r.lig, fb: r.fb };
    },
    concentracao10(c: any) {
      ctx.__c = c;
      const html: string = roda("fraco(__c)");
      return numeros(html, /\((\d+)%\)|são (\d+)% das horas/);
    },
    entrega(c: any) {
      ctx.__c = c;
      const html: string = roda("gente(__c)");
      if (!html) return null;
      const du = html.match(/(\d+) (?:dia|dias) (?:útil|úteis)/);
      const pessoas = html.match(/cerca de (\d+) pessoas? construindo/);
      return { du: du ? Number(du[1]) : null, pessoas: pessoas ? Number(pessoas[1]) : null };
    },
    periodo(v: string) {
      ctx.__v = v;
      return roda("periodo(__v), ({ de: S.de, ate: S.ate })");
    },
    foraDe(t: any) {
      ctx.__t = t;
      return roda("foraDe(__t)");
    },
    produto(t: any) {
      ctx.__t = t;
      return roda("produto(__t)");
    },
    nivel(t: any) {
      ctx.__t = t;
      return roda("nivel(__t)");
    },
    soma(a: any[], f: (x: any) => any) {
      ctx.__a = a;
      ctx.__f = f;
      return roda("soma(__a, __f)");
    },
    mediana(a: any[]) {
      ctx.__a = a;
      return roda("mediana(__a)");
    },
    faixa(a: number[]) {
      if (a.length === 0) return null;
      ctx.__a = a;
      const s = roda("faixa(__a, x => x)");
      const m = typeof s === "string" && s.match(/^de (-?[\d.]+) a (-?[\d.]+)$/);
      return m ? { min: Number(m[1]), max: Number(m[2]) } : null;
    },
    dia(s: any) {
      ctx.__s = s;
      return roda("dia(__s)");
    },
    uteis(a: string, b: string) {
      ctx.__a = a;
      ctx.__b = b;
      return roda("uteis(__a, __b)");
    },
  };
}

// Motor da lib nova, no mesmo formato.
const motorLib: Motor = {
  calc: lib.calc,
  sugestoes: lib.sugestoes,
  custoFactory: (lib as any).custoFactory,
  concentracao10: (lib as any).concentracao10,
  entrega: (lib as any).entrega,
  periodo: (lib as any).periodo,
  foraDe: (t: any) => lib.foraDe(t, DADOS.factories),
  produto: (t: any) => lib.produto(t, DADOS.factories),
  nivel: lib.nivel,
  soma: lib.soma,
  mediana: lib.mediana,
  faixa: lib.faixa,
  dia: lib.dia,
  uteis: lib.uteis,
};

const chave = (t: any) => `${t.n}|${t.factory}`;
const achar = (f: (t: any) => boolean) => {
  const t = DADOS.tarefas.find(f);
  if (!t) throw new Error("dado inventado sem o caso");
  return chave(t);
};
const CASOS_TAREFA = {
  "tarefa concluída": achar((t) => t.situacao === "concluida" && t.factory === "loja-aurora" && t.pessoa),
  "tarefa aberta": achar((t) => t.situacao === "andamento"),
  "sem estimativa": achar((t) => t.situacao === "concluida" && t.factory === "projeto-azul" && !t.pessoa),
  "tarefa de manutenção": achar((t) => t.factory === "fabrica-base" && t.situacao === "concluida"),
};

const FILTROS: { nome: string; f: { de: string; ate: string; f: string; t: string | null; time: number } }[] = [];
function montaFiltros(ref: Motor) {
  const per = (v: string) => ref.periodo(v);
  const base = { f: "", t: null, time: TIME8 };
  FILTROS.length = 0;
  FILTROS.push({ nome: "tudo", f: { ...base, ...per("tudo") } });
  FILTROS.push({ nome: "7 dias", f: { ...base, ...per("7") } });
  FILTROS.push({ nome: "3 dias", f: { ...base, ...per("3") } });
  FILTROS.push({ nome: "um dia só", f: { ...base, de: "2026-12-21", ate: "2026-12-21" } });
  FILTROS.push({ nome: "datas", f: { ...base, de: "2026-12-19", ate: "2026-12-20" } });
  for (const x of FACTORIES) FILTROS.push({ nome: x.nome, f: { ...base, ...per("tudo"), f: x.id } });
  FILTROS.push({ nome: "Sem factory", f: { ...base, ...per("tudo"), f: "sem-factory" } });
  for (const [nome, t] of Object.entries(CASOS_TAREFA)) FILTROS.push({ nome, f: { ...base, ...per("tudo"), t } });
  FILTROS.push({ nome: "tudo, time de 3", f: { ...base, ...per("tudo"), time: 0 } });
  FILTROS.push({ nome: "tudo, time de 20", f: { ...base, ...per("tudo"), time: 2 } });
}

function paridade(nomeSuite: string, nova: () => Motor) {
  describe(nomeSuite, () => {
    const ref = motorAmostra(DADOS);
    montaFiltros(ref);
    const cfg = { times: DADOS.times, cambio: DADOS.cambio, fontes: DADOS.fontes };

    test("PAR-0 periodo: tudo, 7 dias e 3 dias saem iguais", () => {
      const m = nova();
      for (const v of ["tudo", "7", "3"]) expect(norm(m.periodo(v, JANELA))).toEqual(norm(ref.periodo(v)));
    });

    for (const cen of FILTROS) {
      test(`PAR-1 conta e sugestões iguais: ${cen.nome}`, () => {
        const m = nova();
        const cA = ref.calc(DADOS, cfg, cen.f);
        const cB = m.calc(DADOS, cfg, cen.f);
        // a conta inteira: horas, dono, N, prazo, custo, lista, paradas, nível, dias, base e manutenção
        expect(norm(cB)).toEqual(norm(cA));
        expect(norm(m.sugestoes(cB, DADOS))).toEqual(norm(ref.sugestoes(cA, DADOS)));
      });
      test(`PAR-2 dólar, fraco e gente iguais: ${cen.nome}`, () => {
        const m = nova();
        const cA = ref.calc(DADOS, cfg, cen.f);
        const cB = m.calc(DADOS, cfg, cen.f);
        expect(norm(m.custoFactory(cB, DADOS.cambio))).toEqual(norm(ref.custoFactory(cA, DADOS.cambio)));
        expect(m.concentracao10(cB)).toBe(ref.concentracao10(cA));
        expect(norm(m.entrega(cB))).toEqual(norm(ref.entrega(cA)));
      });
    }

    test("PAR-3 tarefa por tarefa: fora, produto e nível", () => {
      const m = nova();
      for (const t of DADOS.tarefas) {
        expect(norm(m.foraDe(t))).toEqual(norm(ref.foraDe(t)));
        expect(m.produto(t)).toBe(ref.produto(t));
        expect(m.nivel(t)).toBe(ref.nivel(t));
      }
    });

    test("PAR-4 somas, mediana, faixa e dias úteis", () => {
      const m = nova();
      const valores = [3, 1, 4, 1, 5, 9, 2, 6];
      expect(norm(m.soma(DADOS.tarefas, (t: any) => t.pessoa?.provavel))).toEqual(norm(ref.soma(DADOS.tarefas, (t: any) => t.pessoa?.provavel)));
      expect(m.mediana(valores)).toBe(ref.mediana(valores));
      expect(norm(m.faixa([500, 1200, 900]))).toEqual(norm(ref.faixa([500, 1200, 900])));
      expect(m.uteis("2026-12-19", "2026-12-20")).toBe(ref.uteis("2026-12-19", "2026-12-20"));
      expect(m.uteis("2026-12-14", "2026-12-24")).toBe(ref.uteis("2026-12-14", "2026-12-24"));
      expect(m.dia("2026-12-24T02:30:00Z")).toBe(ref.dia("2026-12-24T02:30:00Z"));
    });
  });
}

// O teste é válido se a amostra passa contra ela mesma.
paridade("paridade: amostra contra ela mesma (tem de passar)", () => motorAmostra(DADOS));
// A lib nova contra a amostra.
paridade("paridade: src/lib/tokenomics.ts contra a amostra", () => motorLib);

// Casos de borda e a configuração pública. Os números vêm das contas escritas em comentário.
describe("tokenomics: casos de borda da lib", () => {
  const filtro = (extra: Record<string, unknown> = {}) => ({ de: JANELA.de, ate: JANELA.ate, f: "", t: null, time: TIME8, ...extra });
  const pes = (b: number, v: number, a: number) => ({ baixo: b, provavel: v, alto: a, a: [b, v, a], b: [b, v, a], porque: "" });
  const tarefa = (p: Record<string, unknown> & { n: number }) => ({
    titulo: "Tarefa inventada", factory: "loja-aurora", situacao: "concluida", pontos: null, inicio: "2026-12-19", fim: "2026-12-19",
    relogioMin: null, horasAgente: null, usd: null, paradas: 0, esperaMin: null, nivel: null, produto: null, pessoa: null,
    refaz: false, esperaDono: null, fora: null, agentes: null, ...p,
  });
  const dados = (p: Record<string, unknown> = {}) => ({ ...DADOS, tarefas: [], dias: [], dono: { porDia: [], mensagens: 0, respostas: 0 }, ...p });
  const cfgLib = { times: CFG.times, cambio: CFG.cambio, fontes: CFG.fontes };

  test("TK-1 entrada: datas e somas sem dado", () => {
    expect(lib.dia(null)).toBeNull();
    expect(lib.dia("")).toBeNull();
    expect(lib.dia("2026-12-24")).toBe("2026-12-24");
    // 2026-12-24T02:30Z é 2026-12-23 às 23:30 em São Paulo (UTC-3)
    expect(lib.dia("2026-12-24T02:30:00Z")).toBe("2026-12-23");
    // 19/12 é sábado e 20/12 é domingo: zero dias úteis; 21/12 a 25/12: cinco
    expect(lib.uteis("2026-12-19", "2026-12-20")).toBe(0);
    expect(lib.uteis("2026-12-21", "2026-12-25")).toBe(5);
    expect(lib.soma([], (x: number) => x)).toEqual({ v: null, n: 0, de: 0 });
  });

  test("TK-2 legado: dono sem dias vira null, nunca zero", () => {
    const c = lib.calc(dados({ tarefas: [tarefa({ n: 1, produto: true, pessoa: pes(1, 2, 3) })] }) as any, cfgLib, filtro());
    // sem dias de dono no recorte, as horas do dono são sem dado
    expect(c.dono).toEqual([null, null, null]);
    expect(c.N).toBeNull();
  });

  test("TK-3 colisão: o campo fora manda; factory de manutenção não conta", () => {
    expect(lib.foraDe(tarefa({ n: 1, produto: true, fora: "manutencao" }) as any, DADOS.factories)).toBe("manutencao");
    expect(lib.foraDe(tarefa({ n: 2, factory: "fabrica-base", produto: false }) as any, DADOS.factories)).toBe("manutencao");
    expect(lib.foraDe(tarefa({ n: 3, factory: "sem-factory" }) as any, DADOS.factories)).toBe("sem-factory");
    expect(lib.foraDe(tarefa({ n: 4 }) as any, DADOS.factories)).toBeNull();
    const m = tarefa({ n: 5, factory: "fabrica-base", produto: false, pessoa: pes(9, 9, 9) });
    const c = lib.calc(dados({ tarefas: [m] }) as any, cfgLib, filtro({ f: "fabrica-base" }));
    // factory de manutenção escolhida: a conta mostra o que há, mas não é ganho
    expect(c.soManut).toBe(true);
    expect(c.base.map((x: any) => x.n)).toEqual([5]);
  });

  test("TK-4 tempo: o recorte usa a data de São Paulo e deixa de fora o que cai fora da janela", () => {
    const tarefas = [
      tarefa({ n: 1, fim: "2026-12-18", pessoa: pes(100, 200, 300) }),
      tarefa({ n: 2, fim: "2026-12-20T01:30:00Z", pessoa: pes(10, 20, 30) }), // 19/12 em São Paulo: dentro
      tarefa({ n: 3, fim: "2026-12-24", pessoa: pes(1000, 2000, 3000) }),
    ];
    const porDia = [
      { dia: "2026-12-05", baixo: 999, provavel: 999, alto: 999 },
      { dia: "2026-12-19", baixo: 1, provavel: 2, alto: 3 },
    ];
    const c = lib.calc(dados({ tarefas, dono: { porDia, mensagens: 10, respostas: 0 } }) as any, cfgLib, filtro({ de: "2026-12-19", ate: "2026-12-20" }));
    expect(c.feitas.map((x: any) => x.n)).toEqual([2]);
    expect(c.H).toEqual([10, 20, 30]);
    expect(c.dono).toEqual([1, 2, 3]);
  });

  test("TK-5 falha: faixa, nível e folha sem NaN", () => {
    expect(lib.faixa([])).toBeNull();
    expect(lib.nivelDaFactory([])).toBeNull();
    const semSalario = { ...CFG.times[TIME8], papeis: [{ papel: "Engenheiro", quantos: 8, salario: [4000, null, 6000], fonte: 1 }] };
    expect(lib.folha(semSalario as any)).toEqual([32000, null, 48000]);
    const cu = lib.custoTime([66.67, 180, 450], lib.folha(semSalario as any), semSalario as any);
    expect(cu[1]).toBeNull();
    expect(cu.some((v: unknown) => typeof v === "number" && Number.isNaN(v))).toBe(false);
  });

  test("TK-6 B-1 e B-2: horas de pessoa em faixa, com o que fica fora à parte", () => {
    const tarefas = [
      tarefa({ n: 1, produto: true, pessoa: pes(500, 600, 700) }),
      tarefa({ n: 2, produto: true, pessoa: pes(300, 400, 500) }),
      tarefa({ n: 3, produto: true, pessoa: null }),
      tarefa({ n: 4, factory: "fabrica-base", produto: false, pessoa: pes(9000, 9000, 9000) }),
      tarefa({ n: 5, factory: "sem-factory", pessoa: pes(9000, 9000, 9000) }),
    ];
    const c = lib.calc(dados({ tarefas }) as any, cfgLib, filtro());
    // 500 + 300 = 800; 600 + 400 = 1.000; 700 + 500 = 1.200; duas de três concluídas de produto têm estimativa
    expect(c.H).toEqual([800, 1000, 1200]);
    expect(c.est.length).toBe(2);
    expect(c.base.length).toBe(3);
    expect(c.manut.map((x: any) => lib.foraDe(x, DADOS.factories))).toEqual(["manutencao", "sem-factory"]);
  });

  test("TK-7 B-3 e B-4: N vezes com horas do dono em faixa", () => {
    const porDia = [
      { dia: "2026-12-05", baixo: 999, provavel: 999, alto: 999 },
      { dia: "2026-12-19", baixo: 10, provavel: 20, alto: 30 },
      { dia: "2026-12-20", baixo: 20, provavel: 30, alto: 40 },
    ];
    const pessoa = pes(2000, 4500, 9000);
    const c = lib.calc(dados({ tarefas: [tarefa({ n: 1, produto: true, horasAgente: 500, pessoa })], dono: { porDia, mensagens: 60, respostas: 0 } }) as any, cfgLib, filtro());
    // dono: 10 + 20 = 30; 20 + 30 = 50; 30 + 40 = 70. N = 2.000 ÷ 70; 4.500 ÷ 50; 9.000 ÷ 30
    expect(c.dono).toEqual([30, 50, 70]);
    expect(c.N[0]).toBeCloseTo(28.57, 2);
    expect(c.N[1]).toBeCloseTo(90, 6);
    expect(c.N[2]).toBeCloseTo(300, 6);
    // com uma factory escolhida, o número só vale para tudo junto
    const so = lib.calc(dados({ tarefas: [tarefa({ n: 1, produto: true, pessoa })], dono: { porDia, mensagens: 60, respostas: 0 } }) as any, cfgLib, filtro({ f: "loja-aurora" }));
    expect(so.N).toBeNull();
  });

  test("TK-8 B-5 e B-6: prazo em dias úteis e custo do time de 8 pessoas", () => {
    const H = [2000, 4500, 9000];
    // prazo = H ÷ (5 construindo × horas úteis): 2.000 ÷ (5 × 6); 4.500 ÷ (5 × 5); 9.000 ÷ (5 × 4)
    const pz = lib.prazo(H, { ...CFG.times[TIME8], constroem: 5, horasUteisDia: [4, 5, 6] } as any);
    expect(pz[0]).toBeCloseTo(66.67, 2);
    expect(pz[1]).toBeCloseTo(180, 6);
    expect(pz[2]).toBeCloseTo(450, 6);
    // time inventado: 8 engenheiros a 4.000 / 5.000 / 6.000, encargos 1,44 / 1,71 / 1,90, 5 constroem
    const time = { ...CFG.times[TIME8], papeis: [{ papel: "Engenheiro", quantos: 8, salario: [4000, 5000, 6000], fonte: 1 }], encargos: [1.44, 1.71, 1.9], horasUteisDia: [4, 5, 6], constroem: 5 };
    // folha = 8 × salário: 32.000; 40.000; 48.000
    expect(lib.folha(time as any)).toEqual([32000, 40000, 48000]);
    // custo = folha × encargos ÷ 21 × prazo: 32.000 × 1,44 ÷ 21 × 66,67; 40.000 × 1,71 ÷ 21 × 180; 48.000 × 1,90 ÷ 21 × 450
    const cu = lib.custoTime(pz, lib.folha(time as any), time as any);
    expect(cu[0]).toBeCloseTo(146285.71, 1);
    expect(cu[1]).toBeCloseTo(586285.71, 1);
    expect(cu[2]).toBeCloseTo(1954285.71, 1);
  });

  test("TK-9 B-7: nível por parada e nível da factory pela regra de 8 em 10", () => {
    expect(lib.nivel(tarefa({ n: 1, paradas: 0 }) as any)).toBe(5);
    expect(lib.nivel(tarefa({ n: 2, paradas: 2 }) as any)).toBe(4);
    expect(lib.nivel(tarefa({ n: 3, paradas: 3 }) as any)).toBe(3);
    // 6 de 10 no nível 5 (menos de 8 em 10); 9 de 10 no nível 4 ou acima: nível 4
    expect(lib.nivelDaFactory([5, 5, 5, 5, 5, 5, 4, 4, 4, 3])).toBe(4);
    // 8 de 10 no nível 5: nível 5
    expect(lib.nivelDaFactory([5, 5, 5, 5, 5, 5, 5, 5, 4, 3])).toBe(5);
    // 4 de 10 no nível 5 e 8 de 10 no nível 4 ou acima: nível 4
    expect(lib.nivelDaFactory([5, 5, 5, 5, 4, 4, 4, 4, 3, 3])).toBe(4);
  });

  test("TK-10 B-8 e B-9: sugestões com tarefas de origem, e o filtro de uma tarefa", () => {
    const tarefas = [
      tarefa({ n: 1, situacao: "espera", esperaDono: true, esperaMin: 60, paradas: 1, titulo: "Tarefa espera" }),
      tarefa({ n: 2, refaz: true, horasAgente: 3 }),
      tarefa({ n: 3, paradas: 3 }),
      tarefa({ n: 4, paradas: 1 }),
    ];
    const d = dados({ tarefas, dono: { porDia: [{ dia: "2026-12-19", baixo: 60, provavel: 90, alto: 120 }], mensagens: 60, respostas: 0 } });
    const c = lib.calc(d as any, cfgLib, filtro());
    const s = lib.sugestoes(c, d as any);
    expect(s.length).toBeLessThanOrEqual(5);
    expect(s[0].t).toBe("Responda o que está esperando agora");
    expect(s[0].l.map((x: any) => x.n)).toEqual([1]);
    expect(s[0].pede).toContain("(estimativa)");
    const uma = lib.calc(d as any, cfgLib, filtro({ t: "2|loja-aurora" }));
    expect(uma.lista.map((x: any) => x.n)).toEqual([2]);
    expect(uma.um?.n).toBe(2);
  });

  test("TK-11 B-10: cada filtro que a conta não permite tem a sua frase, e a frase existe na amostra", () => {
    const d = dados({
      tarefas: [
        tarefa({ n: 1, produto: true, pessoa: pes(1, 2, 3) }),
        tarefa({ n: 7, situacao: "andamento", inicio: "2026-12-21", fim: null, pessoa: null }),
        tarefa({ n: 8, produto: true, pessoa: null }),
      ],
      dono: { porDia: [{ dia: "2026-12-21", baixo: 1, provavel: 2, alto: 3 }], mensagens: 1, respostas: 0 },
    });
    const frases = {
      umDia: "Em poucos dias este número oscila: cada tarefa conta inteira no dia em que termina.",
      umaFactory: "Este número só vale para tudo junto.",
      naoTerminou: "Esta tarefa ainda não terminou, por isso não há estimativa de pessoa.",
      semEstimativa: "sem estimativa",
    };
    // cada frase do contrato tem de estar no texto da amostra, palavra por palavra
    for (const f of Object.values(frases)) expect(AMOSTRA).toContain(f);
    expect(lib.avisos(lib.calc(d as any, cfgLib, filtro({ de: "2026-12-21", ate: "2026-12-21" })) as any)).toContain(frases.umDia);
    expect(lib.avisos(lib.calc(d as any, cfgLib, filtro({ f: "loja-aurora" })) as any)).toContain(frases.umaFactory);
    expect(lib.avisos(lib.calc(d as any, cfgLib, filtro({ t: "7|loja-aurora" })) as any)).toContain(frases.naoTerminou);
    expect(lib.avisos(lib.calc(d as any, cfgLib, filtro({ t: "8|loja-aurora" })) as any)).toContain(frases.semEstimativa);
    // tudo junto, 13 dias, com estimativa: nenhum aviso
    expect(lib.avisos(lib.calc(d as any, cfgLib, filtro()) as any)).toEqual([]);
  });

  test("TK-12 config pública: as chaves (inclui as fotos com autor, licença e página), e o arquivo é o mesmo da fixture", () => {
    const cfg = JSON.parse(readFileSync(FIX("../../config/tokenomics.json"), "utf8")) as Record<string, unknown>;
    // T-20261222-equipes-lado-a-lado: a chave `lado` (fontes e textos fixos dos cartões do risco) entra na config pública
    expect(Object.keys(cfg).sort()).toEqual(["cambio", "equipe", "fontes", "fotos", "lado", "times"]);
    expect(cfg).toEqual(CFG);
    const times = cfg.times as any[];
    expect(times.find((t) => t.pessoas === 8)?.encargos).toEqual([1.44, 1.71, 1.9]);
    expect(times.find((t) => t.pessoas === 20)?.constroem).toBe(12);
  });
});
