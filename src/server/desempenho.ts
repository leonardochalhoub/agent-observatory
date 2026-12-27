// F58 desempenho-rota: estimativa e realidade de cada tarefa, onde foi o excesso e o que se aprendeu.
// Só lê: o banco, o relógio, as etapas e o arquivo de fatos da Fábrica. A resposta não leva sessão, nota nem caminho.
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { periodRange } from "../lib/period";
import { obj, text } from "./adapters/types";
import { cicloDe, formaDe, leituraDe, medianaMin, ordemDaLeitura, piorLeitura, usadasDe, type Ciclo, type Forma, type Lado, type Leitura } from "./aprendeu";
import type { Periodo } from "./dashboard";
import type { Db } from "./db";
import type { OrcaState } from "./adapters/orca";
import { ciclosDoMedidor, donoDasSessoes, etapasPorTarefa, type CicloDoMedidor, type Etapa } from "./etapas";
import { partidaDe, type Partida, type Receita, type Rodada } from "./partida";
import { redact } from "./redact";
import { donasDe, factoryDaTarefa, SEM_FACTORY } from "./factories";
import { contaPorFactory } from "./metrics";
import { tarefasDaFactory } from "./recorte";
import { relogioPorTarefa, type Parte, type Relogio } from "./relogio";
import { tarefasDoOrca } from "./tarefas";

/** A ordem em que cada minuto acima do previsto procura a sua causa. */
const CAUSAS = ["vaga", "parada", "outra", "juiz", "testes", "preparo", "codigo", "pressa", "escopo", "partes", "ferramenta"] as const;
export type Causa = (typeof CAUSAS)[number];
export type Resultado = "abaixo" | "dentro" | "passou" | "muito-acima";

export interface Desempenho {
  ciclo: Ciclo;
  /** minutos do pedido à entrega (mediana) nesta semana e na anterior */
  pedidoEntrega: { atual: number | null; passada: number | null };
  numeros: { comparadas: number; dentro: number; minutosAcima: number; causa: Causa | null; base: "antes" | "depois" };
  tarefas: Linha[];
  causas: LinhaCausa[];
  licoes: LinhaLicao[];
  /** a rota sempre manda; opcional para quem monta uma resposta sem a visão Ponto de partida */
  partida?: Partida;
  /** quantas de `tarefas` há em cada factory; só quando o pedido não escolhe uma */
  porFactory?: Record<string, number>;
  avisos: { tipo: "sem-arquivo" | "linha-ilegivel" | "espera-nao-registrada"; n?: number }[];
}
export interface Linha {
  tarefa: number;
  titulo: string;
  factory: string | null;
  factoryNome: string | null;
  /** B-2: quando a tarefa começou de verdade, se a estimativa que vale foi feita 15 min ou mais depois */
  retomada: { desde: string; minutos: number } | null;
  aberta: boolean;
  pontos: number | null;
  razao: string | null;
  parecidas: { tarefa: number; pontos: number }[];
  previstoMin: number | null;
  tetoMin: number | null;
  quando: "antes" | "depois" | null;
  revisoes: { hora: string; pontos: number; previstoMin: number; causa: Causa; motivo: string }[];
  inicio: string;
  fim: string | null;
  relogioMin: number;
  realMin: number;
  vezes: number | null;
  resultado: Resultado | null;
  partes: Record<Parte, number | null>;
  paradaMin: number;
  testes: { minutos: number; vezes: number };
  juizes: number;
  causas: { causa: Causa; minutos: number; de: string | null; ate: string | null; origem: "medida" | "anotada" }[];
  semExplicacaoMin: number | null;
  licao: { estado: "escrita" | "falta" | "nao-precisa"; frase: string | null; onde: string | null; motivo: string | null };
}
export interface LinhaCausa {
  causa: Causa;
  tarefas: number[];
  minutos: number;
  parte: number;
  /** a lição de pior leitura da causa; `com` e `de` são os do depois */
  licao: { leitura: Leitura; com: number; de: number; desde: string; antesPct: number | null; depoisPct: number | null } | null;
}
export interface LinhaLicao {
  causa: Causa;
  licao: string;
  onde: string;
  desde: string;
  tarefa: number;
  antesMin: number | null;
  depoisMin: number | null;
  forma: Forma;
  leitura: Leitura;
  antes: Lado;
  depois: Lado;
  voltouEm: { tarefa: number; titulo: string; minutos: number; fim: string }[];
}

