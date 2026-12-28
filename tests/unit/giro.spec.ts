// Giro completo (item 427): a volta mínima pela esteira, só com registros medidos. Nada real aqui.
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, test } from "vitest";
import { loadPrices } from "../../src/server/pricing";
import { ETAPAS, SPEC_DO_GIRO, agenteClaude, ambienteDoClaude, argsDoClaude, htmlDoGiro, palavraValida, resumeGiros, rodaGiro, usoDoClaude, type Agente, type RegistroDaEtapa } from "../../src/server/giro";

const precos = loadPrices("config/prices.json");
const saidaCli = (texto: string) => JSON.stringify({
  type: "result", is_error: false, result: texto, session_id: "sessao-inventada", num_turns: 1,
  usage: { input_tokens: 1000, output_tokens: 100, cache_read_input_tokens: 2000, cache_creation_input_tokens: 300,
    cache_creation: { ephemeral_5m_input_tokens: 100, ephemeral_1h_input_tokens: 200 } },
});
const usa = (texto: string, papel: "supervisor" | "worker") =>
  usoDoClaude(saidaCli(texto), { papel, especialista: `giro-${papel}`, modelo: "claude-haiku-5-5", ms: 5, precos, quando: new Date("2026-12-01T12:00:00Z") });
const agente = (linha = "Hello Teste"): Agente => async (papel) => usa(papel === "supervisor" ? "Escrever a linha." : linha, papel);
let relogio = 0;
const agora = () => new Date(Date.UTC(2026, 11, 1, 12, 0, 0) + 10 * relogio++);
async function roda(a: Agente, palavra = "Aurora") {
  const registros: RegistroDaEtapa[] = [];
  await rodaGiro({ id: "g1", palavra, agente: a, grava: (r) => registros.push(r), agora });
  return { registros, giro: resumeGiros(registros)[0]! };
}

test("G-1 palavra: uma só, sem espaço nem controle, até 40", () => {
  expect(palavraValida("  Aurora  ")).toBe("Aurora");
  expect(palavraValida("<b>")).toBe("<b>");
  for (const ruim of ["", "duas palavras", "a\nb", "x".repeat(41), 7, null]) expect(palavraValida(ruim)).toBeNull();
});

test("G-2 as nove etapas saem em ordem, cada uma com o seu registro", async () => {
  const { registros, giro } = await roda(agente());
  expect(ETAPAS).toEqual(["pedido", "spec", "aprova", "plano", "implementa", "verifica", "evidencia", "pr", "release"]);
  expect(registros.map((r) => r.etapa)).toEqual([...ETAPAS]);
  expect(registros.every((r) => r.estado === "feita")).toBe(true);
  expect(giro.estado).toBe("concluido");
  expect(registros.filter((r) => r.simulado).map((r) => r.etapa)).toEqual(["pr", "release"]);
  expect(registros.filter((r) => r.agente).map((r) => [r.etapa, r.agente!.papel])).toEqual([["plano", "supervisor"], ["implementa", "worker"]]);
  expect(registros[2]!.prova).toMatchObject({ modo: "automatica", risco: false });
  expect(registros[7]!.prova).toMatchObject({ branch: "giro/g1" });
  expect(registros[8]!.prova).toMatchObject({ publicado: false });
});

test("G-3 custo = tokens x preço, com escrita e leitura de cache; total soma os agentes", async () => {
  // haiku 5.5: entrada 0.1, escrita curta 0.125, longa 0.2, leitura 0.01, saída 0.5 (US$ por milhão)
  const um = (1000 * 0.1 + 100 * 0.125 + 200 * 0.2 + 2000 * 0.01 + 100 * 0.5) / 1e6;
  const { giro } = await roda(agente());
  const plano = giro.etapas.find((e) => e.id === "plano")!.agente!;
  expect(plano.tokens).toEqual({ entrada: 1000, escritaCurta: 100, escritaLonga: 200, leitura: 2000, saida: 100 });
  expect(plano.chamadas).toBe(1);
  expect(plano.usd).toBeCloseTo(um, 12);
  expect(giro.totalUsd).toBeCloseTo(2 * um, 12);
  expect(giro.totalMs).toBe(giro.etapas.reduce((s, e) => s + e.ms!, 0));
});

