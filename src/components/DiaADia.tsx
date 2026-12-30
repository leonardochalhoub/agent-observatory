"use client";
import { type ReactNode, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Bar, BarChart, Cell, CartesianGrid, LabelList, ResponsiveContainer, Text, Tooltip, XAxis, YAxis } from "recharts";
import type { Metric } from "@/server/metrics";
import type { Bucket } from "@/lib/period";
import { eixo3, emCurso, fatia, NOME_DO_BALDE, rotuloUsd } from "@/lib/dias";
import { t } from "@/lib/idioma";
import { curto } from "@/lib/numero";
import { Capped } from "./Capped";
import { dolar, int, LABELS, usd, value } from "./format";
import { Num, type Source } from "./Provenance";
import { useImpressao } from "./RelatorioFinops";

type Balde = { key: string; metric: Metric };
type Linha = { key: string; label: string; curso: boolean; metric: Metric } & Record<string, unknown>;
type Serie = { f: string; cor: string };
type Balao = (p: { active?: boolean; payload?: readonly { payload?: Linha }[] }) => ReactNode;

const NO_THROTTLE: [] = [];
// a área das colunas, igual nos três painéis: 168 px em 1248 e 130 px em 390; a margem e o eixo de datas somam o resto
const PLOTAGEM = [168, 130] as const;
// no papel a altura do desenho inteiro é menor, para o cartão caber numa folha
const ALTURA_NO_PAPEL: Record<string, number> = { usd: 150, chamadas: 90, tokens: 120 };
const EIXO_X = 22;
const MARGEM = { top: 8, right: 8, bottom: 0, left: 0 };
// sem eixo de datas, o "0" do eixo de valor desce meio rótulo para fora do desenho: a margem o guarda
const MARGEM_SEM_EIXO = { ...MARGEM, bottom: 8 };
// o valor escrito acima da barra mais alta precisa de espaço em cima, com ou sem eixo de datas
const TOPO_COM_ROTULO = 20;
// no celular o custo é escrito de pé (é mais largo que a coluna): o topo guarda o comprimento do texto
const TOPO_COM_ROTULO_DE_PE = 88;
// valor escrito acima das barras só até este número de baldes
const ROTULOS_ATE = 12;
const TOKENS = ["input", "output", "cache_write", "cache_read"] as const;
const COR: Record<string, string> = {
  // neutras: a tinta do tema, em 78 % para US$ e 52 % para chamadas
  usd: "var(--color-ink-78)",
  calls: "var(--color-ink-52)",
  input: "var(--serie-entrada)",
  output: "var(--serie-saida)",
  cache_write: "var(--serie-escrita)",
  cache_read: "var(--serie-leitura)",
};
// pilha de baixo para cima: escrita, saída, entrada, leitura (vizinhas distinguíveis)
const PILHA = ["cache_write", "output", "input", "cache_read"];
const SEM_CUSTO = "custo não calculado";

/** Valor do gráfico para um campo: dólar, chamadas ou tokens; dia sem chamada vale 0 em dólar, e sem dado, null. */
const chartNumber = (m: Metric, field: string) => {
  if (field === "usd") return m.calls === 0 ? 0 : m.nanoUsd === null ? null : m.nanoUsd / 1e9;
  if (field === "calls") return m.calls;
  const tk = m.tokens;
  return field === "input" ? tk.input : field === "output" ? tk.output : field === "cache_read" ? tk.cacheRead : tk.cacheWriteShort === null && tk.cacheWriteLong === null ? null : (tk.cacheWriteShort ?? 0) + (tk.cacheWriteLong ?? 0);
};

/** O total das séries ligadas, escrito acima da pilha. Sai só da série de cima com valor naquele dia (segmento zero não é desenhado). Sem total (dado faltando, dia sem execução ou total zero), `null`: nada escrito. */
const totalDaPilha = (m: Metric, fs: string[], serie: string) => {
  if (m.calls === 0) return null;
  const ns = fs.map((f) => chartNumber(m, f));
  if (ns.some((n) => n === null)) return null;
  const soma = ns.reduce<number>((s, n) => s + (n ?? 0), 0);
  const acima = fs.filter((_, i) => (ns[i] ?? 0) > 0);
  return soma > 0 && acima[acima.length - 1] === serie ? curto(soma).replace(/ /g, "\u00a0") : null;
};

