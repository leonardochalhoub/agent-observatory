// F58 desempenho-rota: as contas de estimativa e realidade (função pura) e a leitura do arquivo de fatos. Tudo inventado (Horta).
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, test, vi } from "vitest";
import { desempenho, lerFatos, montaDesempenho } from "../../src/server/desempenho";
import { openDb } from "../../src/server/db";
import type { Etapa } from "../../src/server/etapas";
import type { Parte, Relogio } from "../../src/server/relogio";
import { tmp } from "./helpers";

afterEach(() => void vi.unstubAllEnvs());

const T0 = Date.UTC(2026, 11, 20, 12);
const em = (min: number, base = T0) => base + min * 60_000;
const iso = (min: number, base = T0) => new Date(em(min, base)).toISOString();

/** relógio a partir de trechos seguidos [parte, minutos]; intervalos em minutos desde o início */
function relogio(trechos: [Parte, number][], mais: { base?: number; aberta?: boolean; semEspera?: boolean; vaga?: [number, number][]; juizes?: [number, number][]; repetidas?: [number, number][] } = {}): Relogio {
  const base = mais.base ?? T0;
  let t = 0;
  const faixas = trechos.map(([parte, min]) => ({ parte, de: em(t, base), ate: em((t += min), base) }));
  const ms = (l: [number, number][] = []) => l.map(([a, b]): [number, number] => [em(a, base), em(b, base)]);
  return { inicio: base, fim: em(t, base), aberta: mais.aberta ?? false, faixas, esperaRegistrada: !mais.semEspera, vaga: ms(mais.vaga), juizes: ms(mais.juizes), repetidas: ms(mais.repetidas) };
}
const trabalho = (min: number) => relogio([["escrevendo", min]]);
const etapa = (folha: string, de: number, ate: number, recusa: Etapa["recusa"] = null): Etapa => ({
  folha, titulo: folha, tamanho: "XS", minutos: ate - de, aceita: recusa === null, recusa, inicio: iso(de), fim: iso(ate), ciclo: 1,
});
const fato = (nome: string, tarefa: number, mais: Record<string, unknown> = {}, min = -60) => ({ fato: nome, projeto: "horta", tarefa, hora: iso(min), ...mais });
const estimativa = (tarefa: number, previsto: number, mais: Record<string, unknown> = {}, min = -60) =>
  fato("estimativa", tarefa, { quando: "antes", pontos: 3, previsto_min: previsto, teto_min: previsto * 2, parecidas: [], razao: "Horta pequena", ...mais }, min);

/** cada tarefa: [relógio, fatos sem número repetido, etapas] */
function monta(cena: Record<number, Relogio>, fatos: Record<string, unknown>[] = [], etapas: Record<number, Etapa[]> = {}) {
  const numeros = Object.keys(cena).map(Number);
  return montaDesempenho({
    tarefas: numeros.map((numero) => ({ numero, titulo: `Horta ${numero}`, factory: null })),
    relogios: new Map(numeros.map((n) => [n, cena[n]!])),
    etapas: new Map(Object.entries(etapas).map(([n, l]) => [Number(n), l])),
    fatos: { fatos: fatos as never, semArquivo: false, ilegiveis: 0 },
    agora: em(10_000),
  });
}
const linha = (r: ReturnType<typeof monta>, n: number) => r.tarefas.find((t) => t.tarefa === n)!;

