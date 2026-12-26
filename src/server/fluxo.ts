// r1-fluxo (tarefa 329): o que há em cada etapa do fluxo da Factory. Só lê; cada número é o tamanho da própria lista.
import { statSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import type { Etapa, IdEtapa, ItemDoFluxo, RespostaFluxo } from "../lib/fluxo";
import { periodRange, type Periodo } from "../lib/period";
import type { OrcaState } from "./adapters/orca";
import { lerPassos, type EtapaDoPasso } from "./agora";
import type { Db } from "./db";
import { lerFatos } from "./desempenho";
import { donasDe, factoryDaTarefa } from "./factories";
import { quadro } from "./quadro";
import { redact } from "./redact";

/** O passo da Factory que prova cada etapa; `fila` vale antes de várias, então não prova nenhuma. */
const ETAPA_DO_PASSO: Partial<Record<EtapaDoPasso, IdEtapa>> = { escrevendo: "implementa", conferindo: "verifica", testando: "evidencia", entregando: "pr" };

const semDado = (): Etapa => ({ n: null, parcial: false, itens: [] });
const contada = (itens: ItemDoFluxo[]): Etapa => ({ n: itens.length, parcial: false, itens });
/** Com registro ilegível, os itens lidos contam como parcial; sem nenhum, não há prova de que é zero. */
const comFalha = (itens: ItemDoFluxo[], falha: boolean): Etapa => (!falha ? contada(itens) : itens.length ? { n: itens.length, parcial: true, itens } : semDado());

const link = (tarefa: number): string => `/tarefas/${tarefa}`;
const itemDaTarefa = (numero: number, titulo: string, desde: string | null): ItemDoFluxo => ({ texto: titulo, href: link(numero), worker: null, especialista: null, desde });

/** O estado dos passos: a mesma pasta de `lerPassos`, que não diz se ela existe. */
function lerRegistroDePassos(): RespostaFluxo["registro"] {
  const pasta = process.env.FABRICA_AGORA_DIR || join(homedir(), ".local", "state", "fabrica", "agora");
  try {
    if (statSync(pasta, { throwIfNoEntry: false }) === undefined) return "ausente";
  } catch {
    return "parcial"; // existe e não se lê
  }
  return lerPassos().avisos > 0 ? "parcial" : "lido";
}

/** O Orca respondeu as tarefas alguma vez (mesmo que nenhuma)? */
function temTarefasDoOrca(db: Db): boolean {
  const linha = db.raw.prepare("SELECT value FROM meta WHERE key = 'orca'").get() as { value: string } | undefined;
  return linha !== undefined && (JSON.parse(linha.value) as OrcaState).items !== undefined;
}

export function fluxo(db: Db, periodo: Periodo | "intervalo", agora: Date, opcoes: { factory: string | null; custom?: { from: string; to: string } }): RespostaFluxo {
  const { factory, custom } = opcoes;
  const { from, to, label } = periodRange(periodo, agora, custom);
  const noPeriodo = (iso: string | null): boolean => {
    const ms = iso === null ? NaN : Date.parse(iso);
    return ms >= from.getTime() && ms < to.getTime();
  };
  const registro = lerRegistroDePassos();
  const orca = temTarefasDoOrca(db);
  const etapas: RespostaFluxo["etapas"] = {
    pedido: semDado(), spec: semDado(), aprova: semDado(), plano: semDado(), implementa: semDado(),
    verifica: semDado(), evidencia: semDado(), pr: semDado(), release: semDado(), retorno: semDado(),
  };

  const contas = orca ? donasDe(db) : null;
  const factoryDe = new Map((contas?.tarefas ?? []).map((t): [number, string] => [t.numero, factoryDaTarefa(t, contas!.peloProjeto)]));
  const daFactory = (id: string | undefined): boolean => factory === null || id === factory;

  if (contas) {
    const colunas = quadro(db, periodo, agora, custom).colunas;
    const cartoes = colunas.flatMap((c) => c.cartoes).filter((c) => daFactory(c.factoryId));
    etapas.pedido = contada(
      (colunas.find((c) => c.id === "planejada")?.cartoes ?? []).filter((c) => daFactory(c.factoryId)).map((c) => itemDaTarefa(c.numero, c.titulo, c.desde)),
    );

    if (registro !== "ausente") {
      const passos = cartoes.flatMap((c) => (c.agora ?? []).map((passo) => ({ numero: c.numero, passo })));
      for (const [etapaDoPasso, id] of Object.entries(ETAPA_DO_PASSO)) {
        const itens = passos
          .filter(({ passo }) => passo.etapa === etapaDoPasso)
          .map(({ numero, passo }): ItemDoFluxo => ({ texto: redact(passo.titulo), href: link(numero), worker: passo.worker, especialista: passo.especialista, desde: passo.desde }));
        etapas[id] = comFalha(itens, registro === "parcial");
      }
    }

    // a mesma conta das `concluidas` de `factories` (inclui a tarefa em Revisão, que o quadro tira dos cartões)
    etapas.release = contada(
      contas.tarefas.flatMap((t) => {
        const fim = t.terminadaEm ?? t.atualizadaEm;
        return t.estado === "done" && noPeriodo(fim) && daFactory(factoryDe.get(t.numero)) ? [itemDaTarefa(t.numero, t.titulo, fim)] : [];
      }),
    );
  }

  // sem as tarefas do Orca não há como dizer de que factory é uma lição
  const { fatos, semArquivo, ilegiveis } = lerFatos();
  if (!semArquivo && (factory === null || contas)) {
    // uma por texto igual; fica a primeira do arquivo
    const licoes = new Map<string, ItemDoFluxo>();
    for (const f of fatos) {
      if (f.fato !== "licao" || typeof f.licao !== "string" || licoes.has(f.licao) || !noPeriodo(f.hora) || !daFactory(factoryDe.get(f.tarefa))) continue;
      licoes.set(f.licao, { texto: redact(f.licao), href: factoryDe.has(f.tarefa) ? link(f.tarefa) : null, worker: null, especialista: null, desde: f.hora });
    }
    etapas.retorno = comFalha([...licoes.values()], ilegiveis > 0);
  }

  return { periodo: { chave: periodo, rotulo: label }, registro, etapas };
}