/** Um corte de largura da tela: a assinatura que avisa a mudança e a leitura do momento. */
const corte = (query: string) =>
  [
    (fn: () => void) => {
      const mq = window.matchMedia(query);
      mq.addEventListener("change", fn);
      return () => mq.removeEventListener("change", fn);
    },
    () => window.matchMedia(query).matches,
  ] as const;
const [assinaEstreito, estreitoAgora] = corte("(max-width: 600px)");
const [assinaAte984, ate984Agora] = corte("(max-width: 984px)");

/** Custo do dia em dólar, ou "custo não calculado". */
const custoDoDia = (m: Metric) => (m.nanoUsd === null ? t(SEM_CUSTO) : usd(m.nanoUsd).replace(/ /g, "\u00a0"));
/** Texto de dia sem nenhuma execução. */
const semExecucao = () => t("nenhuma execução · {custo}", { custo: dolar(0) });

type Painel = {
  id: string;
  titulo: string;
  linhas: Linha[];
  series: Serie[];
  tipo: "usd" | "contagem";
  arredonda?: boolean;
  x?: boolean;
  /** o valor escrito acima de cada barra; sem ele, nenhuma. Devolve `null` quando o dia não tem valor ou a série não é a de cima naquele dia */
  rotulo?: (m: Metric, serie: string) => string | null;
  extra?: ReactNode;
  nota?: ReactNode;
};

/** O valor escrito acima de uma barra, no meio dela (`dePe`: girado, lido de baixo para cima): o texto que o balão do mesmo dia usa; sem valor, nada. A caixa do texto ganha um fundo do cartão, medido no desenho, para a grade não passar atrás dele. */
function RotuloDaBarra({ x, y, width, index, linhas, texto, dePe }: { x?: number | string; y?: number | string; width?: number | string; index?: number; linhas: Linha[]; texto: (m: Metric) => string | null; dePe?: boolean }) {
  const grupo = useRef<SVGGElement>(null);
  const linha = linhas[Number(index)];
  const rotulo = linha ? texto(linha.metric) : null;
  // a caixa do texto só se conhece depois do desenho: o fundo é posto sobre ela a cada pintura
  useLayoutEffect(() => {
    const txt = grupo.current?.querySelector("text.rotulo-valor");
    const fundo = grupo.current?.querySelector("rect.fundo-rotulo");
    if (!txt || !fundo) return;
    const b = (txt as SVGGraphicsElement).getBBox();
    fundo.setAttribute("x", String(b.x - 2));
    fundo.setAttribute("y", String(b.y - 2));
    fundo.setAttribute("width", String(b.width + 4));
    fundo.setAttribute("height", String(b.height + 4));
    // a caixa é medida antes do giro: o fundo gira junto com o texto
    const giro = txt.getAttribute("transform");
    if (giro) fundo.setAttribute("transform", giro);
    else fundo.removeAttribute("transform");
  });
  return rotulo ? (
    // o content do LabelList recebe o topo da barra: o texto sobe 6 px para não descer sobre ela
    <g ref={grupo}>
      <rect className="fundo-rotulo" />
      <Text x={Number(x) + Number(width) / 2} y={Number(y) - (dePe ? 6 : 0)} dy={dePe ? 0 : -6} angle={dePe ? -90 : 0} textAnchor={dePe ? "start" : "middle"} verticalAnchor={dePe ? "middle" : "end"} className="rotulo-valor">
        {rotulo}
      </Text>
    </g>
  ) : null;
}

