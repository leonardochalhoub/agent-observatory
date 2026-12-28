// Tokenomics, folha 3 (24h): a conta das 24 horas, o título, as duas contas e o endereço com De e Até. Dados INVENTADOS
// ("Padaria Aurora", "Horta Vizinha"). Cada número esperado tem a conta ao lado, feita à mão.
import { describe, expect, it } from "vitest";
import { agentesNaHora, agoraSP, celulasDaLinha, contaDoTitulo, DESDE, decorridos, diasEntre, duasContas, faixa, minutosDoDia, semanasDe } from "@/components/tokenomics/horas24-conta";
import { doEndereco, paraEndereco } from "@/components/tokenomics/filtro";

// minutos de agente por hora: Padaria Aurora trabalha 30 min em cada hora de 21/12 a 24/12 (zero em 22/12 às 3h e 4h);
// Horta Vizinha, 20 min em cada hora, com as mesmas zeradas
const hora = (min: number, zeros: number[] = []) => Array.from({ length: 24 }, (_, h) => (zeros.includes(h) ? 0 : min));
const H = {
  padaria: { "2026-12-21": hora(30), "2026-12-22": hora(30, [3, 4]), "2026-12-23": hora(30), "2026-12-24": hora(30) },
  horta: { "2026-12-21": hora(20), "2026-12-22": hora(20, [3, 4]), "2026-12-23": hora(20), "2026-12-24": hora(20) },
};
// 24/12 às 12h20 em São Paulo (UTC-3) = 15:20Z
const AGORA_12H20 = agoraSP("2026-12-24T15:20:00Z");

describe("dias e semanas (B-2)", () => {
  it("TK24-U1: os dias do recorte, os dois incluídos; 6 meses agrupa em semanas de sete", () => {
    // 21/12 a 24/12: 21, 22, 23 e 24 = 4 dias
    expect(diasEntre("2026-12-21", "2026-12-24")).toEqual(["2026-12-21", "2026-12-22", "2026-12-23", "2026-12-24"]);
    // 9 dias: 7 + 2
    const nove = diasEntre("2026-12-16", "2026-12-24");
    expect(nove).toHaveLength(9);
    expect(semanasDe(nove).map((s) => s.length)).toEqual([7, 2]);
  });
});

describe("cor da célula (B-2)", () => {
  it("TK24-U2: 0 é vazio; 0 a 1 é nível 1; 1 a 3, 3 a 6, 6 a 12 e 12 ou mais são os níveis 2 a 5 (legenda 0 · 1 · 3 · 6 · 12+)", () => {
    expect([0, 0.5, 1, 2.9, 3, 5.9, 6, 11.9, 12].map(faixa)).toEqual([0, 1, 2, 2, 3, 3, 4, 4, 5]);
  });
});

describe("minutos por dia (B-2, D3)", () => {
  it("TK24-U3: dia antes de 12/12 é sem registro (nulo); dia sem chave é zero; a soma é de todas as factories quando a factory é vazia", () => {
    expect(DESDE).toBe("2026-12-12");
    expect(minutosDoDia(H, "", "2026-12-11")).toBeNull();
    // 22/12 às 3h e 4h: zeradas nas duas factories; às 5h, 30 + 20 = 50 min de agente
    const dia22 = minutosDoDia(H, "", "2026-12-22");
    expect(dia22?.[3]).toBe(0);
    expect(dia22?.[5]).toBe(50);
    // dia sem chave nenhuma: 24 zeros, não nulo (dia sem trabalho não sai da API)
    expect(minutosDoDia(H, "", "2026-12-20")).toEqual(Array(24).fill(0));
    // com uma factory: só a Padaria, 30 min na 5h
    expect(minutosDoDia(H, "padaria", "2026-12-22")?.[5]).toBe(30);
  });
});

