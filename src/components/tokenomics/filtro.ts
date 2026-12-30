// O recorte da aba: o que a pessoa escolheu, como vai para o endereço e como volta dele. Funções puras.

export type Periodo = "24h" | "dia" | "ontem" | "semana" | "mes" | "6meses" | "12meses" | "geral" | "intervalo";
/** `de` e `ate` só existem no intervalo (aaaa-mm-dd, os dois incluídos). */
export type Escolha = { p: Periodo; f: string; t: string | null; de?: string; ate?: string };

const PERIODOS: readonly string[] = ["24h", "dia", "ontem", "semana", "mes", "6meses", "12meses", "geral"];
export const INICIO: Escolha = { p: "semana", f: "", t: null };

/** Chave da tarefa na aba: número e factory, separados por `|`. */
export const chaveDaTarefa = (x: { n: number; factory: string }) => `${x.n}|${x.factory}`;

/** Uma factory na cena: o formato de `factories` (e de `sem`) em `src/server/factories.ts`. */
export type CenaFactory = {
  id: string;
  nome: string;
  estado: "trabalhando" | "esperando-voce" | "parada" | "sem-registro";
  agentesAgora: number;
  execucoes: number;
  concluidas: number;
  ultimaAtividade: string | null;
};

const ORDEM: Record<CenaFactory["estado"], number> = { trabalhando: 0, "esperando-voce": 1, parada: 2, "sem-registro": 3 };

/** Quem entra na cena: as factories com execução ou concluída no período, trabalhando primeiro; empate, pelo nome. */
export function cenaDe(fs: CenaFactory[]): CenaFactory[] {
  return fs.filter((f) => f.execucoes > 0 || f.concluidas > 0).sort((a, b) => ORDEM[a.estado] - ORDEM[b.estado] || a.nome.localeCompare(b.nome));
}

/** A linha "Sem factory": some quando não tem execução nem concluída no período (nunca mostra zero). */
export function linhaSemFactory(sem: CenaFactory): CenaFactory | null {
  return sem.execucoes > 0 || sem.concluidas > 0 ? sem : null;
}

/** Uma data aaaa-mm-dd que existe no calendário (13/01 e 30/02 não existem). */
function diaExiste(s: string | null): s is string {
  if (!s || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const t = Date.parse(`${s}T00:00:00Z`);
  return !Number.isNaN(t) && new Date(t).toISOString().slice(0, 10) === s;
}

/** Entrada ruim é ignorada: período que não existe vira Semana; factory fora da lista some. O intervalo pede `de` e `ate` válidos e na ordem; o endereço antigo, só com `de` e `ate`, também abre nele. */
export function doEndereco(busca: string, ids: readonly string[]): Escolha {
  const q = new URLSearchParams(busca);
  const [p, f, t] = [q.get("periodo"), q.get("factory"), q.get("tarefa")];
  const [de, ate] = [q.get("de"), q.get("ate")];
  const e: Escolha = { ...INICIO };
  if (p && PERIODOS.includes(p)) e.p = p as Periodo;
  if (t) e.t = t;
  else if (f && ids.includes(f)) e.f = f;
  if (p === "intervalo" || (p === null && de !== null && ate !== null)) {
    if (diaExiste(de) && diaExiste(ate) && de <= ate) return { ...e, p: "intervalo", de, ate };
  }
  return e;
}

/** A factory do seletor do alto, se a aba a conhece (a resposta ou a cena). Fora disso, ou sem escolha, é tudo (""). */
export function factoryDoAlto(id: string | null, conhecidas: readonly string[]): string {
  return id !== null && conhecidas.includes(id) ? id : "";
}

/** Semana é o padrão e não aparece no endereço. */
export function paraEndereco(e: Escolha): string {
  const q = new URLSearchParams();
  if (e.p !== INICIO.p) q.set("periodo", e.p);
  if (e.p === "intervalo" && e.de && e.ate) {
    q.set("de", e.de);
    q.set("ate", e.ate);
  }
  if (e.f) q.set("factory", e.f);
  if (e.t) q.set("tarefa", e.t);
  const texto = q.toString();
  return texto ? `?${texto}` : "";
}
