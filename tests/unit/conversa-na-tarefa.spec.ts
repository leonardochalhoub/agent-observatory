// Aba Conversa da tarefa (SPEC_F80, item H, prova de unidade): agrupar, filtrar, buscar, anexos, links, pontos, limite e as três línguas.
// Dados inventados ("Loja Aurora", "Bot Inventado A"). Brasília é UTC-3: 13:00Z é 10:00 do mesmo dia, 01:00Z é 22h do dia anterior.
import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { define } from "../../src/lib/idioma";
import {
  acharLinks, agrupar, buscar, filtrar, limiteAoVivo, marcas, montar, rotuloMais, separaAnexos, textoDosPontos, visiveis,
  type Ac, type Pontos,
} from "../../src/lib/conversa";

const DONO = { tipo: "dono", nome: null } as const;
const BOT_A = { tipo: "bot", nome: "Bot Inventado A" } as const;
const BOT_B = { tipo: "bot", nome: "Bot Inventado B" } as const;

// 13:00Z = 10:00 em Brasília. Os instantes são somados em minutos a partir daí.
const as = (minutos: number) => new Date(Date.parse("2026-12-23T13:00:00Z") + minutos * 60_000).toISOString();

let seq = 0;
type Pergunta = { texto: string; opcoes: string[]; escolhida: number | null };
const comentario = (autor: Ac["autor"], minutos: number, texto = "Texto inventado.", perguntas: Pergunta[] = []): Ac =>
  ({ id: `c${++seq}`, em: as(minutos), autor, tipo: "comentario", texto, perguntas, responde: null, imagens: 0 }) as Ac;
const edicao = (minutos: number, campo: "titulo" | "descricao" | "pronto_quando", de: string | null, para: string | null, autor: Ac["autor"] = BOT_A): Ac =>
  ({ id: `e${++seq}`, em: as(minutos), autor, tipo: "edicao", campo, de, para }) as Ac;
const ligacao = (minutos: number, alvo: "execucao" | "pr", ref: string, autor: Ac["autor"] = BOT_A): Ac =>
  ({ id: `l${++seq}`, em: as(minutos), autor, tipo: "ligacao", alvo, ref, titulo: null }) as Ac;
const criada = (minutos: number): Ac => ({ id: `k${++seq}`, em: as(minutos), autor: DONO, tipo: "criada", estado: "planned" }) as Ac;
const situacao = (minutos: number, de: string | null, para: string | null, nota: string | null = null, autor: Ac["autor"] = BOT_A): Ac =>
  ({ id: `s${++seq}`, em: as(minutos), autor, tipo: "situacao", de, para, nota }) as Ac;

