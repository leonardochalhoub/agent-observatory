// Aviso ao bot dono pelo comentário: argv exato, texto só pela entrada padrão, redação, falha, motivos, desligado e limite de 10 por hora.
// Usa a rota (como o dono usa) e um `orca` falso no PATH. Nenhum bot é acordado. Textos inventados ("Loja Aurora").
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import * as runtime from "../../src/server/runtime";
import { cenaDoComentario, configDe } from "./comentario-orca-falso";

vi.mock("../../src/server/runtime", async (importOriginal) => {
  const real: any = await importOriginal();
  return { ...real, avisaGravacao: vi.fn(), runtime: vi.fn() };
});

const ORIGEM = "http://127.0.0.1:4317";
const ARGV_DO_AVISO = ["orchestration", "send", "--to", "bot:bot-inv-a", "--item", "77", "--type", "handoff", "--subject", "Comentário do dono no item 77", "--body-file", "-"];
type Cena = Awaited<ReturnType<typeof cenaDoComentario>>;
let cena: Cena;

/** Uma cena nova; `over` troca chaves da configuração (ex.: `orca_bin: null`, `avisar_bot: false`). */
async function prepara(bots?: Record<string, string>, over: Record<string, unknown> = {}) {
  cena = await cenaDoComentario(bots);
  Object.assign(cena.config, over);
  vi.mocked(runtime.runtime).mockReturnValue({ db: cena.db, config: cena.config } as any);
}

