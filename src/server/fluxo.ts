// r1-fluxo (tarefa 329): o que há em cada etapa do fluxo da Factory. Só lê; cada número é o tamanho da própria lista.
import { statSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { montaCartao, type CartaoDaTarefa, type EntradaDoCartao, type Etapa, type IdEtapa, type ItemDoFluxo, type RespostaFluxo } from "../lib/fluxo";
import { periodRange, type Periodo } from "../lib/period";
import { cruza, intervalos } from "../lib/tarefas-lista";
import { prMaisRecente, type OrcaItem, type OrcaState, type PrDoOrca } from "./adapters/orca";
import { linhaPapel } from "./agentes";
import { lerRegistro } from "./agile/registro";
import { agoraDasTarefas, lerPassos, type Agora, type EtapaDoPasso } from "./agora";
import type { Db } from "./db";
import { donoDasSessoes } from "./etapas";
import { lerFatos } from "./desempenho";
import { donasDe, factoryDaTarefa, SEM_FACTORY } from "./factories";
import { metricOfRuns, primeirosPedidos } from "./metrics";
import { lePainel } from "./painel-arquivo";
import { colunaDe, entradaDe, ordenaColunas, quemEstaDe } from "./quadro";
import { agruparPorTarefa, caminhoDasPassagens, lerPassagens, lugaresDasTarefas, supervisorDaTarefa, type Cursor, type Lugar, type LeituraDasPassagens, type PassagemDoRegistro, type TarefaParaLugar, type TarefaViva } from "./registro-passagens";
import { redact } from "./redact";
import { chaveDaTarefa } from "./sigla";
import type { Tarefa } from "./tarefas";

/** O passo da Factory que prova cada etapa, na ordem do fluxo (vale o primeiro com passo); `fila` não prova etapa nenhuma. `testando` é Verifica e `conferindo` é Evidência (formato fechado, 28/12). */
const ETAPA_DO_PASSO: readonly [EtapaDoPasso, IdEtapa][] = [["escrevendo", "implementa"], ["testando", "verifica"], ["conferindo", "evidencia"], ["entregando", "pr"]];
/** As sete etapas do desenho: as tarefas vivas saem nelas (B-3). */
const SETE: readonly IdEtapa[] = ["spec", "aprova", "plano", "implementa", "verifica", "evidencia", "pr"];
/** As etapas que a pasta dos passos prova; spec, aprova e plano vêm do registro de passagens. */
const PELOS_PASSOS: readonly IdEtapa[] = ["implementa", "verifica", "evidencia", "pr"];

/** A resposta de `fluxo`: a de `lib/fluxo` mais o registro de passagens e as tarefas vivas. */
export interface RespostaDoFluxo extends RespostaFluxo {
  /** o registro de passagens: "ausente" sem arquivo; "parcial" com linha que não entra ou arquivo que não se lê */
  passagens: LeituraDasPassagens["estado"];
  /** cada tarefa viva uma vez, com o lugar, o `desde`, se é deduzida e o modo; sem o Orca, vazio */
  vivas: TarefaViva[];
  /** os cartões das vivas: no máximo 8, na ordem da conta de vivas; sem `quadro()`; sem viva, vazio */
  cartoes: CartaoDaTarefa[];
}

/** Etapa sem contagem (`null`) e sem itens. */
const semDado = (): Etapa => ({ n: null, parcial: false, itens: [] });
/** Etapa com a contagem dos itens lidos. */
const contada = (itens: ItemDoFluxo[]): Etapa => ({ n: itens.length, parcial: false, itens });
/** Com registro ilegível, os itens lidos contam como parcial; sem nenhum, não há prova de que é zero. */
const comFalha = (itens: ItemDoFluxo[], falha: boolean): Etapa => (!falha ? contada(itens) : itens.length ? { n: itens.length, parcial: true, itens } : semDado());

/** Endereço da página da tarefa. */
const link = (tarefa: number): string => `/tarefas/${tarefa}`;
/** Item do fluxo de uma tarefa, sem worker nem especialista. */
const itemDaTarefa = (numero: number, titulo: string, desde: string | null): ItemDoFluxo => ({ texto: titulo, href: link(numero), worker: null, especialista: null, desde });

/** O mais antigo dos `desde` de uma lista de passos (que não pode ser vazia). */
const maisAntigo = (passos: Agora[]): string => passos.map((p) => p.desde).reduce((a, b) => (Date.parse(b) < Date.parse(a) ? b : a));

/** Os passos de uma etapa de uma tarefa num item: o título do primeiro e os nomes sem repetir, juntos por ", " (B-2); o `desde` é o da etapa. */
function itemDoPasso(numero: number, passos: Agora[], desde: string): ItemDoFluxo {
  /** Os nomes distintos do campo nos passos, separados por vírgula; `null` sem nenhum. */
  const nomes = (campo: "worker" | "especialista"): string | null => {
    const unicos = [...new Set(passos.map((p) => p[campo]).filter((n): n is string => n !== null))];
    return unicos.length ? unicos.join(", ") : null;
  };
  return { texto: redact(passos[0]!.titulo), href: link(numero), worker: nomes("worker"), especialista: nomes("especialista"), desde };
}

/** O passo que vale para a tarefa: o primeiro de `ETAPA_DO_PASSO` que ela tem, com o `desde` mais antigo desse. */
function passoDaTarefa(passos: Agora[]): { etapa: IdEtapa; desde: string } | null {
  for (const [etapaDoPasso, id] of ETAPA_DO_PASSO) {
    const mesmos = passos.filter((p) => p.etapa === etapaDoPasso);
    if (mesmos.length) return { etapa: id, desde: maisAntigo(mesmos) };
  }
  return null;
}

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

/** Os itens do Orca como estão em `meta.orca`; `undefined` quando o Orca nunca respondeu as tarefas (mesmo que nenhuma). */
function itensDoOrcaGuardados(db: Db): OrcaItem[] | undefined {
  const linha = db.raw.prepare("SELECT value FROM meta WHERE key = 'orca'").get() as { value: string } | undefined;
  return linha === undefined ? undefined : (JSON.parse(linha.value) as OrcaState).items;
}

/** A tarefa como a conta de lugares a lê. Só a em andamento traz fatos (passo, PR, criação): a que espera a pessoa responsável entra só com passagem (B-2, B-7). */
function paraLugar(t: Tarefa, andamento: boolean, passos: Agora[], pr: PrDoOrca | null): TarefaParaLugar {
  return {
    numero: t.numero,
    estado: andamento ? "in_progress" : t.estado,
    criadaEm: andamento ? t.criadaEm : null,
    atualizadaEm: t.atualizadaEm,
    // o PR é o mais recente do item (`prMaisRecente`): juntado prova release; aberto segue como fato de pr (B-1, B-3)
    prAberto: andamento && pr !== null && pr.estado !== "merged",
    prJuntado: andamento && pr !== null && pr.estado === "merged",
    passo: andamento ? passoDaTarefa(passos) : null,
    // sem fato de spec: sem passo nem PR, a tarefa em andamento cai em pedido → spec pela criação
    spec: null,
  };
}

/**
 * Onde parou a leitura de cada registro de passagens: a conta roda a cada pedido, então cada volta lê só o que o arquivo ganhou.
 * Simplificação: o cursor só vê encolhimento; o registro só cresce. Upgrade: guardar a identidade do arquivo (inode) se a Fábrica passar a trocá-lo.
 */
const cursores = new Map<string, Cursor>();

/** O registro de passagens (`caminhoDasPassagens`), a partir do cursor da leitura anterior. */
function lerRegistroDePassagens(): LeituraDasPassagens {
  const caminho = caminhoDasPassagens();
  const leitura = lerPassagens(caminho, cursores.get(caminho));
  cursores.set(caminho, leitura.cursor);
  return leitura;
}

/** As sessões de SUPERVISOR das passagens sem tarefa: a dona de cada uma sai de `donoDasSessoes`. */
const sessoesSemTarefa = (passagens: PassagemDoRegistro[]): string[] => [...new Set(passagens.flatMap((p) => (p.tarefa === null && p.supervisor !== null ? [p.supervisor] : [])))];

/** Quantos cartões a resposta leva: as primeiras vivas da conta, na ordem dela (decisão da coordenação, 29/12). */
const CARTOES_MAX = 8;

/** O `lugar` do cartão: a etapa; na seta, `de>ate`, e só `de` quando não há `ate`. */
const lugarDoCartao = (lugar: Lugar): string => (lugar.tipo === "etapa" ? lugar.etapa : lugar.ate === null ? lugar.de : `${lugar.de}>${lugar.ate}`);

/** A especialidade que cada execução declara (`run.especialista`), numa consulta por id. */
function especialistasDas(db: Db, ids: number[]): Map<number, string | null> {
  if (ids.length === 0) return new Map();
  const marcas = ids.map(() => "?").join(",");
  const linhas = db.raw.prepare(`SELECT id, especialista FROM run WHERE id IN (${marcas})`).all(...ids) as unknown as { id: number; especialista: string | null }[];
  return new Map(linhas.map((l): [number, string | null] => [l.id, l.especialista]));
}

/** O nome de cada sessão (`run.name` pelo `external_id`), numa consulta; sessão sem execução ou sem nome não entra no mapa. */
function nomesDasSessoes(db: Db, sessoes: string[]): Map<string, string> {
  if (sessoes.length === 0) return new Map();
  const marcas = sessoes.map(() => "?").join(",");
  const linhas = db.raw.prepare(`SELECT external_id, name FROM run WHERE external_id IN (${marcas})`).all(...sessoes) as unknown as { external_id: string; name: string | null }[];
  return new Map(linhas.flatMap((l): [string, string][] => (l.name === null ? [] : [[l.external_id, l.name]])));
}

/** O modelo com mais chamadas de cada execução (o modelo vazio não conta; empate: o nome em ordem), agregado no banco numa consulta. */
function modelosDas(db: Db, ids: number[]): Map<number, string> {
  if (ids.length === 0) return new Map();
  const marcas = ids.map(() => "?").join(",");
  const linhas = db.raw.prepare(`SELECT run_id, model, count(*) AS n FROM usage WHERE run_id IN (${marcas}) AND model IS NOT NULL GROUP BY run_id, model ORDER BY run_id, n DESC, model`).all(...ids) as unknown as { run_id: number; model: string; n: number }[];
  const modelos = new Map<number, string>();
  for (const l of linhas) if (!modelos.has(l.run_id)) modelos.set(l.run_id, l.model);
  return modelos;
}

/**
 * Os cartões das primeiras vivas (no máximo 8). Sem `quadro()` e sem `prontas.ts`: o banco e as contas que já existem (P9).
 * Cada WORKER dos passos vivos leva a especialidade e o modelo da execução ligada à tarefa pelo despacho (`quemEstaDe`, a mesma
 * ligação do quadro), casada pelo nome da linha `Papel:` do pedido. Sem execução com esse nome, ou com mais de uma, é falta (P11).
 */
function cartoesDasVivas(db: Db, vivas: TarefaViva[], tarefas: Map<number, Tarefa>, fabricaDe: Map<number, string>, passosDas: Map<number, Agora[]>, grupos: Map<number, PassagemDoRegistro[]>, prDasTarefas: ReadonlyMap<number, PrDoOrca>, agora: Date): CartaoDaTarefa[] {
  const escolhidas = vivas.flatMap((v): { v: TarefaViva; t: Tarefa }[] => {
    const t = tarefas.get(v.tarefa);
    return t === undefined ? [] : [{ v, t }];
  }).slice(0, CARTOES_MAX);
  if (escolhidas.length === 0) return [];
  const registro = lerRegistro();
  const quem = quemEstaDe(db, escolhidas.map(({ t }) => t), agora);
  const execucoes = [...new Set(escolhidas.flatMap(({ t }) => quem.get(t.numero)?.dosWorkers ?? []))];
  const pedidos = primeirosPedidos(db, execucoes);
  const especialistas = especialistasDas(db, execucoes);
  const modelos = modelosDas(db, execucoes);
  // o nome das sessões que dão SUPERVISOR a estes cartões: uma consulta só
  const nomes = nomesDasSessoes(db, [...new Set(escolhidas.flatMap(({ t }) => (grupos.get(t.numero) ?? []).flatMap((p) => (p.supervisor === null ? [] : [p.supervisor]))))]);
  /** O nome do worker da sessão; `null` se não há. */
  const nomeDaSessao = (sessao: string): string | null => nomes.get(sessao) ?? null;

  return escolhidas.flatMap(({ v, t }): CartaoDaTarefa[] => {
    // o nome de cada execução ligada é o da linha `Papel:` do pedido dela
    const porNome = new Map<string, number[]>();
    for (const id of quem.get(t.numero)?.dosWorkers ?? []) {
      const nome = linhaPapel(pedidos.get(id) ?? null)?.nome;
      if (nome !== undefined) porNome.set(nome, [...(porNome.get(nome) ?? []), id]);
    }
    const workers = [...new Set((passosDas.get(t.numero) ?? []).flatMap((p) => (p.worker === null || p.worker.trim() === "" ? [] : [p.worker.trim()])))].map((nome) => {
      // uma execução com esse nome, ela; nenhuma, ou mais de uma, não prova qual é: falta
      const achadas = porNome.get(nome) ?? [];
      const id = achadas.length === 1 ? achadas[0] : undefined;
      return { nome, especialidade: id === undefined ? null : (especialistas.get(id) ?? null), modelo: id === undefined ? null : (modelos.get(id) ?? null) };
    });
    const medida = metricOfRuns(db, t.execucoes);
    const pr = prDasTarefas.get(t.numero);
    const entrada: EntradaDoCartao = {
      numero: t.numero,
      sigla: chaveDaTarefa(fabricaDe.get(t.numero) ?? SEM_FACTORY, t.numero, registro),
      titulo: redact(t.titulo),
      lugar: lugarDoCartao(v.lugar),
      desde: v.desde,
      // o SUPERVISOR é o da sessão mais recente do registro; sem prova, nulo. O bot do Orca não é SUPERVISOR (B-2)
      supervisor: supervisorDaTarefa(grupos.get(t.numero) ?? [], nomeDaSessao),
      workers,
      pr: pr === undefined ? null : { numero: pr.numero, url: pr.url },
      // com uma chamada sem preço, a soma é parcial: falta ("custo não calculado"), nunca o total de uma parte
      nanoUsd: medida.missing > 0 ? null : medida.nanoUsd,
      durationMs: medida.durationMs,
    };
    const cartao = montaCartao(entrada);
    return cartao === null ? [] : [cartao];
  });
}

/** O que há em cada etapa do fluxo da Factory no período e os cartões das tarefas vivas. */
export function fluxo(db: Db, periodo: Periodo | "intervalo", agora: Date, opcoes: { factory: string | null; custom?: { from: string; to: string } }): RespostaDoFluxo {
  const { factory, custom } = opcoes;
  const { from, to, label } = periodRange(periodo, agora, custom);
  /** Diz se a data cai no período; sem data, não. */
  const noPeriodo = (iso: string | null): boolean => {
    const ms = iso === null ? NaN : Date.parse(iso);
    return ms >= from.getTime() && ms < to.getTime();
  };
  const registro = lerRegistroDePassos();
  const passagens = lerRegistroDePassagens();
  const itensOrca = itensDoOrcaGuardados(db);
  const etapas: RespostaFluxo["etapas"] = {
    pedido: semDado(), spec: semDado(), aprova: semDado(), plano: semDado(), implementa: semDado(),
    verifica: semDado(), evidencia: semDado(), pr: semDado(), release: semDado(), retorno: semDado(),
  };
  const vivas: TarefaViva[] = [];
  const cartoes: CartaoDaTarefa[] = [];

  const contas = itensOrca !== undefined ? donasDe(db) : null;
  const factoryDe = new Map((contas?.tarefas ?? []).map((t): [number, string] => [t.numero, factoryDaTarefa(t, contas!.peloProjeto)]));
  /** Diz se o id é da factory pedida; sem filtro, sempre. */
  const daFactory = (id: string | undefined): boolean => factory === null || id === factory;

  if (contas) {
    const tarefas = new Map(contas.tarefas.map((t): [number, Tarefa] => [t.numero, t]));
    // em andamento é a situação crua do Orca: o painel mostra como planejada a parada há mais de 10 min, e o fluxo a conta como seta (P4)
    const brutos = new Map((itensOrca ?? []).map((i): [number, string | null] => [i.number, i.status]));
    /** Diz se a tarefa está em andamento, pelo painel ou pela situação crua do Orca. */
    const andando = (t: Tarefa): boolean => t.estado === "in_progress" || brutos.get(t.numero) === "in_progress";
    // Pedido: as planejadas, na ordem do quadro e cada uma uma vez (`colunaDe` e `ordenaColunas`, sem o quadro inteiro); a em andamento não entra
    const planejadas = ordenaColunas(
      contas.tarefas.flatMap((t) => {
        const pos = colunaDe(t);
        return pos?.coluna === "planejada" && !andando(t) ? [entradaDe(t, pos)] : [];
      }),
      lePainel(),
      "planejada",
    );
    etapas.pedido = contada(planejadas.filter((e) => daFactory(factoryDe.get(e.tarefa.numero))).map((e) => itemDaTarefa(e.tarefa.numero, e.tarefa.titulo, e.desde)));

    // as da factory que cruzam o período (a conta do total de `factories`); cada uma cai em UMA etapa ou em seta
    const recorte = contas.tarefas.filter((t) => daFactory(factoryDe.get(t.numero)) && cruza(intervalos(t, agora.getTime()), from.getTime(), to.getTime()));
    const passosDas = agoraDasTarefas(db, lerPassos().passos);
    const sessoes = sessoesSemTarefa(passagens.passagens);
    /** A tarefa da sessão naquele instante; sem sessões, sempre `null`. */
    const dono: (sessao: string, inicio: number) => number | null = sessoes.length ? donoDasSessoes(db, sessoes) : () => null;
    // o PR de cada tarefa é o mais recente do item (`prMaisRecente`); tarefa sem PR não tem entrada aqui
    const prDasTarefas = new Map<number, PrDoOrca>();
    for (const i of itensOrca ?? []) {
      const pr = prMaisRecente(i.prs ?? []);
      if (pr !== null) prDasTarefas.set(i.number, pr);
    }
    const grupos = agruparPorTarefa(passagens.passagens, (sessao) => dono(sessao, agora.getTime()));
    const lugares = lugaresDasTarefas(recorte.map((t) => paraLugar(t, andando(t), passosDas.get(t.numero) ?? [], prDasTarefas.get(t.numero) ?? null)), grupos);
    vivas.push(...lugares.vivas);
    cartoes.push(...cartoesDasVivas(db, lugares.vivas, tarefas, factoryDe, passosDas, grupos, prDasTarefas, agora));

    // cada viva entra numa etapa só; a etapa leva o worker e o especialista do passo vivo dela nessa etapa
    const passoDaEtapa = new Map(ETAPA_DO_PASSO.map(([etapaDoPasso, id]) => [id, etapaDoPasso] as const));
    const porEtapa = new Map<IdEtapa, ItemDoFluxo[]>();
    for (const v of lugares.vivas) {
      const t = tarefas.get(v.tarefa);
      if (v.lugar.tipo !== "etapa" || !SETE.includes(v.lugar.etapa) || t === undefined) continue;
      const id = v.lugar.etapa;
      const passos = (passosDas.get(v.tarefa) ?? []).filter((p) => p.etapa === passoDaEtapa.get(id));
      const lista = porEtapa.get(id) ?? [];
      lista.push(passos.length ? itemDoPasso(v.tarefa, passos, v.desde) : itemDaTarefa(v.tarefa, t.titulo, v.desde));
      porEtapa.set(id, lista);
    }
    // sem o registro que a prova, a etapa é sem dado (se nenhuma viva está nela); com ele, zero é zero; ilegível, parcial
    for (const id of SETE) {
      const itens = porEtapa.get(id) ?? [];
      const pelosPassos = PELOS_PASSOS.includes(id);
      const prova = pelosPassos ? registro : passagens.estado;
      const falha = passagens.estado === "parcial" || (pelosPassos && registro === "parcial");
      etapas[id] = prova === "ausente" && itens.length === 0 ? semDado() : comFalha(itens, falha);
    }
    // SUPERVISOR: não é etapa (P1, D3). A tarefa só com o SUPERVISOR vai para cartoes.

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

  return { periodo: { chave: periodo, rotulo: label }, registro, passagens: passagens.estado, etapas, vivas, cartoes };
}
