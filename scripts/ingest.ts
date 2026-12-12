import { openDb } from "../src/server/db";
import { ingestAll, loadConfig } from "../src/server/ingest";
import { redact } from "../src/server/redact";

// erro pode trazer caminho; a saída também é redigida
process.on("uncaughtException", (e) => {
  console.error(redact(String(e.message)));
  process.exit(1);
});

const db = openDb(process.env.OBS_DB || "data/obs.db");
const { files, linesRead, inserted, ignored } = await ingestAll(db, loadConfig());
db.close();
console.log(`arquivos: ${files}; linhas lidas: ${linesRead}; registros novos: ${inserted}; ignoradas: ${ignored}`);
