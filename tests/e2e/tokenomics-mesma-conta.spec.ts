import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { openDb } from "../../src/server/db";
import { expect, test, type StartOpts } from "./app";

const agora = "2026-12-23T18:00:00.000Z";
const de = "2026-12-21";
const ate = "2026-12-23";
const corte = "2026-12-22T03:00:00.000Z";
const canario = "pedido inventado do vaso lilás";
const prefixo = "Papel inventado para a cerâmica";
const argila = 9001;
const esmalte = 9002;
const sementes = 9003;

function fixture(): StartOpts {
  const env: StartOpts["env"] = { OBS_NOW: agora };
  return {
    env,
    prepare(dir) {
      env.OBS_FACTORIES = join(dir, "conta-factories.yaml");
      writeFileSync(env.OBS_FACTORIES, `- id: ceramica
  nome: Cerâmica Aurora
  repos: [ceramica]
- id: horta
  nome: Horta Lunar
  repos: [horta]
`);
      env.OBS_DB = join(dir, "conta.db");
      const db = openDb(env.OBS_DB);
      try {
        const run = db.raw.prepare(`INSERT INTO run
          (id, external_id, source, kind, project, cwd, started_at, ended_at, agente_aberto, role, declarado)
          VALUES (?, ?, 'claude-code', ?, ?, ?, '2026-12-21T02:00:00.000Z', '2026-12-23T06:00:00.000Z', ?, ?, ?)`);
        run.run(argila, "argila", "main", "ceramica", "/fixture/ceramica", `${prefixo}: genai-architect`, null, null);
        run.run(esmalte, "esmalte", "fabrica_role", "ceramica", "/fixture/ceramica", null, "executor",
          JSON.stringify([{ papel: "worker", especialista: `${prefixo}: desconhecida` }]));
        run.run(sementes, "sementes", "main", "horta", "/fixture/horta", null, null, null);
        const pedido = db.raw.prepare(`INSERT INTO event
          (run_id, ts, type, name, body, src_path, src_line, read_at, key)
          VALUES (?, '2026-12-22T00:00:00.000Z', 'message', 'user', ?, 'inventado.jsonl', 1, ?, ?)`);
        pedido.run(esmalte, `${canario}: genai-architect`, agora, "pedido-esmalte");
        pedido.run(sementes, `${canario}: test-generator`, agora, "pedido-sementes");

        // Cada chamada custou US$ 2. A primeira está no domingo em São Paulo.
        const chamada = db.raw.prepare(`INSERT INTO usage
          (source, message_id, run_id, ts, provider, model, input, output,
           cache_write_short, cache_write_long, cache_read, src_path, src_line, read_at, origins)
          VALUES ('fixture', ?, ?, ?, 'anthropic', 'claude-sonnet-5-6', 1000000, 0,
                  0, 0, 0, 'inventado.jsonl', 1, ?, '[]')`);
        chamada.run("domingo", argila, "2026-12-21T02:59:59.999Z", agora);
        chamada.run("segunda", argila, "2026-12-21T03:00:00.000Z", agora);
        chamada.run("sintetica", esmalte, corte, agora);
        chamada.run("vizinha", sementes, "2026-12-22T02:00:00.000Z", agora);
      } finally {
        db.close();
      }
    },
  };
}

test.use({ timezoneId: "America/Sao_Paulo", locale: "pt-BR" });

