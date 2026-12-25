// Folha config-neutra-cfg (tarefa 278, parte 1): o config que vem no projeto não tem pasta nem filtro do dono.
// Os padrões do código também são []; os outros padrões (orca_bin "orca", orca_dados ~/.orca) não mudam.
// Fixtures sintéticas: pastas temporárias. Contagem: CFG-1..3 (3 testes); eval por prefixo: -t "CFG-".
import { readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";
import { loadConfig } from "../../src/server/config";
import { tmp } from "./helpers";

describe("config-neutra-cfg: configuração do projeto", () => {
  test("CFG-1 sem as chaves de pasta e de filtro, o padrão é lista vazia", () => {
    const path = join(tmp(), "observatory.json");
    writeFileSync(path, "{}");
    const c = loadConfig(path);
    expect(c.factory_repos).toEqual([]);
    expect(c.default_project_filter).toEqual([]);
  });

  test("CFG-2 o config que vem no projeto não tem pasta nem filtro", () => {
    const raw = JSON.parse(readFileSync(fileURLToPath(new URL("../../config/observatory.json", import.meta.url)), "utf8"));
    expect(raw.factory_repos).toEqual([]);
    expect(raw.default_project_filter).toEqual([]);
  });

  test("CFG-3 (guarda) os outros padrões seguem: orca_bin 'orca' e a pasta de dados do Orca em ~/.orca", () => {
    const path = join(tmp(), "observatory.json");
    writeFileSync(path, "{}");
    const c = loadConfig(path);
    expect(c.orca_bin).toBe("orca");
    expect(c.orca_dados).toBe(join(homedir(), ".orca"));
  });
});
