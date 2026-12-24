// F62 agora-na-tela, armadilha do nome: o especialista chega cortado no primeiro ";", "," ou espaço. Cena inventada; a pasta do registro é de cada teste.
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { lerPassos } from "../../src/server/agora";

// o campo 22 de /proc/<pid>/stat: o início do processo, como o registro grava (anexo B)
const nasceu = (pid: number) => Number(readFileSync(`/proc/${pid}/stat`, "utf8").slice(readFileSync(`/proc/${pid}/stat`, "utf8").lastIndexOf(")") + 2).split(" ")[19]);
let pasta = "";
beforeEach(() => {
  pasta = mkdtempSync(join(tmpdir(), "agora-esp-"));
  process.env.FABRICA_AGORA_DIR = pasta;
});
afterEach(() => {
  delete process.env.FABRICA_AGORA_DIR;
  rmSync(pasta, { recursive: true, force: true });
});

const grava = (especialista: string | undefined) => {
  const pid = process.pid;
  writeFileSync(join(pasta, `${pid}.json`), JSON.stringify({
    pid, nasceu: nasceu(pid), etapa: "escrevendo", desde: "2026-12-22T21:57:00Z", folha: "T-20261222-tela-exemplo",
    titulo: "Loja Aurora: página da tarefa", projeto: "Loja Aurora", pasta: "/tmp/loja-aurora", supervisor: "sup-aurora",
    worker: "Nina", especialista,
  }));
  return lerPassos();
};

describe("AE: o nome do especialista", () => {
  it("AE-1 (B-7): \"especialista-telas; leia a definição dela e atue como tal.\" vira \"especialista-telas\"; a vírgula e o espaço também cortam", () => {
    expect(grava("especialista-telas; leia a definição dela e atue como tal.").passos[0]?.especialista).toBe("especialista-telas");
    expect(grava("especialista-telas, leia a definição").passos[0]?.especialista).toBe("especialista-telas");
    expect(grava("especialista-telas leia").passos[0]?.especialista).toBe("especialista-telas");
  });

  it("AE-2 (B-7): nome sem pontuação volta igual; sem o campo, vira null e não conta como aviso", () => {
    expect(grava("especialista-telas").passos[0]?.especialista).toBe("especialista-telas");
    const sem = grava(undefined);
    expect(sem.passos[0]?.especialista).toBeNull();
    expect(sem.avisos).toBe(0);
  });
});