describe("agrupar (regra C-3: vizinhos iguais viram uma linha)", () => {
  test("quatro mudanças de descrição seguidas do mesmo bot viram um grupo de 4 (4 vezes)", () => {
    // 4 edições em 0, 1, 2 e 3 minutos: cada uma a 1 min (60.000 ms) da anterior, todas dentro de 5 min (300.000 ms)
    const grupos = agrupar([0, 1, 2, 3].map((m) => edicao(m, "descricao", "antes", "depois")));
    expect(grupos.map((g) => g.length)).toEqual([4]); // 1 grupo com 4 mudanças
  });

  test("a mudança de título nunca entra em grupo, nem a de título seguida de outra de título", () => {
    const grupos = agrupar([edicao(0, "titulo", "A", "B"), edicao(1, "titulo", "B", "C"), edicao(2, "titulo", "C", "D")]);
    expect(grupos.map((g) => g.length)).toEqual([1, 1, 1]); // 3 linhas, uma por título
  });

  test("uma mudança a mais de 300.000 ms da anterior abre outro grupo; exatamente 300.000 ms ainda junta", () => {
    // 0 e 5 min: 5 × 60.000 = 300.000 ms, junta. Com 1 ms a mais (300.001 ms), separa.
    const junta = agrupar([edicao(0, "descricao", "a", "b"), edicao(5, "descricao", "b", "c")]);
    expect(junta.map((g) => g.length)).toEqual([2]); // 1 grupo com 2
    const separa = [edicao(0, "descricao", "a", "b"), { ...edicao(5, "descricao", "b", "c"), em: new Date(Date.parse(as(5)) + 1).toISOString() } as Ac];
    expect(agrupar(separa).map((g) => g.length)).toEqual([1, 1]); // 2 linhas
  });

  test("dois comentários seguidos do mesmo bot não viram grupo; três viram; cinco viram um grupo de 5", () => {
    expect(agrupar([comentario(BOT_A, 0), comentario(BOT_A, 1)]).map((g) => g.length)).toEqual([1, 1]); // 2 linhas
    expect(agrupar([0, 1, 2].map((m) => comentario(BOT_A, m))).map((g) => g.length)).toEqual([3]); // 1 grupo com 3
    expect(agrupar([0, 1, 2, 3, 4].map((m) => comentario(BOT_A, m))).map((g) => g.length)).toEqual([5]); // 1 grupo com 5
  });

  test("comentário com pergunta nunca entra em grupo, mesmo com três do mesmo bot", () => {
    const com = comentario(BOT_A, 1, "Qual?", [{ texto: "Qual cor?", opcoes: ["Azul", "Verde"], escolhida: 0 }]);
    const grupos = agrupar([comentario(BOT_A, 0), com, comentario(BOT_A, 2)]);
    expect(grupos.map((g) => g.length)).toEqual([1, 1, 1]); // 3 linhas
  });

  test("o comentário do dono nunca entra em grupo, nem três seguidos", () => {
    expect(agrupar([0, 1, 2].map((m) => comentario(DONO, m, "Minha fala."))).map((g) => g.length)).toEqual([1, 1, 1]); // 3 linhas
  });

  test("criada e situação nunca viram grupo, mesmo seguidas", () => {
    const grupos = agrupar([criada(0), situacao(1, "planned", "in_progress"), situacao(2, "in_progress", "in_progress", "Aviso.")]);
    expect(grupos.map((g) => g.length)).toEqual([1, 1, 1]); // 3 linhas
  });

  test("ligações do mesmo bot dentro de 5 min viram um grupo; troca de autor corta o grupo", () => {
    expect(agrupar([ligacao(0, "execucao", "r1"), ligacao(1, "execucao", "r2"), ligacao(2, "pr", "#7")]).map((g) => g.length)).toEqual([3]); // 1 grupo com 3
    expect(agrupar([ligacao(0, "execucao", "r1"), ligacao(1, "execucao", "r2", BOT_B)]).map((g) => g.length)).toEqual([1, 1]); // 2 linhas
  });
});

describe("filtrar (regra C-1: Tudo, Comentários, Histórico e Só os seus)", () => {
  const ev = [
    criada(0),
    comentario(BOT_A, 1),
    situacao(2, "planned", "in_progress"),
    comentario(DONO, 3, "Minha fala."),
    comentario(DONO, 4, "Outra minha."),
    comentario(DONO, 5, "Mais uma minha."),
    ligacao(6, "pr", "#7"),
  ];

  test("Comentários só mostra tipo comentario (4 de 7); Histórico mostra o resto (3 de 7)", () => {
    expect(filtrar(ev, { vista: "comentarios", soDono: false }).map((a) => a.tipo)).toEqual(["comentario", "comentario", "comentario", "comentario"]); // 4 comentários
    expect(filtrar(ev, { vista: "historico", soDono: false }).map((a) => a.tipo)).toEqual(["criada", "situacao", "ligacao"]); // 3 do histórico
  });

  test("Só os seus deixa só os comentários do dono: 3 na tela, pela conta de 3 falas do dono", () => {
    expect(filtrar(ev, { vista: "tudo", soDono: true })).toHaveLength(3); // 3 falas do dono
  });
});

