// F81 como-trabalhamos (parte 1): a leitura do arquivo da medida (`lerComo`) e a rota GET, com as bordas da entrada (item E e A-9).
// O arquivo é `como-trabalhamos.json` na pasta OBS_AGILE de cada teste (temporária). Dados 100% inventados ("Aurora", "Boreal", catálogo de sementes).
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, test, vi } from "vitest";
import { GET } from "../../src/app/api/agile/como/route";
import { lerComo } from "../../src/server/agile/como";
import { tmp } from "./helpers";

afterEach(() => vi.unstubAllEnvs());

const NOME = "como-trabalhamos.json";
const NUMEROS = [
  "historias", "pararam", "semParar", "mudouNoMeio", "reabertas", "prontas", "comentarios", "perguntas", "respostas",
  "respostaMin", "medianaMin", "diasComODono", "etapas", "etapasAceitas", "etapasRecusadas", "entregas", "projetos",
  "diasComEntrega", "madrugadaPct", "ate400Pct", "linhasMediana", "checks", "checksVerdes", "comTime", "licoes", "agentes",
  "tarefasPorVez",
] as const;

/** Uma medida válida inventada, como o arquivo que a Factory escreve. Cada caso muda só o que testa. */
function valida(): any {
  const numeros: Record<string, number> = Object.fromEntries(NUMEROS.map((n) => [n, 2]));
  return {
    versao: 1,
    medidoEm: "2026-12-23T11:35:00-03:00",
    githubEm: "2026-12-23T11:20:00-03:00",
    periodo: { de: "2026-12-16", ate: "2026-12-22", dias: 7 },
    numeros,
    dora: { mudanca: [{ projeto: "Aurora", min: 900 }], frequencia: [{ projeto: "Boreal", porDia: 1 }], recuperacao: { casos: 5, horas: 6 } },
    historia: {
      tarefa: 4101,
      abre: { pt: "Uma loja pediu um catálogo de sementes.", es: "Una tienda pidió un catálogo de semillas.", en: "A shop asked for a seed catalogue." },
      cenas: [
        { em: "2026-12-22T09:05", titulo: { pt: "Pedido", es: "Pedido", en: "Request" }, texto: { pt: "Chegou o pedido.", es: "Llegó el pedido.", en: "The request came in." } },
        { em: "2026-12-23T16:45", titulo: { pt: "Entrega", es: "Entrega", en: "Delivery" }, texto: { pt: "Saiu a versão.", es: "Salió la versión.", en: "The version went out." } },
      ],
      nanoUsd: 12_350_000_000,
    },
  };
}

/** Pasta de teste com o arquivo escrito (ou sem arquivo, se `conteudo` é undefined). A pasta vira a OBS_AGILE do teste. */
function pasta(conteudo?: string): string {
  const dir = tmp();
  if (conteudo !== undefined) writeFileSync(join(dir, NOME), conteudo);
  vi.stubEnv("OBS_AGILE", dir);
  return dir;
}

const comoJson = (obj: unknown) => JSON.stringify(obj);

describe("entrada: o que a página vê quando o arquivo não presta", () => {
  test("arquivo ausente: sem-medida, motivo ausente", () => {
    pasta();
    expect(lerComo()).toEqual({ estado: "sem-medida", motivo: "ausente" });
  });

  test("arquivo vazio: sem-medida, motivo ilegivel", () => {
    pasta("");
    expect(lerComo()).toEqual({ estado: "sem-medida", motivo: "ilegivel" });
  });

  test("arquivo pela metade (JSON cortado): sem-medida, motivo ilegivel", () => {
    const texto = comoJson(valida());
    pasta(texto.slice(0, Math.floor(texto.length / 2)));
    expect(lerComo()).toEqual({ estado: "sem-medida", motivo: "ilegivel" });
  });

  test("arquivo de 2 MB, mesmo com JSON válido: sem-medida, motivo ilegivel (limite de 1 MB)", () => {
    // o espaço no fim é JSON válido: só o tamanho deve recusar o arquivo
    pasta(comoJson(valida()) + " ".repeat(2 * 1024 * 1024));
    expect(lerComo()).toEqual({ estado: "sem-medida", motivo: "ilegivel" });
  });

  test("versao 2: sem-medida, motivo versao (a página não tenta ler outra versão)", () => {
    pasta(comoJson({ ...valida(), versao: 2 }));
    expect(lerComo()).toEqual({ estado: "sem-medida", motivo: "versao" });
  });

  test("periodo com 'de' que não é texto, ou com dias = 0: sem-medida, motivo ilegivel", () => {
    pasta(comoJson({ ...valida(), periodo: { de: 12345, ate: "2026-12-22", dias: 7 } }));
    expect(lerComo()).toEqual({ estado: "sem-medida", motivo: "ilegivel" });
    pasta(comoJson({ ...valida(), periodo: { de: "2026-12-16", ate: "2026-12-22", dias: 0 } }));
    expect(lerComo()).toEqual({ estado: "sem-medida", motivo: "ilegivel" });
  });

  test("medidoEm que não é texto: sem-medida, motivo ilegivel", () => {
    pasta(comoJson({ ...valida(), medidoEm: 12345 }));
    expect(lerComo()).toEqual({ estado: "sem-medida", motivo: "ilegivel" });
  });
});

