// Edição, arraste, cancelamento e apagar dos rituais da agenda (tarefa 304). Puro e sem tela: a regra no registro `rituais.jsonl`.
// Dados inventados ("Loja Aurora", factory `loja-aurora`). Cada caso põe OBS_AGILE numa pasta nova: nada toca o registro da Factory.
// Conta das datas (CAL-2): 14/12/2026 é segunda. Sprint 26 = 14/12 a 25/12. Dias úteis: 14, 15, 16, 17, 18, 21, 22, 23 e 24/12 (25/12 é feriado).
// Minutos do dia em São Paulo (UTC-3 fixo): 540 = 09:00, 600 = 10:00, 900 = 15:00, 1080 = 18:00.
import { createHash } from "node:crypto";
import { existsSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { sprintDoAno } from "../../src/lib/sprint";
import { acaoDoRitual, estadoDosRituais, type Acao } from "../../src/server/agile/rituais";

const FABRICA = "loja-aurora";
/** 22/12/2026 15:00 em São Paulo (18:00 UTC): sem sprint aberta, a agenda mostra a Sprint 26. */
const AGORA = new Date("2026-12-22T18:00:00Z");
const S26 = sprintDoAno(2026, 26);

let dir = "";
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "agenda-edicao-"));
  // a factory declarada: sem ela, qualquer ação recusa (factory-desconhecida)
  writeFileSync(join(dir, "factory.jsonl"), JSON.stringify({ tipo: "factory", id: FABRICA, sigla: "LAU" }) + "\n");
  vi.stubEnv("OBS_AGILE", dir);
});
afterEach(() => vi.unstubAllEnvs());

const arquivo = () => join(dir, "rituais.jsonl");
const texto = (): string => (existsSync(arquivo()) ? readFileSync(arquivo(), "utf8") : "");
const linhas = (): Record<string, unknown>[] => texto().split("\n").filter(Boolean).map((l) => JSON.parse(l));
/** O cartão de uma chave na agenda, sem pontos de sugestão (semPontos = 0). */
const cartao = (chave: string, semPontos = 0) => estadoDosRituais(FABRICA, AGORA, semPontos).rituais.find((r) => r.chave === chave);
/** Quantos cartões a agenda mostra agora. Sprint 26 sem sugestão: 12 (1 Planning, 9 Dailies, 1 Review, 1 Retrospectiva). */
const total = (semPontos = 0): number => estadoDosRituais(FABRICA, AGORA, semPontos).rituais.length;
/** Chama uma ação sem o campo: o teste de recusa não precisa de tipo exato. */
const acao = (a: Acao, chave: string, campos?: Record<string, unknown>, semPontos = 0) =>
  acaoDoRitual(FABRICA, a, chave, AGORA, semPontos, campos as never);

// EDT-1 (B-1, A-1): mover pelos campos põe o cartão em outro dia e horário, e o registro ganha uma linha com os dois campos.
// Conta: 15/12/2026 é terça (14/12 é segunda, +1 dia). 15:00 = 15 × 60 = 900 min. A Review sai de 24/12 às 14:00 (14 × 60 = 840 min) e dura 60 min.
test("EDT-1 B-1 A-1 mover a Review para terça 15/12 às 15:00 fica no estado e no registro, numa linha", () => {
  expect(cartao("Review")).toMatchObject({ dia: "2026-12-24", inicio: 840, duracao: 60, editado: false, titulo: null, pauta: null });
  expect(acao("editar", "Review", { dia: "2026-12-15", inicio: 900 })).toEqual({ ok: true });
  expect(cartao("Review")).toMatchObject({ dia: "2026-12-15", inicio: 900, duracao: 60, editado: true });
  expect(linhas()).toEqual([expect.objectContaining({ v: 1, tipo: "ritual-editado", factory: FABRICA, ano: 2026, numero: 26, chave: "Review", campos: { dia: "2026-12-15", inicio: 900 } })]);
});

