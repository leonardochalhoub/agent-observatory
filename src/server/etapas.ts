// F18a: as etapas XS e S de cada tarefa, lidas dos `factory/runs.jsonl` que a ingestão achou e ligadas à tarefa pela sessão. Só leitura.
import { readFileSync, statSync } from "node:fs";
import { dirname } from "node:path";
import { nomeDoProjeto } from "./adapters/fabrica";
import type { OrcaState } from "./adapters/orca";
import { instant, obj, text } from "./adapters/types";
import { aplicaCorrecoes, type LinhaDeGate } from "./correcao";
import type { Db } from "./db";
import { principalDe } from "./ingest";
import { idDoDespacho, primeirosPedidos } from "./metrics";

export interface Etapa {
  folha: string;
  titulo: string;
  tamanho: "XS" | "S";
  minutos: number;
  aceita: boolean;
  inicio: string;
  fim: string;
  ciclo: number;
  recusa: "codigo" | "preparo" | null;
}

/** Uma linha do medidor já escolhida: a etapa sem o ciclo, o projeto, as sessões que podem ligá-la a uma tarefa e a linha crua. */
export interface CicloDoMedidor {
  linha: Record<string, unknown>;
  projeto: string;
  etapa: Omit<Etapa, "tamanho" | "ciclo">;
  tamanho: unknown;
  campos: number;
  sessoes: string[];
}

interface Despacho {
  numero: number;
  ref: string;
  inicio: number;
  fim: number;
}

/** Por que uma etapa recusada foi recusada: o juiz refutou ou o ciclo esgotou (`codigo`); senão, o preparo. */
const recusaDe = (linha: Record<string, unknown>): "codigo" | "preparo" => (linha.verify === "REFUTED" || linha.state === "EXHAUSTED" ? "codigo" : "preparo");

/** A linha como ciclo; sem folha, sem fim ou sem como saber o início, null. */
function cicloDe(linha: Record<string, unknown>, projeto: string): CicloDoMedidor | null {
  const folha = text(linha.task_id) ?? text(linha.task);
  const fim = instant(linha.ended_at ?? linha.ts);
  const segundos = [linha.ciclo_s, linha.duration_s, linha.wall_s].find((s): s is number => typeof s === "number" && Number.isFinite(s));
  const inicio = instant(linha.started_at) ?? (fim && segundos !== undefined ? new Date(Date.parse(fim) - segundos * 1000).toISOString() : null);
  if (!folha || !fim || !inicio) return null;
  const aceita = linha.accepted === true;
  const executores = Array.isArray(linha.executores) ? linha.executores : [];
  return {
    linha,
    projeto,
    etapa: {
      folha,
      titulo: text(linha.titulo) ?? folha,
      minutos: Math.round((segundos ?? (Date.parse(fim) - Date.parse(inicio)) / 1000) / 60),
      aceita,
      inicio,
      fim,
      recusa: aceita ? null : recusaDe(linha),
    },
    tamanho: linha.size,
    campos: Object.keys(linha).length,
    sessoes: [obj(linha.supervisor_sessao).claude, ...executores.map((e) => obj(e).sessao)].flatMap((s) => text(s) ?? []),
  };
}

/** Uma linha distinta, interpretada uma vez: o objeto, ou null se quebrada. Todas as cópias do arquivo apontam para a mesma entrada. */
interface Entrada {
  linha: Record<string, unknown> | null;
}

/** Arquivo lido pela última vez: a identidade de quando foi lido e só as referências às entradas (nunca o resultado do split). */
interface Lido {
  sig: string;
  linhas: Entrada[];
}

/** Cache do medidor de um banco: só o que a última listagem ainda usa (o que some é descartado a cada chamada).
 * As chaves de `medidas` são cópias próprias do texto da linha, nunca fatias da string do arquivo. */
interface Cache {
  lidos: Map<string, Lido>;
  medidas: Map<string, Entrada>;
  ultima: { chave: string; ciclos: CicloDoMedidor[] } | null;
}
const caches = new WeakMap<Db, Cache>();

/** O cache das etapas do banco, criado na primeira vez. */
function cacheDo(db: Db): Cache {
  const existente = caches.get(db);
  if (existente) return existente;
  const novo: Cache = { lidos: new Map(), medidas: new Map(), ultima: null };
  caches.set(db, novo);
  return novo;
}

