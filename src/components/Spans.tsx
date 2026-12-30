"use client";
import { type Chave, t, traduz } from "@/lib/idioma";
import type { Metric } from "@/server/metrics";
import type { Span, SpanDetail } from "@/server/spans";
import { type KeyboardEvent, type MouseEvent, useState } from "react";
import { esforcoTexto } from "@/lib/esforco";
import { temperature } from "@/lib/temperature";
import { useJson } from "./data";
import { contagem, duration, int, modeloCurto, usd } from "./format";
import { useIdioma } from "./Idioma";
import { Num, type Source } from "./Provenance";

const COLUNAS: Chave[] = ["Tipo", "Nome ou modelo", "Duração", "Tokens", "Equivalente"];
// o valor é o do dado e do filtro; na tela ele passa por `t`
const TIPOS = ["agente", "ferramenta", "modelo", "julgamento", "gate", "contexto", "decisão"] as const;
// julgamento, gate, contexto e decisão: só nome, sem duração, tokens nem equivalente
const SEM_METRICA = new Set<Span["kind"]>(["julgamento", "gate", "contexto", "decisão"]);
// linhas à vista; "Mostrar mais" soma o mesmo lote
const LOTE = 30;
// raiz com mais filhos diretos que isso vira grupo recolhido
const RAIZ_MAX = 10;
// sem valor, texto simples: não há fonte a abrir
/** Contagem de tokens com o botão da fonte; sem valor, diz que não foram registrados. */
const tokens = (n: number | null, src: Source) =>
  n === null ? (
    t("tokens não registrados")
  ) : (
    <>
      <Num text={int(n)} src={src} field="total" /> tokens
    </>
  );

/** Chamadas de modelo que são a única do seu agente: o custo delas já está no cartão (`spans` em pré-ordem). */
function onlyCalls(spans: Span[]) {
  const path: Span[] = []; // caminho da raiz até o passo atual
  const calls = new Map<Span | undefined, Span[]>();
  for (const s of spans) {
    path.length = s.depth;
    if (s.kind === "modelo") {
      const agent = path.findLast((p) => p.kind === "agente");
      if (calls.has(agent)) calls.get(agent)!.push(s);
      else calls.set(agent, [s]);
    }
    path.push(s);
  }
  return new Set([...calls.values()].flatMap((c) => (c.length === 1 ? c : [])));
}

/** Posição em % de cada passo na janela de todos os que têm início e duração. */
export function timeBars(spans: Span[]) {
  let min = Infinity;
  let max = -Infinity;
  for (const s of spans) {
    if (s.startMs === null || s.durationMs === null) continue;
    min = Math.min(min, s.startMs);
    max = Math.max(max, s.startMs + s.durationMs);
  }
  const total = max - min;
  /** Converte ms em % da janela total. */
  const pct = (ms: number) => (total > 0 ? (ms / total) * 100 : 0);
  return (s: Span) => (s.startMs === null || s.durationMs === null ? null : { left: pct(s.startMs - min), width: pct(s.durationMs) });
}

/** Maior duração de cada nível (depth) entre os passos com métrica: a base do trilho, mesmo fora da lista visível. */
export function maiorPorNivel(spans: Span[]): Map<number, number> {
  const out = new Map<number, number>();
  for (const s of spans) {
    if (SEM_METRICA.has(s.kind) || s.durationMs === null) continue;
    out.set(s.depth, Math.max(out.get(s.depth) ?? 0, s.durationMs));
  }
  return out;
}

/** Entrada e saída de um passo; sem resposta ainda, nada, e parte ausente aparece como não registrada. */
function Detail({ run, passo }: { run: string; passo: string }) {
  useIdioma();
  const data = useJson<SpanDetail>(`/api/runs/${run}/spans/${passo}`);
  if (!data) return null;
  const parts = [[t("Entrada"), "span-input", data.input], [t("Saída"), "span-output", data.output]] as const;
  return parts.map(([title, testId, part]) => (
    <div key={testId}>
      <h3>
        {title}
        {part?.truncated && ` ${t("(cortada)")}`}
      </h3>
      {part ? (
        // tabIndex: a rolagem também pelo teclado
        <pre data-testid={testId} tabIndex={0} role="region" aria-label={title} style={{ maxHeight: "15rem", overflow: "auto" }}>
          {part.text}
        </pre>
      ) : (
        <p data-testid={testId}>{t("não registrada")}</p>
      )}
    </div>
  ));
}

/** Só agente, modelo e ferramenta abrem detalhe: a linha inteira é o alvo (mouse, Enter e Espaço). */
const abre = (s: Span) => s.kind === "agente" || s.kind === "modelo" || s.kind === "ferramenta";

