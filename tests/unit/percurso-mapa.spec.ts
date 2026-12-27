// percurso-mapa: a situação da pergunta, o trajeto no mapa e o que o Fluxo desenha em cada situação. Dados inventados.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Fluxo } from "../../src/components/Fluxo";
import { situacaoDoMapa, trajeto, type PassoDaPergunta } from "../../src/lib/percurso";

const busca = vi.hoisted(() => ({ atual: {} as { data: unknown; falhou: boolean } }));
vi.mock("../../src/components/data", () => ({
  useBusca: () => ({ ...busca.atual, tentar: () => {}, certo: null }),
  useLiveCalmo: () => 0,
}));
vi.mock("../../src/components/FactoryNoTopo", () => ({
  usePeriodo: () => ({ escolha: "mes" }),
  pedidoDoPeriodo: () => "periodo=mes",
}));
vi.mock("../../src/components/Sigla", () => ({ useSiglas: () => ({}), Sigla: () => null }));

const IDS = ["pedido", "spec", "aprova", "plano", "implementa", "verifica", "evidencia", "pr", "release", "retorno"];
const ETAPAS = Object.fromEntries(IDS.map((id) => [id, { n: 0, parcial: false, itens: [] }]));

beforeEach(() => {
  busca.atual = { data: { etapas: ETAPAS }, falhou: false };
});

// 15:00 de São Paulo é 18:00 UTC; a resposta cai às 15:16:20 de São Paulo
const PASSOS: PassoDaPergunta[] = [
  { etapa: "pedido", marco: "pedido", hora: "2026-12-26T18:00:00.000Z" },
  { etapa: "plano", marco: "supervisor", hora: "2026-12-26T18:00:00.120Z" },
  { etapa: "implementa", marco: "worker", hora: "2026-12-26T18:00:00.430Z" },
];

type Situacao = "andando" | "respondida" | "parada";
const percurso = (situacao: Situacao) => ({
  passos: PASSOS,
  soTeste: true,
  situacao,
  respostaEm: situacao === "respondida" ? "2026-12-26T18:16:20.000Z" : null,
  chave: "percurso-mapa-1",
});
const html = (p?: ReturnType<typeof percurso>) => renderToStaticMarkup(createElement(Fluxo, p ? { percurso: p } : {}));

// as tags de abertura que contêm a marca (atributo ou classe)
const abertura = (h: string, marca: string) => h.match(new RegExp(`<[^>]*${marca}[^>]*>`))?.[0] ?? "";
const tagsComAnel = (h: string) => (h.match(/<[^>]+>/g) ?? []).filter((tag) => /class="[^"]*\banel\b/.test(tag));

describe("situacaoDoMapa", () => {
  const em = "2026-12-26T15:00:00-03:00";
  const semTempos = { supervisorMs: null, primeiroWorkerMs: null, respostaMs: null };

  it("em andamento é andando, com ou sem resposta medida", () => {
    expect(situacaoDoMapa({ em, estado: "em andamento", tempos: semTempos })).toBe("andando");
    expect(situacaoDoMapa({ em, estado: "em andamento", tempos: { supervisorMs: 120, primeiroWorkerMs: 430, respostaMs: 980 } })).toBe("andando");
  });

  it("concluido com respostaMs numérico é respondida; zero também é numérico", () => {
    expect(situacaoDoMapa({ em, estado: "concluido", tempos: { ...semTempos, respostaMs: 980_000 } })).toBe("respondida");
    expect(situacaoDoMapa({ em, estado: "concluido", tempos: { ...semTempos, respostaMs: 0 } })).toBe("respondida");
  });

  it("concluido sem respostaMs é parada", () => {
    expect(situacaoDoMapa({ em, estado: "concluido", tempos: { supervisorMs: 120, primeiroWorkerMs: 430, respostaMs: null } })).toBe("parada");
  });

  it("outro estado, como ocupado, é parada mesmo com respostaMs", () => {
    expect(situacaoDoMapa({ em, estado: "ocupado", tempos: { ...semTempos, respostaMs: 980_000 } })).toBe("parada");
  });
});

// trechos com junção exata: o ponto final de um é o inicial do seguinte
const LINHAS = [
  { de: "pedido", ate: "spec", pontos: "10,10 20,10 20,20" },
  { de: "spec", ate: "aprova", pontos: "20,20 30,20 30,30" },
  { de: "aprova", ate: "plano", pontos: "30,30 40,30" },
  { de: "spec", pontos: "20,20 20,40", tracejada: true },
  { de: "implementa", ate: "resposta", pontos: "50,50 60,50" },
];

