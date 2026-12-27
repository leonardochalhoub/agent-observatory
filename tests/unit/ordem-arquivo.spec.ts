// Arquivo da ordem e da Revisão (`painel.jsonl`), na pasta que OBS_AGILE aponta. Números inventados (tarefas 101 a 104, loja Aurora).
// Cada teste cria a sua pasta; nada aqui toca a pasta do registro real.
import { chmodSync, existsSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

let dir = "";
let travadas: string[] = [];

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "obs-painel-"));
  vi.stubEnv("OBS_AGILE", dir);
});
afterEach(() => {
  for (const d of travadas) {
    chmodSync(d, 0o700);
    rmSync(d, { recursive: true, force: true });
  }
  travadas = [];
  vi.unstubAllEnvs();
  rmSync(dir, { recursive: true, force: true });
});

const arquivo = () => join(dir, "painel.jsonl");
const linha = (o: object) => JSON.stringify(o) + "\n";

async function modulo(): Promise<any> {
  const mod: any = await import("../../src/server/painel-arquivo").catch(() => ({}));
  expect(typeof mod.lePainel, "src/server/painel-arquivo.ts exporta lePainel").toBe("function");
  expect(typeof mod.gravaOrdem, "src/server/painel-arquivo.ts exporta gravaOrdem").toBe("function");
  expect(typeof mod.gravaRevisao, "src/server/painel-arquivo.ts exporta gravaRevisao").toBe("function");
  return mod;
}

test("P-1 (B-5) sem arquivo, a leitura diz versão 0 e lista vazia, e não cria o arquivo", async () => {
  const m = await modulo();
  const p = m.lePainel();
  expect(p.versao).toBe(0);
  expect(p.lista).toEqual([]);
  expect(p.revisao.size).toBe(0);
  expect(existsSync(arquivo())).toBe(false);
});

test("P-2 (B-5) a ordem sobrevive a um reinício: outro carregamento do módulo lê a mesma lista", async () => {
  const m = await modulo();
  expect(m.gravaOrdem({ topo: [104, 101] })).toBe(1);
  vi.resetModules(); // simula reiniciar o processo: nada na memória
  const outro = await modulo();
  expect(outro.lePainel()).toMatchObject({ versao: 1, lista: [104, 101] });
});

test("P-3 (B-5) duas gravações seguidas valem na ordem: a última é a lista, e o topo soma ao que já tinha", async () => {
  const m = await modulo();
  expect(m.gravaOrdem({ topo: [101, 102] })).toBe(1);
  expect(m.gravaOrdem({ topo: [102, 101] })).toBe(2); // duas abas: vale o último movimento
  expect(m.gravaOrdem({ topo: [103] })).toBe(3);
  expect(m.lePainel().lista).toEqual([103, 102, 101]);
  expect(readFileSync(arquivo(), "utf8").trim().split("\n")).toHaveLength(3);
});

test("P-4 (B-5) voltar à automática tira só os números dados e grava uma linha nova", async () => {
  const m = await modulo();
  m.gravaOrdem({ topo: [101, 102, 103] });
  expect(m.gravaOrdem({ automatica: [102] })).toBe(2);
  expect(m.lePainel().lista).toEqual([101, 103]);
});

test("P-5 (B-6) o arquivo só cresce: as linhas de antes ficam byte a byte, e a nova vai no fim", async () => {
  const m = await modulo();
  m.gravaOrdem({ topo: [101] });
  const antes = readFileSync(arquivo());
  expect(m.gravaRevisao(102, true)).toBe(2);
  const depois = readFileSync(arquivo());
  expect(depois.subarray(0, antes.length).equals(antes), "o começo do arquivo não mudou").toBe(true);
  expect(depois.length).toBeGreaterThan(antes.length);
});

test("P-6 (B-5) meia linha no fim: não conta, a próxima começa numa linha nova e nada é apagado", async () => {
  const m = await modulo();
  const boa = linha({ v: 1, id: "11111111-1111-4111-8111-111111111111", em: "2026-12-24T01:27:00.000Z", quem: "dono", tipo: "ordem", moveu: 101, lista: [101, 102] });
  // 23:50 de 23/12 em São Paulo: a linha ficou pela metade, sem a quebra de linha no fim
  const meia = '{"v":1,"id":"22222222-2222-4222-8222-222222222222","tipo":"ordem","lista":[9';
  writeFileSync(arquivo(), boa + meia);
  expect(m.lePainel()).toMatchObject({ versao: 1, lista: [101, 102] });
  expect(m.gravaOrdem({ topo: [103] })).toBe(2);
  const texto = readFileSync(arquivo(), "utf8");
  expect(texto.startsWith(boa + meia), "a meia linha continua lá, e nada foi apagado").toBe(true);
  expect(m.lePainel().lista).toEqual([103, 101, 102]);
});

