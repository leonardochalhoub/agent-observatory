import type { ListedRun, Metric } from "@/server/metrics";
import { datas, localAtual, relogio, t, TEXTOS, traduz, type Chave } from "@/lib/idioma";
import { formatDateTime, formatDuration } from "@/lib/period";
import { NOME_DO_PAPEL } from "@/lib/papel";
import tokenomics from "../i18n/tokenomics.json";

// src/lib/idioma.ts não soma tokenomics.json (fora do contrato desta folha): soma aqui, que a barra já importa, para `t` achar.
Object.assign(TEXTOS, tokenomics);
export type ChaveTk = Chave | keyof typeof tokenomics;
/** `t` com as chaves da aba Tokenomics. */
export const tk = (chave: ChaveTk, valores?: Record<string, string | number>) => t(chave as Chave, valores);

// `traduz` monta as formas quando idioma.ts carrega, antes da soma acima: as frases prontas da aba precisam das delas.
const FORMAS_TK = (Object.keys(tokenomics) as ChaveTk[])
  .filter((chave) => chave.includes("{"))
  .map((chave) => {
    const partes = chave.split(/\{\w+\}/);
    const re = new RegExp(`^${partes.map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("(.+?)")}$`);
    return { chave, re, fixo: partes.join("").length };
  })
  .sort((a, b) => b.fixo - a.fixo);
/** `traduz` para o texto pronto da aba: casa a forma de mais texto fixo e traduz também o que está em cada lugar. */
export function traduzTk(texto: string): string {
  for (const { chave, re } of FORMAS_TK) {
    const m = re.exec(texto);
    if (!m) continue;
    const nomes = [...chave.matchAll(/\{(\w+)\}/g)].map((x) => x[1]!);
    return tk(chave, Object.fromEntries(nomes.map((n, i) => [n, traduzTk(m[i + 1]!)])));
  }
  // número solto vem em português ("3,0"): sai no formato do idioma
  return /^\d+,\d$/.test(texto) ? numero(Number(texto.replace(",", ".")), 1) : traduz(texto);
}

const finito = (v: number | null | undefined): v is number => typeof v === "number" && Number.isFinite(v);
/** Número no idioma da tela, com `casas` decimais; o milhar segue o idioma ("auto": em espanhol, só de 5 dígitos em diante). */
export const numero = (v: number | null | undefined, casas = 0) =>
  finito(v) ? v.toLocaleString(localAtual(), { useGrouping: "auto", minimumFractionDigits: casas, maximumFractionDigits: casas }) : t(NO_DATA);
/** Põe US$ no lugar do idioma: depois do número em espanhol (com espaço que não quebra), antes nos outros. */
const comMoeda = (valor: string) => (localAtual().startsWith("es") ? `${valor}\u00a0US$` : `US$ ${valor}`);
export const horas = (h: number | null | undefined) => (finito(h) ? `${numero(h, 1)} h` : t(NO_DATA));
/** Horas de pessoa: sem casa decimal. */
// U+00A0 antes do h: a unidade não quebra para outra linha (folha datas-dos-passos)
export const horasDePessoa = (h: number | null | undefined) => (!finito(h) ? t(NO_DATA) : h > 0 && h < 1 ? tk("menos de 1 h") : `${numero(h)}\u00a0h`);
export const vezes = (v: number | null | undefined) => (finito(v) ? `${numero(v, v < 10 ? 1 : 0)}×` : t(NO_DATA));
export function minutos(m: number | null | undefined): string {
  if (!finito(m)) return t(NO_DATA);
  if (m === 0) return tk("nenhum");
  if (m < 1) return tk("menos de 1 min");
  if (m <= 90) return tk("{n} min", { n: numero(m) });
  if (m > 2880) return tk("{n} dias", { n: numero(m / 1440, 1) });
  const r = Math.round(m);
  return `${numero(Math.floor(r / 60))} h${r % 60 ? ` ${String(r % 60).padStart(2, "0")}` : ""}`;
}
export const minutosDeHoras = (h: number | null | undefined) => minutos(finito(h) ? h * 60 : null);
/** A hora (0 a 23) de um instante no fuso de São Paulo: é conta, não texto de tela. */
export const horaDeSP = (instante: string) => Number(new Date(instante).toLocaleString("en-GB", { timeZone: "America/Sao_Paulo", hour: "2-digit", hourCycle: "h23" }));

