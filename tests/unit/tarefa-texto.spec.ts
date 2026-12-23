// F26 folha tarefa-pagina: o estado da tarefa em português, a frase de quem ainda não chamou supervisor, a ordem e o nome dos despachos e o resumo em blocos.
import { describe, expect, it } from "vitest";
import { blocos, desde, estadoDaTarefa, nomeDoDespacho, ordemDosDespachos, pedacos, semSupervisor } from "../../src/lib/tarefa";

const AGORA = Date.parse("2026-12-23T01:40:00Z"); // 22/12, 22h40 em São Paulo
const TAREFA = "Arquitetura mais bonita e fluida, com um brilho de cor própria para cada estado";

describe("tarefa na tela", () => {
  it("TT-1: todo estado do Orca vira ícone, texto e cor; estado novo ou ausente não sai cru", () => {
    const de = (e: string | null) => { const { icone, texto, cor } = estadoDaTarefa(e); return [icone, texto, cor]; };
    expect(["planned", "in_progress", "needs_you", "waiting", "done", "canceled"].map(de)).toEqual([
      ["◌", "Planejada", "criado"],
      ["●", "Em andamento", "andamento"],
      ["◐", "Esperando você", "esperando"],
      ["◐", "Esperando", "esperando"],
      ["✓", "Concluída", "concluido"],
      ["–", "Cancelada", "sem-resultado"],
    ]);
    expect(de("working")).toEqual(["?", "Estado desconhecido", "sem-sinal"]);
    expect(de(null)).toEqual(["?", "Estado desconhecido", "sem-sinal"]);
  });

  it("TT-2: a hora de São Paulo no mesmo dia; com o dia quando é outro", () => {
    expect(desde("2026-12-23T00:13:00Z", AGORA)).toBe("21:13");
    expect(desde("2026-12-22T02:13:00Z", AGORA)).toBe("21/12 às 23:13");
  });

  it("TT-3: sem supervisor, diz a situação e só promete a arquitetura quando ela ainda pode aparecer", () => {
    const depois = "A arquitetura aparece aqui quando o supervisor for chamado.";
    expect(semSupervisor("planned", "2026-12-23T00:13:00Z", "bot-a", AGORA)).toEqual(["Na fila desde 21:13", depois]);
    expect(semSupervisor("planned", null, "bot-a", AGORA)).toEqual(["Na fila", depois]);
    expect(semSupervisor("in_progress", null, "bot-a", AGORA)).toEqual(["Em andamento na conversa de bot-a, sem supervisor até agora", depois]);
    expect(semSupervisor("needs_you", null, "bot-a", AGORA)).toEqual(["Esperando a sua resposta, sem supervisor até agora", depois]);
    expect(semSupervisor("waiting", null, "bot-a", AGORA)).toEqual(["Esperando, sem supervisor até agora", depois]);
    expect(semSupervisor("canceled", null, "bot-a", AGORA)).toEqual(["Cancelada antes de chamar um supervisor", null]);
    expect(semSupervisor("done", null, "bot-a", AGORA)).toEqual(["Feita na conversa de bot-a, sem chamar supervisor", null]);
  });

  it("TT-4: despacho vivo vem primeiro, depois do mais recente para o mais antigo; o número é o da ordem de início", () => {
    const d = (inicio: string | null, codigo: string | null) => ({ inicio, estadoAgente: codigo === null ? null : { codigo: codigo as never } });
    const lista = [d("2026-12-22T10:00:00Z", "esperando"), d("2026-12-22T11:00:00Z", "concluido"), d("2026-12-22T12:00:00Z", "falhou"), d("2026-12-22T13:00:00Z", null), d(null, null)];
    expect(ordemDosDespachos(lista).map((x) => x.n)).toEqual([1, 4, 3, 2, 5]);
    expect(ordemDosDespachos(lista)[0]!.d).toBe(lista[0]);
    expect(lista.map((x) => x.inicio?.slice(11, 13))).toEqual(["10", "11", "12", "13", undefined]);
  });

  it("TT-5: o nome do despacho não repete o título da tarefa, nem o que a Orca cortou em 80 letras", () => {
    const inicio = "2026-12-23T01:29:47Z";
    expect(nomeDoDespacho(`${TAREFA} · o giro de cada um`, TAREFA, inicio, AGORA)).toBe("O giro de cada um");
    expect(nomeDoDespacho("Arquitetura mais bonita e fluida, com um brilho de cor própria para cada esta...", TAREFA, inicio, AGORA)).toBe("Supervisor chamado às 22:29");
    expect(nomeDoDespacho("Arquitetura mais bonita e fluida, com um brilho de cor própria para cada est…", TAREFA, inicio, AGORA)).toBe("Supervisor chamado às 22:29");
    expect(nomeDoDespacho(TAREFA, TAREFA, "2026-12-21T01:29:47Z", AGORA)).toBe("Supervisor chamado em 20/12 às 22:29");
    expect(nomeDoDespacho(TAREFA, TAREFA, null, AGORA)).toBe("Supervisor chamado");
    expect(nomeDoDespacho("Retome a folha", TAREFA, inicio, AGORA)).toBe("Retome a folha");
  });

  it("TT-6: negrito e código viram pedaços, e nenhum ** sobra na tela", () => {
    expect(pedacos("um **dois** `três` quatro")).toEqual([
      { tipo: "texto", texto: "um " }, { tipo: "forte", texto: "dois" }, { tipo: "texto", texto: " " }, { tipo: "codigo", texto: "três" }, { tipo: "texto", texto: " quatro" },
    ]);
    expect(pedacos("aberto ** sem par").map((p) => p.texto).join("")).toBe("aberto  sem par");
    expect(pedacos("<b>não é html</b>")).toEqual([{ tipo: "texto", texto: "<b>não é html</b>" }]);
  });

  it("TT-7: parágrafos, listas, numeradas e títulos; a linha recuada continua o item", () => {
    const b = blocos("Primeira.\nSegunda.\n\n- um\n- dois\n  continua\n\n1. a\n2) b\n\n## Título\r\n\r\nFim");
    expect(b.map((x) => x.tipo)).toEqual(["paragrafo", "lista", "numerada", "titulo", "paragrafo"]);
    const texto = (l: { texto: string }[]) => l.map((p) => p.texto).join("");
    expect("linhas" in b[0]! && b[0].linhas.map(texto)).toEqual(["Primeira.", "Segunda."]);
    expect("itens" in b[1]! && b[1].itens.map(texto)).toEqual(["um", "dois continua"]);
    expect("itens" in b[2]! && b[2].itens.map(texto)).toEqual(["a", "b"]);
    expect(blocos("")).toEqual([]);
    expect(blocos("  \n\n ")).toEqual([]);
  });
});
