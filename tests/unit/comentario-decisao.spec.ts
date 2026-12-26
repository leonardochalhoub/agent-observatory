// Decisão sobre o rascunho do supervisor (spec 320 v1, parte 2): POST /api/tarefas/[n]/rascunhos/[id] com publicar ou não publicar (R-12, B-5 a B-7).
// Tarefa 77 e textos inventados ("Loja Aurora"). O aviso passa pelo `orca` falso de comentario-orca-falso.ts; nenhum bot é acordado.
// O estado vem de `runtime()`, trocado por uma cena própria.
import { readFileSync, writeFileSync } from "node:fs";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { historia, orcaDe } from "../../src/server/agile/conversas";
import { avisaBot, zeraLimiteDeAvisos } from "../../src/server/comentarios";
import * as runtime from "../../src/server/runtime";
import { cenaDoComentario } from "./comentario-orca-falso";

vi.mock("../../src/server/runtime", async (importOriginal) => {
  const real: any = await importOriginal();
  return { ...real, avisaGravacao: vi.fn(), runtime: vi.fn() };
});

const ORIGEM = "http://127.0.0.1:4317";
const PEDIDO = "11111111-1111-4111-8111-111111111111";
const OUTRO = "22222222-2222-4222-8222-222222222222";
const SEM_DONO = "33333333-3333-4333-8333-333333333333";
const TEXTO_DO_PEDIDO = "Loja Aurora: pedido 12 pronto. [Ver o pedido](https://loja-aurora.invalid/pedido/12)";
const ARGV_DO_PUBLICAR = ["orchestration", "send", "--to", "bot:bot-inv-a", "--item", "77", "--type", "handoff", "--subject", "Rascunho publicado no item 77", "--body-file", "-"];

type Cena = Awaited<ReturnType<typeof cenaDoComentario>>;
let cena: Cena;

const linhas = () => readFileSync(cena.painel, "utf8").trimEnd().split("\n").map((l) => JSON.parse(l));
const aviso = () => vi.mocked(runtime.avisaGravacao);

beforeEach(async () => {
  cena = await cenaDoComentario();
  vi.mocked(runtime.runtime).mockReturnValue({ db: cena.db, config: cena.config } as any);
  vi.mocked(runtime.avisaGravacao).mockClear();
  zeraLimiteDeAvisos();
  const rascunho = (id: string, texto: string) => JSON.stringify({ v: 1, id, em: "2026-12-26T10:00:00.000Z", quem: "supervisor", tipo: "rascunho", tarefa: 77, texto });
  writeFileSync(cena.painel, [rascunho(PEDIDO, TEXTO_DO_PEDIDO), rascunho(OUTRO, "Loja Aurora: segunda opção, ainda sem decisão.")].join("\n") + "\n");
});
afterEach(() => {
  vi.unstubAllEnvs();
});

async function rota(): Promise<(r: Request, c: { params: Promise<{ n: string; id: string }> }) => Promise<Response>> {
  const mod: any = await import("../../src/app/api/tarefas/[n]/rascunhos/[id]/route").catch(() => ({}));
  expect(typeof mod.POST, "src/app/api/tarefas/[n]/rascunhos/[id]/route.ts exporta POST").toBe("function");
  return mod.POST;
}

/** Um pedido de decisão; `cabecalhos` troca ou tira (com `null`) os padrões. */
async function decide(id: string, corpo: unknown, n = "77", cabecalhos: Record<string, string | null> = {}): Promise<Response> {
  const POST = await rota();
  const h: Record<string, string> = { "content-type": "application/json", origin: ORIGEM };
  for (const [k, v] of Object.entries(cabecalhos)) {
    if (v === null) delete h[k];
    else h[k] = v;
  }
  const req = new Request(`${ORIGEM}/api/tarefas/${n}/rascunhos/${id}`, { method: "POST", headers: h, body: JSON.stringify(corpo) });
  return POST(req, { params: Promise.resolve({ n, id }) });
}

test("B-5 (R-12): publicar grava a decisão, avisa o bot uma vez com a mensagem fixa e põe a fala do supervisor na história", async () => {
  const antes = historia(cena.db, 77)!;
  const r = await decide(PEDIDO, { decisao: "publicar" });
  expect(r.status).toBe(200);
  expect(await r.json()).toEqual({ versao: 3, decisao: "publicar", avisado: true, motivo: null });
  expect(aviso(), "uma atualização das telas").toHaveBeenCalledTimes(1);
  expect(linhas().at(-1)).toMatchObject({ v: 1, tipo: "decisao", tarefa: 77, quem: "dono", rascunho: PEDIDO, decisao: "publicar" });
  expect(linhas().slice(0, 2), "as linhas antigas ficam").toHaveLength(2);

  const pedidos = cena.falso.pedidos();
  expect(pedidos, "uma chamada ao bot").toHaveLength(1);
  expect(pedidos[0]!.argv).toEqual(ARGV_DO_PUBLICAR);
  expect(pedidos[0]!.corpo, "o aviso não leva o texto do rascunho").not.toContain("pedido 12");
  expect(pedidos[0]!.corpo, "o aviso diz que pode encerrar").toContain("pode encerrar");

  const depois = historia(cena.db, 77)!;
  const falas = depois.conversa.acontecimentos.filter((a) => a.autor.tipo === "supervisor");
  expect(falas, "uma fala do supervisor").toHaveLength(1);
  expect(falas[0]).toMatchObject({ tipo: "comentario", texto: TEXTO_DO_PEDIDO, autor: { tipo: "supervisor" } });
  expect(depois.conversa.comentarios, "conta em comentarios").toBe(antes.conversa.comentarios + 1);
  expect(depois.conversa.doDono, "e não em doDono").toBe(antes.conversa.doDono);
  expect(depois.rascunhos!.map((r) => r.id), "o outro segue aguardando").toEqual([OUTRO]);
});

