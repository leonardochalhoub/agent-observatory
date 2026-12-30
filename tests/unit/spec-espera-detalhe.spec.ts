import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { REPO } from "./helpers";

const spec = readFileSync(join(REPO, "src/components/Spec.tsx"), "utf8");
const pagina = readFileSync(join(REPO, "src/app/tarefas/[numero]/page.tsx"), "utf8");

describe("T-20261222-spec-espera-detalhe", () => {
  test("B-1: o call site habilita Spec somente quando o detalhe está ok", () => {
    expect(pagina).toMatch(/useSpec\(numero,\s*carga\.estado\s*===\s*["']ok["']\s*,\s*encerrada\s*\)/);
  });

  test("B-2: useSpec exige a habilitação sem valor padrão", () => {
    expect(spec).toMatch(/export function useSpec\(numero:\s*string,\s*habilitada:\s*boolean,\s*parado\s*=\s*false\)/);
    expect(spec).not.toMatch(/useSpec\([^)]*habilitada\s*=\s*/);
  });

  test("B-3: estados não prontos não iniciam consulta", () => {
    expect(spec).toMatch(/if\s*\(!habilitada\)\s*return/);
    expect(spec).toMatch(/fetch\(`\/api\/tarefas\/\$\{encodeURIComponent\(numero\)\}\/spec/);
  });

  test("B-4: ao habilitar, consulta Spec com número e mantém as ações de atualização", () => {
    expect(spec).toMatch(/useEffect\([\s\S]*?if\s*\(!habilitada\)\s*return[\s\S]*?busca\(undefined,\s*semTrocar\)/);
    expect(spec).toMatch(/escolhe:\s*\(versao\)/);
    expect(spec).toMatch(/tentar:\s*\(\)\s*=>/);
  });

  test("B-5: apresentação e composição da aba continuam usando o mesmo componente e props", () => {
    expect(pagina).toMatch(/<Spec\s+busca=\{spec\}\s+alvo=\{alvo\}\s+tarefa=\{t\.titulo\}/);
    expect(spec).toMatch(/export function Spec\(/);
  });

  test("B-6: a integração fica no hook e no call site previstos", () => {
    expect(pagina).toContain("useSpec(numero, carga.estado === \"ok\", encerrada)");
    expect(spec).toContain("export function useSpec(numero: string, habilitada: boolean, parado = false)");
  });
});
