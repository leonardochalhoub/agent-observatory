import { readFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { Worker } from "node:worker_threads";
import { periodRange } from "@/lib/period";
import { lerComo } from "@/server/agile/como";
import { recorta, type Casos, type Recorte } from "@/server/agile/indicadores";
import { lerRecorte, lerTrecho } from "@/server/recorte";
import { badRequest, now, runtime } from "@/server/runtime";

export const dynamic = "force-dynamic";

/**
 * Sem `indicadores=1`, a consulta é ignorada: lê só o arquivo da medida; sempre 200, o motivo vai no corpo (`estado`, `motivo`).
 * Com `indicadores=1[&periodo=&from=&to=&factory=]`, o mesmo corpo mais `indicadores` (sem `periodo`, o mês), com a hora dos casos em `x-dados-de`.
 * Nunca espera a leitura dos casos: sem casos prontos, 202 com `calculando`; 500 se a última leitura falhou.
 */
export function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  if (params.get("indicadores") !== "1") return Response.json(lerComo(), { status: 200 });
  const trecho = lerTrecho(params, now());
  const alvo = lerRecorte({ factory: params.get("factory") });
  if (trecho === null || alvo === null) return badRequest();
  const recorte: Recorte = { trecho: trecho ?? periodRange("mes", now()), factory: alvo?.tipo === "factory" ? alvo.id : undefined };

  carregaArquivo();
  const antesFalhou = falhou;
  pedeLeitura();
  if (guardados) {
    const { casos, lidoEm } = guardados;
    return Response.json({ ...lerComo(), indicadores: recorta(casos, recorte) }, { headers: { "x-dados-de": new Date(lidoEm).toISOString() } });
  }
  // sem a mensagem do erro: pode citar caminho ou conteúdo
  if (antesFalhou) return Response.json({ erro: "falha interna" }, { status: 500 });
  return Response.json({ ...lerComo(), indicadores: null, calculando: true }, { status: 202 });
}

interface Guardados {
  casos: Casos;
  lidoEm: number;
}

/** A versão da forma dos casos no arquivo: mudou `Casos` ou o que a linha guarda, muda aqui. */
const VERSAO = "casos-1";
const VALIDADE_MS = 10 * 60_000;

let guardados: Guardados | undefined;
let arquivoLido = false;
let linha: Worker | undefined;
let lendo = false;
let falhou = false;
let tentadoEm = 0;

/** O banco de `OBS_DB`. */
const banco = (): string => process.env.OBS_DB || "data/obs.db";

/** O arquivo dos casos, ao lado do banco e com o nome dele. */
const arquivoDosCasos = (): string => join(dirname(banco()), `indicadores-${basename(banco())}.json`);

/** Os casos do arquivo, com a hora deles. Lança se ele falta, está estragado, é de outra versão ou não dá para recortar. */
function leArquivoDosCasos(): Guardados {
  const { versao, guardadas } = JSON.parse(readFileSync(arquivoDosCasos(), "utf8"));
  const { em, corpo } = guardadas[0];
  const casos = JSON.parse(corpo) as Casos;
  const listas = [casos.tarefas, casos.orca, casos.ciclos, casos.mensagens];
  if (versao !== VERSAO || !Number.isFinite(em) || !listas.every(Array.isArray)) throw new Error("arquivo dos casos inválido");
  // o JSON grava `NaN` (tarefa sem data de criação) como `null`, que contaria como o instante zero
  casos.orca = casos.orca.map((t) => ({ ...t, criada: t.criada ?? NaN }));
  recorta(casos, { trecho: periodRange("mes", now()) });
  return { casos, lidoEm: em };
}

/** Lê o arquivo dos casos uma vez só, no primeiro pedido com indicadores. */
function carregaArquivo(): void {
  if (arquivoLido) return;
  arquivoLido = true;
  try {
    guardados = leArquivoDosCasos();
  } catch {
    // sem log: o erro pode citar caminho ou conteúdo; a linha conta de novo
  }
}

/** Manda a linha ler os casos, se não há leitura em curso e eles faltam ou passaram da validade. Não espera a resposta. */
function pedeLeitura(): void {
  if (lendo || (guardados && Date.now() - tentadoEm <= VALIDADE_MS)) return;
  linha ??= criaLinha();
  lendo = true;
  falhou = false;
  tentadoEm = Date.now();
  linha.postMessage("le");
}

/**
 * Abre a linha à parte com o banco de `OBS_DB` e a configuração em uso, e guarda os casos que ela devolve.
 * A linha não segura o processo aberto (`unref`).
 */
function criaLinha(): Worker {
  const workerData = { dbPath: banco(), config: runtime().config, arquivo: arquivoDosCasos(), versao: VERSAO };
  const worker = new Worker(new URL("../../../../server/indicadores-worker.ts", import.meta.url), { workerData });
  worker.unref();
  worker.on("message", (feita: Guardados) => {
    guardados = feita;
    lendo = false;
  });
  let caiu = false;
  /**
   * A linha saiu: solta a leitura em curso e deixa o próximo pedido abrir outra; os casos guardados ficam.
   * Roda uma vez só, porque `error` e `exit` chegam para a mesma queda e a segunda chamada soltaria a leitura da linha nova.
   */
  const cai = () => {
    if (caiu) return;
    caiu = true;
    console.error("linha dos indicadores saiu");
    linha = undefined;
    falhou = lendo;
    lendo = false;
    tentadoEm = 0;
  };
  worker.on("error", cai);
  worker.on("exit", cai);
  return worker;
}