/** Uma linha do arquivo de fatos; os demais campos dependem de `fato` e são conferidos no uso. */
export interface Fato {
  fato: string;
  projeto: string;
  tarefa: number;
  hora: string;
  [campo: string]: unknown;
}

const MINUTO = 60_000;
/** Antes disto o tempo de juiz não conta como causa. */
const JUIZ_DESDE = Date.parse("2026-12-14T03:00:00Z");
/** A causa vaga só é medida desde aqui: tarefa começada antes não entra no "antes" dela. */
const VAGA_DESDE = Date.parse("2026-12-23T18:35:51-03:00");
/** Uma tarefa "tem o erro" da lição com estes minutos ou mais da causa. */
const ERRO_MIN = 5;

/** Os tipos de fato que esta aba usa. Outro tipo é de outro módulo da Factory: a linha é pulada, não é ilegível. */
const FATOS_DA_ABA = ["estimativa", "revisao", "assume", "causa", "licao", "sem-licao"] as const;

const pastaDoRegistro = () => process.env.FABRICA_DESEMPENHO_DIR ?? join(homedir(), ".local/share/factory");

/** As receitas de `licoes.jsonl`, cada uma com a frase da lição dela. Arquivo ausente: sem receitas. */
function lerReceitas(): { receitas: Receita[]; ilegivel: boolean } {
  let conteudo: string;
  try {
    conteudo = readFileSync(join(pastaDoRegistro(), "licoes.jsonl"), "utf8");
  } catch (e) {
    return { receitas: [], ilegivel: (e as NodeJS.ErrnoException).code !== "ENOENT" };
  }
  const linhas = conteudo.split("\n").flatMap((bruta) => {
    try {
      return [obj(JSON.parse(bruta))];
    } catch {
      return []; // linha vazia ou quebrada
    }
  });
  const regras = new Map(linhas.flatMap((l): [unknown, string][] => (l.fato === "licao_especialista" && typeof l.regra === "string" ? [[l.id, redact(l.regra)]] : [])));
  const receitas = linhas.flatMap((l): Receita[] => {
    const [grupo, versao, estado, hora] = [text(l.grupo), text(l.versao), text(l.estado), text(l.hora)];
    if (l.fato !== "receita" || !grupo || !versao || !estado || !hora || Number.isNaN(Date.parse(hora))) return [];
    const motivo = text(l.motivo);
    return [{ grupo, versao, estado, hora, motivo: motivo ? redact(motivo) : null, licao: regras.get(l.licao) ?? null }];
  });
  return { receitas, ilegivel: false };
}

/** Modelo da conversa (o que mais chamou), a mesma origem da lista de execuções; sessão fora do painel: null. */
function conversas(db: Db): (sessao: string) => { modelo: string | null } | null {
  const execucao = db.raw.prepare("SELECT id FROM run WHERE external_id = ?");
  const modelo = db.raw.prepare("SELECT model FROM usage WHERE run_id = ? AND model <> '' GROUP BY model ORDER BY count(*) DESC, model LIMIT 1");
  return (sessao) => {
    const run = execucao.get(sessao) as { id: number } | undefined;
    if (!run) return null;
    const usado = modelo.get(run.id) as { model: string } | undefined;
    return { modelo: usado ? redact(usado.model) : null };
  };
}

/** Uma rodada do ponto de partida para cada linha do medidor. */
function rodadasDe(db: Db, ciclos: CicloDoMedidor[], tarefas: ReturnType<typeof tarefasDoOrca>, dona: Map<number, string>): Rodada[] {
  const supervisora = (c: CicloDoMedidor) => text(obj(c.linha.supervisor_sessao).claude);
  const dono = donoDasSessoes(db, ciclos.flatMap((c) => supervisora(c) ?? []));
  const porNumero = new Map(tarefas.map((t) => [t.numero, t]));
  const conversa = conversas(db);
  return ciclos.map((c): Rodada => {
    const { linha, projeto, etapa } = c;
    const sessao = supervisora(c);
    const numeroDaTarefa = sessao ? dono(sessao, Date.parse(etapa.inicio)) : null;
    const tarefa = numeroDaTarefa === null ? undefined : porNumero.get(numeroDaTarefa);
    const executores = Array.isArray(linha.executores) ? linha.executores : [];
    const primeiro = obj(executores[0]);
    const doWorker = text(primeiro.sessao);
    const falou = doWorker ? conversa(doWorker) : null;
    const esforco = falou ? text(primeiro.esforco) : undefined;
    const { versao, lado } = obj(linha.receita);
    return {
      projeto,
      folha: etapa.folha,
      grupo: text(linha.grupo),
      inicio: etapa.inicio,
      fim: etapa.fim,
      aceita: etapa.aceita,
      executores: executores.length,
      cicloS: numero(linha.ciclo_s),
      esperaVagaS: numero(linha.espera_vaga_s),
      pausaS: numero(linha.pausa_s),
      receita: typeof versao === "string" && (lado === "atual" || lado === "nova") ? { versao, lado } : null,
      modeloGravado: text(linha.modelo) ?? null,
      modeloConversa: falou?.modelo ?? null,
      esforcoConversa: esforco ? redact(esforco) : null,
      fabrica: tarefa ? factoryDaTarefa(tarefa, dona) : SEM_FACTORY,
    };
  });
}

