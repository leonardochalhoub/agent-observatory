// Contas da aba Tokenomics: puras, sem DOM, rede ou disco. A fonte das regras é a amostra
// tests/fixtures/tokenomics-amostra.html. A data entra pelo filtro e por `dados.janela`.
// Os textos vêm da amostra, em português; a tradução para src/i18n é da folha de tela.
import { localAtual } from "./idioma";
import { bucketKey } from "./period";
import { contaEquipe, type Conta as ContaEquipe, type Equipe, type EquipeCfg } from "./equipe";
import type { CodigoCfg, DiasCodigo } from "./codigo";

export type Situacao = "planejada" | "andamento" | "espera" | "concluida";
export type Fora = "manutencao" | "sem-factory";
/** Valores na ordem baixo, provável, alto; `null` é sem dado. */
export type Cenario = (number | null)[];
export type Pessoa = { baixo: number | null; provavel: number | null; alto: number | null; a?: number[]; b?: number[]; porque?: string; pelosPontos?: number };
export type Tarefa = {
  n: number;
  titulo: string;
  factory: string;
  situacao: Situacao;
  pontos: number | null;
  inicio: string | null;
  fim: string | null;
  relogioMin: number | null;
  horasAgente: number | null;
  usd: number | null;
  paradas: number | null;
  esperaMin: number | null;
  nivel: number | null;
  produto: boolean | null;
  pessoa: Pessoa | null;
  refaz: boolean | { motivo?: string } | null;
  esperaDono: boolean | null;
  fora: Fora | null;
  agentes: number | null;
};
export type Factory = { id: string; nome: string; produto: boolean };
export type DiaFactory = {
  dia: string;
  factory: string;
  horasAgente: number | null;
  horasRelogio: number | null;
  media: number | null;
  pico: number | null;
  usd: number | null;
  /** horas em que as execuções da linha ficaram abertas (cortadas na meia-noite de São Paulo); `null` sem dado */
  horasAbertas?: number | null;
};
export type DonoDia = { dia: string; baixo: number | null; provavel: number | null; alto: number | null };
export type Janela = { de: string; ate: string; geradoEm?: string; horasPassadas?: number | null };
export type ContasJson = {
  janela: Janela;
  factories: Factory[];
  tarefas: Tarefa[];
  /** factory → dia → 24 minutos de agente por hora de São Paulo (sem a linha "todas") */
  horasDoDia?: Record<string, Record<string, number[]>>;
  dias: DiaFactory[];
  dono: { porDia?: DonoDia[]; mensagens: number | null; respostas: number | null };
  /** o risco medido: segundos do começo de um supervisor até a primeira chamada do primeiro especialista */
  risco?: { primeiro: { dia: string; factory: string; segundos: number }[]; recusadas?: { dia: string; factory: string; nano: number | null }[] | null };
  /** a segunda conta do Engenheiro: factory → dia → [código, teste] no fim do dia; `null` sem o registro */
  codigo?: DiasCodigo | null;
};
export type Fonte = { n: number | string; titulo: string; quem: string; url: string; consulta?: string; trecho?: string };
export type Cambio = { brlPorUsd: number; data?: string; fonte?: number };
export type TokenomicsConfig = {
  cambio?: Cambio;
  fontes?: Fonte[];
  fotos?: Record<string, { autor: string; licenca: string; pagina: string }>;
  equipe: EquipeCfg;
  codigo: CodigoCfg;
};
/** `time` é o campo antigo do filtro (a equipe de três tamanhos saiu): a conta não o lê; a equipe montada é estado da página. */
export type Filtro = { de: string; ate: string; f: string; t: string | null; time?: number };
export type Soma = { v: number | null; n: number; de: number };
export type Conta = {
  um: Tarefa | null;
  sem: string | null;
  lista: Tarefa[];
  feitas: Tarefa[];
  unid: Tarefa[];
  manut: Tarefa[];
  base: Tarefa[];
  soManut: boolean;
  dias: DiaFactory[];
  dono: Cenario;
  est: Tarefa[];
  H: Cenario;
  corridos: number | null;
  ini: string | undefined;
  fim: string | undefined;
  nvs: number[];
  nivelF: number | null;
  vale: boolean;
  /** É `null` em execução quando não há N (o tipo não diz isso porque o teste da folha indexa direto): teste antes de ler. */
  N: number[];
  alav: number | null;
};
export type Sugestao = { t: string; pq: string; l: Tarefa[]; pede: string; jogo: string };

