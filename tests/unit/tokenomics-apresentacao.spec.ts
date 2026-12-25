// Tokenomics, folha tokenomics-apresentacao (tarefa 293, parte 5): o arquivo HTML que o botão baixa. Funções puras, sem navegador.
// Dados INVENTADOS ("Loja Aurora", "Oficina Norte"). Cada número esperado tem a conta escrita ao lado.
// Forma da entrada (EntradaApresentacao): o ENTRADA abaixo é o contrato do tipo; o gerador precisa aceitá-la como está.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { geraApresentacao, nomeDoArquivo, type EntradaApresentacao } from "../../src/lib/apresentacao";

const RAIZ = join(__dirname, "..", "..");
const ler = (p: string) => readFileSync(join(RAIZ, p), "utf8");
const conta = (html: string, trecho: string) => html.split(trecho).length - 1;

// Tokens de cor (valores inventados): o gerador os copia para o arquivo, nunca escreve cor própria.
const TOKENS = { paper: "#fbf8f2", ink: "#1d1a16", muted: "#5b5447", team: "#a5492a", fact: "#1f6b5e", me: "#8a6a00", line: "#d8d0c2", fora: "#4d4884" };
const CORES = { claro: TOKENS, escuro: { ...TOKENS, paper: "#17130f", ink: "#f3ece0" } };

// Nove dias com agente: 4, 2, 6, 8, 3, 5, 7, 1, 9. Ordenados: 1 2 3 4 5 6 7 8 9; mediana = 5 (quinto valor), n = 9.
const DIAS = [
  { dia: "2026-03-08", agente: 4, relogio: 6 },
  { dia: "2026-03-09", agente: 2, relogio: 5 },
  { dia: "2026-03-10", agente: 6, relogio: 9 },
  { dia: "2026-03-11", agente: 8, relogio: 10 },
  { dia: "2026-03-12", agente: 3, relogio: 4 },
  { dia: "2026-03-13", agente: 5, relogio: 7 },
  { dia: "2026-03-14", agente: 7, relogio: 9 },
  { dia: "2026-03-15", agente: 1, relogio: 2 },
  { dia: "2026-03-16", agente: 9, relogio: 12 },
];

const ENTRADA: EntradaApresentacao = {
  geradoEm: "2026-03-14T20:45:00-03:00",
  de: "2026-03-08",
  ate: "2026-03-14",
  periodo: "semana",
  factory: "Loja Aurora",
  tema: "claro",
  tokens: CORES,
  total: 30,
  // soma das três: 20 + 6 + 4 = 30 h
  tres: { agentes: 20, bots: 6, aberto: 4 },
  // 120 = 45 + 75 (bots + factories); 75 = 50 + 25 (Loja Aurora + Oficina Norte); 60 ligado às tarefas
  custo: { total: 120, bots: 45, factorias: 75, ligado: 60, tarefas: 4 },
  factorias: [
    { nome: "Loja Aurora", horas: 14, custo: 50, tarefas: 3 },
    { nome: "Oficina Norte", horas: null, custo: null, tarefas: 0 },
  ],
  bots: { horas: 6, custo: 45 },
  dias: DIAS,
  // sem horas por hora do dia: o slide tem de dizer "sem dado"
  horaDoDia: null,
  equipe: [
    { pessoas: 3, provavel: 6, faixa: [2, 12] },
    { pessoas: 8, provavel: 4, faixa: [1, 9] },
    { pessoas: 20, provavel: 2, faixa: [1, 4] },
  ],
};

describe("TP-U1 (B-3, B-5): os números e a sequência de slides vêm da entrada", () => {
  test("dez slides em português e dez em inglês; 30 h sai como 30,0 h e como 30.0 h", () => {
    const html = geraApresentacao(ENTRADA, { orientacao: "deitado" });
    expect(conta(html, '<section class="slide" data-l="pt"')).toBe(10);
    expect(conta(html, '<section class="slide" data-l="en"')).toBe(10);
    expect(html).toContain("30,0 h");
    expect(html).toContain("30.0 h");
  });
});

describe("TP-U2 (B-6): dado que não existe é 'sem dado', nunca zero", () => {
  test("hora do dia nula e factory sem horas: aparece 'sem dado' e nenhum 0,0 h", () => {
    const html = geraApresentacao(ENTRADA, { orientacao: "deitado" });
    expect(html).toContain("sem dado");
    // 30,0 h tem "0,0 h" dentro; por isso o lookbehind pede que não venha dígito nem vírgula antes
    expect(html).not.toMatch(/(?<![\d,])0,0 h/);
    expect(html).not.toMatch(/(?<![\d.])0\.0 h/);
  });
});

describe("TP-U3 (B-7): mediana com p90 e p99 só a partir de dez casos", () => {
  test("n = 9: mediana 5,0 h e sem p90 nem p99; n = 10: aparecem p90 e p99", () => {
    const com9 = geraApresentacao(ENTRADA, { orientacao: "deitado" });
    expect(com9).toContain("5,0 h");
    expect(com9).not.toContain("p90");
    expect(com9).not.toContain("p99");
    // dez dias: 1, 2, 3, 4, 5, 6, 7, 8, 9, 10 (n = 10), o p90 interpola entre o 9 e o 10
    const com10 = geraApresentacao({ ...ENTRADA, dias: [...DIAS, { dia: "2026-03-17", agente: 10, relogio: 13 }] }, { orientacao: "deitado" });
    expect(com10).toContain("p90");
    expect(com10).toContain("p99");
  });
});

