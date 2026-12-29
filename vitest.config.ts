import { tmpdir } from "node:os"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { configDefaults, defineConfig } from "vitest/config"
import { temporariosNaMemoria } from "./tests/temporarios"

temporariosNaMemoria()

export default defineConfig({
  resolve: { alias: { "@/": fileURLToPath(new URL("./src/", import.meta.url)) } },
  test: {
    include: ["tests/{unit,integration}/**/*.{spec,test}.{ts,tsx}"],
    // a cópia da Factory (factory-toolkit/) fica fora das varreduras de teste
    exclude: [...configDefaults.exclude, "factory-toolkit/**"],
    // integração sobe servidores e usa portas e banco: um arquivo por vez
    fileParallelism: false,
    // o registro da Factory nunca é lido nos testes: a pasta é temporária, nova a cada rodada (e pode não existir)
    // e nenhum teste varre as pastas de quem roda: sem raiz, a descoberta de factories não lê o computador
    env: { OBS_AGILE: join(tmpdir(), `obs-agile-teste-${process.pid}`), OBS_FACTORY_ROOTS: "", OBS_AGENTES: join(tmpdir(), "obs-sem-catalogo", "indice.jsonl") },
  },
})
