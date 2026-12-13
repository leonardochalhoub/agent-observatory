import type { NextConfig } from "next"

// agentRules: o `next dev` não escreve AGENTS.md no repo
const config: NextConfig = { poweredByHeader: false, agentRules: false, experimental: { agentUpgrade: false, agentFeedback: false } }

export default config
