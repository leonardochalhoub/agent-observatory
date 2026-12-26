import { defineConfig } from "@playwright/test"
import { temporariosNaMemoria } from "./tests/temporarios"

temporariosNaMemoria()

// Em máquinas sem libasound2 o chromium não abre: exporte LD_LIBRARY_PATH apontando
// para um diretório com libasound.so.2, ou rode `npx playwright install-deps chromium`.
// sem webServer: cada spec sobe o servidor de que precisa
export default defineConfig({ testDir: "tests/e2e", use: { actionTimeout: 10_000 }, expect: { timeout: 15_000 } })