test("B-1: leitura HTTP comum mantém dias civis, factory, nível e instante", async ({ page, start }) => {
  const app = await start(fixture());
  const consulta = "/api/tokenomics?recorte=1&periodo=semana&factory=ceramica";
  const { leitura, gastos } = await app.json(`${consulta}&camada=a${argila}`);
  expect(leitura, "a resposta HTTP deve reunir topo e camadas no mesmo instantâneo").toMatchObject({
    de, ate, em: agora,
    topo: { porFactory: { ceramica: { custo: { nanoUsd: 4_000_000_000 } } } },
    camadasRaiz: { total: { chamadas: 2 } },
    camadas: { total: { chamadas: 1 } },
  });
  const ceramica = gastos.linhas.filter((linha: { dia: string; factory: string }) =>
    linha.factory === "ceramica" && linha.dia >= de && linha.dia <= ate);
  expect(ceramica.map((linha: { dia: string; chamadas: number; nano: number }) =>
    [linha.dia, linha.chamadas, linha.nano]).sort()).toEqual([
    [de, 1, 2_000_000_000], ["2026-12-22", 1, 2_000_000_000],
  ]);
  expect(gastos.corte).toBe(corte);
  expect((await app.json(`${consulta}&camada=a${sementes}`)).leitura.camadas).toBeNull();

  const pedidos: URL[] = [];
  page.on("request", (pedido) => pedidos.push(new URL(pedido.url())));
  const resposta = page.waitForResponse((r) => {
    const url = new URL(r.url());
    return url.pathname === "/api/tokenomics" && url.searchParams.get("recorte") === "1"
      && url.searchParams.get("factory") === "ceramica" && url.searchParams.get("periodo") === "semana"
      && url.searchParams.get("camada") === `a${argila}`;
  });
  await page.goto(app.url(`/tokenomics?periodo=semana&factory=ceramica&camada=a${argila}`));
  expect((await (await resposta).json()).leitura).toMatchObject({ de, ate, em: agora });
  await expect(page.getByTestId("recorte")).toContainText("Cerâmica Aurora");
  const lida = new Date(agora);
  const fuso = { timeZone: "America/Sao_Paulo" } as const;
  const horaDaLeitura = `Leitura em ${lida.toLocaleDateString("pt-BR", fuso)} às ${lida.toLocaleTimeString("pt-BR", fuso)} (Brasília)`;
  await expect(page.getByText(horaDaLeitura, { exact: false })).toBeVisible();
  await expect(page.getByTestId("tokenomics-topo-equivalente")).toContainText(/US\$\s*4,00/);
  await expect(page.getByTestId("tokenomics-topo-dia-item").filter({ hasText: /21\/12/ })).toContainText(/US\$\s*2,00/);
  await expect(page.locator("#b1")).toContainText("execuções não sintéticas");
  await expect(page.locator("#camadas")).toContainText("1 linhas de uso no nível aberto");
  await expect(page.locator("#centavo [data-total]")).toContainText(/US\$\s*4,00/);
  await expect(page.locator("#centavo")).toContainText("2 chamadas ao modelo");
  await expect(page.locator("#centavo")).toContainText("incluindo registros sintéticos");
  await expect(page.locator("#centavo")).toContainText("em leitura separada até o corte");
  const beaba = page.getByRole("group", { name: "Como os tokens viraram trabalho", exact: true });
  await expect(beaba).toHaveAccessibleDescription(/leitura separada, com instante próprio/);
  await expect(beaba).toContainText("não é limitada pelo histórico da página");
  await expect.poll(() => pedidos.some((url) => url.pathname === "/api/tokenomics/chamadas"
    && url.searchParams.get("de") === de && url.searchParams.get("ate") === ate
    && url.searchParams.get("factory") === "ceramica" && url.searchParams.get("quantas") === "5"
    && url.searchParams.get("corte") === corte)).toBe(true);
  expect(pedidos.map((url) => url.pathname)).not.toContain("/api/dashboard");
  expect(pedidos.some((url) => url.pathname === "/api/tokenomics/camadas"
    && url.searchParams.get("camada") === `a${argila}`)).toBe(false);
});