/** Cartão dos dias: custo, chamadas e tokens por balde, com tabela; dia sem dado aparece como falta, não como zero. */
export function DiaADia({ buckets, bucket, total, label, source, onDay }: { buckets: Balde[]; bucket: Bucket; total: Metric; label: (k: string) => string; source: (k: string) => Source; onDay: (day: string) => void }) {
  const nome = NOME_DO_BALDE[bucket];
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const estreito = useSyncExternalStore(assinaEstreito, estreitoAgora, () => false);
  const ate984 = useSyncExternalStore(assinaAte984, ate984Agora, () => false);
  const barra = ate984 ? 18 : 22;
  const { imprimindo } = useImpressao();
  const comRotulo = buckets.length <= ROTULOS_ATE;
  // a coluna sob o ponteiro: as outras ficam mais claras; o índice é o mesmo nos três painéis (syncId)
  const [sobPonteiro, setSobPonteiro] = useState<number | null>(null);
  // só a leitura de cache (quase tudo) começa desligada
  const [off, setOff] = useState<string[]>(["cache_read"]);
  const [foco, setFoco] = useState<string | null>(null);
  const agora = useMemo(() => new Date(), [buckets]); // eslint-disable-line react-hooks/exhaustive-deps
  const linhas: Linha[] = buckets.map((b) => ({
    key: b.key,
    label: label(b.key),
    curso: emCurso(b.key, bucket, agora),
    metric: b.metric,
    ...Object.fromEntries(["usd", "calls", ...TOKENS].map((f) => [f, chartNumber(b.metric, f)])),
  }));
  const algumCurso = linhas.some((l) => l.curso);
  const ligadas = PILHA.filter((f) => !off.includes(f));
  const leitura = fatia(total.tokens.cacheRead, total.tokens.total);

  /** O balão é um só, igual nos três painéis: sai apenas no painel em foco. */
  const balao = (id: string): Balao => ({ active, payload }) => {
    const row = payload?.[0]?.payload;
    if (foco !== id || !active || !row) return null;
    const when = row.key.includes("T") ? `${label(row.key.slice(0, 10)).slice(0, 5)} ${row.label}` : row.label;
    const m = row.metric;
    if (m.calls === 0) return <div className="chart-tip">{when} · {semExecucao()}</div>;
    const conhecidos = TOKENS.map((f) => chartNumber(m, f)).filter((n): n is number => n !== null);
    const nulos = TOKENS.length - conhecidos.length;
    const soma = conhecidos.length ? `${int(conhecidos.reduce((s, n) => s + n, 0))}${nulos ? ` ${t("parcial ({n} sem dado)", { n: nulos })}` : ""}` : t("sem dado");
    return (
      <div className="chart-tip">
        <strong>{when}</strong>
        <ul>
          <li data-campo="usd"><span>{t(LABELS.usd!)}</span><b>{custoDoDia(m)}</b></li>
          <li data-campo="calls"><span>{t(LABELS.calls!)}</span><b>{int(m.calls)}</b></li>
          {TOKENS.map((f) => (
            <li key={f} data-campo={f}>
              <i style={{ background: COR[f] }} aria-hidden="true" />
              <span>{t(LABELS[f]!)}</span>
              <b>{value(m, f)}</b>
            </li>
          ))}
          <li data-campo="total"><span>{t(LABELS.total!)}</span><b>{soma}</b></li>
          {m.missing > 0 && (
            <li data-campo="aviso"><span>{t(m.missing === 1 ? "falta o custo de {n} chamada" : "falta o custo de {n} chamadas", { n: int(m.missing) })}</span></li>
          )}
        </ul>
      </div>
    );
  };

  const paineis: Painel[] = [
    { id: "usd", titulo: t(nome.usd), linhas, series: [{ f: "usd", cor: COR.usd! }], tipo: "usd", arredonda: true, rotulo: comRotulo ? /** Valor escrito acima da barra de custo; sem execução ou sem custo, nada. */ (m) => (m.calls === 0 || m.nanoUsd === null ? null : custoDoDia(m)) : undefined },
    { id: "chamadas", titulo: t(nome.chamadas), linhas, series: [{ f: "calls", cor: COR.calls! }], tipo: "contagem", arredonda: true, rotulo: comRotulo ? /** Valor escrito acima da barra de chamadas; sem execução, nada. */ (m) => (m.calls === 0 ? null : int(m.calls)) : undefined },
    {
      id: "tokens",
      titulo: t(nome.tokens),
      linhas,
      series: ligadas.map((f) => ({ f, cor: COR[f]! })),
      tipo: "contagem",
      x: true,
      /** Total dos tokens ligados escrito acima da pilha; sem total, nada. */
      rotulo: comRotulo ? (m, serie) => totalDaPilha(m, ligadas, serie) : undefined,
      nota: leitura && <span className="nota" data-testid="finops-nota-leitura">{t("a leitura de cache, {p} dos tokens, começa desligada", { p: leitura })}</span>,
      extra: (
        <div role="group" aria-label={t("Séries")} className="serie-legenda">
          {TOKENS.map((f) => (
            <button key={f} type="button" aria-pressed={!off.includes(f)} onClick={() => setOff(off.includes(f) ? off.filter((x) => x !== f) : [...off, f])}>
              <i style={{ background: off.includes(f) ? "transparent" : COR[f], borderColor: COR[f] }} aria-hidden="true" /> {t(LABELS[f]!)}
            </button>
          ))}
        </div>
      ),
    },
  ];

  /** Monta a tabela dos dias, um balde por linha. */
  const tabela = (list: Linha[]) => (
    <div className="scroll rola-dias">
      <table>
        <thead>
          <tr>
            <th>{t("Quando")}</th>
            {["usd", "calls", ...TOKENS].map((f) => <th key={f}>{t(LABELS[f]!)}</th>)}
          </tr>
        </thead>
        <tbody>
          {list.map((r) => {
            const m = r.metric;
            /** Número da tabela com o botão da fonte do balde. */
            const num = (f: string, text: string) => <Num text={text} src={{ ...source(r.key), field: f }} field={f} />;
            return (
              <tr key={r.key}>
                <th scope="row">{r.label}</th>
                {m.calls === 0 ? (
                  <td colSpan={6}>{num("usd", semExecucao())}</td>
                ) : (
                  <>
                    <td>{num("usd", m.nanoUsd === null ? t(SEM_CUSTO) : value(m, "usd"))}</td>
                    <td>{num("calls", value(m, "calls"))}</td>
                    {["input", "output", "cache_write", "cache_read"].map((f) => <td key={f}>{num(f, value(m, f))}</td>)}
                  </>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );

  return (
    <section className="card dias" data-testid="finops-dias">
      <h2>{t(nome.titulo)}</h2>
      {paineis.map((p) => (
        <Grafico key={p.id} p={p} uid={uid} estreito={estreito} papel={imprimindo} barra={barra} onDay={onDay} balao={balao(p.id)} onFoco={() => setFoco(p.id)} sob={sobPonteiro} setSob={setSobPonteiro} />
      ))}
      {algumCurso && <p className="muted nota-curso">{t(nome.curso)}</p>}
      <details data-testid="finops-dias-tabela" className="dias-tabela">
        <summary>{t("Ver como tabela")}</summary>
        <Capped items={linhas} render={tabela} />
      </details>
    </section>
  );
}

/** Um painel de barras; o clique abre o dia, e sem série ligada avisa. */
function Grafico({ p, uid, estreito, papel, barra, onDay, balao, onFoco, sob, setSob }: { p: Painel; uid: string; estreito: boolean; papel: boolean; barra: number; onDay: (d: string) => void; balao: Balao; onFoco: () => void; sob: number | null; setSob: (i: number | null) => void }) {
  const { rotulo } = p;
  const base = p.x ? MARGEM : MARGEM_SEM_EIXO;
  const dePe = estreito && !papel && p.tipo === "usd";
  const margem = rotulo ? { ...base, top: dePe ? TOPO_COM_ROTULO_DE_PE : TOPO_COM_ROTULO } : base;
  const altura = papel ? ALTURA_NO_PAPEL[p.id]! : PLOTAGEM[estreito ? 1 : 0] + margem.top + margem.bottom + (p.x ? EIXO_X : 0);
  const maxTotal = p.linhas.reduce((m, r) => Math.max(m, p.series.reduce((s, { f }) => s + (Number(r[f]) || 0), 0)), 0);
  const ticks = eixo3(maxTotal, p.tipo);
  const topo = ticks[2];
  // o clique usa o estado do Recharts, o mesmo do balão: a faixa do dia, divisa e bordas inclusive
  /** Abre o dia da barra clicada. */
  const pick = ({ isTooltipActive, activeIndex }: { isTooltipActive: boolean; activeIndex?: unknown }) => {
    const row = isTooltipActive && activeIndex != null ? p.linhas[Number(activeIndex)] : undefined;
    if (row) onDay(row.key.slice(0, 10)); // baldes de hora trazem "T" na chave
  };
  // o Recharts põe um <title> vazio em cada SVG: sai, para não haver balão nativo junto do balão da tela
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    /** Tira o título vazio de cada SVG, para não haver balão nativo. */
    const strip = () => el.querySelectorAll("svg > title").forEach((t) => !t.textContent && t.remove());
    strip();
    const observer = new MutationObserver(strip);
    observer.observe(el, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, []);
  /** Identificador da hachura de uma série, usada no balde em curso. */
  const padrao = (f: string) => `${uid}${p.id}${f}`;
  return (
    <div className="painel" data-testid={`finops-grafico-${p.id}`} ref={box} onPointerEnter={onFoco} onPointerDown={onFoco}>
      <div className="painel-cab">
        <h3>{p.titulo}</h3>
        {p.nota}
      </div>
      {p.extra}
      {p.series.length === 0 ? (
        <p role="status" className="sem-serie" style={{ height: altura }}>{t("Nenhuma série ligada")}</p>
      ) : (
        <div className="grafico" style={{ cursor: "pointer" }}>
          <ResponsiveContainer width="100%" height={altura}>
            <BarChart
              data={p.linhas}
              margin={margem}
              barCategoryGap="18%"
              accessibilityLayer={false}
              throttledEvents={NO_THROTTLE}
              syncId="finops-dias"
              onClick={pick}
              onMouseMove={({ isTooltipActive, activeTooltipIndex }) => setSob(isTooltipActive && activeTooltipIndex != null ? Number(activeTooltipIndex) : null)}
              onMouseLeave={() => setSob(null)}
            >
              <defs>
                {p.series.map(({ f, cor }) => (
                  <pattern key={f} id={padrao(f)} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                    <rect width="3" height="6" fill={cor} />
                  </pattern>
                ))}
              </defs>
              <CartesianGrid stroke="var(--color-border)" strokeWidth={1} vertical={false} />
              <XAxis dataKey="label" hide={!p.x} tick={{ fill: "var(--color-muted)", fontSize: 12 }} tickLine={false} axisLine={{ stroke: "var(--color-border)" }} interval="preserveStartEnd" minTickGap={8} height={EIXO_X} />
              {/* o espaço do rótulo não quebra: "US$ 400 mi" fica numa linha só */}
              <YAxis width={76} domain={[0, topo]} ticks={ticks} interval={0} tickLine={false} axisLine={false} tickFormatter={(v: number) => (p.tipo === "usd" ? rotuloUsd(v, topo) : curto(v)).replace(/ /g, "\u00a0")} tick={{ fill: "var(--color-muted)", fontSize: 12 }} />
              {/* sem filterNull={false} o dia sem dado perde o payload e o balão some */}
              <Tooltip content={balao} cursor={{ fill: "var(--color-ink)", fillOpacity: 0.06, radius: 6 }} filterNull={false} isAnimationActive={false} />
              {p.series.map(({ f, cor }) => (
                <Bar key={f} dataKey={f} name={t(LABELS[f]!)} stackId="a" fill={cor} barSize={barra} radius={p.arredonda ? [4, 4, 0, 0] : 0} isAnimationActive={false}>
                  {p.linhas.map((r, i) => (
                    <Cell key={r.key} fill={r.curso ? `url(#${padrao(f)})` : cor} fillOpacity={sob === null || sob === i ? 1 : 0.55} />
                  ))}
                  {/* o valor fica sobre a pilha inteira: cada série tem o seu rótulo, e só a de cima com valor naquele dia escreve */}
                  {rotulo && <LabelList position="top" content={<RotuloDaBarra dePe={dePe} linhas={p.linhas} texto={(m) => rotulo(m, f)} />} />}
                </Bar>
              ))}
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
