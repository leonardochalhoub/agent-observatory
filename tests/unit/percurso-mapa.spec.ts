// percurso-mapa: a situação da pergunta, o trajeto no mapa e o que o Fluxo desenha em cada situação. Dados inventados.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Fluxo } from "../../src/components/Fluxo";
import { situacaoDoMapa, trajeto, trajetoDoBalao, type CaixaDoMapa, type PassoDaPergunta } from "../../src/lib/percurso";
import { REPO } from "./helpers";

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

const IDS = ["supervisor", "pedido", "spec", "aprova", "plano", "implementa", "verifica", "evidencia", "pr", "release", "retorno"];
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
const tagsCom = (h: string, marca: string) => (h.match(/<[^>]+>/g) ?? []).filter((tag) => tag.includes(marca));
// a posição de cada peça no celular (a ordem do flex), e as coordenadas y de cada linha do desenho
const ordemDa = (tag: string) => Number(tag.match(/order:(\d+)/)?.[1]);
const linhasDoDesenho = (h: string) => h.match(/<line [^>]*>/g) ?? [];
const sim = (h: string) => linhasDoDesenho(h).filter((tag) => tag.includes('data-provado="sim"'));
const ys = (tag: string) => `${tag.match(/y1="([\d.]+)"/)?.[1]}>${tag.match(/y2="([\d.]+)"/)?.[1]}`;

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

describe("celular até 599 px: o anel fica na ficha", () => {
  it("o CSS põe a ficha como relativa, sem position static: o anel gira dentro dela e não cresce até o palco", () => {
    const css = readFileSync(join(REPO, "src/components/fluxo.css"), "utf8");
    const inicio = css.indexOf("@media (max-width:599px){");
    expect(inicio).toBeGreaterThan(-1);
    const bloco = css.slice(inicio, css.indexOf("\n}", inicio));
    const regra = bloco.match(/\.fluxo\.fluxo-percurso \.fluxo-no[^{]*\{([^}]*)\}/)?.[1] ?? "";
    expect(regra).toContain("position:relative!important");
    expect(regra).not.toContain("position:static");
  });
});

describe("celular até 599 px: os traços em volta da resposta", () => {
  it("andando: entre Implementa e Verifica há um traço", () => {
    const h = html(percurso("andando"));
    const implementa = ordemDa(abertura(h, 'data-testid="fluxo-etapa-implementa"'));
    const verifica = ordemDa(abertura(h, 'data-testid="fluxo-etapa-verifica"'));
    const entre = tagsCom(h, 'data-testid="percurso-ligacao"').map(ordemDa).filter((o) => o > implementa && o < verifica);
    expect(entre).toHaveLength(1);
  });

  it("respondida: entre Implementa e Verifica há um só traço, e ele fica acima da caixa da resposta, não abaixo", () => {
    const h = html(percurso("respondida"));
    const implementa = ordemDa(abertura(h, 'data-testid="fluxo-etapa-implementa"'));
    const resposta = ordemDa(abertura(h, 'data-testid="percurso-respondida"'));
    const verifica = ordemDa(abertura(h, 'data-testid="fluxo-etapa-verifica"'));
    const entre = tagsCom(h, 'data-testid="percurso-ligacao"').map(ordemDa).filter((o) => o > implementa && o < verifica);
    expect(entre).toHaveLength(1);
    expect(entre[0]).toBeLessThan(resposta);
  });
});

describe("desvio pedido -> plano", () => {
  it("com o plano provado, o desvio são três trechos no vão entre as caixas, em cor humana e provados", () => {
    const h = html(percurso("andando"));
    expect(sim(h).map(ys)).toEqual(expect.arrayContaining(["95>106", "106>106", "106>116"]));
    expect(sim(h).filter((tag) => tag.includes("var(--fluxo-humano)"))).toHaveLength(3);
    expect(sim(h)).toHaveLength(4); // o desvio (3) e plano -> implementa (1)
  });

  it("sem plano não há desvio: nenhuma linha fica provada", () => {
    const h = html({ ...percurso("andando"), passos: [PASSOS[0]!] });
    expect(sim(h)).toHaveLength(0);
  });

  it("sem a prop percurso não há desvio nem linha provada", () => {
    const h = html();
    expect(sim(h)).toHaveLength(0);
    expect(h).not.toContain("data-provado");
  });
});