test("B-6 (R-12): não publicar grava a decisão, não chama o bot e deixa o rascunho em espera", async () => {
  const r = await decide(PEDIDO, { decisao: "nao-publicar" });
  expect(r.status).toBe(200);
  expect(await r.json()).toEqual({ versao: 3, decisao: "nao-publicar", avisado: false, motivo: null });
  expect(cena.falso.pedidos(), "sem aviso").toHaveLength(0);
  const h = historia(cena.db, 77)!;
  expect(h.rascunhos).toContainEqual(expect.objectContaining({ id: PEDIDO, estado: "em-espera" }));
  expect(h.conversa.acontecimentos.some((a) => a.autor.tipo === "supervisor"), "não é fala").toBe(false);
});

test("B-5 (R-12): o aviso da publicação segue o desligar e o limite da parte 1: a decisão é gravada e o motivo sai", async () => {
  cena.config.avisar_bot = false;
  const desligado = await decide(PEDIDO, { decisao: "publicar" });
  expect(await desligado.json()).toEqual({ versao: 3, decisao: "publicar", avisado: false, motivo: "desligado" });
  expect(linhas().at(-1)).toMatchObject({ tipo: "decisao", decisao: "publicar" });
  cena.config.avisar_bot = true;

  // dez avisos na hora (chamadas que chegam ao Orca), depois o da publicação é o 11º: guardado e não enviado
  const estado = orcaDe(cena.db);
  for (let i = 0; i < 10; i++) await avisaBot({ estado, config: cena.config, numero: 77, texto: `aviso ${i}` });
  expect(cena.falso.pedidos()).toHaveLength(10);
  const limite = await decide(OUTRO, { decisao: "publicar" });
  expect(await limite.json()).toEqual({ versao: 4, decisao: "publicar", avisado: false, motivo: "limite" });
  expect(cena.falso.pedidos(), "sem 11ª chamada").toHaveLength(10);
});

test("B-5 (R-12): com o Orca falhando, a decisão fica e o motivo é orca-falhou; não tenta de novo", async () => {
  cena.falso.falha(true);
  const r = await decide(PEDIDO, { decisao: "publicar" });
  expect(await r.json()).toEqual({ versao: 3, decisao: "publicar", avisado: false, motivo: "orca-falhou" });
  expect(cena.falso.pedidos(), "uma tentativa só").toHaveLength(1);
  expect(linhas().at(-1)).toMatchObject({ tipo: "decisao", decisao: "publicar" });
});

test("B-7 (R-12): recusas sem gravar e sem avisar: origem ou tipo errado 403; corpo grande 413; corpo ruim ou campo extra 400; sem o rascunho 404; já decidido 409", async () => {
  const antes = readFileSync(cena.painel);
  const errados: Record<string, string | null>[] = [{ origin: "http://evil.example" }, { origin: null }, { "content-type": "text/plain" }];
  for (const c of errados) {
    expect((await decide(PEDIDO, { decisao: "publicar" }, "77", c)).status, JSON.stringify(c)).toBe(403);
  }
  expect((await decide(PEDIDO, { decisao: "publicar", enfeite: "a".repeat(2000) })).status, "acima de 1 KiB").toBe(413);
  for (const corpo of [{ decisao: "talvez" }, { decisao: "publicar", extra: 1 }, {}, "texto"]) {
    expect((await decide(PEDIDO, corpo)).status, JSON.stringify(corpo)).toBe(400);
  }
  expect((await decide("nao-e-um-id", { decisao: "publicar" })).status).toBe(400);
  expect((await decide(SEM_DONO, { decisao: "publicar" })).status, "rascunho que não existe").toBe(404);
  expect((await decide(PEDIDO, { decisao: "publicar" }, "78")).status, "rascunho de outra tarefa").toBe(404);
  expect(readFileSync(cena.painel).equals(antes), "nenhuma recusa gravou").toBe(true);
  expect(cena.falso.pedidos(), "nenhuma recusa avisou").toHaveLength(0);

  expect((await decide(PEDIDO, { decisao: "publicar" })).status).toBe(200);
  expect((await decide(PEDIDO, { decisao: "nao-publicar" })).status, "já decidido").toBe(409);
  expect(linhas().filter((l) => l.tipo === "decisao"), "só uma decisão").toHaveLength(1);
});

test("B-11: os blocos irmãos da coluna da conversa têm cada um a sua key (com a mesma, o React duplica o bloco)", () => {
  const tela = readFileSync("src/components/Conversa.tsx", "utf8");
  const keys = ["PainelPontos", "Rascunhos", "ComentarioDono"].map((nome) => tela.match(new RegExp(`<${nome} key=\\{(.+?)\\} numero=`))?.[1]);
  expect(keys.every(Boolean), "os três blocos com key").toBe(true);
  expect(new Set(keys).size, "três keys diferentes").toBe(3);
});