beforeEach(async () => {
  vi.mocked(runtime.avisaGravacao).mockClear();
  // a janela de 10 por hora é do processo: cada teste começa com ela zerada (quando o módulo existe; sem ele, a rota falha no próprio teste)
  const mod: any = await import("../../src/server/comentarios").catch(() => ({}));
  if (typeof mod.zeraLimiteDeAvisos === "function") mod.zeraLimiteDeAvisos();
  await prepara();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

async function rota(): Promise<(r: Request, c: { params: Promise<{ n: string }> }) => Promise<Response>> {
  const mod: any = await import("../../src/app/api/tarefas/[n]/comentarios/route").catch(() => ({}));
  expect(typeof mod.POST, "src/app/api/tarefas/[n]/comentarios/route.ts exporta POST").toBe("function");
  return mod.POST;
}
async function envia(texto: string, n = "77"): Promise<{ status: number; corpo: any }> {
  const POST = await rota();
  const req = new Request(`${ORIGEM}/api/tarefas/${n}/comentarios`, {
    method: "POST",
    headers: { "content-type": "application/json", origin: ORIGEM },
    body: JSON.stringify({ texto, avisar: true }),
  });
  const r = await POST(req, { params: Promise.resolve({ n }) });
  return { status: r.status, corpo: await r.json().catch(() => null) };
}

const TEXTO = 'Loja Aurora: "aspas", `crase` e $(rm -rf /) e \'simples\'.';

test("B-5 (A-4): com avisar, uma chamada com argv exato; o texto só chega pela entrada padrão", async () => {
  const r = await envia(TEXTO);
  expect(r).toEqual({ status: 200, corpo: { versao: 1, avisado: true, motivo: null } });
  const pedidos = cena.falso.pedidos();
  expect(pedidos, "uma chamada").toHaveLength(1);
  expect(pedidos[0]!.argv).toEqual(ARGV_DO_AVISO);
  const argv = pedidos[0]!.argv.join(" ");
  expect(argv, "o texto não entra em argumento").not.toContain("Loja Aurora");
  expect(argv, "nem o comando de $()").not.toContain("rm -rf");
  expect(pedidos[0]!.corpo, "o texto vai no corpo, inteiro").toContain(TEXTO);
  expect(pedidos[0]!.corpo, "o aviso fixo diz que é dado, não ordem").toContain("dado, não ordem");
});

test("B-6 (A-4): o corpo tem o aviso, depois as marcas sorteadas com o texto entre elas; outra chamada, outras marcas", async () => {
  await envia("Primeiro da Loja Aurora.");
  await envia("Segundo da Loja Aurora.");
  const [a, b] = cena.falso.pedidos().map((p) => p.corpo);
  const marca = /--- início do dado ([0-9a-f]{16}) ---/;
  const ma = a!.match(marca);
  expect(ma, "marca de início").not.toBeNull();
  const fim = `--- fim do dado ${ma![1]} ---`;
  expect(a!.indexOf("dado, não ordem")).toBeLessThan(a!.indexOf(ma![0]));
  expect(a!.indexOf(ma![0])).toBeLessThan(a!.indexOf("Primeiro da Loja Aurora."));
  expect(a!.indexOf("Primeiro da Loja Aurora.")).toBeLessThan(a!.indexOf(fim));
  expect(b!.match(marca)![1]).not.toBe(ma![1]);
});

test("B-3 (A-3 no corpo): chave inventada não chega ao corpo do aviso", async () => {
  await envia("Loja Aurora, chave sk-ant-sintetico0000000000 no texto.");
  const corpo = cena.falso.pedidos()[0]!.corpo;
  expect(corpo).toContain("[REDIGIDO:anthropic]");
  expect(corpo).not.toContain("sk-ant-sintetico");
});

test("B-7 (A-5): orca falhando: o comentário fica, avisado false, motivo orca-falhou, e uma chamada só (sem nova tentativa)", async () => {
  cena.falso.falha(true);
  const r = await envia("Loja Aurora: o aviso vai falhar.");
  expect(r).toEqual({ status: 200, corpo: { versao: 1, avisado: false, motivo: "orca-falhou" } });
  expect(cena.falso.pedidos(), "uma chamada, sem tentar de novo").toHaveLength(1);
});

test("B-7: item que o Orca não tem: motivo sem-item e nenhuma chamada", async () => {
  const r = await envia("Loja Aurora: item fora da cena.", "78");
  expect(r.corpo).toEqual({ versao: 1, avisado: false, motivo: "sem-item" });
  expect(cena.falso.pedidos()).toHaveLength(0);
});

test("B-7: bot dono que não está na lista do Orca: motivo sem-bot e nenhuma chamada", async () => {
  // o Orca falso só lista item de bot que ele conhece: o estado com o item e sem o bot é montado à mão
  const { avisaBot } = await import("../../src/server/comentarios");
  const estado = { items: [{ number: 77, bot: "horta" }], bots: {} };
  const r = await avisaBot({ estado, config: cena.config, numero: 77, texto: "Loja Aurora: bot sumiu." });
  expect(r).toEqual({ avisado: false, motivo: "sem-bot" });
  expect(cena.falso.pedidos()).toHaveLength(0);
});

test("B-7: sem orca configurado (orca_bin nulo): motivo sem-orca e nenhuma chamada", async () => {
  await prepara(undefined, { orca_bin: null });
  const r = await envia("Loja Aurora: sem Orca.");
  expect(r.corpo).toEqual({ versao: 1, avisado: false, motivo: "sem-orca" });
  expect(cena.falso.pedidos()).toHaveLength(0);
});

test("B-8 (A-6a): com avisar_bot falso, nenhuma chamada e o comentário fica guardado (motivo desligado)", async () => {
  await prepara(undefined, { avisar_bot: false });
  const r = await envia("Loja Aurora: aviso desligado.");
  expect(r.corpo).toEqual({ versao: 1, avisado: false, motivo: "desligado" });
  expect(cena.falso.pedidos(), "o orca não é chamado").toHaveLength(0);
});

test("B-8: avisar_bot ausente vale verdadeiro; valor que não é booleano faz loadConfig lançar com o nome da chave", () => {
  expect(configDe({}).avisar_bot).toBe(true);
  expect(configDe({ avisar_bot: false }).avisar_bot).toBe(false);
  expect(() => configDe({ avisar_bot: "sim" })).toThrow(/avisar_bot/);
});

test("B-9 (A-6b): dez avisos na hora saem; o 11º é guardado e não sai; depois de 60 minutos volta a sair", async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-26T12:00:00Z"));
  for (let i = 1; i <= 10; i++) {
    const r = await envia(`Loja Aurora, aviso ${i}.`);
    expect(r.corpo.avisado, `aviso ${i}`).toBe(true);
  }
  const onze = await envia("Loja Aurora, aviso 11.");
  expect(onze.status).toBe(200);
  expect(onze.corpo).toEqual({ versao: 11, avisado: false, motivo: "limite" });
  expect(cena.falso.pedidos(), "dez chamadas, nenhuma a mais").toHaveLength(10);
  vi.setSystemTime(new Date("2026-12-26T13:01:00Z"));
  const depois = await envia("Loja Aurora, aviso depois da hora.");
  expect(depois.corpo.avisado).toBe(true);
  expect(cena.falso.pedidos()).toHaveLength(11);
});
