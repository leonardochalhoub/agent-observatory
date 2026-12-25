// Agenda da sprint (tarefa 303): regra dos rituais, feriados, sugestão de Refinamento e registro que só cresce.
// Dados 100% inventados ("Loja Aurora", factory `loja-aurora`). Cada caso põe OBS_AGILE numa pasta nova: nada toca o registro da Factory.
// Conta das datas: 14/12/2026 é segunda (CAL-2). Sprint 26 = 14/12 a 25/12 (10 dias úteis de semana; 25/12 é feriado, sobram 9).
// Sprint 27 de 2026 = 28/12 (segunda) a 01/01/2027 (sexta): 5 dias; 01/01 é feriado, sobram 4.
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { DURACAO, diasDaSprint, diasUteis, feriadosNacionais, instanteDe, refinamentoDe, rituaisPadrao, sugestaoRefinamento, type Ritual, type Tipo } from "../../src/lib/rituais";
import { sprintDoAno, sprintsDoAno } from "../../src/lib/sprint";
import { acaoDoRitual, estadoDosRituais } from "../../src/server/agile/rituais";

const FABRICA = "loja-aurora";
/** 22/12/2026 15:00 em São Paulo (18:00 UTC): a Sprint 26 é a próxima, porque não há sprint aberta nem revisão. */
const AGORA = new Date("2026-12-22T18:00:00Z");
const S26 = sprintDoAno(2026, 26);
const S27 = sprintDoAno(2026, 27);

let dir = "";
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "agenda-rituais-"));
  // a factory declarada: sem ela, qualquer ação recusa (factory-desconhecida)
  writeFileSync(join(dir, "factory.jsonl"), JSON.stringify({ tipo: "factory", id: FABRICA, sigla: "LAU" }) + "\n");
  vi.stubEnv("OBS_AGILE", dir);
});

const arquivo = () => join(dir, "rituais.jsonl");
const linhas = (): string[] => (existsSync(arquivo()) ? readFileSync(arquivo(), "utf8").split("\n").filter(Boolean) : []);
const porTipo = (rs: Ritual[], tipo: Tipo) => rs.filter((r) => r.tipo === tipo);
const diaDaSemana = (dia: string) => new Date(`${dia}T12:00:00Z`).getUTCDay(); // 0 domingo, 6 sábado

// RIT-1 (B-1): a sprint tem os dias de segunda a sexta das suas semanas; feriado aparece na grade, não recebe ritual.
// Conta: a Sprint 26 são as semanas 51 e 52 (14/12 a 25/12): 2 × 5 = 10 dias. A Sprint 27 de 2026 é a semana 53 (28/12 a 01/01): 5 dias.
test("RIT-1 B-1 a sprint tem os dias de segunda a sexta: 10 na Sprint 26 e 5 na Sprint 27 de 2026", () => {
  expect(diasDaSprint(S26)).toEqual(["2026-12-14", "2026-12-15", "2026-12-16", "2026-12-17", "2026-12-18", "2026-12-21", "2026-12-22", "2026-12-23", "2026-12-24", "2026-12-25"]);
  expect(diasDaSprint(S27)).toEqual(["2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01"]);
  for (const s of [S26, S27]) for (const dia of diasDaSprint(s)) expect(diaDaSemana(dia), dia).toBeGreaterThanOrEqual(1);
});

// RIT-2 (B-2, A-1): Planning no primeiro dia útil, Daily de 15 min em cada dia útil, Review e Retrospectiva no último.
// Conta: 1 Planning (14/12, 10:00) + 9 Dailies (09:30; 14, 15, 16, 17, 18, 21, 22, 23 e 24/12) + Review e Retro em 24/12 (25/12 é feriado).
// Total de cartões: 1 + 9 + 1 + 1 = 12.
test("RIT-2 B-2 A-1 a Sprint 26 tem Planning em 14/12, Daily em 9 dias, e Review e Retrospectiva em 24/12", () => {
  const rs = rituaisPadrao(S26);
  expect(rs).toHaveLength(12);
  expect(porTipo(rs, "Planning")).toEqual([{ tipo: "Planning", dia: "2026-12-14", inicio: 600, duracao: 120 }]);
  const dailies = porTipo(rs, "Daily");
  expect(dailies.map((r) => r.dia)).toEqual(["2026-12-14", "2026-12-15", "2026-12-16", "2026-12-17", "2026-12-18", "2026-12-21", "2026-12-22", "2026-12-23", "2026-12-24"]);
  expect(dailies.every((r) => r.inicio === 570 && r.duracao === 15)).toBe(true);
  expect(porTipo(rs, "Review")).toEqual([{ tipo: "Review", dia: "2026-12-24", inicio: 840, duracao: 60 }]);
  expect(porTipo(rs, "Retrospectiva")).toEqual([{ tipo: "Retrospectiva", dia: "2026-12-24", inicio: 960, duracao: 45 }]);
});

