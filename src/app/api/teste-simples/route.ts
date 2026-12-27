import { appendFileSync, mkdirSync, readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { homedir } from "node:os";
import { dirname, join, resolve, sep } from "node:path";
import { lePedido } from "@/server/painel-arquivo";
import { executaPergunta, type RegistroTesteSimples } from "@/server/teste-simples";

const LIMITE_CORPO = 32_768;
const PRAZO_EM_ANDAMENTO_MS = 16 * 60 * 1000;
const MOTIVO_SEM_RETORNO = "o painel parou antes de gravar o fim, ou o prazo passou";
// id da pergunta em execução neste processo; nulo quando nenhuma roda
let emUso: string | null = null;

function agoraUtc3(): string {
  return new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString().replace("Z", "-03:00");
}

function caminhoDoRegistro(): string {
  const dado = process.env.OBS_TESTE_SIMPLES_REGISTRO;
  const caminho = resolve(dado || join(homedir(), ".local", "state", "agent-observatory", "teste-simples.jsonl"));
  const repo = `${resolve(process.cwd())}${sep}`;
  if (caminho === resolve(process.cwd()) || caminho.startsWith(repo)) throw new Error("o histórico precisa ficar fora do repositório");
  return caminho;
}

function grava(registro: RegistroTesteSimples): void {
  const caminho = caminhoDoRegistro();
  mkdirSync(dirname(caminho), { recursive: true, mode: 0o700 });
  appendFileSync(caminho, `${JSON.stringify(registro)}\n`, { encoding: "utf8", mode: 0o600 });
}

function registroInicial(pergunta: string): RegistroTesteSimples {
  return {
    id: randomUUID(), em: agoraUtc3(), pergunta, resposta: "", estado: "em andamento", motivo: null,
    supervisor: { dispatch: null, especialista: "agentspec:architect:genai-architect" },
    worker: { dispatch: null, especialista: null },
    tempos: {
      supervisorMs: null, primeiroWorkerMs: null, respostaMs: null,
      motivos: {
        supervisor: "aguardando observação de início",
        primeiroWorker: "aguardando Dispatch do primeiro worker",
        resposta: "aguardando resposta final",
      },
    },
  };
}

function registroFalho(pergunta: string, motivo: string): RegistroTesteSimples {
  return {
    ...registroInicial(pergunta), estado: "falhou", motivo,
    tempos: {
      supervisorMs: null, primeiroWorkerMs: null, respostaMs: null,
      motivos: { supervisor: "não observado", primeiroWorker: "não observado", resposta: "não observada" },
    },
  };
}

function registroDaFalha(pergunta: string, erro: unknown): RegistroTesteSimples {
  const motivo = erro instanceof Error
    ? erro.message
    : typeof erro === "string"
      ? erro
      : ehObjeto(erro) && typeof erro.message === "string"
        ? erro.message
        : "";
  const codigo = ehObjeto(erro) && typeof erro.code === "string" ? erro.code : "";
  if (codigo === "ETIMEDOUT" || /\b(?:timeout|timed[\s_-]*out|tempo\s+limite)\b/i.test(motivo)) {
    return { ...registroFalho(pergunta, motivo.trim() || "tempo limite durante a execução"), estado: "timeout" };
  }
  return registroFalho(pergunta, "falha inesperada durante o fluxo; nenhum retry automático foi feito");
}

function ehObjeto(valor: unknown): valor is Record<string, unknown> {
  return valor !== null && typeof valor === "object" && !Array.isArray(valor);
}

function ler(): RegistroTesteSimples[] {
  let texto: string;
  try { texto = readFileSync(caminhoDoRegistro(), "utf8"); }
  catch (erro) {
    if (ehObjeto(erro) && erro.code === "ENOENT") return [];
    throw erro;
  }
  const maisRecentes = new Map<string, RegistroTesteSimples>();
  for (const linha of texto.split("\n")) {
    if (!linha) continue;
    try {
      const valor: unknown = JSON.parse(linha);
      if (!ehObjeto(valor) || typeof valor.id !== "string" || typeof valor.pergunta !== "string") continue;
      maisRecentes.set(valor.id, valor as unknown as RegistroTesteSimples);
    } catch {
      // Uma linha interrompida não invalida as outras entradas append-only.
    }
  }
  // o início do processo sai do relógio: o teste pode trocar `process.uptime`
  const inicioDoProcesso = Date.now() - process.uptime() * 1000;
  const agora = Date.now();
  return [...maisRecentes.values()]
    .map((registro) => semRetorno(registro, inicioDoProcesso, agora))
    .sort((a, b) => b.em.localeCompare(a.em))
    .slice(0, 100);
}

/** "Em andamento" que não roda neste processo e começou antes de ele subir, ou há mais de 16 min, vira "sem retorno". Só na leitura: o arquivo fica como está. */
function semRetorno(registro: RegistroTesteSimples, inicioDoProcesso: number, agora: number): RegistroTesteSimples {
  if (registro.estado !== "em andamento" || registro.id === emUso) return registro;
  const em = Date.parse(registro.em);
  if (Number.isNaN(em) || (em >= inicioDoProcesso && agora - em <= PRAZO_EM_ANDAMENTO_MS)) return registro;
  return { ...registro, estado: "sem retorno", motivo: MOTIVO_SEM_RETORNO };
}

export function GET(): Response {
  try { return Response.json({ registros: ler() }); }
  catch { return Response.json({ erro: "não foi possível ler o histórico local" }, { status: 500 }); }
}

export async function POST(request: Request): Promise<Response> {
  // A origem é conferida por lePedido antes de corpo, histórico ou executor.
  const lido = await lePedido(request, LIMITE_CORPO);
  if ("recusa" in lido) return lido.recusa;
  if (!ehObjeto(lido.corpo) || typeof lido.corpo.pergunta !== "string")
    return Response.json({ erro: "informe uma pergunta" }, { status: 400 });
  const pergunta = lido.corpo.pergunta.trim();
  if (!pergunta || pergunta.length > 16_000) return Response.json({ erro: "a pergunta precisa ter de 1 a 16.000 caracteres" }, { status: 400 });

  if (emUso !== null) {
    const ocupado: RegistroTesteSimples = {
      ...registroFalho(pergunta, "há outra pergunta em andamento; nenhum supervisor foi aberto"),
      estado: "ocupado",
    };
    try { grava(ocupado); }
    catch { return Response.json({ erro: "não foi possível registrar a tentativa ocupada" }, { status: 500 }); }
    return Response.json({ registro: ocupado }, { status: 409 });
  }

  const inicial = registroInicial(pergunta);
  emUso = inicial.id;
  try {
    grava(inicial);
  } catch {
    emUso = null;
    return Response.json({ erro: "não foi possível gravar o início no histórico local" }, { status: 500 });
  }

  try {
    let registro: RegistroTesteSimples;
    try {
      registro = await executaPergunta({ id: inicial.id, em: inicial.em, pergunta, signal: request.signal, aoAndar: grava });
    } catch (erro) {
      registro = registroDaFalha(pergunta, erro);
    }
    try { grava(registro); }
    catch {
      return Response.json({ registro, erro: "a resposta foi obtida, mas a gravação final do histórico falhou" }, { status: 500 });
    }
    return Response.json({ registro });
  } finally {
    emUso = null;
  }
}
