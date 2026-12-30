// Ponto de partida: com que modelo cada tipo de trabalho começa, em quanto tempo fica pronto e a receita do tipo. Função pura.
export interface Rodada {
  projeto: string;
  folha: string;
  grupo?: string;
  inicio: string;
  fim: string | null;
  aceita: boolean;
  executores: number;
  cicloS?: number | null;
  esperaVagaS?: number | null;
  pausaS?: number | null;
  receita?: { versao: string; lado: "atual" | "nova" } | null;
  modeloGravado: string | null;
  modeloConversa: string | null;
  esforcoConversa: string | null;
  fabrica: string | null;
}
export interface Receita {
  grupo: string;
  versao: string;
  estado: string;
  hora: string;
  motivo: string | null;
  licao: string | null;
}
export interface ReceitaDaLinha {
  versao: string;
  estado: "em-teste" | "em-uso" | "saiu";
  desde: string;
  com: number;
  sem: number;
  quedaMin: number | null;
  motivo: string | null;
  licao: string | null;
}
export interface LinhaPartida {
  grupo: string;
  modelo: string | null;
  esforco: string | null;
  partes: number;
  /** quantas partes foram aceitas na 1ª tentativa */
  primeira: number;
  metadeMin: number | null;
  oitoMin: number | null;
  vezes: number;
  receita: ReceitaDaLinha | null;
}
export interface Partida {
  linhas: LinhaPartida[];
  fora: number;
}

const GRUPOS = new Set(["tela", "dado", "banco", "ferramenta", "texto"].flatMap((tipo) => ["XS", "S", "M"].map((tamanho) => `${tipo}-${tamanho}`)));
const MINIMO = 8;
const ESTADO: Record<string, ReceitaDaLinha["estado"]> = { "em-teste": "em-teste", ajudou: "em-uso", saiu: "saiu", nao_ajudou: "saiu" };

/** Nome da folha sem os sufixos de ciclo (`-cN`). */
const semCiclo = (folha: string) => folha.replace(/(-c\d+)+$/, "");
/** Chave única de projeto e nome. */
const chaveDe = (projeto: string, nome: string) => JSON.stringify([projeto, nome]);

/**
 * A parte de cada rodada: a folha sem o final de refeita (`-c<n>` ou `-d` a `-z`). A letra só sai quando a folha sem ela
 * existe no projeto: `canteiro-x` sozinho é um nome, não a refeita de `canteiro`.
 */
function partesDe(rodadas: Rodada[]): (r: Rodada) => string {
  const nomes = new Set(rodadas.map((r) => chaveDe(r.projeto, semCiclo(r.folha))));
  return ({ projeto, folha }) => {
    let nome = semCiclo(folha);
    while (/-[d-z]$/.test(nome) && nomes.has(chaveDe(projeto, semCiclo(nome.slice(0, -2))))) nome = semCiclo(nome.slice(0, -2));
    return chaveDe(projeto, nome);
  };
}

/** O valor observado de posto `ceil(n·p)`; sem valores, null. */
function posto(lista: number[], p: number): number | null {
  const ordem = [...lista].sort((a, b) => a - b);
  return ordem[Math.ceil(ordem.length * p) - 1] ?? null;
}

/** Segundos do laço; sem um dos três campos, null. */
const laco = (r: Rodada): number | null => (r.cicloS == null || r.esperaVagaS == null || r.pausaS == null ? null : r.cicloS - r.esperaVagaS - r.pausaS);

/** Minutos até a 1ª rodada aceita, inclusive; sem aceite ou sem campo em alguma rodada, null. */
function minutosDe(rodadas: Rodada[]): number | null {
  const ate = rodadas.findIndex((r) => r.aceita);
  if (ate < 0) return null;
  let total = 0;
  for (const r of rodadas.slice(0, ate + 1)) {
    const s = laco(r);
    if (s === null) return null;
    total += s;
  }
  return Math.round(total / 60);
}

/** O mais comum da lista; empate, o menor nome. */
function maisComum(lista: string[]): [string, number] | null {
  const vezes = new Map<string, number>();
  for (const v of lista) vezes.set(v, (vezes.get(v) ?? 0) + 1);
  return [...vezes].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0] ?? null;
}

interface Parte {
  primeira: Rodada;
  rodadas: Rodada[];
  minutos: number | null;
}