test("G-4 sem contagem não há custo: null, nunca zero nem estimativa", async () => {
  const semUso: Agente = async (papel) => usoDoClaude(JSON.stringify({ is_error: false, result: "Hello Teste" }), { papel, especialista: "x", modelo: "claude-haiku-5-5", ms: 1, precos, quando: new Date() });
  const { giro } = await roda(semUso);
  expect(giro.totalUsd).toBeNull();
  const a = giro.etapas.find((e) => e.id === "plano")!.agente!;
  expect([a.usd, a.chamadas, a.tokens.entrada]).toEqual([null, null, null]);
  expect(a.semCusto).toBeTruthy();
  expect(htmlDoGiro(giro)).toContain("sem registro");
});

test("G-5 verificação reprova linha errada e para antes da evidência", async () => {
  const { registros, giro } = await roda(agente("Olá"));
  expect(registros.at(-1)).toMatchObject({ etapa: "verifica", estado: "falhou" });
  expect(giro.estado).toBe("falhou");
  expect(giro.etapas.find((e) => e.id === "pr")).toMatchObject({ estado: "sem registro", ms: null });
});

test("G-6 agente que falha grava a etapa como falha e não segue", async () => {
  const { registros } = await roda(async () => { throw new Error("sem CLI"); });
  expect(registros.map((r) => [r.etapa, r.estado]).at(-1)).toEqual(["plano", "falhou"]);
  expect(() => usoDoClaude("não é json", { papel: "worker", especialista: "x", modelo: "m", ms: 1, precos, quando: new Date() })).toThrow();
  expect(() => usoDoClaude(JSON.stringify({ is_error: true, result: "x" }), { papel: "worker", especialista: "x", modelo: "m", ms: 1, precos, quando: new Date() })).toThrow();
});

test("G-7 o HTML tem Hello Teste, a palavra escapada, os metadados e os simulados", async () => {
  const { giro } = await roda(agente(), `<img/src=x>"'&`);
  const html = htmlDoGiro(giro);
  expect(html).not.toContain("<img");
  expect(html).toContain("&lt;img/src=x&gt;&quot;&#39;&amp;");
  for (const parte of ["Hello Teste", "g1", "claude-haiku-5-5", "PR simulado", "Release simulado", "Tokens", "Chamadas", "Total"]) expect(html).toContain(parte);
  expect(html).not.toMatch(/<script/i);
});

test("G-8 o comando do agente é o mais enxuto: haiku, sem ferramenta, sem MCP, especialista declarado", () => {
  for (const papel of ["supervisor", "worker"] as const) {
    const args = argsDoClaude(papel);
    expect(args.join(" ")).toContain("--model claude-haiku-5-5");
    expect(args[args.indexOf("--tools") + 1]).toBe("");
    expect(args[args.indexOf("--setting-sources") + 1]).toBe("");
    expect(args).toContain("--strict-mcp-config");
    expect(args[args.indexOf("--agent") + 1]).toBe(`giro-${papel}`);
    expect(JSON.parse(args[args.indexOf("--agents") + 1]!)[`giro-${papel}`].prompt).toBeTruthy();
  }
});

// a rota, com o CLI falso: grava fora do repositório e serve o HTML
let pasta = "";
beforeEach(() => { pasta = mkdtempSync(join(tmpdir(), "giro-")); process.env.OBS_GIRO_REGISTRO = join(pasta, "giro.jsonl"); process.env.OBS_GIRO_CLAUDE = join(pasta, "nao-existe"); });
afterEach(() => { rmSync(pasta, { recursive: true, force: true }); delete process.env.OBS_GIRO_REGISTRO; delete process.env.OBS_GIRO_CLAUDE; });
const pede = (corpo: unknown, origem = "http://127.0.0.1:4317") =>
  new Request("http://127.0.0.1:4317/api/teste-simples/giro", { method: "POST", headers: { origin: origem, "content-type": "application/json" }, body: JSON.stringify(corpo) });

