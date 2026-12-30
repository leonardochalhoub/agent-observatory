// F79 parte 4 (papeis-e-estados): estado, motivo, origem, papel, catálogo e frases da tarefa nos três idiomas.
// O valor gravado no banco (TIPO_JUIZ, catalogOf, o effort da fonte, o nome do despacho) não muda: quem troca a palavra é a tela.
import { afterEach, describe, expect, test } from "vitest";
import { estadoDaCaixa, type NoCaixa } from "../../src/lib/caixa";
import { CODIGOS_ESTADO, TEXTO_ESTADO } from "../../src/lib/estado";
import { esforcoTexto } from "../../src/lib/esforco";
import { catalogOf, catalogoNaTela, especialistaRotulo, papelNaTela, rotuloPapel, TIPO_JUIZ, tipoDoJuiz, tiposDoGrupo } from "../../src/lib/papel";
import { define, traduz, type Idioma } from "../../src/lib/idioma";
import { nomeDoDespacho, semSupervisor } from "../../src/lib/tarefa";

const AGORA = Date.parse("2026-12-23T01:40:00Z"); // 22/12, 22h40 em São Paulo
const TAREFA = "Arquitetura mais bonita e fluida, com um brilho de cor própria para cada estado";
const IDIOMAS: Idioma[] = ["pt", "es", "en"];

afterEach(() => define("pt"));
/** O mesmo cálculo nos três idiomas, na ordem pt, es, en. */
const nos3 = <T>(f: () => T): T[] =>
  IDIOMAS.map((i) => {
    define(i);
    return f();
  });

describe("PE: estados, motivos e origens", () => {
  // PE-1: todo estado tem texto nos três; o português volta igual
  test("PE-1: cada estado da caixa tem texto nos três idiomas, e o português volta igual", () => {
    for (const codigo of CODIGOS_ESTADO) {
      const [pt, es, en] = nos3(() => traduz(TEXTO_ESTADO[codigo]));
      expect(pt).toBe(TEXTO_ESTADO[codigo]);
      expect(es.trim(), codigo).not.toBe("");
      expect(en, codigo).not.toBe(pt); // inglês sempre difere do português: "Criado" vira "Created"
    }
    // esperando: o WORKER em maiúsculas (era "Esperando worker")
    expect(TEXTO_ESTADO.esperando).toBe("Esperando WORKER");
    expect(nos3(() => traduz(TEXTO_ESTADO.esperando))).toEqual(["Esperando WORKER", "Esperando a un WORKER", "Waiting for a WORKER"]);
  });

  // PE-2: motivo e origem do veredito do JUIZ, e a origem do registro da Factory
  test("PE-2: o motivo e a origem do veredito do JUIZ saem nos três; o registro da Factory também", () => {
    const juiz: NoCaixa = {
      id: 4, name: "Juiz sintético", papel: "juiz", role: "judge", status: "done", statusInferred: false,
      judgment: { verdict: "REFUTED por 2 critérios" }, own: { startedAt: null, endedAt: null },
    };
    const caixa = estadoDaCaixa(juiz);
    expect(caixa).toMatchObject({ codigo: "falhou", motivo: "o JUIZ não aceitou o resultado", prova: "veredito do JUIZ" });
    expect(nos3(() => traduz(caixa.motivo!))).toEqual([
      "o JUIZ não aceitou o resultado",
      "el JUEZ no aceptó el resultado",
      "the JUDGE did not accept the result",
    ]);
    expect(nos3(() => traduz(caixa.texto))[2]).not.toBe(caixa.texto); // "Refutado" tem tradução
    expect(nos3(() => traduz(caixa.prova))).toEqual(["veredito do JUIZ", "veredicto del JUEZ", "JUDGE's verdict"]);
    expect(nos3(() => traduz("veredito do JUIZ no registro da Factory"))).toEqual([
      "veredito do JUIZ no registro da Factory",
      "veredicto del JUEZ en el registro de la Factory",
      "JUDGE's verdict in the Factory record",
    ]);
    expect(nos3(() => traduz("registro da Factory"))).toEqual(["registro da Factory", "registro de la Factory", "Factory record"]);
  });
});