/** A receita de maior versão do grupo, com o último fato dela; `doGrupo` são as partes de qualquer período e factory. */
function receitaDe(receitas: Receita[], doGrupo: Parte[]): ReceitaDaLinha | null {
  const versao = receitas.map((r) => r.versao).sort((a, b) => a.localeCompare(b, "en", { numeric: true })).at(-1);
  if (versao === undefined) return null;
  const fatos = receitas.filter((r) => r.versao === versao).sort((a, b) => Date.parse(a.hora) - Date.parse(b.hora));
  const ultimo = fatos.at(-1)!;
  const estado = ESTADO[ultimo.estado];
  if (!estado) return null;
  const desde = Date.parse(fatos[0]!.hora);
  const depois = doGrupo.filter((p) => Date.parse(p.primeira.inicio) >= desde);
  const com = depois.filter((p) => p.primeira.receita?.lado === "nova" && p.primeira.receita.versao === versao);
  const sem = depois.filter((p) => p.primeira.receita?.lado === "atual");
  /** Mediana dos minutos das partes, ou `null` sem minutos. */
  const metade = (partes: Parte[]) => posto(partes.flatMap((p) => p.minutos ?? []), 0.5);
  const [antes, agora] = [metade(sem), metade(com)];
  const queda = estado === "em-uso" && antes !== null && agora !== null && antes > agora ? antes - agora : null;
  return { versao, estado, desde: ultimo.hora, com: com.length, sem: sem.length, quedaMin: queda, motivo: ultimo.motivo, licao: ultimo.licao };
}

/** Por grupo de trabalho, com que modelo se começa e em quanto tempo fica pronto, com o que acabou no período. */
export function partidaDe(rodadas: Rodada[], receitas: Receita[], { periodo, factory }: { periodo: { from: Date; to: Date }; factory: string | null }): Partida {
  const porParte = new Map<string, Rodada[]>();
  const parteDe = partesDe(rodadas);
  for (const r of [...rodadas].sort((a, b) => Date.parse(a.inicio) - Date.parse(b.inicio))) {
    const chave = parteDe(r);
    const lista = porParte.get(chave);
    if (lista) lista.push(r);
    else porParte.set(chave, [r]);
  }
  const partes = [...porParte.values()].map((lista): Parte => ({ primeira: lista[0]!, rodadas: lista, minutos: minutosDe(lista) }));

  const porGrupo = new Map<string, Parte[]>();
  let fora = 0;
  for (const parte of partes) {
    // em andamento: a última rodada ainda não tem fim
    const fim = parte.rodadas.at(-1)!.fim;
    if (fim === null) continue;
    const quando = Date.parse(fim);
    if (!(quando >= periodo.from.getTime() && quando < periodo.to.getTime())) continue;
    if (factory !== null && parte.primeira.fabrica !== factory) continue;
    const grupo = parte.primeira.grupo;
    if (grupo === undefined || !GRUPOS.has(grupo)) {
      fora++;
      continue;
    }
    const lista = porGrupo.get(grupo);
    if (lista) lista.push(parte);
    else porGrupo.set(grupo, [parte]);
  }

  const linhas = [...porGrupo]
    .filter(([, lista]) => lista.length >= MINIMO)
    .sort((a, b) => b[1].length - a[1].length || (a[0] < b[0] ? -1 : 1))
    .map(([grupo, lista]): LinhaPartida => {
      const modelo = maisComum(lista.flatMap((p) => p.primeira.modeloConversa ?? []));
      const esforco = maisComum(lista.flatMap((p) => (modelo && p.primeira.modeloConversa === modelo[0] ? (p.primeira.esforcoConversa ?? []) : [])));
      const tempos = lista.flatMap((p) => p.minutos ?? []);
      return {
        grupo,
        modelo: modelo?.[0] ?? null,
        esforco: esforco?.[0] ?? null,
        partes: lista.length,
        primeira: lista.filter((p) => p.primeira.aceita && p.primeira.executores === 1).length,
        metadeMin: posto(tempos, 0.5),
        oitoMin: posto(tempos, 0.8),
        vezes: modelo?.[1] ?? 0,
        receita: receitaDe(receitas.filter((r) => r.grupo === grupo), partes.filter((p) => p.primeira.grupo === grupo)),
      };
    });
  return { linhas, fora };
}