test("G-9 a rota recusa origem e palavra ruins, registra a falha do CLI e devolve o HTML", async () => {
  const rota = await import("../../src/app/api/teste-simples/giro/route");
  expect((await rota.POST(pede({ palavra: "Aurora" }, "http://outro.invalid"))).status).toBe(403);
  expect((await rota.POST(pede({ palavra: "duas palavras" }))).status).toBe(400);
  const resposta = await rota.POST(pede({ palavra: "Aurora" }));
  expect(resposta.status).toBe(200);
  const { giro } = await resposta.json();
  expect(giro.estado).toBe("falhou");
  expect(readFileSync(join(pasta, "giro.jsonl"), "utf8").trim().split("\n")).toHaveLength(4);
  const lista = await (await rota.GET(new Request("http://127.0.0.1:4317/api/teste-simples/giro"))).json();
  expect(lista.giros[0].id).toBe(giro.id);
  const html = await rota.GET(new Request(`http://127.0.0.1:4317/api/teste-simples/giro?html=${giro.id}`));
  expect(html.headers.get("content-type")).toContain("text/html");
  expect(html.headers.get("content-security-policy")).toContain("default-src 'none'");
  expect((await rota.GET(new Request("http://127.0.0.1:4317/api/teste-simples/giro?html=nada"))).status).toBe(404);
});
// Acrescentar ao FIM de tests/unit/giro.spec.ts (G-10 a G-12). Ajustes no topo do arquivo:
//   - import de "node:fs": acrescente chmodSync e writeFileSync
//   - import de "../../src/server/giro": acrescente agenteClaude, ambienteDoClaude, SPEC_DO_GIRO
// Reusa: roda, agente, agora, pasta (criada pelo beforeEach de G-9).

test("G-10 o supervisor recebe a spec do giro com o pedido de plano em uma frase", async () => {
  const entradas: string[] = [];
  const espiao: Agente = async (papel, entrada) => {
    if (papel === "supervisor") entradas.push(entrada);
    return agente()(papel, entrada);
  };
  await roda(espiao);
  expect(entradas).toEqual(["Escreva o plano, em uma frase, para cumprir esta spec:\n" + SPEC_DO_GIRO.texto]);
});

test("G-11 o claude roda com o cache de prompt desligado, e o ambiente do filho traz isso", async () => {
  expect(ambienteDoClaude()).toEqual({ ...process.env, DISABLE_PROMPT_CACHING: "1" });
  // CLI falso: devolve a variável do ambiente no campo result, para provar o env do execFile
  const cli = join(pasta, "cli-ambiente.sh");
  writeFileSync(cli, '#!/bin/sh\nprintf \'{"is_error":false,"result":"%s"}\' "$DISABLE_PROMPT_CACHING"\n');
  chmodSync(cli, 0o755);
  process.env.OBS_GIRO_CLAUDE = cli;
  const { texto } = await agenteClaude()("worker", "x");
  expect(texto).toBe("1");
});

test("G-12 o HTML lista, depois da tabela, o PR e o release registrados, escapados; sem registro vira 'sem registro'", async () => {
  const registros: RegistroDaEtapa[] = [];
  await rodaGiro({ id: "g<i>", palavra: "Aurora", agente: agente(), grava: (r) => registros.push(r), agora });
  const depois = htmlDoGiro(resumeGiros(registros)[0]!).split("</table>")[1]!;
  expect(depois).toContain("giro/g&lt;i&gt;");
  expect(depois).toContain("giro-g&lt;i&gt;/hello.html");
  expect(depois).toContain("Giro de teste: Hello Teste (g&lt;i&gt;)");
  expect(depois).not.toContain("<i>");

  const falho = await roda(async () => { throw new Error("sem CLI"); });
  const depoisFalho = htmlDoGiro(falho.giro).split("</table>")[1]!;
  expect(depoisFalho).toContain("sem registro");
  expect(depoisFalho).not.toContain("giro/g1");
});

test("G-13 o total do giro que falhou sai como 'Total (parcial)'; o concluído sai como 'Total'", async () => {
  const falho = await roda(agente("Olá"));
  expect(falho.giro.estado).toBe("falhou");
  const htmlFalho = htmlDoGiro(falho.giro);
  expect(htmlFalho).toContain("Total (parcial)");

  const ok = await roda(agente());
  expect(ok.giro.estado).toBe("concluido");
  const htmlOk = htmlDoGiro(ok.giro);
  expect(htmlOk).toContain("<th scope=\"row\">Total</th>");
  expect(htmlOk).not.toContain("(parcial)");
});

test("G-14 a rota mostra o giro sem fim recente como 'em andamento' e o antigo como 'falhou'", async () => {
  const agora = Date.now();
  const linha = (giro: string, em: string) => JSON.stringify({
    giro, palavra: "Aurora", etapa: "pedido", estado: "feita", em, ms: 1, simulado: false,
    prova: { caracteres: 6 }, agente: null,
  });
  writeFileSync(process.env.OBS_GIRO_REGISTRO!, [
    linha("g-andando", new Date(agora).toISOString()),
    linha("g-velho", new Date(agora - 10 * 60_000).toISOString()),
  ].join("\n") + "\n");
  const rota = await import("../../src/app/api/teste-simples/giro/route");
  const { giros } = await (await rota.GET(new Request("http://127.0.0.1:4317/api/teste-simples/giro"))).json();
  expect(giros.find((g: { id: string }) => g.id === "g-andando").estado).toBe("em andamento");
  expect(giros.find((g: { id: string }) => g.id === "g-velho").estado).toBe("falhou");
});
// Acrescentar ao FIM de tests/unit/giro.spec.ts (G-15). readFileSync já vem importado de "node:fs".
// Reusa: roda, agente, htmlDoGiro.