type Grupo = { count: number; nano: number | null; missing: number; modelos: number; runs: string };

/** Agente com passos abaixo vira grupo: os de baixo são os seguintes com depth maior (`spans` em pré-ordem). A raiz (depth 0) só vira grupo com mais de `RAIZ_MAX` filhos diretos. */
export function grupos(spans: Span[]): Map<string, Grupo> {
  const out = new Map<string, Grupo>();
  spans.forEach((s, i) => {
    if (s.kind !== "agente") return;
    let j = i + 1;
    while (j < spans.length && spans[j]!.depth > s.depth) j++;
    if (j === i + 1) return;
    const below = spans.slice(i + 1, j);
    if (s.depth < 1 && below.filter((b) => b.depth === s.depth + 1).length <= RAIZ_MAX) return;
    const modelos = below.filter((b) => b.kind === "modelo");
    const precos = modelos.flatMap((m) => (m.nanoUsd == null ? [] : [m.nanoUsd]));
    const runs = [s, ...below].flatMap((b) => (b.kind === "agente" && b.run !== undefined ? [b.run] : []));
    out.set(s.id, {
      count: below.length,
      nano: precos.length ? precos.reduce((soma, v) => soma + v, 0) : null,
      missing: modelos.length - precos.length,
      modelos: modelos.length,
      runs: runs.join(","),
    });
  });
  return out;
}

/** Passos que não estão dentro de grupo recolhido (`abrir` verdadeiro devolve todos). */
export function visiveis(spans: Span[], grupo: Map<string, Grupo>, abertos: Set<string>, abrir: boolean): Span[] {
  if (abrir) return spans;
  const path: Span[] = []; // caminho da raiz até o passo atual
  const out: Span[] = [];
  for (const s of spans) {
    path.length = s.depth;
    const oculto = path.some((p) => grupo.has(p.id) && !abertos.has(p.id));
    path.push(s);
    if (!oculto) out.push(s);
  }
  return out;
}

