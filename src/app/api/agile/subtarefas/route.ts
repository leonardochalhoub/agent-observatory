import { arvore, type Agile } from "@/server/agile/arvore";
import { lePessoas, numeroValido } from "@/server/agile/pessoas";
import { objeto } from "@/server/agile/registro";
import { criaSubtarefa, dadosDeSubtarefa, leSubtarefas, mudaSubtarefa, type DadosDeSubtarefa } from "@/server/agile/subtarefas";
import { lePedido } from "@/server/painel-arquivo";
import { BASE } from "@/server/prontas";
import { avisaGravacao, runtime } from "@/server/runtime";

// Só GET e POST: o Next não aceita outra exportação nesta rota.
export const dynamic = "force-dynamic";

/** Resposta 400 de parâmetro inválido. */
const invalido = (): Response => Response.json({ erro: "parâmetro inválido" }, { status: 400 });
/** Resposta 404 para pessoa, subtarefa ou história que não se acha, com o texto dado. */
const desconhecida = (o: "pessoa" | "subtarefa" | "historia", erro: string): Response =>
  Response.json({ erro, motivo: `${o}-desconhecida` }, { status: 404 });
/** Diz se o corpo só tem chaves da lista; chave que falta não reprova. */
const soAs = (corpo: Record<string, unknown>, chaves: string[]): boolean => Object.keys(corpo).every((c) => chaves.includes(c));
/** Diz se o número é de pessoa cadastrada; `null` (sem ninguém) também vale. Lê o registro das pessoas. */
const temPessoa = (id: number | null): boolean => id === null || lePessoas().pessoas.some((p) => p.id === id);
const CAMPOS = ["nome", "prazo", "pontos", "escala", "situacao", "pessoa"];

/** Só o código do erro: a mensagem pode citar o conteúdo ou o caminho. */
function falha(e: unknown): Response {
  console.error("registro das subtarefas:", (e as NodeJS.ErrnoException).code ?? "erro");
  return Response.json({ erro: "não foi possível ler ou gravar o registro das subtarefas" }, { status: 500 });
}

/**
 * O que o quadro mostra: a coluna nula (cancelada) fica de fora. Vale a resposta guardada de `/api/agile`, de qualquer idade,
 * como em `rituais/route.ts`; sem ela, ou sem a história nela (acabou de nascer), a árvore sai aqui.
 */
async function noQuadro(numero: number): Promise<boolean> {
  /** Procura a história pelo número na árvore; `undefined` se não está nela. */
  const acha = (agile: Agile) => agile.historias.find((h) => h.numero === numero);
  let historia: ReturnType<typeof acha>;
  try {
    const p = await runtime().naHora?.pede(`${BASE}/api/agile`);
    if (p !== undefined && p.status === 200) historia = acha(JSON.parse(p.corpo) as Agile);
  } catch {
    // sem o erro: pode citar caminho ou conteúdo
  }
  historia ??= acha(arvore(runtime().db));
  return historia !== undefined && historia.coluna !== null;
}

/** Todas, ou as de `?historia=<n>`. Pessoa que não está mais no cadastro sai como `null`. */
export function GET(request: Request): Response {
  const consulta = [...new URL(request.url).searchParams];
  let historia: number | null = null;
  if (consulta.length > 0) {
    const [chave, valor] = consulta[0]!;
    if (consulta.length > 1 || chave !== "historia" || !/^[1-9]\d*$/.test(valor) || !numeroValido(Number(valor))) return invalido();
    historia = Number(valor);
  }
  try {
    const pessoas = new Set(lePessoas().pessoas.map((p) => p.id));
    const subtarefas = leSubtarefas()
      .filter((s) => historia === null || s.historia === historia)
      .map((s) => (s.pessoa === null || pessoas.has(s.pessoa) ? s : { ...s, pessoa: null }));
    return Response.json({ subtarefas }, { headers: { "cache-control": "no-store" } });
  } catch (e) {
    return falha(e);
  }
}

/** `{acao: "criar" | "mudar", ...}`. Da conferência da pessoa à gravação não há `await`. */
export async function POST(request: Request): Promise<Response> {
  const lido = await lePedido(request);
  if ("recusa" in lido) return lido.recusa;
  const { corpo } = lido;
  if (!objeto(corpo)) return invalido();
  const { acao } = corpo;
  try {
    if (acao === "criar") {
      const { historia } = corpo;
      const dados: DadosDeSubtarefa | null = dadosDeSubtarefa({ prazo: null, pontos: null, escala: null, situacao: "planejada", pessoa: null, ...corpo });
      if (!dados || !numeroValido(historia) || !soAs(corpo, ["acao", "historia", ...CAMPOS])) return invalido();
      if (!(await noQuadro(historia))) return desconhecida("historia", "história fora do quadro");
      if (!temPessoa(dados.pessoa)) return desconhecida("pessoa", "pessoa desconhecida");
      const subtarefa = criaSubtarefa(historia, dados);
      avisaGravacao();
      return Response.json({ subtarefa });
    }
    if (acao === "mudar") {
      const { id } = corpo;
      // as oito chaves: campo que falta chega `undefined` e não passa
      const dados = dadosDeSubtarefa(corpo);
      if (!dados || !numeroValido(id) || !soAs(corpo, ["acao", "id", ...CAMPOS])) return invalido();
      if (!temPessoa(dados.pessoa)) return desconhecida("pessoa", "pessoa desconhecida");
      const subtarefa = mudaSubtarefa(id, dados);
      if (!subtarefa) return desconhecida("subtarefa", "subtarefa desconhecida");
      avisaGravacao();
      return Response.json({ subtarefa });
    }
    return invalido();
  } catch (e) {
    return falha(e);
  }
}