describe("buscar (regra C-6: sem acento e sem maiúscula, marca todas)", () => {
  const ev = [
    comentario(BOT_A, 0, "Vagas abertas na Loja Aurora."),
    comentario(BOT_B, 1, "VAGA confirmada."),
    comentario(DONO, 2, "A vaga é só uma, sem pressa."),
    comentario(DONO, 3, "Nada a ver com o assunto."),
  ];

  test("buscar 'vaga' acha 'Vagas', 'VAGA' e 'vaga' (3 de 4); 'VÁGA' com acento também (3 de 4)", () => {
    expect(buscar(ev, "vaga")).toHaveLength(3); // 3 das 4 falas
    expect(buscar(ev, "VÁGA")).toHaveLength(3); // 3 das 4 falas
  });

  test("busca vazia devolve tudo (4 falas)", () => {
    expect(buscar(ev, "   ")).toHaveLength(4); // 4 falas
  });

  test("a busca marca todas as ocorrências (3 marcas) e mostra o texto inteiro", () => {
    const partes = marcas("Vaga e VAGA, e nada de vagas.", "vaga");
    expect(partes.filter((p) => p.marca).map((p) => p.texto)).toEqual(["Vaga", "VAGA", "vaga"]); // 3 marcas
    expect(partes.map((p) => p.texto).join("")).toBe("Vaga e VAGA, e nada de vagas.");
  });

  test("a busca não procura nome de campo: 'perguntas' não acha nenhum acontecimento (0)", () => {
    // o que se lê não tem a palavra; a chave do objeto não conta (C-6: só o que se lê)
    expect(buscar(ev, "perguntas")).toHaveLength(0); // 0 falas
  });

  test("durante a busca não há grupo: cada resultado é uma linha, e a ordem começa pelo mais novo", () => {
    const cinco = [0, 1, 2, 3, 4].map((m) => comentario(BOT_A, m, "Vaga disponível."));
    expect(montar(cinco, { vista: "tudo", soDono: false, termo: "vaga" }).map((g) => g.length)).toEqual([1, 1, 1, 1, 1]); // 5 linhas
    expect(montar(cinco, { vista: "tudo", soDono: false, termo: "vaga" }).map((g) => g[0]!.id)).toEqual([...cinco].reverse().map((a) => a.id));
  });

  test("a ordem começa pelo mais novo e se inverte num clique (novo=false)", () => {
    const tres = [0, 1, 2].map((m) => comentario(DONO, m, "Minha fala."));
    expect(montar(tres, { vista: "tudo", soDono: false }).map((g) => g[0]!.id)).toEqual([tres[2]!.id, tres[1]!.id, tres[0]!.id]); // 3 falas, mais novo primeiro
    expect(montar(tres, { vista: "tudo", soDono: false, novo: false }).map((g) => g[0]!.id)).toEqual([tres[0]!.id, tres[1]!.id, tres[2]!.id]); // 3 falas, mais antigo primeiro
  });
});

describe("anexos (regra C-7: o caminho nunca aparece)", () => {
  test("linha de anexo sai do texto e vira só o nome do arquivo (1 anexo)", () => {
    const [texto, anexos] = separaAnexos("Veja o print da vitrine.\n@/home/voce-inventada/agent-session-attachments/ab12/print-vitrine.png");
    expect(anexos).toEqual(["print-vitrine.png"]); // 1 arquivo
    expect(texto).toBe("Veja o print da vitrine.");
    expect(texto + anexos.join("")).not.toContain("/home"); // o caminho não aparece
  });

  test("uma referência no meio da frase não é anexo (0 anexos)", () => {
    const [texto, anexos] = separaAnexos("Olhe @/home/x/agent-session-attachments/ab/print.png agora");
    expect(anexos).toEqual([]); // 0 anexos
    expect(texto).toBe("Olhe @/home/x/agent-session-attachments/ab/print.png agora");
  });
});

