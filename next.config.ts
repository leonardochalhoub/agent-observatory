import type { NextConfig } from "next"

// agentRules: o `next dev` não escreve AGENTS.md no repo. OBS_ATUALIZADO_EM: a hora da compilação, que o rodapé mostra
const config: NextConfig = { env: { OBS_ATUALIZADO_EM: new Date().toISOString() }, poweredByHeader: false, agentRules: false, experimental: { agentUpgrade: false, agentFeedback: false } }

export default config