/** Linha de um passo (ou grupo) na tabela, com o detalhe quando aberta; sem dado, "não registrado". */
function Linha({
  run,
  s,
  onCard,
  aberta,
  alterna,
  grupo,
  grupoAberto,
  fixo,
  alternaGrupo,
  maior,
}: {
  run: string;
  s: Span;
  onCard: boolean;
  aberta: boolean;
  alterna: (id: string) => void;
  grupo?: Grupo;
  grupoAberto: boolean;
  fixo: boolean;
  alternaGrupo: (id: string) => void;
  maior: number; // maior duração do mesmo nível (`maiorPorNivel`)
}) {
  useIdioma();
  const interativa = abre(s);
  const n = s.tokens ?? null;
  const erro = s.status === "erro";
  const pct = s.durationMs === null || maior === 0 ? 0 : (s.durationMs / maior) * 100;
  // sem preço, o passo diz "equivalente não registrado" mesmo quando é a única chamada do agente (o cartão não tem o número)
  const nano = s.nanoUsd ?? null;
  /** Abre o detalhe no clique, menos quando ele foi num botão ou link. */
  const onClick = (e: MouseEvent<HTMLTableRowElement>) => {
    // botões de procedência (números) dentro da linha abrem a fonte, não o detalhe
    if (!(e.target as HTMLElement).closest("button, a, input")) alterna(s.id);
  };
  /** Enter e Espaço abrem o detalhe da linha em foco. */
  const onKeyDown = (e: KeyboardEvent<HTMLTableRowElement>) => {
    if (e.target !== e.currentTarget || (e.key !== "Enter" && e.key !== " ")) return;
    e.preventDefault();
    alterna(s.id);
  };
  const temp = s.kind === "modelo" ? temperature(s.name) : undefined;
  // a 390 o cabeçalho some (visually-hidden): cada célula com valor diz a coluna ao leitor de tela; célula vazia não tem rótulo
  const equivValor = (s.kind === "modelo" && !(nano !== null && onCard)) || (grupo?.modelos ?? 0) > 0;
  // F7a: "status não registrado" não fica na linha (vai para o detalhe); status null não mostra nada aqui
  const nome = (
    <>
      {s.kind === "modelo" ? <strong title={s.name}>{modeloCurto(s.name)}</strong> : <span data-operacao>{s.name}</span>}
      {(s.kind === "agente" || s.kind === "ferramenta") && s.status !== null && <span className="muted"> · {traduz(s.status)}</span>}
      {s.inferred && s.durationMs !== null && <span className="muted"> · {t("(inferida)")}</span>}
      {s.handoff && <span className="muted"> · handoff</span>}
    </>
  );
  return (
    <>
      <tr
        data-testid="span"
        data-span-id={s.id}
        data-depth={s.depth}
        data-handoff={s.handoff ? "true" : undefined}
        tabIndex={interativa ? 0 : undefined}
        aria-expanded={interativa ? aberta : undefined}
        aria-current={aberta ? "true" : undefined}
        onClick={interativa ? onClick : undefined}
        onKeyDown={interativa ? onKeyDown : undefined}
      >
        <td data-coluna="tipo">
          <span className="badge">{t(s.kind)}</span>
        </td>
        <td data-coluna="nome" title={s.name} style={{ paddingLeft: 8 + Math.min(s.depth, 2) * 16 }}>
          {grupo ? (
            <div className="nome-grupo">
              <span className="nome-txt" title={s.name}>
                {nome}
              </span>
              <button type="button" className="grupo-btn" aria-expanded={grupoAberto} disabled={fixo} title={fixo ? t("Filtro ativo: grupos abertos") : undefined} onClick={() => alternaGrupo(s.id)}>
                <span aria-hidden="true">{grupoAberto ? "▾" : "▸"}</span> {contagem(grupo.count, "{n} passo", "{n} passos")}
              </button>
            </div>
          ) : (
            nome
          )}
        </td>
        <td data-coluna="duracao" aria-label={SEM_METRICA.has(s.kind) ? undefined : t("Duração")}>
          {SEM_METRICA.has(s.kind) ? null : s.durationMs === null ? (
            t("não registrada")
          ) : (
            <>
              <Num text={duration(s.durationMs)} src={s.kind === "agente" ? { field: "duracao", runs: s.run } : { field: "duracao", step: s.id }} field="duracao" />
              {erro && <span className="muted"> {t("erro")}</span>}
              {/* F7c: o trilho segue o texto mostrado (formatDuration arredonda para segundos); "0 s" não tem trilho, inclusive 1–499 ms */}
              {Math.round(s.durationMs / 1000) > 0 && (
                <span className="trilho" aria-hidden="true" data-testid="trilho" data-erro={erro ? "true" : undefined}>
                  <i style={{ width: `max(2px, ${pct}%)` }} />
                </span>
              )}
            </>
          )}
        </td>
        <td data-coluna="tokens" aria-label={s.kind === "modelo" ? t("Tokens") : undefined}>
          {s.kind === "modelo" && (n === null ? t("não registrados") : <Num text={int(n)} src={{ field: "total", call: s.call }} field="total" />)}
        </td>
        <td data-coluna="equivalente" aria-label={equivValor ? t("Equivalente") : undefined}>
          {s.kind === "modelo" &&
            (nano === null ? t("equivalente não registrado") : onCard ? null : <Num text={usd(nano, 0)} src={{ field: "usd", call: s.call }} field="usd" />)}
          {grupo &&
            grupo.modelos > 0 &&
            (grupo.nano === null ? t("equivalente não registrado") : <Num text={usd(grupo.nano, grupo.missing)} src={{ field: "usd", runs: grupo.runs }} field="usd" />)}
        </td>
      </tr>
      {aberta && (
        <tr data-testid="span-detalhe" className="passos-detalhe">
          <td colSpan={5}>
            {temp && (
              <>
                <p>{t("temperatura: {t}", { t: traduz(temp.text) })}</p>
                {temp.source && <p className="muted">{t("fonte da temperatura: {fonte}", { fonte: traduz(temp.source) })}</p>}
                <p>{t("Esforço")} {esforcoTexto(s.effort)}</p>
              </>
            )}
            {(s.kind === "agente" || s.kind === "ferramenta") && s.status === null && <p>{t("status não registrado")}</p>}
            <Detail run={run} passo={s.id} />
          </td>
        </tr>
      )}
    </>
  );
}

