import { fileURLToPath } from "node:url"
import { defineConfig } from "vitest/config"
import { temporariosNaMemoria } from "./tests/temporarios"

temporariosNaMemoria()

export default defineConfig({
  resolve: { alias: { "@/": fileURLToPath(new URL("./src/", import.meta.url)) } },
  test: {
    include: ["tests/{unit,integration}/**/*.{spec,test}.{ts,tsx}"],
    // integração sobe servidores e usa portas e banco: um arquivo por vez
    fileParallelism: false,
    // o registro da Factory nunca é lido nos testes: a pasta é inventada (e pode não existir)
    env: { OBS_AGILE: fileURLToPath(new URL("./tests/fixtures/agile-sem-registro", import.meta.url)) },
  },
})
