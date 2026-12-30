// Tarefa 352, a trava: escritor novo de arquivo reprova. Quem acrescentar um põe o arquivo no catálogo (src/server/catalogo.ts)
// e na conta abaixo. Só enxerga a escrita pelo node:fs; comando externo e biblioteca ficam de fora.
import { readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { expect, test } from "vitest";
import { CATALOGO } from "../../src/server/catalogo";
import { REPO, walk } from "./helpers";

/** arquivo → chamadas que criam ou escrevem conteúdo */
const ESCRITORES: Record<string, number> = {
  "scripts/factory-toolkit.mjs": 1, // grava factory-toolkit/ e registra a cópia no Git
  "scripts/horas.ts": 2, // docs/horas.json e os README
  "scripts/reconcile.ts": 2, // reconcile.json e a cópia temporária do banco do Codex
  "src/server/agile/pessoas.ts": 1, // pessoas.json
  "src/server/agile/planos.ts": 1, // planos/<impressao>.jsonl
  "src/server/agile/rituais.ts": 1, // rituais.jsonl
  "src/server/agile/sprints.ts": 1, // sprints.jsonl
  "src/server/agile/subtarefas.ts": 1, // subtarefas.jsonl
  "src/server/db.ts": 1, // cria o banco
  "src/server/esperas-guardadas.ts": 1, // esperas.jsonl
  "src/server/painel-arquivo.ts": 1, // painel.jsonl
  "src/server/respostas-arquivo.ts": 1, // cache respostas-prontas.json autorizada pela folha (B-2)
  "src/server/vigia.ts": 1, // ligado.json
  "src/app/api/teste-simples/route.ts": 1, // histórico local teste-simples.jsonl
  "src/app/api/teste-simples/giro/route.ts": 1, // histórico local giro.jsonl, fora do repositório
};
const ESCRITA = /(?<![.\w])(?:writeFile|writeFileSync|appendFile|appendFileSync|copyFile|copyFileSync|cp|cpSync|createWriteStream|writeSync|writevSync)\(|(?<![.\w])open(?:Sync)?\([^)\n]*["'](?:a|w|r\+)/g;

test("CE-2 planos/<impressao>.jsonl tem catálogo para os campos diretos", () => {
  const linha = CATALOGO.arquivos["planos/<impressao>.jsonl"]?.tipos.linha;
  expect(linha).toBeDefined();
  expect(Object.keys(linha!).sort()).toEqual(["em", "id", "itens", "origem"]);
});

test("CE-1 só os escritores conhecidos gravam arquivo", () => {
  const achados: Record<string, number> = {};
  for (const f of ["src", "scripts"].flatMap((d) => walk(join(REPO, d))).filter((f) => /\.(ts|tsx|js|jsx|mjs|cjs)$/.test(f))) {
    const fonte = readFileSync(f, "utf8");
    const nome = relative(REPO, f);
    // só import nomeado: outra forma esconderia a chamada desta conta
    expect(fonte, nome).not.toMatch(/import\s+(?:\*\s+as\s+\w+|\w+)\s+from\s+["'](?:node:)?fs(?:\/promises)?["']|(?:require|import)\(\s*["'](?:node:)?fs/);
    expect(fonte, nome).not.toMatch(/(?:writeFile|appendFile|copyFile|createWriteStream|writeSync)\w*\s+as\s+\w+/);
    const n = fonte.match(ESCRITA)?.length ?? 0;
    if (n) achados[nome] = n;
  }
  expect(achados).toEqual(ESCRITORES);
});