describe("agora e as horas que passaram (B-1, B-3)", () => {
  it("TK24-U4: 12h20 em São Paulo: horas anteriores valem 60 min, a 12h vale 20, as seguintes valem 0", () => {
    expect(AGORA_12H20).toEqual({ dia: "2026-12-24", hora: 12, minuto: 20 });
    expect(decorridos({ dia: "2026-12-24", hora: 11 }, AGORA_12H20)).toBe(60);
    expect(decorridos({ dia: "2026-12-24", hora: 12 }, AGORA_12H20)).toBe(20);
    expect(decorridos({ dia: "2026-12-24", hora: 13 }, AGORA_12H20)).toBe(0);
    expect(decorridos({ dia: "2026-12-23", hora: 23 }, AGORA_12H20)).toBe(60);
    expect(decorridos({ dia: "2026-12-25", hora: 0 }, AGORA_12H20)).toBe(0);
  });

  it("TK24-U5: agentes na hora = minutos de agente ÷ minutos de relógio que já passaram; sem minuto passado, nulo e não zero", () => {
    // 90 min de agente numa hora de 60 min de relógio: 1,5 agente
    expect(agentesNaHora(90, 60)).toBe(1.5);
    // 12h20: 20 min de relógio, 10 min de agente: 0,5 agente
    expect(agentesNaHora(10, 20)).toBe(0.5);
    // hora que ainda não começou: não há média
    expect(agentesNaHora(0, 0)).toBeNull();
  });

  it("TK24-U6: a média de 6 meses é a média dos dias que já passaram aquela hora", () => {
    // 21/12 às 9h: 30 min; 22/12 às 9h: 90 min; média = (30 ÷ 60 + 90 ÷ 60) ÷ 2 = (0,5 + 1,5) ÷ 2 = 1,0
    const x = { padaria: { "2026-12-21": hora(0).map((v, h) => (h === 9 ? 30 : v)), "2026-12-22": hora(0).map((v, h) => (h === 9 ? 90 : v)) } };
    expect(celulasDaLinha(x, "", ["2026-12-21", "2026-12-22"], AGORA_12H20)[9]).toBe(1);
    // 24/12 às 13h ainda não passou: nenhum dia conta, a célula é nula
    expect(celulasDaLinha(H, "", ["2026-12-24"], AGORA_12H20)[13]).toBeNull();
  });
});

describe("o título (B-3)", () => {
  it("TK24-U7: horas que passaram, em fração de hora (regra do coordenador): 24/12 a 12h20 soma 12 horas inteiras mais 20/60 da hora das 12h", () => {
    // 21/12: 24 horas passaram e todas têm minuto de agente: n 24, m 24
    // 22/12: 24 passaram, 2 zeradas (3h e 4h): n 22, m 24
    // 23/12: 24 e 24
    // 24/12: 0h a 11h passaram inteiras (12 horas, todas com minuto); a hora das 12h tem 20 min passados e minuto de agente: 20 ÷ 60 = 0,333
    //   n = 12 + 0,333 = 12,333; m = 12,333
    // total: n 24 + 22 + 24 + 12,333 = 82,333; m 24 + 24 + 24 + 12,333 = 84,333 (no título, "82,3 de 84,3")
    const r = contaDoTitulo(H, "", diasEntre("2026-12-21", "2026-12-24"), AGORA_12H20);
    expect(r.n).toBeCloseTo(82.33, 2);
    expect(r.m).toBeCloseTo(84.33, 2);
  });

  it("TK24-U7b: antes de qualquer hora passar, o título diz 0 de 0 e a tela escreve 'nenhuma hora passou'", () => {
    expect(contaDoTitulo(H, "", ["2026-12-25"], AGORA_12H20)).toEqual({ n: 0, m: 0 });
  });

  it("TK24-U7c: o exemplo A-4 da SPEC: a semana de 21/12 (segunda) a 24/12 às 18h29, com dado cheio, dá '90,5 de 90,5'", () => {
    // dado cheio: 10 min de agente em toda hora dos quatro dias (todas as horas que passaram têm agente)
    const cheio = { padaria: Object.fromEntries(["2026-12-21", "2026-12-22", "2026-12-23", "2026-12-24"].map((d) => [d, hora(10)])) };
    // 21/12, 22/12 e 23/12: 24 horas cada = 72
    // 24/12: 0h a 17h passaram inteiras (18 horas) e a hora das 18h tem 29 min passados: 18 + 29 ÷ 60 = 18,483
    // m = n = 72 + 18,483 = 90,483; o título mostra uma casa: "90,5 de 90,5"
    const r = contaDoTitulo(cheio, "", diasEntre("2026-12-21", "2026-12-24"), agoraSP("2026-12-24T21:29:00Z"));
    expect(agoraSP("2026-12-24T21:29:00Z")).toEqual({ dia: "2026-12-24", hora: 18, minuto: 29 });
    expect(r.n).toBeCloseTo(90.48, 2);
    expect(r.m).toBeCloseTo(90.48, 2);
  });
});