// RIT-3 (B-3, A-2, D3): feriado nacional e fim de semana não recebem ritual. A lista de feriados fixos é a do código (sem Sexta-feira Santa:
// feriado móvel fica em aberto). Conta da Sprint 27 de 2026: 01/01 é feriado; Review e Retro vão a 31/12 (quinta); 4 Dailies; 1 Planning: 1 + 4 + 1 + 1 = 7.
test("RIT-3 B-3 A-2 25/12 é feriado e a Review e a Retrospectiva vão a 24/12; 01/01 some do ritual e a Review vai a 31/12", () => {
  expect(feriadosNacionais(2026)).toEqual(["2026-01-01", "2026-04-21", "2026-05-01", "2026-09-07", "2026-10-12", "2026-11-02", "2026-11-15", "2026-11-20", "2026-12-25"]);
  expect(diasUteis(S26)).not.toContain("2026-12-25");
  expect(porTipo(rituaisPadrao(S26), "Review")[0]!.dia).toBe("2026-12-24");
  const rs27 = rituaisPadrao(S27);
  expect(rs27).toHaveLength(7);
  expect(porTipo(rs27, "Review")[0]!.dia).toBe("2026-12-31");
  expect(porTipo(rs27, "Daily").map((r) => r.dia)).toEqual(["2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31"]);
});

// RIT-4 (B-3): nenhum ritual padrão cai em sábado, domingo ou feriado, em todas as sprints de 2026 e 2027 (52 + 53 semanas).
test("RIT-4 B-3 nenhum ritual cai em fim de semana nem em feriado, em todas as sprints de 2026 e 2027", () => {
  for (const ano of [2026, 2027])
    for (const s of sprintsDoAno(ano))
      for (const r of rituaisPadrao(s)) {
        expect(diaDaSemana(r.dia), `${r.tipo} ${r.dia}`).toBeGreaterThanOrEqual(1);
        expect(diaDaSemana(r.dia), `${r.tipo} ${r.dia}`).toBeLessThanOrEqual(5);
        expect(feriadosNacionais(Number(r.dia.slice(0, 4))), `${r.tipo} ${r.dia}`).not.toContain(r.dia);
      }
});

// RIT-5 (B-4, A-3): sem histórias abertas sem pontos não há sugestão. Com 2, a sugestão de Refinamento sai na quarta da primeira semana, 15:00, 60 min.
// Conta: 14/12 + 2 dias = quarta 16/12 (900 min = 15:00). Quando a quarta é feriado (lista do teste), vai para a próxima dia útil: quinta 17/12.
test("RIT-5 B-4 A-3 a sugestão de Refinamento tem a razão (n histórias sem pontos) e cai na quarta 16/12 às 15:00", () => {
  expect(sugestaoRefinamento(S26, 0)).toBeNull();
  expect(sugestaoRefinamento(S26, 2)).toEqual({ tipo: "Refinamento", dia: "2026-12-16", inicio: 900, duracao: 60, n: 2 });
  expect(refinamentoDe(S26, ["2026-12-16"])).toEqual({ tipo: "Refinamento", dia: "2026-12-17", inicio: 900, duracao: 60 });
});

// RIT-6 (B-5, R-3): sugestão e aceite não entram em rituaisPadrao: a lista padrão é só o que nasce com a sprint.
// 304: a sugestão ganha a chave e os campos de edição (titulo e pauta nulos quando não editados); os valores de 303 não mudam.
test("RIT-6 B-5 o ritual sugerido não está na lista padrão: só entra na agenda depois do aceite", () => {
  expect(rituaisPadrao(S26).some((r) => r.tipo === "Refinamento")).toBe(false);
  const estado = estadoDosRituais(FABRICA, AGORA, 2);
  expect(estado.rituais).toHaveLength(12);
  expect(estado.sugestao).toMatchObject({ chave: "Refinamento", tipo: "Refinamento", dia: "2026-12-16", inicio: 900, duracao: 60, n: 2, aceita: false, titulo: null, pauta: null, editado: false });
});

// RIT-7 (B-6, A-4): os cartões nascem com as durações do R-4: Planning 2 h, Daily 15 min, Review 1 h, Retrospectiva 45 min, Refinamento 1 h.
// Conta: 120 min, 15 min, 60 min, 45 min, 60 min. Editar a duração é da tarefa 304.
test("RIT-7 B-6 A-4 cada cartão nasce com a duração do R-4", () => {
  expect(DURACAO).toEqual({ Planning: 120, Daily: 15, Review: 60, Retrospectiva: 45, Refinamento: 60 });
  for (const r of rituaisPadrao(S26)) expect(r.duracao, r.tipo).toBe(DURACAO[r.tipo]);
});

// RIT-8 (tempo): o horário é o de São Paulo, UTC-3 o ano todo (sem horário de verão desde 2019).
// Conta: Planning 14/12/2026 às 10:00 em UTC-3 é 13:00 UTC.
test("RIT-8 tempo o horário do cartão é de São Paulo (UTC-3): 10:00 de 14/12 é 13:00 UTC", () => {
  const planning = porTipo(rituaisPadrao(S26), "Planning")[0]!;
  expect(instanteDe(planning)).toBe("2026-12-14T10:00:00-03:00");
  expect(Date.parse(instanteDe(planning))).toBe(Date.parse("2026-12-14T13:00:00Z"));
});