export function lerFatos(): { fatos: Fato[]; semArquivo: boolean; ilegiveis: number } {
  let texto: string;
  try {
    texto = readFileSync(join(pastaDoRegistro(), "desempenho.jsonl"), "utf8");
  } catch {
    return { fatos: [], semArquivo: true, ilegiveis: 0 }; // a resposta avisa; o erro citaria o caminho
  }
  const fatos: Fato[] = [];
  let ilegiveis = 0;
  for (const bruta of texto.split("\n")) {
    if (!bruta.trim()) continue;
    let linha: Record<string, unknown> = {};
    try {
      linha = obj(JSON.parse(bruta));
    } catch {
      // quebrada: fica sem os campos e é contada abaixo
    }
    if (typeof linha.fato !== "string") ilegiveis++;
    else if (!(FATOS_DA_ABA as readonly string[]).includes(linha.fato)) continue; // outro módulo: não é desta aba
    else if (typeof linha.tarefa === "number" && typeof linha.hora === "string" && !Number.isNaN(Date.parse(linha.hora))) fatos.push(linha as Fato);
    else ilegiveis++;
  }
  return { fatos, semArquivo: false, ilegiveis };
}

const numero = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
const frase = (v: unknown): string | null => (typeof v === "string" ? v : null);
const causaDe = (v: unknown): Causa | null => CAUSAS.find((c) => c === v) ?? null;
const soma = (lista: number[]): number => lista.reduce((s, v) => s + v, 0);

type Trecho = [number, number];

/** Os trechos dentro de [de, ate], em ordem; os que se tocam viram um. */
function recorta(lista: Trecho[], de: number, ate: number): Trecho[] {
  const saida: Trecho[] = [];
  for (const [a, b] of [...lista].sort((x, y) => x[0] - y[0])) {
    const x = Math.max(a, de);
    const y = Math.min(b, ate);
    if (!(x < y)) continue;
    const ultimo = saida.at(-1);
    if (ultimo && x <= ultimo[1]) ultimo[1] = Math.max(ultimo[1], y);
    else saida.push([x, y]);
  }
  return saida;
}

/** `lista` sem os `furos`; os dois como saem de `recorta`. */
function menos(lista: Trecho[], furos: Trecho[]): Trecho[] {
  const saida: Trecho[] = [];
  let i = 0;
  for (const [de, ate] of lista) {
    while (i < furos.length && furos[i]![1] <= de) i++;
    let x = de;
    for (let j = i; j < furos.length && furos[j]![0] < ate; j++) {
      if (furos[j]![0] > x) saida.push([x, furos[j]![0]]);
      x = furos[j]![1];
    }
    if (x < ate) saida.push([x, ate]);
  }
  return saida;
}

/** Minutos inteiros por parte, pelos maiores restos: a soma é a das faixas arredondada. */
function minutosPorParte(r: Relogio): Record<Parte, number> {
  const exatos: Record<Parte, number> = { escrevendo: 0, conferindo: 0, esperando: 0, preparando: 0, parada: 0 };
  for (const f of r.faixas) exatos[f.parte] += (f.ate - f.de) / MINUTO;
  const nomes = Object.keys(exatos) as Parte[];
  const saida = { ...exatos };
  for (const p of nomes) saida[p] = Math.floor(exatos[p]);
  const faltam = Math.round(soma(Object.values(exatos))) - soma(Object.values(saida));
  for (const p of [...nomes].sort((a, b) => (exatos[b] % 1) - (exatos[a] % 1)).slice(0, faltam)) saida[p]++;
  return saida;
}