// EDT-2 (B-3, recusas): dia fora da sprint, fim de semana, feriado, horário fora da grade, passo que não é de 15 min, duração fora das seis,
// campo que não existe e título longo: cada um recusa e não grava nada.
// Conta: 19/12 é sábado (14 + 5 dias, 14 é segunda). 25/12 é feriado. 28/12 é da Sprint 27. 550 / 15 = 36,67: não é passo de 15 min.
// 1050 + 60 = 1110 min = 18:30, passa de 1080 (18:00). 50 não está em 15, 30, 45, 60, 90, 120. Título com 61 caracteres passa de 60.
test("EDT-2 B-3 recusas de dia, horário e campo não gravam nada", () => {
  expect(acao("editar", "Review", { dia: "2026-12-19" })).toEqual({ ok: false, motivo: "dia-invalido" });
  expect(acao("editar", "Review", { dia: "2026-12-25" })).toEqual({ ok: false, motivo: "dia-invalido" });
  expect(acao("editar", "Review", { dia: "2026-12-28" })).toEqual({ ok: false, motivo: "dia-invalido" });
  expect(acao("editar", "Review", { inicio: 550 })).toEqual({ ok: false, motivo: "horario-invalido" });
  expect(acao("editar", "Review", { inicio: 1050 })).toEqual({ ok: false, motivo: "horario-invalido" });
  expect(acao("editar", "Review", { duracao: 50 })).toEqual({ ok: false, motivo: "horario-invalido" });
  expect(acao("editar", "Review", {})).toEqual({ ok: false, motivo: "campo-invalido" });
  expect(acao("editar", "Review", { cor: "azul" })).toEqual({ ok: false, motivo: "campo-invalido" });
  expect(acao("editar", "Review", { titulo: "x".repeat(61) })).toEqual({ ok: false, motivo: "campo-invalido" });
  expect(existsSync(arquivo())).toBe(false);
  // o limite que passa: 17:15 (1035 = 17 × 60 + 15) mais 45 min dá 18:00 (1035 + 45 = 1080), e 60 caracteres é o máximo do título
  expect(acao("editar", "Review", { inicio: 1035, duracao: 45, titulo: "x".repeat(60) })).toEqual({ ok: true });
  expect(linhas()).toHaveLength(1);
  expect(cartao("Review")).toMatchObject({ dia: "2026-12-24", inicio: 1035, duracao: 45, titulo: "x".repeat(60) });
});

// EDT-3 (B-4, A-3): cancelar tira o cartão e Desfazer o traz; apagar tira e Desfazer traz de volta; desfazer sem nada é recusado.
// Conta: 12 cartões. Cancelar uma Daily: 11. Desfazer: 12. Apagar a Review: 11. Desfazer: 12. Linhas: cancelado, desfeito, apagado, desfeito = 4.
test("EDT-3 B-4 A-3 cancelar e apagar tiram da agenda, desfazer traz de volta, e cada ação é uma linha nova", () => {
  expect(total()).toBe(12);
  expect(acao("cancelar", "Daily@2026-12-15")).toEqual({ ok: true });
  expect(total()).toBe(11);
  expect(cartao("Daily@2026-12-15")).toBeUndefined();
  // um cartão já cancelado não se cancela de novo nem se edita: está fora da agenda
  expect(acao("cancelar", "Daily@2026-12-15")).toEqual({ ok: false, motivo: "fora-da-agenda" });
  expect(acao("editar", "Daily@2026-12-15", { inicio: 600 })).toEqual({ ok: false, motivo: "fora-da-agenda" });
  expect(acao("desfazer", "Daily@2026-12-15")).toEqual({ ok: true });
  expect(total()).toBe(12);
  expect(acao("apagar", "Review")).toEqual({ ok: true });
  expect(total()).toBe(11);
  expect(cartao("Review")).toBeUndefined();
  expect(acao("desfazer", "Review")).toEqual({ ok: true });
  expect(total()).toBe(12);
  expect(acao("desfazer", "Review")).toEqual({ ok: false, motivo: "nada-a-desfazer" });
  expect(linhas().map((l) => l.tipo)).toEqual(["ritual-cancelado", "ritual-desfeito", "ritual-apagado", "ritual-desfeito"]);
});

// EDT-4 (B-5, A-4, R-4): recalcular a sugestão (o número de histórias sem pontos muda) não desfaz o que você moveu.
// Planning movida para 15/12 às 11:00 (11 × 60 = 660 min). Refinamento (sugestão, ainda não aceita) movida para 17/12 às 16:30 (16 × 60 + 30 = 990 min, passo de 15 min).
// Com 2, 5 e 0 histórias sem pontos, o ajuste fica. Com 0 a sugestão some, e volta com 2 no mesmo lugar.
test("EDT-4 B-5 A-4 R-4 recalcular a sugestão mantém o que foi movido, editado ou ajustado", () => {
  expect(acao("editar", "Planning", { dia: "2026-12-15", inicio: 660 })).toEqual({ ok: true });
  expect(acao("editar", "Refinamento", { dia: "2026-12-17", inicio: 990 }, 2)).toEqual({ ok: true });
  expect(estadoDosRituais(FABRICA, AGORA, 2).sugestao).toMatchObject({ chave: "Refinamento", dia: "2026-12-17", inicio: 990, n: 2, aceita: false, editado: true });
  expect(cartao("Planning", 2)).toMatchObject({ dia: "2026-12-15", inicio: 660, editado: true });
  expect(estadoDosRituais(FABRICA, AGORA, 5).sugestao).toMatchObject({ dia: "2026-12-17", inicio: 990, n: 5 });
  expect(cartao("Planning", 5)).toMatchObject({ dia: "2026-12-15", inicio: 660 });
  expect(estadoDosRituais(FABRICA, AGORA, 0).sugestao).toBeNull();
  expect(cartao("Refinamento", 0)).toBeUndefined();
  expect(cartao("Planning", 0)).toMatchObject({ dia: "2026-12-15", inicio: 660 });
  expect(estadoDosRituais(FABRICA, AGORA, 2).sugestao).toMatchObject({ dia: "2026-12-17", inicio: 990, n: 2 });
});