describe("links (regra C-8 e A-7: só http e https viram link)", () => {
  test("<script>, javascript: e aspas no endereço ficam como letra; só 1 link, o https de dentro das aspas", () => {
    const trechos = acharLinks('<script>alert(1)</script> e [x](javascript:alert(1)) e "https://a.invalido/“b”"');
    expect(trechos.filter((t) => t.tipo === "link").map((t) => (t as { href: string }).href)).toEqual(["https://a.invalido/"]); // 1 link
    expect(trechos.filter((t) => t.tipo === "texto").map((t) => t.texto).join("")).toContain("<script>alert(1)</script>");
  });

  test("três endereços e só os http e https viram link (2 de 3)", () => {
    const trechos = acharLinks("Um https://a.invalido/x, outro http://b.invalido/y e um ftp://c.invalido/z");
    expect(trechos.filter((t) => t.tipo === "link")).toHaveLength(2); // 2 links, o ftp fica como letra
  });

  test("endereço que termina com ponto abre sem o ponto", () => {
    const link = acharLinks("Veja https://a.invalido/pagina.").find((t) => t.tipo === "link") as { href: string };
    expect(link.href).toBe("https://a.invalido/pagina");
  });

  test("[rótulo](https://...) vira link com o rótulo como letra", () => {
    const link = acharLinks("Ver [a vitrine](https://a.invalido/v) hoje").find((t) => t.tipo === "link") as { texto: string; href: string };
    expect(link).toMatchObject({ texto: "a vitrine", href: "https://a.invalido/v" });
  });
});

describe("textos dos pontos (regra C-11 e A-8)", () => {
  const medido = (partes: number, minutos: number): Pontos => ({ valor: 4, origem: "medido", porque: null, etapas: { xs: 0, s: partes, minutos } });

  test("medido com 4 partes e 57 min de média: 'medido: 4 partes, 57 min cada, em média'", () => {
    // 4 partes = etapas.xs (0) + etapas.s (4)
    expect(textoDosPontos(medido(4, 57))).toBe("medido: 4 partes, 57 min cada, em média"); // 4 partes, 57 min
  });

  test("uma parte só: 'medido: 1 parte, 20 min'", () => {
    expect(textoDosPontos(medido(1, 20))).toBe("medido: 1 parte, 20 min"); // 1 parte, 20 min
  });

  test("estimado diz 'estimado' e o motivo", () => {
    expect(textoDosPontos({ valor: 3, origem: "estimado", porque: "tela com regra nova", etapas: null })).toBe("estimado: tela com regra nova"); // 3 pontos
  });

  test("sem pontos diz 'sem pontos'", () => {
    expect(textoDosPontos(null)).toBe("sem pontos");
  });
});

describe("limite de 20 linhas (regra C-4 e A-3)", () => {
  test("45 linhas mostram 20 e o botão diz 'Mostrar mais 20 de 45'", () => {
    const linhas = Array.from({ length: 45 }, (_, i) => i); // 45 linhas
    expect(visiveis(linhas)).toHaveLength(20); // 20 mostradas
    expect(rotuloMais(45)).toBe("Mostrar mais 20 de 45"); // 20 de 45
  });

  test("23 linhas, depois do primeiro botão, faltam 3: 'Mostrar mais 3 de 23'", () => {
    expect(rotuloMais(23, 20)).toBe("Mostrar mais 3 de 23"); // 23 − 20 = 3 faltam
  });

  test("um grupo de 5 comentários conta como uma linha no limite: 1 grupo + 17 sozinhos = 18 linhas", () => {
    const grupo = [0, 1, 2, 3, 4].map((m) => comentario(BOT_A, m)); // 5 comentários, 1 linha
    const sozinhos = Array.from({ length: 17 }, (_, i) => comentario(DONO, 10 + i * 10)); // 17 linhas
    const grupos = agrupar([...grupo, ...sozinhos]);
    expect(grupos).toHaveLength(18); // 1 + 17 linhas
    expect(visiveis(grupos)).toHaveLength(18); // 18 ≤ 20: tudo cabe
  });

  test("o que chega ao vivo soma ao limite: com 20 mostradas e 1 nova, o limite passa a 21", () => {
    expect(limiteAoVivo(20, 1)).toBe(21); // 20 + 1
  });
});