/** Tabela dos passos da execução. */
function Tabela({
  run,
  spans,
  onCard,
  aberto,
  alterna,
  grupo,
  abertos,
  fixo,
  alternaGrupo,
  maior,
}: {
  run: string;
  spans: Span[];
  onCard: Set<Span>;
  aberto: string | null;
  alterna: (id: string) => void;
  grupo: Map<string, Grupo>;
  abertos: Set<string>;
  fixo: boolean;
  alternaGrupo: (id: string) => void;
  maior: Map<number, number>;
}) {
  return (
    <div className="passos-rolagem">
      <table className="passos">
        <caption className="sr-only">{t("Passos da execução")}</caption>
        <thead>
          <tr>
            {COLUNAS.map((c) => (
              <th key={c} scope="col">
                {t(c)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {spans.map((s) => (
            <Linha
              key={s.id}
              run={run}
              s={s}
              onCard={onCard.has(s)}
              aberta={aberto === s.id}
              alterna={alterna}
              grupo={grupo.get(s.id)}
              grupoAberto={fixo || abertos.has(s.id)}
              fixo={fixo}
              alternaGrupo={alternaGrupo}
              maior={maior.get(s.depth) ?? 0}
            />
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Passos que casam com o filtro, mais os ancestrais deles (`spans` em pré-ordem). */
export function filterSpans(spans: Span[], kind: Span["kind"] | "", errorsOnly: boolean): Span[] {
  const path: Span[] = []; // caminho da raiz até o passo atual
  const keep = new Set<Span>();
  for (const s of spans) {
    path.length = s.depth;
    path.push(s);
    if ((!kind || s.kind === kind) && (!errorsOnly || s.status === "erro")) for (const p of path) keep.add(p);
  }
  return spans.filter((s) => keep.has(s));
}

/** Passos de uma execução, com filtro por tipo e erro; sem resposta, não mostra nada. */
export function Spans({ run }: { run: string }) {
  useIdioma();
  const data = useJson<{ spans: Span[]; total: Metric; runs: number[]; handoff: { runs: number[]; total: Metric } | null }>(`/api/runs/${run}/spans`);
  const [kind, setKind] = useState<Span["kind"] | "">("");
  const [errorsOnly, setErrorsOnly] = useState(false);
  const [aberto, setAberto] = useState<string | null>(null); // um detalhe aberto por vez
  const [abertos, setAbertos] = useState<Set<string>>(() => new Set()); // grupos abertos; começa vazio: todos recolhidos
  const [limite, setLimite] = useState(LOTE); // linhas à vista; mudar um filtro volta a LOTE
  if (!data) return null;
  const shown = filterSpans(data.spans, kind, errorsOnly);
  const fixo = kind !== "" || errorsOnly; // filtro ativo: grupos abertos, para o resultado não sumir dentro de um grupo recolhido
  const grupo = grupos(data.spans);
  const rows = visiveis(shown, grupo, abertos, fixo);
  const vistas = rows.slice(0, limite);
  const sobra = rows.length - vistas.length;
  const contador = t("mostrando {n} de {total}", { n: int(Math.min(limite, rows.length)), total: int(rows.length) });
  const maior = maiorPorNivel(data.spans);
  /** Abre ou fecha o detalhe de um passo, um por vez. */
  const alterna = (id: string) => setAberto((atual) => (atual === id ? null : id));
  /** Abre ou recolhe um grupo. */
  const alternaGrupo = (id: string) =>
    setAbertos((atual) => {
      const prox = new Set(atual);
      if (prox.has(id)) prox.delete(id);
      else prox.add(id);
      return prox;
    });
  const onCard = onlyCalls(data.spans);
  return (
    <section>
      <h2>{t("Passos")}</h2>
      {/* sem custo (o grafo já mostra); com uma chamada, repetiria o passo dela */}
      {data.spans.filter((s) => s.kind === "modelo").length > 1 && <p data-testid="spans-total">{t("Total das chamadas:")} {tokens(data.total.tokens.total, { field: "total", runs: data.runs.join(",") })}</p>}
      {data.handoff && <p data-testid="spans-handoff">{t("Subtotal das chamadas recebidas por handoff:")} {tokens(data.handoff.total.tokens.total, { field: "total", runs: data.handoff.runs.join(",") })}</p>}
      <div className="controles-passos">
        <label>
          {t("Tipo de passo")}{" "}
          <select
            value={kind}
            onChange={(e) => {
              setKind(e.target.value as Span["kind"] | "");
              setLimite(LOTE);
            }}
          >
            <option value="">{t("todos")}</option>
            {TIPOS.map((k) => (
              <option key={k} value={k}>
                {t(k)}
              </option>
            ))}
          </select>
        </label>
        <label>
          <input
            type="checkbox"
            checked={errorsOnly}
            onChange={(e) => {
              setErrorsOnly(e.target.checked);
              setLimite(LOTE);
            }}
          />{" "}
          {t("Só erros")}
        </label>
        <span className="muted" data-testid="passos-contador">
          {contador}
        </span>
      </div>
      {shown.length ? (
        <>
          <Tabela run={run} spans={vistas} onCard={onCard} aberto={aberto} alterna={alterna} grupo={grupo} abertos={abertos} fixo={fixo} alternaGrupo={alternaGrupo} maior={maior} />
          {sobra > 0 && (
            <button type="button" className="passos-mais" onClick={() => setLimite(limite + LOTE)}>
              {t("Mostrar mais {n}", { n: int(Math.min(LOTE, sobra)) })}
            </button>
          )}
        </>
      ) : (
        <p>{t(kind === "" && errorsOnly ? "Nenhum passo com erro" : "Nenhum passo com este filtro.")}</p>
      )}
    </section>
  );
}
