// F10b nascimentos-til: o caminho padrão do registro de nascimento (`~/.local/state/...`) é expandido para a pasta do usuário;
// antes ele ficava com o til, a leitura dava ENOENT e o registro valia vazio na máquina real.
import { writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";
import { loadConfig } from "../../src/server/config";
import { tmp } from "./helpers";

const lerCom = (conteudo: object) => {
  const path = join(tmp(), "observatory.json");
  writeFileSync(path, JSON.stringify(conteudo));
  return loadConfig(path) as any;
};

test("N-1 padrão do nascimentos sem til; valor dado com til também; null desliga", () => {
  expect(lerCom({}).nascimentos).toBe(join(homedir(), ".local", "state", "fabrica", "nascimentos.jsonl"));
  expect(lerCom({ nascimentos: "~/x/nasc.jsonl" }).nascimentos).toBe(join(homedir(), "x", "nasc.jsonl"));
  expect(lerCom({ nascimentos: null }).nascimentos).toBeNull();
});

test("N-2 os outros padrões opcionais seguem como eram", () => {
  const c = lerCom({});
  expect(c.codex_state).toBeNull();
  expect(c.orca_bin).toBe("orca");
});