test("B-2: Tokenomics marca desconhecido ou ausente como não declarada; Execuções e Traces mostram o gravado", async ({ page, start }) => {
  const app = await start(fixture());
  const { chamadas } = await app.json(`/api/tokenomics/chamadas?${new URLSearchParams({ de, ate, corte, quantas: "5" })}`);
  expect(chamadas.map((chamada: { trace: number; quem: string | null }) =>
    [chamada.trace, chamada.quem])).toEqual([
    [esmalte, "especialidade não declarada"], [sementes, "especialidade não declarada"], [argila, "genai-architect"],
  ]);

  const { runs } = await app.json("/api/runs");
  expect(runs.find((run: { id: number }) => run.id === argila)).toMatchObject({ especialista: `${prefixo}: genai-architect` });
  expect(runs.find((run: { id: number }) => run.id === esmalte)).toMatchObject({ especialista: `${prefixo}: desconhecida` });
  const { trace } = await app.json(`/api/traces/${argila}`);
  expect(trace.especialista).toBe(`${prefixo}: genai-architect`);

  await page.goto(app.url("/tokenomics?periodo=semana"));
  await expect(page.locator("#centavo [data-chamada] .centavo-quem")).toHaveText([
    "especialidade não declarada", "especialidade não declarada", "genai-architect",
  ]);
});

test("B-1: a janela 24h explica que os totais usam dias civis inteiros", async ({ page, start }) => {
  const app = await start(fixture());
  await page.goto(app.url("/tokenomics?periodo=24h"));
  await expect(page.locator("#b1")).toContainText("dias civis inteiros de São Paulo");
  await expect(page.locator("#beaba-leitura")).toContainText("janela móvel de 24 horas");
});