describe("três línguas (regra F, e os textos que não se repetem)", () => {
  const dicionario = JSON.parse(readFileSync(new URL("../../src/i18n/conversa.json", import.meta.url), "utf8")) as Record<string, string[]>;
  const placeholders = (s: string) => (s.match(/\{[a-z]+\}/g) ?? []).sort();

  test("cada texto tem espanhol e inglês (2 traduções), e as mesmas chaves {…} nas três línguas", () => {
    for (const [pt, traducoes] of Object.entries(dicionario)) {
      expect(traducoes, pt).toHaveLength(2); // espanhol e inglês
      expect(traducoes.every((t) => t.trim().length > 0), pt).toBe(true);
      for (const t of traducoes) expect(placeholders(t), pt).toEqual(placeholders(pt));
    }
  });

  test("nenhum texto da conversa repete uma chave de outra tabela de src/i18n", () => {
    const outras = readdirSync(new URL("../../src/i18n/", import.meta.url))
      .filter((f) => f.endsWith(".json") && f !== "conversa.json")
      .flatMap((f) => Object.keys(JSON.parse(readFileSync(new URL(`../../src/i18n/${f}`, import.meta.url), "utf8"))));
    expect(Object.keys(dicionario).filter((k) => outras.includes(k))).toEqual([]); // 0 repetidas
  });

  test("os textos que já existem em outra tabela não estão aqui (18 da lista da spec)", () => {
    const ja = ["Buscar", "Mostrar menos", "Detalhes", "Pontos", "Factory", "Concluída", "Cancelada", "Esperando", "Planejada", "Em andamento", "Esperando você", "Ainda sem épico", "1 comentário", "{n} comentários", "1 ponto", "{n} pontos", "Tentar de novo", "Comentários"];
    expect(ja.filter((k) => k in dicionario)).toEqual([]); // 0 de 18
  });
});

describe("o desenho aprovado é copiado, não refeito (gabarito em tests/fixtures/conversa-desenho)", () => {
  const ler = (p: string) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");
  const gabarito = (n: string) => ler(`tests/fixtures/conversa-desenho/${n}`);
  // comentários e linhas em branco não contam
  const regras = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, "").split("\n").map((l) => l.trim()).filter(Boolean);

  test("src/components/conversa.css tem as mesmas regras do gabarito, na mesma ordem", () => {
    expect(regras(ler("src/components/conversa.css"))).toEqual(regras(gabarito("conversa.css")));
  });

  test("src/i18n/conversa.json tem os mesmos textos do gabarito", () => {
    expect(JSON.parse(ler("src/i18n/conversa.json"))).toEqual(JSON.parse(gabarito("textos.json")));
  });
});

describe("os números saem no padrão do idioma e arredondados", () => {
  const pontos = (xs: number, s: number, minutos: number) => ({ valor: 1, origem: "medido" as const, porque: null, etapas: { xs, s, minutos } });

  test("21 partes com 16.857142857142858 min mostram 17 min; 1 parte com 12.4 mostra 12 min", () => {
    define("pt");
    expect(textoDosPontos(pontos(0, 21, 16.857142857142858))).toBe("medido: 21 partes, 17 min cada, em média"); // 354 / 21 = 16,857…
    expect(textoDosPontos(pontos(1, 0, 12.4))).toBe("medido: 1 parte, 12 min"); // 12,4 arredonda para 12
  });

  test("total 1500: '1.500' em português, '1500' em espanhol e '1,500' em inglês", () => {
    for (const [idioma, total] of [["pt", "1.500"], ["es", "1500"], ["en", "1,500"]] as const) {
      define(idioma);
      expect(rotuloMais(1500)).toContain(total); // 1.500 linhas no total
    }
    define("pt");
  });
});
