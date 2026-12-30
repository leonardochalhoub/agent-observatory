// Estado verdadeiro de um agente (F18a): função pura, sem I/O e sem relógio próprio (o tempo vem em `agora`).
// As regras correm em ordem; a primeira que servir define o estado. Tipos e textos estão em ../lib/estado.
import { TEXTO_ESTADO, type CodigoEstado, type EstadoAgente } from "../lib/estado";
import { horaSP } from "./espera-github";

export interface EntradaEstado {
  agora: number;
  papel: string;
  nascido: boolean;
  respondeu: boolean;
  /** Texto não vazio registrado junto com o fim do último turno. */
  endTurnComTexto?: boolean;
  turnoAberto: boolean;
  ferramentaPendente: boolean;
  ultimaEscrita: number | null;
  podeContinuar: boolean;
  aceita: boolean | null;
  superada: boolean;
  despacho: "completed" | "failed" | "stopped" | "working" | null;
  resultadoPai: "ok" | "erro" | null;
  filhosAtivos: boolean;
  veredito: "aceito" | "refutado" | null;
  /** executor do laço sem a linha do aceite, com o supervisor ainda trabalhando */
  emTeste?: boolean;
  /** início (ms) do comando em segundo plano que espera o GitHub, sem aviso de fim e com até 60 min; `null` sem espera */
  githubDesde?: number | null;
  /** executor Codex cujo SUPERVISOR registrou o término da pasta dele (`terminouNaPasta`, pareado por `call_id`) */
  terminouLaco?: boolean;
  origem: string;
}

/** Pasta exata de um executor do `cvg loop` (a última `cvg-wt-*` do caminho); fora disso, `null`. */
export function pastaDoLaco(cwd: string | null): string | null {
  return cwd?.match(/^(.*\/cvg-wt-[^/]+)/)?.[1] ?? null;
}

/**
 * Texto `output` de cada linha JSON que vem depois do cabeçalho `Output:` do resultado do Codex. Sem o cabeçalho, ou com
 * linha que não é JSON, essa linha não conta.
 */
export function saidasDoCodex(body: string): string[] {
  const linhas = body.split(/\r?\n/);
  const inicio = linhas.indexOf("Output:");
  if (inicio === -1) return [];
  const saida: string[] = [];
  for (const linha of linhas.slice(inicio + 1)) {
    if (linha.trim() === "") continue;
    try {
      const texto = JSON.parse(linha)?.output;
      if (typeof texto === "string") saida.push(texto);
    } catch {
      // linha que não é JSON: não prova nada
    }
  }
  return saida;
}

/**
 * Término do laço: a linha `accept-task: <pasta exata>/cvg/tasks/<folha>.md` e, no mesmo resultado, `TASK_LOOP=LOCAL_SETTLED`
 * e `worktree removed` (este pode vir em outra linha). Término de outra pasta não vale.
 */
export function terminouNaPasta(saidas: string[], pasta: string): boolean {
  const texto = saidas.join("\n");
  const exata = pasta.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const aceite = new RegExp(String.raw`^accept-task: ${exata}/cvg/tasks/T-\d{8}-[\p{L}\p{N}_-]+\.md[ \t\r]*$`, "mu");
  return aceite.test(texto) && texto.includes("TASK_LOOP=LOCAL_SETTLED") && texto.includes("worktree removed");
}

const MIN_MS = 60_000;
const HORA_MS = 60 * MIN_MS;
const DIA_MS = 24 * HORA_MS;
const LIMITE_ESPERA_MS = MIN_MS;
const LIMITE_SEM_SINAL_MS = 30 * MIN_MS;

/** Tempo calado. Sem nenhuma escrita registrada conta como calado para sempre. */
function caladoHaMs(e: EntradaEstado): number {
  return e.ultimaEscrita === null ? Infinity : e.agora - e.ultimaEscrita;
}