/** Reparte o excesso: cada minuto vai para uma causa só, na ordem de `CAUSAS`. */
function reparte(r: Relogio, etapas: Etapa[], anotadas: Map<Causa, number>, excesso: number): Linha["causas"] {
  const faixas = (parte: Parte): Trecho[] => r.faixas.flatMap((f): Trecho[] => (f.parte === parte ? [[f.de, f.ate]] : []));
  const recusadas = (recusa: Etapa["recusa"]): Trecho[] => etapas.flatMap((e): Trecho[] => (e.recusa === recusa ? [[Date.parse(e.inicio), Date.parse(e.fim)]] : []));
  const medidas: Partial<Record<Causa, Trecho[]>> = {
    vaga: r.vaga,
    parada: faixas("parada"),
    juiz: recorta(r.juizes, JUIZ_DESDE, Infinity),
    testes: r.repetidas,
    preparo: recusadas("preparo"),
    codigo: recusadas("codigo"),
    partes: new Set(etapas.map((e) => e.folha)).size > 5 ? faixas("conferindo") : [],
  };
  const saida: Linha["causas"] = [];
  let contado = recorta(faixas("esperando"), r.inicio, r.fim);
  let resta = excesso;
  for (const causa of CAUSAS) {
    const trechos = menos(recorta(medidas[causa] ?? [], r.inicio, r.fim), contado);
    // conta como usado mesmo quando a anotada substitui a medida: não passa à causa seguinte
    contado = recorta([...contado, ...trechos], r.inicio, r.fim);
    const anotada = anotadas.get(causa);
    const minutos = Math.min(anotada ?? Math.round(soma(trechos.map(([a, b]) => b - a)) / MINUTO), resta);
    if (minutos <= 0) continue;
    resta -= minutos;
    saida.push(
      anotada === undefined
        ? { causa, minutos, de: new Date(trechos[0]![0]).toISOString(), ate: new Date(trechos.at(-1)![1]).toISOString(), origem: "medida" }
        : { causa, minutos, de: null, ate: null, origem: "anotada" },
    );
  }
  return saida;
}

function resultadoDe(real: number, previsto: number): { vezes: number; resultado: Resultado } {
  const vezes = Math.round((real * 10) / previsto) / 10;
  const resultado = Math.abs(real - previsto) < 15 ? "dentro" : vezes < 0.5 ? "abaixo" : vezes <= 1.5 ? "dentro" : vezes <= 2 ? "passou" : "muito-acima";
  return { vezes, resultado };
}

/** A primeira estimativa com previsto maior que 0; a conta e o começo do relógio usam esta. */
const estimativaQueVale = (fatos: Fato[]): Fato | undefined => fatos.find((f) => f.fato === "estimativa" && (numero(f.previsto_min) ?? 0) > 0);

/** Os fatos de cada tarefa, do mais velho ao mais novo. */
function porTarefa(fatos: Fato[]): Map<number, Fato[]> {
  const saida = new Map<number, Fato[]>();
  for (const f of [...fatos].sort((a, b) => Date.parse(a.hora) - Date.parse(b.hora))) {
    const lista = saida.get(f.tarefa);
    if (lista) lista.push(f);
    else saida.set(f.tarefa, [f]);
  }
  return saida;
}

/** Os pontos de cada tarefa, os da estimativa que vale (os mesmos da aba Desempenho); sem eles, a tarefa não entra. */
export function pontosPorTarefa(): Map<number, number> {
  const saida = new Map<number, number>();
  for (const [tarefa, lista] of porTarefa(lerFatos().fatos)) {
    const pontos = numero(estimativaQueVale(lista)?.pontos);
    if (pontos !== null) saida.set(tarefa, pontos);
  }
  return saida;
}

/** Minutos previsto e real de cada tarefa, pela conta da aba Desempenho, sem filtro de período. */
export interface TempoDaTarefa {
  previstoMin: number | null;
  realMin: number | null;
  aberta: boolean;
}

/** Só com estimativa: aberta e sem real. Sem estimativa nem relógio, a tarefa não entra. */
export function temposPorTarefa(db: Db, agora: number): Map<number, TempoDaTarefa> {
  const { fatos } = lerFatos();
  const fatosDe = porTarefa(fatos);
  const relogios = relogioPorTarefa(db, agora, comecosDe(fatos));
  const saida = new Map<number, TempoDaTarefa>();
  for (const numeroDaTarefa of new Set([...relogios.keys(), ...fatosDe.keys()])) {
    const dela = fatosDe.get(numeroDaTarefa) ?? [];
    const r = relogios.get(numeroDaTarefa);
    if (r) {
      const { previstoMin, realMin, aberta } = monta({ numero: numeroDaTarefa, titulo: "", factory: null }, r, [], dela);
      saida.set(numeroDaTarefa, { previstoMin, realMin, aberta });
    } else {
      const previstoMin = numero(estimativaQueVale(dela)?.previsto_min);
      if (previstoMin !== null) saida.set(numeroDaTarefa, { previstoMin, realMin: null, aberta: true });
    }
  }
  return saida;
}

