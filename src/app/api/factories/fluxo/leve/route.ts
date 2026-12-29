// Leitura de 5 s do fluxo: responde da memória, sem o banco, sem o quadro e sem a conta pesada.
// Um tique de 1 s lê só o que o registro de passagens ganhou e guarda as últimas linhas numeradas; o pedido copia as que faltam.
import { openDb, type Db } from "@/server/db";
import { donoDasSessoes } from "@/server/etapas";
import { caminhoDasPassagens, lerPassagens, type Cursor, type LeituraDasPassagens, type PassagemDoRegistro } from "@/server/registro-passagens";

const TIQUE_MS = 1_000;
/** Linhas numeradas que ficam na memória. Quem está atrás disso recebe `recomeca`. */
const GUARDADAS = 2_000;

type Estado = LeituraDasPassagens["estado"];
/** Uma linha nova do registro, com o número para o próximo pedido. A dona das linhas só com supervisor já vem do tique. */
type Linha = PassagemDoRegistro & { n: number };

interface Vivo {
  cursor: Cursor;
  estado: Estado;
  /** número da última linha entregue ao tique; 0 enquanto não há linha nova */
  n: number;
  /** as últimas `GUARDADAS` linhas, em ordem e com números seguidos */
  guardadas: Linha[];
}

const CAMINHO = caminhoDasPassagens();
// O que já estava no registro ao carregar não entra como linha nova (fica para a conta pesada). O cursor leva essas passagens,
// senão a saída de uma passagem aberta antes do carregamento cairia como aviso e a leitura ficaria parcial.
const aoCarregar = lerPassagens(CAMINHO);
const vivo: Vivo = { cursor: aoCarregar.cursor, estado: aoCarregar.estado, n: 0, guardadas: [] };

/**
 * A dona de cada sessão de supervisor das linhas sem tarefa, no instante do tique. O banco abre só para leitura, uma vez, e só quando há essas linhas.
 * Sem banco ou com erro, as donas ficam nulas e a leitura vira parcial. O erro não vai à resposta: pode citar caminho.
 */
function donasDas(novas: PassagemDoRegistro[]): { donas: Map<string, number | null>; falhou: boolean } {
  const sessoes = [...new Set(novas.flatMap((p) => (p.tarefa === null && p.supervisor !== null ? [p.supervisor] : [])))];
  const donas = new Map<string, number | null>();
  if (sessoes.length === 0) return { donas, falhou: false };
  let db: Db | undefined;
  try {
    // o mesmo caminho do banco do servidor (`runtime.ts`), que esta rota não importa
    db = openDb(process.env.OBS_DB || "data/obs.db", { readOnly: true });
    const dono = donoDasSessoes(db, sessoes);
    const agora = Date.now();
    for (const sessao of sessoes) donas.set(sessao, dono(sessao, agora));
    return { donas, falhou: false };
  } catch {
    return { donas, falhou: true };
  } finally {
    db?.close();
  }
}

/**
 * Um tique: lê o que o registro ganhou, acha a dona das linhas só com supervisor e guarda as novas com número.
 * Se o registro encolher, o leitor relê do início e essas linhas entram de novo; o cliente confere pela identidade (tarefa, supervisor, passagem, evento).
 */
function tique(): void {
  const leitura = lerPassagens(CAMINHO, vivo.cursor);
  vivo.cursor = leitura.cursor;
  vivo.estado = leitura.estado;
  if (leitura.novas.length === 0) return;
  const { donas, falhou } = donasDas(leitura.novas);
  if (falhou) vivo.estado = "parcial";
  for (const p of leitura.novas) {
    const tarefa = p.tarefa ?? (p.supervisor === null ? null : (donas.get(p.supervisor) ?? null));
    vivo.n += 1;
    vivo.guardadas.push({ ...p, tarefa, n: vivo.n });
  }
  const excesso = vivo.guardadas.length - GUARDADAS;
  if (excesso > 0) vivo.guardadas.splice(0, excesso);
}

/**
 * Sem `depois`: só o número atual. Com `depois` (o último número que o cliente tem): as linhas com número maior.
 * `depois` que não é inteiro, passa do atual ou ficou antes da memória manda recomeçar (`recomeca`).
 */
export function GET(request: Request): Response {
  const depois = new URL(request.url).searchParams.get("depois");
  const { n, guardadas, estado } = vivo;
  if (depois === null) return Response.json({ n, novas: [], recomeca: false, estado });
  const d = /^\d+$/.test(depois) ? Number(depois) : Number.NaN;
  // número da linha mais antiga guardada; sem nenhuma, o próximo
  const primeiro = n - guardadas.length + 1;
  if (!Number.isSafeInteger(d) || d > n || d + 1 < primeiro) return Response.json({ n, novas: [], recomeca: true, estado });
  return Response.json({ n, novas: guardadas.filter((l) => l.n > d), recomeca: false, estado });
}

// No build o módulo é importado: o tique sai com `unref()` para não segurar o processo.
// Simplificação: em `next dev`, recarregar o módulo deixa o tique antigo lendo o registro sem efeito na resposta. Upgrade: guardar o intervalo em `globalThis`, como `runtime.ts`.
setInterval(tique, TIQUE_MS).unref();