describe("PE: papéis e catálogo", () => {
  // PE-3: papel sempre em maiúsculas; executor é WORKER
  test("PE-3: SUPERVISOR, WORKER, SUB-WORKER e JUIZ saem em maiúsculas nos três; executor conta como WORKER", () => {
    const papeis = ["supervisor", "worker", "executor", "sub-worker", "juiz"] as const;
    const linha = ["SUPERVISOR", "WORKER", "WORKER", "SUB-WORKER", "JUIZ"];
    expect(nos3(() => papeis.map((papel) => rotuloPapel({ papel, especialista: null })))).toEqual([linha, linha.map((x) => (x === "JUIZ" ? "JUEZ" : x)), linha.map((x) => (x === "JUIZ" ? "JUDGE" : x))]);
    expect(nos3(() => rotuloPapel({ papel: "agente", especialista: null, semEspecialista: "conversa direta, sem especialista" }))).toEqual([
      "conversa direta",
      "conversación directa",
      "direct conversation",
    ]);
  });

  // o painel lê registros de outras versões: papel que ele não conhece não pode derrubar a página da arquitetura
  test("PE-3b: papel que o painel não conhece sai como veio, nos três", () => {
    const novo = "judge" as Parameters<typeof papelNaTela>[0];
    expect(nos3(() => [papelNaTela(novo), rotuloPapel({ papel: novo, especialista: null })])).toEqual([["judge", "judge"], ["judge", "judge"], ["judge", "judge"]]);
    expect(nos3(() => papelNaTela("juiz"))).toEqual(["JUIZ", "JUEZ", "JUDGE"]);
  });

  // PE-4: o tipo do juiz e o catálogo saem na tela; o valor gravado não muda
  test("PE-4: tipo do juiz e catálogo saem na tela; o valor gravado no banco continua igual", () => {
    expect(TIPO_JUIZ.codigo).toBe("juiz de código e SQL");
    expect(nos3(() => tipoDoJuiz(TIPO_JUIZ.codigo))).toEqual(["JUIZ de código e SQL", "JUEZ de código y SQL", "Code and SQL JUDGE"]);
    expect(nos3(() => tipoDoJuiz(""))).toEqual(["JUIZ (tipo não registrado)", "JUEZ (tipo no registrado)", "JUDGE (type not recorded)"]);
    // tipo que o banco não conhece: sai como veio, depois de "JUIZ · "
    expect(nos3(() => tipoDoJuiz("tipo novo"))).toEqual(["JUIZ · tipo novo", "JUIZ · tipo novo", "JUIZ · tipo novo"]);

    expect(catalogOf("claude-best-practices-specialist", "3")).toBe("Fábrica");
    expect(nos3(() => catalogoNaTela("Fábrica"))).toEqual(["Factory", "Factory", "Factory"]);
    expect(nos3(() => catalogoNaTela("Converge/Fábrica"))).toEqual(["Converge/Factory", "Converge/Factory", "Converge/Factory"]);
    expect(nos3(() => catalogoNaTela("embutido do Claude Code"))).toEqual(["embutido do Claude Code", "integrado en Claude Code", "built into Claude Code"]);
    expect(nos3(() => catalogoNaTela("outro"))).toEqual(["outro", "otro", "other"]);
    expect(nos3(() => catalogoNaTela("AgentSpec"))).toEqual(["AgentSpec", "AgentSpec", "AgentSpec"]);
    expect(nos3(() => especialistaRotulo({ especialista: "bp-x", catalogo: "Fábrica" }))).toEqual(["bp-x (Factory)", "bp-x (Factory)", "bp-x (Factory)"]);
  });

  test("PE-4b: a contagem de tipos de juiz do grupo sai no idioma; juiz sem tipo não entra", () => {
    const j = (judgeType: string | null) => ({ judgment: { judgeType } });
    expect(nos3(() => tiposDoGrupo([j(TIPO_JUIZ.codigo), j(TIPO_JUIZ.codigo), j(TIPO_JUIZ.fidelidade), j(null)]))).toEqual([
      ["2 de código e SQL", "1 de fidelidade dos números"],
      ["2 de código y SQL", "1 de fidelidad de los números"],
      ["2 code and SQL", "1 number accuracy"],
    ]);
  });
});

