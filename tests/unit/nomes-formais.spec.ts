import { appendFileSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, test, vi } from "vitest";
import { lerRegistro } from "../../src/server/agile/registro";
import { itensDaPagina, readOrca } from "../../src/server/adapters/orca";
import { chmodSync } from "node:fs";

afterEach(() => vi.unstubAllEnvs());

test("nome formal é lido, atualiza sem reler a página seguinte e null desfaz", () => {
  const dir = mkdtempSync(join(tmpdir(), "nomes-formais-"));
  const arquivo = join(dir, "factory.jsonl");
  writeFileSync(arquivo, JSON.stringify({ tipo: "historia", numero: 232, epico: null, pontos: null }) + "\n");
  vi.stubEnv("OBS_AGILE", dir);
  appendFileSync(arquivo, JSON.stringify({ tipo: "historia", numero: 232, nome: "OBS-232 Nome aprovado", de: "Título Orca" }) + "\n");
  expect(lerRegistro().historias.get(232)?.nome).toBe("OBS-232 Nome aprovado");
  appendFileSync(arquivo, JSON.stringify({ tipo: "historia", numero: 232, nome: null, de: "Título Orca" }) + "\n");
  expect(lerRegistro().historias.get(232)?.nome).toBeNull();
});

test("linha formal sem de é ilegível e não altera história", () => {
  const dir = mkdtempSync(join(tmpdir(), "nomes-formais-"));
  writeFileSync(join(dir, "factory.jsonl"), JSON.stringify({ tipo: "historia", numero: 232, nome: "OBS-232 Nome" }) + "\n");
  vi.stubEnv("OBS_AGILE", dir);
  const r = lerRegistro();
  expect(r.historias.has(232)).toBe(false);
  expect(r.avisos).toEqual([{ tipo: "linha-ilegivel", n: 1 }]);
});

test.each(["", "   "]) ("nome %j é ilegível e invalida nome formal anterior", (nome) => {
  const dir = mkdtempSync(join(tmpdir(), "nomes-formais-"));
  const arquivo = join(dir, "factory.jsonl");
  writeFileSync(arquivo, [
    JSON.stringify({ tipo: "epico", chave: "EP-1", factory: "f", nome: "Epic" }),
    JSON.stringify({ tipo: "epico", chave: "EP-2", factory: "f", nome: "Outro" }),
    JSON.stringify({ tipo: "historia", numero: 232, epico: "EP-1", pontos: 5, origem: "estimado" }),
    JSON.stringify({ tipo: "historia", numero: 232, nome: "Formal", de: "Orca" }),
    JSON.stringify({ tipo: "historia", numero: 232, nome, de: "Orca", epico: "EP-2", pontos: 8, origem: "estimado" }),
  ].join("\n") + "\n");
  vi.stubEnv("OBS_AGILE", dir);
  const r = lerRegistro();
  expect(r.historias.get(232)).toMatchObject({ epico: "EP-1", pontos: { valor: 5 }, nome: null });
  expect(r.avisos).toEqual([{ tipo: "linha-ilegivel", n: 1 }]);
});

test("reversão nome null não exige de", () => {
  const dir = mkdtempSync(join(tmpdir(), "nomes-formais-"));
  const arquivo = join(dir, "factory.jsonl");
  writeFileSync(arquivo, JSON.stringify({ tipo: "historia", numero: 232, nome: "Formal", de: "Orca" }) + "\n");
  vi.stubEnv("OBS_AGILE", dir);
  appendFileSync(arquivo, JSON.stringify({ tipo: "historia", numero: 232, nome: null }) + "\n");
  expect(lerRegistro().historias.get(232)?.nome).toBeNull();
});


test("leitura leve e completa aplicam registro recente, espaços normalizados e despachos", async () => {
  const dir = mkdtempSync(join(tmpdir(), "nomes-formais-orca-"));
  const arquivo = join(dir, "factory.jsonl");
  const dados = join(dir, "items.json");
  const bin = join(dir, "orca-falso");
  const item = { uid: "u232", number: 232, title: "Título   Orca", description: null, status: "planned", createdAt: 10, updatedAt: 20, links: [
    { kind: "dispatch", ref: "d232", title: "Título Orca" },
    { kind: "dispatch", ref: "d233", title: "Despacho próprio" },
  ] };
  writeFileSync(dados, JSON.stringify([item]));
  writeFileSync(bin, `#!/usr/bin/env node\nconst fs=require('fs'); const a=process.argv.slice(2); let result={}; if(a[0]==='bot'&&a[1]==='list') result={bots:[{id:'b',name:'bot-a'}]}; else if(a[0]==='bot'&&a[1]==='chats') result={chats:[]}; else if(a[0]==='worktree') result={worktrees:[]}; else if(a[0]==='bot'&&a[1]==='item') result={items:JSON.parse(fs.readFileSync(${JSON.stringify(dados)},'utf8'))}; console.log(JSON.stringify({ok:true,result}));\n`);
  chmodSync(bin, 0o755);
  writeFileSync(arquivo, "");
  vi.stubEnv("OBS_AGILE", dir);
  const initialLight = await itensDaPagina(bin, "bot-a");
  expect(initialLight[0].title).toBe("Título   Orca");
  appendFileSync(arquivo, JSON.stringify({ tipo: "historia", numero: 232, nome: "OBS-232 Formal", de: "Título Orca" }) + "\n");
  expect((await itensDaPagina(bin, "bot-a"))[0]).toMatchObject({ title: "OBS-232 Formal", dispatches: [{ title: "OBS-232 Formal" }, { title: "Despacho próprio" }] });
  const completa = await readOrca(bin);
  expect(completa.items?.[0]).toMatchObject({ title: "OBS-232 Formal", dispatches: [{ title: "OBS-232 Formal" }, { title: "Despacho próprio" }] });
  const alterado = { ...item, title: "Título atualizado Orca", links: item.links };
  writeFileSync(dados, JSON.stringify([alterado]));
  expect((await itensDaPagina(bin, "bot-a"))[0].title).toBe("Título atualizado Orca");
});
