import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { define, traduz } from "../../src/lib/idioma";
import { calcularEstado, type EntradaEstado } from "../../src/server/estado";
import { estadosDe } from "../../src/server/estados";
import { asstRow, config, ingest, tmp, userRow, writeLines } from "./helpers";

const SESSAO = "agent-aurora";
const AGORA = Date.parse("2026-12-22T12:00:00Z");
const instante = (linha: number) => new Date(AGORA - 60_000 + linha * 1000).toISOString();
const pedido = (linha: number) => userRow(SESSAO, instante(linha), "Confira a lista sintética.", linha);
function resposta(linha: number, texto: string, fim: boolean, modelo = "modelo-aurora") {
  const registro = asstRow(SESSAO, instante(linha), `m-${linha}`, modelo, 10, 5);
  registro.message.stop_reason = fim ? "end_turn" : null;
  registro.message.content = [{ type: "text", text: texto }];
  return registro;
}

async function estadoRegistrado(linhas: unknown[]) {
  const dir = tmp();
  const cfg = config(dir);
  writeLines(join(dir, "claude", "-home-fake-p", "supervisor-aurora", "subagents", `${SESSAO}.jsonl`), linhas);
  const { db } = await ingest(cfg);
  try {
    const run = db.raw.prepare("SELECT id FROM run WHERE external_id = ?").get(SESSAO) as { id: number };
    // O papel vem da árvore em produção. Aqui a fixture fornece só esse papel.
    return estadosDe(db, [run.id], {
      agora: AGORA,
      papel: new Map([[run.id, "worker"]]),
      descendentes: new Map(),
    }).get(run.id)!;
  } finally {
    db.close();
  }
}

describe("WORKER terminou e respondeu", () => {
  afterEach(() => define("pt"));

  it.each([
    { idioma: "pt", texto: "Terminou e respondeu", motivo: "Resultado não informado", modelo: "modelo-aurora" },
    { idioma: "es", texto: "Terminó y respondió", motivo: "Resultado no informado", modelo: "modelo-brisa" },
    { idioma: "en", texto: "Finished and replied", motivo: "Result not reported", modelo: "modelo-coral" },
  ] as const)("$idioma: fim com texto no mesmo registro mantém a categoria e localiza rótulo e motivo", async ({ idioma, texto, motivo, modelo }) => {
    const estado = await estadoRegistrado([pedido(1), resposta(2, "A lista tem três itens.", true, modelo)]);
    define(idioma);
    expect({
      codigo: estado.codigo,
      texto: traduz(estado.texto),
      motivo: traduz(estado.motivo ?? ""),
    }).toEqual({ codigo: "sem-resultado", texto, motivo });
  });

  it.each([
    { caso: "fim com texto em branco", linhas: [pedido(1), resposta(2, " \t ", true)] },
    { caso: "texto só antes do end_turn", linhas: [pedido(1), resposta(2, "Parcial.", false), resposta(3, "", true)] },
    { caso: "texto só em turno anterior", linhas: [pedido(1), resposta(2, "Resposta anterior.", true), pedido(3), resposta(4, "", true)] },
  ])("$caso preserva o estado legado", async ({ linhas }) => {
    expect(await estadoRegistrado(linhas)).toMatchObject({
      codigo: "sem-resultado",
      texto: "Sem resultado",
      motivo: "terminou, resultado não registrado: sucesso não confirmado",
    });
  });

  it("texto sem fim registrado continua em andamento", async () => {
    expect(await estadoRegistrado([pedido(1), resposta(2, "Resposta parcial.", false)])).toMatchObject({
      codigo: "andamento",
      texto: "Em andamento",
    });
  });

  it.each([
    { sinais: { despacho: "stopped" }, codigo: "falhou" },
    { sinais: { despacho: "failed" }, codigo: "falhou" },
    { sinais: { resultadoPai: "erro" }, codigo: "falhou" },
    { sinais: { despacho: "completed" }, codigo: "concluido" },
    { sinais: { despacho: "working", podeContinuar: true }, codigo: "ocioso" },
    { sinais: { filhosAtivos: true }, codigo: "esperando" },
  ] as const)("preserva a precedência de $sinais", ({ sinais, codigo }) => {
    const entrada: EntradaEstado = {
      agora: AGORA, papel: "worker", nascido: true, respondeu: true, turnoAberto: false,
      ferramentaPendente: false, ultimaEscrita: AGORA, podeContinuar: false, aceita: null,
      superada: false, despacho: null, resultadoPai: null, filhosAtivos: false, veredito: null,
      origem: "fixture sintética",
      ...sinais,
    };
    // O valor extra também pode ser fornecido à base, que ainda ignora essa prova.
    const comFimETexto = { ...entrada, endTurnComTexto: true };
    expect(calcularEstado(comFimETexto)).toMatchObject({ codigo });
  });
});