// EDT-5 (B-5, R-3, R-4): cancelar a sugestão ainda não aceita tira o cartão; recalcular não o traz de volta; aceitar sem cartão é recusado.
// Conta: 12 cartões sem sugestão aceita; com a sugestão aceita, 13 (12 + 1 Refinamento). Linhas: cancelado, desfeito, aceito = 3.
test("EDT-5 B-5 R-3 R-4 a sugestão cancelada não volta sozinha; aceitar sem cartão é recusado", () => {
  expect(acao("cancelar", "Refinamento", undefined, 2)).toEqual({ ok: true });
  expect(estadoDosRituais(FABRICA, AGORA, 2).sugestao).toBeNull();
  expect(total(2)).toBe(12);
  expect(estadoDosRituais(FABRICA, AGORA, 3).sugestao).toBeNull();
  expect(acao("aceitar", "Refinamento", undefined, 3)).toEqual({ ok: false, motivo: "fora-da-agenda" });
  expect(acao("desfazer", "Refinamento")).toEqual({ ok: true });
  expect(estadoDosRituais(FABRICA, AGORA, 2).sugestao).toMatchObject({ n: 2, aceita: false });
  expect(acao("aceitar", "Refinamento", undefined, 2)).toEqual({ ok: true });
  expect(estadoDosRituais(FABRICA, AGORA, 2).sugestao).toMatchObject({ aceita: true });
  expect(total(2)).toBe(13);
  expect(linhas().map((l) => l.tipo)).toEqual(["ritual-cancelado", "ritual-desfeito", "ritual-aceito"]);
});

// EDT-6 (B-6, A-5, D2): mudar e cancelar só acrescenta linhas. O arquivo antes é prefixo do depois, o registro da Factory e o banco do painel
// têm o mesmo hash, e a pasta só tem os dois arquivos. Conta: 4 ações (editar, cancelar, apagar, desfazer) = 4 linhas.
test("EDT-6 B-6 A-5 D2 o registro só cresce; o registro da Factory e o banco do painel ficam com o mesmo hash", () => {
  const banco = mkdtempSync(join(tmpdir(), "agenda-edicao-banco-"));
  const caminhoBanco = join(banco, "obs.db");
  writeFileSync(caminhoBanco, "banco do painel (inventado)");
  vi.stubEnv("OBS_DB", caminhoBanco);
  const hash = (p: string) => createHash("sha256").update(readFileSync(p)).digest("hex");
  const registroAntes = hash(join(dir, "factory.jsonl"));
  const bancoAntes = hash(caminhoBanco);

  const passos: [Acao, string, Record<string, unknown>?][] = [
    ["editar", "Planning", { inicio: 615 }],
    ["cancelar", "Daily@2026-12-15"],
    ["apagar", "Review"],
    ["desfazer", "Review"],
  ];
  let antes = "";
  for (const [a, chave, campos] of passos) {
    expect(acao(a, chave, campos)).toEqual({ ok: true });
    expect(texto().startsWith(antes)).toBe(true);
    antes = texto();
  }
  expect(linhas()).toHaveLength(4);
  expect(hash(join(dir, "factory.jsonl"))).toBe(registroAntes);
  expect(hash(caminhoBanco)).toBe(bancoAntes);
  expect(readdirSync(dir).sort()).toEqual(["factory.jsonl", "rituais.jsonl"]);
});