const SEM = "sem dado";
/** Diz se o valor é um número finito. */
const ok = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
/** Número no idioma da tela com as casas pedidas; sem número, "sem dado". */
const nf = (v: unknown, d = 0): string =>
  ok(v) ? v.toLocaleString(localAtual(), { useGrouping: "auto", minimumFractionDigits: d, maximumFractionDigits: d }) : SEM;
/** Valor em dólar com duas casas; sem número, "sem dado". */
const usd = (v: unknown): string => (ok(v) ? "US$ " + nf(v, 2) : SEM);
/** Valor em reais, sem centavos; sem número, "sem dado". */
const brl = (v: unknown): string => (ok(v) ? "R$ " + nf(v, 0) : SEM);
/** Duração em minutos escrita em minutos, horas ou dias; zero vira "nenhum" e sem número, "sem dado". */
const tempo = (m: number | null): string => {
  if (!ok(m)) return SEM;
  if (m === 0) return "nenhum";
  if (m < 1) return "menos de 1 min";
  if (m <= 90) return nf(m) + " min";
  if (m > 2880) return nf(m / 1440, 1) + " dias";
  const t = Math.round(m);
  return nf(Math.floor(t / 60)) + " h" + (t % 60 ? " " + String(t % 60).padStart(2, "0") : "");
};
/** A mesma escrita de `tempo`, a partir de horas. */
const th = (h: number | null): string => tempo(ok(h) ? h * 60 : null);
/** Aviso "(parcial: n de total)" quando só parte dos itens tem valor; senão, vazio. */
const parcial = (s: Soma): string => (s.n && s.n < s.de ? ` (parcial: ${nf(s.n)} de ${nf(s.de)})` : "");

/** Data civil de São Paulo (aaaa-mm-dd) de um dia ou de um instante. */
export function dia(s: string | null | undefined): string | null {
  if (!s) return null;
  if (s.length <= 10) return s;
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? null : bucketKey(d, "day");
}

/** Diz se a data (em UTC) cai de segunda a sexta. */
const eDiaUtil = (data: Date) => data.getUTCDay() % 6 !== 0;

/** Dias de segunda a sexta entre as duas datas, as duas incluídas. */
export function uteis(a: string, b: string): number {
  let n = 0;
  const fim = new Date(b + "T12:00:00Z");
  for (const d = new Date(a + "T12:00:00Z"); d <= fim; d.setUTCDate(d.getUTCDate() + 1)) if (eDiaUtil(d)) n++;
  return n;
}

/** Primeiro dia útil em ou após a data civil, mais os dias úteis do prazo inclusivo. */
export function dataEmDiasUteis(inicio: string, total: number): string {
  const data = new Date(inicio + "T12:00:00Z");
  while (!eDiaUtil(data)) data.setUTCDate(data.getUTCDate() + 1);
  const depoisDoPrimeiro = Math.max(0, Math.ceil(total) - 1);
  const resto = depoisDoPrimeiro % 5;
  const fimDeSemana = data.getUTCDay() + resto > 5 ? 2 : 0;
  data.setUTCDate(data.getUTCDate() + 7 * Math.floor(depoisDoPrimeiro / 5) + resto + fimDeSemana);
  return data.toISOString().slice(0, 10);
}

/** Soma os valores conhecidos e diz quantos itens entraram, de quantos; sem nenhum, a soma é `null`. */
export function soma<T>(a: readonly T[], f: (x: T) => number | null | undefined): Soma {
  let v = 0;
  let n = 0;
  for (const x of a) {
    const y = f(x);
    if (ok(y)) {
      v += y;
      n++;
    }
  }
  return { v: n ? v : null, n, de: a.length };
}

/** Mediana dos valores conhecidos; sem nenhum, `null`. */
export function mediana(a: readonly (number | null | undefined)[]): number | null {
  const s = a.filter(ok).sort((x, y) => x - y);
  const m = s.length >> 1;
  return s.length ? (s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2) : null;
}

/** Menor e maior valor; lista vazia ou com algum valor faltando dá `null`. */
export function faixa(valores: readonly (number | null)[]): { min: number; max: number } | null {
  return valores.length && valores.every(ok) ? { min: Math.min(...valores), max: Math.max(...valores) } : null;
}

