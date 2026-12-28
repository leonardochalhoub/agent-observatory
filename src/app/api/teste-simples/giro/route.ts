// Giro completo (item 427): POST roda um giro, GET lista os giros e serve o HTML de um deles. Histórico fora do repositório.
import { randomUUID } from "node:crypto";
import { appendFileSync, mkdirSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve, sep } from "node:path";
import { lePedido } from "@/server/painel-arquivo";
import { agenteClaude, htmlDoGiro, palavraValida, resumeGiros, rodaGiro, type GiroResumo, type RegistroDaEtapa } from "@/server/giro";

// id do giro rodando neste processo; nulo quando nenhum roda
let emUso: string | null = null;

function caminhoDoGiro(): string {
  const dado = process.env.OBS_GIRO_REGISTRO;
  const caminho = resolve(dado || join(homedir(), ".local", "state", "agent-observatory", "giro.jsonl"));
  const repo = `${resolve(process.cwd())}${sep}`;
  if (caminho === resolve(process.cwd()) || caminho.startsWith(repo)) throw new Error("o histórico precisa ficar fora do repositório");
  return caminho;
}

function ler(): RegistroDaEtapa[] {
  let texto: string;
  try {
    texto = readFileSync(caminhoDoGiro(), "utf8");
  } catch (erro) {
    if ((erro as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw erro;
  }
  const registros: RegistroDaEtapa[] = [];
  for (const linha of texto.split("\n")) {
    if (!linha) continue;
    try {
      const valor: unknown = JSON.parse(linha);
      if (typeof valor === "object" && valor !== null && "giro" in valor && "etapa" in valor) registros.push(valor as RegistroDaEtapa);
    } catch {
      // linha quebrada: ignorada, as outras seguem valendo
    }
  }
  return registros;
}

// outro processo pode estar rodando o giro: só depois deste prazo, sem fim gravado, ele aparece como falhou
const PRAZO_SEM_PROCESSO_MS = 3 * 60_000;

/** Giro em andamento que não roda neste processo e começou há mais de 3 minutos aparece como falhou. Só na leitura: o arquivo fica como está. */
function giros(): GiroResumo[] {
  const agora = Date.now();
  return resumeGiros(ler()).map((g): GiroResumo =>
    g.estado === "em andamento" && g.id !== emUso && agora - Date.parse(g.em) > PRAZO_SEM_PROCESSO_MS ? { ...g, estado: "falhou" } : g);
}

export function GET(request: Request): Response {
  let lista: GiroResumo[];
  try {
    lista = giros();
  } catch {
    return Response.json({ erro: "não foi possível ler o histórico do giro" }, { status: 500 });
  }
  const html = new URL(request.url).searchParams.get("html");
  if (html === null) return Response.json({ giros: lista });
  const giro = lista.find((g) => g.id === html);
  if (!giro) return Response.json({ erro: "giro não encontrado" }, { status: 404 });
  return new Response(htmlDoGiro(giro), {
    headers: {
      "content-type": "text/html; charset=utf-8",
      "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'",
      "x-content-type-options": "nosniff",
    },
  });
}

export async function POST(request: Request): Promise<Response> {
  const lido = await lePedido(request, 1024);
  if ("recusa" in lido) return lido.recusa;
  const corpo = lido.corpo;
  const palavra = palavraValida(typeof corpo === "object" && corpo !== null ? (corpo as Record<string, unknown>).palavra : null);
  if (palavra === null) return Response.json({ erro: "informe uma palavra de 1 a 40 caracteres, sem espaço" }, { status: 400 });
  if (emUso !== null) return Response.json({ erro: "já há um giro rodando neste processo" }, { status: 409 });

  const id = randomUUID();
  emUso = id;
  try {
    const caminho = caminhoDoGiro();
    mkdirSync(dirname(caminho), { recursive: true, mode: 0o700 });
    const registros: RegistroDaEtapa[] = [];
    await rodaGiro({
      id,
      palavra,
      agente: agenteClaude(),
      // cada etapa vai para o arquivo quando termina: o que já rodou não se perde
      grava: (r) => {
        registros.push(r);
        appendFileSync(caminho, `${JSON.stringify(r)}\n`, { encoding: "utf8", mode: 0o600 });
      },
    });
    return Response.json({ giro: resumeGiros(registros)[0] });
  } catch {
    // só o fato: a mensagem pode citar caminho
    return Response.json({ erro: "não foi possível rodar ou gravar o giro" }, { status: 500 });
  } finally {
    emUso = null;
  }
}
