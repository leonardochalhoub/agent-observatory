// T308 agentes-lista (RW-1): toda rota de src/app/api que passa a Request para reply está no mapa ROTAS de src/server/respostas-worker.ts.
// Sem a linha, a linha à parte responde "rota desconhecida" e o site recebe 500. Lê os arquivos como texto: importar o worker abriria a linha à parte.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, dirname } from "node:path";
import { describe, expect, test } from "vitest";

const RAIZ = join(__dirname, "..", "..");
const API = join(RAIZ, "src", "app", "api");

function rotasDoArquivo(dir: string, acumula: string[] = []): string[] {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) rotasDoArquivo(p, acumula);
    else if (f === "route.ts") acumula.push(p);
  }
  return acumula;
}

// o endereço público de cada route.ts: /api/<pasta relativa>
const endereco = (arquivo: string) => `/api/${relative(API, dirname(arquivo)).split("\\").join("/")}`;
const usaRequest = (texto: string) => /reply\b[\s\S]*?,\s*request\s*\)/.test(texto);

const ARQUIVOS = rotasDoArquivo(API);
const COM_REQUEST = ARQUIVOS.filter((a) => usaRequest(readFileSync(a, "utf8"))).map(endereco).sort();
const WORKER = readFileSync(join(RAIZ, "src", "server", "respostas-worker.ts"), "utf8");
const ROTAS = [...WORKER.matchAll(/\["(\/[^"]+)",/g)].map((m) => m[1]!);

describe("RW: a linha à parte conhece as rotas que recebem a Request", () => {
  test("RW-1: toda rota que chama reply com a Request está em ROTAS (hoje falta /api/agentes)", () => {
    // 15 rotas chamam reply(…, request) hoje: 14 já estão em ROTAS e a de /api/agentes não está
    expect(COM_REQUEST.length).toBeGreaterThanOrEqual(15);
    expect(COM_REQUEST.filter((r) => !ROTAS.includes(r))).toEqual([]);
  });
  test("RW-2: toda entrada de ROTAS que é /api tem um route.ts com o mesmo endereço (sem entrada órfã)", () => {
    const existem = new Set(ARQUIVOS.map(endereco));
    expect(ROTAS.filter((r) => r.startsWith("/api/") && !existem.has(r))).toEqual([]);
  });
});
