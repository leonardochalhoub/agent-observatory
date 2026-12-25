// Rota do Vigia: a fronteira de gravação (origem, tipo e corpo) e o erro explícito sem caminho. Pasta de teste própria.
import { existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, test } from "vitest";
import { GET, POST } from "../../src/app/api/vigia/route";

const PORTA = "4317";
const ORIGEM = `http://127.0.0.1:${PORTA}`;
let pasta: string;

beforeEach(() => {
  pasta = mkdtempSync(join(tmpdir(), "vigia-rota-"));
  process.env.FABRICA_VIGIA_DIR = pasta;
  process.env.PORT = PORTA;
});
afterEach(() => {
  delete process.env.FABRICA_VIGIA_DIR;
  delete process.env.PORT;
  rmSync(pasta, { recursive: true, force: true });
});

/** Pedido de clique. Em `extra`, `null` tira o cabeçalho e um texto põe o valor. */
function pedido(corpo: unknown, extra: Record<string, string | null> = {}): Request {
  const cabecalhos: Record<string, string> = { origin: ORIGEM, "content-type": "application/json" };
  for (const [nome, valor] of Object.entries(extra)) {
    if (valor === null) delete cabecalhos[nome];
    else cabecalhos[nome] = valor;
  }
  return new Request(`${ORIGEM}/api/vigia`, {
    method: "POST",
    headers: cabecalhos,
    body: typeof corpo === "string" ? corpo : JSON.stringify(corpo),
  });
}
const lePainel = async () => (await GET(new Request(`${ORIGEM}/api/vigia`))).json();
const naoGravou = () => !existsSync(join(pasta, "ligado.json"));

test("VR-1 (B-8) origem de fora, de outra porta ou ausente: 403 e nada gravado", async () => {
  for (const origem of ["http://evil.example", "http://127.0.0.1:9999", null]) {
    const r = await POST(pedido({ ligado: false }, { origin: origem }));
    expect(r.status).toBe(403);
  }
  expect(naoGravou()).toBe(true);
});

test("VR-2 (B-8) tipo que não é application/json: 403 e nada gravado", async () => {
  expect((await POST(pedido({ ligado: false }, { "content-type": "text/plain" }))).status).toBe(403);
  expect((await POST(pedido({ ligado: false }, { "content-type": null }))).status).toBe(403);
  expect(naoGravou()).toBe(true);
});

test("VR-3 (B-8, entrada) corpo que não é {ligado: boolean} exato: 400 e nada gravado", async () => {
  for (const corpo of [{}, { ligado: "sim" }, { ligado: true, extra: 1 }, "{quebrado"]) {
    expect((await POST(pedido(corpo))).status).toBe(400);
  }
  expect(naoGravou()).toBe(true);
});

test("VR-4 (B-4, B-5, B-6, colisao) clique desliga, clique religa, e a leitura segue o último; localhost também vale", async () => {
  expect((await POST(pedido({ ligado: false }))).status).toBe(200);
  expect(await lePainel()).toMatchObject({ ligado: false, situacao: "desligado" });
  expect((await POST(pedido({ ligado: true }))).status).toBe(200);
  expect(await lePainel()).toMatchObject({ ligado: true, situacao: "sem sinal" });
  await POST(pedido({ ligado: true }));
  await POST(pedido({ ligado: false }));
  expect(await lePainel()).toMatchObject({ ligado: false });
  expect((await POST(pedido({ ligado: true }, { origin: "http://localhost:4317" }))).status).toBe(200);
  expect(await lePainel()).toMatchObject({ ligado: true });
});

test("VR-5 (B-9, falha) se a gravação falha: 500 com erro, sem caminho da pasta na resposta, e nada gravado", async () => {
  const arquivo = join(pasta, "um-arquivo");
  writeFileSync(arquivo, "");
  process.env.FABRICA_VIGIA_DIR = arquivo;
  const r = await POST(pedido({ ligado: true }));
  expect(r.status).toBe(500);
  const texto = await r.text();
  expect(JSON.parse(texto).erro).toEqual(expect.any(String));
  expect(texto).not.toContain(arquivo);
});

test("VR-6 (B-1, B-2) sem nada gravado a leitura é desligado; com ligado e estado fresco, mostra o estado e os custos", async () => {
  expect(await lePainel()).toMatchObject({ ligado: false, situacao: "desligado", custoHoje: null, custoHora: null });
  writeFileSync(join(pasta, "ligado.json"), JSON.stringify({ ligado: true, desde: new Date().toISOString() }));
  writeFileSync(
    join(pasta, "estado.json"),
    JSON.stringify({ estado: "olhando", batida: new Date().toISOString(), ultima_acao: "Loja Aurora: teste repetido", custo_hoje: 0.031, custo_hora: 0.047 }),
  );
  expect(await lePainel()).toMatchObject({ ligado: true, situacao: "olhando", custoHoje: 0.031, custoHora: 0.047 });
});