describe("montaDesempenho", () => {
  test("D-P0: lição sintética é limpa antes de sair da resposta", () => {
    const marcador = "PASSWORD=MARCADOR-PUBLICO-FICTICIO";
    const r = monta({ 1: trabalho(120) }, [fato("licao", 1, { causa: "parada", licao: `Revisar ${marcador}`, onde: "pasta fictícia" })]);
    const texto = JSON.stringify(linha(r, 1).licao);
    expect(texto).not.toContain(marcador);
    expect(texto).toContain("[REDIGIDO:");
  });

  test("D-P0: a limpeza preserva duas lições distintas que ganham o mesmo rótulo", () => {
    const marcadores = ["PASSWORD=MARCADOR-A-FICTICIO", "PASSWORD=MARCADOR-B-FICTICIO"];
    const fatos = marcadores.map((marcador, i) =>
      fato("licao", i + 1, { causa: "parada", licao: `Revisar ${marcador}`, onde: "skills/horta" }, 500 + i));
    const r = monta({ 1: trabalho(120), 2: trabalho(120) }, fatos);
    expect(r.licoes).toHaveLength(2);
    for (const licao of r.licoes) expect(licao.licao).toContain("[REDIGIDO:");
    for (const marcador of marcadores) expect(JSON.stringify(r.licoes)).not.toContain(marcador);
  });

  test("D-1 os dois exemplos do dono: 4 h e 3 h 45 fica dentro; 5 min e 2 h é muito acima", () => {
    const r = monta({ 1: trabalho(225), 2: trabalho(120) }, [estimativa(1, 240), estimativa(2, 5)]);
    expect(linha(r, 1)).toMatchObject({ previstoMin: 240, realMin: 225, resultado: "dentro", causas: [], semExplicacaoMin: null });
    expect(linha(r, 2)).toMatchObject({ previstoMin: 5, realMin: 120, vezes: 24, resultado: "muito-acima", semExplicacaoMin: 115 });
    expect(r.numeros).toEqual({ comparadas: 2, dentro: 1, minutosAcima: 115, causa: null, base: "depois" });
  });

  test("D-2 menos de 15 min é dentro nas duas direções; de 15 em diante vale a razão com uma casa", () => {
    const casos: [number, number, string][] = [
      [5, 19, "dentro"], [20, 6, "dentro"], [5, 20, "muito-acima"], [20, 5, "abaixo"],
      [100, 50, "dentro"], [100, 150, "dentro"], [100, 160, "passou"], [100, 204, "passou"], [100, 206, "muito-acima"],
    ];
    const r = monta(Object.fromEntries(casos.map(([, real], i) => [i + 1, trabalho(real)])), casos.map(([previsto], i) => estimativa(i + 1, previsto)));
    expect(casos.map((_, i) => linha(r, i + 1).resultado)).toEqual(casos.map((c) => c[2]));
    expect(linha(r, 8).vezes).toBe(2);
  });

  test("D-3 cada minuto acima entra em uma causa só, na ordem da lista, e a soma fecha", () => {
    // 200 reais, 100 previstos: 100 acima. A parada (40 a 70) cobre parte da vaga (30 a 50): 20 vaga, 20 parada.
    const rel = relogio([["escrevendo", 40], ["parada", 30], ["conferindo", 130]], { vaga: [[30, 50]], juizes: [[70, 80]], repetidas: [[75, 90]] });
    const r = monta({ 1: rel }, [estimativa(1, 100)], { 1: [etapa("a", 90, 100, "preparo"), etapa("b", 100, 115, "codigo")] });
    const t = linha(r, 1);
    expect(t.causas.map((c) => [c.causa, c.minutos, c.origem])).toEqual([["vaga", 20, "medida"], ["parada", 20, "medida"], ["juiz", 10, "medida"], ["testes", 10, "medida"], ["preparo", 10, "medida"], ["codigo", 15, "medida"]]);
    expect(t.causas[0]).toMatchObject({ de: iso(30), ate: iso(50) });
    expect(t.semExplicacaoMin).toBe(15);
    expect(t).toMatchObject({ paradaMin: 30, testes: { minutos: 15, vezes: 1 }, juizes: 1 });
    expect(r.numeros).toMatchObject({ minutosAcima: 100, causa: "vaga" });
    expect(r.causas.map((c) => c.causa)).toEqual(["vaga", "parada", "codigo", "juiz", "testes", "preparo"]);
    expect(r.causas[0]).toMatchObject({ tarefas: [1], minutos: 20 });
    expect(r.causas[0]!.parte).toBeCloseTo(0.2);
  });

  test("D-4 as causas param no que passou do previsto; juiz antes de 14/12 não conta", () => {
    const antes = Date.UTC(2026, 11, 13, 12);
    const r = monta(
      { 1: relogio([["escrevendo", 10], ["parada", 90]], { repetidas: [[0, 10]] }), 2: relogio([["escrevendo", 100]], { base: antes, juizes: [[10, 40]] }) },
      [estimativa(1, 50), estimativa(2, 50)],
    );
    expect(linha(r, 1).causas.map((c) => [c.causa, c.minutos])).toEqual([["parada", 50]]);
    expect(linha(r, 1).semExplicacaoMin).toBe(0);
    expect(linha(r, 2).causas).toEqual([]);
    expect(linha(r, 2).semExplicacaoMin).toBe(50);
  });

  test("D-5 partes: mais de 5 folhas diferentes leva o conferindo que sobrou; com 5, não", () => {
    const rel = () => relogio([["escrevendo", 60], ["conferindo", 60]], { repetidas: [[60, 70]] });
    const folhas = (n: number) => Array.from({ length: n }, (_, i) => etapa(`f${i}`, i, i + 1));
    const r = monta({ 1: rel(), 2: rel() }, [estimativa(1, 20), estimativa(2, 20)], { 1: folhas(6), 2: folhas(5) });
    expect(linha(r, 1).causas.map((c) => [c.causa, c.minutos])).toEqual([["testes", 10], ["partes", 50]]);
    expect(linha(r, 2).causas.map((c) => c.causa)).toEqual(["testes"]);
  });

  test("D-6 causa anotada entra no lugar dela na ordem, sem hora, e não passa do que sobrou", () => {
    const rel = relogio([["escrevendo", 60], ["parada", 40]]);
    const r = monta({ 1: rel }, [estimativa(1, 40), fato("causa", 1, { causa: "pressa", minutos: 90, nota: "sem ensaio" })]);
    expect(linha(r, 1).causas).toEqual([
      { causa: "parada", minutos: 40, de: iso(60), ate: iso(100), origem: "medida" },
      { causa: "pressa", minutos: 20, de: null, ate: null, origem: "anotada" },
    ]);
    expect(linha(r, 1).semExplicacaoMin).toBe(0);
  });

  test("D-7 espera sai do tempo real; sem registro dela, esperando é null e a resposta avisa; partes somam o relógio", () => {
    const r = monta({
      1: relogio([["preparando", 10.4], ["escrevendo", 20.4], ["esperando", 30.4], ["conferindo", 10.4], ["parada", 10.4]]),
      2: relogio([["escrevendo", 30]], { semEspera: true }),
    });
    const t = linha(r, 1);
    expect(t.relogioMin).toBe(82);
    expect(Math.abs(Object.values(t.partes).reduce<number>((s, v) => s + (v ?? 0), 0) - t.relogioMin)).toBeLessThanOrEqual(1);
    expect(t.realMin).toBe(t.relogioMin - t.partes.esperando!);
    expect(linha(r, 2).partes).toMatchObject({ esperando: null, escrevendo: 30 });
    expect(linha(r, 2).realMin).toBe(30);
    expect(r.avisos).toEqual([{ tipo: "espera-nao-registrada", n: 1 }]);
  });

  test("D-8 aberta não tem resultado; sem estimativa fica null, nunca zero", () => {
    const r = monta({ 1: relogio([["escrevendo", 300]], { aberta: true }), 2: trabalho(30) }, [estimativa(1, 5)]);
    expect(linha(r, 1)).toMatchObject({ aberta: true, fim: null, previstoMin: 5, realMin: 300, vezes: null, resultado: null, causas: [], semExplicacaoMin: null, licao: { estado: "nao-precisa" } });
    expect(linha(r, 2)).toMatchObject({ pontos: null, razao: null, previstoMin: null, tetoMin: null, quando: null, parecidas: [], revisoes: [], vezes: null, resultado: null, semExplicacaoMin: null, inicio: iso(0), fim: iso(30) });
    expect(r.numeros).toEqual({ comparadas: 0, dentro: 0, minutosAcima: 0, causa: null, base: "depois" });
  });

  test("D-9 vale a primeira estimativa; a revisão aparece à parte", () => {
    const r = monta({ 1: trabalho(120) }, [
      estimativa(1, 500, {}, -10),
      estimativa(1, 30, { pontos: 2, parecidas: [{ tarefa: 9, pontos: 2 }] }, -90),
      fato("revisao", 1, { pontos: 8, previsto_min: 150, teto_min: 300, causa: "escopo", motivo: "pediram mais um canteiro" }, 40),
    ]);
    expect(linha(r, 1)).toMatchObject({ previstoMin: 30, tetoMin: 60, pontos: 2, razao: "Horta pequena", quando: "antes", parecidas: [{ tarefa: 9, pontos: 2 }], resultado: "muito-acima" });
    expect(linha(r, 1).revisoes).toEqual([{ hora: iso(40), pontos: 8, previstoMin: 150, causa: "escopo", motivo: "pediram mais um canteiro" }]);
  });

  test("D-10 base 'antes' só com 10 fechadas estimadas antes; aí os números usam só elas", () => {
    const cena = (antes: number) => {
      const n = Array.from({ length: antes }, (_, i) => i + 1);
      return monta(
        { ...Object.fromEntries(n.map((i) => [i, trabalho(30)])), 50: trabalho(100), 60: relogio([["escrevendo", 30]], { aberta: true }) },
        [...n.map((i) => estimativa(i, 30)), estimativa(50, 30, { quando: "depois" }), estimativa(60, 30)],
      ).numeros;
    };
    expect(cena(9)).toMatchObject({ base: "depois", comparadas: 10, dentro: 9, minutosAcima: 70 });
    expect(cena(10)).toMatchObject({ base: "antes", comparadas: 10, dentro: 10, minutosAcima: 0 });
  });

  test("D-11 lição escrita, falta ou não precisa; a tabela mostra o antes e o depois da causa", () => {
    const parada = (base: number) => relogio([["escrevendo", 30], ["parada", 60]], { base: em(base) });
    const r = monta({ 1: parada(0), 2: parada(0), 3: parada(1000), 4: trabalho(30) }, [
      estimativa(1, 30), estimativa(2, 30), estimativa(3, 90), estimativa(4, 30),
      fato("licao", 1, { causa: "parada", licao: "Chame o próximo na hora", onde: "skills/factory" }, 500),
      fato("sem-licao", 2, { motivo: "queda de energia" }, 500),
    ]);
    expect(linha(r, 1).licao).toEqual({ estado: "escrita", frase: "Chame o próximo na hora", onde: "skills/factory", motivo: null });
    expect(linha(r, 2).licao).toEqual({ estado: "nao-precisa", frase: null, onde: null, motivo: "queda de energia" });
    expect(linha(r, 3).licao.estado).toBe("nao-precisa");
    expect(linha(r, 4).licao.estado).toBe("nao-precisa");
    expect(linha(monta({ 1: parada(0) }, [estimativa(1, 30)]), 1).licao).toEqual({ estado: "falta", frase: null, onde: null, motivo: null });
    // antes: 2 (60 min) e 4 (0), sem a origem 1 → 1 de 2, 30 min; depois: só a 3 (0 min) → 0 de 1; sem erro depois e menos de 15 → cedo
    expect(r.licoes).toEqual([{
      causa: "parada", licao: "Chame o próximo na hora", onde: "skills/factory", desde: iso(500), tarefa: 1, antesMin: 40, depoisMin: 0,
      forma: "texto", leitura: "cedo", antes: { com: 1, de: 2, minutos: 30 }, depois: { com: 0, de: 1, minutos: 0 }, voltouEm: [],
    }]);
  });

  test("D-20 a lição é da Factory: aparece sem tarefa e com a tarefa fora do recorte; antes e depois são do recorte", () => {
    const parada = relogio([["escrevendo", 30], ["parada", 60]]);
    const licao = (tarefa: number, min: number, mais: Record<string, unknown> = {}) =>
      fato("licao", tarefa, { causa: "parada", licao: `Regue ${tarefa}`, onde: "skills/horta", ...mais }, min);
    // a 2 está no recorte mas não é comparada (sem estimativa); a 246 e a 0 não estão nele
    const r = monta({ 1: parada, 2: trabalho(30) }, [
      estimativa(1, 30), estimativa(246, 30),
      licao(1, 500), licao(246, 600), licao(0, 700),
      licao(3, 800, { causa: "granizo" }), licao(4, 800, { licao: undefined }), licao(5, 800, { onde: undefined }),
    ]);
    // empatadas em tudo (todas "cedo", sem depois): a de data mais antiga vem primeiro
    expect(r.licoes.map((l) => [l.tarefa, l.desde, l.antesMin, l.depoisMin])).toEqual([[1, iso(500), 60, null], [246, iso(600), 60, null], [0, iso(700), 60, null]]);
    // sem tarefa comparada: de 0 e minutos null (falta, não zero); sem erro depois e menos de 15 → cedo
    expect(monta({}, [licao(0, 700)]).licoes).toEqual([{
      causa: "parada", licao: "Regue 0", onde: "skills/horta", desde: iso(700), tarefa: 0, antesMin: null, depoisMin: null,
      forma: "texto", leitura: "cedo", antes: { com: 0, de: 0, minutos: null }, depois: { com: 0, de: 0, minutos: null }, voltouEm: [],
    }]);
  });

  test("D-21 com base 'antes', a tabela de causas e os números saem do mesmo conjunto", () => {
    const rel = () => relogio([["escrevendo", 50], ["parada", 20]]);
    const n = Array.from({ length: 10 }, (_, i) => i + 1);
    const r = monta(
      { ...Object.fromEntries(n.map((i) => [i, rel()])), 50: relogio([["escrevendo", 30], ["parada", 100]]) },
      [...n.map((i) => estimativa(i, 30)), estimativa(50, 30, { quando: "depois" })],
    );
    expect(r.numeros).toMatchObject({ base: "antes", minutosAcima: 400 });
    // sem lição nesta cena: a causa diz licao: null (F73 B-5)
    expect(r.causas).toEqual([{ causa: "parada", licao: null, tarefas: [...n].reverse(), minutos: 200, parte: 0.5 }]);
    const sem = n.reduce((s, i) => s + linha(r, i).semExplicacaoMin!, 0);
    expect(r.causas.reduce((s, c) => s + c.minutos, 0) + sem).toBe(r.numeros.minutosAcima);
  });

  test("D-22 só a estimativa 'antes' muda o começo do relógio", () => {
    const dir = tmp();
    const db = openDb(join(dir, "obs.db"));
    // despachos em 0→2 e 100→102, iguais nas três tarefas
    const despachos = (n: number) => [0, 100].map((de) => ({ ref: `ctx_${n}a${de}`, latest: null, title: "", state: "completed", startedAt: iso(de), settledAt: iso(de + 2), pr: null }));
    const items = [1, 2, 3].map((n) => ({ uid: `u${n}`, number: n, title: `Horta ${n}`, description: null, status: "done", bot: "bot-a", createdAt: iso(0), updatedAt: iso(102), dispatches: despachos(n) }));
    db.raw.prepare("INSERT INTO meta VALUES ('orca', ?)").run(JSON.stringify({ chats: {}, worktrees: [], items }));
    const grava = db.raw.prepare("INSERT INTO event (run_id, ts, type, name, body, src_path, src_line, read_at, key) VALUES (?, ?, 'message', ?, ?, 'x', 1, ?, ?)");
    for (const { ref, startedAt } of items.flatMap((i) => i.dispatches)) {
      const run = Number(db.raw.prepare("INSERT INTO run (external_id, source) VALUES (?, 'claude-code')").run(ref).lastInsertRowid);
      const pedido = `You are working inside Orca. You are a dispatched worker.\n--task-id task_1 --dispatch-id ${ref}`;
      [["user", pedido], ["assistant", "ok"]].forEach(([nome, corpo], i) => grava.run(run, new Date(Date.parse(startedAt) + i * 60_000).toISOString(), nome, corpo, startedAt, `${ref}-${i}`));
    }
    // a 1 estimada antes, a 2 depois; a 3 estimada depois e revista "antes": vale a primeira
    const fatos = [estimativa(1, 30, {}, 90), estimativa(2, 30, { quando: "depois" }, 90), estimativa(3, 30, { quando: "depois" }, 80), estimativa(3, 30, {}, 90)];
    writeFileSync(join(dir, "desempenho.jsonl"), fatos.map((f) => JSON.stringify(f)).join("\n"));
    writeFileSync(join(dir, "factories.yaml"), "[]\n");
    vi.stubEnv("OBS_FACTORIES", join(dir, "factories.yaml"));
    vi.stubEnv("FABRICA_DESEMPENHO_DIR", dir);
    const r = desempenho(db, { periodo: "mes", factory: null }, new Date(em(500)));
    expect([1, 2, 3].map((n) => [linha(r, n).inicio, linha(r, n).relogioMin])).toEqual([[iso(90), 11], [iso(0), 101], [iso(0), 101]]);
  });

  test("D-12 da mais fora do previsto para a mais dentro", () => {
    const r = monta(
      { 1: trabalho(100), 2: trabalho(300), 3: trabalho(180), 4: trabalho(10), 5: trabalho(50), 6: trabalho(500) },
      [1, 2, 3, 4, 6].map((n) => estimativa(n, 100)),
    );
    expect(r.tarefas.map((t) => t.tarefa)).toEqual([6, 2, 3, 4, 1, 5]);
  });

  test("D-15 causa anotada: vale a de hora mais nova, a inválida é ignorada e o trecho medido dela não passa adiante", () => {
    // vaga medida de 20 a 50, dentro da parada de 20 a 60
    const rel = relogio([["escrevendo", 20], ["parada", 40], ["conferindo", 60]], { vaga: [[20, 50]] });
    const r = monta({ 1: rel }, [
      estimativa(1, 40),
      fato("causa", 1, { causa: "vaga", minutos: 5, nota: "revista" }, 10),
      fato("causa", 1, { causa: "vaga", minutos: 25, nota: "primeira" }, -5),
      fato("causa", 1, { causa: "vaga" }, 20),
      fato("causa", 1, { causa: "vaga", minutos: -3 }, 30),
      fato("causa", 1, { causa: "escopo", minutos: "muito" }),
      fato("causa", 1, { causa: "chuva", minutos: 30 }),
    ]);
    expect(linha(r, 1).causas).toEqual([
      { causa: "vaga", minutos: 5, de: null, ate: null, origem: "anotada" },
      { causa: "parada", minutos: 10, de: iso(50), ate: iso(60), origem: "medida" },
    ]);
    expect(linha(r, 1).semExplicacaoMin).toBe(65);
    // 0 zera a medida: alguém olhou e a causa não era essa
    const zerada = linha(monta({ 1: rel }, [estimativa(1, 40), fato("causa", 1, { causa: "parada", minutos: 0, nota: "não era" })]), 1);
    expect(zerada.causas.map((c) => [c.causa, c.minutos])).toEqual([["vaga", 30]]);
    expect(zerada.semExplicacaoMin).toBe(50);
  });

  test("D-16 estimativa sem previsto maior que 0 é ignorada", () => {
    const r = monta({ 1: trabalho(100), 2: trabalho(100) }, [
      estimativa(1, 0, {}, -100),
      estimativa(1, -5, {}, -95),
      fato("estimativa", 1, { quando: "antes", pontos: 3 }, -92),
      estimativa(1, 100, {}, -90),
      estimativa(2, 0),
    ]);
    expect(linha(r, 1)).toMatchObject({ previstoMin: 100, resultado: "dentro" });
    expect(linha(r, 2)).toMatchObject({ previstoMin: null, pontos: null, resultado: null });
    expect(r.numeros.comparadas).toBe(1);
  });

  test("D-17 o intervalo é recortado ao relógio e o minuto é arredondado sobre a soma", () => {
    // dentro do relógio: 10,4 + 0,4 + 0,4 = 11,2 min
    const r = monta({ 1: relogio([["escrevendo", 100]], { repetidas: [[-30, 10.4], [20, 20.4], [99.6, 130]] }) }, [estimativa(1, 40)]);
    expect(linha(r, 1).causas).toEqual([{ causa: "testes", minutos: 11, de: iso(0), ate: iso(100), origem: "medida" }]);
  });

  test("D-18 de várias lições, ou de vários motivos sem lição, vale a de hora mais nova", () => {
    const r = monta({ 1: trabalho(120), 2: trabalho(120) }, [
      estimativa(1, 30),
      estimativa(2, 30),
      fato("licao", 1, { causa: "parada", licao: "Regue cedo", onde: "skills/b" }, 300),
      fato("licao", 1, { causa: "parada", licao: "Regue tarde", onde: "skills/a" }, 200),
      fato("sem-licao", 2, { motivo: "geada" }, 300),
      fato("sem-licao", 2, { motivo: "chuva" }, 200),
    ]);
    expect(linha(r, 1).licao).toMatchObject({ frase: "Regue cedo", onde: "skills/b" });
    expect(linha(r, 2).licao).toMatchObject({ estado: "nao-precisa", motivo: "geada" });
  });
});