/** Motivo de ficar fora da conta: o campo `fora` manda; sem ele, a factory. */
export function foraDe(t: Tarefa, factories: readonly Factory[]): Fora | null {
  if (t.fora != null) return t.fora;
  // "sem-factory" fica fora mesmo sem a marca `produto: false` (B-2)
  if (t.factory === "sem-factory") return "sem-factory";
  return t.produto === false || factories.find((f) => f.id === t.factory)?.produto === false ? "manutencao" : null;
}

/** Diz se a tarefa conta como produto, isto é, sem motivo para ficar fora. */
export const produto = (t: Tarefa, factories: readonly Factory[]): boolean => !foraDe(t, factories);

/** Nível da tarefa: o gravado; sem ele, pelas paradas (nenhuma 5, até duas 4, mais 3); sem as duas, `null`. */
export function nivel(t: Tarefa): number | null {
  if (ok(t.nivel)) return t.nivel;
  if (!ok(t.paradas)) return null;
  return t.paradas === 0 ? 5 : t.paradas <= 2 ? 4 : 3;
}

/** O maior nível em que ficam pelo menos 8 de cada 10 tarefas, contando as que estão acima. */
export function nivelDaFactory(niveis: readonly number[]): number | null {
  for (let l = 5; l >= 1; l--) if (niveis.length && niveis.filter((v) => v >= l).length / niveis.length >= 0.8) return l;
  return null;
}

// Tamanho do recorte em dias, para `avisos`, sem acrescentar chave à conta.
const RECORTE = new WeakMap<Conta, number>();

/** `_cfg` não é lido: a conta da equipe é `contaDaEquipe`. Fica na assinatura para as contas das paridades. */
export function calc(dados: ContasJson, _cfg: Partial<TokenomicsConfig>, filtro: Filtro): Conta {
  const { de, ate, f, t } = filtro;
  const { factories } = dados;
  /** Diz se o dia está dentro do período do filtro. */
  const no = (d: string) => d >= de && d <= ate;
  /** Diz se a tarefa entra no período (pelo fim, se concluída, ou pelo início); sem data, entra. */
  const passa = (x: Tarefa) => {
    const d = dia(x.situacao === "concluida" ? x.fim || x.inicio : x.inicio);
    return !d || no(d);
  };
  const lista =
    t != null ? dados.tarefas.filter((x) => `${x.n}|${x.factory}` === t) : dados.tarefas.filter((x) => (!f || x.factory === f) && passa(x));
  const feitas = lista.filter((x) => x.situacao === "concluida");
  const unid = feitas.filter((x) => produto(x, factories));
  const manut = feitas.filter((x) => !produto(x, factories));
  // factory de manutenção escolhida: mostra o que há, mas não é ganho
  const soManut =
    (!!f && factories.find((x) => x.id === f)?.produto === false) || (t != null && !!lista[0] && !produto(lista[0], factories));
  const base = soManut ? manut : unid;
  const dias = dados.dias.filter((x) => x.factory === (f || "todas") && no(x.dia)).sort((a, b) => (a.dia < b.dia ? -1 : 1));
  const dd = (dados.dono.porDia || []).filter((x) => no(x.dia));
  const chaves = ["baixo", "provavel", "alto"] as const;
  const dono = chaves.map((k) => soma(dd, (x) => x[k]).v);
  const est = base.filter((x) => x.pessoa && ok(x.pessoa.provavel));
  const H = chaves.map((k) => soma(est, (x) => x.pessoa?.[k]).v);
  /** Os dias de início ou de fim das tarefas da base, em ordem, sem os que faltam. */
  const datas = (k: "inicio" | "fim") => base.map((x) => dia(x[k])).filter((d): d is string => !!d).sort();
  const ini = datas("inicio")[0];
  const fim = datas("fim").pop();
  const corridos = ini && fim ? Math.round((Date.parse(fim) - Date.parse(ini)) / 864e5) + 1 : null;
  const nvs = (t != null ? lista : base).map(nivel).filter(ok);
  const vale = !f && t == null;
  const [h0, h1, h2] = H;
  const [d0, d1, d2] = dono;
  /** Diz se há horas, e mais que zero. */
  const temHoras = (v: number | null | undefined): v is number => ok(v) && v > 0;
  const N = vale && ok(h0) && ok(h1) && ok(h2) && temHoras(d0) && temHoras(d1) && temHoras(d2) ? [h0 / d2, h1 / d1, h2 / d0] : null;
  const um = t != null ? (lista[0] ?? null) : null;
  const sem =
    um && um.situacao !== "concluida"
      ? "Esta tarefa ainda não terminou, por isso não há estimativa de pessoa."
      : soManut && um
        ? "Esta tarefa fica fora da conta: não há estimativa de pessoa."
        : soManut
          ? "Estas tarefas ficam fora da conta: não há estimativa de pessoa."
          : null;
  const agente = soma(dias, (x) => x.horasAgente).v;
  const conta: Conta = {
    um,
    sem,
    lista,
    feitas,
    unid,
    manut,
    base,
    soManut,
    dias,
    dono,
    est,
    H,
    corridos,
    ini,
    fim,
    nvs,
    nivelF: nivelDaFactory(nvs),
    vale,
    N: N as number[],
    alav: vale && temHoras(d1) && agente != null ? agente / d1 : null,
  };
  RECORTE.set(conta, (Date.parse(ate) - Date.parse(de)) / 864e5 + 1);
  return conta;
}