/** Texto de quem está calado: minutos até 90 min, horas até 48 h, depois dias. Sempre para baixo. */
export function textoSemSinal(calado: number): string {
  if (calado <= 90 * MIN_MS) return `Sem sinal há ${Math.floor(calado / MIN_MS)} min`;
  if (calado < 48 * HORA_MS) return `Sem sinal há ${Math.floor(calado / HORA_MS)} h`;
  return `Sem sinal há ${Math.floor(calado / DIA_MS)} dias`;
}

/** Monta o estado com o código, a prova, o motivo e o texto de tela. */
function monta(codigo: CodigoEstado, prova: string, motivo: string | null = null, texto: string = TEXTO_ESTADO[codigo]): EstadoAgente {
  return { codigo, texto, motivo, prova };
}

/** Prova de estado deduzido: nenhum registro diz o resultado, então a leitura é uma dedução. */
function deducao(e: EntradaEstado): string {
  return `dedução: sem registro de resultado; leitura de ${e.origem}`;
}

/** O estado do agente pelas provas, na ordem: veredito, falha, conclusão, espera, criado, turno aberto. */
export function calcularEstado(e: EntradaEstado): EstadoAgente {
  // 1. Veredito do juiz.
  if (e.veredito === "aceito") return monta("concluido", e.origem, null, "Aceito");
  if (e.veredito === "refutado") return monta("falhou", e.origem, "o JUIZ não aceitou a entrega", "Refutado");

  // 2. Falhou: a tentativa não passou.
  if (e.aceita === false) return monta("falhou", e.origem, "a tentativa não foi aceita");
  if (e.superada) return monta("falhou", e.origem, "a tentativa foi substituída por outra");
  if (e.despacho === "failed") return monta("falhou", e.origem, "o despacho terminou com falha");
  if (e.despacho === "stopped") return monta("falhou", e.origem, "o despacho foi interrompido");
  if (e.resultadoPai === "erro") return monta("falhou", e.origem, "o pai recebeu erro deste agente");

  // 3. Concluído: só com registro de sucesso (fim de turno não basta).
  if (e.aceita === true || e.despacho === "completed" || e.resultadoPai === "ok" || e.terminouLaco === true) return monta("concluido", e.origem);

  // 4. Esperando: tem worker ativo e este agente está parado, ou já encerrou o turno.
  if (e.filhosAtivos && (!e.turnoAberto || caladoHaMs(e) > LIMITE_ESPERA_MS)) return monta("esperando", e.origem);

  // 5. Criado: nasceu mas o modelo ainda não respondeu.
  if (e.nascido && !e.respondeu) return monta("criado", e.origem);

  // 6. Turno aberto: calado há mais de 30 min é sem sinal; senão está em andamento.
  if (e.turnoAberto) {
    if (caladoHaMs(e) > LIMITE_SEM_SINAL_MS) {
      const texto = e.ultimaEscrita === null ? "Sem sinal" : textoSemSinal(caladoHaMs(e));
      return monta("sem-sinal", e.origem, "sem escrita há mais de 30 min", texto);
    }
    return monta("andamento", e.origem);
  }

  // 6b. Turno encerrado com comando de espera do GitHub em segundo plano: a hora em que começou a espera.
  if (e.githubDesde != null) return monta("esperando", e.origem, null, `Esperando o teste do GitHub desde ${horaSP(e.githubDesde)}`);

  // 7. Turno encerrado numa conversa que pode continuar.
  if (e.podeContinuar) return monta("ocioso", deducao(e));

  // 7b. Executor do laço que acabou, sem a linha do aceite, enquanto o supervisor trabalha: em teste.
  if (e.emTeste) return monta("esperando", e.origem, null, "Em teste");

  // 8. Terminou sem resultado registrado: não se afirma sucesso.
  if (e.papel === "worker" && e.despacho === null && e.endTurnComTexto)
    return monta("sem-resultado", e.origem, "Resultado não informado", "Terminou e respondeu");
  return monta("sem-resultado", deducao(e), "terminou, resultado não registrado: sucesso não confirmado");
}