describe("lerFatos", () => {
  test("D-13 arquivo ausente: diz que falta", () => {
    vi.stubEnv("FABRICA_DESEMPENHO_DIR", tmp());
    expect(lerFatos()).toEqual({ fatos: [], semArquivo: true, ilegiveis: 0 });
  });

  test("D-19 arquivo que não dá para ler conta como ausente", () => {
    const dir = tmp();
    mkdirSync(join(dir, "desempenho.jsonl"));
    vi.stubEnv("FABRICA_DESEMPENHO_DIR", dir);
    expect(lerFatos()).toEqual({ fatos: [], semArquivo: true, ilegiveis: 0 });
  });

  test("D-14 linha quebrada é contada e as outras valem; a resposta avisa", () => {
    const dir = tmp();
    writeFileSync(join(dir, "desempenho.jsonl"), `${JSON.stringify(estimativa(1, 30))}\n{ quebrada\n{"fato":"causa"}\n\n`);
    vi.stubEnv("FABRICA_DESEMPENHO_DIR", dir);
    const lido = lerFatos();
    expect(lido).toMatchObject({ semArquivo: false, ilegiveis: 2 });
    expect(lido.fatos).toHaveLength(1);
    const base = { tarefas: [{ numero: 1, titulo: "Horta 1", factory: null }], relogios: new Map([[1, trabalho(30)]]), etapas: new Map(), agora: em(100) };
    const r = montaDesempenho({ ...base, fatos: lido });
    expect(r.avisos).toEqual([{ tipo: "linha-ilegivel", n: 2 }]);
    expect(linha(r, 1).resultado).toBe("dentro");
    expect(montaDesempenho({ ...base, fatos: { fatos: [], semArquivo: true, ilegiveis: 0 } })).toMatchObject({ avisos: [{ tipo: "sem-arquivo" }], tarefas: [{ tarefa: 1, previstoMin: null }] });
  });
});
