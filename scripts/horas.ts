import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { openDb } from "../src/server/db";
import { lerDeclaracao } from "../src/server/factories";
import { horasDaFactory, trocaMarcas } from "../src/server/horas";
import { redact } from "../src/server/redact";

/** O que vai em `docs/horas.json`. Campo novo pede texto em `src/server/catalogo.ts`. */
export type Horas = { versao: string; horas: number; data: string };

// erro pode trazer caminho; a saída também é redigida
process.on("uncaughtException", (e) => {
  console.error(redact(String(e.message)));
  process.exit(1);
});

const FACTORY = "agent-observatory";
const README = [
  ["README.md", "en"],
  ["README.pt-BR.md", "pt"],
  ["README.es.md", "es"],
] as const;

// tudo é calculado antes de gravar qualquer arquivo: erro em um README não deixa nada pela metade
const versao: string = JSON.parse(readFileSync("package.json", "utf8")).version;
const caminho = process.env.OBS_DB || "data/obs.db";
if (!existsSync(caminho)) throw new Error("banco não encontrado: aponte OBS_DB para o banco da factory");

const { declaradas } = lerDeclaracao();
if (!declaradas.some((d) => d.id === FACTORY)) throw new Error(`factory ${FACTORY} não declarada no factories.yaml`);

const db = openDb(caminho, { readOnly: true });
const horas = horasDaFactory(db, FACTORY, declaradas);
db.close();
if (horas <= 0) throw new Error(`soma zero de horas da factory ${FACTORY}; nada gravado`);

// data de São Paulo, não de UTC: 2026-12-24T02:00Z ainda é dia 23 lá
const agora = new Date(process.env.OBS_NOW || Date.now());
const data = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(agora);

const textos = README.map(([arquivo, idioma]) => [arquivo, trocaMarcas(readFileSync(arquivo, "utf8"), { horas, versao, data }, idioma)] as const);
const json = `${JSON.stringify({ versao, horas, data } satisfies Horas, null, 2)}\n`;

writeFileSync("docs/horas.json", json);
for (const [arquivo, novo] of textos) writeFileSync(arquivo, novo);

const horasPt = horas.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
console.log(`horas da factory ${FACTORY}: ${horasPt}; versão ${versao}; ${data.split("-").reverse().join("/")}`);