test("G-15 o HTML do giro leva o logo de src/app/icon.svg inline, sem recurso externo", async () => {
  const svg = readFileSync(join(process.cwd(), "src/app/icon.svg"), "utf8");
  const { giro } = await roda(agente());
  const html = htmlDoGiro(giro);

  // cabeçalho com a marca: svg inline (aria-hidden) e o nome do app
  const cabecalho = html.match(/<header class="marca">[\s\S]*?<\/header>/)?.[0] ?? "";
  expect(cabecalho).toContain("<svg");
  expect(cabecalho).toContain('viewBox="0 0 32 32"');
  expect(cabecalho).toContain('aria-hidden="true"');
  expect(cabecalho).toContain("Agent Observatory");
  expect(html).toContain('class="marca"');
  expect(html).toContain('viewBox="0 0 32 32"');

  // cada desenho do icon.svg (atributo d) aparece no HTML
  const desenhos = [...svg.matchAll(/\sd="([^"]*)"/g)].map((m) => m[1]!);
  expect(desenhos.length).toBeGreaterThan(0);
  for (const d of desenhos) expect(html).toContain(`d="${d}"`);

  // documento sozinho: nenhum src, href ou url( para recurso externo (o xmlns do svg não conta)
  const semXmlns = html.replace(/xmlns="[^"]*"/g, "");
  expect(semXmlns).not.toMatch(/\s(src|href)=/);
  expect(semXmlns).not.toContain("url(");
});
// Acrescentar ao FIM de tests/unit/giro.spec.ts (G-16 a G-18). Sem import novo: usa roda, agente e htmlDoGiro.
// Esperado FALHAR hoje: o HTML atual escreve "concluido", não tem classes "num" nem "vazio".

const semTags = (html: string) => html.replace(/<style>[\s\S]*?<\/style>/g, "").replace(/<[^>]+>/g, " ");
const linhaDo = (html: string, rotulo: string) => {
  const inicio = html.indexOf(`<th scope="row">${rotulo}</th>`);
  return html.slice(inicio, html.indexOf("</tr>", inicio));
};
// cada etapa tem duas linhas: a da etapa (linhaDo) e a <tr class="detalhe"> logo depois, com a composição e o registro
const linhaDetalhe = (html: string, rotulo: string) => {
  const inicio = html.indexOf(`<th scope="row">${rotulo}</th>`);
  const inicioDetalhe = html.indexOf('<tr class="detalhe">', inicio);
  return html.slice(inicioDetalhe, html.indexOf("</tr>", inicioDetalhe));
};

test("G-16 o estado sai como 'concluído' (com acento) no destaque e no Total, nunca 'concluido' no texto", async () => {
  const { giro } = await roda(agente());
  expect(giro.estado).toBe("concluido");
  const html = htmlDoGiro(giro);
  const visivel = semTags(html);
  expect(visivel).not.toContain("concluido");
  expect((visivel.match(/concluído/g) ?? []).length).toBeGreaterThanOrEqual(2);
  expect(linhaDo(html, "Total")).toContain("concluído");
});

test("G-17 o CSS põe nowrap nas células numéricas (class num), inclusive no Total", async () => {
  const { giro } = await roda(agente());
  const html = htmlDoGiro(giro);
  const estilo = html.match(/<style>[\s\S]*?<\/style>/)?.[0] ?? "";
  expect(estilo).toMatch(/\.num\b[^{}]*\{[^}]*white-space:\s*nowrap/);
  // tempo das nove etapas e do Total, no mínimo
  expect(html.match(/<td class="num">/g)?.length ?? 0).toBeGreaterThanOrEqual(10);
  expect(linhaDo(html, "Total")).toContain('<td class="num">');
});

