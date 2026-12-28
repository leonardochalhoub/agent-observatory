// r1-vigia: ligando, modelo, contas do cartão e histórico do Vigia. Dados inventados (Loja Aurora); pasta temporária por teste.
import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, test } from "vitest";
import { estadoDoOlho } from "../../src/lib/vigia";
import { leVigia } from "../../src/server/vigia";
import { leHistorico } from "../../src/server/vigia-historico";

const agora = new Date("2026-01-10T15:00:00.000Z");
const em = (ms: number) => new Date(agora.getTime() + ms).toISOString();
let pasta: string;
beforeEach(() => void (pasta = mkdtempSync(join(tmpdir(), "vigia-historico-"))));
afterEach(() => rmSync(pasta, { recursive: true, force: true }));
const escreve = (nome: string, texto: string) => writeFileSync(join(pasta, nome), texto);
const linhas = (nome: string, ...l: unknown[]) => escreve(nome, l.map((x) => (typeof x === "string" ? x : JSON.stringify(x))).join("\n") + "\n");
const liga = (desde: string, ligado = true) => escreve("ligado.json", JSON.stringify({ ligado, desde }));

test("B-2: ligando até 60 s sem batida; 60,001 s é sem sinal; batida fresca e desligado não são ligando", () => {
  liga(em(-60_000));
  expect(estadoDoOlho(leVigia(agora, pasta))).toBe("ligando");
  expect(estadoDoOlho(leVigia(new Date(agora.getTime() + 1), pasta))).toBe("sem-sinal");
  escreve("estado.json", JSON.stringify({ estado: "olhando", batida: em(0) }));
  expect(estadoDoOlho(leVigia(agora, pasta))).toBe("olhando");
  liga(em(0), false);
  expect(estadoDoOlho(leVigia(agora, pasta))).toBe("desligado");
});

test("B-4, B-8: modelo e esforço da última chamada legível; contas de hoje em São Paulo", () => {
  linhas("chamadas.jsonl", { hora: "2026-01-09T12:00:00Z", modelo: "claude-antigo-1", nivel: "max", necessario: false }, { hora: em(-2000), modelo: "claude-haiku-9", nivel: "low", necessario: false }, { hora: em(-1000), modelo: null, necessario: true }, "{quebrada");
  linhas("historico.jsonl", { hora_ordem: em(-1000), efeito: "ajudou" }, { hora_ordem: em(-900), efeito: "fechada" });
  expect(leVigia(agora, pasta)).toMatchObject({ modelo: "claude-haiku-9", esforco: "low", analisesHoje: 2, pediramOrdem: 1, ordensHoje: 2, respondidas: 1 });
});

test("B-7: sem arquivo é null, nunca zero, e nada é criado", () => {
  expect(leVigia(agora, pasta)).toMatchObject({ modelo: null, esforco: null, analisesHoje: null, ordensHoje: null, propostas: null, custoTotal: null });
  expect(leHistorico(pasta)).toEqual({ acoes: null, analises: null, licoes: null, parados: null });
  expect(readdirSync(pasta)).toEqual([]);
});

test("B-6, B-7: quatro blocos, o mais novo primeiro, sem sessão nem comando, segredo redigido", () => {
  const falso = ["sk", "ant", "api03", "A".repeat(40)].join("-");
  linhas("historico.jsonl", { hora_ordem: em(-2000), tarefa: "12", sessao: "sessao-secreta", motivos: ["teste longo"], resposta: `chave ${falso}`, efeito: "ajudou" }, "{quebrada", { hora_ordem: em(-1000), tarefa: "13", motivos: [], resposta: "segui", efeito: "nada" });
  linhas("chamadas.jsonl", { hora: em(0), tarefa: 12, modelo: "claude-haiku-9", custo: 0.002, motivo: "repetido", necessario: false });
  linhas("parados.jsonl", { tipo: "tempo", ajudas: 1, de: 20, hora: em(0) });
  mkdirSync(join(pasta, "propostas"));
  escreve("propostas/testes.md", "# Loja Aurora\nRodar só o teste que falhou.\n");
  const d = leHistorico(pasta);
  expect(d.acoes!.map((a) => a.tarefa)).toEqual(["13", "12"]);
  expect(d.analises).toHaveLength(1);
  expect(d.parados).toHaveLength(1);
  expect(d.licoes![0]).toMatchObject({ causa: "testes" });
  expect(d.licoes![0]!.texto).toContain("Rodar só o teste que falhou.");
  expect(JSON.stringify(d)).not.toContain("sessao-secreta");
  expect(JSON.stringify(d)).not.toContain(falso);
  expect(leVigia(agora, pasta).propostas).toBe(1);
});