/** Identidade do arquivo sem lê-lo: inode, tamanho, mtime e ctime em nanossegundos. ctime não se ajusta à mão, o que tira de tamanho e mtime a prova sozinha.
 * Limite (troca deliberada): sem ler o conteúdo, uma escrita de mesmo tamanho no mesmo tique do relógio do kernel pode passar. Upgrade: hash do conteúdo se isso aparecer. */
function assinatura(path: string): string {
  const s = statSync(path, { bigint: true });
  return `${s.dev}:${s.ino}:${s.size}:${s.mtimeNs}:${s.ctimeNs}`;
}

/** A linha lida uma vez por conteúdo, por qualquer cópia; quebrada vira null. A chave guardada é uma cópia própria do texto (não prende a string do arquivo) e a interpretação parte dela. */
function medida(medidas: Cache["medidas"], bruta: string): Entrada {
  const existente = medidas.get(bruta);
  if (existente) return existente;
  const copia = Buffer.from(bruta, "utf8").toString("utf8");
  let linha: Record<string, unknown> | null;
  try {
    linha = obj(JSON.parse(copia));
  } catch {
    linha = null;
  }
  const entrada: Entrada = { linha };
  medidas.set(copia, entrada);
  return entrada;
}

/** Cada ciclo uma vez, pela chave (projeto, folha, hora de início); a cópia sem git não repete o que um repositório trouxe.
 * Arquivo inalterado não é relido e, sem nenhuma mudança na lista, a resposta anterior volta. Arquivo removido sai do cache. */