// NO_DATA e as tabelas abaixo guardam o texto em português, que é a chave da tabela de idiomas; quem mostra chama `t`.
export const NO_DATA: Chave = "sem dado";
/** Título é uma linha: o resto do prompt fica no detalhe. */
export const firstLine = (s: string) => s.split("\n", 1)[0]!;

/** US$ sem sinal; `v` >= 0. 2 casas; entre 0 e 1 centavo, 2 algarismos significativos (mín. 2 casas). Positivo que as 20 casas arredondariam a zero sai em notação científica localizada ("1E-21"), para não virar zero. */
export const dolar = (v: number) => {
  const loc = localAtual();
  const pequeno = v > 0 && v < 0.01;
  const decimal = (pequeno ? Number(v.toPrecision(2)) : v).toLocaleString(loc, { useGrouping: "auto", minimumFractionDigits: 2, maximumFractionDigits: pequeno ? 20 : 2 });
  const texto = v > 0 && !/[1-9]/.test(decimal) ? v.toLocaleString(loc, { notation: "scientific", maximumSignificantDigits: 2 }) : decimal;
  return comMoeda(texto);
};
export const signed = (v: number) => (v < 0 ? "−" : "+") + dolar(Math.abs(v));

export function usd(nano: number | null, missing = 0): string {
  if (nano === null) return t(NO_DATA);
  return `≈ ${dolar(nano / 1e9)}${missing ? ` ${t("parcial ({n} sem dado)", { n: missing })}` : ""}`;
}
/** Casas decimais que uma lista de custos pede: 2, ou mais quando um valor abaixo de 0,01 US$ precisa delas para os dois algarismos. `null` não conta. */
export function casasDaLista(nanos: (number | null)[]): number {
  let casas = 2;
  for (const nano of nanos) {
    if (nano === null) continue;
    const v = nano / 1e9;
    if (v > 0 && v < 0.01) {
      // toExponential(1) não mostra o ruído binário (o toFixed(20) mostrava): "9.5e-3" pede 3 + 1 casas; "7.0e-3", só 3
      const [mantissa, expoente] = v.toExponential(1).split("e");
      const decimais = -Number(expoente) + (mantissa!.endsWith("0") ? 0 : 1);
      casas = Math.max(casas, decimais);
    }
  }
  return casas;
}
/** O mesmo texto de `usd`, com `casas` decimais (a da lista inteira); `null` vira "sem dado". */
export function usdNaLista(nano: number | null, casas: number, missing = 0): string {
  if (nano === null) return t(NO_DATA);
  const valor = numero(nano / 1e9, casas);
  return `≈ ${comMoeda(valor)}${missing ? ` ${t("parcial ({n} sem dado)", { n: missing })}` : ""}`;
}
/** O preço com quatro casas ("US$ 0,0500"); abaixo de um décimo de milésimo, as casas que faltam ("US$ 0,00022"). */
export function precoDe(nano: number): string {
  const v = nano / 1e9;
  const loc = localAtual();
  const texto =
    v >= 0.0001 || v === 0
      ? v.toLocaleString(loc, { minimumFractionDigits: 4, maximumFractionDigits: 4 })
      : Number(v.toPrecision(2)).toLocaleString(loc, { minimumFractionDigits: 4, maximumFractionDigits: 20 });
  return comMoeda(texto);
}
/** Contagem no idioma da tela; `null` vira "sem dado". */
export const int = (n: number | null) => (n === null ? t(NO_DATA) : n.toLocaleString(localAtual(), { useGrouping: "auto" }));
/** O número curto, com até duas casas: "3,95 bi". Abaixo de mil sai inteiro. */
export function resumido(n: number | null): string {
  if (n === null || n < 1000) return int(n);
  const unidades: Chave[] = ["mil", "mi", "bi"];
  let [v, i] = [n / 1000, 0];
  // o que arredonda para mil sobe de unidade: 999.999 é "1 mi"
  while (i < unidades.length - 1 && Math.round(v * 100) >= 100_000) [v, i] = [v / 1000, i + 1];
  return `${v.toLocaleString(localAtual(), { useGrouping: "auto", maximumFractionDigits: 2 })} ${t(unidades[i]!)}`;
}
/** Contagem com a palavra do número: "1 WORKER", "1.234 WORKERS". A frase inteira fica na tabela (`{n}` é o único lugar). */
export const contagem = (n: number, um: Chave, varios: Chave) => t(n === 1 ? um : varios, { n: int(n) });
export const dateTime = (iso: string | null) => (iso ? datas(formatDateTime(new Date(iso))) : t(NO_DATA));
/** "dd/mm hh:mm": o `dateTime` sem o ano e sem os segundos, no mesmo fuso. */
export function dataCurta(iso: string | null): string {
  if (!iso) return t(NO_DATA);
  const completa = formatDateTime(new Date(iso));
  return datas(`${completa.slice(0, 5)} ${completa.slice(11, 16)}`);
}
/** O rótulo de cada passo do marco (folha datas-dos-passos). A chave é o texto da tabela de idiomas. */
export const ROTULO_DO_MARCO = {
  pedida: "Pedida",
  comecou: "Começou",
  esperandoVoce: "Esperando você desde",
  esperando: "Esperando desde",
  ultimoSinal: "Último sinal",
  ociosa: "Ociosa desde",
  concluida: "Concluída",
  cancelada: "Cancelada",
} satisfies Record<string, Chave>;
export type PassoDoMarco = keyof typeof ROTULO_DO_MARCO;

