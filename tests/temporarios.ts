import { existsSync, mkdirSync } from "node:fs"
import { tmpdir } from "node:os"

/**
 * Os bancos de teste ficam na memória quando o sistema tem `/dev/shm`. No disco, com a máquina cheia, cada gravação do
 * SQLite espera o fsync: em 22/12 o mesmo teste levou 9,7 s no disco e 0,36 s aqui, e o limite de 5 s do vitest derrubou
 * uma folha que já estava verde.
 * O caminho é curto de propósito: o socket do tsx é `$TMPDIR/tsx-<uid>/<pid>.pipe` e o Linux limita o caminho a 107 bytes
 * (TMPDIR longo, do worktree do cvg loop, dava `listen EINVAL` em todo teste que roda `npm run ingest/reconcile`).
 */
export function temporariosNaMemoria() {
  if (existsSync("/dev/shm")) {
    mkdirSync("/dev/shm/obs-testes", { recursive: true })
    process.env.TMPDIR = "/dev/shm/obs-testes"
  } else if (tmpdir().length > 70) process.env.TMPDIR = "/tmp"
}