export function ciclosDoMedidor(db: Db): CicloDoMedidor[] {
  const cache = cacheDo(db);
  const arquivos = (db.raw.prepare("SELECT path FROM cursor WHERE removed = 0 AND path LIKE '%/factory/runs.jsonl'").all() as { path: string }[])
    .map(({ path }) => {
      const pasta = dirname(dirname(path));
      return { path, pasta, principal: principalDe(pasta) };
    })
    // com git primeiro: a cópia só é lida depois de se saber o que os repositórios trouxeram
    .sort((a, b) => Number(a.principal === null) - Number(b.principal === null));
  const vistos: { path: string; sig: string; principal: string | null; projeto: string; linhas: Entrada[] }[] = [];
  for (const { path, pasta, principal } of arquivos) {
    try {
      const sig = assinatura(path); // antes da leitura: se o arquivo mudar no meio, a próxima chamada vê outra identidade
      let arquivo = cache.lidos.get(path);
      if (!arquivo || arquivo.sig !== sig) {
        arquivo = { sig, linhas: readFileSync(path, "utf8").split("\n").map((bruta) => medida(cache.medidas, bruta)) };
        cache.lidos.set(path, arquivo);
      }
      vistos.push({ path, sig, principal, projeto: nomeDoProjeto(principal ?? pasta), linhas: arquivo.linhas });
    } catch {
      continue; // arquivo ou repositório que sumiu: os outros continuam
    }
  }
  const presentes = new Set(vistos.map((v) => v.path));
  for (const path of cache.lidos.keys()) if (!presentes.has(path)) cache.lidos.delete(path);
  const chave = JSON.stringify(vistos.map(({ path, sig, principal, projeto }) => [path, sig, principal, projeto]));
  if (cache.ultima?.chave === chave) return [...cache.ultima.ciclos];
  const comGit = new Set<string>();
  const comGitCorrecao = new Set<string>();
  const ciclos = new Map<string, CicloDoMedidor>();
  // a correção (`corrige`) não vira ciclo: é guardada e aplicada ao ciclo do alvo depois de ler tudo
  const correcoes: LinhaDeGate[] = [];
  const vistasCorrecao = new Set<Record<string, unknown>>();
  for (const { principal, projeto, linhas } of vistos) {
    for (const { linha } of linhas) {
      if (!linha) continue; // linha quebrada
      const folha = text(linha.task_id) ?? text(linha.task);
      if (linha.corrige !== undefined && linha.corrige !== null) {
        // a cópia sem git não repete a correção que um repositório trouxe, nem a mesma linha duas vezes
        const chave = JSON.stringify([folha, text(linha.corrige) ?? null, instant(linha.ended_at ?? linha.ts)]);
        if (principal !== null) comGitCorrecao.add(chave);
        else if (comGitCorrecao.has(chave)) continue;
        if (vistasCorrecao.has(linha)) continue;
        vistasCorrecao.add(linha);
        correcoes.push({
          ordem: correcoes.length,
          execucao: JSON.stringify([projeto, folha]),
          fim: instant(linha.ended_at ?? linha.ts),
          inicio: null,
          corrige: text(linha.corrige) ?? null,
          correcao: true,
          aceita: typeof linha.accepted === "boolean" ? linha.accepted : null,
        });
        continue;
      }
      const hora = text(linha.started_at) ?? text(linha.ts) ?? text(linha.ended_at);
      const daFolha = JSON.stringify([folha, hora]);
      if (principal !== null) comGit.add(daFolha);
      else if (comGit.has(daFolha)) continue;
      const novo = cicloDe(linha, projeto);
      if (!novo) continue;
      const chaveCiclo = JSON.stringify([projeto, novo.etapa.folha, hora]);
      const velho = ciclos.get(chaveCiclo);
      if (!velho || novo.etapa.fim > velho.etapa.fim || (novo.etapa.fim === velho.etapa.fim && novo.campos > velho.campos)) ciclos.set(chaveCiclo, novo);
    }
  }
  // poda: linha canônica que nenhum arquivo atual referencia sai do cache, com a sua cópia do texto
  const usadas = new Set(vistos.flatMap((v) => v.linhas));
  for (const [copia, entrada] of cache.medidas) if (!usadas.has(entrada)) cache.medidas.delete(copia);
  // o alvo de uma correção é o ciclo (a chave dele é projeto, folha e início): ele leva o `aceita` da última correção
  const todos = [...ciclos.values()];
  const alvos: LinhaDeGate[] = todos.map((c, i) => ({
    ordem: i,
    execucao: JSON.stringify([c.projeto, c.etapa.folha]),
    fim: c.etapa.fim,
    inicio: text(c.linha.started_at) ?? null,
    corrige: null,
    correcao: false,
    aceita: c.etapa.aceita,
  }));
  const finais = new Map(aplicaCorrecoes([...alvos, ...correcoes.map((c) => ({ ...c, ordem: todos.length + c.ordem }))]).map((l): [number, boolean] => [l.ordem, l.aceita === true]));
  const resposta = todos.map((c, i) => {
    const aceita = finais.get(i) ?? c.etapa.aceita;
    return aceita === c.etapa.aceita ? c : { ...c, etapa: { ...c.etapa, aceita, recusa: aceita ? null : recusaDe(c.linha) } };
  });
  cache.ultima = { chave, ciclos: resposta };
  return [...resposta];
}

/** Despachos de `meta.orca` por id (ref ou latest). */
export function despachosPorId(db: Db): Map<string, Despacho[]> {
  const estado = (db.raw.prepare("SELECT value FROM meta WHERE key = 'orca'").get() as { value?: string } | undefined)?.value;
  const porId = new Map<string, Despacho[]>();
  for (const item of (estado ? (JSON.parse(estado) as OrcaState).items : undefined) ?? [])
    for (const d of item.dispatches) {
      const despacho = { numero: item.number, ref: d.ref, inicio: d.startedAt ? Date.parse(d.startedAt) : NaN, fim: d.settledAt ? Date.parse(d.settledAt) : Infinity };
      for (const id of new Set([d.ref, d.latest])) {
        if (!id) continue;
        const lista = porId.get(id);
        if (lista) lista.push(despacho);
        else porId.set(id, [despacho]);
      }
    }
  return porId;
}

/** A tarefa entre as candidatas: a única; no mesmo despacho, a mais nova (empate, número maior); senão, sem dono. */
function unica(candidatas: Despacho[]): number | null {
  const [primeira] = candidatas;
  if (!primeira) return null;
  if (candidatas.every((d) => d.numero === primeira.numero)) return primeira.numero;
  if (candidatas.some((d) => d.ref !== primeira.ref)) return null;
  /** Início do despacho em ms; sem hora, vale o mais antigo. */
  const hora = (d: Despacho) => (Number.isNaN(d.inicio) ? -Infinity : d.inicio);
  return candidatas.reduce((a, b) => (hora(b) > hora(a) || (hora(b) === hora(a) && b.numero > a.numero) ? b : a)).numero;
}