/** "dd/mm" do instante de Brasília, com "/aaaa" só quando o ano não é o do relógio `agora`. */
function diaNoRelogio(completa: string, agora: number): string {
  return completa.slice(6, 10) === formatDateTime(new Date(agora)).slice(6, 10) ? completa.slice(0, 5) : completa.slice(0, 10);
}
/** Dia e hora de Brasília de um marco ("23/12 14:07"); o ano só quando não é o do relógio. Sem data, `null`. Passa por `datas()`, como `dataCurta`. */
export function dataDoMarco(iso: string | null, agora: number): string | null {
  if (iso === null) return null;
  const completa = formatDateTime(new Date(iso));
  return datas(`${diaNoRelogio(completa, agora)} ${completa.slice(11, 16)}`);
}
/** O dia de um marco ("23/12"), com o ano só quando não é o do relógio. Sem data, `null`. */
export function diaDoMarco(iso: string | null, agora: number): string | null {
  return iso === null ? null : datas(diaNoRelogio(formatDateTime(new Date(iso)), agora));
}
/** A dica do marco, com a hora e o fuso que a linha não mostra: "Começou 22/12/2026 18:57:00, UTC−3". */
export function dicaDoMarco(passo: PassoDoMarco, iso: string): string {
  return t("{rotulo} {quando}, UTC−3", { rotulo: t(ROTULO_DO_MARCO[passo]), quando: datas(formatDateTime(new Date(iso))) });
}
/** A data de um passo numa lista: o texto (o traço "–" quando o passo não aconteceu), a dica e o nome do passo para o leitor de tela. */
export const dataDoPasso = (iso: string | null, passo: PassoDoMarco, agora: number) => ({
  texto: dataDoMarco(iso, agora) ?? "–",
  dica: iso === null ? undefined : dicaDoMarco(passo, iso),
  rotulo: t(ROTULO_DO_MARCO[passo]),
});
/** O tempo entre dois marcos em horas e minutos ("1 h 0 min"; abaixo de uma hora, "45 min"), com espaço que não quebra. */
export function intervaloDeMarcos(de: string, ate: string): string {
  const min = Math.max(0, Math.floor((Date.parse(ate) - Date.parse(de)) / 60_000));
  const h = Math.floor(min / 60);
  return h > 0 ? `${int(h)}\u00a0h ${int(min % 60)}\u00a0min` : `${int(min)}\u00a0min`;
}