describe("entrada: número que não presta vira null, nunca zero", () => {
  test("número em texto, negativo, infinito e ausente viram null; os outros ficam como vieram", () => {
    const v = valida();
    v.numeros.historias = "20"; // texto
    v.numeros.pararam = -1; // negativo
    v.numeros.semParar = "x"; // texto
    delete v.numeros.reabertas; // ausente
    // 1e999 é Infinity no JSON.parse: escrito cru, porque JSON.stringify não sabe escrever Infinity
    const texto = comoJson(v).replace('"prontas":2', '"prontas":1e999');
    pasta(texto);
    const r = lerComo();
    expect(r.estado).toBe("ok");
    if (r.estado !== "ok") return;
    expect(r.medida.numeros.historias).toBeNull();
    expect(r.medida.numeros.pararam).toBeNull();
    expect(r.medida.numeros.semParar).toBeNull();
    expect(r.medida.numeros.reabertas).toBeNull();
    expect(r.medida.numeros.prontas).toBeNull();
    expect(r.medida.numeros.entregas).toBe(2); // o número bom não muda
  });
});

describe("entrada: a história", () => {
  test("cena sem um dos três idiomas sai; a que está completa fica", () => {
    const v = valida();
    delete v.historia.cenas[0].texto.es; // sem espanhol: sai
    pasta(comoJson(v));
    const r = lerComo();
    expect(r.estado).toBe("ok");
    if (r.estado !== "ok") return;
    expect(r.medida.historia?.cenas).toHaveLength(1);
    expect(r.medida.historia?.cenas[0]?.em).toBe("2026-12-23T16:45");
  });

  test("sem nenhuma cena completa, a história é null (o bloco não aparece)", () => {
    const v = valida();
    v.historia.cenas = [{ em: "2026-12-22T09:05", titulo: { pt: "Pedido" }, texto: { pt: "Chegou." } }];
    pasta(comoJson(v));
    const r = lerComo();
    expect(r.estado).toBe("ok");
    if (r.estado !== "ok") return;
    expect(r.medida.historia).toBeNull();
  });

  test("texto com <b> e aspas chega como veio: quem escapa é a tela, que mostra letra", () => {
    const v = valida();
    v.historia.cenas[0].texto.pt = 'um <b>catálogo</b> "de" sementes';
    pasta(comoJson(v));
    const r = lerComo();
    expect(r.estado).toBe("ok");
    if (r.estado !== "ok") return;
    expect(r.medida.historia?.cenas[0]?.texto.pt).toBe('um <b>catálogo</b> "de" sementes');
  });
});

describe("leitura: o que está no arquivo vale, e a troca do arquivo aparece na leitura seguinte", () => {
  test("arquivo válido: os campos chegam como estão (período, número, história e custo)", () => {
    pasta(comoJson(valida()));
    const r = lerComo();
    expect(r.estado).toBe("ok");
    if (r.estado !== "ok") return;
    expect(r.medida.periodo).toEqual({ de: "2026-12-16", ate: "2026-12-22", dias: 7 });
    expect(r.medida.numeros.historias).toBe(2);
    expect(r.medida.historia?.tarefa).toBe(4101);
    expect(r.medida.historia?.nanoUsd).toBe(12_350_000_000); // 12,35 US$ em nano
  });

  test("arquivo trocado entre duas leituras: a segunda vê o conteúdo novo", () => {
    const dir = pasta(comoJson(valida()));
    expect(lerComo().estado).toBe("ok");
    const nova = valida();
    nova.numeros.entregas = 99; // tamanho diferente: a chave de leitura muda
    writeFileSync(join(dir, NOME), comoJson(nova));
    const r = lerComo();
    expect(r.estado).toBe("ok");
    if (r.estado !== "ok") return;
    expect(r.medida.numeros.entregas).toBe(99);
  });
});

describe("rota GET /api/agile/como: 200 nos quatro casos", () => {
  const pede = () => GET(new Request("http://127.0.0.1/api/agile/como"));

  test("ok: 200 com estado ok e a medida", async () => {
    pasta(comoJson(valida()));
    const res = await pede();
    expect(res.status).toBe(200);
    expect((await res.json()).estado).toBe("ok");
  });

  test("ausente: 200 com sem-medida", async () => {
    pasta();
    const res = await pede();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ estado: "sem-medida", motivo: "ausente" });
  });

  test("ilegível: 200 com sem-medida", async () => {
    pasta("{ pela metade");
    const res = await pede();
    expect(res.status).toBe(200);
    expect((await res.json()).motivo).toBe("ilegivel");
  });

  test("versão de outra medida: 200 com sem-medida, motivo versao", async () => {
    pasta(comoJson({ ...valida(), versao: 2 }));
    const res = await pede();
    expect(res.status).toBe(200);
    expect((await res.json()).motivo).toBe("versao");
  });
});