// caixas e setas nas unidades do desenho (dados inventados, na mesma escala do mapa)
const CAIXAS: Record<string, CaixaDoMapa> = {
  pedido: { x0: 247, x1: 391, y: 13 },
  spec: { x0: 351, x1: 509, y: 116 },
  aprova: { x0: 479, x1: 640, y: 13 },
  plano: { x0: 630, x1: 748, y: 116 },
  implementa: { x0: 770, x1: 920, y: 116 },
  verifica: { x0: 941, x1: 1067, y: 116 },
  resposta: { x0: 770, x1: 920, y: 13 },
};
const SETAS: [string, string, [number, number][]][] = [
  ["pedido", "spec", [[391, 54], [430, 54], [430, 116]]],
  ["spec", "aprova", [[509, 157], [560, 157], [560, 96]]],
  ["aprova", "plano", [[640, 54], [689, 54], [689, 116]]],
  ["plano", "implementa", [[748, 157], [768, 157]]],
  ["implementa", "verifica", [[920, 157], [939, 157]]],
  ["implementa", "resposta", [[845, 116], [845, 96]]],
  ["pedido", "plano", [[319, 95], [319, 106], [689, 106], [689, 116]]],
];

// o meio de cada trecho do trajeto cai dentro da caixa (estritamente, sem contar a borda)
const dentro = (c: CaixaDoMapa, [x, y]: [number, number]) => x > c.x0 && x < c.x1 && y > c.y && y < c.y + 82;

describe("trajetoDoBalao", () => {
  it("sem seta não há trajeto", () => {
    expect(trajetoDoBalao(CAIXAS.pedido!, CAIXAS.spec!, [])).toEqual([]);
  });

  it("sai do canto de cima à direita da origem e chega no canto de cima à direita do destino", () => {
    for (const [de, ate, seta] of SETAS) {
      const pontos = trajetoDoBalao(CAIXAS[de]!, CAIXAS[ate]!, seta);
      expect(pontos[0]).toEqual([CAIXAS[de]!.x1, CAIXAS[de]!.y]);
      expect(pontos.at(-1)).toEqual([CAIXAS[ate]!.x1, CAIXAS[ate]!.y]);
    }
  });

  it("nenhum trecho passa por dentro da caixa de origem nem da de destino", () => {
    for (const [de, ate, seta] of SETAS) {
      const pontos = trajetoDoBalao(CAIXAS[de]!, CAIXAS[ate]!, seta);
      for (let i = 1; i < pontos.length; i++) {
        const a = pontos[i - 1]!;
        const b = pontos[i]!;
        const meio: [number, number] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
        expect(dentro(CAIXAS[de]!, meio), `${de} -> ${ate}, trecho ${i}`).toBe(false);
        expect(dentro(CAIXAS[ate]!, meio), `${de} -> ${ate}, trecho ${i}`).toBe(false);
      }
    }
  });

  it("de implementa para resposta, o balão anda pela borda de cima e sobe pela borda da resposta até o canto", () => {
    const pontos = trajetoDoBalao(CAIXAS.implementa!, CAIXAS.resposta!, [[845, 116], [845, 96]]);
    expect(pontos).toEqual([[920, 116], [845, 116], [845, 95], [920, 95], [920, 13]]);
  });
});

describe("celular até 599 px: o balão cai sobre o canto da caixa atual", () => {
  it("a regra do balão põe a margem negativa que deixa o centro na borda de cima da caixa, e o balão fica por cima", () => {
    const css = readFileSync(join(REPO, "src/components/fluxo.css"), "utf8");
    const inicio = css.indexOf("@media (max-width:599px){");
    expect(inicio).toBeGreaterThan(-1);
    const bloco = css.slice(inicio, css.indexOf("\n}", inicio));
    const regra = bloco.match(/\.fluxo\.fluxo-percurso \.fluxo-balao[^{]*\{([^}]*)\}/)?.[1] ?? "";
    expect(regra).toContain("margin:-11px -6px -19px 0");
    expect(regra).toContain("position:relative!important");
    expect(regra).toContain("z-index:2");
  });
});
