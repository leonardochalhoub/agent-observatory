// F65 folha 5: a chamada de ferramenta aparece como o agente escreveu, sem a embalagem JSON. Dados sintéticos.
import { describe, expect, it } from "vitest";
import { chamadaLegivel } from "../../src/lib/chamada-legivel";

const j = (v: unknown) => JSON.stringify(v);
const CODEX = 'await tools.exec({ cmd: "a\\nb" });\ntext("x")';

describe("chamadaLegivel", () => {
  it.each([
    ["CL-1: o comando vem primeiro, sem rótulo e com as quebras; os outros campos, embaixo", j({ description: "Confere", command: 'python3 -c "\nimport os\nprint(1)"', timeout: 120000 }), 'python3 -c "\nimport os\nprint(1)"\n\ndescription: Confere\ntimeout: 120000'],
    ["CL-2: só o comando", j({ command: "ls" }), "ls"],
    ["CL-3: a barra e o n que o agente digitou ficam", j({ command: "printf 'a\\nb'" }), "printf 'a\\nb'"],
    ["CL-4: nas outras ferramentas, um campo por linha; o texto com quebra desce para baixo do nome", j({ file_path: "/x/a.ts", old_string: "a\nb", new_string: "c", replace_all: false }), "file_path: /x/a.ts\nold_string:\na\nb\nnew_string: c\nreplace_all: false"],
    ["CL-5: lista e objeto saem em JSON recuado", j({ questions: [{ q: "x" }] }), 'questions:\n[\n  {\n    "q": "x"\n  }\n]'],
    ["CL-6: sem argumentos", "{}", "{}"],
    ["CL-7: texto livre (Codex) com quebra de verdade fica como veio", CODEX, CODEX],
    ["CL-8: cortada no banco no meio do comando", '{"command":"cd /x\\nnpm te', "cd /x\nnpm te"],
    ["CL-9: cortada bem na barra de um escape", '{"command":"cd /x\\nnpm \\', "cd /x\nnpm "],
    ["CL-10: o segredo removido levou a barra da aspa e não há JSON: só os escapes viram texto", '{"command":"curl -H \\"x: [REDIGIDO:token]" -s\\nls"}', '{"command":"curl -H "x: [REDIGIDO:token]" -s\nls"}'],
    ["CL-11: JSON que não é objeto fica como veio", '"só texto"', '"só texto"'],
    ["CL-12: campo vazio e campo nulo", j({ path: "", glob: null, pattern: "a" }), "path: \nglob: null\npattern: a"],
  ])("%s", (_nome, veio, mostra) => {
    expect(chamadaLegivel(veio)).toBe(mostra);
  });
});
