import { loadConfig } from "@/server/config";
import { badRequest, replyDaPagina, runtime } from "@/server/runtime";
import { specDaTarefa } from "@/server/spec";

/** Só dígitos, até nove: o número vira nome de pasta e de arquivo. */
const NUMERO = /^\d{1,9}$/;
/** Resposta `{erro}` com o motivo e o status HTTP dados. */
const erro = (motivo: string, status: number) => Response.json({ erro: motivo }, { status });

/** A spec da tarefa, as partes assinadas ou `nenhuma`; 400 para parâmetro inválido, 404 para o que não existe, 503 para arquivo ilegível. */
export async function GET(request: Request, { params }: { params: Promise<{ n: string }> }) {
  const n = (await params).n;
  const versao = new URL(request.url).searchParams.get("versao");
  if (!NUMERO.test(n) || (versao !== null && !NUMERO.test(versao))) return badRequest();
  return replyDaPagina(request, () => {
    try {
      const resposta = specDaTarefa(runtime().db, Number(n), { versao: versao === null ? undefined : Number(versao), repos: loadConfig().factory_repos });
      if (resposta === "inexistente") return erro("nao_encontrada", 404);
      if (resposta === "ilegivel") return erro("nao_consegui_ler", 503);
      return Response.json(resposta);
    } catch {
      return erro("falha interna", 500); // sem a mensagem: pode citar caminho ou conteúdo
    }
  });
}