// EDT-7 (legado, B-6): o registro da 303 (aceitar) continua lido; linha que não lê é ignorada e contada no log, sem conteúdo;
// ler não cria nem muda o arquivo. Conta: 1 linha da 303 + 2 ilegíveis (uma não é JSON, outra tem campo que não existe) = 3 linhas no arquivo.
test("EDT-7 B-6 legado: a linha da 303 segue valendo; linha ilegível é contada no log, sem conteúdo, e ler não muda o arquivo", () => {
  const legado = [
    JSON.stringify({ v: 1, tipo: "ritual-aceito", factory: FABRICA, ano: 2026, numero: 26, chave: "Refinamento", em: "2026-12-20T12:00:00.000Z" }),
    "{isto não é json",
    JSON.stringify({ v: 1, tipo: "ritual-editado", factory: FABRICA, ano: 2026, numero: 26, chave: "Review", em: "2026-12-20T12:00:00.000Z", campos: { cor: "azul" } }),
  ];
  writeFileSync(arquivo(), legado.join("\n") + "\n");
  const erro = vi.spyOn(console, "error").mockImplementation(() => {});
  expect(estadoDosRituais(FABRICA, AGORA, 2).sugestao).toMatchObject({ aceita: true });
  expect(cartao("Review")).toMatchObject({ dia: "2026-12-24", editado: false });
  // uma mensagem por leitura (esta leu duas vezes): todas contam as 2 linhas, e nenhuma mostra o conteúdo estragado
  expect(erro).toHaveBeenCalled();
  for (const [mensagem] of erro.mock.calls) expect(String(mensagem)).toMatch(/2 linha/);
  expect(erro.mock.calls.flat().join(" ")).not.toMatch(/azul|isto/);
  expect(texto()).toBe(legado.join("\n") + "\n");
  erro.mockRestore();
});

// EDT-8 (B-1, tempo): a chave de uma Daily é o dia ORIGINAL dela: mover não muda a chave. Chave de dia que não é dia útil da sprint é recusada.
// Conta: Daily de 14/12 (chave "Daily@2026-12-14") movida para 15/12 às 09:45 (9 × 60 + 45 = 585 min; 585 / 15 = 39, passo certo).
// 19/12 é sábado, 25/12 é feriado, 28/12 é da Sprint 27: nenhuma das três é chave desta sprint.
test("EDT-8 B-1 tempo a chave da Daily é o dia original: mover não a muda; chave de dia que não é útil é recusada", () => {
  expect(acao("editar", "Daily@2026-12-14", { dia: "2026-12-15", inicio: 585 })).toEqual({ ok: true });
  expect(cartao("Daily@2026-12-14")).toMatchObject({ tipo: "Daily", dia: "2026-12-15", inicio: 585, editado: true });
  expect(total()).toBe(12);
  expect(acao("cancelar", "Daily@2026-12-19")).toEqual({ ok: false, motivo: "chave-desconhecida" });
  expect(acao("cancelar", "Daily@2026-12-25")).toEqual({ ok: false, motivo: "chave-desconhecida" });
  expect(acao("cancelar", "Daily@2026-12-28")).toEqual({ ok: false, motivo: "chave-desconhecida" });
  expect(acao("cancelar", "Daily@2026-12-14")).toEqual({ ok: true });
  expect(cartao("Daily@2026-12-14")).toBeUndefined();
});

// EDT-9 (B-3, B-4): cada ajuste é uma linha, e Desfazer tira só o último. Título vazio volta ao nome do tipo (null), e pauta vazia
// é uma pauta vazia guardada (""), não o modelo. Limites: título até 60 caracteres, pauta até 2000.
// Conta: duração 90 min; título "Demo da Loja Aurora"; desfazer tira o título e fica a duração 90. Título "   " aparado vira vazio = null.
// Pauta "" guardada. Pauta de 2001 caracteres passa de 2000. Linhas: duração, título, desfeito, título vazio, pauta vazia = 5.
test("EDT-9 B-3 B-4 desfazer tira só o último ajuste; título vazio volta ao nome; pauta vazia fica vazia; limites de título e pauta", () => {
  expect(acao("editar", "Review", { duracao: 90 })).toEqual({ ok: true });
  expect(acao("editar", "Review", { titulo: "Demo da Loja Aurora" })).toEqual({ ok: true });
  expect(acao("desfazer", "Review")).toEqual({ ok: true });
  expect(cartao("Review")).toMatchObject({ duracao: 90, titulo: null, editado: true });
  expect(acao("editar", "Review", { titulo: "   " })).toEqual({ ok: true });
  expect(cartao("Review")).toMatchObject({ titulo: null, duracao: 90 });
  expect(acao("editar", "Retrospectiva", { pauta: "" })).toEqual({ ok: true });
  expect(cartao("Retrospectiva")).toMatchObject({ pauta: "" });
  expect(acao("editar", "Retrospectiva", { pauta: "x".repeat(2001) })).toEqual({ ok: false, motivo: "campo-invalido" });
  expect(linhas().map((l) => l.tipo)).toEqual(["ritual-editado", "ritual-editado", "ritual-desfeito", "ritual-editado", "ritual-editado"]);
});

// Os tipos de ação que a 304 usa, pelo nome: aceitar, editar, cancelar, apagar e desfazer. A sprint é a 26 em todos os casos acima.
test("a sprint usada pelos casos é a 26 (14/12 a 25/12, 10 dias de semana)", () => {
  expect(S26.numero).toBe(26);
  expect(estadoDosRituais(FABRICA, AGORA, 0).sprint).toEqual(S26);
});
