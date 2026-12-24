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

/** Ms de processador já gastos pela thread do laço de eventos do servidor (filho deste processo); o worker da ingestão conta em outra. Só Linux. */
function cpuDoLaco(): () => number {
  const ler = (arquivo: string) => {
    try {
      return readFileSync(`/proc/${arquivo}`, "utf8");
    } catch {
      return ""; // o processo já saiu
    }
  };
  const filhos = readdirSync("/proc").filter((pid) => /^\d+$/.test(pid) && ler(`${pid}/stat`).split(") ").at(-1)!.split(" ")[1] === String(process.pid) && ler(`${pid}/cmdline`).includes("next"));
  expect(filhos, "um processo do servidor").toHaveLength(1);
  return () => Number(ler(`${filhos[0]}/task/${filhos[0]}/schedstat`).split(" ")[0]) / 1e6;
}

describe("ingestão fora do caminho das requisições", () => {
  test("I-1 com 500 sessões novas sendo ingeridas, a lista custa < 1 s de processador no laço (p95), o laço nunca gasta 200 ms seguidos e a ingestão termina", async () => {
    const dir = tmp();
    const cfg = config(dir);
    const claude = join(dir, "claude");
    mkdirSync(claude, { recursive: true });
    const server = await startServer(cfg);
    try {
      await server.json("/api/runs?limit=1");
      const cpu = cpuDoLaco();
      let antes = cpu();
      SESSOES(claude);
      const lista: number[] = [];
      const laco: number[] = [];
      const parede: number[] = [];
      let contagens: number[] = [];
      // termina quando a ingestão termina (as 500 aparecem) ou em 90 s; nunca por tempo fixo, que depende da máquina
      const fim = Date.now() + 90_000;
      let proxima = 0;
      while (Date.now() < fim && (contagens.at(-1) ?? 0) < ARQUIVOS) {
        // o cabeçalho do /api/stream sai sem consulta ao banco: o tempo até ele é o atraso do laço de eventos.
        // O relógio varia com a carga da máquina; o que prende o laço aqui é medido pelo processador gasto nele.
        const t0 = performance.now();
        await get(server.port, "/api/stream");
        parede.push(performance.now() - t0);
        if (performance.now() >= proxima) {
          const c1 = cpu();
          const r = await get(server.port, "/api/runs?limit=50");
          lista.push(cpu() - c1);
          expect(r.status).toBe(200);
          contagens.push(JSON.parse(r.body).all);
          proxima = performance.now() + 300;
        }
        await sleep(15);
        const agora = cpu();
        laco.push(agora - antes);
        antes = agora;
      }
      lista.sort((a, b) => a - b);
      const p95 = lista[Math.ceil(lista.length * 0.95) - 1]!;
      expect(p95, `p95 da lista em ms de CPU do laço (${lista.map(Math.round)})`).toBeLessThan(1000);
      expect(Math.max(...laco), "maior gasto de CPU do laço entre duas medidas, em ms").toBeLessThan(200);
      // espera que não gasta processador (um lock, uma chamada síncrona) só aparece no relógio: folga para a máquina cheia
      expect(Math.max(...parede), "atraso máximo do laço no relógio, em ms").toBeLessThan(5_000);
      // a ingestão continua acontecendo e o banco só cresce: nenhuma leitura mostra menos do que a anterior
      expect(contagens.every((c, i) => i === 0 || c >= contagens[i - 1]!), `contagens ${contagens}`).toBe(true);
      expect(lista.length, "amostras da lista").toBeGreaterThanOrEqual(10);
      expect(contagens.at(-1), `contagens ${contagens}`).toBe(ARQUIVOS);
    } finally {
      await server.stop();
    }
  }, 120_000);
});
