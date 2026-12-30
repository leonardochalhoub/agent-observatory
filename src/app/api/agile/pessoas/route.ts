import { dadosDePessoa, gravaPessoas, lePessoas, numeroValido, type Pessoa } from "@/server/agile/pessoas";
import { objeto } from "@/server/agile/registro";
import { leSubtarefas } from "@/server/agile/subtarefas";
import { lePedido } from "@/server/painel-arquivo";
import { avisaGravacao } from "@/server/runtime";

// Só GET e POST: o Next não aceita outra exportação nesta rota.
export const dynamic = "force-dynamic";

/** Resposta 400 de parâmetro inválido. */
const invalido = (): Response => Response.json({ erro: "parâmetro inválido" }, { status: 400 });
/** Resposta 404 de pessoa que não está no cadastro. */
const desconhecida = (): Response => Response.json({ erro: "pessoa desconhecida", motivo: "pessoa-desconhecida" }, { status: 404 });
/** Diz se o corpo só tem chaves da lista; chave que falta não reprova. */
const soAs = (corpo: Record<string, unknown>, chaves: string[]): boolean => Object.keys(corpo).every((c) => chaves.includes(c));
/** Resposta 409 de edição feita sobre dados que já mudaram. */
const conflito = (): Response => Response.json({ erro: "edição desatualizada", motivo: "conflito-edicao" }, { status: 409 });
/** Os campos que a tela viu ao abrir a edição; `null` se não servem (mesmo validador dos três campos). */
const esperadoDe = (v: unknown): Omit<Pessoa, "id"> | null => (objeto(v) && soAs(v, ["nome", "papel", "contato"]) ? dadosDePessoa(v.nome, v.papel, v.contato) : null);

/** Só o código do erro: a mensagem pode citar o conteúdo ou o caminho. */
function falha(e: unknown): Response {
  console.error("registro das pessoas:", (e as NodeJS.ErrnoException).code ?? "erro");
  return Response.json({ erro: "não foi possível ler ou gravar o registro das pessoas" }, { status: 500 });
}

/** Lista as pessoas cadastradas, sem cache; 500 se o registro não puder ser lido. */
export function GET(_request: Request): Response {
  try {
    return Response.json({ pessoas: lePessoas().pessoas }, { headers: { "cache-control": "no-store" } });
  } catch (e) {
    return falha(e);
  }
}

/** `{acao: "criar" | "mudar" | "apagar", ...}`. Ler, mudar e gravar sem `await` no meio. */
export async function POST(request: Request): Promise<Response> {
  const lido = await lePedido(request);
  if ("recusa" in lido) return lido.recusa;
  const { corpo } = lido;
  if (!objeto(corpo)) return invalido();
  const { acao, id } = corpo;
  try {
    if (acao === "criar") {
      const dados = dadosDePessoa(corpo.nome, corpo.papel, corpo.contato === undefined ? null : corpo.contato);
      if (!dados || !soAs(corpo, ["acao", "nome", "papel", "contato"])) return invalido();
      const { proximo, pessoas } = lePessoas();
      const pessoa = { id: proximo, ...dados };
      gravaPessoas({ proximo: proximo + 1, pessoas: [...pessoas, pessoa] });
      avisaGravacao();
      return Response.json({ pessoa });
    }
    if (acao === "mudar") {
      const dados = dadosDePessoa(corpo.nome, corpo.papel, corpo.contato);
      // `esperado` é opcional: sem ele, vale o contrato antigo (clientes que ainda não o enviam)
      const esperado = corpo.esperado === undefined ? undefined : esperadoDe(corpo.esperado);
      if (!dados || esperado === null || !numeroValido(id) || !soAs(corpo, ["acao", "id", "nome", "papel", "contato", "esperado"])) return invalido();
      // leitura, comparação e gravação sem `await` no meio: outra gravação não entra no meio
      const { proximo, pessoas } = lePessoas();
      const atual = pessoas.find((p) => p.id === id);
      if (!atual) return desconhecida();
      if (esperado && (esperado.nome !== atual.nome || esperado.papel !== atual.papel || esperado.contato !== atual.contato)) return conflito();
      const pessoa = { id, ...dados };
      gravaPessoas({ proximo, pessoas: pessoas.map((p) => (p.id === id ? pessoa : p)) });
      avisaGravacao();
      return Response.json({ pessoa });
    }
    if (acao === "apagar") {
      const { confirmar } = corpo;
      if (!numeroValido(id) || (confirmar !== undefined && confirmar !== true) || !soAs(corpo, ["acao", "id", "confirmar"])) return invalido();
      const { proximo, pessoas } = lePessoas();
      if (!pessoas.some((p) => p.id === id)) return desconhecida();
      // a subtarefa continua apontando o número, que não volta: na leitura ela sai sem ninguém
      const subtarefas = leSubtarefas()
        .filter((s) => s.pessoa === id)
        .map((s) => ({ id: s.id, historia: s.historia, nome: s.nome }));
      if (confirmar !== true) return Response.json({ erro: "confirme para apagar a pessoa", motivo: "confirmar", subtarefas }, { status: 409 });
      gravaPessoas({ proximo, pessoas: pessoas.filter((p) => p.id !== id) });
      avisaGravacao();
      return Response.json({ apagada: id, subtarefas });
    }
    return invalido();
  } catch (e) {
    return falha(e);
  }
}
