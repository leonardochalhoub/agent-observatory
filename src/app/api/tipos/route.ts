// F18a tipos-servidor: os tipos de tarefa e de etapa, com tempo, tokens, custo e testes (mediana, p90, p99 e maior). Só lê.
import { existsSync } from "node:fs";
import { loadConfig } from "@/server/config";
import { PERIODOS } from "@/server/dashboard";
import { lerRecorte } from "@/server/recorte";
import { badRequest, now, reply } from "@/server/runtime";
import { caminhoDaTabela, lerTabela, TabelaInvalida, tiposDoBanco, type Tipo } from "@/server/tipos";

/** Sem `periodo`, a semana (mesmos valores de desempenho); `factory` é opcional. Valor inválido é 400; tabela inválida é 422 com o campo. */
export function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const raw = params.get("periodo") ?? "semana";
  const periodo = PERIODOS.find((p) => p === raw);
  const recorte = lerRecorte({ factory: params.get("factory") });
  if (!periodo || recorte === null) return badRequest();
  const factory = recorte?.tipo === "factory" ? recorte.id : null;

  let tabela: Tipo[] | null = null;
  const caminho = caminhoDaTabela(process.env);
  if (existsSync(caminho)) {
    try {
      tabela = lerTabela(caminho);
    } catch (erro) {
      if (erro instanceof TabelaInvalida) return Response.json({ erro: erro.message }, { status: 422 });
      throw erro;
    }
  }
  const repos = loadConfig().factory_repos;
  return reply((db) => tiposDoBanco(db, tabela, { periodo, factory }, now(), repos), request);
}