test("B-1 A1-CROSS-CHECK: a primeira leitura mantém o mesmo corte nas três visões de custo", async ({ page, start }) => {
  const env: StartOpts["env"] = { OBS_NOW: agora };
  const inicioDaSemana = "2026-12-21T03:00:00.000Z";
  const antesDaSemana = "2026-12-21T02:00:00.000Z";
  const fimDaArgila = "2026-12-21T05:00:00.000Z";
  const inicioDoAvulso = "2026-12-22T15:00:00.000Z";
  const chamadaAvulsa = "2026-12-22T16:00:00.000Z";
  const chamadaNova = "2026-12-22T17:00:00.000Z";
  const avulso = 9010;
  const inserirChamada = (db: ReturnType<typeof openDb>, id: string, runId: number, ts: string, tokens: number) => {
    db.raw.prepare(`INSERT INTO usage
      (source, message_id, run_id, ts, provider, model, input, output,
       cache_write_short, cache_write_long, cache_read, src_path, src_line, read_at, origins)
      VALUES ('fixture', ?, ?, ?, 'anthropic', 'claude-sonnet-5-6', ?, 0,
              0, 0, 0, 'conta-inventada.jsonl', 1, ?, '[]')`).run(id, runId, ts, tokens, agora);
  };
  const app = await start({
    env,
    prepare(dir) {
      env.OBS_FACTORIES = join(dir, "conta-factories.yaml");
      writeFileSync(env.OBS_FACTORIES, "- id: ceramica\n  nome: Cerâmica Aurora\n  repos: [ceramica]\n");
      env.OBS_DB = join(dir, "conta.db");
      const db = openDb(env.OBS_DB);
      try {
        const execucao = db.raw.prepare(`INSERT INTO run
          (id, external_id, source, kind, project, cwd, started_at, ended_at)
          VALUES (?, ?, 'claude-code', 'main', ?, ?, ?, ?)`);
        execucao.run(argila, "argila-antiga", "ceramica", "/fixture/ceramica", antesDaSemana, fimDaArgila);
        execucao.run(avulso, "vaso-aberto", "avulso", "/fixture/avulso", inicioDoAvulso, null);
        const mensagem = db.raw.prepare(`INSERT INTO event
          (run_id, ts, type, name, body, src_path, src_line, read_at, key)
          VALUES (?, ?, 'message', 'user', 'pedido inventado de cerâmica', 'conta-inventada.jsonl', ?, ?, ?)`);
        mensagem.run(argila, "2026-12-21T03:06:00.000Z", 1, agora, "mensagem-argila");
        mensagem.run(avulso, "2026-12-22T15:54:00.000Z", 2, agora, "mensagem-avulsa");
        inserirChamada(db, "domingo", argila, antesDaSemana, 1_000_000);
        inserirChamada(db, "segunda", argila, inicioDaSemana, 1_000_000);
        inserirChamada(db, "terça", avulso, chamadaAvulsa, 1_000_000);
      } finally {
        db.close();
      }
    },
  });

  // O intervalo civil evita a resposta semanal pré-aquecida do Dashboard na base.
  const periodo = new URLSearchParams({ periodo: "intervalo", from: de, to: ate });
  const antes = await app.json(`/api/dashboard?${periodo}&prova=antes-da-chegada`);
  expect(antes.custo.nanoUsd, "controle antes da chegada").toBe(4_000_000_000);

  await page.clock.install({ time: new Date(agora) });
  await page.clock.pauseAt(new Date(Date.parse(agora) + 1_000));
  const lerTokenomics = (url: URL) => url.pathname === "/api/tokenomics";
  await page.route(lerTokenomics, async (route) => {
    const primeira = await route.fetch();
    const db = openDb(env.OBS_DB!);
    try {
      // A primeira coleta já terminou. O cartão da base só pede sua conta quando recebe esta resposta.
      inserirChamada(db, "chegou-entre-coletas", avulso, chamadaNova, 500_000);
    } finally {
      db.close();
    }
    await route.fulfill({ response: primeira });
  }, { times: 1 });

  const instantesDoDashboard: string[] = [];
  page.on("response", (r) => {
    if (new URL(r.url()).pathname === "/api/dashboard") {
      const instante = r.headers()["x-dados-de"];
      if (instante) instantesDoDashboard.push(instante);
    }
  });
  const primeira = page.waitForResponse((r) => lerTokenomics(new URL(r.url())));
  await page.goto(app.url(`/tokenomics?periodo=intervalo&de=${de}&ate=${ate}`));
  const resposta = await primeira;
  expect(resposta.ok()).toBe(true);
  const dados = await resposta.json();
  expect(dados.gastos.corte).toBe(chamadaAvulsa);

  const centavo = page.locator("#centavo [data-total]");
  const serie = page.getByTestId("tokenomics-topo-dia-item").locator(".topo-dia-valor");
  const cartao = page.getByTestId("tokenomics-topo-equivalente").locator("dd").first();
  // US$ 2 na segunda (execução começou no domingo) + US$ 2 na terça (aberta e sem factory).
  await expect(centavo).toHaveText("US$ 4,00");
  await expect(serie).toHaveText(["US$ 2,00", "US$ 2,00", "sem dado"]);
  await expect(cartao).toHaveText(/US\$/);
  const custoCartao = await cartao.innerText();

  const depois = await app.json(`/api/dashboard?${periodo}&prova=apos-chegada`);
  expect(depois.custo.nanoUsd, "uma coleta posterior inclui mais US$ 1").toBe(5_000_000_000);

  const horasCartao = await page.getByTestId("tokenomics-topo-horas").locator("li b").first().innerText();
  await page.getByRole("button", { name: "Horas de execução", exact: true }).click();
  // O gráfico mede intervalos de atividade: 6 min em cada dia com uso.
  await expect(serie).toHaveText(["0,1 h", "0,1 h", "sem dado"]);
  const horasSerie = await serie.allTextContents();
  console.log(JSON.stringify({
    corteCentavo: dados.gastos.corte, instanteDaResposta: resposta.headers()["x-dados-de"],
    custoCartao, custoSerieUsd: 4, custoCentavoUsd: 4, custoDepoisNanoUsd: depois.custo.nanoUsd,
    instantesDoDashboard, horasCartao, horasSerie,
    tempoDashboardAntesMs: antes.tempo.ms, tempoDashboardDepoisMs: depois.tempo.ms,
  }));
  expect(custoCartao, "A1-CROSS-CHECK: o cartão deve ficar no corte de US$ 4 do gráfico e do Centavo").toBe("US$ 4,00");
});