/** B-7: tarefa → hora da estimativa que vale, só se ela for "antes". */
function comecosDe(fatos: Fato[]): Map<number, number> {
  const saida = new Map<number, number>();
  for (const [tarefa, lista] of porTarefa(fatos)) {
    const estimativa = estimativaQueVale(lista);
    if (estimativa?.quando === "antes") saida.set(tarefa, Date.parse(estimativa.hora));
  }
  return saida;
}

type ItemDoOrca = NonNullable<OrcaState["items"]>[number];

function itensDoOrca(db: Db): ItemDoOrca[] {
  const meta = db.raw.prepare("SELECT value FROM meta WHERE key = 'orca'").get() as { value: string } | undefined;
  return meta ? ((JSON.parse(meta.value) as OrcaState).items ?? []) : [];
}

/** B-2: número do item → hora do primeiro "in_progress" do histórico (do mais velho ao mais novo). Data ilegível não entra. */
function emAndamentoDoOrca(itens: ItemDoOrca[]): Map<number, string> {
  const saida = new Map<number, string>();
  for (const item of itens) {
    const primeiro = item.historico?.find((h) => h.para === "in_progress");
    if (primeiro && !Number.isNaN(Date.parse(primeiro.em))) saida.set(item.number, primeiro.em);
  }
  return saida;
}

/** B-6: mediana, da criação à conclusão, dos itens `numeros` com trabalho (um despacho começado) concluídos nesta semana e na anterior. */
function pedidoAEntrega(itens: ItemDoOrca[], numeros: Set<number>, agora: Date): Desempenho["pedidoEntrega"] {
  const entregas = itens.flatMap((i) => {
    if (!numeros.has(i.number) || !i.dispatches.some((d) => d.startedAt)) return [];
    const feita = i.historico?.findLast((h) => h.para === "done")?.em ?? (!i.historico?.length && i.status === "done" ? i.updatedAt : null);
    const fim = Date.parse(feita ?? "");
    const minutos = (fim - Date.parse(i.createdAt ?? "")) / MINUTO;
    return Number.isNaN(minutos) ? [] : [{ fim, minutos }];
  });
  const mediana = ({ from, to }: { from: Date; to: Date }) => medianaMin(entregas.filter((e) => e.fim >= from.getTime() && e.fim < to.getTime()).map((e) => e.minutos));
  const semana = periodRange("semana", agora);
  return { atual: mediana(semana), passada: mediana(periodRange("semana", new Date(semana.from.getTime() - 1))) };
}