// RIT-9 (B-5, A-3): aceitar põe a sugestão na agenda; cancelar e desfazer são linhas novas. Nada é apagado (D2): o arquivo só cresce.
// Conta: aceitar, cancelar, desfazer, desfazer = 4 linhas. A quinta ação (desfazer sem nada antes) é recusada e não grava.
test("RIT-9 B-5 A-3 aceitar entra na agenda; cancelar e desfazer acrescentam linhas; o arquivo só cresce", () => {
  const dias = (rs: Ritual[]) => rs.some((r) => r.tipo === "Refinamento");
  expect(dias(estadoDosRituais(FABRICA, AGORA, 2).rituais)).toBe(false);

  expect(acaoDoRitual(FABRICA, "aceitar", "Refinamento", AGORA, 2).ok).toBe(true);
  expect(dias(estadoDosRituais(FABRICA, AGORA, 2).rituais)).toBe(true);
  const depois1 = readFileSync(arquivo(), "utf8");

  expect(acaoDoRitual(FABRICA, "cancelar", "Refinamento", AGORA, 2).ok).toBe(true);
  expect(dias(estadoDosRituais(FABRICA, AGORA, 2).rituais)).toBe(false);
  expect(readFileSync(arquivo(), "utf8").startsWith(depois1)).toBe(true);

  expect(acaoDoRitual(FABRICA, "desfazer", "Refinamento", AGORA, 2).ok).toBe(true);
  expect(estadoDosRituais(FABRICA, AGORA, 2).sugestao?.aceita).toBe(true);
  expect(acaoDoRitual(FABRICA, "desfazer", "Refinamento", AGORA, 2).ok).toBe(true);
  expect(estadoDosRituais(FABRICA, AGORA, 2).sugestao?.aceita).toBe(false);

  expect(linhas().map((l) => JSON.parse(l).tipo)).toEqual(["ritual-aceito", "ritual-cancelado", "ritual-desfeito", "ritual-desfeito"]);
  const antes = readFileSync(arquivo(), "utf8");
  expect(acaoDoRitual(FABRICA, "desfazer", "Refinamento", AGORA, 2)).toEqual({ ok: false, motivo: "nada-a-desfazer" });
  expect(readFileSync(arquivo(), "utf8")).toBe(antes);
  // cada linha leva a factory, a sprint, a chave e o instante, e a versão 1
  expect(JSON.parse(linhas()[0]!)).toMatchObject({ v: 1, tipo: "ritual-aceito", factory: FABRICA, ano: 2026, numero: 26, chave: "Refinamento", em: AGORA.toISOString() });
});

// RIT-10 (recusas, B-5): chave que não é da sprint, aceitar sem sugestão, aceite repetido e factory que não existe: cada um recusa e não grava nada.
// 304: cancelar a sugestão ainda não aceita passou a ser permitido (tira o cartão, R-3): está em EDT-5, não aqui. "nao-aceita" saiu.
// Conta: "Planning" é chave da sprint, mas só a sugestão de Refinamento se aceita: sem-sugestao. "Pizza" não é chave de sprint nenhuma.
test("RIT-10 B-5 recusas: chave desconhecida, aceitar sem sugestão, aceite repetido e factory desconhecida não gravam", () => {
  expect(acaoDoRitual(FABRICA, "aceitar", "Pizza", AGORA, 2)).toEqual({ ok: false, motivo: "chave-desconhecida" });
  expect(acaoDoRitual(FABRICA, "aceitar", "Planning", AGORA, 2)).toEqual({ ok: false, motivo: "sem-sugestao" });
  expect(acaoDoRitual(FABRICA, "aceitar", "Refinamento", AGORA, 0)).toEqual({ ok: false, motivo: "sem-sugestao" });
  expect(acaoDoRitual("loja-horta", "aceitar", "Refinamento", AGORA, 2)).toEqual({ ok: false, motivo: "factory-desconhecida" });
  expect(existsSync(arquivo())).toBe(false);
  expect(acaoDoRitual(FABRICA, "aceitar", "Refinamento", AGORA, 2).ok).toBe(true);
  const antes = readFileSync(arquivo(), "utf8");
  expect(acaoDoRitual(FABRICA, "aceitar", "Refinamento", AGORA, 2)).toEqual({ ok: false, motivo: "ja-aceita" });
  expect(readFileSync(arquivo(), "utf8")).toBe(antes);
});

// RIT-11 (A-1, tempo): os cartões são de dias úteis de São Paulo. Um instante de 25/12 às 23:30 em São Paulo (02:30 UTC de 26/12)
// ainda é o dia 25 da Sprint 26, feriado, então a sprint continua 26 e os rituais não mudam.
test("RIT-11 tempo 23:30 de 25/12 em São Paulo ainda é da Sprint 26: os rituais não mudam", () => {
  const estado = estadoDosRituais(FABRICA, new Date("2026-12-26T02:30:00Z"), 0);
  expect(estado.sprint).toEqual(S26);
  expect(estado.rituais).toHaveLength(12);
});
