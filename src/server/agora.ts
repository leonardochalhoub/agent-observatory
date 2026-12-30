// F62 agora-na-resposta: o passo em que cada folha está, lido da pasta do registro da Factory (anexo B). Só lê a pasta e o
// banco. A pasta é lida uma vez por resposta: quem chama passa a lista adiante.
import { readdirSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import type { Db } from "./db";
import { despachosPorId, donoDasEtapas } from "./etapas";
import { clock } from "./metrics";

export const ETAPAS_DO_PASSO = ["fila", "escrevendo", "testando", "conferindo", "entregando"] as const;
export type EtapaDoPasso = (typeof ETAPAS_DO_PASSO)[number];

/** Limite de letras de `titulo` e `folha` (anexo D): cortados aqui, no servidor. */
const LIMITE = 120;
/** A folha como a Factory grava: `T-AAAAMMDD-` antes do slug, sem o sufixo de ciclo (B-5). */
const FOLHA = /^T-\d{8}-/;

/** Um passo do arquivo, validado e vivo. `folha` e `titulo` já cortados. */
export interface PassoLido {
  pid: number;
  nasceu: number;
  etapa: EtapaDoPasso;
  desde: string;
  folha: string;
  titulo: string;
  projeto: string;
  pasta: string;
  supervisor: string;
  worker: string | null;
  especialista: string | null;
  naFrente: number | null;
}

/** O passo como as respostas o mostram (B-1): sem pid, pasta nem projeto. */
export interface Agora {
  etapa: EtapaDoPasso;
  desde: string;
  worker: string | null;
  especialista: string | null;
  naFrente: number | null;
  folha: string;
  titulo: string;
}

/** Diz se o valor é texto. */
const ehTexto = (v: unknown): v is string => typeof v === "string";
/** Diz se o valor é um número inteiro. */
const ehInteiro = (v: unknown): v is number => typeof v === "number" && Number.isInteger(v);
/** Diz se o valor falta (`undefined` ou `null`). */
const ausente = (v: unknown): boolean => v === undefined || v === null;
/** Corta o texto em `LIMITE` caracteres. */
const cortado = (s: string): string => Array.from(s).slice(0, LIMITE).join("");
/** Código do erro (como "ENOENT"), ou `undefined` se não houver. */
const codigo = (erro: unknown): string | undefined => (erro instanceof Error && "code" in erro && typeof erro.code === "string" ? erro.code : undefined);

/** Só o nome: o registro pode trazer a instrução junto ("especialista-telas; leia…"). */
const cortaEspecialista = (s: string): string | null => s.trim().split(/[;,\s]/)[0] || null;

/** O passo do arquivo com os campos do anexo B validados (anexo E); `null` quando um falta, tem outro tipo ou tem folha sem `T-AAAAMMDD-`. */
function passoDe(bruto: unknown): PassoLido | null {
  if (typeof bruto !== "object" || bruto === null || Array.isArray(bruto)) return null;
  const { pid, nasceu, etapa, desde, folha, titulo, projeto, pasta, supervisor, worker, especialista, na_frente } = bruto as Record<string, unknown>;
  if (!ehInteiro(pid) || pid <= 0 || !ehInteiro(nasceu) || !ehTexto(etapa) || !ehTexto(desde) || !ehTexto(folha) || !ehTexto(titulo)) return null;
  if (!ehTexto(projeto) || !ehTexto(pasta) || !ehTexto(supervisor)) return null;
  if (!(ETAPAS_DO_PASSO as readonly string[]).includes(etapa) || Number.isNaN(Date.parse(desde)) || !FOLHA.test(folha)) return null;
  if ((!ausente(worker) && !ehTexto(worker)) || (!ausente(especialista) && !ehTexto(especialista))) return null;
  if (!ausente(na_frente) && !(ehInteiro(na_frente) && na_frente >= 0)) return null;
  return {
    pid,
    nasceu,
    etapa: etapa as EtapaDoPasso,
    desde,
    folha: cortado(folha),
    titulo: cortado(titulo),
    projeto,
    pasta,
    supervisor,
    worker: ehTexto(worker) ? worker : null,
    especialista: ehTexto(especialista) ? cortaEspecialista(especialista) : null,
    naFrente: ehInteiro(na_frente) ? na_frente : null,
  };
}

/**
 * O processo do passo vive com o mesmo início: campo 22 de `/proc/<pid>/stat` (contado depois do último `)`) igual a `nasceu`.
 * Processo morto, ou pid reaproveitado por outro, é falso. Sem `/proc` (outro sistema), tudo conta como morto.
 */
function vivo(pid: number, nasceu: number): boolean {
  let stat: string;
  try {
    stat = readFileSync(`/proc/${pid}/stat`, "utf8");
  } catch {
    return false;
  }
  const campos = stat.slice(stat.lastIndexOf(")") + 2).split(" ");
  return Number(campos[22 - 3]) === nasceu;
}

/**
 * Os passos vivos da pasta do registro (`FABRICA_AGORA_DIR`; o padrão é `~/.local/state/fabrica/agora`). Lê a pasta a cada
 * chamada. Pasta que não existe é o caso legado: nada e nenhum aviso. Pasta que existe e não se lê é um aviso. Arquivo
 * ruim (campo faltando ou de outro tipo, etapa fora da lista, folha sem `T-AAAAMMDD-`, JSON quebrado) conta um aviso.
 * Processo morto ou reaproveitado some sem aviso. Arquivo que sumiu entre a lista e a leitura também.
 */
export function lerPassos(): { passos: PassoLido[]; avisos: number } {
  const pasta = process.env.FABRICA_AGORA_DIR || join(homedir(), ".local", "state", "fabrica", "agora");
  let nomes: string[];
  try {
    nomes = readdirSync(pasta);
  } catch (erro) {
    return { passos: [], avisos: codigo(erro) === "ENOENT" ? 0 : 1 };
  }
  const passos: PassoLido[] = [];
  let avisos = 0;
  for (const nome of nomes) {
    if (!nome.endsWith(".json")) continue;
    let bruto: unknown;
    try {
      bruto = JSON.parse(readFileSync(join(pasta, nome), "utf8"));
    } catch (erro) {
      // o processo acabou e tirou o arquivo entre a lista e a leitura: não é aviso
      if (codigo(erro) !== "ENOENT") avisos++;
      continue;
    }
    const passo = passoDe(bruto);
    if (passo === null) avisos++;
    else if (vivo(passo.pid, passo.nasceu)) passos.push(passo);
  }
  return { passos, avisos };
}

/** O passo como a resposta mostra: na fila, `naFrente` vale; nas outras etapas, `null` (B-2). */
const paraAgora = (p: PassoLido): Agora => ({
  etapa: p.etapa,
  desde: p.desde,
  worker: p.worker,
  especialista: p.especialista,
  naFrente: p.etapa === "fila" ? p.naFrente : null,
  folha: p.folha,
  titulo: p.titulo,
});

/** Cada passo ligado à tarefa pela sessão do SUPERVISOR (`donoDasEtapas`); sem sessão de tarefa, fica de fora sem aviso (B-8). */
function ligar(db: Db, passos: PassoLido[]): Map<number, Agora[]> {
  const porTarefa = new Map<number, PassoLido[]>();
  if (passos.length === 0) return porTarefa;
  const porId = despachosPorId(db);
  if (porId.size === 0) return porTarefa;
  const dono = donoDasEtapas(db, porId, [...new Set(passos.map((p) => p.supervisor))]);
  for (const p of passos) {
    const numero = dono(p.supervisor, Date.parse(p.desde));
    if (numero === null) continue;
    const lista = porTarefa.get(numero);
    if (lista) lista.push(p);
    else porTarefa.set(numero, [p]);
  }
  // o mais antigo primeiro; dois do mesmo SUPERVISOR geram dois itens (B-2)
  return new Map([...porTarefa].map(([numero, lista]): [number, Agora[]] => [numero, lista.sort((a, b) => Date.parse(a.desde) - Date.parse(b.desde)).map(paraAgora)]));
}

/** Os passos de cada tarefa (número do item do Orca). Tarefa sem passo não entra no mapa. */
export function agoraDasTarefas(db: Db, passos: PassoLido[]): Map<number, Agora[]> {
  return ligar(db, passos);
}

/** Os passos da tarefa dona da sessão `sessao` (a raiz da árvore); sem tarefa ou sem passo, `null` (B-11). */
export function agoraDaSessao(db: Db, passos: PassoLido[], sessao: string): Agora[] | null {
  const numero = donoDasEtapas(db, despachosPorId(db), [sessao])(sessao, clock());
  if (numero === null) return null;
  return ligar(db, passos).get(numero) ?? null;
}