describe("trajeto", () => {
  it("encadeia pedido, spec, aprova e plano sem repetir o ponto de junção", () => {
    expect(trajeto(LINHAS, "pedido", "plano")).toEqual([
      [10, 10], [20, 10], [20, 20], [30, 20], [30, 30], [40, 30],
    ]);
  });

  it("liga implementa à resposta", () => {
    expect(trajeto(LINHAS, "implementa", "resposta")).toEqual([[50, 50], [60, 50]]);
  });

  it("sem caminho até o destino, é []", () => {
    expect(trajeto(LINHAS, "pedido", "resposta")).toEqual([]);
    expect(trajeto(LINHAS, "implementa", "plano")).toEqual([]);
  });

  it("de igual a ate é []", () => {
    expect(trajeto(LINHAS, "spec", "spec")).toEqual([]);
  });

  it("trecho tracejado não conta como caminho", () => {
    const so = [{ de: "a", ate: "b", pontos: "1,1 2,2", tracejada: true }];
    expect(trajeto(so, "a", "b")).toEqual([]);
  });
});

describe("Fluxo com percurso", () => {
  it("andando: a ficha aqui brilha e tem um único anel girando dentro dela", () => {
    const h = html(percurso("andando"));
    const ficha = abertura(h, 'data-percurso="aqui"');
    expect(ficha).toContain('data-brilha="sim"');
    const dentro = h.slice(h.indexOf(ficha), h.indexOf("</button>", h.indexOf(ficha)));
    expect(tagsComAnel(h)).toHaveLength(1);
    expect(tagsComAnel(dentro)).toHaveLength(1);
    expect(tagsComAnel(dentro)[0]).toContain("data-gira");
  });

  it("andando: a ficha aqui é Implementa, com Pergunta aqui; o balão está em implementa e não tem data-anda", () => {
    const h = html(percurso("andando"));
    expect(abertura(h, 'data-testid="fluxo-etapa-implementa"')).toContain('data-percurso="aqui"');
    expect(h).toContain("Pergunta aqui");
    expect(abertura(h, 'data-testid="percurso-balao"')).toContain('data-etapa="implementa"');
    expect(h).not.toContain("data-anda");
    expect(h).not.toContain("percurso-respondida");
  });

  it("parada: nada brilha e nenhum anel aparece", () => {
    const h = html(percurso("parada"));
    expect(h).not.toContain("data-brilha");
    expect(h).not.toContain("data-gira");
    expect(tagsComAnel(h)).toHaveLength(0);
    expect(h).not.toContain("percurso-respondida");
  });

  it("respondida: a resposta é o aqui, com a hora de São Paulo; a ficha Implementa fica passou", () => {
    const h = html(percurso("respondida"));
    expect(h).not.toContain("data-brilha");
    expect(tagsComAnel(h)).toHaveLength(0);
    expect(h.match(/data-percurso="aqui"/g)).toHaveLength(1);
    expect(abertura(h, 'data-testid="percurso-respondida"')).toContain('data-percurso="aqui"');
    const i = h.indexOf('data-testid="percurso-respondida"');
    const texto = h.slice(i, i + 300);
    expect(texto).toContain("Respondida");
    expect(texto).toContain("15:16:20");
    expect(abertura(h, 'data-testid="fluxo-etapa-implementa"')).toContain('data-percurso="passou"');
    expect(abertura(h, 'data-testid="fluxo-etapa-pedido"')).toContain('data-percurso="passou"');
    expect(h).not.toContain("Pergunta aqui");
  });

  it("respondida: o balão vai para a resposta e Release nunca é marcado", () => {
    const h = html(percurso("respondida"));
    expect(abertura(h, 'data-testid="percurso-balao"')).toContain('data-etapa="resposta"');
    expect(h).not.toContain("data-anda");
    expect(abertura(h, 'data-testid="fluxo-etapa-release"')).not.toContain("data-percurso");
  });

  it("sem a prop percurso, nada disso aparece", () => {
    const h = html();
    expect(h).not.toContain("data-percurso");
    expect(h).not.toContain("data-brilha");
    expect(h).not.toContain("percurso-balao");
    expect(h).not.toContain("percurso-respondida");
    expect(tagsComAnel(h)).toHaveLength(0);
  });
});
