import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "../../src/app/api/teste-simples/route";

// Dados inventados. O registro fica numa pasta temporária, fora do repositório.
const ESPECIALISTA = "agentspec:architect:genai-architect";
const MOTIVO = "o painel parou antes de gravar o fim, ou o prazo passou";
const MINUTO = 60_000;

let pasta = "";
let caminho = "";

/** Hora no formato do histórico: ISO com o deslocamento de São Paulo (-03:00). */
function emDe(ms: number): string {
  return new Date(ms - 3 * 60 * 60 * 1000).toISOString().replace("Z", "-03:00");
}

/** Faz o processo parecer ter subido `segundos` atrás. */
function subiuHa(segundos: number): void {
  vi.spyOn(process, "uptime").mockReturnValue(segundos);
}

function linha(id: string, em: string, estado: string): Record<string, unknown> {
  return {
    id, em, pergunta: `Pergunta inventada ${id}`, resposta: "", estado, motivo: null,
    supervisor: { dispatch: "dispatch-supervisor-sintetico", especialista: ESPECIALISTA },
    worker: { dispatch: null, especialista: null },
    tempos: { supervisorMs: null, primeiroWorkerMs: null, respostaMs: null },
  };
}

function grava(linhas: Record<string, unknown>[]): void {
  writeFileSync(caminho, linhas.map((l) => `${JSON.stringify(l)}\n`).join(""), "utf8");
}

async function lePorGet(): Promise<Record<string, any>[]> {
  const corpo = await GET().json() as { registros: Record<string, any>[] };
  return corpo.registros;
}

function porId(registros: Record<string, any>[], id: string): Record<string, any> {
  const achado = registros.find((r) => r.id === id);
  if (!achado) throw new Error(`registro ${id} não voltou do GET`);
  return achado;
}

beforeEach(() => {
  pasta = mkdtempSync(join(tmpdir(), "teste-simples-orfa-"));
  caminho = join(pasta, "teste-simples.jsonl");
  process.env.OBS_TESTE_SIMPLES_REGISTRO = caminho;
});

afterEach(() => {
  vi.restoreAllMocks();
  delete process.env.OBS_TESTE_SIMPLES_REGISTRO;
  rmSync(pasta, { recursive: true, force: true });
});

describe("GET /api/teste-simples: pergunta em andamento sem processo", () => {
  it("em andamento de antes de o processo subir vira sem retorno, com o motivo do contrato", async () => {
    const agora = Date.now();
    subiuHa(10 * 60);
    grava([linha("orfa-antes", emDe(agora - 12 * MINUTO), "em andamento")]);

    const registro = porId(await lePorGet(), "orfa-antes");

    expect(registro.estado).toBe("sem retorno");
    expect(registro.motivo).toBe(MOTIVO);
  });

  it("em andamento de mais de 16 minutos atrás vira sem retorno, mesmo depois de o processo subir", async () => {
    const agora = Date.now();
    subiuHa(60 * 60);
    grava([linha("orfa-antiga", emDe(agora - 17 * MINUTO), "em andamento")]);

    const registro = porId(await lePorGet(), "orfa-antiga");

    expect(registro.estado).toBe("sem retorno");
    expect(registro.motivo).toBe(MOTIVO);
  });

  it("em andamento recente, com em igual a agora e depois de o processo subir, continua em andamento", async () => {
    const agora = Date.now();
    subiuHa(10 * 60);
    grava([linha("recente", emDe(agora), "em andamento")]);

    const registro = porId(await lePorGet(), "recente");

    expect(registro.estado).toBe("em andamento");
    expect(registro.motivo).toBeNull();
  });

  it("concluido antigo não muda, e o arquivo fica byte a byte igual", async () => {
    const agora = Date.now();
    subiuHa(10 * 60);
    const concluido = {
      ...linha("concluido-antigo", emDe(agora - 12 * MINUTO), "concluido"),
      resposta: "Resposta inventada da Loja Aurora",
      tempos: { supervisorMs: 12_000, primeiroWorkerMs: 49_000, respostaMs: 83_000 },
    };
    grava([
      concluido,
      linha("orfa-antes", emDe(agora - 12 * MINUTO), "em andamento"),
      linha("recente", emDe(agora), "em andamento"),
    ]);
    const antes = readFileSync(caminho);

    const registros = await lePorGet();

    expect(porId(registros, "concluido-antigo")).toEqual(concluido);
    expect(porId(registros, "orfa-antes").estado).toBe("sem retorno");
    expect(readFileSync(caminho).equals(antes)).toBe(true);
  });
});
