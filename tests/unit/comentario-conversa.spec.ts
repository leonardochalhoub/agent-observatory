// A história da tarefa (historia()) com os comentários do painel: entram como fala do dono, na ordem do tempo, e contam em comentarios e doDono.
// Tarefa 77 do mundo sintético de conversas-fixture; comentários de texto inventado ("Loja Aurora").
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { quando } from "./conversas-fixture";
import { cenaDoComentario } from "./comentario-orca-falso";

type Cena = Awaited<ReturnType<typeof cenaDoComentario>>;
let cena: Cena;

beforeEach(async () => {
  cena = await cenaDoComentario();
});
afterEach(() => vi.unstubAllEnvs());

async function historia() {
  const mod: any = await import("../../src/server/agile/conversas").catch(() => ({}));
  expect(typeof mod.historia, "src/server/agile/conversas.ts exporta historia").toBe("function");
  return mod.historia(cena.db, 77);
}
/** Linhas do painel no formato que o painel grava (B-1 da folha de servidor). */
function painel(...linhas: Record<string, unknown>[]) {
  writeFileSync(join(cena.agile, "painel.jsonl"), linhas.map((l, i) => JSON.stringify({ v: 1, id: `p${i}`, quem: "dono", tipo: "comentario", ...l }) + "\n").join(""));
}
const comentarios = (h: any) => h.conversa.acontecimentos.filter((a: any) => a.tipo === "comentario");

test("R-4 (B-4): o comentário do painel entra depois do comentário do Orca que é anterior, como fala do dono, e conta em comentarios e doDono", async () => {
  painel({ tarefa: 77, texto: "Resposta do dono da Loja Aurora.", em: quando(77002), avisar: false });
  const h = await historia();
  expect(h.conversa.comentarios, "os 1 do Orca mais o do painel").toBe(2);
  expect(h.conversa.doDono, "o do painel é do dono").toBe(1);
  const cs = comentarios(h);
  expect(cs.map((c: any) => c.texto)).toEqual(["comentário 1 da 77", "Resposta do dono da Loja Aurora."]);
  expect(cs.at(-1)).toMatchObject({ autor: { tipo: "dono", nome: null }, em: quando(77002), perguntas: [], responde: null, imagens: 0 });
});

test("R-4 (B-4): a hora manda: um comentário do painel anterior ao do Orca entra antes dele; a ordem do Orca não muda", async () => {
  painel({ tarefa: 77, texto: "Antes da Loja Aurora responder.", em: quando(77000), avisar: false });
  const h = await historia();
  expect(comentarios(h).map((c: any) => c.texto)).toEqual(["Antes da Loja Aurora responder.", "comentário 1 da 77"]);
  expect(h.conversa.acontecimentos.filter((a: any) => a.tipo !== "comentario" && a.tipo !== "mudanca").map((a: any) => a.tipo)).toEqual(["criada"]);
});

test("R-4 (B-4): linha do painel de outra tarefa, sem texto ou com hora ruim não entra e não quebra a conversa", async () => {
  painel(
    { tarefa: 78, texto: "Da outra tarefa.", em: quando(77002), avisar: false },
    { tarefa: 77, texto: "", em: quando(77003), avisar: false },
    { tarefa: 77, texto: "Hora ruim.", em: "não é hora", avisar: false },
    { tarefa: 77, texto: "Esta entra.", em: quando(77004), avisar: false },
  );
  const h = await historia();
  expect(comentarios(h).map((c: any) => c.texto)).toEqual(["comentário 1 da 77", "Esta entra."]);
  expect(h.conversa.doDono).toBe(1);
});