describe("as duas contas (B-5)", () => {
  // linhas da API: a linha "todas" de cada dia traz a conversa aberta; a factory tem a sua linha só quando a API a manda
  const linhas = [
    { dia: "2026-12-21", factory: "todas", horasAbertas: 10 },
    { dia: "2026-12-22", factory: "todas", horasAbertas: 10 },
    { dia: "2026-12-23", factory: "todas", horasAbertas: 10 },
    { dia: "2026-12-24", factory: "todas", horasAbertas: 10 },
    { dia: "2026-12-22", factory: "padaria", horasAbertas: 4 },
  ];
  const dias = diasEntre("2026-12-21", "2026-12-24");

  it("TK24-U8: horas de agente são a soma das 24 horas (minutos ÷ 60); a conversa aberta soma as linhas 'todas' dos quatro dias: 40", () => {
    // padaria: 21 (24 × 30 = 720 min), 22 (22 × 30 = 660), 23 (720), 24 (720) = 2.820 min
    // horta: 21 (480), 22 (440), 23 (480), 24 (480) = 1.880 min
    // total 4.700 min ÷ 60 = 78,3 h
    const r = duasContas(linhas, H, "", dias);
    expect(r.agente).toBeCloseTo(78.33, 2);
    expect(r.aberta).toBe(40);
  });

  it("TK24-U8b: com uma factory, a conversa aberta é nula quando falta a linha de algum dia: não vira zero", () => {
    // padaria: 2.820 min ÷ 60 = 47 h; a linha da padaria só existe em 22/12, então a conversa aberta é nula
    const r = duasContas(linhas, H, "padaria", dias);
    expect(r.agente).toBe(47);
    expect(r.aberta).toBeNull();
  });
});

describe("o endereço com De e Até (B-8)", () => {
  const ids = ["padaria", "horta"];

  it("TK24-U9: periodo=intervalo com de e ate válidos vira a escolha; o endereço antigo, só com de e ate, também abre no intervalo", () => {
    expect(doEndereco("?periodo=intervalo&de=2026-12-21&ate=2026-12-24", ids)).toEqual({ p: "intervalo", f: "", t: null, de: "2026-12-21", ate: "2026-12-24" });
    expect(doEndereco("?de=2026-12-22&ate=2026-12-23", ids)).toEqual({ p: "intervalo", f: "", t: null, de: "2026-12-22", ate: "2026-12-23" });
  });

  it("TK24-U9b: data que não existe, ou de depois de ate, cai para Semana", () => {
    expect(doEndereco("?periodo=intervalo&de=2026-13-01&ate=2026-12-24", ids).p).toBe("semana");
    expect(doEndereco("?periodo=intervalo&de=2026-12-24&ate=2026-12-21", ids).p).toBe("semana");
  });

  it("TK24-U9c: a escolha volta ao endereço com periodo, de e ate; semana sai do endereço", () => {
    expect(paraEndereco({ p: "intervalo", f: "", t: null, de: "2026-12-21", ate: "2026-12-24" })).toBe("?periodo=intervalo&de=2026-12-21&ate=2026-12-24");
    expect(paraEndereco({ p: "semana", f: "", t: null })).toBe("");
  });
});