test("G-18 etapa sem agente: células 'vazio', sem traço repetido, e .vazio some na tela estreita", async () => {
  const { giro } = await roda(agente());
  const html = htmlDoGiro(giro);
  const pedido = linhaDo(html, "Pedido");
  expect(pedido).toContain('class="vazio"');
  expect(pedido).not.toContain("—");
  expect(html).toMatch(/@media \(max-width:[^)]*\)\s*\{[^@]*?\.vazio\s*\{[^}]*(display:\s*none|visibility:\s*hidden)/);
});
// Acrescentar ao FIM de tests/unit/giro.spec.ts (G-19 a G-21). Esperado FALHAR hoje: o título é "Giro de teste",
// não há section.sobre, nem colunas Início e Registro.

const escapaHtml = (texto: string) => texto.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
const ROTULO_DA_ETAPA: Record<string, string> = {
  pedido: "Pedido", spec: "Spec", aprova: "Aprovação", plano: "Plano", implementa: "Implementação",
  verifica: "Verificação", evidencia: "Evidência", pr: "PR simulado", release: "Release simulado",
};

test("G-19 o título do relatório é 'Giro completo: uma palavra pela Factory'", async () => {
  const { giro } = await roda(agente());
  const html = htmlDoGiro(giro);
  expect(html.match(/<h1>([^<]*)<\/h1>/)?.[1]).toBe("Giro completo: uma palavra pela Factory");
});

test("G-20 o relatório tem o bloco sobre: spec mínima, gates humanos, o que é simulado e o texto da spec", async () => {
  const { giro } = await roda(agente());
  const html = htmlDoGiro(giro);
  const sobre = html.match(/<section class="sobre">[\s\S]*?<\/section>/)?.[0] ?? "";
  expect(sobre).not.toBe("");
  for (const frase of ["spec mínima e única", "gates humanos", "aprovação da spec", "pull request", "automaticamente", "sem pessoa aprovando", "PR e release são simulados"]) {
    expect(sobre).toContain(frase);
  }
  expect(sobre).toContain(escapaHtml(SPEC_DO_GIRO.texto));
});

test("G-21 a tabela não tem a coluna Registro; cada etapa mostra quando foi gravada e, na linha de detalhe, as chaves da prova", async () => {
  const { giro } = await roda(agente());
  const html = htmlDoGiro(giro);
  expect(html).toContain('<th scope="col">Início</th>');
  expect(html).not.toContain('<th scope="col">Registro</th>');
  for (const etapa of giro.etapas) {
    const linha = linhaDo(html, ROTULO_DA_ETAPA[etapa.id]!);
    expect(linha, etapa.id).toContain('<td class="quando">');
    expect(linha, etapa.id).toContain(`<td class="quando">${etapa.em}</td>`);
    const detalhe = linhaDetalhe(html, ROTULO_DA_ETAPA[etapa.id]!);
    expect(detalhe, etapa.id).toContain('<td colspan="9">');
    const registro = detalhe.match(/<div class="registro">([\s\S]*?)<\/div>/)?.[1] ?? "";
    for (const chave of Object.keys(etapa.prova ?? {})) expect(registro, `${etapa.id} ${chave}`).toContain(chave);
  }

  // etapa não gravada (agente que falha no plano): quando e registro dizem "sem registro"
  const falho = await roda(async () => { throw new Error("sem CLI"); });
  const htmlFalho = htmlDoGiro(falho.giro);
  const verificacao = linhaDo(htmlFalho, "Verificação");
  expect(verificacao).toContain('<td class="quando">sem registro</td>');
  expect(linhaDetalhe(htmlFalho, "Verificação").match(/<div class="registro">([\s\S]*?)<\/div>/)?.[1]).toBe("sem registro");
});

test("G-21b a prova gravada sai escapada no registro da etapa", async () => {
  const { giro } = await roda(agente());
  giro.etapas[0]!.prova = { nota: "<b>x" };
  const html = htmlDoGiro(giro);
  expect(linhaDetalhe(html, "Pedido")).toContain("&lt;b&gt;x");
  expect(html).toContain("&lt;b&gt;x");
  expect(html).not.toContain("<b>x");
});

test("G-22 o plano mostra no Tokens o total dos cinco números; o detalhe traz a composição", async () => {
  const { giro } = await roda(agente());
  const html = htmlDoGiro(giro);
  // 1000 + 100 + 200 + 2000 + 100 = 3400
  expect(linhaDo(html, "Plano")).toContain('<td class="num">3400</td>');
  const detalhe = linhaDetalhe(html, "Plano");
  expect(detalhe).toContain('<div class="composicao">');
  expect(detalhe).toContain("entrada 1000 · escrita curta 100 · escrita longa 200 · leitura 2000 · saída 100");
});