/** "dd/mm/aaaa hh:mm": a `dataCurta` com o ano. */
export function dataComAno(iso: string): string {
  const completa = formatDateTime(new Date(iso));
  return datas(`${completa.slice(0, 10)} ${completa.slice(11, 16)}`);
}
export const duration = (ms: number | null) => (ms === null ? t(NO_DATA) : formatDuration(ms, localAtual()));
/** Tempo de trabalho em minutos: "38 min"; a partir de 60, horas com uma casa ("1,0 h"). */
export function duracaoTarefa(min: number | null): string {
  if (min === null) return t(NO_DATA);
  if (min > 0 && min < 1) return t("menos de 1 min");
  if (Math.round(min) < 60) return `${int(Math.round(min))}\u00a0min`;
  return `${numero(min / 60, 1)}\u00a0h`;
}
export { porcento } from "@/lib/numero";
/** "2027-02-17" por extenso no idioma ("17/02/2027"): dia de calendário, sem mudar o fuso. */
export const diaInteiro = (iso: string): string =>
  new Intl.DateTimeFormat(localAtual(), { year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(`${iso}T12:00:00`));
/** Até `casas` decimais, sem zeros à direita nem separador de milhar. */
export const numeroAte = (v: number, casas: number) => v.toLocaleString(localAtual(), { maximumFractionDigits: casas });
/** "2026-12-20" vira "20/12": o dia do grupo, sem mudar o fuso (ele já vem calculado). */
export const diaCurto = (iso: string) => (/^\d{4}-\d{2}-\d{2}$/.test(iso) ? datas(`${iso.slice(8)}/${iso.slice(5, 7)}`) : t(NO_DATA));
/** A hora de um minuto do dia no idioma: 600 é "10:00" ("10:00 AM" em inglês). É a única formatação de hora da agenda da sprint. */
export const horaDoDia = (min: number): string => relogio(`${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`);
/** Data e hora de São Paulo de um instante, separadas e no idioma da tela: é o `dateTime` partido no primeiro espaço. */
export function diaEHora(iso: string): { data: string; hora: string } {
  const [data, ...hora] = dateTime(iso).split(" ");
  return { data: data!, hora: hora.join(" ") };
}
/** "2026-12-14" vira "seg", "lun" ou "Mon", pelo idioma da tela. Conta ao meio-dia: o dia da semana não muda com o fuso. */
export const diaDaSemana = (iso: string): string => new Intl.DateTimeFormat(localAtual(), { weekday: "short" }).format(new Date(`${iso}T12:00:00`)).replace(/\.$/, "");

export const LABELS: Record<string, Chave> = {
  usd: "Equivalente em API",
  input: "Entrada",
  output: "Saída",
  cache_write: "Escrita de cache",
  cache_write_short: "Escrita de cache de 5 min",
  cache_write_long: "Escrita de cache de 1 h",
  cache_read: "Leitura de cache",
  reasoning: "Raciocínio (incluído na saída)",
  total: "Total de tokens",
  calls: "Chamadas",
  agents: "Agentes",
  inicio: "Início",
  fim: "Fim",
  duracao: "Duração",
};

export const STATUS: Record<string, Chave> = { done: "concluído", failed: "falhou", running: "em andamento", idle: "inativo", "sem-sinal": "Sem sinal", unknown: "desconhecido" };
/** Nome da fonte no cartão. "Factory" é o nome do produto: fica igual nos três idiomas (como Claude, Codex e Orca). */
export const SOURCE: Record<string, string> = { "claude-code": "Claude", codex: "Codex", orca: "Orca", fabrica: "Factory" };

/** Modelo no cartão: `claude-haiku-5-5` vira `Haiku 5.5`; o que não é `claude-<nome>-<n>-<n>` segue como veio. */
export function modeloCurto(modelo: string | null): string | null {
  const m = /^claude-([a-z]+)-(\d+)-(\d+)$/.exec(modelo ?? "");
  return m ? `${m[1]!.charAt(0).toUpperCase()}${m[1]!.slice(1)} ${m[2]}.${m[3]}` : modelo;
}

/** Papel no cartão: o que a execução faz na fábrica (WORKER, SUPERVISOR, JUIZ, nas três línguas); fora da fábrica, a fonte (Claude, Codex). */
function papel(r: Pick<ListedRun, "kind" | "role" | "workers" | "source" | "solto">): string {
  if (r.role === "judge") return t("JUIZ");
  if (r.role === "executor" || r.solto) return t("WORKER");
  if (r.role === "supervisor" || r.workers > 0) return t("SUPERVISOR");
  return traduz(SOURCE[r.source] ?? r.source);
}

/** Um pedaço do subtítulo: o modelo vai em negrito na tela; o motivo do solto vem cru e a tela o traduz. */
export type Pedaco = { texto: string; tipo?: "modelo" | "motivo" };

/**
 * Subtítulo do cartão em pedaços: projeto · papel · modelo, e o motivo do solto no fim. Sem modelo, sem a 3ª parte.
 * Bot (F10b): o repositório `bot <nome>` sai (o "bot" não se repete), o papel vem sem prefixo e, sem modelo, a fonte fecha.
 */
export function subtituloPartes(r: Pick<ListedRun, "repo" | "kind" | "role" | "workers" | "source" | "model" | "solto">): Pedaco[] {
  const modelo = modeloCurto(r.model);
  const parteModelo: Pedaco | null = modelo ? { texto: modelo, tipo: "modelo" } : null;
  const motivo: Pedaco | null = r.solto ? { texto: r.solto, tipo: "motivo" } : null;
  // "cópia temporária" não é nome de projeto: a tela diz que o projeto não foi identificado (B-16)
  const projeto = r.repo === "cópia temporária" ? t("projeto não identificado") : r.repo;
  const pedacos: (Pedaco | null)[] =
    r.kind === "bot"
      ? [r.repo.startsWith("bot ") ? null : { texto: projeto }, r.role ? { texto: r.role } : null, parteModelo ?? { texto: SOURCE[r.source] ?? r.source }, motivo]
      : [{ texto: projeto }, { texto: papel(r) }, parteModelo, motivo];
  return pedacos.filter((p): p is Pedaco => p !== null && p.texto !== "");
}

/** O subtítulo inteiro, em texto (o `title` e a busca). */
export const subtitulo = (r: Pick<ListedRun, "repo" | "kind" | "role" | "workers" | "source" | "model" | "solto">) =>
  subtituloPartes(r).map((p) => p.texto).join(" · ");

const NAO_RODOU: Chave = "ainda não rodou";

/** Texto de um campo de uma Metric. `running`: a execução ainda não tem fim. `naoRodou`: nó sem sessão, nunca 0 nem "sem dado". */
export function value(m: Metric, field: string, running = false, naoRodou = false): string {
  if (naoRodou) return t(NAO_RODOU);
  const tk = m.tokens;
  switch (field) {
    case "usd": return usd(m.nanoUsd, m.missing);
    case "input": return int(tk.input);
    case "output": return int(tk.output);
    case "cache_write": return int(tk.cacheWriteShort === null && tk.cacheWriteLong === null ? null : (tk.cacheWriteShort ?? 0) + (tk.cacheWriteLong ?? 0));
    case "cache_write_short": return int(tk.cacheWriteShort);
    case "cache_write_long": return int(tk.cacheWriteLong);
    case "cache_read": return int(tk.cacheRead);
    case "reasoning": return int(tk.reasoning);
    case "total": return int(tk.total);
    case "calls": return int(m.calls);
    case "agents": return int(m.agents);
    case "inicio": return dateTime(m.startedAt);
    case "fim": return running ? t("em andamento") : dateTime(m.endedAt);
    case "duracao": return duration(m.durationMs);
    default: return t(NO_DATA);
  }
}

// o nome é dado; só o nome de JUIZ que o servidor monta muda de idioma (outro "JUIZ …" poderia casar com "{a} e {b}")
const NOME_DE_JUIZ = /^JUIZ (de código e SQL|de fidelidade dos números|\(tipo não registrado\)) · /;
const SEM_TAREFA: Chave = "tarefa não identificada";
const SEM_TAREFA_NO_NOME = ` · ${SEM_TAREFA}`;
const PAPEL_AGENTE = `${NOME_DO_PAPEL.agente} · `;
/** O nome que o servidor montou, no idioma da tela: o do JUIZ inteiro; nos outros, o papel "Agente" do começo e a reserva sem tarefa (título e especialista são dado). */
export function nomeNaTela(x: { name: string; papel?: keyof typeof NOME_DO_PAPEL }): string {
  if ((x.papel ?? "juiz") === "juiz" && NOME_DE_JUIZ.test(x.name)) return traduz(x.name);
  let nome = x.name === SEM_TAREFA ? t("tarefa não identificada") : x.name;
  if (nome.endsWith(SEM_TAREFA_NO_NOME)) nome = `${nome.slice(0, -SEM_TAREFA_NO_NOME.length)} · ${t("tarefa não identificada")}`;
  if (nome.startsWith(PAPEL_AGENTE)) nome = `${t("Agente")} · ${nome.slice(PAPEL_AGENTE.length)}`;
  return nome;
}
