// Ao vivo, parte 3 (folha ao-vivo-base): funções puras da pílula, a escolha de tempo, os textos e as regras do CSS.
// Cada número abaixo vem de uma conta escrita aqui. Sem navegador: isso fica no e2e (tests/e2e/ao-vivo-base.spec.ts).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";
import { estadoDaPilula, intervaloEfetivo, TEMPOS_ATUALIZAR_S, tempoDoAtualizar } from "../../src/components/data";

const REPO = fileURLToPath(new URL("../../", import.meta.url));
const AGORA = Date.parse("2027-01-02T12:00:00.000Z");

// entrada base: sem pausa, navegador online, sem falha, dado de agora, pedido que chegou há pouco
const base = { pausada: false, online: true, falhas: 0, dadosMs: AGORA, pedidoDesdeMs: AGORA, agora: AGORA };

describe("pílula: os sete estados (F45 item 3)", () => {
  test("vivo: sem pedido no ar há mais de 600 ms", () => {
    // 600 ms é o limite: exatamente 600 ms ainda é "vivo"
    expect(estadoDaPilula({ ...base, pedidoDesdeMs: AGORA - 600 })).toBe("vivo");
  });
  test("buscando: pedido no ar há 601 ms ou mais", () => {
    expect(estadoDaPilula({ ...base, pedidoDesdeMs: AGORA - 601 })).toBe("buscando");
  });
  test("pausado: vale com ou sem falha, e vence a conexão caída", () => {
    expect(estadoDaPilula({ ...base, pausada: true })).toBe("pausado");
    expect(estadoDaPilula({ ...base, pausada: true, online: false, falhas: 3 })).toBe("pausado");
  });
  test("sem conexão: navegador offline, sem pausa", () => {
    expect(estadoDaPilula({ ...base, online: false })).toBe("sem-conexao");
  });
  test("recente: primeira falha e número com 29,9 s", () => {
    // 29_900 ms: menos de 30 s, uma falha só
    expect(estadoDaPilula({ ...base, falhas: 1, dadosMs: AGORA - 29_900 })).toBe("recente");
  });
  test("parado: primeira falha com número de 30 s, ou duas falhas", () => {
    // 30_000 ms: o limite de 30 s já é "parado"
    expect(estadoDaPilula({ ...base, falhas: 1, dadosMs: AGORA - 30_000 })).toBe("parado");
    expect(estadoDaPilula({ ...base, falhas: 2, dadosMs: AGORA - 1_000 })).toBe("parado");
  });
  test("velho: falha e número com 60 s; 59,999 s ainda é parado", () => {
    expect(estadoDaPilula({ ...base, falhas: 1, dadosMs: AGORA - 60_000 })).toBe("velho");
    expect(estadoDaPilula({ ...base, falhas: 1, dadosMs: AGORA - 59_999 })).toBe("parado");
  });
  test("sem falha, número velho não vira velho: a calmaria do servidor não é falha", () => {
    // o servidor só manda hora quando algo muda; 5 min sem mudança com conexão boa é "vivo"
    expect(estadoDaPilula({ ...base, dadosMs: AGORA - 300_000 })).toBe("vivo");
  });
  test("sem hora dos números, a falha não cai em velho (sem como provar a idade)", () => {
    expect(estadoDaPilula({ ...base, falhas: 1, dadosMs: null })).toBe("recente");
  });
});

describe("tempos de atualizar (R-8, A-5)", () => {
  test("são seis, em segundos, nesta ordem", () => {
    expect([...TEMPOS_ATUALIZAR_S]).toEqual([2, 5, 15, 30, 60, 300]);
  });
  test("valor guardado dentro da lista vale; fora dela, ou vazio, conta como 2 s", () => {
    expect(tempoDoAtualizar("30")).toBe(30);
    expect(tempoDoAtualizar("300")).toBe(300);
    expect(tempoDoAtualizar("7")).toBe(2);
    expect(tempoDoAtualizar("-5")).toBe(2);
    expect(tempoDoAtualizar("abc")).toBe(2);
    expect(tempoDoAtualizar(null)).toBe(2);
  });
  test("o intervalo é o maior entre o mínimo da tela e o tempo escolhido", () => {
    // 2 s escolhidos e mínimo de 5 s: vale 5 s
    expect(intervaloEfetivo(5_000, 2)).toBe(5_000);
    // 30 s escolhidos e mínimo de 2 s: vale 30 s
    expect(intervaloEfetivo(2_000, 30)).toBe(30_000);
    // 60 s escolhidos e mínimo de 60 s: vale 60 s (o empate não muda nada)
    expect(intervaloEfetivo(60_000, 60)).toBe(60_000);
  });
});

describe("textos e CSS (regras de convenção)", () => {
  const ler = (p: string) => readFileSync(join(REPO, p), "utf8");

  test("src/i18n/ao-vivo.json: cada texto tem espanhol e inglês, com os mesmos {lugares} da chave em português", () => {
    const tabela = JSON.parse(ler("src/i18n/ao-vivo.json")) as Record<string, string[]>;
    const chaves = Object.keys(tabela);
    // ao menos as cinco frases de F45 item 8 e a de "Tentar de novo" estão presentes
    expect(chaves.length).toBeGreaterThanOrEqual(6);
    for (const chave of chaves) {
      const v = tabela[chave]!;
      // a chave é o português; o valor é [espanhol, inglês]
      expect(v, chave).toHaveLength(2);
      for (const txt of v) expect(txt.trim().length, chave).toBeGreaterThan(0);
      const lugares = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(",");
      expect(lugares(v[0]!), chave).toBe(lugares(chave));
      expect(lugares(v[1]!), chave).toBe(lugares(chave));
    }
  });

  test("ao-vivo.css: pausa de movimento pela regra única do html[data-pausado]", () => {
    const css = ler("src/components/ao-vivo.css");
    expect(css).toContain("html[data-pausado] :is(*, *::before, *::after) { animation-play-state: paused !important; }");
  });

  test("ao-vivo.css: com menos movimento pedido, o anel para e o arco fica parado", () => {
    const css = ler("src/components/ao-vivo.css");
    const bloco = css.slice(css.indexOf("@media (prefers-reduced-motion: reduce)"));
    expect(bloco).toContain(".ao-sinal .anel-v { animation: none;");
    expect(bloco).toContain(".ao-sinal svg.arco { animation: none; }");
  });

  test("ao-vivo.css: sem cor de situação; a única cor de situação é a do velho (60 s), e só nele", () => {
    const css = ler("src/components/ao-vivo.css");
    // espera-t é o laranja de "espera": aparece uma vez, na regra do estado velho
    const ocorrencias = css.split("var(--espera-t)").length - 1;
    expect(ocorrencias).toBe(1);
    expect(css).toMatch(/\[data-estado="velho"\] :is\(\.ao-texto, \.ao-sinal\) \{ color: var\(--espera-t\); \}/);
    for (const cor of ["--vermelho", "--erro", "--sucesso", "--ok", "--danger"]) expect(css).not.toContain(cor);
  });
});