/** Frases de filtro que a conta não permite. Recebe a conta que `calc` devolveu (não uma cópia). */
export function avisos(c: Conta): string[] {
  const r: string[] = [];
  const dias = RECORTE.get(c);
  if (c.vale && dias !== undefined && dias < 7) r.push("Em poucos dias este número oscila: cada tarefa conta inteira no dia em que termina.");
  if (!c.vale)
    r.push(
      "Este número só vale para tudo junto.",
      "Suas mensagens não dizem de qual factory são. Sem isso, não dá para separar as suas horas por factory ou por tarefa.",
    );
  if (c.sem) r.push(c.sem);
  else if (c.um && !c.est.length) r.push("sem estimativa");
  return r;
}

/** Frase para quando a sugestão tem uma tarefa só. */
const UMA: Record<string, string> = {
  "Responda o que está esperando agora": "Esta tarefa está parada até você responder.",
  "Deixe as decisões escritas no pedido": "Esta tarefa parou 3 vezes ou mais. Uma decisão escrita no começo pode evitar parte delas.",
  "Diga no pedido como saber que está pronto": "Esta tarefa precisou ser refeita.",
  "Combine antes o que precisa de aprovação": "Esta tarefa parou 1 ou 2 vezes. Uma regra pronta pode evitar parte dessas paradas.",
};

/** Até cinco sugestões de melhoria tiradas das tarefas do recorte, cada uma com o tempo que pede e o que está em jogo. */
export function sugestoes(c: Conta, dados: ContasJson): Sugestao[] {
  const L = c.lista;
  const { porDia, mensagens } = dados.dono;
  // minutos por mensagem, sobre o período inteiro
  /** Minutos por mensagem da pessoa, pela estimativa pedida; sem mensagens, `null`. */
  const por = (k: "baixo" | "alto") =>
    ok(mensagens) && mensagens > 0 ? ((porDia || []).reduce((s, x) => s + (x[k] || 0), 0) * 60) / mensagens : null;
  const [menor, maior] = [por("baixo"), por("alto")];
  /** Frase com o tempo estimado para `n` mensagens; sem as duas estimativas, "sem dado". */
  const pede = (n: number) =>
    ok(menor) && menor > 0 && ok(maior) && maior > 0 ? `cerca de ${tempo(menor * n)} a ${tempo(maior * n)} (estimativa)` : SEM;
  /** Frase com a mediana, em horas, da medida dada entre as tarefas; sem dado, "sem dado". */
  const tipica = (l: Tarefa[], f: (x: Tarefa) => number | null, fim: string) => {
    const v = mediana(l.map(f));
    return ok(v) ? `${l.length === 1 ? "" : "numa tarefa típica destas, "}${th(v)} ${fim}` : SEM;
  };
  /** Frase com o tempo típico que as tarefas ficaram paradas esperando. */
  const espera = (l: Tarefa[]) =>
    tipica(l, (x) => (ok(x.esperaMin) ? x.esperaMin / 60 : null), l.length === 1 ? "parada esperando você" : "paradas esperando você");
  /** Cópia da lista, da maior espera para a menor. */
  const ord = (l: Tarefa[]) => [...l].sort((a, b) => (b.esperaMin || 0) - (a.esperaMin || 0));
  const r: Sugestao[] = [];
  /** Acrescenta a sugestão se houver tarefa; com uma só, usa a frase no singular. */
  const add = (t: string, pq: string, l: Tarefa[], jogo?: string, q?: number) => {
    if (l.length) r.push({ t, pq: l.length === 1 ? (UMA[t] ?? pq) : pq, l: ord(l), pede: pede(q ?? l.length), jogo: jogo ?? espera(l) });
  };
  add("Responda o que está esperando agora", "Estas tarefas estão paradas até você responder.", L.filter((x) => x.situacao === "espera" && x.esperaDono === true));
  add("Deixe as decisões escritas no pedido", "Estas pararam 3 vezes ou mais. Uma decisão escrita no começo pode evitar parte delas.", L.filter((x) => (x.paradas ?? 0) >= 3));
  const refeitas = L.filter((x) => x.refaz);
  add("Diga no pedido como saber que está pronto", "Estas precisaram ser refeitas.", refeitas, tipica(refeitas, (x) => x.horasAgente, "de agente"));
  add("Combine antes o que precisa de aprovação", "Estas pararam 1 ou 2 vezes. Uma regra pronta pode evitar parte dessas paradas.", L.filter((x) => (x.paradas ?? 0) > 0 && (x.paradas ?? 0) < 3));
  const esperaram = L.filter((x) => (x.esperaMin ?? 0) > 0);
  if (esperaram.length > 5) add("Comece olhando as cinco esperas mais longas", "São as paradas em que a resposta demorou mais.", ord(esperaram).slice(0, 5));
  return r.slice(0, 5);
}