test("P-7 (B-5) linha de tipo que não se conhece, de versão diferente, ou com dado errado é pulada e não conta", async () => {
  const m = await modulo();
  writeFileSync(
    arquivo(),
    linha({ v: 1, tipo: "novo" }) + linha({ v: 2, tipo: "ordem", lista: [7] }) + linha({ v: 1, tipo: "ordem", lista: [5] }) + linha({ v: 1, tipo: "ordem", lista: ["x"] }),
  );
  expect(m.lePainel()).toMatchObject({ versao: 1, lista: [5] });
});

test("P-8 (B-7) a Revisão vale a última linha de cada tarefa: posta false tira, e a hora é a da última linha posta", async () => {
  const m = await modulo();
  // 20:10 de 23/12 em São Paulo (UTC-3) = 23:10Z; 20:40 = 23:40Z; 22:27 = 01:27Z do dia 24
  writeFileSync(
    arquivo(),
    linha({ v: 1, id: "a", em: "2026-12-23T23:10:00.000Z", quem: "dono", tipo: "tag", tarefa: 101, tag: "revisao", posta: true }) +
      linha({ v: 1, id: "b", em: "2026-12-23T23:40:00.000Z", quem: "dono", tipo: "tag", tarefa: 101, tag: "revisao", posta: false }) +
      linha({ v: 1, id: "c", em: "2026-12-24T01:27:00.000Z", quem: "dono", tipo: "tag", tarefa: 102, tag: "revisao", posta: true }),
  );
  const p = m.lePainel();
  expect(p.revisao.has(101), "101 voltou ao quadro").toBe(false);
  expect(p.revisao.get(102)).toBe("2026-12-24T01:27:00.000Z");
  // postar de novo a 101 põe a hora dessa nova linha
  expect(m.gravaRevisao(101, true)).toBe(4);
  const agora = m.lePainel().revisao;
  expect(agora.size).toBe(2);
  expect(typeof agora.get(101)).toBe("string");
  const ultima = JSON.parse(readFileSync(arquivo(), "utf8").trim().split("\n").pop()!);
  expect(ultima).toMatchObject({ v: 1, quem: "dono", tipo: "tag", tarefa: 101, tag: "revisao", posta: true });
});

test("P-9 (B-6) a linha de ordem tem o formato da spec: tipo, quem, a tarefa movida (último do trecho) e a lista; automática põe moveu null", async () => {
  const m = await modulo();
  m.gravaOrdem({ topo: [101, 103] });
  const primeira = JSON.parse(readFileSync(arquivo(), "utf8").trim());
  expect(primeira).toMatchObject({ v: 1, quem: "dono", tipo: "ordem", moveu: 103, lista: [101, 103] });
  expect(typeof primeira.id).toBe("string");
  expect(Number.isNaN(Date.parse(primeira.em)), "em é uma data ISO").toBe(false);
  m.gravaOrdem({ automatica: [101] });
  const ultima = JSON.parse(readFileSync(arquivo(), "utf8").trim().split("\n").pop()!);
  expect(ultima).toMatchObject({ tipo: "ordem", moveu: null, lista: [103] });
});

test("P-10 (B-6) a pasta nasce 0700 e o arquivo 0600", async () => {
  vi.stubEnv("OBS_AGILE", join(dir, "agile"));
  const m = await modulo();
  m.gravaOrdem({ topo: [101] });
  expect(statSync(join(dir, "agile")).mode & 0o777).toBe(0o700);
  expect(statSync(join(dir, "agile", "painel.jsonl")).mode & 0o777).toBe(0o600);
});

test("P-11 (B-6) arquivo que não se pode escrever: a gravação lança erro e o arquivo fica igual", async () => {
  const m = await modulo();
  m.gravaOrdem({ topo: [101] });
  const antes = readFileSync(arquivo());
  chmodSync(arquivo(), 0o400);
  expect(() => m.gravaOrdem({ topo: [102] })).toThrow();
  expect(readFileSync(arquivo()).equals(antes)).toBe(true);
  expect(m.lePainel()).toMatchObject({ versao: 1, lista: [101] });
});

test("P-12 (B-6) pasta sem permissão: a gravação lança erro e não cria nada", async () => {
  const pai = mkdtempSync(join(tmpdir(), "obs-sem-permissao-"));
  travadas = [pai];
  chmodSync(pai, 0o500);
  vi.stubEnv("OBS_AGILE", join(pai, "agile"));
  const m = await modulo();
  expect(() => m.gravaOrdem({ topo: [101] })).toThrow();
  expect(existsSync(join(pai, "agile"))).toBe(false);
});

test("P-13 (T375-B-2) grava a coluna opcional mantendo o formato v1", async () => {
  const m = await modulo();
  m.gravaOrdem({ topo: [101, 102], coluna: "planejada" });
  const registro = JSON.parse(readFileSync(arquivo(), "utf8").trim());
  expect(registro).toMatchObject({ v: 1, tipo: "ordem", moveu: 102, lista: [101, 102], coluna: "planejada" });
  expect(m.lePainel()).toMatchObject({ versao: 1, lista: [101, 102] });
});