describe("TP-U4 (B-8): comparação com equipes sai marcada enquanto a tarefa 295 não está aceita", () => {
  test("os três slides de equipe (3, 8 e 20 pessoas) trazem 'conta em revisão'", () => {
    const html = geraApresentacao(ENTRADA, { orientacao: "deitado" });
    expect(conta(html, "conta em revisão")).toBeGreaterThanOrEqual(3);
  });
});

describe("TP-U5 (B-4): o arquivo não faz pedido para fora nem carrega nada de rede", () => {
  test("sem link http, sem fetch, sem link externo, sem script com src, sem url() nem @import", () => {
    const html = geraApresentacao(ENTRADA, { orientacao: "em-pe" });
    expect(html).not.toMatch(/https?:\/\//);
    expect(html).not.toMatch(/fetch\(|XMLHttpRequest|<link\b|@import|<script[^>]*\ssrc=|url\(|<iframe|<img\b/);
  });
});

describe("TP-U6 (B-4): texto de dado entra escapado", () => {
  test("um nome de factory com marcação vira texto, não tag", () => {
    const html = geraApresentacao({ ...ENTRADA, factorias: [{ nome: "<img src=x onerror=alert(1)>", horas: 1, custo: 1, tarefas: 1 }] }, { orientacao: "deitado" });
    expect(html).toContain("&lt;img src=x onerror=alert(1)&gt;");
    expect(html).not.toContain("<img src=x");
  });
});

describe("TP-U7 (B-13): nome do arquivo pela data de São Paulo", () => {
  test("deitado e em pé; 01:30 UTC do dia 15 é 22:30 do dia 14 em São Paulo", () => {
    expect(nomeDoArquivo("2026-03-14T20:45:00-03:00", "deitado")).toBe("tokenomics-2026-03-14-deitado.html");
    expect(nomeDoArquivo("2026-03-15T01:30:00Z", "em-pe")).toBe("tokenomics-2026-03-14-em-pe.html");
  });
});

describe("TP-U8 (B-12): o arquivo só usa as cores que a entrada traz", () => {
  test("todo literal hexadecimal do HTML é um dos tokens; nada de rgb()", () => {
    const html = geraApresentacao(ENTRADA, { orientacao: "deitado" });
    const permitidas = new Set([...Object.values(CORES.claro), ...Object.values(CORES.escuro)].map((c) => c.toLowerCase()));
    const usadas = html.match(/#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b/g) ?? [];
    expect(usadas.length).toBeGreaterThan(0);
    for (const cor of usadas) expect(permitidas.has(cor.toLowerCase()), cor).toBe(true);
    expect(html).not.toMatch(/rgba?\(/);
  });
});

describe("TP-U9 (B-11): nasce no tema da entrada e no idioma pt", () => {
  test("tema escuro vira data-tema escuro; o documento declara pt-BR", () => {
    const html = geraApresentacao({ ...ENTRADA, tema: "escuro" }, { orientacao: "deitado" });
    expect(html).toContain('data-tema="escuro"');
    expect(html).toContain('lang="pt-BR"');
  });
});

describe("TP-U10 (B-5): capa e rodapé com a data de geração e a palavra estimativa", () => {
  test("14/03/2026 aparece na capa e no rodapé; estimativa vem com a palavra", () => {
    const html = geraApresentacao(ENTRADA, { orientacao: "deitado" });
    expect(conta(html, "14/03/2026")).toBeGreaterThanOrEqual(2);
    expect(html).toContain("estimativa");
    expect(html).toContain("Loja Aurora");
  });
});

describe("TP-U11 (B-12, B-4): o código das telas não tem cor literal nem innerHTML", () => {
  test("src/lib, o componente e o css da apresentação: sem hex, sem rgb(), sem innerHTML, sem exec", () => {
    for (const f of ["src/lib/apresentacao.ts", "src/components/tokenomics/apresentacao.tsx", "src/components/tokenomics/apresentacao.css"]) {
      const s = ler(f);
      expect(s, f).not.toMatch(/#[0-9a-fA-F]{3,8}\b|rgba?\(/);
      expect(s, f).not.toMatch(/innerHTML|dangerouslySetInnerHTML/);
      expect(s, f).not.toMatch(/(?<![.\w])exec(Sync)?\(/);
    }
  });
});

describe("TP-U12 (B-10): cada formato tem o tamanho fixo da orientação", () => {
  test("deitado 1920 × 1080; em pé 1080 × 1920; a orientação vai no html", () => {
    const deitado = geraApresentacao(ENTRADA, { orientacao: "deitado" });
    expect(deitado).toContain('data-orient="deitado"');
    expect(deitado).toContain("--W:1920px");
    expect(deitado).toContain("--H:1080px");
    const em = geraApresentacao(ENTRADA, { orientacao: "em-pe" });
    expect(em).toContain('data-orient="em-pe"');
    expect(em).toContain("--W:1080px");
    expect(em).toContain("--H:1920px");
  });
});
