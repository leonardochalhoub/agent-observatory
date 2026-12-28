// F5e ingestao-fora: a ingestão do vigia não pode travar o laço de eventos do servidor que atende as rotas.
// Dados 100% fictícios: 500 sessões sintéticas gravadas DEPOIS de o servidor subir, para a ingestão grande cair em cima das requisições.
import { mkdirSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { asstRow, config, tmp, userRow, writeLines } from "../unit/helpers";
import { get, sleep, startServer } from "./server";

const ARQUIVOS = 500;
const SESSOES = (dir: string) => {
  for (let i = 0; i < ARQUIVOS; i++) {
    const s = `sint-${i}`;
    const rows: any[] = [];
    for (let n = 0; n < 60; n++) {
      const ts = `2026-12-10T10:${String(Math.floor(n / 2)).padStart(2, "0")}:${n % 2 ? "30" : "00"}.000Z`;
      rows.push(userRow(s, ts, `pedido ${n}`, n), asstRow(s, ts, `m${i}_${n}`, "claude-sonnet-5-5", 100 + n, 20 + n));
    }
    writeLines(join(dir, `p${i % 20}`, `${s}.jsonl`), rows);
  }
};

/** Ms que uma thread já passou na fila, esperando processador (2º campo do schedstat). Só Linux. */
const naFila = (thread: string) => Number(readFileSync(`/proc/${thread}/schedstat`, "utf8").split(" ")[1]) / 1e6;

/** Espera na fila do laço do servidor (filho deste processo) somada à desta thread do teste: o atraso que a máquina cheia impõe. */
function filaDaMaquina(): () => number {
  const ler = (arquivo: string) => {
    try {
      return readFileSync(`/proc/${arquivo}`, "utf8");
    } catch {
      return ""; // o processo já saiu
    }
  };
  const filhos = readdirSync("/proc").filter((pid) => /^\d+$/.test(pid) && ler(`${pid}/stat`).split(") ").at(-1)!.split(" ")[1] === String(process.pid) && ler(`${pid}/cmdline`).includes("next"));
  expect(filhos, "um processo do servidor").toHaveLength(1);
  return () => naFila(`${filhos[0]}/task/${filhos[0]}`) + naFila("thread-self");
}

describe("ingestão fora do caminho das requisições", () => {
  test("I-1 com 500 sessões novas sendo ingeridas, a lista responde < 1 s (p95), o laço nunca para 200 ms (sem contar a fila do processador) e a ingestão termina", async () => {
    const dir = tmp();
    const cfg = config(dir);
    const claude = join(dir, "claude");
    mkdirSync(claude, { recursive: true });
    const server = await startServer(cfg);
    try {
      await server.json("/api/runs?limit=1");
      const fila = filaDaMaquina();
      SESSOES(claude);
      const lista: number[] = [];
      const laco: number[] = [];
      let contagens: number[] = [];
      // termina quando a ingestão termina (as 500 aparecem) ou em 90 s; nunca por tempo fixo, que depende da máquina
      const fim = Date.now() + 90_000;
      let proxima = 0;
      while (Date.now() < fim && (contagens.at(-1) ?? 0) < ARQUIVOS) {
        // o cabeçalho do /api/stream sai sem consulta ao banco: o tempo até ele é o atraso do laço de eventos.
        // atraso = relógio − espera na fila do processador: sobra o que o laço gastou ou ficou bloqueado.
        const f0 = fila();
        const t0 = performance.now();
        await get(server.port, "/api/stream");
        laco.push(performance.now() - t0 - (fila() - f0));
        if (performance.now() >= proxima) {
          const f1 = fila();
          const t1 = performance.now();
          const r = await get(server.port, "/api/runs?limit=50");
          lista.push(performance.now() - t1 - (fila() - f1));
          expect(r.status).toBe(200);
          contagens.push(JSON.parse(r.body).all);
          proxima = performance.now() + 300;
        }
        await sleep(15);
      }
      lista.sort((a, b) => a - b);
      const p95 = lista[Math.ceil(lista.length * 0.95) - 1]!;
      expect(p95, `p95 da lista em ms, sem a fila do processador (${lista.map(Math.round)})`).toBeLessThan(1000);
      expect(Math.max(...laco), "atraso máximo do laço em ms, sem a fila do processador").toBeLessThan(200);
      // a ingestão continua acontecendo e o banco só cresce: nenhuma leitura mostra menos do que a anterior
      expect(contagens.every((c, i) => i === 0 || c >= contagens[i - 1]!), `contagens ${contagens}`).toBe(true);
      expect(lista.length, "amostras da lista").toBeGreaterThanOrEqual(10);
      expect(contagens.at(-1), `contagens ${contagens}`).toBe(ARQUIVOS);
    } finally {
      await server.stop();
    }
  }, 120_000);
});
