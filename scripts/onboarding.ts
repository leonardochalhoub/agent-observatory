// Onboarding do painel: pergunta onde gravar os registros, cria o SQLite local, grava e lê de volta.
// `npm run onboarding` faz tudo. Com `--confere` (preingest, prestart, predev) só confere e para se faltar o banco.
import { existsSync, renameSync, rmSync } from "node:fs";
import { createInterface } from "node:readline";
import { redact } from "../src/server/redact";

const caminho = process.env.OBS_DB || "data/obs.db";

/** A primeira linha da entrada padrão; undefined se a entrada acabou antes. */
async function primeiraLinha(): Promise<string | undefined> {
  const rl = createInterface({ input: process.stdin });
  for await (const linha of rl) {
    rl.close();
    return linha;
  }
  return undefined;
}

/** Cria o banco, grava a data em meta, fecha, reabre (a abertura normal limpa -wal e -shm) e lê de volta. */
async function gravaELe(arquivo: string, marca: string): Promise<void> {
  // importado só aqui: o teste do SQLite vem antes (src/server/db.ts importa node:sqlite de forma estática)
  const { openDb } = await import("../src/server/db");
  const grava = openDb(arquivo);
  try {
    grava.raw.prepare("INSERT OR REPLACE INTO meta (key, value) VALUES ('onboarding', ?)").run(marca);
  } finally {
    grava.close();
  }
  const le = openDb(arquivo);
  try {
    const lido = le.raw.prepare("SELECT value FROM meta WHERE key = 'onboarding'").get() as { value: string } | undefined;
    if (lido?.value !== marca) throw new Error("a data gravada não voltou igual");
  } finally {
    le.close();
  }
}

/** Grava num temporário ao lado e só então o põe no lugar. Nunca sobrescreve e não apaga o que não criou. */
async function gravar(): Promise<number> {
  const novo = `${caminho}.novo-${process.pid}`;
  if (existsSync(novo)) {
    console.error(`Já existe ${novo}, sobra de outra tentativa. Não mexi nele.`);
    return 1;
  }
  let gravado = false;
  try {
    await gravaELe(novo, new Date().toISOString());
    if (existsSync(caminho)) {
      console.error(`Apareceu um banco em ${caminho} enquanto eu gravava. Não mexi nele; rode de novo: npm run onboarding`);
      return 1;
    }
    // trade-off: renomear sobrescreveria se outro processo criasse o banco entre a checagem acima e aqui (janela de microssegundos).
    // melhoria: linkSync(novo, caminho) falha com EEXIST sem essa janela, mas nem todo sistema de arquivos aceita hard link.
    renameSync(novo, caminho);
    gravado = true;
    console.log(`Pronto: gravei e li de volta em ${caminho}. Próximo passo: npm run ingest`);
    return 0;
  } catch (e) {
    console.error(`Não consegui gravar em ${caminho}: ${redact(e instanceof Error ? e.message : String(e))}`);
    return 1;
  } finally {
    if (!gravado) for (const sobra of [novo, `${novo}-wal`, `${novo}-shm`]) rmSync(sobra, { force: true });
  }
}

async function main(): Promise<number> {
  if (process.argv.includes("--confere")) {
    // a trava: segue com OBS_DB ou com o banco padrão já no lugar; senão diz o comando e para
    if (process.env.OBS_DB || existsSync("data/obs.db")) return 0;
    console.error("Falta escolher onde gravar os registros. Rode: npm run onboarding");
    return 1;
  }

  try {
    await import("node:sqlite");
  } catch {
    console.error(`Este Node (${process.version}) não traz o SQLite.`);
    console.error("Use o Node 22.13 ou mais novo: nvm install 22 && nvm use 22, ou baixe em https://nodejs.org.");
    console.error("Depois rode: npm ci && npm run onboarding");
    console.error("Nada foi instalado nem gravado.");
    return 1;
  }

  if (existsSync(caminho)) {
    console.log(`Já há registros em ${caminho}. Nada muda.`);
    return 0;
  }

  process.stdout.write(`Os registros do painel ficam num banco SQLite local, neste computador, em ${caminho} (recomendado; é a única opção). Confirma? [s/N] `);
  if (!/^(s|sim)$/i.test(((await primeiraLinha()) ?? "").trim())) {
    console.error("Sem confirmar não dá para seguir. Nada foi gravado.");
    return 1;
  }
  return gravar();
}

process.exitCode = await main();