/** Uma linha; `fatos` são os da tarefa, do mais velho ao mais novo; `desde` é o primeiro "in_progress". */
function monta(tarefa: { numero: number; titulo: string; factory: string | null }, r: Relogio, etapas: Etapa[], fatos: Fato[], desde?: string): Linha {
  const estimativa = estimativaQueVale(fatos);
  const previstoMin = numero(estimativa?.previsto_min);
  const anotadas = new Map<Causa, number>();
  let escrita: { frase: string; onde: string } | undefined;
  let semLicao: Fato | undefined;
  const revisoes: Linha["revisoes"] = [];
  for (const f of fatos) {
    const causa = causaDe(f.causa);
    if (f.fato === "causa") {
      const minutos = numero(f.minutos);
      if (causa && minutos !== null && minutos >= 0) anotadas.set(causa, minutos);
    } else if (f.fato === "licao") {
      if (causa && typeof f.licao === "string" && typeof f.onde === "string") escrita = { frase: redact(f.licao), onde: f.onde };
    } else if (f.fato === "sem-licao") semLicao = f;
    else if (f.fato === "revisao") {
      const pontos = numero(f.pontos);
      const previsto = numero(f.previsto_min);
      const motivo = frase(f.motivo);
      // revisão sem um dos campos não aparece: nada de zero no lugar do que falta
      if (causa && pontos !== null && previsto !== null && motivo !== null) revisoes.push({ hora: f.hora, pontos, previstoMin: previsto, causa, motivo });
    }
  }

  const exatos = minutosPorParte(r);
  const partes: Linha["partes"] = { ...exatos, esperando: r.esperaRegistrada ? exatos.esperando : null };
  const relogioMin = Math.round((r.fim - r.inicio) / MINUTO);
  const realMin = relogioMin - (partes.esperando ?? 0);
  const comparada = !r.aberta && previstoMin !== null ? resultadoDe(realMin, previstoMin) : null;
  const acima = comparada?.resultado === "passou" || comparada?.resultado === "muito-acima";
  const excesso = acima ? realMin - previstoMin! : 0;
  const causas = acima ? reparte(r, etapas, anotadas, excesso) : [];
  const quando = estimativa?.quando;
  const minutosAntes = desde === undefined ? NaN : Math.round((r.inicio - Date.parse(desde)) / MINUTO);
  const retomada: Linha["retomada"] = quando === "antes" && minutosAntes >= 15 ? { desde: desde!, minutos: minutosAntes } : null;

  return {
    tarefa: tarefa.numero,
    titulo: tarefa.titulo,
    factory: tarefa.factory,
    factoryNome: tarefa.factory,
    retomada,
    aberta: r.aberta,
    pontos: numero(estimativa?.pontos),
    razao: frase(estimativa?.razao),
    parecidas: (Array.isArray(estimativa?.parecidas) ? estimativa.parecidas : []).flatMap((p) => {
      const { tarefa: outra, pontos } = obj(p);
      return typeof outra === "number" && typeof pontos === "number" ? [{ tarefa: outra, pontos }] : [];
    }),
    previstoMin,
    tetoMin: numero(estimativa?.teto_min),
    quando: quando === "antes" || quando === "depois" ? quando : null,
    revisoes,
    inicio: new Date(r.inicio).toISOString(),
    fim: r.aberta ? null : new Date(r.fim).toISOString(),
    relogioMin,
    realMin,
    vezes: comparada?.vezes ?? null,
    resultado: comparada?.resultado ?? null,
    partes,
    paradaMin: partes.parada ?? 0,
    testes: { minutos: Math.round(soma(r.repetidas.map(([a, b]) => b - a)) / MINUTO), vezes: r.repetidas.length },
    juizes: r.juizes.length,
    causas,
    semExplicacaoMin: acima ? excesso - soma(causas.map((c) => c.minutos)) : null,
    licao: escrita
      ? { estado: "escrita", ...escrita, motivo: null }
      : semLicao
        ? { estado: "nao-precisa", frase: null, onde: null, motivo: frase(semLicao.motivo) }
        : { estado: comparada?.resultado === "muito-acima" ? "falta" : "nao-precisa", frase: null, onde: null, motivo: null },
  };
}

const excessoDe = (l: Linha): number => (l.resultado === "passou" || l.resultado === "muito-acima" ? l.realMin - l.previstoMin! : 0);
const minutosDe = (l: Linha, causa: Causa): number => l.causas.find((c) => c.causa === causa)?.minutos ?? 0;

/** Da causa que mais custou à que menos custou (empate, a ordem de `CAUSAS`); só as que custaram algo. */
function tabelaDeCausas(linhas: Linha[]): LinhaCausa[] {
  const total = soma(linhas.map(excessoDe));
  return CAUSAS.flatMap((causa): LinhaCausa[] => {
    const com = linhas.filter((l) => minutosDe(l, causa) > 0).sort((a, b) => minutosDe(b, causa) - minutosDe(a, causa) || b.tarefa - a.tarefa);
    const minutos = soma(com.map((l) => minutosDe(l, causa)));
    return minutos > 0 ? [{ causa, tarefas: com.map((l) => l.tarefa), minutos, parte: minutos / total, licao: null }] : [];
  }).sort((a, b) => b.minutos - a.minutos);
}

/** Um lado da lição e as tarefas dele que têm o erro, da que mais custou à que menos. */
function ladoDe(linhas: Linha[], causa: Causa): { lado: Lado; comErro: Linha[] } {
  const comErro = linhas.filter((l) => minutosDe(l, causa) >= ERRO_MIN).sort((a, b) => minutosDe(b, causa) - minutosDe(a, causa) || b.tarefa - a.tarefa);
  const minutos = linhas.length ? Math.round((soma(linhas.map((l) => minutosDe(l, causa))) * 10) / linhas.length) / 10 : null;
  return { lado: { com: comErro.length, de: linhas.length, minutos }, comErro };
}

/**
 * Uma linha por causa e frase, com a data e a tarefa da primeira, só as dos últimos 6 meses.
 * `doRecorte` alimenta `antesMin`/`depoisMin` (o período do botão); `todas` alimenta a leitura (6 meses).
 */