/** Tarefa de uma sessão no início de uma folha; lê `run`, `edge` e os pedidos uma vez só. */
export function donoDasEtapas(db: Db, porId: Map<string, Despacho[]>, externas: string[]): (sessao: string, inicio: number) => number | null {
  const ids = new Map((db.raw.prepare("SELECT id, external_id FROM run").all() as { id: number; external_id: string }[]).map((r) => [r.external_id, r.id]));
  const chamadores = new Map<number, number[]>();
  for (const e of db.raw.prepare("SELECT from_id, to_id FROM edge").all() as { from_id: number; to_id: number }[]) {
    const lista = chamadores.get(e.to_id);
    if (lista) lista.push(e.from_id);
    else chamadores.set(e.to_id, [e.from_id]);
  }
  // só os pedidos das sessões do medidor e de quem as alcança (o Set cresce enquanto é percorrido)
  const alcancam = new Set(externas.flatMap((s) => ids.get(s) ?? []));
  for (const id of alcancam) for (const de of chamadores.get(id) ?? []) alcancam.add(de);
  const supervisoras = new Map<number, Despacho[]>();
  for (const [id, pedido] of primeirosPedidos(db, [...alcancam])) {
    const despacho = idDoDespacho(pedido);
    if (despacho !== undefined) supervisoras.set(id, porId.get(despacho) ?? []);
  }
  /** Os despachos das supervisoras alcançadas subindo pelas arestas a partir da execução. */
  const candidatas = (id: number): Despacho[] => {
    const vistos = new Set([id]);
    const achadas: Despacho[] = [];
    for (const atual of vistos) {
      const dela = supervisoras.get(atual);
      // SUPERVISORA: entram os despachos dela e o caminho para quem a chamou acaba aqui
      if (dela) achadas.push(...dela);
      else for (const de of chamadores.get(atual) ?? []) vistos.add(de);
    }
    return achadas;
  };
  return (sessao, inicio) => {
    const id = ids.get(sessao);
    if (id === undefined) return null;
    const todas = candidatas(id);
    return unica(todas) ?? unica(todas.filter((d) => d.inicio <= inicio && inicio <= d.fim));
  };
}

/** A tarefa (número do item do Orca) de cada uma das `sessoes` no início de uma folha; sem Orca, ninguém tem tarefa. */
export function donoDasSessoes(db: Db, sessoes: string[]): (sessao: string, inicio: number) => number | null {
  const porId = despachosPorId(db);
  return porId.size ? donoDasEtapas(db, porId, sessoes) : () => null;
}

/** As etapas XS e S de cada tarefa (número do item do Orca), em ordem de início. Sem Orca, vazio. `lidos` evita reler o medidor. */
export function etapasPorTarefa(db: Db, lidos?: CicloDoMedidor[]): Map<number, Etapa[]> {
  const porTarefa = new Map<number, Etapa[]>();
  const porId = despachosPorId(db);
  if (!porId.size) return porTarefa;
  const ciclos = (lidos ?? ciclosDoMedidor(db))
    .filter((c) => c.tamanho === "XS" || c.tamanho === "S")
    .sort((a, b) => a.etapa.inicio.localeCompare(b.etapa.inicio));
  const dono = donoDasEtapas(db, porId, ciclos.flatMap((c) => c.sessoes));
  const vezes = new Map<string, number>();
  for (const { projeto, etapa, tamanho, sessoes } of ciclos) {
    let numero: number | null = null;
    for (const sessao of sessoes) if ((numero = dono(sessao, Date.parse(etapa.inicio))) !== null) break;
    if (numero === null) continue;
    const chave = JSON.stringify([numero, projeto, etapa.folha]);
    const ciclo = (vezes.get(chave) ?? 0) + 1;
    vezes.set(chave, ciclo);
    const lista = porTarefa.get(numero) ?? [];
    lista.push({ ...etapa, tamanho: tamanho as Etapa["tamanho"], ciclo });
    porTarefa.set(numero, lista);
  }
  return porTarefa;
}
