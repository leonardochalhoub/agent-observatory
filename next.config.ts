import type { NextConfig } from "next"
import { reescritas } from "./src/lib/endereco"

// agentRules: o `next dev` não escreve AGENTS.md no repo. OBS_ATUALIZADO_EM: a hora da compilação, que o rodapé mostra
const config: NextConfig = { env: { OBS_ATUALIZADO_EM: new Date().toISOString() }, poweredByHeader: false, agentRules: false, experimental: { agentUpgrade: false, agentFeedback: false }, rewrites: async () => reescritas() }

export default config
