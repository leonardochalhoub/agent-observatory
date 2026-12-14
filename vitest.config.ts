import { tmpdir } from "node:os"
import { fileURLToPath } from "node:url"
import { defineConfig } from "vitest/config"

// o socket do tsx é `$TMPDIR/tsx-<uid>/<pid>.pipe` e o Linux limita o caminho a 107 bytes:
// TMPDIR longo (worktree do cvg loop) dava `listen EINVAL` em todo teste que roda `npm run ingest/reconcile`
if (tmpdir().length > 70) process.env.TMPDIR = "/tmp"

export default defineConfig({
  resolve: { alias: { "@/": fileURLToPath(new URL("./src/", import.meta.url)) } },
  test: {
    include: ["tests/{unit,integration}/**/*.{spec,test}.{ts,tsx}"],
    // integração sobe servidores e usa portas e banco: um arquivo por vez
    fileParallelism: false,
  },
})