function tabelaDeLicoes(fatos: Fato[], doRecorte: Linha[], todas: Linha[], agora: number): LinhaLicao[] {
  const desdeQuando = periodRange("6meses", new Date(agora)).from.getTime();
  const primeiras = new Map<string, { fato: Fato; causa: Causa; licao: string; onde: string }>();
  for (const f of [...fatos].sort((a, b) => Date.parse(a.hora) - Date.parse(b.hora))) {
    const causa = causaDe(f.causa);
    if (f.fato !== "licao" || !causa || typeof f.licao !== "string" || typeof f.onde !== "string") continue;
    const chave = JSON.stringify([causa, f.licao]);
    if (!primeiras.has(chave)) primeiras.set(chave, { fato: f, causa, licao: f.licao, onde: f.onde });
  }
  return [...primeiras.values()]
    .filter(({ fato }) => Date.parse(fato.hora) >= desdeQuando)
    .map(({ fato, causa, licao, onde }): LinhaLicao => {
      const desde = Date.parse(fato.hora);
      const media = (lado: Linha[]) => (lado.length ? Math.round(soma(lado.map((l) => minutosDe(l, causa))) / lado.length) : null);
      const comparadas = doRecorte.filter((l) => l.resultado !== null);
      const outras = todas.filter((l) => l.resultado !== null && l.tarefa !== fato.tarefa);
      const antes = ladoDe(outras.filter((l) => Date.parse(l.inicio) < desde && !(causa === "vaga" && Date.parse(l.inicio) < VAGA_DESDE)), causa);
      const depois = ladoDe(outras.filter((l) => Date.parse(l.inicio) >= desde), causa);
      return {
        // a chave de `primeiras` usa o texto cru: lições distintas que ficam iguais depois da limpeza continuam duas
        causa, licao: redact(licao), onde, desde: fato.hora, tarefa: fato.tarefa,
        antesMin: media(comparadas.filter((l) => Date.parse(l.inicio) < desde)),
        depoisMin: media(comparadas.filter((l) => Date.parse(l.inicio) >= desde)),
        forma: formaDe(fato.forma),
        leitura: leituraDe(antes.lado, depois.lado),
        antes: antes.lado,
        depois: depois.lado,
        voltouEm: depois.comErro.map((l) => ({ tarefa: l.tarefa, titulo: l.titulo, minutos: minutosDe(l, causa), fim: l.fim! })),
      };
    })
    // pior leitura primeiro, depois mais tarefas com o erro e mais tarefas depois; empate, a mais antiga
    .sort((a, b) => ordemDaLeitura(a.leitura) - ordemDaLeitura(b.leitura) || b.depois.com - a.depois.com || b.depois.de - a.depois.de || Date.parse(a.desde) - Date.parse(b.desde));
}

/** A lição de pior leitura da causa; `licoes` já vem da pior para a melhor. */
function licaoDaCausa(licoes: LinhaLicao[], causa: Causa): LinhaCausa["licao"] {
  const daCausa = licoes.filter((l) => l.causa === causa);
  const pior = piorLeitura(daCausa.map((l) => l.leitura));
  const licao = daCausa.find((l) => l.leitura === pior);
  if (!licao) return null;
  const pct = ({ com, de }: Lado) => (de ? Math.round((com * 100) / de) : null);
  return { leitura: licao.leitura, com: licao.depois.com, de: licao.depois.de, desde: licao.desde, antesPct: pct(licao.antes), depoisPct: pct(licao.depois) };
}

const ORDEM: (Resultado | null)[] = ["muito-acima", "passou", "abaixo", "dentro", null];
const distancia = (l: Linha): number => (l.previstoMin === null ? -1 : Math.abs(l.realMin - l.previstoMin));