describe("PE: frases da tarefa e dos despachos", () => {
  // PE-5: sem SUPERVISOR; o nome do agente (dado) sai igual
  test("PE-5: sem SUPERVISOR, a situação sai nos três; o nome do agente (dado) sai igual", () => {
    expect(nos3(() => semSupervisor("in_progress", null, "Arrumar A e B", AGORA)[0])).toEqual([
      "Em andamento na conversa de Arrumar A e B, sem SUPERVISOR até agora",
      "En curso en la conversación de Arrumar A e B, sin SUPERVISOR hasta ahora",
      "In progress in Arrumar A e B's conversation, no SUPERVISOR so far",
    ]);
    expect(nos3(() => semSupervisor("needs_you", null, "bot-a", AGORA)[0])).toEqual([
      "Esperando a sua resposta, sem SUPERVISOR até agora",
      "Esperando tu respuesta, sin SUPERVISOR hasta ahora",
      "Waiting for your reply, no SUPERVISOR so far",
    ]);
    expect(nos3(() => semSupervisor("canceled", null, "bot-a", AGORA)[0])).toEqual([
      "Cancelada antes de chamar um SUPERVISOR",
      "Cancelada antes de llamar a un SUPERVISOR",
      "Canceled before calling a SUPERVISOR",
    ]);
  });

  // PE-5b: a data de hoje e a de outro dia (a data passa por datas)
  test("PE-5b: a fila mostra a hora de hoje e, em outro dia, o dia e a hora no idioma", () => {
    expect(nos3(() => semSupervisor("planned", "2026-12-23T00:13:00Z", "bot-a", AGORA)[0])).toEqual([
      "Na fila desde 21:13",
      "En la cola desde las 21:13",
      "In the queue since 09:13 PM",
    ]);
    expect(nos3(() => semSupervisor("planned", "2026-12-21T02:13:00Z", "bot-a", AGORA)[0])).toEqual([  // 02:13Z é 23:13 de 20/12 em São Paulo
      "Na fila desde 20/12 às 23:13",
      "En la cola desde el 20/12 a las 23:13",
      "In the queue since 12/20 at 11:13 PM",
    ]);
  });

  // PE-6: o título do despacho e o da tarefa (dado) saem iguais; o nome do supervisor muda com a data
  test("PE-6: título de despacho que é dado sai igual; 'SUPERVISOR chamado' muda com o idioma e a data", () => {
    expect(nos3(() => nomeDoDespacho("Filtros", "Arrumar A e B", null, AGORA))).toEqual(["Filtros", "Filtros", "Filtros"]);
    expect(nos3(() => nomeDoDespacho("Arrumar A e B", "Filtros", null, AGORA))).toEqual(["Arrumar A e B", "Arrumar A e B", "Arrumar A e B"]);
    // as três frases do supervisor ainda não estão nas tabelas: em es e en, nenhuma pode ficar em português
    const [pt, es, en] = nos3(() => nomeDoDespacho(TAREFA, TAREFA, "2026-12-23T00:13:00Z", AGORA));
    expect(pt).toBe("SUPERVISOR chamado às 21:13");
    expect(es).toContain("21:13");
    expect(en).toContain("09:13 PM");
    expect(es).not.toMatch(/chamado/);
    expect(en).not.toMatch(/chamado/);
    const [ptOutro, esOutro, enOutro] = nos3(() => nomeDoDespacho(TAREFA, TAREFA, "2026-12-21T01:29:47Z", AGORA));
    expect(ptOutro).toBe("SUPERVISOR chamado em 20/12 às 22:29");
    expect(esOutro).toContain("20/12");
    expect(enOutro).toContain("12/20");
    expect(enOutro).toContain("10:29 PM");
    const [, , enSem] = nos3(() => nomeDoDespacho(TAREFA, TAREFA, null, AGORA));
    expect(enSem).not.toMatch(/chamado/);
  });
});

describe("PE: esforço", () => {
  // PE-7: o effort que a fonte não deu sai traduzido; o valor da fonte fica como veio
  test("PE-7: effort sem valor sai 'não registrado' traduzido; o valor da fonte fica como veio", () => {
    expect(nos3(() => esforcoTexto(null))).toEqual(["não registrado", "no registrado", "not recorded"]);
    expect(nos3(() => esforcoTexto("medium"))).toEqual(["medium", "medium", "medium"]);
  });
});