/**
 * Custo em dólar (equivalente de API) e em reais. `lig` é o trecho HTML que a amostra devolve nessa chave
 * (a paridade compara o texto); só leva números e frases fixas, nenhum texto vindo do dado.
 */
export function custoFactory(c: Conta, cambio: Cambio | undefined): { tot: Soma; lig: string; fb: number | null } {
  const um = c.um;
  const rate = cambio?.brlPorUsd;
  const tot: Soma = um ? { v: ok(um.usd) ? um.usd : null, n: 0, de: 0 } : soma(c.dias, (x) => x.usd);
  const lig = soma(c.base, (x) => x.usd);
  /** Converte dólar em reais; sem valor ou sem câmbio, `null`. */
  const conv = (v: number | null) => (ok(v) && ok(rate) && rate > 0 ? v * rate : null);
  if (!um && ok(lig.v) && (!ok(tot.v) || lig.v > tot.v))
    return {
      tot: lig,
      fb: conv(lig.v),
      lig: `<p class="leg">Cada tarefa conta inteira no dia em que termina, mesmo o que foi feito antes ou na pasta de outra factory.${parcial(lig)}</p>`,
    };
  const reais = conv(lig.v);
  return {
    tot,
    fb: conv(tot.v),
    lig: um
      ? ""
      : `<p class="leg">Desse total, só o ligado ${c.base.length === 1 ? "a esta tarefa" : `a estas ${nf(c.base.length)} tarefas`}: ${usd(lig.v)}${reais != null ? ` = ${brl(reais)}` : ""}${parcial(lig)}.</p>`,
  };
}

/** Parte (em %, inteira) das horas prováveis que está nas 10 maiores tarefas; com 10 ou menos, `null`. */
export function concentracao10(c: Conta): number | null {
  const h = c.est.map((x) => x.pessoa?.provavel).filter(ok).sort((a, b) => b - a);
  const tot = h.reduce((s, v) => s + v, 0);
  return h.length > 10 && tot > 0 ? Math.round((100 * h.slice(0, 10).reduce((s, v) => s + v, 0)) / tot) : null;
}

/**
 * Conta da equipe montada (src/lib/equipe.ts) sobre o recorte: as horas de pessoa do recorte e as horas do dono.
 * Com factory escolhida, o dono é de todas as factories: o N fica vazio (sem dono, `contaEquipe` não divide).
 */
export function contaDaEquipe(c: Conta, cfg: { equipe: EquipeCfg }, eq: Equipe): ContaEquipe {
  /** As três estimativas, só se todas existem; senão `null`. */
  const trio = (v: readonly (number | null)[]): [number, number, number] | null => (v.every(ok) ? [v[0]!, v[1]!, v[2]!] : null);
  return contaEquipe(cfg.equipe, eq, { H: trio(c.H), dono: c.vale ? trio(c.dono) : null });
}

/** Datas do atalho: tudo, ou os últimos 7 ou 3 dias da janela, sem passar do começo dela. */
export function periodo(v: "tudo" | "7" | "3", janela: Janela): { de: string; ate: string } {
  const ate = janela.ate;
  if (v === "tudo") return { de: janela.de, ate };
  const d = new Date(ate + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() - Number(v) + 1);
  const de = d.toISOString().slice(0, 10);
  return { de: de < janela.de ? janela.de : de, ate };
}