export function montaDesempenho(e: {
  tarefas: { numero: number; titulo: string; factory: string | null }[];
  relogios: Map<number, Relogio>;
  etapas: Map<number, Etapa[]>;
  fatos: ReturnType<typeof lerFatos>;
  agora: number;
  emAndamento?: Map<number, string>;
  /** quais `tarefas` são do período do botão (sem isso, todas); as lições contam com todas */
  noPeriodo?: (tarefa: number) => boolean;
}): Omit<Desempenho, "ciclo" | "pedidoEntrega" | "partida"> {
  const fatosDe = porTarefa(e.fatos.fatos);

  const todas = e.tarefas
    .flatMap((t) => {
      const r = e.relogios.get(t.numero);
      return r ? [monta(t, r, e.etapas.get(t.numero) ?? [], fatosDe.get(t.numero) ?? [], e.emAndamento?.get(t.numero))] : [];
    })
    .sort((a, b) => ORDEM.indexOf(a.resultado) - ORDEM.indexOf(b.resultado) || distancia(b) - distancia(a) || b.tarefa - a.tarefa);
  const linhas = e.noPeriodo ? todas.filter((l) => e.noPeriodo!(l.tarefa)) : todas;

  const { base, usadas } = usadasDe(linhas);
  const licoes = tabelaDeLicoes(e.fatos.fatos, linhas, todas, e.agora);

  const semRegistro = linhas.filter((l) => l.partes.esperando === null).length;
  const avisos: Desempenho["avisos"] = [];
  if (e.fatos.semArquivo) avisos.push({ tipo: "sem-arquivo" });
  if (e.fatos.ilegiveis) avisos.push({ tipo: "linha-ilegivel", n: e.fatos.ilegiveis });
  if (semRegistro) avisos.push({ tipo: "espera-nao-registrada", n: semRegistro });

  return {
    numeros: {
      comparadas: usadas.length,
      dentro: usadas.filter((l) => l.resultado === "dentro").length,
      minutosAcima: soma(usadas.map(excessoDe)),
      causa: tabelaDeCausas(usadas)[0]?.causa ?? null,
      base,
    },
    tarefas: linhas,
    causas: tabelaDeCausas(usadas).map((c) => ({ ...c, licao: licaoDaCausa(licoes, c.causa) })),
    licoes,
    avisos,
  };
}

/** A casca: junta as tarefas do recorte, o relógio, as etapas e os fatos. A aberta sempre entra no período. */
export function desempenho(db: Db, filtro: { periodo: Periodo | "intervalo"; factory: string | null; intervalo?: { from: string; to: string } }, agora: Date): Desempenho {
  const { from, to } = periodRange(filtro.periodo, agora, filtro.intervalo);
  const todasAsTarefas = tarefasDoOrca(db);
  const vivas = todasAsTarefas.filter((t) => t.estado !== "canceled");
  const doRecorte = filtro.factory === null ? vivas : tarefasDaFactory(db, vivas, filtro.factory);
  const { peloProjeto: dona, declaradas } = donasDe(db);
  const fatos = lerFatos();
  const relogios = relogioPorTarefa(db, agora.getTime(), comecosDe(fatos.fatos));
  const tarefasDe = ({ from, to }: { from: Date; to: Date }) =>
    doRecorte.flatMap((t) => {
      const r = relogios.get(t.numero);
      if (!r || !(r.aberta || (r.fim >= from.getTime() && r.fim < to.getTime()))) return [];
      const factory = factoryDaTarefa(t, dona);
      return [{ numero: t.numero, titulo: t.titulo, factory: factory === SEM_FACTORY ? null : factory }];
    });
  const doPeriodo = new Set(tarefasDe({ from, to }).map((t) => t.numero));
  const itens = itensDoOrca(db);
  const ciclos = ciclosDoMedidor(db);
  const { receitas, ilegivel } = lerReceitas();
  const base = { relogios, etapas: etapasPorTarefa(db, ciclos), fatos, agora: agora.getTime(), emAndamento: emAndamentoDoOrca(itens) };
  const resposta = montaDesempenho({ ...base, tarefas: tarefasDe(periodRange("6meses", agora)), noPeriodo: (n) => doPeriodo.has(n) });
  // a semana anterior inteira: só as estimadas antes, e só no botão da semana
  const passada = filtro.periodo === "semana"
    ? montaDesempenho({ ...base, tarefas: tarefasDe(periodRange("semana", new Date(from.getTime() - 1))).filter((t) => !relogios.get(t.numero)!.aberta) })
        .tarefas.filter((l) => l.quando === "antes").map((l) => l.resultado)
    : null;
  const nomes = new Map(declaradas.map((f) => [f.id, f.nome]));
  if (ilegivel && !fatos.semArquivo) resposta.avisos.unshift({ tipo: "sem-arquivo" });
  return {
    ...resposta,
    ...(filtro.factory === null && { porFactory: contaPorFactory(declaradas, resposta.tarefas.map((l) => l.factory)) }),
    partida: partidaDe(rodadasDe(db, ciclos, todasAsTarefas, dona), receitas, { periodo: { from, to }, factory: filtro.factory }),
    tarefas: resposta.tarefas.map((l) => ({ ...l, factoryNome: l.factory === null ? null : (nomes.get(l.factory) ?? l.factory) })),
    ciclo: cicloDe({ tarefas: resposta.tarefas, licoes: resposta.licoes, passada, agora: agora.getTime() }),
    pedidoEntrega: pedidoAEntrega(itens, new Set(doRecorte.map((t) => t.numero)), agora),
  };
}
