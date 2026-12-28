// Percurso do giro completo no mapa da Factory: só os registros do giro mais recente acendem. Dados inventados.
// Vai para tests/unit/percurso-giro.spec.ts. Rascunho do worker Caio: falha até o contrato de src/lib/percurso.ts existir.
import { describe, expect, it } from "vitest";
import { estadoNaEtapa, percursoDoGiro } from "../../src/lib/percurso";
import type { EtapaResumo, GiroResumo } from "../../src/server/giro";

const ETAPAS_DO_GIRO = ["pedido", "spec", "aprova", "plano", "implementa", "verifica", "evidencia", "pr", "release"];
const EM = "2026-12-27T10:00:00.000Z";

// uma etapa do giro: "feita" com hora própria, ou "falhou", ou "sem registro" (sem hora)
function etapa(id: string, estado: EtapaResumo["estado"] = "feita", em: string | null = EM): EtapaResumo {
  return { id, estado, em, ms: 10, simulado: false, prova: {}, agente: null } as unknown as EtapaResumo;
}

// as nove etapas na ordem; as que vêm depois de `ate` (exclusive) ficam "sem registro"
function giro(estado: GiroResumo["estado"], ate: string | null, falha: string | null = null): GiroResumo {
  const etapas: EtapaResumo[] = [];
  let parou = false;
  for (const id of ETAPAS_DO_GIRO) {
    if (parou) { etapas.push(etapa(id, "sem registro", null)); continue; }
    if (id === falha) { etapas.push(etapa(id, "falhou")); parou = true; continue; }
    etapas.push(etapa(id));
    if (id === ate) parou = true;
  }
  return { id: "giro-unit-1", palavra: "Aurora", em: EM, estado, etapas, totalMs: 90, totalUsd: 0 } as unknown as GiroResumo;
}

describe("percursoDoGiro", () => {
  it("giro completo: nove passos na ordem, todos do marco giro, com a hora de cada etapa", () => {
    const p = percursoDoGiro(giro("concluido", "release"));
    expect(p.passos.map((x) => x.etapa)).toEqual(ETAPAS_DO_GIRO);
    expect(p.passos).toHaveLength(9);
    for (const passo of p.passos) {
      expect(passo.marco).toBe("giro");
      expect(passo.hora).toBe(EM);
    }
    expect(p.soTeste).toBe(true);
    expect(p.situacao).toBe("parada");
    expect(p.respostaEm).toBeNull();
    expect(p.chave).toBe("giro-unit-1");
    expect(p.etapas).toEqual(ETAPAS_DO_GIRO);
  });

  it("giro falhado no verifica: para em implementa, sem verifica, pr nem release", () => {
    const p = percursoDoGiro(giro("falhou", null, "verifica"));
    expect(p.passos.map((x) => x.etapa)).toEqual(["pedido", "spec", "aprova", "plano", "implementa"]);
    expect(p.situacao).toBe("parada");
    expect(p.etapas).toEqual(ETAPAS_DO_GIRO);
  });

  it("giro em andamento: situação andando", () => {
    const p = percursoDoGiro(giro("em andamento", "plano"));
    expect(p.passos.map((x) => x.etapa)).toEqual(["pedido", "spec", "aprova", "plano"]);
    expect(p.situacao).toBe("andando");
  });

  it("sem giro (null): zero passos, chave vazia, situação parada", () => {
    const p = percursoDoGiro(null);
    expect(p.passos).toEqual([]);
    expect(p.chave).toBe("");
    expect(p.soTeste).toBe(true);
    expect(p.situacao).toBe("parada");
    expect(p.respostaEm).toBeNull();
    expect(p.etapas).toEqual(ETAPAS_DO_GIRO);
  });

  it("giro completo: release é aqui e spec é passou", () => {
    const p = percursoDoGiro(giro("concluido", "release"));
    expect(estadoNaEtapa(p.passos, "release", p.etapas)).toBe("aqui");
    expect(estadoNaEtapa(p.passos, "spec", p.etapas)).toBe("passou");
  });

  it("giro falhado: a última etapa com passo é aqui, e release não tem estado", () => {
    const p = percursoDoGiro(giro("falhou", null, "verifica"));
    expect(estadoNaEtapa(p.passos, "implementa", p.etapas)).toBe("aqui");
    expect(estadoNaEtapa(p.passos, "release", p.etapas)).toBeNull();
  });
});

describe("estadoNaEtapa sem a lista de etapas (as três da pergunta seguem como hoje)", () => {
  const marco = (etapaId: string, marcoId: "pedido" | "supervisor" | "worker") => ({ etapa: etapaId, marco: marcoId, hora: EM });

  it("pedido sozinho: pedido é aqui, plano ainda não chegou", () => {
    const passos = [marco("pedido", "pedido")] as const;
    expect(estadoNaEtapa(passos, "pedido")).toBe("aqui");
    expect(estadoNaEtapa(passos, "plano")).toBeNull();
  });

  it("pedido e implementa: plano é pulada, pedido é passou", () => {
    const passos = [marco("pedido", "pedido"), marco("implementa", "worker")] as const;
    expect(estadoNaEtapa(passos, "plano")).toBe("pulada");
    expect(estadoNaEtapa(passos, "pedido")).toBe("passou");
    expect(estadoNaEtapa(passos, "implementa")).toBe("aqui");
  });
});
